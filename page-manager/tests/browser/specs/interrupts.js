import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Signing in', '`pageInterrupt` can show another page instead of the one requested, such as to sign in. Afterwards, navigating to `goal` goes to the page originally requested. In the test app, `/secure` needs you to be signed in, and the sign-in page\'s button navigates to `goal`, or `/c` if there isn\'t one.');

scenario({
	id: 'G1', title: 'Being interrupted, then signing in',
	why: 'The whole URL originally requested should be remembered.',
	steps: [
		s.open('/a'),
		s.navigate('/secure?x=1#one'),
		s.expect({ url: '/sign-in', page: 'sign-in', stack: ['/a', '>/sign-in'] }),
		s.signIn(),
		s.expect({ url: '/secure?x=1#one', page: 'secure', stack: ['/a', '/sign-in', '>/secure?x=1#one'], params: { x: '1', hash: 'one' } }),
		s.back(),
		s.expect({ url: '/sign-in', page: 'sign-in', stack: ['/a', '>/sign-in', '/secure?x=1#one'] })
	]
});

scenario({
	id: 'G2', title: 'Not being interrupted when signed in',
	why: 'It should go straight there.',
	steps: [
		s.open('/a'),
		s.setting('signedIn', true),
		s.link('/secure'),
		s.expect({ url: '/secure', page: 'secure', stack: ['/a', '>/secure'] })
	]
});

scenario({
	id: 'G3', title: 'Signing in without being interrupted goes to the fallback',
	why: 'There\'s no goal if you went to sign in of your own accord.',
	steps: [
		s.open('/a'), s.link('/sign-in'),
		s.signIn(),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/sign-in', '>/c'] })
	]
});

scenario({
	id: 'G4', title: 'A goal is only used once',
	why: 'Signing in again later shouldn\'t return to an old goal.',
	steps: [
		s.open('/a'), s.link('/secure'),
		s.signIn(),
		s.expect({ url: '/secure', page: 'secure' }),
		s.link('/sign-in'),
		s.signIn(),
		s.expect({ url: '/c', page: 'c' })
	]
});

scenario({
	id: 'G5', title: 'Being interrupted on a page load',
	why: 'The requested URL stays in the address bar, but the sign-in page is what\'s in the stack.',
	steps: [
		s.open('/secure'),
		s.expect({ url: '/secure', page: 'sign-in', frameUrl: '/sign-in' }),
		s.signIn(),
		s.expect({ url: '/secure', page: 'secure', stack: ['/sign-in', '>/secure'] })
	]
});

scenario({
	id: 'A12', title: 'Back after being interrupted on a page load and signing in',
	why: 'It should go back to the entry for the sign-in page, even though both have the same URL.',
	steps: [
		s.open('/secure'),
		s.signIn(),
		s.back(),
		s.expect({ url: '/secure', page: 'sign-in', stack: ['>/sign-in', '/secure'], frameUrl: null })
	]
});

scenario({
	id: 'G6', title: 'Being interrupted by going back',
	why: 'Such as having signed out since. The entry stays, but the sign-in page is shown.',
	steps: [
		s.open('/a'),
		s.setting('signedIn', true),
		s.link('/secure'), s.link('/b'),
		s.setting('signedIn', false),
		s.back(),
		s.expect({ url: '/secure', page: 'sign-in', stack: ['/a', '>/secure', '/b'] })
	]
});

scenario({
	id: 'G7', title: 'Navigating on after being interrupted by going back',
	why: 'The sign-in page is the one to hide.',
	steps: [
		s.open('/a'),
		s.setting('signedIn', true),
		s.link('/secure'), s.link('/b'),
		s.setting('signedIn', false),
		s.back(),
		s.link('/c'),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '/secure', '>/c'] })
	]
});

scenario({
	id: 'G8', title: 'Reloading when interrupted on a page load',
	why: 'You might reload the sign-in page before using it. It shouldn\'t add another entry.',
	steps: [
		s.open('/secure'),
		s.reload(),
		s.expect({ url: '/secure', page: 'sign-in', stack: ['>/sign-in'], frameUrl: null }),
		s.signIn(),
		s.expect({ url: '/secure', page: 'secure' })
	]
});

scenario({
	id: 'G9', title: 'Data passed to navigate() reaches the goal',
	why: 'The page was asked for with data, so it should get it once you\'ve signed in, just as it would have without being interrupted. The sign-in page doesn\'t get it, as it wasn\'t meant for it.',
	steps: [
		s.open('/a'),
		s.navigateWithData('/secure'),
		s.expect({ url: '/sign-in', page: 'sign-in', some: null }),
		s.signIn(),
		s.expect({ url: '/secure', page: 'secure', some: 'data', stack: ['/a', '/sign-in', '>/secure'] })
	]
});

scenario({
	id: 'G10', title: 'The goal keeps its data when returned to',
	why: 'Data is kept with the history entry, so going back and forward to the goal gives it the same data, as for any other entry.',
	steps: [
		s.open('/a'),
		s.navigateWithData('/secure?x=1'),
		s.signIn(),
		s.back(),
		s.expect({ url: '/sign-in', page: 'sign-in' }),
		s.forward(),
		s.expect({ url: '/secure?x=1', page: 'secure', some: 'data', params: { x: '1' }, stack: ['/a', '/sign-in', '>/secure?x=1'] })
	]
});

scenario({
	id: 'G11', title: 'Data passed to navigate() without being interrupted',
	why: 'For comparison with G9.',
	steps: [
		s.open('/a'),
		s.setting('signedIn', true),
		s.navigateWithData('/secure'),
		s.expect({ url: '/secure', page: 'secure', some: 'data' }),
		s.link('/b'),
		s.expect({ url: '/b', page: 'b', some: null })
	]
});

scenario({
	id: 'G12', title: 'An interrupt which sends a page to itself shows the error page',
	why: 'Such as a misconfigured app requiring signing in to see the sign-in page. Rather than going round forever, it gives up after 10 interrupts. In the test app, \`/auth-loop\` interrupts to itself.',
	steps: [
		s.open('/a'),
		s.link('/auth-loop'),
		s.expect({ url: '/auth-loop', page: 'error', error: "Too many interrupts, ending at '/auth-loop'", stack: ['/a', '>/auth-loop'] })
	]
});

scenario({
	id: 'G13', title: 'An interrupt which sends a page to itself, on a page load',
	why: 'As G12, when arriving directly.',
	steps: [
		s.open('/auth-loop'),
		s.expect({ url: '/auth-loop', page: 'error', stack: ['>/auth-loop'] })
	]
});
