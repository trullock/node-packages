import Router from '@trullock/router';

export { default as Page } from './page.js';

let pageCache = {},
	pageTemplateCache = {},
	stack = [],
	stackPointer = -1;

let manuallyAdjustingHistory = false;
// set by back(data, false), for the popstate it causes
let skipBeforeHide = false;

let router = new Router();

// the page which is showing, and its path, and the stack entry it's for: { page, path, frame }. Null when none is, such as
// part way through a navigation. Not always the stack entry's own page, such as after show()
let visible = null;

// the current navigation, so that one which starts before the last has finished can take over from it. See beginTransition
let transition = null;

// pages part way through hiding, so that showing one again waits for it to finish
let hiding = new Map();

// pages part way through loading, by cache key, so that two navigations to one don't make two
let loadingPages = {};

let goal = null;
let backData = {};
let options = {
	pageInterrupt: routeResult => null,
	attachMarkup: $html => document.body.appendChild($html),
	prepareMarkup: $html => { },
	loadingPageName: 'loading',
	error404PageName: 'error-404',
	error403PageName: 'error-403',
	errorPageName: 'error',
	defaultPageName: 'root',
	beforeHide: null
}

export function registerPage(opts) {

	let loadPageClass = opts.pageClass ? (() => opts.pageClass) : opts.loadPageClass;
	let namedRoutes = opts.namedRoutes || { [opts.name]: opts.route };
	let cacheMarkupBy = opts.cacheMarkupBy || 'path'
	let extra = opts.extra || {}

	for (const [name, route] of Object.entries(namedRoutes)) {
		router.addRoute(name, route, {
			route,
			loadPageClass,
			loadMarkup: opts.loadMarkup,
			cacheMarkupBy,
			extra
		});
	}
}

export function getPath(name, values) {
	let url = router.interpolate(name, values);
	if (values?.hash)
		url += '#' + encodeHash(values.hash);
	return url;
}

// Encodes a hash as browsers do, leaving readable the characters which are allowed in one
function encodeHash(hash)
{
	return encodeURIComponent(hash).replace(/%(?:24|26|2B|2C|2F|3A|3B|3D|3F|40)/gi, decodeURIComponent);
}

// The router gives the hash as it is in the url. Pages are given it decoded, as getPath() encodes it, and malformed encoding
// is left as it is
function decodeHash(hash)
{
	try
	{
		return decodeURIComponent(hash);
	}
	catch(e)
	{
		return hash;
	}
}

export function refresh(checkBeforeHide = true) {
	// during the first page load, there's no entry yet, so the load starts again
	if (transition?.event.action == 'load' && !transition.done)
	{
		let url = currentUrl();
		return go(url, restoreData(url), { action: 'load', distance: 0 });
	}

	let frame = stack[stackPointer];
	// a replace, as far as the page is concerned, but history stays as it is. It only asks after show(), when it hides the
	// page shown to show the entry's own
	return goIfConfirmed(frame.data.route.url, checkBeforeHide,
		() => go(frame.data.route.url, frame.data, { action: 'replace', distance: 0, refresh: true }));
}

// The url a navigation has changed to, announced once its page is showing, so that a page which redirects before it's shown,
// or a navigation another takes over from, doesn't count
let changedUrl = null;

function emitUrlChanged(url)
{
	changedUrl = url;
}

function announceUrlChanged()
{
	if (changedUrl === null)
		return;

	let url = changedUrl;
	changedUrl = null;

	window.dispatchEvent(new CustomEvent('page-manager.url-changed', { 
		detail: {
			url: url
		},
		bubbles: true
	}))
}

// TODO: 404 and error too?
function initLoading()
{
	var url = router.interpolate(options.loadingPageName, {});
	var routeResult = router.parse(url);
	return loadPage(routeResult, {});
}

function showLoading() {
	var url = router.interpolate(options.loadingPageName, {});
	var route = router.parse(url);
	var data = {
		route: route,
		scrollY: window.scrollY,
		event: {
			action: 'replace'
		}
	};

	var page = (pageCache[route.path] || pageCache[route.pattern]).page;
	return Promise.resolve(page.show(data));
}

function hideLoading() {
	var url = router.interpolate(options.loadingPageName, {});
	var route = router.parse(url);
	var page = (pageCache[route.path] || pageCache[route.pattern]).page;
	return Promise.resolve(page.hide());
}

// navigation is the one the page is being made for, if any, which is running the page's code during its boot()
async function loadPage(routeResult, data, navigation)
{
	if(!pageTemplateCache[routeResult.pattern])
		pageTemplateCache[routeResult.pattern] = await routeResult.data.loadMarkup(routeResult);
	let $template = pageTemplateCache[routeResult.pattern]

	var $html = $template.cloneNode(true);
	options.prepareMarkup($html);
	options.attachMarkup($html);
	
	routeResult.data.pageClass = await Promise.resolve(routeResult.data.loadPageClass());
	let page = new (routeResult.data.pageClass)($html);
	
	await inPageCode(navigation, () => page.boot(data));
	
	pageCache[cacheKey(routeResult)] = {
		$html,
		page
	};
	
	return page;
}

function cacheKey(routeResult)
{
	return routeResult.data.cacheMarkupBy == 'path' ? routeResult.path : routeResult.pattern;
}

// the page for a route, or a promise of it if it has to be made
function getPage(routeResult, data, navigation)
{
	let cached = pageCache[routeResult.path] || pageCache[routeResult.pattern];
	if (cached)
		return cached.page;

	let key = cacheKey(routeResult);
	if (!loadingPages[key])
		loadingPages[key] = loadPage(routeResult, data, navigation).finally(() => delete loadingPages[key]);
	return loadingPages[key];
}

// Page Manager's own data, given to pages along with the parameters and data passed with a navigation, which mustn't be
// overwritten by them
const RESERVED_DATA = ['route', 'event', 'originalEvent', 'scrollY', 'error'];

// beyond this many navigations, each taking over from the last before it finished, a page is assumed to be redirecting in
// circles
const MAX_TAKEOVERS = 10;

// thrown in a navigation which another has taken over from, to stop it
class Superseded extends Error { }

// Starts a navigation. One which starts before the last has finished takes over from it: the last stops at its next step,
// so is never shown. This is how pages redirect, by calling navigate() or replace() from boot() or show(), and is what
// happens when people click quickly.
//
// A takeover does to history what the unfinished navigation would have, then uses that entry, so that the page which was
// never shown isn't left in history: after a push it adds an entry, or replaces the one the push already added, and after a
// replace or page load it replaces the current entry. A back or forward is left alone, as the browser has already moved.
function beginTransition(url, event)
{
	let previous = transition;
	let takeovers = 0;

	if (previous && !previous.done)
	{
		previous.superseded = true;
		// Only a navigation started by code, while the last was running its page's boot(), show() or update(), can be that page
		// redirecting. Navigations started by people, such as by clicking quickly during slow page loads, start the count again
		takeovers = !event.byPerson && previous.inPageCode ? previous.takeovers + 1 : 0;

		// show() doesn't change history, but the page load's entry still needs recording, with the page shown as its page
		if (event.action == 'show' && previous.event.action == 'load')
			event = { ...event, overLoad: previous.data };

		if (event.action == 'push' || event.action == 'replace')
		{
			// the browser made an entry for the page load, which this takes over
			if (previous.event.action == 'load')
			{
				event = { ...event, action: 'load' };
				window.history.replaceState(window.history.state, '', url);
			}
			else if (previous.event.action == 'push')
				event = { ...event, action: previous.recorded ? 'replace' : 'push' };
			else if (previous.event.action == 'replace')
				event = { ...event, action: 'replace' };
		}
	}

	transition = { event, takeovers, recorded: false, done: false, superseded: false };
	return transition;
}

// stops a navigation which another has taken over from
function check(navigation)
{
	if (navigation.superseded)
		throw new Superseded();
}

// Whether a navigation was started by a person: by Back or Forward, by a change to the address bar, by answering whether to
// leave a page, or from an app's handler for something they did, such as a click, which is when window.event is set. Pages
// redirect from boot() or show(), where it isn't set after awaiting. Before awaiting, they can be running within the click
// handler which started their navigation, so a navigation started then is the page's (see inPageCode)
let answeredByPerson = false;
let inPageCodeNow = 0;
function startedByPerson(event)
{
	if (inPageCodeNow)
		return false;
	return event.action == 'back' || event.action == 'fwd' || !!event.browser || answeredByPerson || window.event?.isTrusted === true;
}

// navigates, as a new transition
function go(url, data, event)
{
	// A navigation can't start while history is being rewritten, as it would add or move to entries in the middle of it. It
	// waits, then starts as if it had started then, taking over from any navigation which hasn't finished. Otherwise it starts
	// straight away, which redirects rely on, to take over from the page redirecting before that page carries on
	// noted now, as it can't be told once it's waited
	if (event.byPerson === undefined)
		event = { ...event, byPerson: startedByPerson(event) };

	if (rewrites)
		return whenNotRewriting().then(() => go(url, data, event));

	let navigation = beginTransition(url, event);
	// kept, so that ready() can wait for whichever navigation shows the first page
	navigation.shown = showPage(url, data, navigation.event, navigation);
	return navigation.shown;
}

// History is rewritten (see rewriteHistory) one rewrite at a time, in the order asked for: rewriteQueue is the last, and
// rewrites the number not yet finished
let rewriteQueue = Promise.resolve();
let rewrites = 0;

async function whenNotRewriting()
{
	while (rewrites)
		await rewriteQueue;
}

// does a history rewrite, once any asked for before it have finished
function exclusively(rewrite)
{
	rewrites++;
	let done = rewriteQueue.then(rewrite);
	rewriteQueue = done.catch(() => {}).finally(() => rewrites--);
	return done;
}

async function showPage(url, data, event, navigation)
{
	data = data || {};
	// what the navigation would record, for one which takes over from it
	navigation.data = data;

	var routeResult = router.parse(url);
	if (routeResult == null)
	{
		data.route = { url, path: url.split(/[?#]/)[0], name: null, params: {} };
		if (!data.originalEvent)
			data.originalEvent = event;
		data.event = event;
		return showFailure(new PageNotFoundError(`Can't find page: '${url}'`), null, url, data, event, navigation);
	}

	if (routeResult.params.hash !== undefined)
		routeResult.params.hash = decodeHash(routeResult.params.hash);

	// parameters with these names are only in data.route.params
	for (let key in routeResult.params)
		if (!RESERVED_DATA.includes(key))
			data[key] = routeResult.params[key];

	data.route = {
		url: url,
		path: routeResult.path,
		name: routeResult.name,
		params: routeResult.params
	};
	if(!data.originalEvent)
		data.originalEvent = event;
	data.event = event;

	try
	{
		// it can fail, such as if checking whether someone is signed in does, which is an error like any other
		let interrupt = await Promise.resolve(options.pageInterrupt(routeResult));
		if (navigation.superseded)
			return null;
		if(interrupt)
		{
			// such as an interrupt sending a page to itself
			navigation.interrupts = (navigation.interrupts || 0) + 1;
			if (navigation.interrupts > MAX_TAKEOVERS)
				throw new Error(`Too many interrupts, ending at '${interrupt.url}'`);

			goal = { url, data };
			return showPage(interrupt.url, null, event, navigation);
		}

		return await showRoute(routeResult, url, data, event, navigation);
	}
	catch(e)
	{
		if (navigation.superseded)
			return abandon(navigation);

		return showFailure(e, routeResult, url, data, event, navigation);
	}
}

// tidies up after a navigation another has taken over from: a page it showed is hidden, unless the other is showing it
function abandon(navigation)
{
	if (navigation.showing && navigation.showing != visible?.page)
		hidePage(navigation.showing, navigation.event).catch(() => {});
	return null;
}

// Shows a page in place of one which couldn't be shown, leaving the requested url in the address bar, so that reloading or
// coming back to it tries again. Which page depends on the error: options.error404PageName for a PageNotFoundError,
// options.error403PageName for a PageForbiddenError, and options.errorPageName for anything else, or if those aren't
// registered. The page is given the error as data.error. Without such a page, or if it fails too, the error is thrown.
async function showFailure(error, routeResult, url, data, event, navigation)
{
	let expected = error instanceof PageNotFoundError || error instanceof PageForbiddenError;
	if (!expected)
		console.error(error);

	let name = error instanceof PageNotFoundError ? options.error404PageName
		: error instanceof PageForbiddenError ? options.error403PageName
		: options.errorPageName;
	if (!router.routesByName[name])
		name = options.errorPageName;

	let errorPage = null;

	try
	{
		// such as the error page itself failing
		if (!router.routesByName[name] || routeResult?.name == name)
			throw error;

		let errorRoute = router.parse(router.interpolate(name, {}));
		let errorData = {
			...errorRoute.params,
			error,
			route: data.route,
			event,
			originalEvent: event
		};

		errorPage = await getPage(errorRoute, errorData, navigation);
		check(navigation);

		// such as when updating the current page failed, or for a second unknown url in a row
		if (visible)
		{
			let leaving = visible;
			visible = null;
			await hidePage(leaving.page, event);
			check(navigation);
		}

		navigation.showing = errorPage;
		await doShow(errorPage, errorData, navigation);
		check(navigation);
	}
	catch(e)
	{
		if (e instanceof Superseded || navigation.superseded)
			return abandon(navigation);

		// whatever went wrong, the loading page mustn't be left up. Not hiding it isn't worth hiding the original error for
		await Promise.resolve().then(hideLoading).catch(() => {});
		navigation.done = true;
		announceUrlChanged();
		throw error;
	}

	await hideLoading();

	// record where we are, with the error page as the one which is showing
	if (event.action == 'load')
		completeLoad(data, errorPage);
	else if (!navigation.recorded)
		await handleHistoryAction(event, url, data, errorPage);
	else if (stack[stackPointer])
		stack[stackPointer].page = errorPage;
	navigation.recorded = true;

	// with no path, so that going to the same url again tries again, rather than updating the error page
	setVisible(errorPage, null, navigation);
	return errorPage;
}

// A frame's index is its position in the browser's whole history, including other sites' entries, so that moving between
// frames moves by the right number of entries even when another site was visited in between. Older stored stacks don't have
// them, so are taken to have nothing in between.
function indexOf(frame)
{
	return frame.index ?? stack.indexOf(frame);
}

// how far the browser has to move to go from one frame to another
function distanceBetween(from, to)
{
	return indexOf(to) - indexOf(from);
}

// The index of an entry the browser has just added after the frame `after`. Adding an entry discards any after it, so it's the
// last. Browsers keep a limited number of entries, dropping the oldest when there are too many, which moves every frame back
function newEntryIndex(after)
{
	let index = window.history.length - 1;
	let dropped = after ? indexOf(after) + 1 - index : 0;
	if (dropped > 0)
	{
		for (let frame of stack)
			frame.index = indexOf(frame) - dropped;
		let gone = stack.filter(frame => frame.index < 0).length;
		stack.splice(0, gone);
		stackPointer -= gone;
	}
	return index;
}

// The first frame which can be reached by going back from the current one without passing another site's entries. Going back
// to an entry before another site's loads its page, and the browser may give that page an out of date copy of session storage,
// so whatever Page Manager was doing can't carry on, and it might be left on the other site. So history is only rewritten from
// here on
function firstReachable()
{
	let i = stackPointer;
	while (i > 0 && indexOf(stack[i - 1]) == indexOf(stack[i]) - 1)
		i--;
	return Math.max(i, 0);
}

// Adds a frame for a history entry the stack doesn't have, placed by its index, and returns its position. Frames already at that
// index were for entries since replaced. Without an index, as for entries made before upgrading, the stack is started again
function addUnknownEntry(state)
{
	let url = currentUrl();
	let data = state.data?.route?.url == url ? { ...state.data } : { route: { url, path: url.split(/[?#]/)[0] } };
	delete data.scrollY;
	let frame = { uid: state.uid, index: state.index, data };
	let current = stack[stackPointer];

	if (state.index === undefined)
	{
		stack = [frame];
		stackPointer = 0;
		return 0;
	}

	stack = stack.filter(f => indexOf(f) != state.index);
	let position = stack.findIndex(f => indexOf(f) > state.index);
	if (position < 0)
		position = stack.length;
	stack.splice(position, 0, frame);
	stackPointer = Math.max(stack.indexOf(current), 0);
	return position;
}

// records a page load in the stack
function completeLoad(data, page)
{
	// clean initial load
	if (stackPointer == -1)
	{
		// one already in the entry's state, if the stack was lost
		let state = window.history.state;
		stack.push({ uid: state?.uid ?? getNewUid(), data, page, index: state?.index ?? window.history.length - 1 });
		stackPointer = 0;
	}
	// a page load of an entry we know, such as by reloading, or returning to it across a page load
	else if(window.history.state?.uid === stack[stackPointer].uid)
	{
		stack[stackPointer].page = page;
		stack[stackPointer].data = data;
	}
	// a new entry, such as by typing an address. Other sites may have been visited in between
	else
	{
		let previous = stack[stackPointer];
		stack.splice(stackPointer + 1, stack.length - stackPointer);
		let newUid = getNewUid()
		stack.push({ uid: newUid, data, page, index: newEntryIndex(previous) });
		stackPointer++;
	}

	// The browser made this entry, so it has no id yet. Giving it one means it can be recognised when it's returned to, and
	// that the only entries without one are new ones the browser has just made, such as by changing the hash
	tagEntry(stack[stackPointer]);

	// set initial page
	emitUrlChanged(window.location.pathname + window.location.search + window.location.hash);
}

// records the page which is now showing, which finishes the navigation
function setVisible(page, path, navigation)
{
	visible = { page, path, frame: stack[stackPointer] };
	navigation.done = true;
	announceUrlChanged();
}

// A page which fails to hide doesn't stop the navigation, as the page being shown is fine. The error is logged
function hidePage(page, event)
{
	let hide = Promise.resolve().then(() => page.hide(event)).catch(e => console.error(e));
	hiding.set(page, hide);
	hide.finally(() => {
		if (hiding.get(page) == hide)
			hiding.delete(page);
	}).catch(() => {});
	return hide;
}

async function showRoute(routeResult, url, data, event, navigation)
{
	if (navigation.takeovers > MAX_TAKEOVERS)
		throw new Error(`Too many redirects, ending at '${url}'`);

	// the route being shown, whose page is in use (see purgeCache)
	navigation.routeResult = routeResult;

	var pageOrPromise = getPage(routeResult, data, navigation);

	// handle initial page
	if (event.action == 'load')
	{
		await showLoading();
		check(navigation);

		// normally nothing, but a page restored by the browser's back/forward cache still shows what it last did
		if (visible)
		{
			let leaving = visible;
			visible = null;
			await hidePage(leaving.page, event);
			check(navigation);
		}

		const page = await pageOrPromise;
		check(navigation);

		navigation.showing = page;
		await doShow(page, data, navigation);
		check(navigation);
		await hideLoading();

		completeLoad(data, page);
		navigation.recorded = true;
		setVisible(page, routeResult.path, navigation);

		return page;
	}

	// if we're staying on the same page, usually caused by a hash change
	if (visible?.path == routeResult.path) {
		const page = visible.page;
		navigation.recorded = true;
		await handleHistoryAction(event, url, data, page);
		check(navigation);
		// in case a navigation this took over from had shown it
		await hideLoading();
		await doUpdate(page, data, navigation);
		check(navigation);
		setVisible(page, routeResult.path, navigation);
		return page;
	}

	if (visible?.frame?.data)
		visible.frame.data.scrollY = window.scrollY;

	await showLoading();
	check(navigation);

	let leaving = visible;
	visible = null;

	const results = await Promise.all([
		leaving && hidePage(leaving.page, event),
		pageOrPromise
	]);
	check(navigation);

	const page = results[1];

	navigation.recorded = true;
	await handleHistoryAction(event, url, data, page);
	check(navigation);

	navigation.showing = page;
	await doShow(page, data, navigation);
	check(navigation);

	await hideLoading();
	setVisible(page, routeResult.path, navigation);
	return page
}

// Runs a page's own code for a navigation, noting that it is, so that a navigation it starts is known to be the page
// redirecting (see beginTransition)
async function inPageCode(navigation, run)
{
	if (navigation)
		navigation.inPageCode = (navigation.inPageCode || 0) + 1;
	try
	{
		let running;
		inPageCodeNow++;
		try
		{
			running = run();
		}
		finally
		{
			inPageCodeNow--;
		}
		return await running;
	}
	finally
	{
		if (navigation)
			navigation.inPageCode--;
	}
}

async function doShow(page, data, navigation) {

	// a page being hidden by a navigation which this one took over from
	await hiding.get(page);

	window.scroll(0, 0);

	await inPageCode(navigation, () => page.show(data));
	setTitle(page);
}

// a page with no title leaves the tab's as it is
function setTitle(page)
{
	if (page.title != null)
		document.title = page.title;
}

async function doUpdate(page, data, navigation) {

	await inPageCode(navigation, () => page.update(data));
	setTitle(page);
}

// A new frame uid, unique within the tab. They're based on the time, rather than just the stack, so as not to repeat those of
// entries the stack doesn't have, such as after losing it without session storage
let lastUid = 0;
function getNewUid()
{
	lastUid = Math.max(Date.now(), lastUid + 1, ...stack.map(frame => frame.uid + 1));
	return lastUid;
}

// Gives the browser's current history entry a frame's uid and index, keeping anything else the app has put in its state. The
// index lets a frame be placed in the stack if the stack was lost, such as without session storage (see popstate)
function tagEntry(frame)
{
	window.history.replaceState({ ...window.history.state, ...historyState(frame)[0] }, '');
}

async function handleHistoryAction(event, url, data, page) {
	if (event.action == 'push') {
		let newUid = getNewUid()

		// an entry the browser has already made, such as by changing the hash, just needs tagging
		if (!event.browser)
			window.history.pushState({ uid: newUid }, null, url);

		let frame = { uid: newUid, data, page, index: newEntryIndex(stack[stackPointer]) };
		tagEntry(frame);

		// remove future
		stack.splice(stackPointer + 1, stack.length - stackPointer);

		stack.push(frame);
		stackPointer++;

		emitUrlChanged(url);
	}
	else if (event.action == 'replace' && event.refresh)
	{
		// the url hasn't changed, and the entry is the same one
	}
	else if (event.action == 'replace') 
	{
		// replacing with the previous entry's url would leave two neighbouring entries for the same page, so the two become one
		// Not if the previous entry is out of reach, before another site's (see firstReachable)
		if(data.route.url == stack[stackPointer - 1]?.data?.route?.url && stackPointer - 1 >= firstReachable())
		{
			let frame = { uid: getNewUid(), data, page, index: indexOf(stack[stackPointer - 1]) };
			let target = [...stack.slice(0, stackPointer - 1), frame, ...stack.slice(stackPointer + 1)];

			emitUrlChanged(url);
			// within a navigation which has already waited for any other rewrite
			await rewriteHistory(target, stackPointer - 1);
		}
		else
		{
			let frame = { uid: getNewUid(), data, page, index: indexOf(stack[stackPointer]) };
			window.history.replaceState(...historyState(frame));
			stack[stackPointer] = frame;

			emitUrlChanged(url);
		}
	}
	// the stack pointer moved when the browser did
	else if(event.action == 'back' || event.action == 'fwd')
	{
		stack[stackPointer].page = page;
		emitUrlChanged(url);
	}
	// the entry keeps its url and data, so that returning to it shows its own page again
	else if (event.action == 'show')
	{
		if (event.overLoad)
			completeLoad(event.overLoad, page);
		else if (stack[stackPointer])
			stack[stackPointer].page = page;
	}
}

function doNavigate(url, data, action = 'push') {

	if (url === 'goal') {
		url = goal ? goal.url : data?.fallback || getPath(options.defaultPageName);
		data = goal?.data || {}
		goal = null;
	}

	return go(url, data, { action, distance: 0 });
}

// Session storage, or null where it isn't available. Some browsers throw on just reading window.sessionStorage when it's
// turned off
function tabStorage()
{
	try
	{
		return window.sessionStorage ?? null;
	}
	catch(e)
	{
		return null;
	}
}

function storageAvailable() {
    try {
        var x = '__storage_test__';
        window.sessionStorage.setItem(x, x);
        window.sessionStorage.removeItem(x);
        return true;
    }
    catch(e) {
        return false;
    }
}

function loadStack(fromFwdBack)
{
	if(!storageAvailable())
		return;
	
	let oldStack = stack;

	let storedStack = window.sessionStorage.getItem("stack");
	if(storedStack)
	{
		storedStack = JSON.parse(storedStack);
		stack = storedStack.stack;
		stackPointer = storedStack.stackPointer;
		// we can get out of sync with the history state if we have gone back/fwd over a hard page load
		if(window.history.state)
		{
			// if we've gone back over a page load, the stackpointer can be out of sync 
			if(window.history.state.uid != stack[stackPointer].uid)
			{
				stackPointer = stack.findIndex(s => s.uid == window.history.state.uid);
			}
			else
			{
				// we are in sync
			}
		}
		else
		{
			// no window.history.state means we are on a fresh page load (via direct load or a fwd)
			if(fromFwdBack)
			{
				// if we think we are on 0, then we navigated back before page 0, and have forwarded back to page 0, so we are in sync. Else..
				if(stackPointer > 0)
					stackPointer++;
			}
		}

		window.sessionStorage.removeItem("stack");
	}

	// retain page objects when we've refresh the stack across a hard load/bfcache
	if(oldStack)
	{
		for (var i = 0; i < stack.length; i++)
		{
			let oldPage = oldStack.find(s => s.uid == stack[i].uid)?.page;
			if(oldPage)
				stack[i].page = oldPage;
		}
	}
}

export async function init(opts) {
	Object.assign(options, opts);

	loadStack(false);

	await initLoading();
	await showLoading();
}

window.addEventListener('pageshow', function(event) {
	if(event.persisted)
	{
		loadStack(true);
		resumeRewrite()?.catch?.(e => console.error(e));
	}
});


// Data passed with a navigation belongs to that showing of the page, as the url does, so it's restored when the same entry is
// loaded again: by reloading, or returning to it across a page load. Only what survived being stored as JSON comes back
function restoreData(url)
{
	let state = window.history.state;
	let frame = state && stack.find(f => f.uid === state.uid);
	// the entry's own state, if the stack was lost, such as without session storage
	let stored = frame ? frame.data : state?.data;
	if (stored?.route?.url != url)
		return null;

	let data = { ...stored };
	// where it was scrolled to when last left, which is out of date
	delete data.scrollY;
	return data;
}

export async function ready()
{
	// Leaving the app (closing the tab, reloading, going to another site) can only be interrupted by the browser's own
	// prompt, and only by asking for it during this event: there's no waiting for the app's dialog. So this depends on the
	// page alone, not on options.beforeHide
	window.addEventListener('beforeunload', e => {
		let message = pageBeforeHide(visible?.page);
		if (message)
		{
			e.preventDefault();
			// for older browsers. None show the message itself
			e.returnValue = message;
		}
	});

	async function handlePopstate(context, pointer, direction, distance) {

		// data passed to back()
		if (direction == 'back')
			Object.assign(context.data, backData);
		backData = {};

		// straight away, so that a navigation which starts before this one finishes starts from here
		stackPointer = pointer;

		go(context.data.route.url, context.data, { action: direction, distance }).catch(e => console.error(e));
	}

	// Asking whether to leave on Back or Forward. The browser has already moved by the time we know, so we move back while asking,
	// then move on again if confirmed: { phase: 'undoing' | 'asking' | 'redoing', message, direction, distance }
	let leaving = null;

	function onPopstateWhileLeaving(newPointer) {
		// our move back, to ask on the page being left
		if (leaving.phase == 'undoing')
		{
			leaving.phase = 'asking';
			ask(leaving.message).then(result => {
				if (!result)
				{
					leaving = null;
					// the data passed to back() was for the move just cancelled
					backData = {};
					return;
				}

				leaving.phase = 'redoing';
				history.go(leaving.delta);
			});
			return true;
		}

		// moved again while asking, such as pressing Back again: move back again, without asking again
		if (leaving.phase == 'asking')
		{
			if (newPointer != stackPointer && stack[newPointer])
			{
				let delta = distanceBetween(stack[newPointer], stack[stackPointer]);
				window.setTimeout(() => history.go(delta), 1);
			}
			return true;
		}

		// our move on again, once confirmed, which carries on without asking again
		leaving = null;
		skipBeforeHide = true;
		return false;
	}

	// listen for browser navigations
	window.addEventListener("popstate", async e => {
		// rewriting history, which isn't leaving the page
		if (manuallyAdjustingHistory)
		{
			manuallyAdjustingHistory();
			return;
		}

		// Every entry page manager knows about has an id, so one without is new, made by the browser, such as by setting
		// location.hash or following a link to a #fragment which wasn't intercepted. It's treated as a navigation to it,
		// which as it's the same page, updates it
		if (!e.state)
		{
			let url = window.location.pathname + window.location.search + window.location.hash;
			go(url, null, { action: 'push', distance: 0, browser: true }).catch(e => console.error(e));
			return;
		}

		let newPointer = stack.findIndex(f => f.uid == e.state.uid);
		// An entry the stack doesn't have, as it was lost, such as without session storage. Its data was lost too, but the page
		// for its url can still be shown. Its index in its state says where it goes
		if (newPointer < 0)
			newPointer = addUnknownEntry(e.state);
		let context = stack[newPointer];

		// by position, not uid: a replaced entry gets a new, highest, uid wherever it is
		let lastNavigationDirection = newPointer > stackPointer ? 'fwd' : 'back';
		let distance = Math.abs(newPointer - stackPointer);
		
		if (leaving && onPopstateWhileLeaving(newPointer))
			return;

		// for back(data, false)
		let check = !skipBeforeHide;
		skipBeforeHide = false;

		let message = check && context && leavingMessage(context.data.route.path);
		if (message)
		{
			let delta = distanceBetween(stack[stackPointer], context);
			leaving = { phase: 'undoing', message, delta };
			// not from inside this handler
			window.setTimeout(() => history.go(-delta), 1);
			return;
		}

		await handlePopstate(context, newPointer, lastNavigationDirection, distance);
	});

	
	if(storageAvailable())
	{
		window.addEventListener("beforeunload", storeStack);
	}

	// Once listening, as finishing a rewrite moves through history. The first page is the current URL's, unless a rewrite was
	// part way through when the page loaded, which carries on
	let first = resumeRewrite();
	if (!first)
	{
		let url = currentUrl();
		first = go(url, restoreData(url), { action: 'load', distance: 0 });
	}
	return firstPageShown(first);
}

// Waits for the first page to be shown, which may be by a navigation which took over from the first, such as a redirect, and
// resolves with it. A failure is logged, as ready() is often not awaited, and it resolves with whatever is showing, such as the
// error page
async function firstPageShown(first)
{
	await first.catch(e => console.error(e));

	let waitedFor = new Set();
	while (true)
	{
		if (rewrites)
		{
			await whenNotRewriting();
			continue;
		}
		if (!transition || transition.done || waitedFor.has(transition))
			break;
		waitedFor.add(transition);
		await transition.shown?.catch(e => console.error(e));
	}

	return visible?.page ?? null;
}

// the url in the address bar, as a path with any query and hash
function currentUrl()
{
	return window.location.pathname + window.location.search + window.location.hash;
}

// Keeps the stack for the next page load. History entries can only be read one at a time, as they're visited, so session
// storage is the only place to keep the whole of it
function storeStack()
{
	let stackToStore = {
		stack: stack.map(s => ({ uid: s.uid, data: storable(s.data), index: indexOf(s) })),
		stackPointer
	};

	try
	{
		window.sessionStorage.setItem('stack', JSON.stringify(stackToStore));
	}
	catch(e)
	{
		// such as being out of space. History then works only until the next page load
		console.error(e);
	}
}

// Data passed with a navigation is checked when it's passed (checkData), but a page could add anything to the data it's given.
// Whatever can't be stored is left out, rather than losing the whole stack
function storable(data)
{
	try
	{
		JSON.stringify(data);
		return data;
	}
	catch(e)
	{
		let kept = {};
		for (let key in data)
		{
			try
			{
				JSON.stringify(data[key]);
				kept[key] = data[key];
			}
			catch(e) { }
		}
		return kept;
	}
}

// Data passed with a navigation belongs to its history entry, which is kept across page loads as JSON. So it must be JSON:
// strings, finite numbers, booleans, null, and arrays and plain objects of them. Undefined values are allowed, as absent.
// Anything else would come back changed or not at all, so is refused straight away, where the mistake is.
function checkData(data, method)
{
	let fail = (path, what) => {
		throw new TypeError(`Data passed to ${method}() must be JSON, but ${path} is ${what}. Pass strings, numbers, booleans, null, and arrays and plain objects of them.`);
	};

	let check = (value, path, ancestors) => {
		if (value === null || value === undefined || typeof value == 'string' || typeof value == 'boolean')
			return;
		if (typeof value == 'number')
			return Number.isFinite(value) ? undefined : fail(path, String(value));
		if (typeof value != 'object')
			return fail(path, `a ${typeof value}`);

		let proto = Object.getPrototypeOf(value);
		if (!Array.isArray(value) && proto !== Object.prototype && proto !== null)
			fail(path, `a ${value.constructor?.name || 'class instance'}`);
		if (ancestors.includes(value))
			fail(path, 'the object it\'s in, which can\'t be stored');

		for (let key of Object.keys(value))
			check(value[key], Array.isArray(value) ? `${path}[${key}]` : `${path}.${key}`, [...ancestors, value]);
	};

	// page manager adds the route, event and parameters to it
	if (data != null && (typeof data != 'object' || Array.isArray(data)))
		fail('data', 'not an object');

	for (let key of RESERVED_DATA)
		if (data != null && Object.hasOwn(data, key))
			throw new TypeError(`Data passed to ${method}() can't have a property called ${key}, as Page Manager uses it. Reserved names are ${RESERVED_DATA.join(', ')}.`);

	check(data, 'data', []);
}

// Expands a url which is just a hash, or just a query, as relative to the current one: '#notes' is the current url with that
// hash, and '?page=2' is the current path with that query
function expandOnlyHash(url)
{
	if(url.startsWith('#') || url.startsWith('?'))
	{
		// During the first page load there's no entry yet
		let current = stack[stackPointer]?.data.route.url ?? currentUrl();
		return current.split(url[0] == '#' ? '#' : /[?#]/)[0] + url;
	}

	return url;
}

// The message to ask with before hiding the visible page to show the page at a path, or nothing if there's no need to ask:
// when going to the same page, which is updated rather than hidden, or if the page has nothing to ask about
function leavingMessage(path)
{
	if (!options.beforeHide || !visible?.page.beforeHide || path == visible.path)
		return null;
	return pageBeforeHide(visible.page);
}

// A page's beforeHide() message. If it fails, the error is logged and there's taken to be nothing to ask about, rather than
// the page never being able to be left
function pageBeforeHide(page)
{
	try
	{
		return page?.beforeHide?.() || null;
	}
	catch(e)
	{
		console.error(e);
		return null;
	}
}

// Asks with options.beforeHide. If that fails, the error is logged and it's taken as an answer to stay
function ask(message)
{
	return Promise.resolve().then(() => options.beforeHide(message)).then(result => !!result, e => {
		console.error(e);
		return false;
	});
}

// Asks, if need be, before going to a url. True to go, or a promise of whether to
function confirmLeaving(url)
{
	let message = leavingMessage(router.parse(url)?.path ?? url.split(/[?#]/)[0]);
	return message ? ask(message) : true;
}

// goes, if confirmed. Resolves with the page shown, or null if not confirmed
function goIfConfirmed(url, checkBeforeHide, goThere)
{
	let ok = checkBeforeHide ? confirmLeaving(url) : true;
	return ok === true ? goThere() : ok.then(yes => {
		if (!yes)
			return null;
		answeredByPerson = true;
		try
		{
			return goThere();
		}
		finally
		{
			answeredByPerson = false;
		}
	});
}

// options: { checkBeforeHide = true, removeHistory: (entry, index) => whether to remove it }, or just checkBeforeHide
export function navigate(url, data, navigateOptions = true) {

	let { checkBeforeHide = true, removeHistory = null } = typeof navigateOptions == 'object' ? navigateOptions : { checkBeforeHide: navigateOptions };

	checkData(data, 'navigate');
	url = expandOnlyHash(url);

	// where 'goal' goes, without using it up
	let target = url === 'goal' ? (goal ? goal.url : data?.fallback || getPath(options.defaultPageName)) : url;

	goIfConfirmed(target, checkBeforeHide, () => removeHistory
		? navigateRemovingHistory(removeHistory, action => doNavigate(url, data, action), { url: target, data })
		: doNavigate(url, data)
	).catch(e => console.error(e));
}

export function replace(url, data, checkBeforeHide = true) {
	checkData(data, 'replace');
	url = expandOnlyHash(url);
	return goIfConfirmed(url, checkBeforeHide, () => go(url, data, { action: 'replace', distance: 0 }));
}

export function show(url, data, checkBeforeHide = true) {
	checkData(data, 'show');
	return goIfConfirmed(url, checkBeforeHide, () => go(url, data, { action: 'show', distance: 0 }));
}

export function back(data, checkBeforeHide = true) {
	checkData(data, 'back');
	backData = data || {};
	skipBeforeHide = !checkBeforeHide;
	history.go(-1);
}

export function printStack() {
	console.log("Stack pointer: " + stackPointer);
	for(var i = 0; i < stack.length; i++)
		console.log((i == stackPointer ? "-> " : "   ") + "UID: " + stack[i].uid + " URL: " + stack[i].data.route.url + " action: " + stack[i].data.event?.action + " originalAction: " + stack[i].data.originalEvent?.action);
}

// Moves through history by a number of entries, as Back and Forward do, resolving once the browser has. The popstate this
// causes is taken by manuallyAdjustingHistory, so isn't treated as a navigation
function traverse(delta)
{
	if (!delta)
		return Promise.resolve();

	return new Promise(resolve => {
		let done = () => {
			window.clearTimeout(timeout);
			manuallyAdjustingHistory = false;
			resolve();
		};
		// in case the browser doesn't move, such as if the entry has gone
		let timeout = window.setTimeout(done, 3000);
		manuallyAdjustingHistory = done;
		history.go(delta);
	});
}

// What each history entry's state holds: its frame's uid, its index, and its data, so that they can be recovered if the stack
// is lost, such as without session storage
function historyState(frame)
{
	return [{ uid: frame.uid, index: frame.index, data: storable(frame.data) }, '', frame.data.route.url];
}

// Rewrites history to be `target`, a list of frames, mostly from the stack, ending up at `pointer` in it.
//
// Browsers can't remove history entries, only add one after the current entry, which discards any after it. So this goes back
// to the last entry it keeps as it is, then adds the rest again. The first entry can only be replaced, and if nothing is added
// after it, the entries after it can't be discarded, so a copy of the last entry is added. It's the same page, so going
// forward to it only updates the page.
//
// With thenPush, the caller adds an entry straight afterwards, which discards them, so no copy is needed, and it ends at the
// last entry.
// then: { url, data, action } to navigate to straight afterwards, so that it can carry on after a page load (see resumeRewrite)
async function rewriteHistory(target, pointer, thenPush = false, then = null)
{
	let common = 0;
	while (common < target.length && common < stack.length && target[common] === stack[common])
		common++;

	// frames before another site's entries are out of reach, so callers keep them (see firstReachable)
	let reachable = firstReachable();

	if (common == target.length && common == stack.length)
	{
		if (!thenPush)
		{
			await traverse(distanceBetween(stack[stackPointer], stack[pointer]));
			stackPointer = pointer;
		}
		return;
	}

	let entries = target.slice(0, Math.max(common, reachable + 1));
	let browserEntries = stack.length;

	// Going back to an entry made by an earlier page load loads that page, ending this. So what's left to do is kept, for when
	// it has loaded
	// never further back than the first frame which can be reached, beyond which is another site
	let base = Math.max(common - 1, reachable);
	let baseIndex = indexOf(stack[base]);
	savePendingRewrite({ baseUid: stack[base].uid, baseIndex, target: target.map(f => ({ uid: f.uid, data: storable(f.data) })), common, pointer, thenPush, then });
	await traverse(baseIndex - indexOf(stack[stackPointer]));
	tabStorage()?.removeItem(PENDING_REWRITE);

	// the first frame which can be reached is removed, so it can only be replaced
	if (common == reachable)
	{
		target[reachable].index = baseIndex;
		window.history.replaceState(...historyState(target[reachable]));
	}

	// pushing discards any entries after, including other sites'
	for (let frame of target.slice(entries.length))
	{
		frame.index = indexOf(entries[entries.length - 1]) + 1;
		window.history.pushState(...historyState(frame));
		entries.push(frame);
	}

	if (!thenPush && entries.length == Math.max(common, reachable + 1) && browserEntries > entries.length)
	{
		let last = entries[entries.length - 1];
		let copy = { uid: Math.max(getNewUid(), ...entries.map(f => f.uid + 1)), data: last.data, page: last.page, index: indexOf(last) + 1 };
		window.history.pushState(...historyState(copy));
		entries.push(copy);
	}

	stack = entries;
	stackPointer = entries.length - 1;

	if (!thenPush)
	{
		await traverse(distanceBetween(stack[stackPointer], stack[pointer]));
		stackPointer = pointer;
	}

	if (visible)
		visible.frame = stack[stackPointer];
}

// Removes the entries the predicate matches, before going to a url. Such as, having stepped through a wizard, removing its steps
// as you go to its result, so that going back returns to before the wizard. Entries after the current one are discarded by
// navigating anyway
async function navigateRemovingHistory(predicate, goThere, then)
{
	let page = exclusively(() => removeBeforeNavigating(predicate, goThere, then));
	return (await page)();
}

// Does the removing for navigateRemovingHistory, resolving with a function to navigate with, once it's no longer rewriting
async function removeBeforeNavigating(predicate, goThere, then)
{
	let reachable = firstReachable();
	let kept = stack.slice(0, stackPointer + 1).filter((frame, i) => i < reachable || !predicate(frame, i));

	if (kept.length == stackPointer + 1)
		return () => goThere('push');

	if (kept.length > reachable)
	{
		await rewriteHistory(kept, kept.length - 1, true, { url: then.url, data: then.data, action: 'push' });
		return () => goThere('push');
	}

	// everything which can be reached is removed, including the first such entry, which can only be replaced
	let first = stack[reachable];
	let copyAfter = stackPointer > reachable;
	savePendingRewrite({ baseUid: first.uid, baseIndex: indexOf(first), target: stack.slice(0, reachable + 1).map(f => ({ uid: f.uid, data: storable(f.data) })), common: reachable + 1, pointer: reachable, thenPush: true, then: { url: then.url, data: then.data, action: 'replace' }, copyAfter });
	await traverse(distanceBetween(stack[stackPointer], first));
	tabStorage()?.removeItem(PENDING_REWRITE);
	stack = stack.slice(0, reachable + 1);
	stackPointer = reachable;

	return async () => {
		let page = await goThere('replace');
		if (copyAfter)
			await exclusively(addCopyAhead);
		return page;
	};
}

// The entries after the current one can't be discarded without adding one, so a copy of the current one is
async function addCopyAhead()
{
	let current = stack[stackPointer];
	stack.length = stackPointer + 1;
	let copy = { uid: getNewUid(), data: current.data, page: current.page, index: indexOf(current) + 1 };
	window.history.pushState(...historyState(copy));
	stack.push(copy);
	stackPointer++;
	await traverse(-1);
	stackPointer--;
}

const PENDING_REWRITE = 'page-manager.rewrite';

function savePendingRewrite(rewrite)
{
	try
	{
		window.sessionStorage.setItem(PENDING_REWRITE, JSON.stringify(rewrite));
	}
	catch(e) { }
}

// Carries on rewriting history after going back to an entry made by an earlier page load loaded that page. True if it did
function resumeRewrite()
{
	let rewrite;
	try
	{
		rewrite = JSON.parse(window.sessionStorage.getItem(PENDING_REWRITE));
		window.sessionStorage.removeItem(PENDING_REWRITE);
	}
	catch(e) { }

	let base = rewrite && stack.findIndex(f => f.uid === rewrite.baseUid);
	if (!rewrite || base < 0 || window.history.state?.uid !== rewrite.baseUid)
		return false;

	stack = stack.slice(0, base + 1);
	// the entry gone back to was removed too, so is replaced
	if (rewrite.common <= base)
	{
		let frame = rewrite.target[base];
		frame.index = rewrite.baseIndex;
		window.history.replaceState(...historyState(frame));
		stack[base] = frame;
	}
	for (let frame of rewrite.target.slice(Math.max(rewrite.common, base + 1)))
	{
		frame.index = indexOf(stack[stack.length - 1]) + 1;
		window.history.pushState(...historyState(frame));
		stack.push(frame);
	}
	stackPointer = stack.length - 1;

	let then = rewrite.then;
	return (async () => {
		if (then)
		{
			await go(then.url, then.data, { action: then.action, distance: 0 });
			if (rewrite.copyAfter)
				await addCopyAhead();
			return;
		}

		await traverse(distanceBetween(stack[stackPointer], stack[rewrite.pointer]));
		stackPointer = rewrite.pointer;
		let url = currentUrl();
		await go(url, restoreData(url), { action: 'load', distance: 0 });
	})();
}

// Removes the entries the predicate matches, staying on the current page, which isn't removed. Resolves once it's done
export function removeHistory(predicate)
{
	return exclusively(async () => {
		// before the first page has been shown, there's nothing to remove
		if (stackPointer < 0)
			return;

		let current = stack[stackPointer];
		let reachable = firstReachable();
		let target = stack.filter((frame, i) => frame == current || i < reachable || !predicate(frame, i));
		return rewriteHistory(target, target.indexOf(current));
	});
}

// Discards cached pages, calling their destroy(), such as to reset the app on signing out. Pages in use are kept: the loading
// page, the one showing, and any part way through being shown or hidden
export function purgeCache() {
	let loading = router.parse(router.interpolate(options.loadingPageName, {}));
	let going = transition && !transition.done ? transition : null;
	let keep = new Set([
		(pageCache[loading.path] || pageCache[loading.pattern])?.page,
		visible?.page,
		going?.showing,
		going?.routeResult && (pageCache[going.routeResult.path] || pageCache[going.routeResult.pattern])?.page,
		...hiding.keys()
	]);

	for (const key in pageCache)
	{
		let { page, $html } = pageCache[key];
		if (keep.has(page))
			continue;

		page.destroy?.();
		$html.remove();
		delete pageCache[key];
	}
}

// Thrown by a page's boot(), show() or update() when what it shows doesn't exist. The page named by
// options.error404PageName is shown in its place
export class PageNotFoundError extends Error {
	constructor(message) {
		super(message || 'Page not found');
		this.name = 'PageNotFoundError';
	}
}

// Thrown by a page's boot(), show() or update() when what it shows isn't allowed. The page named by
// options.error403PageName is shown in its place
export class PageForbiddenError extends Error {
	constructor(message) {
		super(message || 'Forbidden');
		this.name = 'PageForbiddenError';
	}
}
