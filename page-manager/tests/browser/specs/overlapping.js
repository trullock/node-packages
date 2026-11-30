import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Doing things in quick succession', 'Pages can take a while to load and hide, and people don\'t wait. Whatever happens, you should end up with the right page, and only that one. The `slow` pages take 0.8 seconds to hide or load, to give you time.');

scenario({
	id: 'A4', title: 'Two quick presses of Back',
	why: 'Probably the commonest case.',
	steps: [
		s.open('/slow1'), s.link('/slow2'), s.link('/slow3'),
		s.quickly(s.back(), s.back()),
		s.pause(2000),
		s.expect({ url: '/slow1', page: 'slow1', stack: ['>/slow1', '/slow2', '/slow3'] })
	]
});

scenario({
	id: 'A4-forward', title: 'Two quick presses of Forward',
	why: 'As A4, in the other direction.',
	steps: [
		s.open('/slow1'), s.link('/slow2'), s.link('/slow3'),
		s.jump(-2),
		s.quickly(s.forward(), s.forward()),
		s.pause(2000),
		s.expect({ url: '/slow3', page: 'slow3', stack: ['/slow1', '/slow2', '>/slow3'] })
	]
});

scenario({
	id: 'A4-back-forward', title: 'Back then quickly Forward',
	why: 'Such as changing your mind. You should end up where you started.',
	steps: [
		s.open('/slow1'), s.link('/slow2'), s.link('/slow3'),
		s.back(),
		s.quickly(s.back(), s.forward()),
		s.pause(2000),
		s.expect({ url: '/slow2', page: 'slow2', stack: ['/slow1', '>/slow2', '/slow3'] })
	]
});

scenario({
	id: 'A4-links', title: 'Two different links in quick succession',
	why: 'The last one clicked should be the one shown.',
	steps: [
		s.open('/slow1'),
		s.quickly(s.link('/slow2'), s.link('/slow3')),
		s.pause(2000),
		s.expect({ url: '/slow3', page: 'slow3' })
	]
});

scenario({
	id: 'A4-same', title: 'The same link twice in quick succession',
	why: 'A double click, on a page which hasn\'t been loaded before. It should only be made once.',
	steps: [
		s.open('/a'),
		s.quickly(s.link('/slow-load'), s.link('/slow-load')),
		s.pause(2000),
		s.expect({ url: '/slow-load', page: 'slow-load', dom: { 'slow-load': 1 }, markup: { 'slow-load': 1 } })
	]
});

scenario({
	id: 'A4-link-back', title: 'A link then quickly Back',
	why: 'Whether or not the link counts, the address bar and page should agree.',
	steps: [
		s.open('/a'), s.link('/slow1'),
		s.quickly(s.link('/b'), s.back()),
		s.pause(2000),
		s.expect({ consistent: true })
	]
});

scenario({
	id: 'A4-back-link', title: 'Back then quickly a link',
	why: 'The link was last, so should be the one shown.',
	steps: [
		s.open('/a'), s.link('/slow1'), s.link('/slow2'),
		s.quickly(s.back(), s.link('/c')),
		s.pause(2000),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/slow1', '>/c'] })
	]
});

scenario({
	id: 'A4-leave', title: 'A slow page, left before it has loaded',
	why: 'It shouldn\'t appear once it does load.',
	steps: [
		s.open('/a'),
		s.quickly(s.link('/slow-load'), s.link('/b')),
		s.pause(2000),
		s.expect({ url: '/b', page: 'b' })
	]
});

scenario({
	id: 'A4-replace', title: 'Two quick replaces',
	why: 'Such as changing a filter twice. The last should be the one shown.',
	steps: [
		s.open('/a'), s.link('/filters'),
		s.quickly(s.replace('/filters?show=1'), s.replace('/filters?show=2')),
		s.expect({ url: '/filters?show=2', page: 'filters', stack: ['/a', '>/filters?show=2'], params: { show: '2' } })
	]
});

scenario({
	id: 'O1', title: 'Reloading part way through a navigation',
	why: 'Reloading abandons whatever was happening. The address bar and page should agree.',
	steps: [
		s.open('/a'), s.link('/slow1'),
		s.quickly(s.link('/b'), s.reload()),
		s.pause(1000),
		s.expect({ consistent: true })
	]
});

scenario({
	id: 'O2', title: 'Only the last of two quick links counts as a URL change',
	why: 'Apps record page views from \`page-manager.url-changed\`, so it should only fire for the page which is shown.',
	steps: [
		s.open('/slow1'),
		s.clearLog(),
		s.quickly(s.link('/slow2'), s.link('/slow3')),
		s.pause(2000),
		s.expect({ url: '/slow3', page: 'slow3', events: ['/slow3'] })
	]
});

scenario({
	id: 'O3', title: 'A link, Back and another link in quick succession',
	why: 'However they overlap, the address bar and page should agree.',
	steps: [
		s.open('/a'), s.link('/slow1'),
		s.quickly(s.link('/slow-load'), s.back(), s.link('/c')),
		s.pause(2500),
		s.expect({ consistent: true })
	]
});

scenario({
	id: 'B16', title: 'Many navigations in quick succession',
	why: 'Each navigation which starts before the last has finished takes over from it, and after 10 in a row Page Manager assumes a page is redirecting in circles. Navigations started by people, rather than by pages redirecting, shouldn\'t count.',
	steps: [
		s.open('/a'),
		s.inConsole(`for (let i = 0; i < 12; i++) {\n  fixture.pageManager.navigate('/slow-load?i=' + i);\n  await new Promise(r => setTimeout(r, 30));\n}`,
			async () => { for (let i = 0; i < 12; i++) { fixture.pageManager.navigate('/slow-load?i=' + i); await new Promise(r => setTimeout(r, 30)); } }),
		s.pause(3000),
		s.expect({ url: '/slow-load?i=11', page: 'slow-load', stack: ['/a', '>/slow-load?i=11'] })
	]
});

scenario({
	id: 'O4', title: 'Many quick clicks, while pages are showing',
	why: 'As B16, where each click comes while the last page\'s \`show()\` is running. A page redirecting from \`show()\` would start a navigation then too, but these are started by a person, which Page Manager can tell, so don\'t count. In the test app, \`/slow-show\` takes 0.8s to show.',
	steps: [
		s.open('/a'),
		s.step('In **Links**, click `/slow-show` 12 times, about 5 times a second.', async t => {
			for (let i = 0; i < 12; i++)
			{
				await t.page.click('#links a[href="/slow-show"]');
				await t.page.waitForTimeout(200);
			}
		}),
		s.pause(1500),
		s.expect({ url: '/slow-show', page: 'slow-show', stack: ['/a', '>/slow-show'] })
	]
});
