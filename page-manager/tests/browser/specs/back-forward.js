import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Back and forward', 'Moving through history with the browser\'s buttons, and with `back()`, without any page loads.');

scenario({
	id: 'H1', title: 'Back and forward through several pages',
	why: 'The stack pointer should follow the browser in both directions, and pages be shown with the right action.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/c'] }),
		s.clearLog(),
		s.forward(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/c'], calls: ['hide a', 'show b (fwd)'], events: ['/b'] }),
		s.clearLog(),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/c'], calls: ['hide b', 'show a (back)'], events: ['/a'] })
	]
});

scenario({
	id: 'H2', title: 'Jumping several entries at once',
	why: 'Choosing from the Back button\'s menu moves several entries in one go, so the pointer has to move by the same amount.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/d'),
		s.jump(-3),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/c', '/d'] }),
		s.jump(2),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/b', '>/c', '/d'] })
	]
});

scenario({
	id: 'H3', title: 'The same URL twice in history',
	why: 'Entries must be told apart by more than their URL.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/a'), s.link('/c'),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['/a', '/b', '>/a', '/c'] }),
		s.back(), s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/a', '/c'] })
	]
});

scenario({
	id: 'H4', title: 'back() goes back',
	why: '`back()` is for apps to go back from code, such as a Cancel button.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.clearLog(),
		s.pmBack(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b'], calls: ['hide b', 'show a (back)'] })
	]
});

scenario({
	id: 'H5', title: 'Data passed to back() reaches the page',
	why: 'Such as to tell the page returned to what happened. In the test app, **back()** passes \`{ some: \'from back\' }\`.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.pmBack(),
		s.expect({ url: '/a', page: 'a', some: 'from back' })
	]
});
