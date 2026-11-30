import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Staying on the same page', 'Hash changes, query changes, refreshing, and showing without navigating.');

scenario({
	id: 'S1', title: 'Navigating to a hash on the same page',
	why: 'It\'s a new entry, but the same page, so the page is updated rather than hidden and shown.',
	steps: [
		s.open('/a'),
		s.clearLog(),
		s.navigate('/a#one'),
		s.expect({ url: '/a#one', page: 'a', stack: ['/a', '>/a#one'], calls: ['update a (push)'], params: { hash: 'one' }, events: ['/a#one'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/a#one'] }),
		s.forward(),
		s.expect({ url: '/a#one', page: 'a', stack: ['/a', '>/a#one'], params: { hash: 'one' } })
	]
});

scenario({
	id: 'S2', title: 'Navigating to just a hash',
	why: '`navigate(\'#one\')` is short for the current URL with that hash.',
	steps: [
		s.open('/a'),
		s.navigate('#one'),
		s.expect({ url: '/a#one', page: 'a', stack: ['/a', '>/a#one'], params: { hash: 'one' } })
	]
});

scenario({
	id: 'A10', title: 'Navigating to just a hash, when there already is one',
	why: 'The new hash should replace the old one in the URL.',
	steps: [
		s.open('/a#one'),
		s.navigate('#two'),
		s.expect({ url: '/a#two', page: 'a', stack: ['/a#one', '>/a#two'], params: { hash: 'two' } }),
		s.back(),
		s.expect({ url: '/a#one', page: 'a', stack: ['>/a#one', '/a#two'], params: { hash: 'one' } })
	]
});

scenario({
	id: 'S9', title: 'Navigating to just a hash keeps the query',
	why: 'Only the hash should change.',
	steps: [
		s.open('/a?x=1#one'),
		s.navigate('#two'),
		s.expect({ url: '/a?x=1#two', page: 'a', stack: ['/a?x=1#one', '>/a?x=1#two'], params: { x: '1', hash: 'two' } })
	]
});

scenario({
	id: 'S10', title: 'Replacing with just a hash',
	why: '\`replace(\'#two\')\` is short for the current URL with that hash, as for \`navigate()\`.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.navigate('#one'),
		s.replace('#two'),
		s.expect({ url: '/b#two', page: 'b', stack: ['/a', '/b', '>/b#two'], params: { hash: 'two' } })
	]
});

scenario({
	id: 'S3', title: 'Navigating to a different query on the same page',
	why: 'The path is the same, so the page is updated.',
	steps: [
		s.open('/a?x=1'),
		s.clearLog(),
		s.navigate('/a?x=2'),
		s.expect({ url: '/a?x=2', page: 'a', stack: ['/a?x=1', '>/a?x=2'], calls: ['update a (push)'], params: { x: '2' } }),
		s.back(),
		s.expect({ url: '/a?x=1', page: 'a', stack: ['>/a?x=1', '/a?x=2'], params: { x: '1' } })
	]
});

scenario({
	id: 'A11', title: 'The browser changing the hash itself',
	why: 'Setting `location.hash` adds an entry which page manager didn\'t make. It should be recognised, and the page stay as it is.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.setHash('one'),
		s.expect({ url: '/b#one', page: 'b', stack: ['/a', '/b', '>/b#one'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/b#one'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/b#one'] })
	]
});

scenario({
	id: 'A11-link', title: 'A hash link which the app doesn\'t handle',
	why: 'As A11, by an ordinary `<a href="#section">` which nothing intercepts.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.plainHashLink(),
		s.expect({ url: '/b#section', page: 'b', stack: ['/a', '/b', '>/b#section'] })
	]
});

scenario({
	id: 'S13', title: 'The browser changing the hash on the first page',
	why: 'As A11. The first entry was made by the browser too, so both entries started without ids.',
	steps: [
		s.open('/a'),
		s.setHash('one'),
		s.expect({ url: '/a#one', page: 'a', stack: ['/a', '>/a#one'], params: { hash: 'one' } }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/a#one'] }),
		s.forward(),
		s.expect({ url: '/a#one', page: 'a', stack: ['/a', '>/a#one'], params: { hash: 'one' } })
	]
});

scenario({
	id: 'S14', title: 'The browser changing the hash after going back',
	why: 'As any new entry, it discards the entries which were ahead.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.back(),
		s.setHash('one'),
		s.expect({ url: '/b#one', page: 'b', stack: ['/a', '/b', '>/b#one'] }),
		s.forward(),
		s.expect({ url: '/b#one', page: 'b', stack: ['/a', '/b', '>/b#one'] })
	]
});

scenario({
	id: 'S15', title: 'Reloading an entry made by the browser changing the hash',
	why: 'It should be remembered like any other.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.setHash('one'),
		s.reload(),
		s.expect({ url: '/b#one', page: 'b', stack: ['/a', '/b', '>/b#one'], params: { hash: 'one' } }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/b#one'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/b#one'] })
	]
});

scenario({
	id: 'S16', title: 'The browser changing the hash twice',
	why: 'Each is a separate entry.',
	steps: [
		s.open('/a'),
		s.setHash('one'),
		s.setHash('two'),
		s.expect({ url: '/a#two', page: 'a', stack: ['/a', '/a#one', '>/a#two'], params: { hash: 'two' } }),
		s.jump(-2),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/a#one', '/a#two'] })
	]
});

scenario({
	id: 'A9', title: 'refresh() updates the current page',
	why: 'It shows the page again with its original data, as a `replace` of itself, and doesn\'t affect history.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.clearLog(),
		s.refresh(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b'], calls: ['update b (replace)'] })
	]
});

scenario({
	id: 'S4', title: 'History works after refresh()',
	why: 'Refreshing shouldn\'t disturb the entries around it.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.refresh(),
		s.link('/c'),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/c'] })
	]
});

scenario({
	id: 'S5', title: 'show() shows a page without changing the URL',
	why: 'The address bar and history stay as they were.',
	steps: [
		s.open('/b'),
		s.show('/a'),
		s.expect({ url: '/b', page: 'a', stack: ['>/b'], events: ['/b'] })
	]
});

scenario({
	id: 'A7-show', title: 'Navigating away from a page shown by show()',
	why: 'The page which is actually visible is the one to hide.',
	steps: [
		s.open('/b'),
		s.show('/a'),
		s.link('/c'),
		s.expect({ url: '/c', page: 'c', stack: ['/b', '>/c'] })
	]
});

scenario({
	id: 'S6', title: 'Going to the entry\'s own URL after show()',
	why: 'The URL is the same as the entry\'s, but the page showing is another, so it\'s a change of page, rather than an update.',
	steps: [
		s.open('/b'),
		s.show('/a'),
		s.clearLog(),
		s.link('/b'),
		s.expect({ url: '/b', page: 'b', stack: ['/b', '>/b'], calls: ['hide a', 'show b (push)'] })
	]
});

scenario({
	id: 'S7', title: 'Going back to an entry after show() shows its own page',
	why: 'show() doesn\'t change the entry\'s URL or data, so returning to it shows the page for its URL.',
	steps: [
		s.open('/c'), s.link('/b'),
		s.show('/a'),
		s.back(),
		s.expect({ url: '/c', page: 'c', stack: ['>/c', '/b'] }),
		s.forward(),
		s.expect({ url: '/b', page: 'b', stack: ['/c', '>/b'] }),
		s.link('/d'),
		s.expect({ url: '/d', page: 'd', stack: ['/c', '/b', '>/d'] })
	]
});

scenario({
	id: 'S8', title: 'show() of a page with the same path updates it',
	why: 'It\'s the page already showing.',
	steps: [
		s.open('/a'),
		s.clearLog(),
		s.show('/a?x=1'),
		s.expect({ url: '/a', page: 'a', stack: ['>/a'], calls: ['update a (show)'], params: { x: '1' } })
	]
});

scenario({
	id: 'S11', title: 'refresh() when the entry before has the same URL',
	why: 'Replacing with the previous entry\'s URL collapses the two (see R4), but refreshing doesn\'t change the URL, so should leave both.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/b'),
		s.refresh(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '/b', '>/b'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/b'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/b'] })
	]
});

scenario({
	id: 'S12', title: 'refresh() of a page which fails',
	why: 'Refreshing updates the page, which can fail like anything else, so the error page is shown.',
	steps: [
		s.open('/a'), s.link('/crash-update'),
		s.refresh(),
		s.expect({ url: '/crash-update', page: 'error', error: 'crash in update', stack: ['/a', '>/crash-update'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/crash-update'] })
	]
});

scenario({
	id: 'S17', title: 'Navigating to just a query',
	why: '\`navigate(\'?page=2\')\` is short for the current path with that query, as for a hash.',
	steps: [
		s.open('/b#one'),
		s.navigate('?x=1'),
		s.expect({ url: '/b?x=1', page: 'b', params: { x: '1' }, stack: ['/b#one', '>/b?x=1'] }),
		s.replace('?x=2'),
		s.expect({ url: '/b?x=2', page: 'b', params: { x: '2' }, stack: ['/b#one', '>/b?x=2'] })
	]
});

scenario({
	id: 'S18', title: 'Navigating to the same hash again adds another entry',
	why: 'As with any link followed twice.',
	steps: [
		s.open('/a'),
		s.navigate('#x'), s.navigate('#x'),
		s.expect({ url: '/a#x', page: 'a', stack: ['/a', '/a#x', '>/a#x'] })
	]
});

scenario({
	id: 'S19', title: 'Replacing with the current URL updates the page',
	why: 'It\'s the same page and URL, so the page is updated, and history stays as it is.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.clearLog(),
		s.replace('/b'),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b'], calls: ['update b (replace)'] })
	]
});

scenario({
	id: 'S20', title: 'refresh() after show() shows the entry\'s own page',
	why: 'Refreshing shows the entry again, which is for its own URL, not the page shown in its place.',
	steps: [
		s.open('/b'),
		s.show('/a'),
		s.refresh(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b'] })
	]
});
