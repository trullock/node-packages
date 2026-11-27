import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Removing history', '`removeHistory()` takes entries out of history, such as the steps of a wizard once it\'s finished. The browser can\'t do that directly, so page manager goes back to the first entry and adds the others again. In the test app, it removes entries whose path starts with the value.');

scenario({
	id: 'X1', title: 'Removing an entry from the middle',
	why: 'You should stay on the current page, and going back should miss out what was removed.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/d'),
		s.removeHistory('/c'),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/b', '>/d'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/d'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/d'] }),
		s.jump(2),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/b', '>/d'] })
	]
});

scenario({
	id: 'X2', title: 'Removing several entries',
	why: 'As for a wizard of several steps.',
	steps: [
		s.open('/a'), s.link('/item/1'), s.link('/item/2'), s.link('/b'),
		s.removeHistory('/item'),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b'] })
	]
});

scenario({
	id: 'X3', title: 'Removing the first entry',
	why: 'The first entry is replaced by the one after it.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.removeHistory('/a'),
		s.expect({ url: '/c', page: 'c', stack: ['/b', '>/c'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b', '/c'] })
	]
});

scenario({
	id: 'X4', title: 'Removing nothing',
	why: 'If nothing matches, nothing should happen.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.clearLog(),
		s.removeHistory('/zzz'),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b'], calls: [], events: [] })
	]
});

scenario({
	id: 'X5', title: 'Navigating after removing history',
	why: 'Everything should carry on as normal.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/d'),
		s.removeHistory('/c'),
		s.link('/item/1'),
		s.expect({ url: '/item/1', page: 'item', stack: ['/a', '/b', '/d', '>/item/1'] }),
		s.back(),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/b', '>/d', '/item/1'] })
	]
});

scenario({
	id: 'X6', title: 'Removing all but the current entry',
	why: 'The browser can\'t be left with just one entry once it has two, so an entry for the default page is left ahead. You should stay where you are, with nothing behind.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.removeOthers(),
		s.expect({ url: '/c', page: 'c', frameUrl: null })
	]
});

scenario({
	id: 'B5-remove', title: 'The entry left ahead is a proper one',
	why: 'Having removed all but the current entry, the entry left ahead should be complete, and going forward to it work.',
	now: 'It\'s incomplete, so the stack can\'t be printed.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.removeOthers(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b', '/'] }),
		s.forward(),
		s.expect({ url: '/', page: 'root', stack: ['/b', '>/'] })
	]
});

scenario({
	id: 'B3', title: 'Removing an entry ahead, when at the first',
	why: 'There\'s nowhere to go back to, as you\'re already at the first entry.',
	now: 'It goes back anyway, which leaves the app.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.back(),
		s.removeHistory('/b'),
		s.expect({ url: '/a', page: 'a', running: true, frameUrl: '/a' })
	]
});

scenario({
	id: 'B4', title: 'Removing an entry when not at the end',
	why: 'You should stay on the current page, with the entries ahead still there.',
	now: 'The address bar and stack go to `/d`, the last entry, with page c still visible.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/d'),
		s.back(),
		s.removeHistory('/b'),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '>/c', '/d'] }),
		s.forward(),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/c', '>/d'] })
	]
});

scenario({
	id: 'X7', title: 'Removing history from a page with unsaved changes doesn\'t ask',
	why: 'You aren\'t leaving the page, so there\'s nothing to ask about.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/dirty'),
		s.removeHistory('/c'),
		s.expect({ url: '/dirty', page: 'dirty', dialog: null, stack: ['/a', '/b', '>/dirty'] })
	]
});

scenario({
	id: 'B2', title: 'Going back from a page with unsaved changes, having removed history',
	why: 'It should ask, then go back by one entry.',
	now: 'The address bar is at `/b` while it asks, and then it goes back another, to `/a`. Going back through history to rewrite it was itself treated as leaving the page, and page manager is left part way through asking.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/dirty'),
		s.removeHistory('/c'),
		s.back(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?' }),
		s.answer('Leave'),
		s.expect({ url: '/b', page: 'b', dialog: null, stack: ['/a', '>/b', '/dirty'] })
	]
});

scenario({
	id: 'A5-remove', title: 'Removing history after a reload',
	why: 'After a reload the stack is restored, but the pages of earlier entries haven\'t been made yet.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/d'),
		s.reload(),
		s.removeHistory('/c'),
		s.expect({ url: '/d', page: 'd', title: 'Page d', stack: ['/a', '/b', '>/d'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', title: 'Page b', stack: ['/a', '>/b', '/d'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/d'] }),
		s.jump(2),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/b', '>/d'] })
	]
});

scenario({
	id: 'X8', title: 'The title is the current page\'s after removing history',
	why: 'Removing history adds entries for several pages, but you stay on the current one, so the tab\'s title should be its.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/d'),
		s.removeHistory('/b'),
		s.expect({ url: '/d', page: 'd', title: 'Page d', stack: ['/a', '/c', '>/d'] })
	]
});

scenario({
	id: 'X9', title: 'Removing history doesn\'t count as URL changes',
	why: 'Page Manager re-adds entries to rewrite history, but you stay on the same page, so nothing should look like a page view.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/d'),
		s.clearLog(),
		s.removeHistory('/c'),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/b', '>/d'], events: [], calls: [] })
	]
});

scenario({
	id: 'X10', title: 'Collapsing entries counts as one URL change',
	why: 'Replacing with the previous entry\'s URL rewrites history, but it\'s one navigation.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.clearLog(),
		s.replace('/b'),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b'], events: ['/b'] })
	]
});
