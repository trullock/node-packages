import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Redirects and failures', 'A page can redirect, by calling `replace()`, `navigate()` or `show()` from its `boot()` or `show()`, then returning. The test app\'s `fail-` pages do. A page can also throw a `PageNotFoundError` or `PageForbiddenError` to show the 404 or 403 page in its place, and anything else it throws shows the error page.');

scenario({
	id: 'E1', title: 'Redirecting by replace()',
	why: 'A page which calls `replace()` from `show()` is never shown: its entry becomes one for the page it redirects to.',
	steps: [
		s.open('/b'),
		s.link('/fail-replace-a'),
		s.expect({ url: '/a', page: 'a', stack: ['/b', '>/a'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b', '/a'] })
	]
});

scenario({
	id: 'E2', title: 'Redirecting by replace(), on a page load',
	why: 'Someone might arrive at the failing page directly.',
	steps: [
		s.open('/fail-replace-a'),
		s.expect({ url: '/a', page: 'a', stack: ['>/a'] })
	]
});

scenario({
	id: 'E3', title: 'Redirecting by replace(), on a page load with history',
	why: 'As E2, with entries before it.',
	steps: [
		s.open('/c'), s.link('/b'),
		s.typeUrl('/fail-replace-a'),
		s.expect({ url: '/a', page: 'a', stack: ['/c', '/b', '>/a'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/c', '>/b', '/a'] })
	]
});

scenario({
	id: 'E4', title: 'Redirecting by replace(), to the previous page',
	why: 'It would leave two neighbouring entries for that page, so they\'re collapsed (see R4).',
	steps: [
		s.open('/b'), s.link('/a'),
		s.link('/fail-replace-a'),
		s.expect({ url: '/a', page: 'a', stack: ['/b', '>/a'], dom: { a: 1 } }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b', '/a'] })
	]
});

scenario({
	id: 'B5', title: 'Redirecting by replace(), to the first page',
	why: 'As E4, where collapsing leaves just one entry. Both real apps redirect to `/` this way. The first entry can only be replaced, so a copy of it is left ahead, which going forward to only updates.',
	steps: [
		s.open('/'),
		s.link('/fail-replace'),
		s.expect({ url: '/', page: 'root', dom: { root: 1 } }),
		s.link('/a'),
		s.expect({ url: '/a', page: 'a', stack: ['/', '>/a'] }),
		s.back(),
		s.expect({ url: '/', page: 'root', stack: ['>/', '/a'] })
	]
});

scenario({
	id: 'E5', title: 'Redirecting by navigate() reuses the entry',
	why: 'A page which calls `navigate()` from `show()` is never shown, so its entry is reused, as for `replace()`. Otherwise going back would return to it, and it would redirect again.',
	steps: [
		s.open('/a'),
		s.link('/fail-push'),
		s.expect({ url: '/forbidden', page: 'forbidden', stack: ['/a', '>/forbidden'] })
	]
});

scenario({
	id: 'A6', title: 'Back from a page redirected to by navigate()',
	why: 'You should be able to get back to where you were.',
	steps: [
		s.open('/a'),
		s.link('/fail-push'),
		s.back(),
		s.expect({ url: '/a', page: 'a' })
	]
});

scenario({
	id: 'E6', title: 'Redirecting by show() shows the other page in place',
	why: 'A page which calls `show()` from `show()` leaves its URL in the address bar.',
	steps: [
		s.open('/b'),
		s.link('/fail-show'),
		s.expect({ url: '/fail-show', page: 'a', stack: ['/b', '>/fail-show'] })
	]
});

scenario({
	id: 'A7', title: 'Navigating on from a page redirected to by show()',
	why: 'The page which is actually visible is the one to hide.',
	steps: [
		s.open('/b'),
		s.link('/fail-show'),
		s.link('/c'),
		s.expect({ url: '/c', page: 'c', stack: ['/b', '/fail-show', '>/c'] }),
		s.back(),
		s.expect({ url: '/fail-show', page: 'a', stack: ['/b', '>/fail-show', '/c'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b', '/fail-show', '/c'] })
	]
});

scenario({
	id: 'B10', title: 'replace() to a page which redirects',
	why: 'A redirect should work however you get to the page.',
	steps: [
		s.open('/b'), s.link('/c'),
		s.replace('/fail-replace-a'),
		s.expect({ url: '/a', page: 'a', stack: ['/b', '>/a'] })
	]
});

scenario({
	id: 'B10-show', title: 'show() of a page which redirects',
	why: 'As B10.',
	steps: [
		s.open('/b'),
		s.show('/fail-replace-a'),
		s.expect({ url: '/a', page: 'a', stack: ['>/a'] })
	]
});

scenario({
	id: 'B10-confirmed', title: 'Leaving unsaved changes for a page which redirects',
	why: 'As B10. Navigating after confirming is a separate path through the code.',
	steps: [
		s.open('/b'), s.link('/dirty'),
		s.link('/fail-replace-a'),
		s.answer('Leave'),
		s.expect({ url: '/a', page: 'a', stack: ['/b', '/dirty', '>/a'] })
	]
});

scenario({
	id: 'A14', title: 'An unexpected error shows the error page',
	why: 'A page whose \`show\` throws an error is replaced by the page named by \`errorPageName\` (by default "error"), which is given the error. The requested URL stays in the address bar, so that reloading tries again.',
	steps: [
		s.open('/a'),
		s.link('/crash'),
		s.expect({ url: '/crash', page: 'error', error: 'crash', stack: ['/a', '>/crash'] })
	]
});

scenario({
	id: 'A14-boot', title: 'An unexpected error in boot shows the error page',
	why: 'As A14, where the page couldn\'t even be made.',
	steps: [
		s.open('/a'),
		s.link('/crash-boot'),
		s.expect({ url: '/crash-boot', page: 'error', error: 'crash in boot', stack: ['/a', '>/crash-boot'] })
	]
});

scenario({
	id: 'A14-load', title: 'An unexpected error on a page load shows the error page',
	why: 'As A14, when arriving directly.',
	steps: [
		s.open('/crash'),
		s.expect({ url: '/crash', page: 'error', error: 'crash', stack: ['>/crash'] })
	]
});

scenario({
	id: 'A14-update', title: 'An unexpected error updating the current page shows the error page',
	why: 'As A14, for a page which fails when its query changes. The page should be hidden, as the error page is shown in its place. Going back shows the page afresh, rather than updating it, which here works.',
	steps: [
		s.open('/a'), s.link('/crash-update'),
		s.navigate('/crash-update?x=1'),
		s.expect({ url: '/crash-update?x=1', page: 'error', error: 'crash in update', stack: ['/a', '/crash-update', '>/crash-update?x=1'] }),
		s.back(),
		s.expect({ url: '/crash-update', page: 'crash-update', stack: ['/a', '>/crash-update', '/crash-update?x=1'] })
	]
});

scenario({
	id: 'A14-replace', title: 'An unexpected error from replace() shows the error page',
	why: 'As A14, for a replaced entry.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.replace('/crash'),
		s.expect({ url: '/crash', page: 'error', error: 'crash', stack: ['/a', '>/crash'] })
	]
});

scenario({
	id: 'A14-redirect', title: 'A redirect to a page which fails shows the error page',
	why: 'The page redirected to can itself fail.',
	steps: [
		s.open('/a'),
		s.link('/fail-to-crash'),
		s.expect({ url: '/crash', page: 'error', error: 'crash', stack: ['/a', '>/crash'] })
	]
});

scenario({
	id: 'A14-loop', title: 'A page which redirects to itself shows the error page',
	why: 'Rather than going round in circles forever. After 10 navigations, each taking over from the last before it finished, it gives up.',
	steps: [
		s.open('/a'),
		s.link('/loop'),
		s.expect({ url: '/loop', page: 'error', error: "Too many redirects, ending at '/loop'", stack: ['/a', '>/loop'] })
	]
});

scenario({
	id: 'E9', title: 'Reloading the error page tries again',
	why: 'The address bar has the URL of the page which failed, so reloading tries it again, and here it fails again.',
	steps: [
		s.open('/a'), s.link('/crash'),
		s.clearLog(),
		s.reload(),
		s.expect({ url: '/crash', page: 'error', error: 'crash', stack: ['/a', '>/crash'], calls: ['boot crash', 'show crash (load)', 'boot error', 'show error (load)'] })
	]
});

scenario({
	id: 'E10', title: 'Without an error page, an unexpected error leaves nothing visible',
	why: 'If there\'s no page with the name given by \`errorPageName\`, there\'s nothing to show. The loading page still mustn\'t be left up.',
	steps: [
		s.open('/a'),
		s.setting('noErrorPage', true),
		s.reload(),
		s.link('/crash'),
		s.expect({ notLoading: true, frameUrl: null, allowErrors: true })
	]
});

scenario({
	id: 'E7', title: 'Back and forward through a page which fails',
	why: 'One broken page shouldn\'t break the app. Going back passes through the broken page again, which fails again.',
	steps: [
		s.open('/a'),
		s.link('/crash'),
		s.link('/b'),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '/crash', '>/b'] }),
		s.back(),
		s.expect({ url: '/crash', page: 'error', error: 'crash', stack: ['/a', '>/crash', '/b'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/crash', '/b'] }),
		s.jump(2),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '/crash', '>/b'] })
	]
});

scenario({
	id: 'E8', title: 'Navigating works after an unexpected error on a page load',
	why: 'As E7, when arriving directly.',
	steps: [
		s.open('/crash'),
		s.link('/b'),
		s.expect({ url: '/b', page: 'b', stack: ['/crash', '>/b'] }),
		s.back(),
		s.expect({ url: '/crash', page: 'error', stack: ['>/crash', '/b'] })
	]
});

scenario({
	id: 'E11', title: 'Redirecting from boot()',
	why: 'A page may know it has to redirect before it\'s first shown.',
	steps: [
		s.open('/b'),
		s.link('/redirect-boot'),
		s.expect({ url: '/a', page: 'a', stack: ['/b', '>/a'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b', '/a'] })
	]
});

scenario({
	id: 'E12', title: 'Redirecting from boot(), on a page load',
	why: 'As E11, arriving directly.',
	steps: [
		s.open('/redirect-boot'),
		s.expect({ url: '/a', page: 'a', stack: ['>/a'] })
	]
});

scenario({
	id: 'NF1', title: 'PageNotFoundError shows the 404 page in place',
	why: 'For a page whose data doesn\'t exist. The URL stays in the address bar, as a server\'s 404 page would, and nothing extra is added to history, so going back works as normal. The 404 page is given the error.',
	steps: [
		s.open('/a'),
		s.link('/missing'),
		s.expect({ url: '/missing', page: 'error-404', error: 'Thing not found', stack: ['/a', '>/missing'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/missing'] }),
		s.forward(),
		s.expect({ url: '/missing', page: 'error-404', error: 'Thing not found', stack: ['/a', '>/missing'] })
	]
});

scenario({
	id: 'NF2', title: 'PageNotFoundError from boot()',
	why: 'As NF1, where the page found out in \`boot()\`.',
	steps: [
		s.open('/a'),
		s.link('/missing-boot'),
		s.expect({ url: '/missing-boot', page: 'error-404', error: 'Thing not found in boot', stack: ['/a', '>/missing-boot'] })
	]
});

scenario({
	id: 'NF3', title: 'PageNotFoundError on a page load',
	why: 'As NF1, arriving directly.',
	steps: [
		s.open('/missing'),
		s.expect({ url: '/missing', page: 'error-404', error: 'Thing not found', stack: ['>/missing'] }),
		s.link('/b'),
		s.expect({ url: '/b', page: 'b', stack: ['/missing', '>/b'] })
	]
});

scenario({
	id: 'NF4', title: 'An unknown URL gives the 404 page an error',
	why: 'The 404 page shows for unknown URLs and \`PageNotFoundError\` alike, so is given an error either way.',
	steps: [
		s.open('/a'),
		s.link('/nowhere'),
		s.expect({ url: '/nowhere', page: 'error-404', error: "Can't find page: '/nowhere'" })
	]
});

scenario({
	id: 'FB1', title: 'PageForbiddenError shows the 403 page in place',
	why: 'As NF1, for a page which isn\'t allowed.',
	steps: [
		s.open('/a'),
		s.link('/denied'),
		s.expect({ url: '/denied', page: 'error-403', error: 'Not yours', stack: ['/a', '>/denied'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/denied'] })
	]
});

scenario({
	id: 'NF5', title: 'Going from the 404 page to another page which isn\'t found',
	why: 'Both use the 404 page, which is shown again with the new error.',
	steps: [
		s.open('/missing'),
		s.link('/nowhere'),
		s.expect({ url: '/nowhere', page: 'error-404', error: "Can't find page: '/nowhere'", stack: ['/missing', '>/nowhere'] }),
		s.back(),
		s.expect({ url: '/missing', page: 'error-404', error: 'Thing not found', stack: ['>/missing', '/nowhere'] })
	]
});

scenario({
	id: 'E13', title: 'Redirecting by navigate() from a page shown by replace()',
	why: 'The redirect takes the place of the replaced page, so replaces the entry too.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.replace('/fail-push'),
		s.expect({ url: '/forbidden', page: 'forbidden', stack: ['/a', '>/forbidden'] })
	]
});

scenario({
	id: 'E14', title: 'Redirecting from a page reached by going back',
	why: 'The browser has already moved to the entry, so a redirect by \`replace()\` replaces it.',
	steps: [
		s.open('/a'),
		s.setting('signedIn', true),
		s.link('/b'), s.link('/c'),
		s.jump(-2),
		s.replace('/fail-replace-a'),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/c'] }),
		s.forward(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] })
	]
});

scenario({
	id: 'A16', title: 'Redirecting by show() on a page load',
	why: 'As E6, when arriving directly. The page shown in place should be recorded like any other.',
	steps: [
		s.open('/fail-show'),
		s.expect({ url: '/fail-show', page: 'a', stack: ['>/fail-show'] }),
		s.link('/b'),
		s.back(),
		s.expect({ url: '/fail-show', page: 'a', stack: ['>/fail-show', '/b'] })
	]
});

scenario({
	id: 'A18', title: 'A page which redirects doesn\'t count as a URL change',
	why: 'Apps use \`page-manager.url-changed\` to record page views, so it should only fire for pages which are shown.',
	steps: [
		s.open('/b'),
		s.clearLog(),
		s.link('/fail-replace-a'),
		s.expect({ url: '/a', page: 'a', events: ['/a'] })
	]
});

scenario({
	id: 'E15', title: 'A page which redirects on a page load doesn\'t count as a URL change',
	why: 'As A18, when arriving directly.',
	steps: [
		s.open('/fail-replace-a'),
		s.expect({ url: '/a', page: 'a', events: ['/a'] })
	]
});

scenario({
	id: 'E16', title: 'A page which redirects by navigate() doesn\'t count as a URL change',
	why: 'As A18.',
	steps: [
		s.open('/a'),
		s.clearLog(),
		s.link('/fail-push'),
		s.expect({ url: '/forbidden', page: 'forbidden', events: ['/forbidden'] })
	]
});

scenario({
	id: 'A16-history', title: 'Redirecting by show() on a page load, with history',
	why: 'As A16, with entries before the page load.',
	steps: [
		s.open('/b'),
		s.typeUrl('/fail-show'),
		s.expect({ url: '/fail-show', page: 'a', stack: ['/b', '>/fail-show'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b', '/fail-show'] })
	]
});

scenario({
	id: 'A16-show', title: 'show() during the first page load',
	why: 'The page load hasn\'t finished, so isn\'t recorded yet. \`show()\` takes over from it, and its entry should be recorded with the page shown.',
	steps: [
		s.quickly(s.open('/slow-load'), s.show('/b')),
		s.pause(1500),
		s.expect({ url: '/slow-load', page: 'b', stack: ['>/slow-load'] }),
		s.link('/c'),
		s.back(),
		s.expect({ url: '/slow-load', page: 'slow-load', stack: ['>/slow-load', '/c'] })
	]
});

scenario({
	id: 'A16-refresh', title: 'refresh() during the first page load',
	why: 'There\'s no entry to refresh yet, so the page load starts again.',
	steps: [
		s.quickly(s.open('/slow-load'), s.refresh()),
		s.pause(1500),
		s.expect({ url: '/slow-load', page: 'slow-load', stack: ['>/slow-load'], dom: { 'slow-load': 1 } })
	]
});

scenario({
	id: 'A16-hash', title: 'Navigating to just a hash during the first page load',
	why: 'The hash goes with the URL in the address bar. As a navigation during the load, it takes the load\'s place.',
	steps: [
		s.quickly(s.open('/slow-load'), s.navigate('#one')),
		s.pause(1500),
		s.expect({ url: '/slow-load#one', page: 'slow-load', stack: ['>/slow-load#one'], params: { hash: 'one' } })
	]
});

scenario({
	id: 'A16-link', title: 'A link during the first page load',
	why: 'As A16-hash. The link takes the load\'s place, as the page loading was never shown.',
	steps: [
		s.quickly(s.open('/slow-load'), s.link('/b')),
		s.pause(1500),
		s.expect({ url: '/b', page: 'b', stack: ['>/b'] }),
		s.reload(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b'] })
	]
});

scenario({
	id: 'E17', title: 'An error checking whether to interrupt shows the error page',
	why: '\`pageInterrupt\` can fail, such as if checking whether someone is signed in does. It\'s an error like any other. In the test app, \`/auth-down\`\'s check fails.',
	steps: [
		s.open('/a'),
		s.link('/auth-down'),
		s.expect({ url: '/auth-down', page: 'error', error: 'Sign-in service unavailable', stack: ['/a', '>/auth-down'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/auth-down'] })
	]
});

scenario({
	id: 'E18', title: 'An error checking whether to interrupt on a page load shows the error page',
	why: 'As E17, when arriving directly. The loading page mustn\'t be left up.',
	steps: [
		s.open('/auth-down'),
		s.expect({ url: '/auth-down', page: 'error', error: 'Sign-in service unavailable', stack: ['>/auth-down'] })
	]
});

scenario({
	id: 'E19', title: 'A page whose hide() fails can still be left',
	why: 'The page being shown is fine, so the navigation carries on. The error is logged to the console. In the test app, \`/crash-hide\` hides itself, then fails.',
	steps: [
		s.open('/a'),
		s.link('/crash-hide'),
		s.link('/b'),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '/crash-hide', '>/b'] })
	]
});
