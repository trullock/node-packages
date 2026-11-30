import * as pageManager from '@trullock/page-manager';

const { PageNotFoundError, PageForbiddenError } = pageManager;
const $ = selector => document.querySelector(selector);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// --- settings, kept for the life of the tab so that they survive page loads ---

// kept before session storage might be made unavailable, below. noStorage is in local storage, as it can't be in session storage
const tabStorage = window.sessionStorage;
const storageFor = name => name == 'noStorage' ? localStorage : tabStorage;

const settings = {
	get: name => (storageFor(name).getItem('fixture.' + name) ?? (name == 'unsaved' ? 'yes' : 'no')) == 'yes',
	set: (name, value) => storageFor(name).setItem('fixture.' + name, value ? 'yes' : 'no')
};

// as when a browser has session storage turned off, which Page Manager uses to remember history across page loads
if (settings.get('noStorage'))
	Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Session storage is turned off', 'SecurityError'); } });

document.querySelectorAll('[data-setting]').forEach($input => {
	$input.checked = settings.get($input.dataset.setting);
	$input.addEventListener('change', () => settings.set($input.dataset.setting, $input.checked));
});

// Browsers may keep a page they're leaving just as it is (the back/forward cache), in case you come back to it. Not all do,
// and none do always, so it has to work both ways. This makes the browser forget any it's kept.
if (settings.get('noCache'))
	await fetch('/_clear-cache');

// --- pages ---

const log = [];
// errors thrown by page manager's functions when the panel called them
const refused = [];
// each page's instance, by its element
const pages = new Map();
const events = [];
const counts = { loadMarkup: {}, loadPageClass: {}, prepareMarkup: 0, attachMarkup: 0 };

window.addEventListener('page-manager.url-changed', e => events.push(e.detail.url));

function record(method, name, opts)
{
	// the loading page comes and goes constantly, and is covered by which pages are visible
	if (name != 'loading')
		log.push(`${method} ${name}` + (opts ? ` (${opts.event?.action})` : ''));
}

function add(name, routes, behaviour = {})
{
	class FixturePage {
		constructor($page) {
			this.$page = $page;
			pages.set($page, this);
			$page.dataset.page = name;
			$page.innerHTML = `<h1>${name}</h1><p class="params"></p><p class="boot"></p>`;
			if (behaviour.html)
				$page.insertAdjacentHTML('beforeend', behaviour.html);
		}

		get title() { return 'Page ' + name; }

		render(opts) {
			this.$page.querySelector('.params').textContent = JSON.stringify(opts.route?.params);
			this.data = opts;
		}

		async boot(opts) {
			record('boot', name);
			this.$page.querySelector('.boot').textContent = 'booted for ' + opts.route?.url;
			await behaviour.boot?.(opts);
		}

		async show(opts) {
			record('show', name, opts);
			// a page which redirects returns straight away, without showing itself
			if (await behaviour.show?.(opts) === false)
				return;
			this.render(opts);
			this.$page.style.display = 'block';
			// as the real apps do
			if (name != 'loading')
				setTimeout(() => window.scroll(0, opts.scrollY || 0), 1);
		}

		async update(opts) {
			record('update', name, opts);
			await behaviour.update?.(opts);
			this.render(opts);
		}

		async hide() {
			record('hide', name);
			if (behaviour.hide)
				behaviour.hide();
			if (behaviour.slowHide)
				await wait(behaviour.slowHide);
			this.$page.style.display = 'none';
		}

		destroy() { record('destroy', name); }
	}

	if (behaviour.dirty)
		FixturePage.prototype.beforeHide = () => settings.get('unsaved') ? `Leave ${name}?` : null;
	if (behaviour.beforeHide)
		FixturePage.prototype.beforeHide = behaviour.beforeHide;

	pageManager.registerPage({
		...(typeof routes == 'string' ? { name, route: routes } : { namedRoutes: routes }),
		...(behaviour.lazy ? { loadPageClass: async () => { counts.loadPageClass[name] = (counts.loadPageClass[name] || 0) + 1; await wait(50); return FixturePage; } } : { pageClass: FixturePage }),
		loadMarkup: async () => {
			counts.loadMarkup[name] = (counts.loadMarkup[name] || 0) + 1;
			if (behaviour.slowLoad)
				await wait(behaviour.slowLoad);
			let $div = document.createElement('div');
			$div.style.display = 'none';
			return $div;
		},
		...behaviour.options
	});
}

// pages which redirect, as real ones do, by navigating from show() and returning
const redirect = (method, url) => ({ show() { pageManager[method](url); return false; } });
const errorMessage = '<p>Error: <span class="error"></span></p>';
const showError = name => ({ html: errorMessage, show(opts) { document.querySelector(`[data-page=${name}] .error`).textContent = opts.error?.message ?? ''; } });

add('loading', '/loading');
add('error-404', '/404', showError('error-404'));
add('error-403', '/403', showError('error-403'));
add('root', '/');
for (let name of ['a', 'b', 'c', 'd'])
	add(name, '/' + name);
// 800ms, so that there's time to do things by hand whilst it's hiding or loading
for (let name of ['slow1', 'slow2', 'slow3'])
	add(name, '/' + name, { slowHide: 800 });
add('slow-load', '/slow-load', { slowLoad: 800 });
add('slow-show', '/slow-show', { show: () => wait(800) });
add('item', '/item/{id}');
add('wizard', '/wizard/{step}');
add('done', '/done');
add('shared', '/shared/{id}', { options: { cacheMarkupBy: 'route' } });
add('multi', { 'multi-one': '/multi/one', 'multi-two': '/multi/two/{id}' });
add('lazy', '/lazy', { lazy: true });
add('filters', '/filters');
add('dirty', '/dirty', { dirty: true });
add('dirty2', '/dirty2', { dirty: true });
add('forbidden', '/forbidden');
// the default errorPageName
add('error', '/error', showError('error'));
add('secure', '/secure', { options: { extra: { auth: true } } });
// its interrupt check fails, as checking whether someone is signed in might
add('auth-down', '/auth-down', { options: { extra: { authDown: true } } });
// its interrupt sends it to itself, as a misconfigured app's might
add('auth-loop', '/auth-loop', { options: { extra: { authLoop: true } } });
// it hides, then fails, as a page tidying up might
add('crash-hide', '/crash-hide', { hide() { document.querySelector('[data-page=crash-hide]').style.display = 'none'; throw new Error('crash in hide'); } });
add('crash-ask', '/crash-ask', { beforeHide() { throw new Error('crash in beforeHide'); } });
add('sign-in', '/sign-in', { html: '<button data-do="signIn">Sign in</button>' });
add('fail-replace', '/fail-replace', redirect('replace', '/'));
add('fail-replace-a', '/fail-replace-a', redirect('replace', '/a'));
add('fail-push', '/fail-push', redirect('navigate', '/forbidden'));
add('fail-show', '/fail-show', redirect('show', '/a'));
add('redirect-boot', '/redirect-boot', { boot() { pageManager.replace('/a'); } });
add('missing', '/missing', { show() { throw new PageNotFoundError('Thing not found'); } });
add('missing-boot', '/missing-boot', { boot() { throw new PageNotFoundError('Thing not found in boot'); } });
add('denied', '/denied', { show() { throw new PageForbiddenError('Not yours'); } });
add('crash', '/crash', { show() { throw new Error('crash'); } });
add('crash-boot', '/crash-boot', { boot() { throw new Error('crash in boot'); } });
add('crash-update', '/crash-update', { update() { throw new Error('crash in update'); } });
add('fail-to-crash', '/fail-to-crash', redirect('replace', '/crash'));
add('loop', '/loop', redirect('replace', '/loop'));

// pages using Page Manager's own base class, rather than the test app's
function addPlain(name, route, title)
{
	pageManager.registerPage({
		name,
		route,
		loadMarkup: () => { let $div = document.createElement('div'); $div.style.display = 'none'; $div.innerHTML = `<h1>${name}</h1>`; return $div; },
		pageClass: class extends pageManager.Page {
			constructor($page) {
				super($page);
				$page.dataset.page = name;
				if (title)
					this.title = title;
			}
		}
	});
}
addPlain('plain', '/plain', 'Plain page');
addPlain('untitled', '/untitled');

// --- panel ---

const links = ['/', '/a', '/b', '/c', '/d', '/item/1', '/item/2', '/item/AbC', '/item/aBc', '/shared/1', '/shared/2', '/multi/one', '/multi/two/2', '/lazy',
	'/filters', '/plain', '/untitled', '/wizard/1', '/wizard/2', '/wizard/3', '/slow1', '/slow2', '/slow3', '/slow-load', '/slow-show', '/dirty', '/dirty2', '/secure', '/auth-down', '/auth-loop', '/crash-hide', '/crash-ask', '/sign-in', '/fail-replace', '/fail-replace-a', '/fail-push', '/fail-show', '/redirect-boot', '/missing', '/missing-boot', '/denied', '/crash', '/crash-boot', '/crash-update', '/fail-to-crash', '/loop', '/nowhere', '/a/'];
$('#links').innerHTML = links.map(url => `<a href="${url}">${url}</a>`).join(' ');

document.addEventListener('click', e => {
	let $a = e.target.closest('a');
	if (!$a || e.ctrlKey || e.metaKey)
		return;
	e.preventDefault();
	pageManager.navigate($a.pathname + $a.search + $a.hash);
});

let answer = null;
function reply(value) {
	$('#dialog').style.display = 'none';
	answer?.(value);
	answer = null;
}

// a path prefix, e.g. /item
const matches = value => frame => frame.data.route.path.startsWith(value);

const commands = {
	navigate: value => pageManager.navigate(value),
	navigateWithData: value => pageManager.navigate(value, { some: 'data' }),
	navigateWithReserved: value => pageManager.navigate(value, { event: 'mine' }),
	navigateWithDate: value => pageManager.navigate(value, { when: new Date() }),
	navigateWithCycle: value => { let data = { some: 'data' }; data.self = data; return pageManager.navigate(value, data); },
	navigateToItemHash: value => pageManager.navigate(pageManager.getPath('item', { id: 1, hash: value })),
	replace: value => pageManager.replace(value),
	replaceNoCheck: value => pageManager.replace(value, null, false),
	show: value => pageManager.show(value),
	hash: value => { location.hash = value; },
	remove: value => pageManager.removeHistory(matches(value)),
	// as a wizard's last step would, going to its result without the steps in history
	finishWizard: () => pageManager.navigate('/done', null, { removeHistory: entry => entry.data.route.path.startsWith('/wizard/') }),
	removeAll: () => { let { frames } = readStack(); let last = frames.findIndex(f => f.current); return pageManager.removeHistory((f, i) => i != last); },
	refresh: () => pageManager.refresh(),
	back: () => pageManager.back({ some: 'from back' }),
	backNoCheck: () => pageManager.back({ some: 'from back' }, false),
	purge: () => pageManager.purgeCache(),
	nativeLink: () => { let $a = document.createElement('a'); $a.href = '#section'; $a.addEventListener('click', e => e.stopPropagation()); document.body.append($a); $a.click(); $a.remove(); },
	clear: () => { log.length = 0; events.length = 0; errors.length = 0; refused.length = 0; },
	// as a page might, adding something which can't be stored to the data it was given
	pollute: () => { let page = pages.get(document.querySelector('[data-page][style*="block"]:not([data-page=loading])')); let x = {}; x.self = x; page.data.extra = x; },
	signIn: () => { settings.set('signedIn', true); $('[data-setting=signedIn]').checked = true; return pageManager.navigate('goal', { fallback: '/c' }); },
	leave: () => reply(true),
	stay: () => reply(false)
};

document.addEventListener('click', e => {
	let command = e.target.dataset?.do;
	if (!command)
		return;
	// shown in the panel, as an app would show them, rather than left uncaught
	try { Promise.resolve(commands[command]($('#value').value)).catch(e => refused.push(e.message)); }
	catch (e) { refused.push(e.message); }
});

// --- state, shown in the panel and read by the tests ---

// printStack is the only view of the stack which page manager gives
function readStack()
{
	let lines = [], error = null, original = console.log;
	console.log = line => lines.push(line);
	try { pageManager.printStack(); }
	catch (e) { error = e.message; }
	finally { console.log = original; }

	return {
		pointer: Number(/-?\d+/.exec(lines[0])[0]),
		error,
		frames: lines.slice(1).map(line => {
			// urls can contain spaces, if something has given page manager one unencoded
			let [, current, uid, url, action] = /^(->)?\s*UID: (\S+) URL: (.*?) action: (\S+)/.exec(line);
			return { current: !!current, uid, url, action };
		})
	};
}

function getState()
{
	let $pages = [...document.querySelectorAll('[data-page]')];
	let $visible = $pages.filter($page => $page.style.display == 'block');
	let domCounts = {};
	$pages.forEach($page => domCounts[$page.dataset.page] = (domCounts[$page.dataset.page] || 0) + 1);
	let stack = readStack();
	let $page = $visible.find($page => $page.dataset.page != 'loading');
	let params = $page?.querySelector('.params')?.textContent;

	return {
		url: location.pathname + location.search + location.hash,
		visible: $visible.map($page => $page.dataset.page),
		title: document.title,
		stack: stack.frames.map(f => (f.current ? '>' : '') + f.url),
		pointer: stack.pointer,
		stackError: stack.error,
		params: params ? JSON.parse(params) : null,
		boot: $page?.querySelector('.boot')?.textContent ?? null,
		error: $page?.querySelector('.error')?.textContent ?? null,
		// data passed to navigate(), and so on, rather than from the url
		some: $page ? pages.get($page)?.data?.some ?? null : null,
		// what kind of thing data.when is, as passed by navigateWithDate
		when: (when => when === undefined ? null : when instanceof Date ? 'Date' : typeof when)($page ? pages.get($page)?.data?.when : undefined),
		dialog: $('#dialog').style.display == 'block' ? $('#dialog p').textContent : null,
		scroll: Math.round(window.scrollY),
		historyState: history.state,
		log: [...log],
		events: [...events],
		errors: [...errors],
		refused: [...refused],
		domCounts,
		counts
	};
}

window.fixture = { getState, pageManager };

setInterval(() => {
	let s = getState();
	$('#state').textContent = [
		`URL:            ${s.url}`,
		`Visible pages:  ${s.visible.join(', ')}`,
		`Title:          ${s.title}`,
		`Stack:          ${s.stack.join('  ')}${s.stackError ? '  (broken: ' + s.stackError + ')' : ''}`,
		`Stack pointer:  ${s.pointer}`,
		`Params:         ${JSON.stringify(s.params)}`,
		`Booted:         ${s.boot}`,
		`Error:          ${s.error}`,
		`Data (some):    ${s.some}`,
		`Data (when):    ${s.when}`,
		`history.state:  ${JSON.stringify(s.historyState)}`,
		`Scroll:         ${s.scroll}`,
		`Pages in DOM:   ${JSON.stringify(s.domCounts)}`,
		`Markup loads:   ${JSON.stringify(s.counts.loadMarkup)}`,
		`Class loads:    ${JSON.stringify(s.counts.loadPageClass)}`
	].join('\n');
	$('#log').textContent = s.log.join('\n');
	$('#events').textContent = s.events.join('\n');
	$('#errors').textContent = s.errors.join('\n');
	$('#refused').textContent = s.refused.join('\n');
}, 100);

// --- start ---

await pageManager.init({
	attachMarkup: $html => { counts.attachMarkup++; $('#pages').append($html); },
	prepareMarkup: () => { counts.prepareMarkup++; },
	// to try it without an error page. Otherwise it's the default, "error"
	...(settings.get('noErrorPage') ? { errorPageName: 'no-such-page' } : {}),
	pageInterrupt: async route => {
		if (route.data.extra.authDown)
			throw new Error('Sign-in service unavailable');
		if (route.data.extra.authLoop)
			return { url: '/auth-loop' };
		return route.data.extra.auth && !settings.get('signedIn') ? { url: pageManager.getPath('sign-in') } : null;
	},
	beforeHide: message => settings.get('askFails') ? Promise.reject(new Error('Dialog failed')) : new Promise(resolve => {
		answer = resolve;
		$('#dialog p').textContent = message;
		$('#dialog').style.display = 'block';
	})
});
let firstPage = await pageManager.ready();
// what was showing when ready() resolved, and the page it resolved with, for the tests of it
window.whenReady = { visible: getState().visible, page: firstPage?.$page?.dataset.page ?? null };
