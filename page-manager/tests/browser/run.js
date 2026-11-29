// Runs every test in a real browser. See README.md for the options.
import { describe, test, before, after } from 'node:test';
import * as playwright from 'playwright';
import { startServer } from './server.js';
import { areas } from './specs/index.js';

const browserName = process.env.BROWSER || 'chromium';
const headed = !!process.env.HEADED;
const slowMo = Number(process.env.SLOWMO || 0);
const bfcache = process.env.BFCACHE !== '0';
const noStorage = !!process.env.NOSTORAGE;
const only = process.env.ONLY?.split(',');
const concurrency = headed || slowMo ? 1 : Number(process.env.CONCURRENCY || 4);

const channels = { chrome: 'chrome', msedge: 'msedge', chromium: 'chromium' };
const engine = playwright[browserName in channels ? 'chromium' : browserName];
if (!engine)
	throw new Error(`BROWSER should be chromium, chrome, msedge, firefox or webkit, not ${browserName}`);

let browser, server, base;

before(async () => {
	server = await startServer(Number(process.env.PORT || 0));
	base = `http://localhost:${server.address().port}`;
	browser = await engine.launch({
		headless: !headed,
		slowMo,
		// "chromium" is the full browser, rather than a cut down headless one which has no back/forward cache
		channel: process.env.EXECUTABLE ? undefined : channels[browserName],
		executablePath: process.env.EXECUTABLE,
		// playwright turns this off, but real browsers have it on
		ignoreDefaultArgs: bfcache && browserName in channels ? ['--disable-back-forward-cache'] : []
	});
});

after(async () => {
	await browser?.close();
	server?.closeAllConnections();
	server?.close();
});

class Context
{
	errors = [];
	prompts = 0;

	constructor(page) {
		this.page = page;
		this.base = base;
		page.on('pageerror', e => this.errors.push(e.message));
		page.on('dialog', dialog => {
			if (dialog.type() == 'beforeunload')
				this.prompts++;
			// stay, if leaving
			dialog.dismiss().catch(() => {});
		});
	}

	// null if the app isn't running, e.g. having left it
	async state() {
		try { return await this.page.evaluate(() => window.fixture?.getState() ?? null); }
		// navigating at the time
		catch { return null; }
	}

	async traverse(n) {
		await this.page.evaluate(n => { setTimeout(() => history.go(n)); }, n).catch(() => {});
	}

	// waits until nothing has changed for a while, and nothing is loading
	async settle() {
		let start = Date.now(), last = null, since = Date.now();
		while (Date.now() - start < 4000)
		{
			await this.page.waitForTimeout(60);
			let s = await this.state();
			let now = JSON.stringify(s) + this.page.url();
			if (now !== last)
			{
				last = now;
				since = Date.now();
			}
			// a page which never finishes loading is caught by the 4 seconds
			let busy = s && (s.visible.includes('loading') || !s.visible.length);
			if (!busy && Date.now() - since > 400)
				return;
		}
	}
}

for (let area of areas)
{
	let scenarios = area.scenarios.filter(s => !only || only.includes(s.id));
	if (!scenarios.length)
		continue;

	describe(area.name, { concurrency }, () => {
		for (let { id, title, steps } of scenarios)
		{
			test(`[${id}] ${title}`, { timeout: 120000 }, async () => {
				// a context is like a new private window, so nothing is shared between tests
				let context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
				// as the test app's "no session storage" setting, from the start
				if (noStorage)
					await context.addInitScript(() => localStorage.setItem('fixture.noStorage', 'yes'));
				try
				{
					let page = await context.newPage();
					page.setDefaultTimeout(5000);
					let t = new Context(page);

					for (let [i, step] of steps.entries())
					{
						try
						{
							await step.run(t);
							if (step.settle)
								await t.settle();
						}
						catch (e)
						{
							let s = await t.state();
							e.message = `At step ${i + 1} of ${steps.length} (see ${id} in MANUAL.md): ${e.message}\n  State: ${JSON.stringify(s && { url: s.url, visible: s.visible, stack: s.stack, pointer: s.pointer, log: s.log })}\n  Errors: ${JSON.stringify(t.errors)}`;
							throw e;
						}
					}
				}
				finally
				{
					await context.close();
				}
			});
		}
	});
}
