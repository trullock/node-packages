// The steps which tests are made from. Each one knows both how to do itself in a browser, and how to tell a person to do
// it by hand, so the instructions in MANUAL.md can't drift from what's tested.
//
// { manual: string | string[], run: async context => {}, settle: whether to wait for things to finish afterwards }

import assert from 'node:assert';

export const step = (manual, run, settle = true) => ({ manual, run, settle });
const clickButton = async (t, command) => t.page.click(`#panel [data-do="${command}"], #pages [data-do="${command}"]`);

const withValue = (command, label) => value => step(
	`In **Commands**, type \`${value}\` into the box and click **${label}**.`,
	async t => { await t.page.fill('#value', value); await clickButton(t, command); });

const button = (command, label) => () => step(`Click **${label}**.`, t => clickButton(t, command));

// --- things the person does with the browser itself ---

export const open = url => step(
	`Open a **new tab** (so that it has no history) and go to \`${url}\`.`,
	t => t.page.goto(t.base + url));

export const typeUrl = url => step(
	`In the same tab, type \`${url}\` after \`localhost:4571\` in the address bar and press Enter, which loads the page afresh.`,
	t => t.page.goto(t.base + url).catch(e => { if (!/interrupted|ERR_ABORTED/.test(e.message)) throw e; }));

export const visitOtherSite = () => step(
	'In the same tab, type `https://example.com` in the address bar and press Enter, to visit another site.',
	// another origin, as 127.0.0.1 is a different host to localhost
	t => t.page.goto(t.base.replace('localhost', '127.0.0.1') + '/other-site'));

export const reload = () => step('Press the browser\'s **Reload** button (F5).', t => t.page.reload());
// not page.goBack, which waits for a page load that may never come
export const back = () => step('Press the browser\'s **Back** button.', t => t.traverse(-1));
export const forward = () => step('Press the browser\'s **Forward** button.', t => t.traverse(1));

export const jump = n => step(
	`Hold down the browser's **${n < 0 ? 'Back' : 'Forward'}** button and choose the entry **${Math.abs(n)} places** ${n < 0 ? 'back' : 'forward'}.`,
	t => t.traverse(n));

export const leaveSite = () => step(
	'Click anywhere in the page (browsers only prompt after some interaction), then type `about:blank` in the address bar and press Enter. If the browser asks whether to leave, choose to **stay**.',
	async t => {
		await t.page.mouse.click(5, 5);
		await t.page.goto('about:blank', { timeout: 2000 }).catch(() => {});
	});

export const scrollTo = y => step(
	`Scroll down the page until **Scroll** in the State panel is about ${y}.`,
	t => t.page.evaluate(y => window.scroll(0, y), y));

// --- things the person does with the test app ---

export const link = url => step(`In **Links**, click \`${url}\`.`, t => t.page.click(`#links a[href="${url}"]`));
export const navigate = withValue('navigate', 'navigate(value)');
export const navigateWithData = withValue('navigateWithData', 'navigate(value, { some: \'data\' })');
export const navigateWithReserved = withValue('navigateWithReserved', 'navigate(value, { event: \'mine\' })');
export const navigateWithDate = withValue('navigateWithDate', 'navigate(value, { when: new Date() })');
export const navigateWithCycle = withValue('navigateWithCycle', 'navigate(value, data which refers to itself)');
export const navigateToItemHash = withValue('navigateToItemHash', 'navigate(getPath(\'item\', { id: 1, hash: value }))');
export const replace = withValue('replace', 'replace(value)');
export const replaceNoCheck = withValue('replaceNoCheck', 'replace(value, null, false)');
export const show = withValue('show', 'show(value)');
export const setHash = withValue('hash', 'location.hash = value');
export const removeHistory = withValue('remove', 'removeHistory(value)');
export const removeOthers = button('removeAll', 'removeHistory(all but current)');
export const finishWizard = button('finishWizard', 'navigate(\'/done\', removing /wizard/ entries)');
export const refresh = button('refresh', 'refresh()');
export const pmBack = button('back', 'back()');
export const pmBackNoCheck = button('backNoCheck', 'back(data, false)');
export const purge = button('purge', 'purgeCache()');
export const plainHashLink = button('nativeLink', 'plain #section link');
export const signIn = () => step('On the sign-in page, click **Sign in**.', t => clickButton(t, 'signIn'));
export const clearLog = button('clear', 'Clear log');
export const pollute = button('pollute', 'page adds data which refers to itself');

export const setting = (name, on) => step(
	`In **Settings**, ${on ? 'tick' : 'untick'} **${{ signedIn: 'signed in', unsaved: 'unsaved changes', noCache: 'prevent back/forward cache', noErrorPage: 'no error page', noStorage: 'no session storage', askFails: 'asking about unsaved changes fails' }[name]}**.`,
	t => t.page.setChecked(`[data-setting=${name}]`, on));

export const answer = choice => step(
	`In the red dialog, click **${choice}**.`,
	t => t.page.click(`#dialog [data-do="${choice.toLowerCase()}"]`));

// does steps in quick succession, without waiting for each to finish
export const quickly = (...steps) => step(
	['Do the following **quickly**, all within half a second, before the first has finished:', ...steps.map(s => '  - ' + s.manual)],
	async t => {
		for (let s of steps)
		{
			await s.run(t);
			await t.page.waitForTimeout(60);
		}
	});

// runs a page manager function by hand, for things the panel has no button for
export const inConsole = (code, run) => step(
	['Open the browser\'s developer tools, and in the **Console** run:', '', '   ```js', ...code.split('\n').map(l => '   ' + l), '   ```'],
	t => t.page.evaluate(run), false);

export const pause = ms => step(`Wait about ${ms / 1000} seconds.`, t => t.page.waitForTimeout(ms));

// --- checks ---

// Unless told otherwise, this also checks what should always be true: that exactly one page is visible, that the stack's
// current frame is for the URL in the address bar, and that there are no uncaught errors.
//
// url, page, title, dialog, scroll
// stack: array of urls, with the current one starting with ">"
// params: some of the visible page's params
// error: the error message shown by the error page
// refused: text in an error thrown by a page manager function the panel called
// some: the page's data.some, as passed by navigateWithData
// when: the kind of thing the page's data.when is, as passed by navigateWithDate
// calls: page methods called since the log was last cleared
// events: urls of url-changed events since the log was last cleared
// dom: number of copies of a page in the DOM, by name
// markup, classes: number of times a page's markup or class were loaded, by name
// callsAnyOrder: the same as calls, where the order isn't important
// consistent: that whichever page is visible is the one in the address bar
// notLoading, running: just that the loading page is hidden, or that the app is there
// frameUrl: the stack's current url, where it's meant to differ from the address bar, or null not to check
export function expect(expected)
{
	let lines = [];
	let say = line => lines.push('  - ' + line);

	if ('url' in expected) say(`the address bar shows \`${expected.url}\``);
	if ('page' in expected) say(`**Visible pages** is only \`${expected.page}\`, and that's the page you see`);
	if ('title' in expected) say(`the tab's title is "${expected.title}"`);
	if ('stack' in expected) say(`**Stack** is \`${expected.stack.join('  ')}\` (\`>\` marks the current entry)`);
	else if (expected.frameUrl) say(`the **Stack** entry marked \`>\` is \`${expected.frameUrl}\``);
	else if (expected.frameUrl !== null) say('the **Stack** entry marked `>` is the same as the address bar');
	if ('params' in expected) say(`**Params** includes ${Object.entries(expected.params).map(([k, v]) => `\`${k}: ${JSON.stringify(v)}\``).join(', ')}`);
	if ('some' in expected) say(expected.some === null ? '**Data (some)** is `null`' : `**Data (some)** is \`${expected.some}\``);
	if ('when' in expected) say(`**Data (when)** is \`${expected.when}\``);
	if ('refused' in expected) say(`**Refused** says \`${expected.refused}\``);
	if ('error' in expected) say(`**Error** is \`${expected.error}\``);
	if ('boot' in expected) say(`**Booted** says \`booted for ${expected.boot}\``);
	if ('calls' in expected) say(`**Log** is ${expected.calls.length ? expected.calls.map(c => `\`${c}\``).join(', ') : 'empty'}`);
	if ('callsAnyOrder' in expected) say(`**Log** is, in any order, ${expected.callsAnyOrder.map(c => `\`${c}\``).join(', ')}`);
	if (expected.notLoading) say('the `loading` page isn\'t one of the **Visible pages**');
	if (expected.consistent) say('there\'s exactly one page in **Visible pages**, and it\'s the one named in the address bar');
	if (expected.running) say('the test app is still there (you haven\'t left it)');
	if ('events' in expected) say(`**url-changed events** are ${expected.events.length ? expected.events.map(c => `\`${c}\``).join(', ') : 'empty'}`);
	if ('dialog' in expected) say(expected.dialog ? `a red dialog asks "${expected.dialog}"` : 'there is no red dialog');
	if ('prompts' in expected) say(`the browser showed its own "Leave site?" prompt ${expected.prompts ? 'once' : 'zero times'}`);
	if ('scroll' in expected) say(`**Scroll** is about ${expected.scroll}`);
	for (let [label, key] of [['Pages in DOM', 'dom'], ['Markup loads', 'markup'], ['Class loads', 'classes']])
		for (let [name, count] of Object.entries(expected[key] || {}))
			say(`**${label}** has \`"${name}": ${count}\`${count ? '' : ' (or doesn\'t mention it)'}`);
	if (!expected.allowErrors) say('**Errors** is empty');

	return {
		...step(['**Check that:**', ...lines], async t => {
			let s = await t.state();
			let problems = [];
			let check = (label, actual, wanted) => {
				try { assert.deepStrictEqual(actual, wanted); }
				catch { problems.push(`${label} should be ${JSON.stringify(wanted)}, but is ${JSON.stringify(actual)}`); }
			};

			if ('prompts' in expected) check('"Leave site?" prompts', t.prompts, expected.prompts);
			if (!s)
			{
				if (!expected.prompts)
					problems.push(`the app isn't running, the browser is at ${t.page.url()}`);
			}
			else
			{
				if ('url' in expected) check('URL', s.url, expected.url);
				if ('page' in expected) check('Visible pages', s.visible, [expected.page]);
				if ('title' in expected) check('Title', s.title, expected.title);
				if (s.stackError && expected.frameUrl !== null) problems.push(`Stack is broken: ${s.stackError}`);
				if ('stack' in expected) check('Stack', s.stack, expected.stack);
				else if (expected.frameUrl !== null)
					check('Current stack entry', s.stack.find(f => f.startsWith('>'))?.slice(1), expected.frameUrl ?? s.url);
				for (let [key, value] of Object.entries(expected.params || {})) check(`Param ${key}`, s.params?.[key], value);
				if ('some' in expected) check('Data (some)', s.some, expected.some);
				if ('when' in expected) check('Data (when)', s.when, expected.when);
				if ('refused' in expected) check('Refused', s.refused.some(r => r.includes(expected.refused)) ? expected.refused : s.refused.join(' | '), expected.refused);
				if ('error' in expected) check('Error', s.error, expected.error);
				if ('boot' in expected) check('Booted', s.boot, 'booted for ' + expected.boot);
				if ('calls' in expected) check('Log', s.log, expected.calls);
				if ('callsAnyOrder' in expected) check('Log (sorted)', [...s.log].sort(), [...expected.callsAnyOrder].sort());
				if (expected.notLoading) check('Loading page visible', s.visible.includes('loading'), false);
				if (expected.consistent) check('Visible pages', s.visible, [s.url.split(/[/?#]/)[1] || 'root']);
				if ('events' in expected) check('url-changed events', s.events, expected.events);
				if ('dialog' in expected) check('Dialog', s.dialog, expected.dialog);
				if ('scroll' in expected && Math.abs(s.scroll - expected.scroll) > 20) check('Scroll', s.scroll, expected.scroll);
				for (let [name, count] of Object.entries(expected.dom || {})) check(`Pages in DOM for ${name}`, s.domCounts[name] || 0, count);
				for (let [name, count] of Object.entries(expected.markup || {})) check(`Markup loads for ${name}`, s.counts.loadMarkup[name] || 0, count);
				for (let [name, count] of Object.entries(expected.classes || {})) check(`Class loads for ${name}`, s.counts.loadPageClass[name] || 0, count);
			}

			if (!expected.allowErrors && t.errors.length)
				problems.push(`there are uncaught errors: ${t.errors.join('; ')}`);

			assert.ok(!problems.length, '\n  ' + problems.join('\n  '));
		}, false),
		check: true
	};
}
