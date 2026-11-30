import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Without session storage', 'Page Manager keeps its record of history in session storage, so that it survives page loads. Some browsers don\'t have it, such as when site data is blocked. Page Manager then only knows the entries visited since the last page load, though each entry\'s own state still holds its page\'s data. In the test app, **no session storage** makes it unavailable, as blocking site data does, until it\'s unticked. Start each of these tests by ticking it and reloading.');

const withoutStorage = () => [s.open('/a'), s.setting('noStorage', true), s.reload()];

scenario({
	id: 'NS1', title: 'Navigating works as normal',
	why: 'Session storage is only needed across page loads.',
	steps: [
		...withoutStorage(),
		s.link('/b'), s.navigateWithData('/c'),
		s.expect({ url: '/c', page: 'c', some: 'data', stack: ['/a', '/b', '>/c'] }),
		s.back(), s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/c'] }),
		s.jump(2),
		s.expect({ url: '/c', page: 'c', some: 'data', stack: ['/a', '/b', '>/c'] })
	]
});

scenario({
	id: 'NS2', title: 'Reloading keeps the page and its data, but forgets the other entries',
	why: 'The entry\'s own state has its data. The other entries are only known again once visited.',
	steps: [
		...withoutStorage(),
		s.link('/b'), s.navigateWithData('/c'),
		s.reload(),
		s.expect({ url: '/c', page: 'c', some: 'data', stack: ['>/c'] })
	]
});

scenario({
	id: 'NS3', title: 'Back and forward after reloading show the right pages, with their data',
	why: 'Each entry is placed in the stack by the position held in its own state, as it\'s visited.',
	steps: [
		...withoutStorage(),
		s.navigateWithData('/b'), s.link('/c'),
		s.reload(),
		s.back(),
		s.expect({ url: '/b', page: 'b', some: 'data', stack: ['>/b', '/c'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', some: null, stack: ['>/a', '/b', '/c'] }),
		s.jump(2),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c'] })
	]
});

scenario({
	id: 'NS4', title: 'Unsaved changes are asked about after reloading',
	why: 'As U15.',
	steps: [
		...withoutStorage(),
		s.link('/b'),
		s.setting('unsaved', false),
		s.link('/dirty'),
		s.reload(),
		s.setting('unsaved', true),
		s.back(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?' }),
		s.answer('Leave'),
		s.expect({ url: '/b', page: 'b', dialog: null, stack: ['>/b', '/dirty'] })
	]
});

scenario({
	id: 'NS5', title: 'Finishing a wizard works as normal',
	why: 'Removing history doesn\'t need session storage, unless it has to carry on after a page load.',
	steps: [
		...withoutStorage(),
		s.link('/wizard/1'), s.link('/wizard/2'),
		s.finishWizard(),
		s.expect({ url: '/done', page: 'done', stack: ['/a', '>/done'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/done'] })
	]
});

scenario({
	id: 'NS6', title: 'Removing history works as normal',
	why: 'As NS5.',
	steps: [
		...withoutStorage(),
		s.link('/b'), s.link('/c'), s.link('/d'),
		s.removeHistory('/c'),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/b', '>/d'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/d'] })
	]
});

scenario({
	id: 'NS7', title: 'Finishing a wizard after reloading only removes the steps visited since',
	why: 'A limitation: the steps before the reload aren\'t known, so can\'t be removed, and going back from the result returns to them. The step the reload was on can only be replaced, as nothing before it is known, so a copy of the result is left ahead.',
	steps: [
		...withoutStorage(),
		s.link('/wizard/1'), s.link('/wizard/2'),
		s.reload(),
		s.link('/wizard/3'),
		s.finishWizard(),
		s.expect({ url: '/done', page: 'done', stack: ['>/done', '/done'] }),
		s.back(),
		s.expect({ url: '/wizard/1', page: 'wizard', stack: ['>/wizard/1', '/done', '/done'] })
	]
});

scenario({
	id: 'NS8', title: 'Replacing with the previous entry\'s URL after reloading',
	why: 'A limitation: the previous entry isn\'t known, so the two aren\'t collapsed into one, and going back shows the same page again.',
	steps: [
		...withoutStorage(),
		s.link('/b'),
		s.reload(),
		s.replace('/a'),
		s.expect({ url: '/a', page: 'a', stack: ['>/a'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/a'] })
	]
});

scenario({
	id: 'NS9', title: 'Removing history after reloading doesn\'t go back before the reload',
	why: 'As NS7. Entries from before the reload are kept.',
	steps: [
		...withoutStorage(),
		s.link('/b'), s.link('/c'),
		s.reload(),
		s.link('/d'),
		s.removeHistory('/b'),
		s.expect({ url: '/d', page: 'd', stack: ['/c', '>/d'] }),
		s.back(), s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b', '/c', '/d'] })
	]
});

scenario({
	id: 'NS10', title: 'Session storage being full',
	why: 'Storing the stack fails, which leaves Page Manager as if without session storage after a reload, but still working.',
	steps: [
		s.open('/a'),
		s.inConsole(`for (let i = 0; i < 1000; i++) sessionStorage.setItem('fill' + i, 'x'.repeat(10000));`,
			() => { try { for (let i = 0; i < 1000; i++) sessionStorage.setItem('fill' + i, 'x'.repeat(10000)); } catch (e) { } }),
		s.link('/b'), s.navigateWithData('/c'),
		s.reload(),
		s.expect({ url: '/c', page: 'c', some: 'data' }),
		s.back(),
		s.expect({ url: '/b', page: 'b' })
	]
});
