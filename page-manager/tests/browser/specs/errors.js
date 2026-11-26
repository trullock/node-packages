import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Pages which fail', 'A page\'s `show` can throw a `PageShowError` to show another page instead, such as when it doesn\'t exist or isn\'t allowed. Other errors are unexpected.');

scenario({
	id: 'E1', title: 'Redirecting by replace',
	why: 'The failing page\'s entry becomes one for the page shown instead.',
	steps: [
		s.open('/b'),
		s.link('/fail-replace-a'),
		s.expect({ url: '/a', page: 'a', stack: ['/b', '>/a'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b', '/a'] })
	]
});

scenario({
	id: 'E2', title: 'Redirecting by replace, on a page load',
	why: 'Someone might arrive at the failing page directly.',
	steps: [
		s.open('/fail-replace-a'),
		s.expect({ url: '/a', page: 'a', stack: ['>/a'] })
	]
});

scenario({
	id: 'E3', title: 'Redirecting by replace, on a page load with history',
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
	id: 'E4', title: 'Redirecting by replace, to the previous page',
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
	id: 'B5', title: 'Redirecting by replace, to the first page',
	why: 'As E4, where collapsing leaves just one entry. Both real apps redirect to `/` this way. The browser can\'t remove the second entry, so page manager leaves one for the default page ahead of it, but that shouldn\'t be otherwise noticeable.',
	now: 'There are two copies of the root page in the DOM, and the entry left ahead is incomplete, so the stack can\'t be printed.',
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
	id: 'E5', title: 'Redirecting by push shows the other page',
	why: 'One of the real apps pushes its "forbidden" and "not found" pages.',
	steps: [
		s.open('/a'),
		s.link('/fail-push'),
		s.expect({ url: '/forbidden', page: 'forbidden' })
	]
});

scenario({
	id: 'A6', title: 'Back from a page redirected to by push',
	why: 'You should be able to get back to where you were.',
	now: 'You never can. The failing page is left in history, so Back tries it again, and it pushes the error page again.',
	steps: [
		s.open('/a'),
		s.link('/fail-push'),
		s.back(),
		s.expect({ url: '/a', page: 'a' })
	]
});

scenario({
	id: 'E6', title: 'Redirecting with no action shows the other page in place',
	why: 'The URL of the failing page stays in the address bar, as with `show()`.',
	steps: [
		s.open('/b'),
		s.link('/fail-show'),
		s.expect({ url: '/fail-show', page: 'a', stack: ['/b', '>/fail-show'] })
	]
});

scenario({
	id: 'A7', title: 'Navigating on from a page redirected to with no action',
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
	why: 'A \`PageShowError\` should be handled however you get to the page.',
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
	why: 'A page whose \`show\` throws something other than a \`PageShowError\` is replaced by the page named by \`errorPageName\` (by default "error"), which is given the error. The requested URL stays in the address bar, so that reloading tries again.',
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
	why: 'As A14, for a page which fails when its query changes. The page should be hidden, as the error page is shown in its place.',
	steps: [
		s.open('/a'), s.link('/crash-update'),
		s.navigate('/crash-update?x=1'),
		s.expect({ url: '/crash-update?x=1', page: 'error', error: 'crash in update', stack: ['/a', '/crash-update', '>/crash-update?x=1'] }),
		s.back(),
		s.expect({ url: '/crash-update', page: 'error', error: 'crash in update', stack: ['/a', '>/crash-update', '/crash-update?x=1'] })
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
	why: 'The page a \`PageShowError\` redirects to can itself fail.',
	steps: [
		s.open('/a'),
		s.link('/fail-to-crash'),
		s.expect({ url: '/crash', page: 'error', error: 'crash', stack: ['/a', '>/crash'] })
	]
});

scenario({
	id: 'A14-loop', title: 'A page which redirects to itself shows the error page',
	why: 'Rather than going round in circles forever.',
	steps: [
		s.open('/a'),
		s.link('/loop'),
		s.expect({ url: '/loop', page: 'error', error: 'Failed', stack: ['/a', '>/loop'] })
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
