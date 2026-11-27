import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Data passed to pages', 'Data passed to `navigate()`, `replace()` and so on belongs to that showing of the page, as the URL\'s parameters do. It\'s kept with the history entry, including across page loads, and a new navigation, even to the same URL, has its own. It must be JSON, so that it can be kept across page loads. In the test app, the **navigate(value, { some: \'data\' })** button passes data, and **Data (some)** shows what the page was given.');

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
	id: 'D11', title: 'Data which isn\'t JSON is refused',
	why: 'A date, for example, would come back from a page load as a string, so \`navigate()\` refuses it straight away, where the mistake is, rather than the page finding out later.',
	steps: [
		s.open('/a'),
		s.navigateWithDate('/b'),
		s.expect({ url: '/a', page: 'a', refused: 'data.when is a Date', stack: ['>/a'] })
	]
});

scenario({
	id: 'D12', title: 'Data which refers to itself is refused, and history carries on',
	why: 'Such data can\'t be stored at all. Before it was refused, it stopped the whole stack being stored, so a reload forgot every other entry.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.navigateWithCycle('/c'),
		s.expect({ url: '/b', page: 'b', refused: 'data.self is the object it\'s in', stack: ['/a', '>/b'] }),
		s.link('/c'),
		s.reload(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] })
	]
});

scenario({
	id: 'D13', title: 'A page adding data which can\'t be stored doesn\'t lose history',
	why: 'A page can add anything to the data it\'s given, which Page Manager can\'t check. That data is left out when storing, rather than everything being lost.',
	steps: [
		s.open('/a'),
		s.navigateWithData('/b'),
		s.pollute(),
		s.link('/c'),
		s.reload(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', some: 'data', stack: ['/a', '>/b', '/c'] })
	]
});
