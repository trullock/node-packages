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
| `load`, taken over by `show` | `show`, with `overLoad`: the unfinished load's data, which `handleHistoryAction` records with `completeLoad`, as the page load's entry has no frame yet |
| `back`, `fwd`, `show` | Unchanged |

This is how pages redirect, by calling `replace()` or `navigate()` from `boot()` or `show()`, and how quick clicks work.
`takeovers` counts consecutive takeovers; beyond 10, `showRoute` throws "Too many redirects", which shows the error page.

`check(t)` after each `await` throws `Superseded` in a navigation taken over from. `abandon` then hides any page it had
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
makes the history change if that hadn't happened yet (`t.recorded`), and records the page shown as the frame's page, keeping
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

## Defects

Outstanding defects only: the readme's changelog lists those fixed. **Yes** means reproduced in Chromium, and **Read** means
found by reading the code. Each reproduced defect has a test with its id in [tests/browser](tests/browser/README.md), which
fails until it's fixed.

### A: likely in normal use

None outstanding.

### B: less likely

| # | Defect | Trigger and result | Reproduced |
|---|---|---|---|
| B7 | `purgeCache` removes the loading page and pages still in use | Nothing is visible, and the next navigation shows the error page | Yes |

## Testing

[tests/browser](tests/browser/README.md) has tests which run in a real browser, with instructions for doing each by hand.
`npm run build` and `npm run tests` serve an older manual app.
