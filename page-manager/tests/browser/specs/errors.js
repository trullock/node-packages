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
		s.expect({ url: '/error', page: 'error' })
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
	now: 'Pages a and c are both visible. Page manager hides the failing page, which it thinks is still there.',
	steps: [
		s.open('/b'),
		s.link('/fail-show'),
		s.link('/c'),
		s.expect({ url: '/c', page: 'c', stack: ['/b', '/fail-show', '>/c'] })
	]
});

scenario({
	id: 'B10', title: 'replace() to a page which redirects',
	why: 'A `PageShowError` should be handled however you get to the page.',
	now: 'An unhandled rejection, and the loading page stays up. Only `navigate()`, back, forward and page loads handle it.',
	steps: [
		s.open('/b'), s.link('/c'),
		s.replace('/fail-replace-a'),
		s.expect({ url: '/a', page: 'a', stack: ['/b', '>/a'] })
	]
});

scenario({
	id: 'B10-confirmed', title: 'Leaving unsaved changes for a page which redirects',
	why: 'As B10. Navigating after confirming is a separate path through the code.',
	now: 'An unhandled rejection, and the loading page stays up.',
	steps: [
		s.open('/b'), s.link('/dirty'),
		s.link('/fail-replace-a'),
		s.answer('Leave'),
		s.expect({ url: '/a', page: 'a', stack: ['/b', '/dirty', '>/a'] })
	]
});

scenario({
	id: 'A14', title: 'An unexpected error doesn\'t leave the loading page up',
	why: 'There\'s no page to show, but the loading page suggests that something\'s still happening.',
	now: 'The loading page stays up, until you go elsewhere.',
	steps: [
		s.open('/a'),
		s.link('/crash'),
		s.expect({ notLoading: true, frameUrl: null, allowErrors: true })
	]
});

scenario({
	id: 'A14-boot', title: 'An unexpected error in boot doesn\'t leave the loading page up',
	why: 'As A14, where the page couldn\'t even be made.',
	now: 'The loading page stays up, until you go elsewhere.',
	steps: [
		s.open('/a'),
		s.link('/crash-boot'),
		s.expect({ notLoading: true, frameUrl: null, allowErrors: true })
	]
});

scenario({
	id: 'A14-load', title: 'An unexpected error on a page load doesn\'t leave the loading page up',
	why: 'As A14, when arriving directly.',
	now: 'The loading page stays up.',
	steps: [
		s.open('/crash'),
		s.expect({ notLoading: true, frameUrl: null, allowErrors: true })
	]
});

scenario({
	id: 'E7', title: 'Navigating works after an unexpected error',
	why: 'One broken page shouldn\'t break the app. Going back here passes through the broken page again.',
	now: 'Going back to `/crash` fails again, and forgets that entry\'s page. The next Back causes an uncaught error, and page a never appears.',
	steps: [
		s.open('/a'),
		s.link('/crash'),
		s.link('/b'),
		s.expect({ url: '/b', page: 'b', allowErrors: true }),
		s.back(), s.back(),
		s.expect({ url: '/a', page: 'a', allowErrors: true })
	]
});

scenario({
	id: 'E8', title: 'Navigating works after an unexpected error on a page load',
	why: 'As E7, when arriving directly.',
	now: 'Nothing happens, as page manager has no current page to navigate from.',
	steps: [
		s.open('/crash'),
		s.link('/b'),
		s.expect({ url: '/b', page: 'b', allowErrors: true })
	]
});
