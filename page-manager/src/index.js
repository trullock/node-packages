import Router from '@trullock/router';

let pageCache = {},
	pageTemplateCache = {},
	stack = [],
	stackPointer = -1;

let manuallyAdjustingHistory = false;
let handlingBeforeHide = false;
let beforeHideNavDirection = null;

let router = new Router();

let goal = null;
let backData = {};
let options = {
	pageInterrupt: routeResult => null,
	attachMarkup: $html => document.body.appendChild($html),
	prepareMarkup: $html => { },
	loadingPageName: 'loading',
	error404PageName: 'error-404',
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

export function refresh() {
	let frame = stack[stackPointer];
	// a replace, as far as the page is concerned, but history stays as it is
	return showPage(frame.data.route.url, frame.data, { action: 'replace', distance: 0, refresh: true });
}

function emitUrlChanged(url)
{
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
	
	let cacheKey = routeResult.data.cacheMarkupBy == 'path' ? routeResult.path : routeResult.pattern;
	pageCache[cacheKey] = {
		$html,
		page
	};
	
	return page;
}

async function showPage(url, data, event)
{
	var routeResult = router.parse(url);
	if (routeResult == null) {
		console.error(`Can't find page: '${url}'`);
		
		let url = router.interpolate(options.error404PageName, {});
		routeResult = router.parse(url)
	}

	data = data || {};
	for (let key in routeResult.params)
		data[key] = routeResult.params[key];

	data.route = {
		url: url,
		path: routeResult.path,
		name: routeResult.name,
		params: routeResult.params
	};
	if(!data.event)
		data.originalEvent = event;
	data.event = event;

	let interrupt = await Promise.resolve(options.pageInterrupt(routeResult));
	if(interrupt)
	{
		goal = { url, data };
		return showPage(interrupt.url, null, event);
	}

	// how far it got, for handling errors
	let progress = { history: false, hidden: false, current: stack[stackPointer]?.page };

	try
	{
		return await showRoute(routeResult, url, data, event, progress);
	}
	catch(e)
	{
		if (e instanceof PageShowError && (event.redirects || 0) < MAX_REDIRECTS)
			return showRedirect(e, event);

		console.error(e);
		return showErrorPage(e, routeResult, url, data, event, progress);
	}
}

// beyond this, a page redirecting is assumed to be going round in circles
const MAX_REDIRECTS = 10;

// shows the page a PageShowError asks for instead
async function showRedirect(e, event)
{
	let redirects = (event.redirects || 0) + 1;

	if (event.action != 'load')
		return showPage(e.url, e.data, { action: e.action || 'show', distance: 0, redirects });

	// on a page load, the browser has already made an entry for the requested url
	let page = await showPage(e.url, e.data, { action: 'load', distance: 0, redirects });
	if (e.action == 'replace')
		await handleHistoryAction({ action: e.action }, e.url, e.data, page);
	return page;
}

// Shows the page named by options.errorPageName in place of one which couldn't be shown, leaving the requested url in the
// address bar, so that reloading or coming back to it tries again. The page is given the error as data.error. Without an
// error page, or if it fails too, the original error is thrown.
async function showErrorPage(error, routeResult, url, data, event, progress)
{
	let errorPage = null;

	try
	{
		if (!router.routesByName[options.errorPageName] || routeResult.name == options.errorPageName)
			throw error;

		let errorRoute = router.parse(router.interpolate(options.errorPageName, {}));
		let errorData = {
			...errorRoute.params,
			error,
			route: data.route,
			event,
			originalEvent: event
		};

		errorPage = (pageCache[errorRoute.path] || pageCache[errorRoute.pattern])?.page
			|| await loadPage(errorRoute, errorData);

		// such as when updating the current page failed
		if (!progress.hidden && progress.current && progress.current != errorPage)
			await Promise.resolve(progress.current.hide(event));

		await doShow(errorPage, errorData);
	}
	catch(e)
	{
		// whatever went wrong, the loading page mustn't be left up. Not hiding it isn't worth hiding the original error for
		await Promise.resolve().then(hideLoading).catch(() => {});
		throw error;
	}

	await hideLoading();

	// record where we are, with the error page as the one which is showing
	if (event.action == 'load')
		completeLoad(data, errorPage);
	else if (!progress.history)
		await handleHistoryAction(event, url, data, errorPage);
	else if (stack[stackPointer])
		stack[stackPointer].page = errorPage;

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
	// page refresh
	else if(stack[stackPointer].data.route.url == data.route.url)
	{
		stack[stackPointer].page = page;
		stack[stackPointer].data = data;
		delete stack[stackPointer].shownPath;
	}
	// page replacement via address bar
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

async function showRoute(routeResult, url, data, event, progress)
{
	var getPage = null
	if (pageCache[routeResult.path])
		getPage = pageCache[routeResult.path].page;
	else if (pageCache[routeResult.pattern])
		getPage = pageCache[routeResult.pattern].page;
	else
		getPage = loadPage(routeResult, data)

	// handle initial page
	if (event.action == 'load')
	{
		await showLoading();
		
		const page = await getPage;
		await doShow(page, data);
		await hideLoading();

		completeLoad(data, page);

		return page;
	}

	let currentState = stack[stackPointer];

	// if we're staying on the same page, usually caused by a hash change. Not when redirected, as the page we'd be staying on
	// is the one which failed, so isn't showing
	if (shownPath(currentState) == routeResult.path && !event.redirects) {
		progress.history = true;
		handleHistoryAction(event, url, data, currentState.page);
		const page = await getPage;
		await doUpdate(page, data);
		return page;
	}

	currentState.data.scrollY = window.scrollY;

	await showLoading();

	const results = await Promise.all([
		currentState.page.hide(event),
		getPage
	]);

	const page = results[1];
	progress.hidden = true;

	progress.history = true;
	handleHistoryAction(event, url, data, page);

	await doShow(page, data);
			// .catch(e => {
			// 	// TODO: what case is this?
			// 	manuallyAdjustingHistory = () => manuallyAdjustingHistory = false;
			// 	if (event.action == 'back')
			// 		history.go(1);
			// 	else if (event.action == 'fwd')
			// 		history.go(-1);
			// });
	await hideLoading();
	return page
}

async function doShow(page, data) {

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
	else if(event.action == 'back')
	{
		stackPointer -= event.distance;
		delete stack[stackPointer].shownPath;
		emitUrlChanged(url);
	}
	else if (event.action == 'fwd')
	{
		stackPointer += event.distance;
		delete stack[stackPointer].shownPath;
		emitUrlChanged(url);
	}
	// the entry keeps its url and data, so that returning to it shows its own page again, but the page now showing is
	// another, which is the one to hide or update next
	else if (event.action == 'show')
	{
		stack[stackPointer].page = page;
		stack[stackPointer].shownPath = data.route.path;
	}
}

// the path of the page showing for a stack entry, which differs from the entry's own after show()
function shownPath(frame)
{
	return frame.shownPath ?? frame.data.route.path;
}

function doNavigate(url, data) {

	if (url === 'goal') {
		url = goal ? goal.url : data?.fallback || getPath(options.defaultPageName);
		data = goal?.data || {}
		goal = null;
	}

	return showPage(url, data, { action: 'push', distance: 0 });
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
		let message = stack[stackPointer]?.page?.beforeHide?.();
		if (message)
		{
			e.preventDefault();
			// for older browsers. None show the message itself
			e.returnValue = message;
		}
	});

	// TODO: why isnt this awaited?
	let url = window.location.pathname + window.location.search + window.location.hash;
	showPage(url, restoreData(url), { action: 'load', distance: 0 }).catch(e => console.error(e));

	async function handlePopstate(context, direction, distance) {

		if (manuallyAdjustingHistory) {
			await manuallyAdjustingHistory(context, { action: direction, distance });
			return;
		}

		// TODO: whats going on here?
		if (direction == 'back')
			Object.assign(context.data, backData);
		backData = {};

		showPage(context.data.route.url, context.data, { action: direction, distance }).then(page => {
			// set page as it can be missing in the case of refreshes
			context.page = page;
		}).catch(e => console.error(e));
	}

	function handleBeforeHidePart1(lastNavDirection) {
		// if we're ignoring beforeHide this navigation
		if (handlingBeforeHide === 'ignore') {
			handlingBeforeHide = false;
			return false;
		}

		// if we have a before-unload confirm to show
		if (stack[stackPointer].page.beforeHide && options.beforeHide && handlingBeforeHide === false) {
			beforeHideNavDirection = lastNavDirection;

			var interrupt = stack[stackPointer].page.beforeHide();
			if (interrupt) {
				handlingBeforeHide = 'step1';

				// do this in a new thread, you cant call history actions from inside a history-aciton-handler
				window.setTimeout(() => {
					// undo the navigation so the URL remains correct whilst we show the confirm dialog
					if (beforeHideNavDirection == 'fwd')
						history.back();
					else if (beforeHideNavDirection == 'back')
						history.forward();
				}, 1);

				return true;
			}
		}

		// we've finished beforeHiding
		if (handlingBeforeHide === 'step2')
		{
			handlingBeforeHide = false;
			beforeHideNavDirection = null;
		}

		return false;
	}

	function handleBeforeHidePart2() {
		if (handlingBeforeHide !== 'step1')
			return false;

		if(manuallyAdjustingHistory)
			return false;

		// do the beforeHide action, then...
		options.beforeHide(stack[stackPointer].page.beforeHide()).then(result => {

			// if the user confirmed, redo the original action
			if (result)
			{
				handlingBeforeHide = 'step2';

				if (beforeHideNavDirection == 'fwd')
					history.forward();
				else if (beforeHideNavDirection == 'back')
					history.back();
			}
			else
			{
				handlingBeforeHide = false;
				beforeHideNavDirection = null;
			}
		});

		return true;
	}

	// listen for browser navigations
	window.addEventListener("popstate", async e => {
		// Every entry page manager knows about has an id, so one without is new, made by the browser, such as by setting
		// location.hash or following a link to a #fragment which wasn't intercepted. It's treated as a navigation to it,
		// which as it's the same page, updates it
		if (!e.state && !manuallyAdjustingHistory)
		{
			let url = window.location.pathname + window.location.search + window.location.hash;
			showPage(url, null, { action: 'push', distance: 0, browser: true }).catch(e => console.error(e));
			return;
		}

		let newUid = -1;
		let newPointer = -1;
		let context = null;
		
		// only while rewriting history, which doesn't need a context
		if (e.state)
		{
			newUid = e.state.uid
			for (var i = 0; i < stack.length; i++)
			{
				if (stack[i].uid == newUid)
				{
					context = stack[i];
					newPointer = i;
					break;
				}
			}
		}

		// by position, not uid: a replaced entry gets a new, highest, uid wherever it is
		let lastNavigationDirection = newPointer > stackPointer ? 'fwd' : 'back';
		let distance = Math.abs(newPointer - stackPointer);
		
		var interrupted = handleBeforeHidePart2();
		if (interrupted)
			return;

		var interrupted = handleBeforeHidePart1(lastNavigationDirection);
		if (interrupted)
			return;

		await handlePopstate(context, lastNavigationDirection, distance);
	});

	
	if(storageAvailable())
	{
		window.addEventListener("beforeunload", () => {

			let stackToSerialize = stack.map(s => ({
				uid: s.uid,
				data: s.data
			}));
			let stackToStore = {
				stack: stackToSerialize,
				stackPointer
			}
			window.sessionStorage.setItem('stack', JSON.stringify(stackToStore));
		});
	}
}

function expandOnlyHash(url)
{
	if(url.startsWith('#'))
	{
		// the current url, with any hash it has replaced by this one
		let currentUrl = stack[stackPointer].data.route.url;
		return currentUrl.split('#')[0] + url;
	}

	return url;
}

export function navigate(url, data, checkBeforeHide = true) {

	url = expandOnlyHash(url);

	if (checkBeforeHide === true && options.beforeHide && stack[stackPointer].page.beforeHide) {

		var interrupt = stack[stackPointer].page.beforeHide();
		if (interrupt) {
			options.beforeHide(interrupt).then(result => {
				if (result)
					doNavigate(url, data).catch(e => console.error(e));
			});
			return;
		}
	}

	doNavigate(url, data).catch(e => console.error(e));
}

export function replace(url, data) {
	url = expandOnlyHash(url);
	return showPage(url, data, { action: 'replace', distance: 0 });
}

export function show(url, data) {
	return showPage(url, data, { action: 'show', distance: 0 });
}

export function back(data, checkBeforeHide) {
	backData = data || {};
	handlingBeforeHide = checkBeforeHide === false ? 'ignore' : false;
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
			defaultPage = await loadPage(defaultPageRouteResult, {});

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

				emitUrlChanged(currentState.data.route.url)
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

export class PageShowError extends Error {
	constructor(url, message, data, action) {
		super(message || 'Error showing requested page')

		// Maintains proper stack trace for where our error was thrown (only available on V8)
		if (Error.captureStackTrace)
			Error.captureStackTrace(this, PageShowError)

		this.name = 'PageShowError'
		this.url = url;
		this.data = data;
		this.action = action;
	}
}