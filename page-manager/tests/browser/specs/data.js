import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Data passed to pages', 'Data passed to `navigate()`, `replace()` and so on belongs to that showing of the page, as the URL\'s parameters do. It\'s kept with the history entry, including across page loads, and a new navigation, even to the same URL, has its own. In the test app, the **navigate(value, { some: \'data\' })** button passes data, and **Data (some)** shows what the page was given.');

scenario({
	id: 'D1', title: 'Data passed to navigate() reaches the page',
	why: 'The basic case.',
	steps: [
		s.open('/a'),
		s.navigateWithData('/b'),
		s.expect({ url: '/b', page: 'b', some: 'data', stack: ['/a', '>/b'] })
	]
});

scenario({
	id: 'D2', title: 'Data is kept when going back and forward',
	why: 'Returning to the entry gives the page the same data.',
	steps: [
		s.open('/a'),
		s.navigateWithData('/b'),
		s.link('/c'),
		s.expect({ url: '/c', page: 'c', some: null }),
		s.back(),
		s.expect({ url: '/b', page: 'b', some: 'data' }),
		s.back(), s.forward(),
		s.expect({ url: '/b', page: 'b', some: 'data' })
	]
});

scenario({
	id: 'D3', title: 'Data is kept when reloading',
	why: 'Reloading shows the same entry again, so it has the same data.',
	steps: [
		s.open('/a'),
		s.navigateWithData('/b'),
		s.reload(),
		s.expect({ url: '/b', page: 'b', some: 'data', stack: ['/a', '>/b'] })
	]
});

scenario({
	id: 'D4', title: 'Data is kept when returning across a page load',
	why: 'Here the browser has to load the page afresh to return to it.',
	steps: [
		s.open('/a'),
		s.setting('noCache', true),
		s.navigateWithData('/b'),
		s.typeUrl('/c'),
		s.back(),
		s.expect({ url: '/b', page: 'b', some: 'data', stack: ['/a', '>/b', '/c'] })
	]
});

scenario({
	id: 'D5', title: 'Data is kept when returning across a page load, after reloading elsewhere',
	why: 'The entry\'s page was never made in this page load.',
	steps: [
		s.open('/a'),
		s.navigateWithData('/b'),
		s.link('/c'),
		s.reload(),
		s.back(),
		s.expect({ url: '/b', page: 'b', some: 'data' })
	]
});

scenario({
	id: 'D6', title: 'A new navigation to the same URL has its own data',
	why: 'Data belongs to a navigation, not to the URL. Going back returns to the entry which had data.',
	steps: [
		s.open('/a'),
		s.navigateWithData('/b'),
		s.link('/c'),
		s.link('/b'),
		s.expect({ url: '/b', page: 'b', some: null, stack: ['/a', '/b', '/c', '>/b'] }),
		s.reload(),
		s.expect({ url: '/b', page: 'b', some: null }),
		s.jump(-2),
		s.expect({ url: '/b', page: 'b', some: 'data' })
	]
});

scenario({
	id: 'D7', title: 'A new navigation to the same page has its own data',
	why: 'As D6, where the page is already showing, so is updated.',
	steps: [
		s.open('/a'),
		s.navigateWithData('/b'),
		s.navigate('/b?x=1'),
		s.expect({ url: '/b?x=1', page: 'b', some: null }),
		s.back(),
		s.expect({ url: '/b', page: 'b', some: 'data' })
	]
});

scenario({
	id: 'D8', title: 'Data is kept by refresh()',
	why: 'Refreshing shows the same entry again.',
	steps: [
		s.open('/a'),
		s.navigateWithData('/b'),
		s.refresh(),
		s.expect({ url: '/b', page: 'b', some: 'data' })
	]
});

scenario({
	id: 'D9', title: 'Data isn\'t restored to a different URL',
	why: 'Loading a page afresh with a new address is a new navigation.',
	steps: [
		s.open('/a'),
		s.navigateWithData('/b'),
		s.typeUrl('/b?x=1'),
		s.expect({ url: '/b?x=1', page: 'b', some: null, stack: ['/a', '/b', '>/b?x=1'] })
	]
});

scenario({
	id: 'D10', title: 'The goal\'s data is kept when reloading',
	why: 'As D3, for data which reached the goal after signing in (see G9).',
	steps: [
		s.open('/a'),
		s.navigateWithData('/secure'),
		s.signIn(),
		s.reload(),
		s.expect({ url: '/secure', page: 'secure', some: 'data', stack: ['/a', '/sign-in', '>/secure'] })
	]
});

scenario({
	id: 'B12', title: 'Data which isn\'t JSON is kept when reloading',
	why: 'Data can be any value, such as a date. It\'s kept as it is when going back and forward, so should be after a reload too.',
	now: 'It comes back as a string. Across page loads, data is restored from JSON, which has no dates.',
	steps: [
		s.open('/a'),
		s.navigateWithDate('/b'),
		s.expect({ url: '/b', page: 'b', when: 'Date' }),
		s.link('/c'),
		s.back(),
		s.expect({ url: '/b', page: 'b', when: 'Date' }),
		s.reload(),
		s.expect({ url: '/b', page: 'b', when: 'Date' })
	]
});

scenario({
	id: 'A17', title: 'Data which can\'t be stored doesn\'t lose history',
	why: 'Data can be anything, including objects which refer to themselves, as some database objects do. If it can\'t be stored for page loads, the rest of history still should be.',
	now: 'The stack isn\'t stored at all, so after a reload page manager has forgotten everything else. Going back then changes the URL but not the page.',
	steps: [
		s.open('/a'),
		s.navigateWithCycle('/b'),
		s.link('/c'),
		s.reload(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] })
	]
});
