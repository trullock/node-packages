import { area, scenario } from '../scenario.js';
import * as s from '../steps.js';

area('Removing history', 'History can forget entries, such as the steps of a wizard once it\'s finished. \`navigate(url, data, { removeHistory })\` does so while going to the next page, and \`removeHistory()\` while staying on the current one. The browser can\'t remove entries, so Page Manager goes back to the last entry it keeps, and adds the rest again. In the test app, **removeHistory(value)** removes entries whose path starts with the value, and **navigate(\'/done\', removing /wizard/ entries)** finishes the wizard.');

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
	why: 'You should stay where you are, with nothing behind. See B5-remove for what\'s left ahead.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'),
		s.removeOthers(),
		s.expect({ url: '/c', page: 'c', frameUrl: null })
	]
});

scenario({
	id: 'B5-remove', title: 'Removing all but the current entry leaves a copy of it ahead',
	why: 'The first entry can only be replaced, and the entries after it only discarded by adding one, so a copy of the current entry is left ahead. It\'s the same page, so going forward to it only updates the page.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.removeOthers(),
		s.expect({ url: '/b', page: 'b', stack: ['>/b', '/b'] }),
		s.forward(),
		s.expect({ url: '/b', page: 'b', stack: ['/b', '>/b'] })
	]
});

scenario({
	id: 'B3', title: 'Removing an entry ahead, when at the first',
	why: 'There\'s nowhere to go back to, as you\'re already at the first entry.',
	steps: [
		s.open('/a'), s.link('/b'),
		s.back(),
		s.removeHistory('/b'),
		s.expect({ url: '/a', page: 'a', running: true, stack: ['>/a', '/a'] })
	]
});

scenario({
	id: 'B4', title: 'Removing an entry when not at the end',
	why: 'You should stay on the current page, with the entries ahead still there.',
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

scenario({
	id: 'W1', title: 'Finishing a wizard removes its steps',
	why: 'The main use: once a wizard is finished, going back from its result should return to before the wizard, not through its steps.',
	steps: [
		s.open('/a'), s.link('/wizard/1'), s.link('/wizard/2'), s.link('/wizard/3'),
		s.clearLog(),
		s.finishWizard(),
		s.expect({ url: '/done', page: 'done', stack: ['/a', '>/done'], events: ['/done'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/done'] }),
		s.forward(),
		s.expect({ url: '/done', page: 'done', stack: ['/a', '>/done'] })
	]
});

scenario({
	id: 'W2', title: 'Finishing a wizard keeps the entries before it',
	why: 'Only the steps are removed.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/wizard/1'), s.link('/wizard/2'),
		s.finishWizard(),
		s.expect({ url: '/done', page: 'done', stack: ['/a', '/b', '>/done'] }),
		s.jump(-2),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/b', '/done'] })
	]
});

scenario({
	id: 'W3', title: 'Finishing a wizard which started on the first page loaded',
	why: 'Such as one opened from a link in an email. The first entry can only be replaced, so the result takes its place, and a copy of the result is left ahead, as nothing else can be.',
	steps: [
		s.open('/wizard/1'), s.link('/wizard/2'), s.link('/wizard/3'),
		s.finishWizard(),
		s.expect({ url: '/done', page: 'done', stack: ['>/done', '/done'] }),
		s.forward(),
		s.expect({ url: '/done', page: 'done', stack: ['/done', '>/done'] })
	]
});

scenario({
	id: 'W4', title: 'Finishing a wizard after a reload',
	why: 'The pages of the earlier steps haven\'t been made since the reload.',
	steps: [
		s.open('/a'), s.link('/wizard/1'), s.link('/wizard/2'),
		s.reload(),
		s.finishWizard(),
		s.expect({ url: '/done', page: 'done', stack: ['/a', '>/done'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/done'] })
	]
});

scenario({
	id: 'W5', title: 'Finishing a wizard from a step that isn\'t the last visited',
	why: 'Having gone back a step, the steps ahead are discarded too, as with any navigation.',
	steps: [
		s.open('/a'), s.link('/wizard/1'), s.link('/wizard/2'), s.link('/wizard/3'),
		s.back(),
		s.finishWizard(),
		s.expect({ url: '/done', page: 'done', stack: ['/a', '>/done'] })
	]
});

scenario({
	id: 'W6', title: 'Finishing a wizard with nothing to remove',
	why: 'It\'s an ordinary navigation.',
	steps: [
		s.open('/a'),
		s.finishWizard(),
		s.expect({ url: '/done', page: 'done', stack: ['/a', '>/done'] })
	]
});

scenario({
	id: 'W7', title: 'Finishing a wizard from a step with unsaved changes asks first',
	why: 'As any navigation. Nothing is removed if cancelled.',
	steps: [
		s.open('/a'), s.link('/wizard/1'), s.link('/dirty'),
		s.finishWizard(),
		s.expect({ url: '/dirty', page: 'dirty', dialog: 'Leave dirty?', stack: ['/a', '/wizard/1', '>/dirty'] }),
		s.answer('Stay'),
		s.expect({ url: '/dirty', page: 'dirty', dialog: null, stack: ['/a', '/wizard/1', '>/dirty'] }),
		s.finishWizard(),
		s.answer('Leave'),
		s.expect({ url: '/done', page: 'done', dialog: null, stack: ['/a', '/dirty', '>/done'] })
	]
});

scenario({
	id: 'B14', title: 'Finishing a wizard whose first step was loaded by typing its address',
	why: 'The entry to go back to was made by an earlier page load, so going back to it loads that page, which ends whatever Page Manager was doing. It carries on once that page has loaded.',
	steps: [
		s.open('/a'),
		s.typeUrl('/wizard/1'),
		s.link('/wizard/2'),
		s.finishWizard(),
		s.expect({ url: '/done', page: 'done', stack: ['/a', '>/done'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/done'] })
	]
});

scenario({
	id: 'W8', title: 'Finishing a wizard, every step of which is removed, across page loads',
	why: 'As W3 and B14 together: the first entry is replaced, after going back to it loads its page.',
	steps: [
		s.open('/wizard/1'),
		s.typeUrl('/wizard/2'),
		s.link('/wizard/3'),
		s.finishWizard(),
		s.expect({ url: '/done', page: 'done', stack: ['>/done', '/done'] })
	]
});

scenario({
	id: 'X11', title: 'Removing history across page loads',
	why: 'As B14, staying on the current page.',
	steps: [
		s.open('/a'),
		s.typeUrl('/b'),
		s.link('/c'),
		s.removeHistory('/b'),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '>/c'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/c'] })
	]
});

scenario({
	id: 'X12', title: 'Removing history never goes back past another site',
	why: 'Having visited another site, its entries are in the browser\'s history between the app\'s. Going back past them would load an earlier page of the app, which may not be able to carry on, and might leave the app on the other site. So entries before another site\'s are kept.',
	steps: [
		s.open('/a'),
		s.visitOtherSite(),
		s.typeUrl('/c'),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '>/c'] }),
		s.removeHistory('/a'),
		s.expect({ url: '/c', page: 'c', running: true, stack: ['/a', '>/c'] })
	]
});

scenario({
	id: 'X13', title: 'Finishing a wizard after visiting another site part way through',
	why: 'As X12. The steps after the other site are removed, and the first of those can only be replaced, so a copy of the result is left ahead. The step before the other site is out of reach, so is kept.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/wizard/1'),
		s.visitOtherSite(),
		s.typeUrl('/wizard/2'),
		s.link('/wizard/3'),
		s.finishWizard(),
		s.expect({ url: '/done', page: 'done', running: true, stack: ['/a', '/b', '/wizard/1', '>/done', '/done'] })
	]
});

scenario({
	id: 'X14', title: 'Finishing a wizard which started after visiting another site',
	why: 'As X13, with the whole wizard after the other site, and a page of the app before it.',
	steps: [
		s.open('/a'),
		s.visitOtherSite(),
		s.typeUrl('/b'),
		s.link('/wizard/1'), s.link('/wizard/2'),
		s.finishWizard(),
		s.expect({ url: '/done', page: 'done', running: true, stack: ['/a', '/b', '>/done'] }),
		s.back(),
		s.expect({ url: '/b', page: 'b', stack: ['/a', '>/b', '/done'] })
	]
});

scenario({
	id: 'X15', title: 'Replacing with the URL of an entry before another site',
	why: 'As X12. The previous entry is out of reach, so the two aren\'t collapsed: it\'s an ordinary replace.',
	steps: [
		s.open('/a'),
		s.visitOtherSite(),
		s.typeUrl('/b'),
		s.replace('/a'),
		s.expect({ url: '/a', page: 'a', running: true, stack: ['/a', '>/a'] })
	]
});

scenario({
	id: 'X16', title: 'Removing history twice at once',
	why: 'Each removal is done in turn, so neither is lost.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/d'),
		s.inConsole(`fixture.pageManager.removeHistory(entry => entry.data.route.path == '/b');\nfixture.pageManager.removeHistory(entry => entry.data.route.path == '/c');`,
			() => { fixture.pageManager.removeHistory(entry => entry.data.route.path == '/b'); fixture.pageManager.removeHistory(entry => entry.data.route.path == '/c'); }),
		s.pause(1500),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '>/d'] }),
		s.back(),
		s.expect({ url: '/a', page: 'a', stack: ['>/a', '/d'] })
	]
});

scenario({
	id: 'X17', title: 'Navigating while history is being removed',
	why: 'The navigation waits for the removal, rather than adding an entry part way through it.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/d'),
		s.inConsole(`fixture.pageManager.removeHistory(entry => entry.data.route.path == '/b');\nfixture.pageManager.navigate('/item/1');`,
			() => { fixture.pageManager.removeHistory(entry => entry.data.route.path == '/b'); fixture.pageManager.navigate('/item/1'); }),
		s.pause(1500),
		s.expect({ url: '/item/1', page: 'item', stack: ['/a', '/c', '/d', '>/item/1'] }),
		s.back(),
		s.expect({ url: '/d', page: 'd', stack: ['/a', '/c', '>/d', '/item/1'] })
	]
});

scenario({
	id: 'X18', title: 'Removing history straight after going back',
	why: 'The removal is relative to where you are once back.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/d'),
		s.quickly(s.back(), s.removeHistory('/b')),
		s.pause(2000),
		s.expect({ url: '/c', page: 'c', stack: ['/a', '>/c', '/d'] })
	]
});

scenario({
	id: 'X19', title: 'Removing history while asking about unsaved changes',
	why: 'The removal happens, and confirming then goes back as asked, to the entry now before the page.',
	steps: [
		s.open('/a'), s.link('/b'), s.link('/c'), s.link('/dirty'),
		s.back(),
		s.expect({ dialog: 'Leave dirty?' }),
		s.removeHistory('/b'),
		s.answer('Leave'),
		s.expect({ url: '/c', page: 'c', dialog: null, stack: ['/a', '>/c', '/dirty'] })
	]
});

scenario({
	id: 'B17', title: 'Removing history before the first page has been shown',
	why: 'An app might call \`removeHistory()\` while starting up. There\'s nothing to remove yet, so nothing should happen.',
	steps: [
		{
			manual: ['Open a **new tab** and go to `/slow-load`. While it\'s loading, before the page appears, open the developer tools and in the **Console** run:', '', '   ```js', '   fixture.pageManager.removeHistory(() => false)', '   ```'],
			run: async t => {
				await t.page.goto(t.base + '/slow-load', { waitUntil: 'commit' });
				await t.page.waitForFunction(() => window.fixture);
				let result = await t.page.evaluate(() => fixture.pageManager.removeHistory(() => false).then(() => 'done', e => e.message));
				if (result != 'done')
					t.errors.push(result);
			},
			settle: true
		},
		s.expect({ url: '/slow-load', page: 'slow-load', stack: ['>/slow-load'] })
	]
});
