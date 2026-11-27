import Router from '@trullock/router';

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
		url += '#' + values.hash;
	return url;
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

async function loadPage(routeResult, data)
{
	if(!pageTemplateCache[routeResult.pattern])
		pageTemplateCache[routeResult.pattern] = await routeResult.data.loadMarkup(routeResult);
	let $template = pageTemplateCache[routeResult.pattern]

	var $html = $template.cloneNode(true);
	options.prepareMarkup($html);
	options.attachMarkup($html);
	
	routeResult.data.pageClass = await Promise.resolve(routeResult.data.loadPageClass());
	let page = new (routeResult.data.pageClass)($html);
	
	await Promise.resolve(page.boot(data));
	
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
function getPage(routeResult, data)
{
	let cached = pageCache[routeResult.path] || pageCache[routeResult.pattern];
	if (cached)
		return cached.page;

	let key = cacheKey(routeResult);
	if (!loadingPages[key])
		loadingPages[key] = loadPage(routeResult, data).finally(() => delete loadingPages[key]);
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
		takeovers = previous.takeovers + 1;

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
function check(t)
{
	if (t.superseded)
		throw new Superseded();
}

// navigates, as a new transition
function go(url, data, event)
{
	let t = beginTransition(url, event);
	return showPage(url, data, t.event, t);
}

async function showPage(url, data, event, t)
{
	data = data || {};
	// what the navigation would record, for one which takes over from it
	t.data = data;

	var routeResult = router.parse(url);
	if (routeResult == null)
	{
		data.route = { url, path: url.split(/[?#]/)[0], name: null, params: {} };
		if (!data.originalEvent)
			data.originalEvent = event;
		data.event = event;
		return showFailure(new PageNotFoundError(`Can't find page: '${url}'`), null, url, data, event, t);
	}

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

	let interrupt = await Promise.resolve(options.pageInterrupt(routeResult));
	if (t.superseded)
		return null;
	if(interrupt)
	{
		goal = { url, data };
		return showPage(interrupt.url, null, event, t);
	}

	try
	{
		return await showRoute(routeResult, url, data, event, t);
	}
	catch(e)
	{
		if (t.superseded)
			return abandon(t);

		return showFailure(e, routeResult, url, data, event, t);
	}
}

// tidies up after a navigation another has taken over from: a page it showed is hidden, unless the other is showing it
function abandon(t)
{
	if (t.showing && t.showing != visible?.page)
		hidePage(t.showing, t.event).catch(() => {});
	return null;
}

// Shows a page in place of one which couldn't be shown, leaving the requested url in the address bar, so that reloading or
// coming back to it tries again. Which page depends on the error: options.error404PageName for a PageNotFoundError,
// options.error403PageName for a PageForbiddenError, and options.errorPageName for anything else, or if those aren't
// registered. The page is given the error as data.error. Without such a page, or if it fails too, the error is thrown.
async function showFailure(error, routeResult, url, data, event, t)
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

		errorPage = await getPage(errorRoute, errorData);
		check(t);

		// such as when updating the current page failed, or for a second unknown url in a row
		if (visible)
		{
			let leaving = visible;
			visible = null;
			await hidePage(leaving.page, event);
			check(t);
		}

		t.showing = errorPage;
		await doShow(errorPage, errorData);
		check(t);
	}
	catch(e)
	{
		if (e instanceof Superseded || t.superseded)
			return abandon(t);

		// whatever went wrong, the loading page mustn't be left up. Not hiding it isn't worth hiding the original error for
		await Promise.resolve().then(hideLoading).catch(() => {});
		t.done = true;
		announceUrlChanged();
		throw error;
	}

	await hideLoading();

	// record where we are, with the error page as the one which is showing
	if (event.action == 'load')
		completeLoad(data, errorPage);
	else if (!t.recorded)
		await handleHistoryAction(event, url, data, errorPage);
	else if (stack[stackPointer])
		stack[stackPointer].page = errorPage;
	t.recorded = true;

	// with no path, so that going to the same url again tries again, rather than updating the error page
	setVisible(errorPage, null, t);
	return errorPage;
}

// records a page load in the stack
function completeLoad(data, page)
{
	// clean initial load
	if (stackPointer == -1)
	{
		stack.push({ uid: 0, data, page });
		stackPointer = 0;
	}
	// a page load of an entry we know, such as by reloading, or returning to it across a page load
	else if(window.history.state?.uid === stack[stackPointer].uid)
	{
		stack[stackPointer].page = page;
		stack[stackPointer].data = data;
	}
	// a new entry, such as by typing an address
	else
	{
		stack.splice(stackPointer + 1, stack.length - stackPointer);
		let newUid = getNewUid()
		stack.push({ uid: newUid, data, page });
		stackPointer++;
	}

	// The browser made this entry, so it has no id yet. Giving it one means it can be recognised when it's returned to, and
	// that the only entries without one are new ones the browser has just made, such as by changing the hash
	tagEntry(stack[stackPointer].uid);

	// set initial page
	emitUrlChanged(window.location.pathname + window.location.search + window.location.hash);
}

// records the page which is now showing, which finishes the navigation
function setVisible(page, path, t)
{
	visible = { page, path, frame: stack[stackPointer] };
	t.done = true;
	announceUrlChanged();
}

function hidePage(page, event)
{
	let hide = Promise.resolve(page.hide(event));
	hiding.set(page, hide);
	hide.finally(() => {
		if (hiding.get(page) == hide)
			hiding.delete(page);
	}).catch(() => {});
	return hide;
}

async function showRoute(routeResult, url, data, event, t)
{
	if (t.takeovers > MAX_TAKEOVERS)
		throw new Error(`Too many redirects, ending at '${url}'`);

	var pageOrPromise = getPage(routeResult, data);

	// handle initial page
	if (event.action == 'load')
	{
		await showLoading();
		check(t);

		const page = await pageOrPromise;
		check(t);

		t.showing = page;
		await doShow(page, data);
		check(t);
		await hideLoading();

		completeLoad(data, page);
		t.recorded = true;
		setVisible(page, routeResult.path, t);

		return page;
	}

	// if we're staying on the same page, usually caused by a hash change
	if (visible?.path == routeResult.path) {
		const page = visible.page;
		t.recorded = true;
		handleHistoryAction(event, url, data, page);
		// in case a navigation this took over from had shown it
		await hideLoading();
		await doUpdate(page, data);
		check(t);
		setVisible(page, routeResult.path, t);
		return page;
	}

	if (visible?.frame?.data)
		visible.frame.data.scrollY = window.scrollY;

	await showLoading();
	check(t);

	let leaving = visible;
	visible = null;

	const results = await Promise.all([
		leaving && hidePage(leaving.page, event),
		pageOrPromise
	]);
	check(t);

	const page = results[1];

	t.recorded = true;
	handleHistoryAction(event, url, data, page);

	t.showing = page;
	await doShow(page, data);
	check(t);

	await hideLoading();
	setVisible(page, routeResult.path, t);
	return page
}

async function doShow(page, data) {

	// a page being hidden by a navigation which this one took over from
	await hiding.get(page);

	window.scroll(0, 0);

	await Promise.resolve(page.show(data));
	document.title = page.title;
}

async function doUpdate(page, data) {

	await Promise.resolve(page.update(data));
	document.title = page.title
}

function getNewUid()
{
	let uid = -1;

	for(let i = 0; i < stack.length; i++)
		uid = Math.max(uid, stack[i].uid)

	return uid + 1;
}

// gives the browser's current history entry the id of a stack entry
function tagEntry(uid)
{
	window.history.replaceState({ ...window.history.state, uid }, '');
}

async function handleHistoryAction(event, url, data, page) {
	if (event.action == 'push') {
		let newUid = getNewUid()

		// for an entry the browser has already made, such as by changing the hash, it just needs an id
		if (event.browser)
			tagEntry(newUid);
		else
			window.history.pushState({ uid: newUid }, null, url);
		
		// remove future
		stack.splice(stackPointer + 1, stack.length - stackPointer);

		stack.push({ uid: newUid, data, page });
		stackPointer++;

		emitUrlChanged(url);
	}
	else if (event.action == 'replace' && event.refresh)
	{
		// the url hasn't changed, and the entry is the same one
	}
	else if (event.action == 'replace') 
	{
		if(data.route.url == stack[stackPointer - 1]?.data?.route?.url)
		{
			let statesToKeep = [];
			for (var i = 0; i < stackPointer - 1; i++)
				statesToKeep.push(stack[i]);
			statesToKeep.push({ uid: stack[stackPointer - 1].uid, data, page });

			emitUrlChanged(url);
			await modifyHistory(statesToKeep);
		}
		else
		{
			let newId = getNewUid();
			window.history.replaceState({ uid: newId }, null, url);
			stack[stackPointer] = { uid: newId, data, page };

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

function doNavigate(url, data) {

	if (url === 'goal') {
		url = goal ? goal.url : data?.fallback || getPath(options.defaultPageName);
		data = goal?.data || {}
		goal = null;
	}

	return go(url, data, { action: 'push', distance: 0 });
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
		loadStack(true);
});


// Data passed with a navigation belongs to that showing of the page, as the url does, so it's restored when the same entry is
// loaded again: by reloading, or returning to it across a page load. Only what survived being stored as JSON comes back
function restoreData(url)
{
	let frame = window.history.state && stack.find(f => f.uid === window.history.state.uid);
	if (!frame || frame.data.route?.url != url)
		return null;

	let data = { ...frame.data };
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
		let message = visible?.page?.beforeHide?.();
		if (message)
		{
			e.preventDefault();
			// for older browsers. None show the message itself
			e.returnValue = message;
		}
	});

	// TODO: why isnt this awaited?
	let url = window.location.pathname + window.location.search + window.location.hash;
	go(url, restoreData(url), { action: 'load', distance: 0 }).catch(e => console.error(e));

	async function handlePopstate(context, pointer, direction, distance) {

		// an entry we don't know, which shouldn't happen
		if (!context)
			return;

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
			Promise.resolve(options.beforeHide(leaving.message)).then(result => {
				if (!result)
				{
					leaving = null;
					return;
				}

				leaving.phase = 'redoing';
				history.go(leaving.direction == 'back' ? -leaving.distance : leaving.distance);
			});
			return true;
		}

		// moved again while asking, such as pressing Back again: move back again, without asking again
		if (leaving.phase == 'asking')
		{
			if (newPointer != stackPointer)
				window.setTimeout(() => history.go(stackPointer - newPointer), 1);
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
			await manuallyAdjustingHistory();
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
			leaving = { phase: 'undoing', message, direction: lastNavigationDirection, distance };
			// not from inside this handler
			window.setTimeout(() => history.go(stackPointer - newPointer), 1);
			return;
		}

		await handlePopstate(context, newPointer, lastNavigationDirection, distance);
	});

	
	if(storageAvailable())
	{
		window.addEventListener("beforeunload", storeStack);
	}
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
		stack: stack.map(s => ({ uid: s.uid, data: storable(s.data) })),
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

function expandOnlyHash(url)
{
	if(url.startsWith('#'))
	{
		// the current url, with any hash it has replaced by this one. During the first page load there's no entry yet
		let current = stack[stackPointer]?.data.route.url ?? currentUrl();
		return current.split('#')[0] + url;
	}

	return url;
}

// The message to ask with before hiding the visible page to show the page at a path, or nothing if there's no need to ask:
// when going to the same page, which is updated rather than hidden, or if the page has nothing to ask about
function leavingMessage(path)
{
	if (!options.beforeHide || !visible?.page.beforeHide || path == visible.path)
		return null;
	return visible.page.beforeHide() || null;
}

// Asks, if need be, before going to a url. True to go, or a promise of whether to
function confirmLeaving(url)
{
	let message = leavingMessage(router.parse(url)?.path ?? url.split(/[?#]/)[0]);
	return message ? Promise.resolve(options.beforeHide(message)).then(result => !!result) : true;
}

// goes, if confirmed. Resolves with the page shown, or null if not confirmed
function goIfConfirmed(url, checkBeforeHide, goThere)
{
	let ok = checkBeforeHide ? confirmLeaving(url) : true;
	return ok === true ? goThere() : ok.then(yes => yes ? goThere() : null);
}

export function navigate(url, data, checkBeforeHide = true) {

	checkData(data, 'navigate');
	url = expandOnlyHash(url);

	// where 'goal' goes, without using it up
	let target = url === 'goal' ? (goal ? goal.url : data?.fallback || getPath(options.defaultPageName)) : url;

	goIfConfirmed(target, checkBeforeHide, () => doNavigate(url, data)).catch(e => console.error(e));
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
		console.log((i == stackPointer ? "-> " : "   ") + "UID: " + stack[i].uid + " URL: " + stack[i].data.route.url + " action: " + stack[i].data.event.action + " originalAction: " + stack[i].data.originalEvent.action);
}

function modifyHistory(statesToKeep)
{
	// BUG: You can't remove the 2nd stack frame. This is because you'd have to go back to -1, to then go forward to 0 (removing frame 1)
	// For clarity, you can remove (replace) frame 0 (1st), and frame 2+ (3rd+)
	// As a workaround, we replace the 2nd stack frame, if it is the tail, with the root "/". 
	// This at least hopefully removes any meaning from it, simply taking you "home" rather than to wherever you were likely trying to remove.

	if (statesToKeep.length == stack.length)
		return Promise.resolve();

	return new Promise(async (resolve, reject) => {

		let backsToDo = stackPointer;

		//  TODO: handle stack pointer not being at the tail when this process starts
		
		// see BUG comments at the top of this method
		let apply2ndFrameHack = statesToKeep.length == 1 && stack.length > 1
		let secondFrameHackUid = -1
		let defaultPageRouteResult = null;
		let defaultPage = null;
		if(apply2ndFrameHack)
		{
			let url = getPath(options.defaultPageName);
			defaultPageRouteResult = router.parse(url);
			// the cached one, if there is one, rather than another copy
			defaultPage = await getPage(defaultPageRouteResult, {});

			secondFrameHackUid = getNewUid();
		}

		manuallyAdjustingHistory = async _ => {
			// rewind to the first history position
			if(backsToDo > 0)
			{
				window.setTimeout(() => {
					backsToDo--;
					history.back();
				}, 1);
				return;
			}

			// reset the stack
			
			stack = [];

			for (var k = 0; k < statesToKeep.length; k++) {
				let currentState = statesToKeep[k];

				// frames restored after a page load have no page until they're next shown, so mustn't be relied on here.
				// Browsers ignore the title argument anyway
				if (k == 0)
					window.history.replaceState({ uid: currentState.uid }, '', currentState.data.route.url);
				else
					window.history.pushState({ uid: currentState.uid }, '', currentState.data.route.url);

				stack.push(currentState);
			}

			// see BUG comments at the top of this method
			if(apply2ndFrameHack)
			{
				stack.push({
					uid: secondFrameHackUid,
					data: {
						route: {
							url: defaultPageRouteResult.path,
							path: defaultPageRouteResult.path,
							name: defaultPageRouteResult.name,
							params: defaultPageRouteResult.params
						}
					},
					page: defaultPage
				})

				stackPointer = 0;
			}
			else
			{
				stackPointer = stack.length - 1;
			}
			
			document.title = stack[stackPointer].page.title;

			manuallyAdjustingHistory = false;

			resolve();
		};

		// see BUG comments at the top of this method
		if(apply2ndFrameHack && backsToDo == 1)
		{
			window.history.replaceState({ uid: secondFrameHackUid }, defaultPage.title, defaultPageRouteResult.path);
			document.title = defaultPage.title;
		}

		backsToDo--;
		history.back();
	});
}


export function removeHistory(predicate)
{
	let statesToKeep = [];
	for (var i = 0; i < stack.length; i++)
	{
		if (!predicate(stack[i], i))
			statesToKeep.push(stack[i]);
	}

	return modifyHistory(statesToKeep);
}

export function purgeCache() {
	for (const key in pageCache)
	{
		pageCache[key].page.destroy && pageCache[key].page.destroy();
		if (!pageCache[key].page.constructor.existingDomSelector)
		{
			pageCache[key].$html.remove();
			delete pageCache[key];
		}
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
