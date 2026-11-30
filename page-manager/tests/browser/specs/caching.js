import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Caching', 'Pages are kept once made. By default there\'s one for each path, or with `cacheMarkupBy: \'route\'` one for each route. Markup is only loaded once for each route.');

scenario({
	id: 'C1', title: 'Cached by path, each path has its own page',
	why: 'The pages are separate, so each can keep its own contents.',
	steps: [
		s.open('/item/1'),
		s.link('/item/2'),
		s.expect({ url: '/item/2', page: 'item', boot: '/item/2', dom: { item: 2 }, markup: { item: 1 } }),
		s.clearLog(),
		s.link('/item/1'),
		s.expect({ url: '/item/1', page: 'item', boot: '/item/1', dom: { item: 2 }, calls: ['hide item', 'show item (push)'] })
	]
});

scenario({
	id: 'C2', title: 'Cached by path, the query and hash don\'t matter',
	why: 'They\'re the same path, so the same page.',
	steps: [
		s.open('/item/1?x=1'),
		s.link('/a'),
		s.navigate('/item/1?x=2#one'),
		s.expect({ url: '/item/1?x=2#one', page: 'item', boot: '/item/1?x=1', dom: { item: 1 }, params: { x: '2', hash: 'one' } })
	]
});

scenario({
	id: 'C3', title: 'Cached by path, case matters',
	why: 'Ids can differ only by case. Before router 2 these shared a page, so could show the wrong item.',
	steps: [
		s.open('/item/AbC'),
		s.link('/item/aBc'),
		s.expect({ url: '/item/aBc', page: 'item', boot: '/item/aBc', dom: { item: 2 }, params: { id: 'aBc' } })
	]
});

scenario({
	id: 'C4', title: 'Cached by route, one page is shared',
	why: 'The page is hidden and shown again with new parameters, but not booted again.',
	steps: [
		s.open('/shared/1'),
		s.clearLog(),
		s.link('/shared/2'),
		s.expect({ url: '/shared/2', page: 'shared', boot: '/shared/1', dom: { shared: 1 }, calls: ['hide shared', 'show shared (push)'], params: { id: '2' } }),
		s.back(),
		s.expect({ url: '/shared/1', page: 'shared', dom: { shared: 1 }, params: { id: '1' } })
	]
});

scenario({
	id: 'B7', title: 'Navigating after purgeCache()',
	why: '`purgeCache()` discards pages, such as on signing out. The app should still work.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.purge(),
		s.link('/c'),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c'] })
	]
});

scenario({
	id: 'B7-back', title: 'Going back after purgeCache()',
	why: 'The page has to be made again.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.purge(),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b'] })
	]
});

scenario({
	id: 'B7-current', title: 'The current page stays after purgeCache()',
	why: 'It\'s in use, so discarding it leaves nothing to look at.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.purge(),
		s.expect({ url: '/b', page: 'b' })
	]
});

scenario({
	id: 'C5', title: 'purgeCache() destroys the pages not in use',
	why: 'Each page discarded has its \`destroy()\` called, and its markup removed. The page showing isn\'t discarded.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.clearLog(),
		s.purge(),
		s.expect({ url: '/c', page: 'c', callsAnyOrder: ['destroy a', 'destroy b'], dom: { a: 0, b: 0, c: 1 } })
	]
});

scenario({
	id: 'C6', title: 'A page discarded by purgeCache() is made again',
	why: 'It\'s booted afresh, as if it hadn\'t been visited.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.purge(),
		s.clearLog(),
		s.link('/a'),
		s.expect({ url: '/a', page: 'a', callsAnyOrder: ['hide b', 'boot a', 'show a (push)'], dom: { a: 1 } })
	]
});

scenario({
	id: 'C7', title: 'purgeCache() part way through a navigation',
	why: 'The page being hidden and the page being shown are in use, so are kept, and the navigation finishes as normal.',
	steps: [
		s.open('/slow1'),
		s.quickly(s.link('/slow2'), s.purge()),
		s.pause(1500),
		s.expect({ url: '/slow2', page: 'slow2', dom: { slow2: 1 } }),
		s.back(),
		s.expect({ url: '/slow1', page: 'slow1', dom: { slow1: 1 } })
	]
});
