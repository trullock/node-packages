# Page Manager

Page Manager runs a single page web app. It shows one page at a time, keeps the address bar and the browser's history in
step with what's shown, and makes the browser's Back, Forward and Reload buttons behave as people expect.

It handles:

- **Navigating** between pages, with or without adding to history
- **Back, forward and reload**, including across page loads, by keeping its own record of history
- **Loading pages lazily**, fetching a page's markup and code only when it's first needed
- **Caching pages**, so that returning to a page doesn't rebuild it
- **Unsaved changes**, asking before leaving a page
- **Signing in**, by interrupting navigation to some pages, and continuing afterwards
- **Failures**, by redirecting from a page, or showing an error page
- **Removing history**, such as the steps of a finished wizard

It has no dependencies other than [@trullock/router](https://github.com/trullock/node-packages/tree/main/router), and
doesn't need any particular UI framework: the real apps using it have Vue pages, for example.

Page Manager has some known defects, which are listed in [ARCHITECTURE.md](ARCHITECTURE.md) and have tests in
[tests/browser](tests/browser/README.md). This readme describes how it's meant to work. Where it doesn't yet, it says so.

- [Getting started](#getting-started)
- [Concepts](#concepts)
- [Registering pages](#registering-pages)
- [Writing pages](#writing-pages)
- [The data pages are given](#the-data-pages-are-given)
- [Starting up](#starting-up)
- [Navigating](#navigating)
- [Back, forward and reload](#back-forward-and-reload)
- [Unsaved changes](#unsaved-changes)
- [Signing in](#signing-in)
- [Redirecting](#redirecting)
- [Errors](#errors)
- [Removing history](#removing-history)
- [Caching](#caching)
- [Events](#events)
- [API reference](#api-reference)
- [Testing](#testing)
- [Changelog](#changelog)

## Getting started

```
npm install @trullock/page-manager
```

A complete, if minimal, app:

```html
<body>
	<nav><a href="/">Home</a> <a href="/things/1">Thing 1</a></nav>
	<main id="pages"></main>
	<script type="module" src="app.js"></script>
</body>
```

```js
import * as pageManager from '@trullock/page-manager';
import { Page } from '@trullock/page-manager';

// Each page's markup is an element, made here, but usually fetched or rendered
function loadMarkup() {
	let $div = document.createElement('div');
	$div.style.display = 'none';
	return $div;
}

pageManager.registerPage({ name: 'loading', route: '/loading', loadMarkup, pageClass: class extends Page { } });
pageManager.registerPage({ name: 'error-404', route: '/404', loadMarkup, pageClass: class extends Page { } });
pageManager.registerPage({ name: 'error', route: '/error', loadMarkup, pageClass: class extends Page { } });
pageManager.registerPage({ name: 'root', route: '/', loadMarkup, pageClass: class extends Page { } });

pageManager.registerPage({
	name: 'view-thing',
	route: '/things/{thingId}',
	loadMarkup,
	pageClass: class extends Page {
		show(opts) {
			this.$page.textContent = 'Thing ' + opts.thingId;
			super.show(opts);
		}
	}
});

window.addEventListener('DOMContentLoaded', async () => {
	await pageManager.init({
		attachMarkup: $html => document.getElementById('pages').append($html)
	});

	// make links navigate within the app
	document.addEventListener('click', e => {
		let $a = e.target.closest('a');
		if (!$a || e.ctrlKey || e.metaKey || $a.target || $a.origin != location.origin)
			return;
		e.preventDefault();
		pageManager.navigate($a.pathname + $a.search + $a.hash);
	});

	await pageManager.ready();
});
```

The server must return the same HTML for every URL in the app, so that any of them can be loaded directly.

## Concepts

**Pages.** A page is a class, and some markup. Each page is registered with a name and a route, such as `/things/{thingId}`.
Page Manager makes an instance of the class the first time the page is needed, and keeps it.

**Showing and hiding.** Only one page is shown at a time. Navigating hides the current page and shows the next. Pages show and
hide themselves: Page Manager tells them when.

**Updating.** Going to another URL for the page which is already showing, such as one with a different query string or hash,
*updates* the page rather than hiding and showing it.

**The loading page.** A page named `loading` (configurable) is shown while the next page loads, then hidden. It must be
registered.

**The stack.** Page Manager keeps its own record of the browser's history: one entry per history entry, with the URL, the data
the page was shown with, and the page. It needs this because browsers don't let a page see or change its history. The stack is
saved to session storage when the page unloads, so that it survives reloads, and going back and forward across page loads.

**Actions.** Every time a page is shown, it's for one of these reasons, given to the page as `opts.event.action`:

| Action | Meaning |
|---|---|
| `load` | The page was loaded, by opening the app, reloading, or typing an address |
| `push` | `navigate()`, adding a history entry |
| `replace` | `replace()`, changing the current history entry, or `refresh()`, which doesn't change history |
| `back`, `fwd` | The browser's Back or Forward buttons, or `back()` |
| `show` | `show()`, showing a page without changing the URL or history |

## Registering pages

Register every page before calling `init()`:

```js
registerPage({
	name: 'view-thing',
	route: '/things/{thingId}',
	pageClass: ViewThingPage,
	loadMarkup: routeResult => fetchMarkup(routeResult.name)
});
```

| Option | |
|---|---|
| `name` | The page's name, used to build its URL with `getPath()` |
| `route` | The page's [route](#routes) |
| `namedRoutes` | Instead of `name` and `route`, an object of several, such as `{ 'list-things': '/things', 'list-my-things': '/my-things' }`. Each shares the same page class |
| `pageClass` | The page's class. Or: |
| `loadPageClass` | A function returning the page's class, or a promise of it. It's called when the page is first needed, so the page's code can be loaded lazily |
| `loadMarkup` | **Required.** A function returning the page's markup as an element, or a promise of one. It's given the route result (see [`pageInterrupt`](#signing-in)), and called once per route |
| `cacheMarkupBy` | `'path'` (the default) for a separate page for each URL path, or `'route'` for one page shared by all URLs of the route. See [Caching](#caching) |
| `extra` | Anything else to keep with the route, such as whether it needs signing in. It's available to `pageInterrupt` as `routeResult.data.extra` |

Names and routes must be unique.

### Routes

Routes are handled by [@trullock/router](https://github.com/trullock/node-packages/tree/main/router#patterns), which has the
details. In brief:

| Pattern | Matches |
|---|---|
| `/things` | Exactly `/things` |
| `/things/{thingId}` | `/things/1`, with `thingId: '1'` |
| `/archive/:year:/:month:` | `/archive`, `/archive/2024` and `/archive/2024/12`. Optional parameters must be at the end |
| `/files/{path*}` | `/files/a/b/c`, with `path: 'a/b/c'` |

- **Query strings** are always captured, so don't need to be in the route.
- **A trailing slash makes a different URL**: `/things/` doesn't match `/things`.
- **Case matters**: `/Things` doesn't match `/things`.
- **Parameters are decoded**: `/things/a%20b` gives `thingId: 'a b'`.
- **`hash`, `query` and `__proto__`** can't be used as parameter names.

To build a URL from a page's name, use `getPath()`, which encodes the values:

```js
getPath('view-thing', { thingId: 'a b' });                       // '/things/a%20b'
getPath('view-thing', { thingId: 1, query: { tab: 'history' } }); // '/things/1?tab=history'
getPath('view-thing', { thingId: 1, hash: 'comments' });          // '/things/1#comments'
```

The hash is encoded too, leaving readable the characters which are allowed in one, such as `/` and `?`, as browsers do.

### Pages which must be registered

| Page | Name, by default | Option to change it |
|---|---|---|
| The loading page | `loading` | `loadingPageName` |
| The page for unknown URLs, and for `PageNotFoundError` | `error-404` | `error404PageName` |
| Optional: the page for `PageForbiddenError` | `error-403` | `error403PageName` |
| The default page, used when there's nowhere else to go | `root` | `defaultPageName` |
| Optional: the error page, shown when a page fails | `error` | `errorPageName` |

The names are page names, not URLs. Their routes can be anything, but should be ones nobody needs to visit: the loading page,
for example, is never navigated to.

## Writing pages

Pages can extend `Page`, a base class exported by Page Manager:

```js
import { Page } from '@trullock/page-manager';

class ViewThingPage extends Page {
	async show(opts) {
		this.title = 'Thing ' + opts.thingId;
		await super.show(opts);
	}
}
```

It shows and hides the page by setting `style.display`, so the page's markup should start hidden that way, such as with
`style="display: none"`. It has a `title` property to set, and does nothing in `boot` and `update`. Override any method to do
more, calling `super` to keep what it does. Its `visible` property says whether it's showing.

Pages don't have to extend it: any class with the methods below will do, which is useful when pages show and hide themselves
another way, such as with a CSS class.

A page class can have any of these. Only the constructor, `show` and `hide` are needed in practice, as something has to make
the page visible:

```js
class ViewThingPage {
	// the markup, cloned from what loadMarkup returned, and already in the document
	constructor($page) {
		this.$page = $page;
		this.$name = $page.querySelector('.name');
	}

	// the tab's title, read after each show and update
	get title() { return 'Thing ' + this.thing.name; }

	// once, before the page is first shown
	async boot(opts) { }

	// each time the page is shown
	async show(opts) {
		this.thing = await getThing(opts.thingId);
		this.$name.textContent = this.thing.name;
		this.$page.style.display = 'block';
		window.scroll(0, opts.scrollY || 0);
	}

	// when going to another URL for this page, which is already showing
	async update(opts) { return this.show(opts); }

	// each time the page is hidden
	async hide(event) {
		this.$page.style.display = 'none';
	}

	// optional: return a message to ask before leaving, or nothing not to
	beforeHide() {
		return this.changed ? 'Leave without saving?' : null;
	}

	// optional: called by purgeCache() before the page is discarded
	destroy() { }
}
```

Any method may return a promise. Page Manager waits for it before carrying on.

| Method | Called |
|---|---|
| `constructor($page)` | Once, when the page is first needed. The markup is already in the document, but hidden |
| `boot(opts)` | Once, after the constructor, with the data for the URL the page was first needed for. Pages are cached, so this isn't called for later visits |
| `show(opts)` | Each time the page is shown, with the data for the URL it's being shown for. The page must make itself visible |
| `update(opts)` | Instead of `hide` and `show`, when going to another URL for the same page while it's showing. See [Caching](#caching) for when that is |
| `hide(event)` | Each time the page is hidden, with the event for the navigation away. The page must make itself invisible. If it fails, the error is logged and the navigation carries on |
| `beforeHide()` | Before leaving the page. See [Unsaved changes](#unsaved-changes) |
| `destroy()` | By `purgeCache()` |
| `title` | After each `show` and `update`, to set the tab's title. If it's `null` or `undefined`, the title is left as it is |

**Scrolling** is up to the page. Page Manager scrolls to the top before `show`, and gives the page `opts.scrollY`, the
position it was left at, when it's returned to by going back or forward. Pages which load content need to scroll once it's
there.

**Visibility** is also up to the page. `show` must make the page visible, and `hide` invisible, however suits the app.

## The data pages are given

`boot`, `show` and `update` are given an object, `opts`, with:

| Property | |
|---|---|
| Each parameter | Path parameters, query parameters and the hash, by name, decoded. `/things/1?tab=history#notes` gives `thingId: '1'`, `tab: 'history'` and `hash: 'notes'` |
| `route.url` | The URL, as requested |
| `route.path` | The URL's path, without the query string or hash |
| `route.name` | The page's name, as registered |
| `route.params` | The parameters again, on their own |
| `event.action` | Why the page is being shown. See [Actions](#concepts) |
| `event.distance` | For `back` and `fwd`, how many entries were moved |
| `originalEvent` | The event when this history entry was first made |
| `scrollY` | The scroll position the page was left at, when it's returned to |
| `error` | For the error page only, what went wrong. See [Errors](#errors) |
| Anything else | Data passed to `navigate()`, `replace()`, `show()` or `back()` |

### Data belongs to a navigation

Data passed to `navigate()`, `replace()`, `show()` or `back()` belongs to that showing of the page, just as the URL's
parameters do. So:

- **Returning to the history entry** gives the page the same data again, with the event updated. That includes going back
  and forward, `refresh()`, reloading the page, and returning to the entry across a page load.
- **A new navigation has its own data**, even to the same URL. `navigate('/things/1')` gives the page no data, even if the
  last visit to `/things/1` had some.
- **Loading a URL afresh**, such as by typing it, is a new navigation, so has no data.

### Data must be JSON

Across page loads, the data is kept as JSON in session storage, so it must be JSON: an object whose values are strings,
finite numbers, booleans, `null`, and arrays and plain objects of them. Values which are `undefined` are allowed, and treated as
absent.

`navigate()`, `replace()`, `show()` and `back()` check the data they're given, and throw a `TypeError` for anything else, such
as a date, a class instance, a function, or an object which refers to itself. The error says which value is the problem:

```
TypeError: Data passed to navigate() must be JSON, but data.when is a Date. ...
```

Pass ids rather than objects, and dates as strings, such as from `toISOString()`.

Pages can add to the data they're given. Anything they add which can't be stored is left out when storing, so it won't be there
after a page load.

Query parameters which appear more than once are arrays (`?tag=a&tag=b` gives `tag: ['a', 'b']`), and ones with no value are
`null` (`?flag` gives `flag: null`).

### Reserved names

`route`, `event`, `originalEvent`, `scrollY` and `error` are Page Manager's own data, so:

- **Parameters** with these names, such as `?event=launch`, aren't added to `opts` directly. Read them from `opts.route.params`,
  as in `opts.route.params.event`.
- **Data** passed to `navigate()`, `replace()`, `show()` or `back()` can't use them: they throw a `TypeError`.

## Starting up

Call `init()` once all pages are registered, then `ready()` when the app is ready to show its first page:

```js
await pageManager.init({ /* options */ });
await signInFromStoredSession();
await pageManager.ready();
```

`init()` shows the loading page, so it's up while the app does anything else it needs to before showing a page, such as
signing in. `ready()` then shows the page for the current URL, and starts listening to the browser's Back and Forward buttons.

It returns a promise, resolved once the first page is showing, with that page. If the first page redirects, that's the page
redirected to, and if it fails, the error page. It doesn't reject: any failure is logged to the console.

| Option | Default | |
|---|---|---|
| `attachMarkup` | Appends to `document.body` | `($html) => {}`. Adds a page's markup to the document |
| `prepareMarkup` | Nothing | `($html) => {}`. Called for each page's markup before it's attached, for anything common to all pages |
| `pageInterrupt` | Never interrupts | See [Signing in](#signing-in) |
| `beforeHide` | Never asks | See [Unsaved changes](#unsaved-changes) |
| `loadingPageName` | `'loading'` | See [Pages which must be registered](#pages-which-must-be-registered) |
| `error404PageName` | `'error-404'` | |
| `error403PageName` | `'error-403'` | |
| `errorPageName` | `'error'` | |
| `defaultPageName` | `'root'` | |

Links aren't handled automatically, as apps differ in which ones they want handled. The [Getting started](#getting-started)
example shows a typical click handler.

## Navigating

| Function | URL | History | |
|---|---|---|---|
| `navigate(url, data)` | Changes | Adds an entry | As following a link |
| `replace(url, data)` | Changes | Changes the current entry | So that going back doesn't return to the current page |
| `show(url, data)` | Doesn't change | Doesn't change | Shows another page in place of the current one |
| `refresh()` | Doesn't change | Doesn't change | Shows the current entry's page again, with the data it was shown with. Usually that's an update, with action `replace` |
| `back(data)` | Changes | Moves back an entry | As the Back button |

`url` is a path, with any query string and hash, such as `/things/1?tab=history`. For `navigate()` and `replace()`, it can
also be just a hash, such as `#notes`, which is short for the current URL with that hash in place of any it has, or just a
query string, such as `?page=2`, which is short for the current path with that query string. `data` is optional, and given to
the page along with its parameters.

Each returns once it's started, rather than when the page is showing, except `replace()`, `show()` and `refresh()`, which return
a promise of the page shown, or of `null` if another navigation took over first.

`replace()` with the URL of the entry before the current one collapses the two, rather than leaving two neighbouring entries for
the same page.

### Showing a page without navigating

`show()` shows a page in place of the current one, leaving the URL and history as they were. The history entry keeps its URL and data, so reloading, or going back to the entry later, shows the entry's own page
again. Until then, the page shown is the one the next navigation hides, or updates if it goes to a URL for the same page.

### Navigating before the last navigation has finished

Pages can take a while to load or hide, and people don't wait. A navigation which starts before the last one has finished takes
over from it: the last one stops, and its page is never shown, so only the latest navigation counts. This applies to clicking
links, pressing Back and Forward, and calling `navigate()` and the like, in any combination.

The navigation which takes over does to history what the unfinished one would have, so the page which was never shown isn't
left in history. Clicking a second link before the first has loaded, for example, leaves one new entry, for the second.

This is also how pages [redirect](#redirecting).

The same applies during the first page load, before any page has been shown. A link clicked, or `navigate()` or `replace()`
called, takes the place of the page loading, and `show()` shows its page in place of the page loading, keeping the URL. Calling
`refresh()` starts the page load again.

### Going to the same page

Going to another URL for the page which is showing updates it, rather than hiding and showing it. This is what happens when
only the query string or hash changes, and with `cacheMarkupBy: 'route'`, for any URL of the route.

## Back, forward and reload

Page Manager follows the browser's Back and Forward buttons, showing the right page for the entry with the data it had, and the
`back` or `fwd` action. Jumping several entries at once, from the buttons' menus, works the same way.

**Reloading** shows the current page afresh, with action `load`, and keeps the entries around it, so Back and Forward still work.

**Typing an address**, or following a link from elsewhere, adds an entry after the current one, as in any website, discarding any
entries which were ahead.

**Going back across a page load**, such as to before a reload, works whether or not the browser restored the page from its
back/forward cache.

This relies on session storage. See [Without session storage](#without-session-storage) for what happens without it.

**Hash changes made by the browser**, such as by setting `location.hash` or following a `#fragment` link the app doesn't
intercept, add an entry as `navigate()` would. As it's the same page, the page is updated, with the `push` action.

Page Manager gives every history entry an id, its position in history, and the data its page was shown with, stored in
`history.state` under `uid`, `index` and `data`. Apps can use `history.state` for their own purposes, as long as they keep
those. Browsers limit how much history state can hold, which is another reason to keep data passed with navigations small.

### Without session storage

Page Manager keeps its record of history in session storage, so that it survives page loads. Some browsers don't have session
storage, and Page Manager then carries on with less.

**When it's missing.** Session storage can be unavailable when:

- the person has blocked sites from saving data, in general or for this site, which most browsers allow. Reading
  `window.sessionStorage` may then throw an error, which Page Manager allows for
- the app is in an iframe on another site, and the browser blocks third-party storage, as Chrome can when third-party cookies are
  blocked
- the app is in an iframe sandboxed without `allow-same-origin`
- the app is in an Android app's WebView which hasn't turned DOM storage on (`setDomStorageEnabled(true)`)
- storage is turned off in the browser's advanced settings, such as Firefox's `dom.storage.enabled`
- it's full. Session storage holds about 5MB for the site in a tab, so this is unlikely

Private browsing has session storage in current browsers. Safari before version 11 (2017) had none in private browsing, but is
long out of use.

**What still works.** Navigating, back and forward, unsaved changes, redirects, errors and removing history all work as normal
until the next page load. After a page load, such as reloading:

- the page loaded is shown with the data it was given, from its own history entry
- going back and forward shows the right pages, with their data, and Page Manager learns about each entry as it's visited

**What doesn't.** After a page load, Page Manager only knows about the entries visited since, so:

- `removeHistory()`, and `navigate()` with `removeHistory`, can't remove entries from before the page load. Finishing a wizard
  which was reloaded part way through leaves the earlier steps in history
- `replace()` with the URL of an entry from before the page load doesn't collapse the two, so going back shows the same page
  again
- `printStack()` only shows the entries visited since

## Unsaved changes

To ask before leaving a page, such as a form with unsaved changes, give the page a `beforeHide` method, and Page Manager a
`beforeHide` option to ask with:

```js
pageManager.init({
	beforeHide: message => showConfirmDialog(message)   // a promise of true to leave, or false to stay
});

class EditThingPage {
	beforeHide() {
		return this.changed ? 'You have unsaved changes. Leave anyway?' : null;
	}
}
```

Before leaving a page, Page Manager calls its `beforeHide()`. If that returns a message, Page Manager calls the `beforeHide`
option with it, and only leaves if that resolves to `true`.

It asks whenever the page would be hidden, however that happens: by `navigate()`, `replace()`, `show()`, `back()`, or the
browser's Back and Forward buttons, including jumping several entries at once. It doesn't ask when the page would only be
[updated](#going-to-the-same-page), such as for another hash or query on the same page, as nothing is lost. `refresh()` updates
the page, so doesn't ask either, unless the page was shown by `show()`, when it hides it to show the entry's own page.

For Back and Forward, the browser has already moved by the time Page Manager knows, so it moves back again while it asks, then
moves on again if confirmed. Pressing Back or Forward again while it asks moves back again, without asking twice.

To skip asking, such as having just saved, pass `false` as the last argument: `navigate(url, data, false)`,
`replace(url, data, false)`, `show(url, data, false)`, `refresh(false)` or `back(data, false)`.

If the page's `beforeHide()` fails, the error is logged to the console and it's taken to have nothing to ask about, so that
the page can still be left. If the `beforeHide` option fails, the error is logged and it's taken as an answer to stay.

If `back(data)` is cancelled, its data is discarded, rather than kept for a later Back.

### Leaving the app

When leaving the app altogether, by closing the tab, reloading, typing an address or going to another site, the browser asks
with its own prompt instead. The app's dialog can't be used, as the browser won't wait for an answer, so:

- the browser asks if the current page's `beforeHide()` returns a message, whether or not the `beforeHide` option is set
- the browser shows its own wording, such as "Changes you made may not be saved". The message isn't shown
- browsers only ask if the person has interacted with the page, such as by clicking or typing

`removeHistory()` doesn't ask, as you stay on the page.

## Signing in

`pageInterrupt` is called before every page is shown, and can show another page instead, such as one for signing in:

```js
pageManager.init({
	pageInterrupt: async routeResult => {
		if (routeResult.data.extra.requiresSignIn && !currentUser)
			return { url: pageManager.getPath('sign-in') };
		return null;
	}
});

pageManager.registerPage({ name: 'my-account', route: '/account', extra: { requiresSignIn: true }, /* ... */ });
```

It's given the route result, which has:

| Property | |
|---|---|
| `name` | The page's name |
| `path` | The URL's path |
| `pattern` | The page's route |
| `params` | The URL's parameters |
| `data.extra` | The `extra` option the page was registered with |

It returns `{ url }` to show that page instead, or nothing to carry on. It may return a promise.

If it fails, such as when checking whether someone is signed in does, the error page is shown, as for any
[error](#the-error-page). If interrupts keep sending a page to another page which is interrupted too, such as a sign-in page
which itself needs signing in, the error page is shown after 10.

The interrupting page is shown with the same action as the original navigation. After a `navigate()`, its URL is in the address
bar. After a page load, the requested URL stays in the address bar.

Page Manager remembers the URL which was interrupted, called the goal. Once signed in, navigate to it:

```js
pageManager.navigate('goal', { fallback: '/account' });
```

This goes to the goal, with the data it was requested with. If there isn't one, such as when someone went to sign in of their
own accord, it goes to `fallback`, or the default page. A goal is only used once.

## Redirecting

A page sometimes needs to show another page instead, for reasons of its own, such as a sign-in page when someone is already
signed in. It does so by calling `replace()` or `navigate()` from its `boot()` or `show()`, and returning straight away:

```js
class SignInPage {
	show(opts) {
		if (currentUser) {
			pageManager.replace('/');
			return;
		}
		// ...
	}
}
```

The new navigation [takes over](#navigating-before-the-last-navigation-has-finished) from the one which was showing the page,
so the redirecting page is never shown, and isn't left in history: going back from the page redirected to doesn't return to it.
`replace()` and `navigate()` behave the same here, as both take the redirecting page's place. Calling `show()` instead shows the
other page while leaving the redirecting page's URL in the address bar.

This works however the page was reached: by `navigate()`, `replace()`, `show()`, `refresh()`, back, forward or a page load.

The page must return after redirecting, as code after `replace()` still runs. If pages keep redirecting, such as a page
redirecting to itself, the error page is shown after 10 redirects in a row, each taking over from the last.

Only navigations started by the page count, from its `boot()`, `show()` or `update()`, so people clicking quickly never see
it. A navigation counts as started by a person when it's Back or Forward, the address bar, an answer to whether to leave a page
with [unsaved changes](#unsaved-changes), or is started while the browser is handling something they did, such as from a click
handler. So call `navigate()` straight from the handler, before any `await`, as a navigation started after one is taken to be
the page's. A page which redirects later, such as from a timer, isn't counted, so its loops aren't caught.

## Errors

### Pages which don't exist, or aren't allowed

When what a page shows doesn't exist, such as a thing whose id isn't found, throw a `PageNotFoundError` from `boot()`, `show()`
or `update()`. The page named by `error404PageName` is shown in its place, as for a URL which doesn't match any route:

```js
import { PageNotFoundError, PageForbiddenError } from '@trullock/page-manager';

class ViewThingPage {
	async show(opts) {
		let thing = await getThing(opts.thingId);
		if (!thing)
			throw new PageNotFoundError('Thing not found');
		if (!thing.canBeSeenBy(currentUser))
			throw new PageForbiddenError('This thing is private');
		// ...
	}
}
```

Similarly, `PageForbiddenError` shows the page named by `error403PageName`.

Like a server's error pages, these are shown in place of the page which threw:

- The URL stays in the address bar, so reloading, or coming back to it later, tries again.
- Nothing is added to history, so going back works as normal.
- The page is given the error as `opts.error`, and the failing page's route as `opts.route`.

The message is optional. If there's no page with the name given, the error page is shown instead.

### Unknown URLs

A URL which doesn't match any route shows the page named by `error404PageName` in the same way, given a `PageNotFoundError`.
For unknown URLs, `opts.route.name` is `null`.

### The error page

Anything else a page throws from `boot()`, `show()` or `update()` is an error, and the page named by `errorPageName`
(`'error'` by default) is shown in its place, in the same way:

```js
pageManager.registerPage({
	name: 'error',
	route: '/error',
	loadMarkup,
	pageClass: class extends Page {
		show(opts) {
			this.$page.textContent = 'Something went wrong: ' + opts.error.message;
			super.show(opts);
		}
	}
});
```

The error is also logged with `console.error`. If there's no page with that name, or the error page fails too, nothing is shown
in place of the failing page.

## Removing history

Sometimes history should forget pages, such as the steps of a wizard. Having stepped through a wizard to its result, going back
should return to the page before the wizard, rather than through its steps:

```
/things  →  /things/add/1  →  /things/add/2  →  /things/add/3  →  /things/1
```

Remove the steps as you go to the result, by passing `removeHistory` to `navigate()`:

```js
pageManager.navigate('/things/1', null, {
	removeHistory: entry => entry.data.route.path.startsWith('/things/add/')
});
```

History is then `/things  →  /things/1`. The predicate is called with each entry up to the current one, and its index, and
returns `true` to remove it. Entries after the current one, if you'd gone back, are discarded anyway, as by any navigation. Each
entry has:

| Property | |
|---|---|
| `data` | The data the page was shown with, including `route` |
| `page` | The page instance. This may be missing for entries from before the last page load, as pages aren't saved |
| `uid` | An internal id |

The options object can also have `checkBeforeHide`, which is otherwise the third argument.

To remove entries while staying on the current page, call `removeHistory(predicate)`. The current entry is never removed, and
entries after it are kept. It returns a promise, resolved when it's done. Before the first page has been shown, there's nothing
to remove, so it does nothing.

### How it works

Browsers can't remove history entries. They can only add one after the current entry, which discards any entries after that.
So Page Manager goes back to the last entry it's keeping as it is, then adds the entries after that again, and then the new
page. In the example above, it goes back three entries to `/things`, then adds `/things/1`, which discards the steps. It takes
a moment, and the address bar changes as it does.

If an entry it goes back to was made by an earlier page load, such as by typing an address, the browser loads that page, and
Page Manager carries on when it has.

**It never goes back past another site.** If the person visited another site and came back, that site's entries are between
the app's in the browser's history. Going back past them could leave the app on the other site, and browsers may give a page
returned to that way an out of date copy of session storage, so Page Manager couldn't carry on. So entries before another
site's are kept, whatever the predicate says, and the first entry after it is treated as the first entry, below.

**The first entry can only be replaced.** If it's removed, the next entry kept takes its place. Going back from the first
entry would leave the app, so Page Manager never does. If nothing can be added after
it, a copy of it is left after it, as the only way to discard the entries being removed. It's the same page, so going forward
to it only updates the page. This happens if a wizard started on the first page loaded, such as one opened from a link in an
email.

For a single step, `replace()` is simpler: replacing the last step with the result removes the step from history.

## Caching

Once a page has been made, it's kept, so going back to it is quick and it keeps its state.

| `cacheMarkupBy` | Pages | Example, with route `/things/{thingId}` |
|---|---|---|
| `'path'` (default) | One for each URL path | `/things/1` and `/things/2` are separate pages, each booted once. The query and hash don't count |
| `'route'` | One for all URLs of the route | `/things/1` and `/things/2` share a page, booted once, and shown again with new parameters |

Paths are compared exactly, so case and trailing slashes count.

A page's markup is loaded once for each route, then cloned for each page made from it.

`purgeCache()` discards pages, such as to reset the app on signing out. Each page discarded has its `destroy()` method called,
if it has one, and its markup removed from the document, and is made afresh if it's needed again. The pages in use are kept:
the loading page, the page showing, and any part way through being shown or hidden.

## Events

Page Manager fires `page-manager.url-changed` on `window` when a navigation has changed the URL in the address bar and shown its
page, including on the first page load:

```js
window.addEventListener('page-manager.url-changed', e => {
	console.log(e.detail.url);
});
```

This is useful for highlighting the current link in a menu, or recording page views. It fires once for each page shown, so:

- a page which [redirects](#redirecting) doesn't count, only the page it redirects to
- a navigation which another [takes over](#navigating-before-the-last-navigation-has-finished) from doesn't count
- `show()`, `refresh()` and `removeHistory()` don't count, as the URL doesn't change
- a page which fails counts, as its URL is in the address bar, even though an error page is shown

## API reference

| Export | |
|---|---|
| `registerPage(options)` | Registers a page. See [Registering pages](#registering-pages) |
| `init(options)` | Starts Page Manager, showing the loading page. See [Starting up](#starting-up) |
| `ready()` | Shows the first page, and starts following history. Resolves with the first page, once it's showing |
| `getPath(name, values)` | Builds a page's URL. `values` has its parameters, with query values under `query`, and the hash under `hash` |
| `navigate(url, data, options)` | Goes to a URL, adding a history entry. `url` can be `'goal'`, or just a hash. `data` must be [JSON](#data-must-be-json), here and below. `options` is `{ checkBeforeHide = true, removeHistory }`, or just `checkBeforeHide`. See [Removing history](#removing-history) |
| `replace(url, data, checkBeforeHide = true)` | Goes to a URL, changing the current history entry |
| `show(url, data, checkBeforeHide = true)` | Shows a page without changing the URL or history |
| `refresh(checkBeforeHide = true)` | Updates the current page |
| `back(data, checkBeforeHide = true)` | Goes back an entry. `data` is added to the page's data |
| `removeHistory(predicate)` | Removes history entries, staying on the current page |
| `purgeCache()` | Discards cached pages |
| `printStack()` | Logs the stack to the console, for debugging |
| `Page` | A base class for pages. See [Writing pages](#writing-pages) |
| `PageNotFoundError` | Thrown by a page to show the 404 page in its place. `new PageNotFoundError(message)` |
| `PageForbiddenError` | Thrown by a page to show the 403 page in its place. `new PageForbiddenError(message)` |

## Testing

Page Manager's behaviour depends on real browser history, page loads and the back/forward cache, so it's tested in a real
browser rather than a simulated one. The tests are in [tests/browser](tests/browser/README.md), and use
[Playwright](https://playwright.dev) to drive the browser.

### Running the tests

```
npm install
npx playwright install chromium
npm run test:browser
```

The second command downloads the browser, and is only needed once.

Tests for known defects fail until they're fixed. Each test's name starts with its id, such as `[A2]`, which matches its
instructions in [MANUAL.md](tests/browser/MANUAL.md) and, for defects, [ARCHITECTURE.md](ARCHITECTURE.md). A failing test says
which step failed, and what the app's state was at the time.

These options can be set as environment variables:

| Variable | Effect |
|---|---|
| `BROWSER` | `chromium` (the default), `chrome` or `msedge` as installed on the computer, or `firefox` or `webkit` after `npx playwright install firefox webkit` |
| `HEADED=1` | Shows the browser, running one test at a time |
| `SLOWMO=500` | Waits this many milliseconds before each action, running one test at a time |
| `ONLY=A2,A3` | Runs only the tests with these ids |
| `BFCACHE=0` | Turns off the back/forward cache, in Chromium-based browsers. It's on by default, as in real browsers |
| `NOSTORAGE=1` | Runs every test without session storage. Tests which check entries from before a page load fail, as Page Manager can't know them then. See [Without session storage](#without-session-storage) |
| `CONCURRENCY=4` | Sets how many tests run at once |
| `SRC=path` | Tests another copy of the `src` folder |
| `EXECUTABLE=path` | Uses a particular browser executable |

For example, to watch a single test in slow motion:

```
HEADED=1 SLOWMO=700 ONLY=A2 npm run test:browser
```

The browser tests aren't `npm test`, which is run when the package is published, where there's no browser.

### Testing by hand

Every test can also be followed by hand, to check what the automated version does:

1. Run `npm run test:app`, which serves the test app at <http://localhost:4571>. Set `PORT` to use another port.
2. Follow the instructions for a test in [MANUAL.md](tests/browser/MANUAL.md).

The app shows its pages on the left, and a panel on the right with links, buttons which call Page Manager, settings, and its
live state: the URL, which pages are visible, Page Manager's stack, the page methods called, and any errors.

Start each test in a new tab, and let each step finish before starting the next, unless a step says to act quickly.
MANUAL.md explains the rest.

### Changing the tests

Tests are in `tests/browser/specs`, one file per area. Each is a list of steps, and each step knows both how to do itself in
the browser and how to describe itself to a person. MANUAL.md is generated from them, so after changing a test, run:

```
npm run test:manual
```

[tests/browser/README.md](tests/browser/README.md) has more detail.

## Changelog

Each release lists what's changed. **Upgrading** says what to change in an app, for breaking changes and for behaviour which an
app might rely on.

### 3.0.0

Uses `@trullock/router` 3.

#### Upgrading from 2.x

**Routes match most specific first.** Of two pages whose routes match a URL, the one with the more specific route is shown, whatever
order they were registered in: `/things/new` before `/things/{thingId}`, and a fixed path segment before a parameter in general (the
router's README, "Matching", has the rules). Before, the page registered first was shown. Check any routes which overlap.

### 2.0.0

This includes breaking changes.

#### Upgrading from 1.x

Work through these steps in order. Steps 1 to 7 are needed for the app to work. Step 8 is behaviour to check.

**1. Update the packages**

```
npm install @trullock/page-manager@2
```

This brings in [@trullock/router 2](https://github.com/trullock/node-packages/tree/main/router#changelog). If the app also uses
the router directly, update it to 2 as well. Both need browsers from 2021 onwards: Chrome 93, Firefox 92, Safari 15.4, or later.

**2. Replace `PageShowError`**

`PageShowError` has been removed, and importing it fails, so every use needs changing. Search the app for it:

| Was | Now |
|---|---|
| `throw new PageShowError(url, message, data, 'replace')` | `pageManager.replace(url, data); return;` |
| `throw new PageShowError(url, message, data, 'push')`, to redirect | `pageManager.replace(url, data); return;` |
| `throw new PageShowError(url, message)`, with no action | `pageManager.show(url, data); return;` |
| `throw new PageShowError('/error/404', ...)` or similar, for something which doesn't exist | `throw new PageNotFoundError(message)` |
| `throw new PageShowError('/account/forbidden', ...)` or similar, for something which isn't allowed | `throw new PageForbiddenError(message)` |

Import `PageNotFoundError` and `PageForbiddenError` from `@trullock/page-manager`.

When redirecting, **return straight away** after calling `replace()` or `show()`, as code after it still runs. Wrappers which
call a page's methods, such as for Vue components, must pass on whatever `boot()` and `show()` throw, unchanged. See
[Redirecting](#redirecting) and [Errors](#errors).

**3. Check the data passed with navigations**

Data passed to `navigate()`, `replace()`, `show()` and `back()` must now be JSON, as it's kept across page loads. Anything else,
such as dates, class instances, functions, or objects which refer to themselves, makes them throw a `TypeError` saying which
value is the problem. Previously it was accepted, but came back changed after a reload, or stopped history being stored at all.
Search the app for calls with a second argument, and pass ids or strings instead. See [Data must be JSON](#data-must-be-json).

Data can't have properties called `route`, `event`, `originalEvent`, `scrollY` or `error` either, as Page Manager uses them,
and passing such data also throws.

**4. Register the error pages**

| Page | Name, by default | Needed for |
|---|---|---|
| The 404 page | `error-404`, or `error404PageName` | Unknown URLs, and `PageNotFoundError` |
| The 403 page | `error-403`, or `error403PageName` | `PageForbiddenError`. Optional: without it, the error page is shown |
| The error page | `error`, or `errorPageName` | Anything else a page throws. Optional: without it, nothing is shown |

These are now shown **in place** of the page which failed, so they no longer have URLs of their own in the address bar. They're
given the error as `opts.error`, and the failing page's route as `opts.route`. For an unknown URL, `opts.route.name` is `null`.

If the app already has a page named `error`, it's now used as the error page, so check it copes with `opts.error`. To have no
error page, set `errorPageName` to a name which isn't registered.

**5. Check routes and links**

Router 2 matches and builds URLs differently:

- **Trailing slashes matter.** `/things/` no longer matches `/things`. Check links, redirects and routes, and remember links from
  outside the app, such as in emails.
- **Parameters are decoded.** Remove any `decodeURIComponent()` of parameters, or values containing `%` will be decoded twice.
- **`getPath()` encodes values.** Don't encode them first. Query values go under `query`, as in
  `getPath('list', { query: { page: 2 } })`.
- **Some routes are now invalid**, and `registerPage()` throws for them: optional parameters other than at the end of the path,
  and parameters called `hash`, `query` or `__proto__`.
- **Case matters for caching.** `/things/AbC` and `/things/abc` are now separate pages.

**6. Check pages which read parameters with reserved names**

URL parameters called `route`, `event`, `originalEvent`, `scrollY` or `error` are no longer copied onto `opts`, as they clashed
with Page Manager's own data, and broke history. Pages which read one, such as `opts.event` meaning `?event=`, should read
`opts.route.params.event` instead. See [Reserved names](#reserved-names).

**7. Check pages which compare the action**

`refresh()` now gives pages the `replace` action. Previously `opts.event.action` was `undefined` after a refresh. Pages which do
something different for `replace`, such as skipping work, now do so on refresh as well.

**8. Behaviour to check**

These need no changes, but an app might rely on how things used to work:

- **`ready()` resolves once the first page is showing**, with that page. It used to resolve straight away, so anything after
  `await pageManager.ready()` now runs later, after the first page's `boot()` and `show()`. Don't await it from code which
  those need to run first.
- **Quick navigations.** A navigation which starts before the last has finished now takes over from it, so the last is never
  shown. A page's `show()` may be called, and then the page hidden or never shown, if someone moves on quickly. Clicking two
  links in quick succession leaves one history entry, for the second.
- **Redirects leave no trace.** A page which redirects isn't left in history, so going back from the page redirected to doesn't
  return to it.
- **Redirect loops** show the error page after 10 redirects in a row from pages' `boot()`, `show()` or `update()`. Navigations
  started by people, such as clicking quickly while pages load, don't count, as long as the app navigates straight from its
  click handler, before any `await`.
- **`purgeCache()` keeps the pages in use, and removes the rest.** The loading page and the page showing are no longer
  discarded. Pages whose class has a static `existingDomSelector` property no longer have their markup left in the document,
  as that's no longer supported.
- **A page whose `hide()` or `beforeHide()` fails can be left.** The error is logged. Previously a failing `hide()` showed the
  error page, and a failing `beforeHide()` stopped the page being left at all.
- **`replace()`, `show()` and `refresh()` return a promise** of the page shown, or of `null` if another navigation took over.
- **Hash changes made by the browser update the page.** Setting `location.hash`, or a `#fragment` link the app doesn't
  intercept, adds an entry and updates the page with the `push` action, firing `page-manager.url-changed`. Previously it showed
  the first page that was loaded.
- **Data is restored on page loads.** Data passed to `navigate()` and so on is now restored when its history entry is loaded
  again: by reloading, or returning to it across a page load. Previously the page got none.
- **Leaving the app asks.** The browser now prompts before leaving the app when the current page's `beforeHide()` returns a
  message, whether or not the `beforeHide` option is set. The app's own dialog is no longer opened as the page unloads.
- **Removing history while navigating.** `navigate(url, data, { removeHistory })` removes entries, such as a wizard's steps, as
  it goes to the next page. Where an app called `removeHistory()` just before `navigate()`, use this instead. See
  [Removing history](#removing-history).
- **`removeHistory()` keeps entries ahead, and never removes the current entry.** Entries after the current one were
  previously discarded, and the predicate could match the current one.
- **The entry left after the first** when removing everything but one entry is now a copy of the page you're on, rather than
  the default page.
- **Entries before another site's can't be removed.** If someone visited another site and came back, entries from before that
  are kept, as going back past another site isn't safe. See [Removing history](#removing-history).
- **`replace()` and `show()` ask about unsaved changes.** Like `navigate()`, they now call the page's `beforeHide()` and the
  `beforeHide` option, and only go if confirmed. Pass `false` as the third argument not to ask, as for `navigate()`. A page
  redirecting from `boot()` or `show()` isn't asked about, as no page is showing then.
- **Going to the same page doesn't ask.** `navigate()` to another hash or query of the page which is showing, and Back and Forward
  between such entries, no longer ask, as the page is updated rather than left.
- **`Page` is exported**, as a base class for pages. Apps with their own can keep it. See [Writing pages](#writing-pages).
- **A page with no title leaves the tab's title as it is.** Previously a `null` or `undefined` title set the title to "null"
  or "undefined".
- **The hash is encoded and decoded.** `getPath()` now encodes `values.hash`, and pages are given `opts.hash` and
  `opts.route.params.hash` decoded, so `#caf%C3%A9` gives `'café'`. Previously both were left as they were. Remove any
  `decodeURIComponent()` of the hash.
- **`page-manager.url-changed` fires once a page is showing.** It used to fire as soon as the URL changed, so it also fired for
  pages which redirected, and once for each entry `removeHistory()` rewrote. Apps recording page views from it will record
  fewer, and the event now comes after the page's `show()` rather than before.
- **`history.state` is used for every entry.** Page Manager stores an id, position and data in every history entry, under
  `uid`, `index` and `data`, keeping anything else there. Ids are no longer small numbers counting up from 0.
- **Tabs open during the upgrade.** Entries made by page loads before the upgrade have no id, so going back to one is treated as
  a new entry. This only affects tabs which were open at the time.

#### Upgrading from before 1.0

Changes before 1.0 weren't recorded. From the 0.14 source, as well as everything above:

- `registerPage(name, route, pageClass)` became `registerPage({ name, route, pageClass, loadMarkup })`. Several routes for one
  page are now given as `namedRoutes`.
- The `fetchPath` and `fetchPageTemplate` options were replaced by each page's `loadMarkup`.
- Settings kept as static properties of page classes, such as whether a page needs signing in, now go in `registerPage()`'s
  `extra` option. `pageInterrupt` is given `routeResult.data.extra`, rather than `route.pageClass`.
- `routeResult.routeName` became `routeResult.name`.
- The `pages` export was removed.

**Fixed**

- The published package contains only the source and readme, not the tests (63 files down to 4)
- Removing history, or collapsing entries with `replace()`, after a reload no longer throws and breaks history (A5)
- The loading page is no longer left up after an unexpected error (A14)
- Going back through a page which failed, or navigating after a page failed to load, no longer throws (E7, E8)
- Navigating after `show()` hides the page which was shown, rather than leaving it visible alongside the next (A7)
- Navigating to just a hash, such as `navigate('#notes')`, when the URL already has one, goes to the URL with the new hash,
  rather than dropping both (A10)
- `refresh()` gives pages a proper event, and doesn't change history, even when the entry before has the same URL (A9)
- Hash changes made by the browser no longer show the wrong page (A11)
- Going back to the first entry after a reload, or across pages loaded by typing an address, shows the right page, with the
  stack in step (A2, A13)
- Going back after signing in, when interrupted on a page load, goes back to the sign-in page's entry (A12)
- URL parameters called `route`, `event`, `originalEvent`, `scrollY` or `error` no longer overwrite Page Manager's own data,
  which broke going back, and let a link set the scroll position (A8)
- Going forward after replacing an entry that isn't the last moves forward, rather than being treated as going back, and asks
  first if the page has unsaved changes (A3)
- The browser asks before leaving the app with unsaved changes (A15)
- An unknown URL shows the 404 page, rather than doing nothing, or leaving the loading page up on a page load (A1, B8)
- Pressing Back or Forward, or clicking links, in quick succession shows the right page, and only that page (A4)
- Going back from a page redirected to by `navigate()` no longer returns to the redirecting page (A6)
- Redirecting works from `replace()`, `show()`, `refresh()` and after confirming unsaved changes (B10)
- A page being loaded by two navigations at once is only made once (A4)
- Data which can't be stored as JSON no longer stops history being stored, which made a reload forget every other entry (A17).
  Such data is now refused when passed, and anything a page adds to its data which can't be stored is left out
- Data no longer comes back changed after a page load, as only JSON is accepted (B12)
- `purgeCache()` no longer discards the loading page and the page showing, leaving nothing visible (B7)
- An error in `pageInterrupt` shows the error page, rather than doing nothing, or leaving the loading page up on a page load
- An interrupt which sends a page to itself shows the error page, rather than hanging the browser
- If the `beforeHide` option fails on Back, Page Manager no longer stops asking, and Back working, on that page
- Removing history twice at once, or navigating while history is being removed, no longer loses one of them
- Replacing with the URL of an entry from before another site's no longer rewrites history across it
- Clicking 11 links in quick succession, while pages are loading, no longer shows the error page, "Too many redirects" (B16)
- `removeHistory()` before the first page has been shown does nothing, rather than failing (B17)
- `navigate('?page=2')` goes to the current path with that query string, rather than the root page
- `page-manager.url-changed` no longer fires for pages which redirect, or for each entry `removeHistory()` rewrites (A18)
- `getPath()` encodes the hash, so the entry's URL matches the address bar (B13)
- Without session storage, Back and Forward after a reload show the right pages, rather than changing the URL but not the page
  (B9), and pages are given the data they were shown with
- Removing history, finishing a wizard and collapsing entries work without session storage. Where reading
  `window.sessionStorage` throws, as when site data is blocked, they stopped part way, leaving the browser on an earlier entry
- Redirecting by `show()` during the first page load, or calling `show()`, `refresh()` or `navigate('#hash')` then, no longer
  throws and breaks history (A16)
- Jumping several entries back or forward from a page with unsaved changes keeps the address bar where it was while asking,
  and if cancelled (B1)
- Going back from a page with unsaved changes after removing history asks once and goes back one entry, rather than two (B2)
- `replace()` and `show()` ask about unsaved changes (B11)
- Pressing Back again while asking about unsaved changes no longer asks twice
- Removing history from the first entry no longer leaves the app (B3), and from an entry other than the last keeps you where you
  were (B4)
- Removing history no longer leaves an incomplete entry for the default page (B5), and collapsing entries finishes before the
  page is shown (B6)
- Removing history works when an entry it goes back to was made by an earlier page load
- Moving through history, to remove entries or ask about unsaved changes, allows for other sites' entries between the app's, so
  never lands on another site. Removing history never goes back past another site's entries

### Earlier versions

Changes before 2.0.0 weren't recorded.
