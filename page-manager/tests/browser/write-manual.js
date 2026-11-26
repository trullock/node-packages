// Writes MANUAL.md from the tests
import fs from 'node:fs';
import { areas } from './specs/index.js';

const out = [];
const put = (...lines) => out.push(...lines);
const anchor = s => s.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-');

put('# Manual test instructions', '',
	'Generated from the tests by `npm run test:manual`, so don\'t edit it. Each test can be followed by hand to verify what the automated version does.', '',
	'## Before you start', '',
	'1. In `page-manager`, run `npm install`, then `npm run test:app`. It serves the test app at <http://localhost:4571>.',
	'2. Use an ordinary browser window, with developer tools closed, or at least with "Disable cache" off.',
	'3. Where a test says to go to a path such as `/a`, it means `http://localhost:4571/a`.', '',
	'The left of the app is the pages themselves. The panel on the right has:', '',
	'- **Links**, which call `navigate()`, as a real app\'s links would',
	'- **Commands**, which call page manager directly. Some use the value in the box',
	'- **Settings**, which last until the tab is closed',
	'- **State**, which updates continuously. In **Stack**, `>` marks the entry page manager thinks it\'s on',
	'- **Log**, of the page methods called (`boot`, `show`, `update`, `hide`, `destroy`), with the action in brackets. The loading page isn\'t included',
	'- **url-changed events** and **Errors**', '',
	'Rules which apply throughout:', '',
	'- **Start each test in a new tab**, and don\'t duplicate an existing one, which would copy its history and settings.',
	'- **Let each step finish** before the next, unless it says *quickly*: wait for the loading spinner page to go and the State panel to stop changing. The `slow` pages take 0.8 seconds to hide, to make this easier.',
	'- **Every check counts.** A test fails if any of them isn\'t so.',
	'- **Click links rather than typing addresses**, unless told to. Browsers may skip entries made without a click when you press Back.', '',
	'Tests marked **known to fail** are for defects which existed when they were written. They describe what *should* happen, and then what happened instead.', '',
	'## Contents', '');

for (let area of areas)
	put(`- [${area.name}](#${anchor(area.name)}) (${area.scenarios.length}${(n => n ? `, ${n} known to fail` : '')(area.scenarios.filter(s => s.now).length)})`);

for (let area of areas)
{
	put('', `## ${area.name}`, '', area.description);
	for (let s of area.scenarios)
	{
		put('', `### ${s.id}: ${s.title}`, '');
		if (s.now)
			put('**Known to fail.**', '');
		put(s.why, '');
		s.steps.forEach((step, i) => {
			let [first, ...rest] = [].concat(step.manual);
			put(`${i + 1}. ${first}`, ...rest.map(line => ' ' + line));
		});
		if (s.now)
			put('', `**What happened instead:** ${s.now}`);
	}
}

fs.writeFileSync(new URL('MANUAL.md', import.meta.url), out.join('\n') + '\n');
console.log(`Wrote ${areas.flatMap(a => a.scenarios).length} tests`);
