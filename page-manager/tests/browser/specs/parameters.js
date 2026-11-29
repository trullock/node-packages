import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Parameters', 'Parameters come from the path, query and hash. They\'re given to pages along with page manager\'s own data, which they mustn\'t interfere with.');

scenario({
	id: 'P1', title: 'Parameters from the path, query and hash',
	why: 'All are given to the page, decoded.',
	steps: [
		s.open('/a'),
		s.navigate('/item/a%20b%2Fc?x=1&y=2%203&y=4&flag#one'),
		s.expect({ url: '/item/a%20b%2Fc?x=1&y=2%203&y=4&flag#one', page: 'item', params: { id: 'a b/c', x: '1', y: ['2 3', '4'], flag: null, hash: 'one' } })
	]
});

scenario({
	id: 'P2', title: 'Parameters on a page load',
	why: 'As P1, arriving directly.',
	steps: [
		s.open('/item/a%20b?x=1&flag#one'),
		s.expect({ url: '/item/a%20b?x=1&flag#one', page: 'item', params: { id: 'a b', x: '1', flag: null, hash: 'one' } })
	]
});

scenario({
	id: 'P3', title: 'A badly encoded parameter',
	why: 'A bad link shouldn\'t stop the page from working. Before router 2 it did.',
	steps: [
		s.open('/a'),
		s.navigate('/item/1?x=100%'),
		s.expect({ url: '/item/1?x=100%', page: 'item', params: { id: '1', x: '100%' } })
	]
});

scenario({
	id: 'P4', title: 'Repeated parameters on a page load',
	why: 'Before router 2 this left the loading page up forever.',
	steps: [
		s.open('/a?x=1&x=2'),
		s.expect({ url: '/a?x=1&x=2', page: 'a', params: { x: ['1', '2'] } })
	]
});

scenario({
	id: 'A8', title: 'A parameter called event, on the first page',
	why: 'Any link could have this in its query. Page manager\'s own event shouldn\'t be affected. Parameters with Page Manager\'s reserved names are only in \`opts.route.params\`.',
	steps: [
		s.open('/a?event=x'),
		s.expect({ url: '/a?event=x', page: 'a', params: { event: 'x' }, stack: ['>/a?event=x'] }),
		s.link('/b'),
		s.back(),
		s.expect({ url: '/a?event=x', page: 'a', stack: ['>/a?event=x', '/b'] })
	]
});

scenario({
	id: 'A8-original', title: 'A parameter called originalEvent, on the first page',
	why: 'As A8. Page manager uses its own original event to recognise the first entry.',
	steps: [
		s.open('/a?originalEvent=x'),
		s.link('/b'),
		s.back(), s.forward(), s.back(),
		s.expect({ url: '/a?originalEvent=x', page: 'a', stack: ['>/a?originalEvent=x', '/b'] })
	]
});

scenario({
	id: 'A8-scroll', title: 'A parameter called scrollY',
	why: 'Pages scroll to the position page manager gives them, which is for returning to where you were. A link shouldn\'t be able to set it.',
	steps: [
		s.open('/a'),
		s.navigate('/b?scrollY=400'),
		s.expect({ url: '/b?scrollY=400', page: 'b', scroll: 0, params: { scrollY: '400' } })
	]
});

scenario({
	id: 'P5', title: 'A parameter called route',
	why: 'As A8. The route given to the page should be the real one.',
	steps: [
		s.open('/a'),
		s.navigate('/b?route=x'),
		s.expect({ url: '/b?route=x', page: 'b', params: { route: 'x' }, stack: ['/a', '>/b?route=x'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a' })
	]
});

scenario({
	id: 'B13', title: 'getPath() encodes the hash',
	why: 'Its other values are encoded, and a URL given to \`navigate()\` should be what the address bar shows, so that the entry\'s URL matches it.',
	steps: [
		s.open('/a'),
		s.navigateToItemHash('a b'),
		s.expect({ url: '/item/1#a%20b', page: 'item', stack: ['/a', '>/item/1#a%20b'], params: { hash: 'a b' } }),
		s.reload(),
		s.expect({ url: '/item/1#a%20b', page: 'item', params: { hash: 'a b' } })
	]
});

scenario({
	id: 'P8', title: 'getPath() leaves characters which are allowed in a hash readable',
	why: 'Such as slashes and question marks, as browsers do.',
	steps: [
		s.open('/a'),
		s.navigateToItemHash('x/y?z=1'),
		s.expect({ url: '/item/1#x/y?z=1', page: 'item', params: { hash: 'x/y?z=1' } })
	]
});

scenario({
	id: 'P9', title: 'An encoded hash is given to the page decoded',
	why: 'However the URL was made, such as by a link, the page gets the hash as it was meant.',
	steps: [
		s.open('/a#caf%C3%A9'),
		s.expect({ url: '/a#caf%C3%A9', page: 'a', params: { hash: 'café' } }),
		s.navigate('/b#100%'),
		s.expect({ url: '/b#100%', page: 'b', params: { hash: '100%' } })
	]
});

scenario({
	id: 'P6', title: 'A parameter called error',
	why: 'As A8. The error page is given the real error, whatever the URL says.',
	steps: [
		s.open('/a'),
		s.navigate('/crash?error=x'),
		s.expect({ url: '/crash?error=x', page: 'error', error: 'crash' }),
		s.navigate('/b?error=x'),
		s.expect({ url: '/b?error=x', page: 'b', params: { error: 'x' } })
	]
});

scenario({
	id: 'P7', title: 'Data passed with a reserved name is refused',
	why: 'As for parameters, data passed to \`navigate()\` can\'t use the names Page Manager uses for its own data.',
	steps: [
		s.open('/a'),
		s.navigateWithReserved('/b'),
		s.expect({ url: '/a', page: 'a', refused: "can't have a property called event", stack: ['>/a'] })
	]
});
