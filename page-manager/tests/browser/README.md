# Browser tests

These drive Page Manager in a real browser, as its behaviour depends on real history, page loads and the back/forward
cache. There's no build step: the source is served as it is.

## Running

```
npm install
npx playwright install chromium   # once
npm run test:browser
```

| Variable | |
|---|---|
| `BROWSER` | `chromium` (default), `chrome` or `msedge` (as installed on the computer), `firefox` or `webkit` (`npx playwright install` them first) |
| `HEADED=1` | Show the browser, running one test at a time |
| `SLOWMO=500` | Slow each action down by this many milliseconds, one test at a time. Use with `HEADED` to watch |
| `ONLY=A2,A3` | Run only these tests |
| `BFCACHE=0` | Turn off the back/forward cache (Chromium browsers). Playwright usually does, but here it's on, as in real browsers |
| `NOSTORAGE=1` | Run every test without session storage. Those which check entries from before a page load fail, which is expected. The `NS` tests cover this case in a normal run |
| `CONCURRENCY=4` | Number of tests to run at once |
| `SRC=path` | Test another copy of `src` |
| `EXECUTABLE=path` | Use a particular browser executable |

For example, to watch one test: `HEADED=1 SLOWMO=700 ONLY=A2 npm run test:browser`

## By hand

`npm run test:app` serves the test app, and [MANUAL.md](MANUAL.md) has step by step instructions for every test.

MANUAL.md is generated from the tests. After changing one, run `npm run test:manual`.

## Writing tests

Tests are in `specs`, one file per area. Each is a list of steps from `steps.js`, which know both how to do themselves in a
browser and how to describe themselves to a person.

Unless told otherwise, `expect` also checks that the stack's current entry is for the URL in the address bar, and that there
are no uncaught errors. `page` checks that it's the *only* visible page.

Tests with `now` are for defects which existed when they were written, and fail until they're fixed. Remove `now` when fixing
one. Ids starting A or B match the defects in [ARCHITECTURE.md](../../ARCHITECTURE.md).

Back and forward are done by script, rather than the browser's buttons. Browsers may skip entries made without a click when
the buttons are used, which the manual instructions avoid by having you click.

This isn't `npm test`, as that's run when publishing, where there's no browser and known failures would prevent it.
