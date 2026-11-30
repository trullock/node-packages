import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Unsaved changes', 'A page\'s `beforeHide` can return a message, in which case the app asks whether to leave. Here it asks in a red dialog.');

scenario({
	id: 'U1', title: 'Following a link asks first, and can be confirmed',
	why: 'Nothing should change until it\'s confirmed.',
	steps: [
		s.open('/dirty'),
		s.link('/b'),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?', stack: ['>/dirty'] }),
		s.answer('Leave'),
		s.expect({ url: '/b', page: 'b', dialog: null, stack: ['/dirty', '>/b'] })
	]
});

scenario({
	id: 'U2', title: 'Following a link can be cancelled',
	why: 'Nothing should have changed, and it should ask again next time.',
	steps: [
		s.open('/dirty'),
		s.link('/b'),
		s.answer('Stay'),
		s.expect({ url: '/dirty', page: 'dirty', dialog: null, stack: ['>/dirty'] }),
		s.link('/b'),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?' })
	]
});

scenario({
	id: 'U3', title: 'It doesn\'t ask if there\'s nothing to ask about',
	why: '`beforeHide` returns nothing when there are no unsaved changes.',
	steps: [
		s.open('/dirty'),
		s.setting('unsaved', false),
		s.link('/b'),
		s.expect({ url: '/b', page: 'b', dialog: null, stack: ['/dirty', '>/b'] }),
		s.back(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: null, stack: ['>/dirty', '/b'] })
	]
});

scenario({
	id: 'U4', title: 'Back asks first, and can be confirmed',
	why: 'The browser has already gone back by the time page manager knows, so it goes forward again while it asks.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/dirty'),
		s.back(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?', stack: ['/a', '/b', '>/dirty'] }),
		s.answer('Leave'),
		s.expect({ url: '/b', page: 'b', dialog: null, stack: ['/a', '>/b', '/dirty'] })
	]
});

scenario({
	id: 'U5', title: 'Back can be cancelled, then tried again',
	why: 'Cancelling should leave everything ready to ask again.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/dirty'),
		s.back(),
		s.answer('Stay'),
		s.expect({ url: '/dirty', page: 'dirty', dialog: null, stack: ['/a', '/b', '>/dirty'] }),
		s.back(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?' }),
		s.answer('Leave'),
		s.expect({ url: '/b', page: 'b', dialog: null, stack: ['/a', '>/b', '/dirty'] })
	]
});

scenario({
	id: 'U6', title: 'Back to the first page asks first',
	why: 'The first entry was made by the browser, so is a special case.',
	steps: [
		s.open('/a'), s.link('/dirty'),
		s.back(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?' }),
		s.answer('Leave'),
		s.expect({ url: '/a', page: 'a', dialog: null, stack: ['>/a', '/dirty'] })
	]
});

scenario({
	id: 'U7', title: 'Forward asks first, and can be confirmed',
	why: 'As U4, in the other direction.',
	steps: [
		s.open('/a'),
		s.setting('unsaved', false),
		s.link('/dirty'), s.link('/b'),
		s.back(),
		s.setting('unsaved', true),
		s.forward(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?', stack: ['/a', '>/dirty', '/b'] }),
		s.answer('Leave'),
		s.expect({ url: '/b', page: 'b', dialog: null, stack: ['/a', '/dirty', '>/b'] })
	]
});

scenario({
	id: 'U8', title: 'Forward can be cancelled',
	why: 'As U5, in the other direction.',
	steps: [
		s.open('/a'),
		s.setting('unsaved', false),
		s.link('/dirty'), s.link('/b'),
		s.back(),
		s.setting('unsaved', true),
		s.forward(),
		s.answer('Stay'),
		s.expect({ url: '/dirty', page: 'dirty', dialog: null, stack: ['/a', '>/dirty', '/b'] })
	]
});

scenario({
	id: 'B1-confirm', title: 'Jumping back several entries can be confirmed',
	why: 'It should come all the way forward to ask, then go all the way to the entry you chose.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/dirty'),
		s.jump(-2),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?' }),
		s.answer('Leave'),
		s.expect({ url: '/b', page: 'b', dialog: null, stack: ['/a', '>/b', '/c', '/dirty'] })
	]
});

scenario({
	id: 'B1', title: 'Jumping back several entries can be cancelled',
	why: 'The browser has gone back several entries, so has to come forward by the same number.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/dirty'),
		s.jump(-2),
		s.answer('Stay'),
		s.expect({ url: '/dirty', page: 'dirty', dialog: null, stack: ['/a', '/b', '/c', '>/dirty'] })
	]
});

scenario({
	id: 'A3-dirty', title: 'Forward from a replaced page with unsaved changes asks first',
	why: 'As A3. Asking depends on knowing the direction, in order to undo it.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.back(),
		s.replace('/dirty'),
		s.forward(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?', stack: ['/a', '>/dirty', '/c'] }),
		s.answer('Leave'),
		s.expect({ url: '/c', page: 'c', dialog: null, stack: ['/a', '/dirty', '>/c'] })
	]
});

scenario({
	id: 'U10', title: 'back() asks first',
	why: 'It should be just like the browser\'s button.',
	steps: [
		s.open('/a'), s.link('/dirty'),
		s.pmBack(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?' }),
		s.answer('Leave'),
		s.expect({ url: '/a', page: 'a', dialog: null, stack: ['>/a', '/dirty'] })
	]
});

scenario({
	id: 'U11', title: 'back(data, false) doesn\'t ask',
	why: 'For when the app already knows, such as having just saved.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/dirty'),
		s.pmBackNoCheck(),
		s.expect({ url: '/b', page: 'b', dialog: null, stack: ['/a', '>/b', '/dirty'] })
	]
});

scenario({
	id: 'U12', title: 'It still asks, after a back(data, false) elsewhere',
	why: 'Not asking should only apply the once.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.pmBackNoCheck(),
		s.link('/dirty'),
		s.back(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?' })
	]
});

scenario({
	id: 'U13', title: 'replace() asks first',
	why: 'It hides the page, so asks as \`navigate()\` does.',
	steps: [
		s.open('/a'), s.link('/dirty'),
		s.replace('/b'),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?', stack: ['/a', '>/dirty'] }),
		s.answer('Leave'),
		s.expect({ url: '/b', page: 'b', dialog: null, stack: ['/a', '>/b'] })
	]
});

scenario({
	id: 'U21', title: 'replace(url, data, false) doesn\'t ask',
	why: 'As \`navigate(url, data, false)\`, for when the app already knows.',
	steps: [
		s.open('/a'), s.link('/dirty'),
		s.replaceNoCheck('/b'),
		s.expect({ url: '/b', page: 'b', dialog: null, stack: ['/a', '>/b'] })
	]
});

scenario({
	id: 'U22', title: 'replace() can be cancelled',
	why: 'Nothing should change.',
	steps: [
		s.open('/a'), s.link('/dirty'),
		s.replace('/b'),
		s.answer('Stay'),
		s.expect({ url: '/dirty', page: 'dirty', dialog: null, stack: ['/a', '>/dirty'] })
	]
});

scenario({
	id: 'U23', title: 'show() asks first',
	why: 'It hides the page, so asks.',
	steps: [
		s.open('/dirty'),
		s.show('/b'),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?' }),
		s.answer('Leave'),
		s.expect({ url: '/dirty', page: 'b', dialog: null, stack: ['>/dirty'] })
	]
});

scenario({
	id: 'U24', title: 'refresh() doesn\'t ask',
	why: 'It updates the page, rather than leaving it.',
	steps: [
		s.open('/dirty'),
		s.refresh(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: null })
	]
});

scenario({
	id: 'U25', title: 'Going to another URL for the same page doesn\'t ask',
	why: 'The page is updated rather than hidden, so nothing is lost. Such as a hash or a query.',
	steps: [
		s.open('/dirty'),
		s.navigate('#one'),
		s.expect({ url: '/dirty#one', page: 'dirty', dialog: null, stack: ['/dirty', '>/dirty#one'] }),
		s.replace('/dirty?x=1'),
		s.expect({ url: '/dirty?x=1', page: 'dirty', dialog: null }),
		s.back(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: null, stack: ['>/dirty', '/dirty?x=1'] })
	]
});

scenario({
	id: 'U26', title: 'Pressing Back again while it asks',
	why: 'It should keep asking the once, and stay where it is until answered.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/dirty'),
		s.back(),
		s.expect({ dialog: 'Leave dirty?', url: '/dirty' }),
		s.back(),
		s.expect({ dialog: 'Leave dirty?', url: '/dirty', page: 'dirty', stack: ['/a', '/b', '>/dirty'] }),
		s.answer('Leave'),
		s.expect({ url: '/b', page: 'b', dialog: null, stack: ['/a', '>/b', '/dirty'] })
	]
});

scenario({
	id: 'U27', title: 'Following a link to the goal asks first',
	why: 'Navigating to \`goal\` goes to another page, so asks as any navigation does, and doesn\'t use up the goal if cancelled.',
	steps: [
		s.open('/a'),
		s.link('/secure'),
		s.setting('signedIn', true),
		s.link('/dirty'),
		s.navigate('goal'),
		s.answer('Stay'),
		s.expect({ url: '/dirty', page: 'dirty', dialog: null }),
		s.navigate('goal'),
		s.answer('Leave'),
		s.expect({ url: '/secure', page: 'secure', dialog: null })
	]
});

scenario({
	id: 'U14', title: 'Going from one page with unsaved changes to another',
	why: 'Each should ask for itself.',
	steps: [
		s.open('/dirty'),
		s.link('/dirty2'),
		s.answer('Leave'),
		s.expect({ url: '/dirty2', page: 'dirty2', stack: ['/dirty', '>/dirty2'] }),
		s.back(),
		s.expect({ url: '/dirty2', page: 'dirty2', dialog: 'Leave dirty2?' }),
		s.answer('Leave'),
		s.expect({ url: '/dirty', page: 'dirty', dialog: null, stack: ['>/dirty', '/dirty2'] })
	]
});

scenario({
	id: 'U15', title: 'It asks after a reload',
	why: 'The page is made afresh, so needs finding again.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.setting('unsaved', false),
		s.link('/dirty'),
		s.reload(),
		s.setting('unsaved', true),
		s.back(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?' }),
		s.answer('Leave'),
		s.expect({ url: '/b', page: 'b', dialog: null, stack: ['/a', '>/b', '/dirty'] })
	]
});

scenario({
	id: 'A15', title: 'The browser asks before leaving the site',
	why: 'Leaving the app altogether, or closing the tab, can only be interrupted by the browser\'s own prompt.',
	steps: [
		s.open('/dirty'),
		s.leaveSite(),
		s.expect({ prompts: 1, page: 'dirty' })
	]
});

scenario({
	id: 'U16', title: 'The browser doesn\'t ask if there\'s nothing to ask about',
	why: 'Being asked unnecessarily is annoying.',
	steps: [
		s.open('/dirty'),
		s.setting('unsaved', false),
		s.reload(),
		s.expect({ prompts: 0, url: '/dirty', page: 'dirty' })
	]
});

scenario({
	id: 'U17', title: 'The browser asks before leaving the site after a redirect on loading',
	why: 'The prompt is for whichever page is showing, however it was reached.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.typeUrl('/fail-replace-a'),
		s.link('/dirty'),
		s.leaveSite(),
		s.expect({ prompts: 1, page: 'dirty' })
	]
});

scenario({
	id: 'U18', title: 'The browser asks before leaving the site after the first page failed',
	why: 'As U17, where the app started on its error page.',
	steps: [
		s.open('/crash'),
		s.link('/dirty'),
		s.leaveSite(),
		s.expect({ prompts: 1, page: 'dirty' })
	]
});

scenario({
	id: 'U19', title: 'The browser asks before leaving the site after a reload',
	why: 'The page has been loaded afresh, so its current state is what counts.',
	steps: [
		s.open('/dirty'),
		s.setting('unsaved', false),
		s.reload(),
		s.setting('unsaved', true),
		s.leaveSite(),
		s.expect({ prompts: 1, page: 'dirty' })
	]
});

scenario({
	id: 'U20', title: 'Leaving the site doesn\'t open the app\'s own dialog',
	why: 'The page is going, so there\'s nobody to answer it. Only the browser\'s prompt is possible.',
	steps: [
		s.open('/dirty'),
		s.leaveSite(),
		s.expect({ prompts: 1, page: 'dirty', dialog: null })
	]
});

scenario({
	id: 'U28', title: 'Two quick links from a page with unsaved changes ask once',
	why: 'Whichever is confirmed, the address bar and page should agree, with no second dialog.',
	steps: [
		s.open('/dirty'),
		s.quickly(s.link('/a'), s.link('/b')),
		s.expect({ dialog: 'Leave dirty?' }),
		s.answer('Leave'),
		s.pause(500),
		s.expect({ consistent: true, dialog: null })
	]
});

scenario({
	id: 'U29', title: 'A page whose beforeHide() fails can still be left',
	why: 'The error is logged, and taken to mean there\'s nothing to ask about, rather than the page never being able to be left. In the test app, \`/crash-ask\`\'s beforeHide() fails.',
	steps: [
		s.open('/a'),
		s.link('/crash-ask'),
		s.link('/b'),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '/crash-ask', '>/b'] }),
		s.back(), s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/crash-ask', '/b'] })
	]
});

scenario({
	id: 'U30', title: 'If asking fails, it stays',
	why: 'The app\'s dialog can fail. That\'s taken as an answer to stay, as the safer choice, and the error logged.',
	steps: [
		s.open('/dirty'),
		s.setting('askFails', true),
		s.link('/b'),
		s.expect({ url: '/dirty', page: 'dirty', stack: ['>/dirty'] })
	]
});

scenario({
	id: 'U31', title: 'If asking fails on Back, it stays, and asks next time',
	why: 'As U30. Back moved the browser, so it moves back again, and is ready to ask again.',
	steps: [
		s.open('/a'), s.link('/dirty'),
		s.setting('askFails', true),
		s.back(),
		s.expect({ url: '/dirty', page: 'dirty', stack: ['/a', '>/dirty'] }),
		s.setting('askFails', false),
		s.back(),
		s.expect({ dialog: 'Leave dirty?' }),
		s.answer('Leave'),
		s.expect({ url: '/a', page: 'a', dialog: null })
	]
});

scenario({
	id: 'U32', title: 'Data passed to a cancelled back() isn\'t kept for later',
	why: 'It was for the move which was cancelled. In the test app, **back()** passes \`{ some: \'from back\' }\`.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/dirty'),
		s.pmBack(),
		s.answer('Stay'),
		s.setting('unsaved', false),
		s.back(),
		s.expect({ url: '/b', page: 'b', some: null })
	]
});
