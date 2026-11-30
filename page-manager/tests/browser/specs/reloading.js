import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Reloading and page loads', 'The stack is kept in session storage, so that history carries on working across page loads.');

scenario({
	id: 'L1', title: 'Reloading keeps the stack',
	why: 'The current page is shown afresh, and the entries around it are remembered.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.back(),
		s.reload(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'], calls: ['boot b', 'show b (load)'] })
	]
});

scenario({
	id: 'L2', title: 'Forward after a reload',
	why: 'The entry ahead was made before the reload, so its page has to be made again.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.back(),
		s.reload(),
		s.forward(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c'] })
	]
});

scenario({
	id: 'A2', title: 'Back after a reload',
	why: 'A very common thing to do. The entry behind is the first one, made by the browser.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.reload(),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b'] }),
		s.forward(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b'] })
	]
});

scenario({
	id: 'L3', title: 'Back after a reload, to an entry other than the first',
	why: 'As A2, but the entry behind was made by page manager, so has an id.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.reload(),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] })
	]
});

scenario({
	id: 'A2-jump', title: 'Jumping back to the first entry after a reload',
	why: 'As A2, over more than one entry.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.reload(),
		s.jump(-2),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/c'] })
	]
});

scenario({
	id: 'L4', title: 'Reloading the first page',
	why: 'There\'s nothing to restore but the one entry.',
	steps: [
		s.open('/a'),
		s.reload(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a'] }),
		s.link('/b'),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b'] })
	]
});

scenario({
	id: 'L5', title: 'Reloading twice',
	why: 'The stored stack is removed once it\'s read, so has to be stored again each time.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.reload(), s.reload(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] })
	]
});

scenario({
	id: 'L6', title: 'Typing a URL adds an entry',
	why: 'It\'s a new entry, made by the browser, after the ones already there.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.typeUrl('/c'),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c'], calls: ['boot c', 'show c (load)'] }),
		s.link('/d'),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/b', '/c', '>/d'] }),
		s.back(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c', '/d'] })
	]
});

scenario({
	id: 'L7', title: 'Back across a typed URL',
	why: 'Going back leaves one loaded page for another. Browsers usually restore the old one just as it was (from their back/forward cache).',
	steps: [
		s.open('/a'), s.link('/b'),
		s.typeUrl('/c'),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] })
	]
});

scenario({
	id: 'L12', title: 'Back across a typed URL, without the back/forward cache',
	why: 'Going back leaves one loaded page for another. Here the browser loads the old one afresh.',
	steps: [
		s.open('/a'),
		s.setting('noCache', true),
		s.link('/b'),
		s.typeUrl('/c'),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] })
	]
});

scenario({
	id: 'L11', title: 'Back then forward through everything, across a typed URL',
	why: 'Every entry should be reachable in both directions, however it was made.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.typeUrl('/c'),
		s.link('/d'),
		s.back(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c', '/d'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c', '/d'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/c', '/d'] }),
		s.forward(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c', '/d'] }),
		s.forward(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c', '/d'] }),
		s.forward(),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/b', '/c', '>/d'] })
	]
});

scenario({
	id: 'A13', title: 'Back then forward through everything, across a typed URL, without the back/forward cache',
	why: 'Every entry should be reachable in both directions, however it was made. As L11, where the browser loads each page afresh when you return to it. Some browsers always do, and all do sometimes.',
	steps: [
		s.open('/a'),
		s.setting('noCache', true),
		s.link('/b'),
		s.typeUrl('/c'),
		s.link('/d'),
		s.back(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c', '/d'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c', '/d'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/c', '/d'] }),
		s.forward(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c', '/d'] }),
		s.forward(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c', '/d'] }),
		s.forward(),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/b', '/c', '>/d'] })
	]
});

scenario({
	id: 'A13-typed', title: 'Back and forward between typed URLs',
	why: 'None of these entries were made by page manager, so none has an id to find it by.',
	steps: [
		s.open('/a'),
		s.typeUrl('/b'),
		s.typeUrl('/c'),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/c'] }),
		s.forward(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] }),
		s.forward(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c'] })
	]
});

scenario({
	id: 'A13-typed-fresh', title: 'Back and forward between typed URLs, without the back/forward cache',
	why: 'None of these entries were made by page manager, so none has an id to find it by.',
	steps: [
		s.open('/a'),
		s.setting('noCache', true),
		s.typeUrl('/b'),
		s.typeUrl('/c'),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/c'] }),
		s.forward(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] }),
		s.forward(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c'] })
	]
});

scenario({
	id: 'L8', title: 'Typing a URL after going back discards the future',
	why: 'As N5, for an entry made by the browser.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.back(),
		s.typeUrl('/d'),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/b', '>/d'] })
	]
});

scenario({
	id: 'L9', title: 'Typing the current URL reloads it',
	why: 'Browsers treat this as a reload, rather than adding an entry.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.typeUrl('/b'),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b'] })
	]
});

scenario({
	id: 'L10', title: 'Reloading a URL with a query and hash',
	why: 'All of the URL should survive.',
	steps: [
		s.open('/a'), s.navigate('/item/1?x=1#one'),
		s.reload(),
		s.expect({ url: '/item/1?x=1#one', page: 'item', stack: ['/a', '>/item/1?x=1#one'], params: { id: '1', x: '1', hash: 'one' } })
	]
});

scenario({
	id: 'B9', title: 'Back after a reload without session storage',
	why: 'Page Manager keeps history in session storage across page loads. Without it, such as when the browser has it turned off, it forgets the entries around the page reloaded, but going back and forward should still show the right pages, if without the data they were given.',
	steps: [
		s.open('/a'),
		s.setting('noStorage', true),
		s.reload(),
		s.link('/b'), s.link('/c'),
		s.reload(),
		s.expect({ url: '/c', page: 'c', stack: ['>/c'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b', '/c'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/c'] }),
		s.forward(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] }),
		s.setting('noStorage', false)
	]
});

scenario({
	id: 'B9-jump', title: 'Jumping back after a reload without session storage',
	why: 'As B9, moving several entries at once.',
	steps: [
		s.open('/a'),
		s.setting('noStorage', true),
		s.reload(),
		s.link('/b'), s.link('/c'), s.link('/d'),
		s.reload(),
		s.jump(-2),
		s.expect({ url: '/b', page: 'b', stack: ['>/b', '/d'] }),
		s.forward(),
		s.expect({ url: '/c', page: 'c', stack: ['/b', '>/c', '/d'] }),
		s.setting('noStorage', false)
	]
});

scenario({
	id: 'L13', title: 'More history than the browser keeps',
	why: 'Browsers keep a limited number of entries, 50 in Chrome, and drop the oldest when there are more. Page Manager has to keep track of where its entries are as they move.',
	steps: [
		s.open('/a'),
		s.inConsole(`for (let i = 0; i < 55; i++) {\n  fixture.pageManager.navigate('/item/' + i);\n  await new Promise(r => setTimeout(r, 150));\n}`,
			async () => { for (let i = 0; i < 55; i++) { fixture.pageManager.navigate('/item/' + i); await new Promise(r => setTimeout(r, 150)); } }),
		s.pause(1000),
		s.expect({ url: '/item/54', page: 'item', params: { id: '54' } }),
		s.jump(-3),
		s.expect({ url: '/item/51', page: 'item', params: { id: '51' } }),
		s.forward(),
		s.expect({ url: '/item/52', page: 'item', params: { id: '52' } }),
		s.removeHistory('/item/5'),
		s.expect({ url: '/item/52', page: 'item', running: true }),
		s.back(),
		s.expect({ url: '/item/49', page: 'item', params: { id: '49' } })
	]
});
