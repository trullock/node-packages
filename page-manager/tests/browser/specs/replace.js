import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Replacing', '`replace()` changes the current entry, rather than adding one.');

scenario({
	id: 'R1', title: 'replace() changes the current entry',
	why: 'The replaced page shouldn\'t be reachable by going back.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.clearLog(),
		s.replace('/c'),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '>/c'], callsAnyOrder: ['hide b', 'boot c', 'show c (replace)'], events: ['/c'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/c'] }),
		s.forward(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '>/c'] })
	]
});

scenario({
	id: 'R2', title: 'replace() on the first entry',
	why: 'The first entry was made by the browser rather than by page manager, so is a special case.',
	steps: [
		s.open('/a'),
		s.replace('/b'),
		s.expect({ url: '/b', page: 'b', stack: ['>/b'] }),
		s.link('/c'),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b', '/c'] })
	]
});

scenario({
	id: 'R3', title: 'Replacing just the query updates the page',
	why: 'Filtered lists keep their filters in the URL this way. It\'s the same page, so it should be updated, rather than hidden and shown.',
	steps: [
		s.open('/a'), s.link('/filters'),
		s.clearLog(),
		s.replace('/filters?show=all'),
		s.expect({ url: '/filters?show=all', page: 'filters', stack: ['/a', '>/filters?show=all'], calls: ['update filters (replace)'], params: { show: 'all' }, events: ['/filters?show=all'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/filters?show=all'] })
	]
});

scenario({
	id: 'A3', title: 'Forward after replacing an entry in the middle',
	why: 'This is what happens when you go back to a filtered list, change its filter, then go forward again. Replacing mustn\'t affect the order of entries.',
	steps: [
		s.open('/a'), s.link('/filters'), s.link('/c'),
		s.back(),
		s.replace('/filters?show=all'),
		s.expect({ url: '/filters?show=all', page: 'filters', stack: ['/a', '>/filters?show=all', '/c'] }),
		s.clearLog(),
		s.forward(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/filters?show=all', '>/c'], calls: ['hide filters', 'show c (fwd)'] }),
		s.back(),
		s.expect({ url: '/filters?show=all', page: 'filters', stack: ['/a', '>/filters?show=all', '/c'] })
	]
});

scenario({
	id: 'A3-first', title: 'Forward after replacing the first entry',
	why: 'As A3, where there\'s nowhere further back for the pointer to go.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.back(),
		s.replace('/c'),
		s.forward(),
		s.expect({ url: '/b', page: 'b', stack: ['/c', '>/b'] })
	]
});

scenario({
	id: 'R5', title: 'Jumping over replaced entries',
	why: 'As A3, moving several entries at once, in both directions, past entries replaced at different times.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/d'),
		s.jump(-2),
		s.replace('/item/1'),
		s.back(),
		s.replace('/item/2'),
		s.expect({ url: '/item/2', page: 'item', stack: ['>/item/2', '/item/1', '/c', '/d'] }),
		s.jump(3),
		s.expect({ url: '/d', page: 'd', stack: ['/item/2', '/item/1', '/c', '>/d'] }),
		s.jump(-2),
		s.expect({ url: '/item/1', page: 'item', stack: ['/item/2', '>/item/1', '/c', '/d'] }),
		s.forward(),
		s.expect({ url: '/c', page: 'c', stack: ['/item/2', '/item/1', '>/c', '/d'] })
	]
});

scenario({
	id: 'R4', title: 'Replacing with the previous URL collapses the two entries',
	why: 'Otherwise there would be two neighbouring entries for the same page, and pressing Back would appear to do nothing.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.replace('/b'),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b'] })
	]
});

scenario({
	id: 'A5', title: 'Collapsing entries after a reload',
	why: 'After a reload the stack is restored, but the pages of earlier entries haven\'t been made yet. Collapsing has to cope with that.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/d'),
		s.reload(),
		s.replace('/c'),
		s.expect({ url: '/c', page: 'c', title: 'Page c', stack: ['/a', '/b', '>/c'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', title: 'Page b', stack: ['/a', '>/b', '/c'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/c'] }),
		s.jump(2),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c'] })
	]
});
