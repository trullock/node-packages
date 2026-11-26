import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Doing things in quick succession', 'Pages can take a while to load and hide, and people don\'t wait. Whatever happens, you should end up with the right page, and only that one. The `slow` pages take 0.8 seconds to hide or load, to give you time.');

scenario({
	id: 'A4', title: 'Two quick presses of Back',
	why: 'Probably the commonest case.',
	now: 'Two pages are visible, and the stack pointer is -1. The second move is worked out before the pointer has moved for the first.',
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
	now: 'Two pages are visible, and the stack pointer is beyond the end.',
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
	now: 'Page slow1 is visible and the stack pointer is at `/slow1`, but the address bar is at `/slow2`.',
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
	now: 'Both pages are visible.',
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
	now: 'Two copies of the page are made, and both are visible.',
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
	now: 'Pages a and b are both visible, the address bar is at `/b`, and the stack pointer at `/slow1`.',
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
	now: 'Pages slow1 and c are both visible.',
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
	now: 'The slow page appears alongside b once it has loaded, and the address bar changes to it.',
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
