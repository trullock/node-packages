import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';
import assert from 'node:assert';

area('Basics', 'Loading the app, and navigating with links.');

scenario({
	id: 'N1', title: 'The first page is shown',
	why: 'A fresh load boots then shows the page for the URL, hides the loading page, and starts a stack of one entry.',
	steps: [
		s.open('/a'),
		s.expect({ url: '/a', page: 'a', title: 'Page a', stack: ['>/a'], calls: ['boot a', 'show a (load)'], events: ['/a'] })
	]
});

scenario({
	id: 'N2', title: 'The root page can be the first page',
	why: 'The root URL is an ordinary route, but has no segments, which makes it a useful edge case.',
	steps: [
		s.open('/'),
		s.expect({ url: '/', page: 'root', stack: ['>/'], events: ['/'] })
	]
});

scenario({
	id: 'N3', title: 'A link pushes a new page',
	why: 'The most basic navigation. The old page is hidden, the new one booted and shown, an entry is added to history, and the app is told that the URL changed.',
	steps: [
		s.open('/a'),
		s.clearLog(),
		s.link('/b'),
		s.expect({ url: '/b', page: 'b', title: 'Page b', stack: ['/a', '>/b'], callsAnyOrder: ['hide a', 'boot b', 'show b (push)'], events: ['/b'] })
	]
});

scenario({
	id: 'N4', title: 'A page is only booted once',
	why: 'Pages are cached, so going to one again shows the existing page rather than making another.',
	steps: [
		s.open('/a'),
		s.link('/b'),
		s.clearLog(),
		s.link('/a'),
		s.expect({ url: '/a', page: 'a', stack: ['/a', '/b', '>/a'], calls: ['hide b', 'show a (push)'], dom: { a: 1, b: 1 } })
	]
});

scenario({
	id: 'N5', title: 'Navigating after going back discards the future',
	why: 'As in any browser, going back and then following a link discards the entries which were ahead.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.back(),
		s.link('/d'),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/b', '>/d'] }),
		s.forward(),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/b', '>/d'] })
	]
});

scenario({
	id: 'N6', title: 'One page can have several routes',
	why: '`namedRoutes` registers one page under several names and URLs.',
	steps: [
		s.open('/multi/one'),
		s.expect({ url: '/multi/one', page: 'multi' }),
		s.link('/multi/two/2'),
		s.expect({ url: '/multi/two/2', page: 'multi', stack: ['/multi/one', '>/multi/two/2'], params: { id: '2' } })
	]
});

scenario({
	id: 'N7', title: 'Page classes can be loaded lazily',
	why: '`loadPageClass` lets a page\'s code be fetched when it\'s first needed. It shouldn\'t be fetched before that.',
	steps: [
		s.open('/a'),
		s.expect({ page: 'a', classes: { lazy: 0 } }),
		s.link('/lazy'),
		s.expect({ url: '/lazy', page: 'lazy', classes: { lazy: 1 } }),
		s.link('/a'), s.link('/lazy'),
		s.expect({ url: '/lazy', page: 'lazy', classes: { lazy: 1 } })
	]
});

scenario({
	id: 'N8', title: 'Scroll position starts at the top, and is restored by going back',
	why: 'Page manager scrolls to the top for a new page, and gives a page the `scrollY` it was left at when it\'s returned to. The page itself does the scrolling, as the real apps\' pages do.',
	steps: [
		s.open('/a'),
		s.scrollTo(500),
		s.link('/b'),
		s.expect({ url: '/b', page: 'b', scroll: 0 }),
		s.back(),
		s.expect({ url: '/a', page: 'a', scroll: 500 })
	]
});

scenario({
	id: 'N9', title: 'navigate() works as a link does',
	why: 'Links call `navigate()`, but apps also call it directly, e.g. after saving a form.',
	steps: [
		s.open('/a'),
		s.navigate('/b?x=1'),
		s.expect({ url: '/b?x=1', page: 'b', stack: ['/a', '>/b?x=1'], params: { x: '1' }, events: ['/a', '/b?x=1'] })
	]
});

scenario({
	id: 'A1', title: 'An unknown URL shows the 404 page',
	why: 'Following a link to a URL with no route should show the page named by `error404PageName`, leaving the requested URL in the address bar.',
	steps: [
		s.open('/a'),
		s.link('/nowhere'),
		s.expect({ url: '/nowhere', page: 'error-404', stack: ['/a', '>/nowhere'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/nowhere'] })
	]
});

scenario({
	id: 'A1-load', title: 'Loading an unknown URL shows the 404 page',
	why: 'The same as A1, for someone arriving by a bad link from elsewhere.',
	steps: [
		s.open('/nowhere'),
		s.expect({ url: '/nowhere', page: 'error-404', stack: ['>/nowhere'] }),
		s.link('/a'),
		s.expect({ url: '/a', page: 'a', stack: ['/nowhere', '>/a'] })
	]
});

scenario({
	id: 'A1-slash', title: 'A trailing slash is a different, unknown, URL',
	why: 'Since router 2, `/a/` isn\'t `/a`. With no route of its own it should show the 404 page.',
	steps: [
		s.open('/b'),
		s.link('/a/'),
		s.expect({ url: '/a/', page: 'error-404', stack: ['/b', '>/a/'] })
	]
});

scenario({
	id: 'B8', title: 'Two unknown URLs in a row both show the 404 page',
	why: 'Both use the same page, but they\'re different URLs, so the 404 page should be hidden and shown again, as it would be for any other pair of URLs.',
	steps: [
		s.open('/b'),
		s.link('/nowhere'),
		s.clearLog(),
		s.link('/a/'),
		s.expect({ url: '/a/', page: 'error-404', stack: ['/b', '/nowhere', '>/a/'], calls: ['hide error-404', 'show error-404 (push)'] })
	]
});

scenario({
	id: 'N10', title: 'Pages can extend Page Manager\'s own Page class',
	why: '\`Page\` is exported, as a base class which shows and hides the page, and sets its title.',
	steps: [
		s.open('/a'),
		s.link('/plain'),
		s.expect({ url: '/plain', page: 'plain', title: 'Plain page', stack: ['/a', '>/plain'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', title: 'Page a' }),
		s.forward(),
		s.expect({ url: '/plain', page: 'plain', title: 'Plain page' })
	]
});

scenario({
	id: 'N11', title: 'A page with no title leaves the tab\'s title as it was',
	why: '\`Page\`\'s title is null unless set. The tab shouldn\'t then say "null".',
	steps: [
		s.open('/a'),
		s.link('/untitled'),
		s.expect({ url: '/untitled', page: 'untitled', title: 'Page a' })
	]
});

const whenReady = (visible, page) => s.step(
	['In the developer tools\' **Console**, run `whenReady`, which the test app sets once `await pageManager.ready()` has finished. It should be:', '', '   ```js', `   { visible: ${JSON.stringify(visible)}, page: ${JSON.stringify(page)} }`, '   ```'],
	async t => assert.deepEqual(await t.page.evaluate(() => window.whenReady), { visible, page }), false);

scenario({
	id: 'Y1', title: 'ready() resolves once the first page is shown',
	why: 'So that an app can do something once its first page is up. It resolves with the page. In the test app, \`/slow-load\` takes 0.8s to load.',
	steps: [
		s.open('/slow-load'),
		whenReady(['slow-load'], 'slow-load')
	]
});

scenario({
	id: 'Y2', title: 'ready() waits for a redirect on the first page',
	why: 'The first page shown is the one redirected to. In the test app, \`/redirect-boot\` redirects to \`/a\` from its \`boot()\`.',
	steps: [
		s.open('/redirect-boot'),
		whenReady(['a'], 'a')
	]
});

scenario({
	id: 'Y3', title: 'ready() resolves with the error page if the first page fails',
	why: 'The failure is shown with the error page, so \`ready()\` resolves with it, rather than rejecting.',
	steps: [
		s.open('/crash'),
		whenReady(['error'], 'error')
	]
});
