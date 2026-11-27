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
| `stack` | Frames `{ uid, data, page }`, one per browser history entry we know about |
| `stackPointer` | Index of the current frame; `-1` before the first load |
| `pageCache` | Booted page instances with their DOM, keyed by path (default) or route pattern |
| `pageTemplateCache` | Markup templates, keyed by route pattern |
| `goal` | `{ url, data }` of the last interrupted navigation |
| `backData` | Data passed to `back()`, merged into the target frame's data on the next back |
| `manuallyAdjustingHistory` | `false`, or a callback which consumes popstates during a history rewrite |
| `handlingBeforeHide` | `false`, `'ignore'`, `'step1'` or `'step2'` |
| `visible` | `{ page, path, frame }` of the page actually showing, or `null` part way through a navigation. `path` is `null` for an error page, so going to the same url again tries again |
| `transition` | The current navigation: `{ event, takeovers, recorded, done, superseded, showing }` |
| `hiding` | Pages part way through hiding, so that showing one again waits for it |
| `loadingPages` | Promises of pages part way through loading, by cache key, so that two navigations make one page |

`uid` links a frame to its browser entry through `history.state.uid`. Entries made by `pushState` get one then. An entry
made by a page load starts with **null** state, and is given its frame's uid by `completeLoad` (`tagEntry`, a
`replaceState`). So the only entries with null state are new ones the browser has just made itself, such as by changing the
hash, and entries from before an upgrade to this version.

### Invariants

1. `stack[stackPointer]` describes the browser's current entry, from the moment the browser moves. (Interrupts and `show()`
   deliberately let the displayed page differ from the address bar.)
2. `visible.page` is the page showing, and the one the next navigation hides or updates. `stack[stackPointer].page` is the
   page last shown for the entry.
3. Stack order matches browser order. **Uids are identities, not positions**: `replace` allocates a new
   maximum uid wherever the frame is. So direction is worked out from positions.
4. Only the current `transition` changes anything. One taken over from stops at its next `check(t)`.

## Startup

1. `init(opts)`: merge options, `loadStack(false)`, load and show the loading page.
2. `ready()`: start `go(<current url>, restoreData(url), load)` (not awaited) and attach `popstate` and
   `beforeunload` listeners.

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
| `back`, `fwd`, `show` | Unchanged |

This is how pages redirect, by calling `replace()` or `navigate()` from `boot()` or `show()`, and how quick clicks work.
`takeovers` counts consecutive takeovers; beyond 10, `showRoute` throws "Too many redirects", which shows the error page.

`check(t)` after each `await` throws `Superseded` in a navigation taken over from. `abandon` then hides any page it had
started showing, unless the new navigation is showing it.

### `showPage(url, data, event, t)`

1. Parse the route. With none, it's a `PageNotFoundError` (`showFailure`). `data.route.url` stays as requested.
2. Copy route/query params onto `data`; set `data.route` and `data.event`. `data.originalEvent` is set only
   if `data` has no event yet, so it records how a frame was first created.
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

Every path ends with `setVisible`, which marks the transition `done`.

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
makes the history change if that hadn't happened yet (`t.recorded`), and records the page shown as the frame's page, keeping
the failing url and data, so that returning to the frame tries again. Without a page to show, or if it fails, the loading page
is hidden and the original error thrown.

## Back and forward

`popstate` with null state, other than while rewriting history, is a new entry the browser made, such as by setting
`location.hash`. It's shown as a `push` with `browser: true`, which tags the entry rather than pushing another. Otherwise
`popstate` finds the frame by `e.state.uid`, derives direction and distance, then offers the event to:

1. `handleBeforeHidePart2`: we just undid a navigation; ask the user, then redo it if confirmed.
2. `handleBeforeHidePart1`: the page objects; undo the browser's move so the URL stays correct meanwhile.
3. `handlePopstate`: an active history rewrite, or else it sets `stackPointer` straight away, then `go`.

A confirmed back therefore produces three popstates: original, undo, redo.

## Rewriting history

`modifyHistory(statesToKeep)` (used by `removeHistory` and collapse) walks back one entry per popstate to
the first, then uses `replaceState`/`pushState` to rebuild.

Entry 1 cannot be removed: truncation needs a push, and pushing from entry 0 creates entry 1. When only
one frame survives, the leftover entry becomes a default-page frame ahead of the pointer.

## Hard loads and bfcache

`beforeunload` stores the stack in `sessionStorage` **without page instances**. `loadStack` restores it and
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
  `values.hash` unencoded.
- `hash`, `query` and `__proto__` can't be route params. Page Manager's own names aren't protected (A8).
- Routes are matched first-registered-first among equal priorities, and duplicate names throw.

## Defects

**Yes** means reproduced in Chromium. **Read** means found by reading only. Each has tests with ids starting with its own in
[tests/browser](tests/browser/README.md), except B6, B9 (see A13) and B11 (see U13, a documented limitation).

### A: likely in normal use

| # | Defect | Trigger and result | Reproduced |
|---|---|---|---|
| A1 | ~~The 404 branch in `showPage` throws: an inner `let url` shadows the parameter~~ **Fixed**: an unknown url is a `PageNotFoundError`, shown by `showFailure` | Any unknown URL: navigating did nothing, a hard load stayed on the loading page | Yes |
| A2 | ~~Null-state lookup matches the current frame once it has been refreshed~~ **Fixed** by tagging loaded entries (see A11) | `/a`, `/b`, refresh, Back: URL `/a`, page `/b` | Yes |
| A3 | ~~`popstate` infers direction from uids~~ **Fixed**: it compares positions in the stack | `/a`, `/b`, `/c`, Back, `replace('/b?f=1')`, Forward: showed `/c`, with the pointer at `/a`. With `beforeHide`, the page didn't follow the URL and wasn't asked | Yes |
| A4 | ~~Transitions overlap, and the pointer moves after async work~~ **Fixed**: a navigation takes over from an unfinished one (`beginTransition`), the pointer moves when the browser does, pages loading are shared (`loadingPages`) and showing waits for hiding (`hiding`) | Two quick Backs: pointer -1, two pages visible. Two quick navigates: two pages visible. The same new link twice: two frames and two instances | Yes |
| A5 | ~~History rewrite reads `page.title` from frames with no page~~ **Fixed** | `/a` to `/d`, refresh, `replace('/c')`: was an uncaught error, URL `/a`, page `/c`, history unusable | Yes |
| A6 | ~~A failed `show` with a `push` recovery leaves the failing entry~~ **Fixed**: redirects are navigations which take over, reusing the entry | Back retried the failing page, which pushed the error page again, forever | Yes |
| A7 | ~~The `show` action doesn't update the frame's page~~ **Fixed**: `visible` records the page actually showing and its path, which the next navigation hides or updates | `PageShowError` without an action, or `show()`, then `navigate`: two pages were visible | Yes |
| A8 | Params are copied over internal data | `?event=x`: `originalEvent` is never set, and a later Back throws. `?originalEvent=x` replaces it, which no longer matters, as frames aren't found by their event since A11 | Yes |
| A9 | ~~`refresh()` passes `'replace'` rather than an event~~ **Fixed**: it passes `{ action: 'replace', refresh: true }`, and `handleHistoryAction` leaves history alone for a refresh | `data.event` was a string, so `event.action` was undefined in the page's `update` | Yes |
| A10 | ~~`expandOnlyHash` drops the new hash~~ **Fixed** | `navigate('#y')` on `/a#x` went to `/a` | Yes |
| A11 | ~~Hash changes by the browser create an entry with null state, taken for a load~~ **Fixed**: loaded entries are given uids, so a null-state `popstate` is a new entry, shown as a `push` | From `/b`, `location.hash = 'q'`: URL `/b#q`, page `/a` | Yes |
| A12 | ~~Goal data carries its old event, so its frame looks like a load~~ **Fixed** by tagging loaded entries (see A11), as frames are no longer found by their event | Interrupted hard load, sign in, `goal`, Back: pointer and page stayed on the secure page | Yes |
| A13 | ~~Back and forward across page loads lose entries~~ **Fixed** by tagging loaded entries (see A11) | Without the back/forward cache: `/a`, `/b`, hard load `/c`, `/d`, then Back and Forward through all: frame `/d` was lost, and reaching it threw | Yes |
| A13-typed | ~~With null state, a page restored by the back/forward cache is assumed to be at pointer + 1, and one loaded afresh to be new~~ **Fixed** by tagging loaded entries (see A11) | Typed `/a`, `/b`, `/c`, then Back: pointer was beyond the end, or an entry added | Yes |
| A14 | ~~Failed `show` skips `hideLoading`~~ **Fixed**: the page named by `errorPageName` is shown instead, or nothing if there isn't one | Any error other than a handled `PageShowError`: the loading page stayed up | Yes |
| A15 | ~~Unload prompt calls `preventDefault` after `await`~~ **Fixed**: one `beforeunload` listener, added by `ready()`, calls `preventDefault` immediately if the current page's `beforeHide()` returns a message, without the app's dialog | Leaving the site with unsaved changes: no prompt | Yes |

E7 and E8, related to A14, are **fixed**. After a failed back, the frame's page was forgotten, and the next popstate threw. After
a failed page load there was no current frame, so `navigate` threw. Now the error page becomes the frame's page in both cases.

### B: less likely

| # | Defect | Trigger and result | Reproduced |
|---|---|---|---|
| B1 | `beforeHide` undo moves one entry only | Jump two entries: URL one entry out while asking, and after cancelling. Confirming then goes to the right entry | Yes |
| B2 | `removeHistory` on a page with `beforeHide` leaves `handlingBeforeHide` set | The removal works, but the next Back goes two entries | Yes |
| B3 | `modifyHistory` at pointer 0 calls `history.back()` | Leaves the app | Yes |
| B4 | `modifyHistory` assumes the pointer is at the tail | URL `/d`, page `/c` | Yes |
| B5 | Entry-1 workaround loads a second default page and leaves a frame with no `event` | `/`, then a page redirecting to `/` by `replace`: two root pages in the DOM, `printStack` throws | Yes |
| B6 | `handleHistoryAction` isn't awaited by `showPage` | A collapse races `show`. No visible harm in these tests beyond A5 and B5 | Read |
| B7 | `purgeCache` removes the loading page and pages still in use | The next `navigate` throws, with nothing visible | Yes |
| B8 | ~~Two unknown URLs in a row share the 404 path, so the second gets `update`~~ **Fixed**: an error page is visible with no path, so is always hidden and shown again | Hidden by A1 | Yes |
| B9 | A uid missing from the stack leaves pointer/context as `-1`/`null` | Throws, as in A13 | Yes |
| B10 | ~~No `PageShowError` recovery for `replace`, `refresh`, `show`, or a `navigate` continued after `beforeHide`~~ **Fixed**, and `PageShowError` removed: redirects are navigations from `boot()`/`show()`, which work however the page was reached | Unhandled rejection | Yes |
| B11 | `replace` and `refresh` ignore `beforeHide` | Documented limitation for `replace` | Yes |
| B12 | Data passed with a navigation is restored across page loads from JSON in `sessionStorage`, so only JSON-safe values survive | `navigate(url, { when: new Date() })`, reload: `when` is a string. Functions and class instances are lost | Yes |

B12 could be fixed by keeping each entry's data in its own `history.state`, rather than in the stack stored in
`sessionStorage`. History state is stored by structured clone, which keeps `Date`, `Map`, `Set`, typed arrays and so on. Class
instances would still lose their class, and functions can't be stored at all: `replaceState` throws for them, so those would
need leaving out. History state also has a size limit, in Firefox for example, so large data might not fit.

### Checked and found to work

Push, back and forward; `beforeHide` confirmed or cancelled over one entry; `back(data, false)`;
`removeHistory` from the tail; path and route caching; hash navigation by `navigate`; interrupt then `goal` from a `push`;
and a hard load of a page which redirects by `replace`, previously suspected of adding a frame with no browser entry.

## Readme discrepancies

- `Page` is imported from the package but is not exported.
- `pageClassLoader` should be `loadPageClass`.
- Some examples use the old `registerPage(name, route, class)` signature.
- `pageInterrupt` reads `route.pageClass`; custom values are now in `routeResult.data.extra`.
- `opts.hash` is also available as `opts.route.params.hash`.
- Caching is described as per route; the default is per path.
- The example `loadMarkup` writes to the internal `pageTemplateCache`, which apps cannot reach.

## Testing

[tests/browser](tests/browser/README.md) has tests which run in a real browser, with instructions for doing each by hand.
`npm run build` and `npm run tests` serve an older manual app.
