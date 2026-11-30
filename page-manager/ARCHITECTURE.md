# Page Manager: internals

How `src/index.js` works, what it must keep true, how it is used in practice, and the defects
suspected so far. For the public API see [readme.md](readme.md).

Written from reading the code and two real consuming apps, then driving it in headless Chromium with
`@trullock/router` 2.0.0. Each defect below says whether it was reproduced. Functions are named rather than
line-numbered so that references survive edits.

## Core model

The browser won't let us enumerate or edit its session history, so we keep a shadow copy:

| State | Meaning |
|---|---|
| `stack` | Frames `{ uid, data, page, index }`, one per browser history entry we know about. `index` is the entry's position in the browser's whole history, including other sites' entries |
| `stackPointer` | Index of the current frame; `-1` before the first load |
| `pageCache` | Booted page instances with their DOM, keyed by path (default) or route pattern |
| `pageTemplateCache` | Markup templates, keyed by route pattern |
| `goal` | `{ url, data }` of the last interrupted navigation |
| `backData` | Data passed to `back()`, merged into the target frame's data on the next back |
| `manuallyAdjustingHistory` | `false`, or a callback which takes the popstate of a `traverse()` while rewriting history |
| `leaving` | While asking whether to leave on Back or Forward: `{ phase, message, direction, distance }`, with `phase` `'undoing'`, `'asking'` or `'redoing'` |
| `skipBeforeHide` | Set by `back(data, false)`, and after a confirmed redo, so that the next popstate doesn't ask |
| `visible` | `{ page, path, frame }` of the page actually showing, or `null` part way through a navigation. `path` is `null` for an error page, so going to the same url again tries again |
| `transition` | The current navigation: `{ event, takeovers, recorded, done, superseded, showing }` |
| `hiding` | Pages part way through hiding, so that showing one again waits for it |
| `loadingPages` | Promises of pages part way through loading, by cache key, so that two navigations make one page |

`uid` links a frame to its browser entry through `history.state.uid`, and `history.state.index` holds its `index`. Entries made
by `pushState` get them then. An entry made by a page load starts with **null** state, and is given its frame's by
`completeLoad` (`tagEntry`, a `replaceState`). So the only entries with null state are new ones the browser has just made
itself, such as by changing the hash, and entries from before an upgrade to this version. Uids come from `getNewUid`, which is
based on the time, so they're unique in the tab even if the stack is lost.

If the stack is lost, such as without session storage, a `popstate` can be for an entry the stack doesn't have.
`addUnknownEntry` places a frame for it by the index in its state, with only its url as data, and it's shown like any other.

### Invariants

1. `stack[stackPointer]` describes the browser's current entry, from the moment the browser moves. (Interrupts and `show()`
   deliberately let the displayed page differ from the address bar.)
2. `visible.page` is the page showing, and the one the next navigation hides or updates. `stack[stackPointer].page` is the
   page last shown for the entry.
3. Stack order matches browser order. **Uids are identities, not positions**: `replace` allocates a new
   maximum uid wherever the frame is. So direction is worked out from positions.
4. Only the current `transition` changes anything. One taken over from stops at its next `check(navigation)`.

## Startup

1. `init(opts)`: merge options, `loadStack(false)`, load and show the loading page.
2. `ready()`: attach the `popstate` and `beforeunload` listeners, then `resumeRewrite()` or `go(<current url>,
   restoreData(url), load)`, and resolve once the first page is showing (`firstPageShown`, which follows takeovers by each
   navigation's `shown` promise).

They are separate so that an app can show the loader while, for example, auth initialises.

For the load, `restoreData` gives `showPage` the stored data of the frame whose uid is in `history.state`, if its url is the
current one, without its stale `scrollY`. So data passed with a navigation survives reloads and returning across page loads.

`completeLoad` reconciles the restored stack with the loaded entry:

| Condition | Result |
|---|---|
| No stack | Push frame, uid 0 |
| `history.state.uid` is the current frame's | A reload, or returning across a page load: update that frame |
| Otherwise | A new entry, such as a typed address: drop the future and push a frame |

## Navigations

Every navigation starts with `go(url, data, event)`, which calls `beginTransition` then `showPage`. Nested calls for the
same navigation, such as for an interrupt, call `showPage` with the same transition.

`beginTransition` makes the navigation the current one. If the previous one hasn't finished (`done`), it's marked
`superseded`, and this one **takes over**, doing to history what the unfinished one would have:

| Unfinished | A `push` or `replace` taking over becomes |
|---|---|
| `load` | `load`, after `replaceState` to the new url, so the browser's entry for the load is reused |
| `push`, not yet `recorded` | `push` |
| `push`, `recorded` | `replace`, of the entry the push added |
| `replace` | `replace` |
| `load`, taken over by `show` | `show`, with `overLoad`: the unfinished load's data, which `handleHistoryAction` records with `completeLoad`, as the page load's entry has no frame yet |
| `back`, `fwd`, `show` | Unchanged |

This is how pages redirect, by calling `replace()` or `navigate()` from `boot()` or `show()`, and how quick clicks work.
`takeovers` counts consecutive takeovers; beyond 10, `showRoute` throws "Too many redirects", which shows the error page.

`check(navigation)` after each `await` throws `Superseded` in a navigation taken over from. `abandon` then hides any page it had
started showing, unless the new navigation is showing it.

### `showPage(url, data, event, t)`

1. Parse the route. With none, it's a `PageNotFoundError` (`showFailure`). `data.route.url` stays as requested.
2. Copy route/query params onto `data`, except those named in `RESERVED_DATA`, which are Page Manager's own and only in
   `data.route.params`. Set `data.route` and `data.event`. `data.originalEvent` is set only if it isn't already, so it records
   how a frame was first created. `checkData` refuses passed data with reserved names.
3. Await `pageInterrupt(routeResult)`. If it redirects, store `goal` and restart with the new URL and the
   **same event** and transition.
4. `showRoute`. `getPage` gives the cached page, the promise of one already loading, or starts `loadPage` (template, clone,
   attach, construct, `boot`).
5. `load` event: show, `completeLoad`, done.
6. Same path as `visible`: `handleHistoryAction`, then `page.update(data)`. No show/hide or loader.
   This covers refresh, hash changes and query changes. The path must be identical, including its case and any
   trailing slash.
7. Otherwise: save `scrollY` on the visible page's frame, show loader, hide the visible page while awaiting the new one,
   `handleHistoryAction`, scroll to top, `page.show(data)` (after any hide of it in progress), set title, hide loader.

Every path ends with `setVisible`, which marks the transition `done`, and fires `page-manager.url-changed` for any url change
the navigation made (`emitUrlChanged` only records it). So redirecting pages and navigations taken over from don't fire it.
`rewriteHistory` doesn't either, as you stay where you are.

### Actions

| Action | Source | Effect in `handleHistoryAction` |
|---|---|---|
| `load` | `ready()` | None; handled in `showPage` |
| `push` | `navigate()` | `pushState`, truncate future, append frame |
| `replace` | `replace()`, and `refresh()` with `refresh: true` | `replaceState` and new frame; or collapse, below. Nothing for a refresh |
| `back` / `fwd` | `popstate` | None: the pointer moved when the browser did. Records the frame's page |
| `show` | `show()` | Records the shown page as the frame's `page`, keeping the frame's url and data |

**Collapse:** replacing with the *previous* frame's URL would leave duplicate neighbours, so it instead
rewrites history without the current frame.

History changes **before** `show()` runs, so a page which redirects from `show()` already has an entry, which the
takeover reuses. One which redirects from `boot()` doesn't yet.

### Failures

`showPage` catches anything thrown while showing (`showRoute`). In a superseded navigation it's ignored. Otherwise
`showFailure` shows, in the failing page's place:

| Thrown | Page |
|---|---|
| `PageNotFoundError`, including for an unknown url | `error404PageName` |
| `PageForbiddenError` | `error403PageName` |
| Anything else, also logged | `errorPageName` |

A missing 404 or 403 page falls back to the error page. The page is given `data.error`. `showFailure` hides the visible page,
makes the history change if that hadn't happened yet (`navigation.recorded`), and records the page shown as the frame's page, keeping
the failing url and data, so that returning to the frame tries again. Without a page to show, or if it fails, the loading page
is hidden and the original error thrown.

## Back and forward

`popstate` while rewriting history goes straight to `manuallyAdjustingHistory`. One with null state is a new entry the browser
made, such as by setting `location.hash`, and is shown as a `push` with `browser: true`, which tags the entry rather than pushing
another. Otherwise `popstate` finds the frame by `e.state.uid`, and derives direction and distance from positions.

**Asking whether to leave.** `leavingMessage(path)` gives the visible page's `beforeHide()` message if the target path differs
from `visible.path`, so going to the same page, which is updated rather than hidden, never asks. The API functions ask before
starting (`confirmLeaving`, `goIfConfirmed`). For `popstate` the browser has already moved, so with a message:

1. `leaving` is set to `'undoing'`, and `history.go()` moves back by the whole distance.
2. That popstate sets `'asking'` and calls `options.beforeHide(message)`. Popstates while asking, such as Back pressed again, are
   moved back again, without asking.
3. If confirmed, `'redoing'` and `history.go()` moves on by the whole distance, and that popstate carries on as normal, skipping
   the check. If not, `leaving` is cleared.

## Rewriting history

`rewriteHistory(target, pointer)` makes history `target`, a list of frames mostly from the stack, ending at `pointer`. Browsers
can only add an entry after the current one, which discards the entries after it, so it:

Moving between frames uses their `index`es (`distanceBetween`), not their positions in the stack, so that other sites' entries
between the app's are allowed for. A new entry's index is `history.length - 1`, as adding an entry discards those after it
(`newEntryIndex`), which also notices when the browser has dropped its oldest entries, and moves every index back.

It never goes back past another site's entries, to before `firstReachable()`: the first frame reachable from the current one
through consecutive indexes. Going back past another site loads an earlier page of the app, and Chrome then gives that page,
if restored by bfcache, the session storage it had before the other site was visited, so the pending rewrite can't be seen.
Callers keep the frames before it, and the first reachable frame is treated as the first entry.

1. finds how many frames `target` shares with the stack from the start,
2. goes back to the last of those with `traverse()`, a `history.go()` whose popstate `manuallyAdjustingHistory` takes,
3. pushes the rest of `target`,
4. and goes to `pointer`.

The first reachable entry can only be replaced (`replaceState`). If nothing is pushed after it, the entries after it can't be discarded,
so a copy of the last entry is pushed. With `thenPush`, the caller pushes an entry straight afterwards, which discards them.

Used by:

- `navigate(url, data, { removeHistory })` (`navigateRemovingHistory`): keeps the frames up to the current one which the
  predicate doesn't match, then navigates as normal, which pushes. If none are kept, it goes back to the first entry and
  navigates with `replace`, then adds a copy ahead (`addCopyAhead`).
- `removeHistory(predicate)`: keeps the current frame and those the predicate doesn't match, ending at the current one.
- Collapse: `replace` to the previous frame's url replaces both with one frame, keeping those ahead.

Going back to an entry made by an earlier page load loads that page. So before going back, what's left to do is saved in
`sessionStorage` (`PENDING_REWRITE`), and `resumeRewrite` carries on from `ready()`, or `pageshow` for a page restored by
bfcache, if the browser is at the entry it went back to. A page load then hides any page a bfcache-restored page still shows.

## Hard loads and bfcache

Session storage is reached through `tabStorage()`, as some browsers throw on just reading `window.sessionStorage` when it's
blocked. Without it, each entry's own `history.state` still holds its frame's uid, index and data (`historyState`), so
`restoreData` and `addUnknownEntry` recover a page's data from there. The stack then only holds entries visited since the page
load, so rewriting history can't reach further back.

`beforeunload` stores the stack in `sessionStorage` **without page instances** (`storeStack`). Session storage is needed, as
history entries can only be read one at a time, as they're visited, but Back and Forward, collapsing and `removeHistory` need
them all. Data passed with navigations is checked to be JSON when it's passed (`checkData`), and anything a page adds to its
data which can't be stored is left out (`storable`), so storing can't fail and lose the stack. `loadStack` restores it and
aligns the pointer with `history.state.uid`. With null state, which since entries are tagged only happens for entries from
before an upgrade, it guesses pointer + 1 after bfcache.
A restored frame has no `page` until it is next shown, except when bfcache kept the old instances.

## Use in practice

Two apps were examined: **A** on 1.4.0 and **B** on 0.14.1. B uses the pre-1.0 API
(`registerPage(name, route, class)`, `fetchPageTemplate`, class statics), so B's behaviour is not direct
evidence about the current code.

A's installed 1.4.0 **differs from this repository's source, also labelled 1.4.0**: the repo shows the
loader later, not on same-path updates, and guards a missing frame in `beforeunload`. Establish which copy
a bug was seen in.

| Feature | Usage |
|---|---|
| `navigate` | Both; a delegated link-click handler and after form saves |
| `replace` | Both, sparingly; A keeps list filters in the query string with it |
| `navigate('goal')` | Both; after sign-in, sign-up and similar |
| `pageInterrupt` | Both; authentication and authorisation. Async in A |
| `beforeHide` | Both, heavily; unsaved form changes, through an async modal |
| `PageShowError` | Both, heavily; not found, forbidden, already signed in, locked. Removed: see the readme's changelog for the replacements |
| `page-manager.url-changed` | A; analytics |
| `show`, `back`, `refresh`, `removeHistory`, `purgeCache` | No app use found in either |

Both wrap each page in a Vue app: `boot` mounts it and later calls forward to component hooks. `update`
falls back to the component's `show` (A) or always calls it (B), so `show` hooks must be repeatable. A's
filtered pages skip `show` when `event.action == 'replace'` to avoid looping.

Both use the base page to restore `opts.scrollY` or scroll to `opts.route.params.hash`. Both throw `PageShowError` to
redirect, as calling `navigate()` inside `show()` used to get stuck. Upgrading means converting those to `replace()`,
`PageNotFoundError` or `PageForbiddenError`: 34 uses between them, mostly redirects to `/` or `/admin`.

## Router 2 and its effects

- Unknown URLs are commoner, as `/a/` no longer matches `/a`. Fix defect A1 before releasing.
- Path params arrive decoded, so apps must not decode them again.
- `path` keeps its case, so ids differing only by case have their own cached pages.
- `getPath` takes query values as `{ query: { ... } }`, and throws for values it can't represent. It appends
  `values.hash` encoded (`encodeHash`), and `showPage` decodes the router's raw hash for pages (`decodeHash`).
- `hash`, `query` and `__proto__` can't be route params. Page Manager's own names (`RESERVED_DATA`) aren't copied from params onto `data`.
- Routes are matched first-registered-first among equal priorities, and duplicate names throw.

## Work to do

### Defects

None outstanding.

The last rescan (2026-11-29) probed the takeover of navigations, history rewriting, errors in apps' own code (`hide`,
`beforeHide`, the `beforeHide` and `pageInterrupt` options), interrupts which loop, more history than the browser keeps, and
running without session storage. What it found is fixed, and has tests, the last being B16 and B17 (2026-11-30).

### Limitations to decide on

Behaviour which is as intended at present, or forced by browsers, but might be improved.

| # | Limitation | Why | Possible improvement |
|---|---|---|---|
| L1 | Without session storage, after a page load, entries from before it aren't known, so `removeHistory()` can't remove them, and `replace()` can't collapse into one (tests NS7–NS9) | Browsers only expose `history.state` for the entry they're on | None found: copying the whole stack into each entry's state goes out of date when returning to an older entry across a page load |
| L2 | Entries before another site's can't be removed (tests X12–X14) | Going back past another site loads an earlier page of the app, and Chrome gives it, if restored by bfcache, session storage as it was before the other site was visited, so the rest of the rewrite can't be found | Pass the pending rewrite another way, such as `localStorage` keyed by a tab id. Duplicated tabs would share the id, so would need telling apart |
| L3 | The first entry can only be replaced, so removing it leaves a copy of the page ended on after it (tests B5, W3, X6) | Browsers can't remove entries, and can only discard those after the current one by adding one | None: a browser limitation |
| L4 | Data passed with a navigation must be JSON (tests D11–D13) | It's kept across page loads in session storage, and in each entry's state | Keep it in each entry's state only, by structured clone, which also keeps dates, maps and so on. Session storage would still need JSON for the stack |
| L5 | A navigation started after the last has finished, even to the same URL, adds an entry, so a button activated twice in a row adds two (test S18) | Two navigations are two entries, as in any website | Apps disable buttons once used. Page Manager could ignore a navigation to the URL already showing, but that's sometimes wanted |
| L6 | If the browser doesn't move during a history rewrite, Page Manager carries on after 3 seconds (`traverse`) | So that it can't hang forever | The stack may then be out of step with the browser. Not seen in testing |
| L7 | The limits of 10 redirects and 10 interrupts aren't configurable | | An option, if an app needs more |
| L8 | The router gives the hash undecoded, so Page Manager decodes it (`decodeHash`) | The router's choice, in its 2.0 | Decode it in the router, in a later major version |

### Tidying

- The `TODO: 404 and error too?` in `initLoading`: loading the error pages at startup would let them be shown if the network
  fails later.
- `loadStack`'s guess that a page restored with no `history.state` is one entry on (`stackPointer++`) only applies to entries
  from before the upgrade which tags every entry, so can go after a while.
- `printStack()` is the only view of the stack, which the test app parses from the console. A function returning the stack
  would be simpler.
- `init()` or `ready()` called twice would add their listeners twice. Not tested.
- The old manual test app (`tests/*.htm`, `tests/page-*.js`, `npm run build`, `npm run tests`) and its webpack and Babel
  dependencies are superseded by `tests/browser`, so could go. It's been updated for 2.0.0, so works until then.

### Upgrading the apps

Both apps need changes to upgrade to 2.0.0. They're listed in each: governor-rub's `docs/page-manager-2-upgrade.md`, and
ukra-membership's `claude-todo.md`.

## Robustness

- **Apps' code failing.** A page's `hide()` failing is logged and the navigation carries on (`hidePage`). Its `beforeHide()`
  failing is logged and taken as nothing to ask about (`pageBeforeHide`). The `beforeHide` option failing is logged and taken
  as an answer to stay (`ask`). `pageInterrupt` failing is an error like any other, so shows the error page.
- **Loops.** Over 10 interrupts in one navigation (`navigation.interrupts`), or 10 redirects in a row (`navigation.takeovers`), show the error
  page. A takeover only counts as a redirect when the navigation taken over is running its page's code (`navigation.inPageCode`, set by
  `inPageCode` around `boot()`, `show()` and `update()`), and the new one wasn't started by a person (`startedByPerson`). That's
  told by `window.event` being a trusted event, which it is in the app's click handler, or by it being Back, Forward, the
  address bar, or an answer to the unsaved-changes dialog (`answeredByPerson`). Page code runs synchronously within the click
  handler until it first awaits, so a navigation started while it's running (`inPageCodeNow`) is always the page's.
- **Rewrites one at a time.** History rewrites are queued (`exclusively`, `rewriteQueue`), and a navigation which starts while
  one is pending waits for it (`go`). With none pending it starts straight away, which redirects rely on.

## Testing

[tests/browser](tests/browser/README.md) has tests which run in a real browser, with instructions for doing each by hand.
`npm run build` and `npm run tests` serve an older manual app, updated for 2.0.0, at <http://localhost:3000>: `build` bundles it
with webpack and watches for changes, and `tests` serves it. It shows a redirect (`/page4`), not found (`/page/C`,
`/dont-exist`), the error page (`/show-fail`) and removing history (page 3's button).
