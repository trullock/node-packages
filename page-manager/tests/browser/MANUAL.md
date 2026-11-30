# Manual test instructions

Generated from the tests by `npm run test:manual`, so don't edit it. Each test can be followed by hand to verify what the automated version does.

## Before you start

1. In `page-manager`, run `npm install`, then `npm run test:app`. It serves the test app at <http://localhost:4571>.
2. Use an ordinary browser window, with developer tools closed, or at least with "Disable cache" off.
3. Where a test says to go to a path such as `/a`, it means `http://localhost:4571/a`.

The left of the app is the pages themselves. The panel on the right has:

- **Links**, which call `navigate()`, as a real app's links would
- **Commands**, which call page manager directly. Some use the value in the box
- **Settings**, which last until the tab is closed
- **State**, which updates continuously. In **Stack**, `>` marks the entry page manager thinks it's on
- **Log**, of the page methods called (`boot`, `show`, `update`, `hide`, `destroy`), with the action in brackets. The loading page isn't included
- **url-changed events** and **Errors**

Rules which apply throughout:

- **Start each test in a new tab**, and don't duplicate an existing one, which would copy its history and settings.
- **Let each step finish** before the next, unless it says *quickly*: wait for the loading spinner page to go and the State panel to stop changing. The `slow` pages take 0.8 seconds to hide, to make this easier.
- **Every check counts.** A test fails if any of them isn't so.
- **Click links rather than typing addresses**, unless told to. Browsers may skip entries made without a click when you press Back.

Tests marked **known to fail** are for defects which existed when they were written. They describe what *should* happen, and then what happened instead.

## Contents

- [Basics](#basics) (18)
- [Back and forward](#back-and-forward) (5)
- [Replacing](#replacing) (8)
- [Staying on the same page](#staying-on-the-same-page) (25)
- [Reloading and page loads](#reloading-and-page-loads) (20)
- [Redirects and failures](#redirects-and-failures) (45)
- [Unsaved changes](#unsaved-changes) (35)
- [Signing in](#signing-in) (14)
- [Removing history](#removing-history) (34)
- [Doing things in quick succession](#doing-things-in-quick-succession) (14)
- [Caching](#caching) (10)
- [Parameters](#parameters) (13)
- [Data passed to pages](#data-passed-to-pages) (13)
- [Without session storage](#without-session-storage) (10)

## Basics

Loading the app, and navigating with links.

### N1: The first page is shown

A fresh load boots then shows the page for the URL, hides the loading page, and starts a stack of one entry.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - the tab's title is "Page a"
   - **Stack** is `>/a` (`>` marks the current entry)
   - **Log** is `boot a`, `show a (load)`
   - **url-changed events** are `/a`
   - **Errors** is empty

### N2: The root page can be the first page

The root URL is an ordinary route, but has no segments, which makes it a useful edge case.

1. Open a **new tab** (so that it has no history) and go to `/`.
2. **Check that:**
   - the address bar shows `/`
   - **Visible pages** is only `root`, and that's the page you see
   - **Stack** is `>/` (`>` marks the current entry)
   - **url-changed events** are `/`
   - **Errors** is empty

### N3: A link pushes a new page

The most basic navigation. The old page is hidden, the new one booted and shown, an entry is added to history, and the app is told that the URL changed.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. Click **Clear log**.
3. In **Links**, click `/b`.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the tab's title is "Page b"
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - **Log** is, in any order, `hide a`, `boot b`, `show b (push)`
   - **url-changed events** are `/b`
   - **Errors** is empty

### N4: A page is only booted once

Pages are cached, so going to one again shows the existing page rather than making another.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **Clear log**.
4. In **Links**, click `/a`.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/a  /b  >/a` (`>` marks the current entry)
   - **Log** is `hide b`, `show a (push)`
   - **Pages in DOM** has `"a": 1`
   - **Pages in DOM** has `"b": 1`
   - **Errors** is empty

### N5: Navigating after going back discards the future

As in any browser, going back and then following a link discards the entries which were ahead.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Press the browser's **Back** button.
5. In **Links**, click `/d`.
6. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /b  >/d` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Forward** button.
8. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /b  >/d` (`>` marks the current entry)
   - **Errors** is empty

### N6: One page can have several routes

`namedRoutes` registers one page under several names and URLs.

1. Open a **new tab** (so that it has no history) and go to `/multi/one`.
2. **Check that:**
   - the address bar shows `/multi/one`
   - **Visible pages** is only `multi`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty
3. In **Links**, click `/multi/two/2`.
4. **Check that:**
   - the address bar shows `/multi/two/2`
   - **Visible pages** is only `multi`, and that's the page you see
   - **Stack** is `/multi/one  >/multi/two/2` (`>` marks the current entry)
   - **Params** includes `id: "2"`
   - **Errors** is empty

### N7: Page classes can be loaded lazily

`loadPageClass` lets a page's code be fetched when it's first needed. It shouldn't be fetched before that.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. **Check that:**
   - **Visible pages** is only `a`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Class loads** has `"lazy": 0` (or doesn't mention it)
   - **Errors** is empty
3. In **Links**, click `/lazy`.
4. **Check that:**
   - the address bar shows `/lazy`
   - **Visible pages** is only `lazy`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Class loads** has `"lazy": 1`
   - **Errors** is empty
5. In **Links**, click `/a`.
6. In **Links**, click `/lazy`.
7. **Check that:**
   - the address bar shows `/lazy`
   - **Visible pages** is only `lazy`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Class loads** has `"lazy": 1`
   - **Errors** is empty

### N8: Scroll position starts at the top, and is restored by going back

Page manager scrolls to the top for a new page, and gives a page the `scrollY` it was left at when it's returned to. The page itself does the scrolling, as the real apps' pages do.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. Scroll down the page until **Scroll** in the State panel is about 500.
3. In **Links**, click `/b`.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Scroll** is about 0
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Scroll** is about 500
   - **Errors** is empty

### N9: navigate() works as a link does

Links call `navigate()`, but apps also call it directly, e.g. after saving a form.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b?x=1` into the box and click **navigate(value)**.
3. **Check that:**
   - the address bar shows `/b?x=1`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b?x=1` (`>` marks the current entry)
   - **Params** includes `x: "1"`
   - **url-changed events** are `/a`, `/b?x=1`
   - **Errors** is empty

### A1: An unknown URL shows the 404 page

Following a link to a URL with no route should show the page named by `error404PageName`, leaving the requested URL in the address bar.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/nowhere`.
3. **Check that:**
   - the address bar shows `/nowhere`
   - **Visible pages** is only `error-404`, and that's the page you see
   - **Stack** is `/a  >/nowhere` (`>` marks the current entry)
   - **Errors** is empty
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /nowhere` (`>` marks the current entry)
   - **Errors** is empty

### A1-load: Loading an unknown URL shows the 404 page

The same as A1, for someone arriving by a bad link from elsewhere.

1. Open a **new tab** (so that it has no history) and go to `/nowhere`.
2. **Check that:**
   - the address bar shows `/nowhere`
   - **Visible pages** is only `error-404`, and that's the page you see
   - **Stack** is `>/nowhere` (`>` marks the current entry)
   - **Errors** is empty
3. In **Links**, click `/a`.
4. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/nowhere  >/a` (`>` marks the current entry)
   - **Errors** is empty

### A1-slash: A trailing slash is a different, unknown, URL

Since router 2, `/a/` isn't `/a`. With no route of its own it should show the 404 page.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Links**, click `/a/`.
3. **Check that:**
   - the address bar shows `/a/`
   - **Visible pages** is only `error-404`, and that's the page you see
   - **Stack** is `/b  >/a/` (`>` marks the current entry)
   - **Errors** is empty

### B8: Two unknown URLs in a row both show the 404 page

Both use the same page, but they're different URLs, so the 404 page should be hidden and shown again, as it would be for any other pair of URLs.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Links**, click `/nowhere`.
3. Click **Clear log**.
4. In **Links**, click `/a/`.
5. **Check that:**
   - the address bar shows `/a/`
   - **Visible pages** is only `error-404`, and that's the page you see
   - **Stack** is `/b  /nowhere  >/a/` (`>` marks the current entry)
   - **Log** is `hide error-404`, `show error-404 (push)`
   - **Errors** is empty

### N10: Pages can extend Page Manager's own Page class

`Page` is exported, as a base class which shows and hides the page, and sets its title.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/plain`.
3. **Check that:**
   - the address bar shows `/plain`
   - **Visible pages** is only `plain`, and that's the page you see
   - the tab's title is "Plain page"
   - **Stack** is `/a  >/plain` (`>` marks the current entry)
   - **Errors** is empty
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - the tab's title is "Page a"
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty
6. Press the browser's **Forward** button.
7. **Check that:**
   - the address bar shows `/plain`
   - **Visible pages** is only `plain`, and that's the page you see
   - the tab's title is "Plain page"
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty

### N11: A page with no title leaves the tab's title as it was

`Page`'s title is null unless set. The tab shouldn't then say "null".

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/untitled`.
3. **Check that:**
   - the address bar shows `/untitled`
   - **Visible pages** is only `untitled`, and that's the page you see
   - the tab's title is "Page a"
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty

### Y1: ready() resolves once the first page is shown

So that an app can do something once its first page is up. It resolves with the page. In the test app, `/slow-load` takes 0.8s to load.

1. Open a **new tab** (so that it has no history) and go to `/slow-load`.
2. In the developer tools' **Console**, run `whenReady`, which the test app sets once `await pageManager.ready()` has finished. It should be:
 
    ```js
    { visible: ["slow-load"], page: "slow-load" }
    ```

### Y2: ready() waits for a redirect on the first page

The first page shown is the one redirected to. In the test app, `/redirect-boot` redirects to `/a` from its `boot()`.

1. Open a **new tab** (so that it has no history) and go to `/redirect-boot`.
2. In the developer tools' **Console**, run `whenReady`, which the test app sets once `await pageManager.ready()` has finished. It should be:
 
    ```js
    { visible: ["a"], page: "a" }
    ```

### Y3: ready() resolves with the error page if the first page fails

The failure is shown with the error page, so `ready()` resolves with it, rather than rejecting.

1. Open a **new tab** (so that it has no history) and go to `/crash`.
2. In the developer tools' **Console**, run `whenReady`, which the test app sets once `await pageManager.ready()` has finished. It should be:
 
    ```js
    { visible: ["error"], page: "error" }
    ```

## Back and forward

Moving through history with the browser's buttons, and with `back()`, without any page loads.

### H1: Back and forward through several pages

The stack pointer should follow the browser in both directions, and pages be shown with the right action.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c` (`>` marks the current entry)
   - **Errors** is empty
8. Click **Clear log**.
9. Press the browser's **Forward** button.
10. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Log** is `hide a`, `show b (fwd)`
   - **url-changed events** are `/b`
   - **Errors** is empty
11. Click **Clear log**.
12. Press the browser's **Back** button.
13. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c` (`>` marks the current entry)
   - **Log** is `hide b`, `show a (back)`
   - **url-changed events** are `/a`
   - **Errors** is empty

### H2: Jumping several entries at once

Choosing from the Back button's menu moves several entries in one go, so the pointer has to move by the same amount.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/d`.
5. Hold down the browser's **Back** button and choose the entry **3 places** back.
6. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c  /d` (`>` marks the current entry)
   - **Errors** is empty
7. Hold down the browser's **Forward** button and choose the entry **2 places** forward.
8. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c  /d` (`>` marks the current entry)
   - **Errors** is empty

### H3: The same URL twice in history

Entries must be told apart by more than their URL.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/a`.
4. In **Links**, click `/c`.
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/a  /b  >/a  /c` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Back** button.
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /a  /c` (`>` marks the current entry)
   - **Errors** is empty

### H4: back() goes back

`back()` is for apps to go back from code, such as a Cancel button.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **Clear log**.
4. Click **back()**.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b` (`>` marks the current entry)
   - **Log** is `hide b`, `show a (back)`
   - **Errors** is empty

### H5: Data passed to back() reaches the page

Such as to tell the page returned to what happened. In the test app, **back()** passes `{ some: 'from back' }`.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **back()**.
4. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `from back`
   - **Errors** is empty

## Replacing

`replace()` changes the current entry, rather than adding one.

### R1: replace() changes the current entry

The replaced page shouldn't be reachable by going back.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **Clear log**.
4. In **Commands**, type `/c` into the box and click **replace(value)**.
5. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  >/c` (`>` marks the current entry)
   - **Log** is, in any order, `hide b`, `boot c`, `show c (replace)`
   - **url-changed events** are `/c`
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /c` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Forward** button.
9. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  >/c` (`>` marks the current entry)
   - **Errors** is empty

### R2: replace() on the first entry

The first entry was made by the browser rather than by page manager, so is a special case.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b` into the box and click **replace(value)**.
3. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b` (`>` marks the current entry)
   - **Errors** is empty
4. In **Links**, click `/c`.
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b  /c` (`>` marks the current entry)
   - **Errors** is empty

### R3: Replacing just the query updates the page

Filtered lists keep their filters in the URL this way. It's the same page, so it should be updated, rather than hidden and shown.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/filters`.
3. Click **Clear log**.
4. In **Commands**, type `/filters?show=all` into the box and click **replace(value)**.
5. **Check that:**
   - the address bar shows `/filters?show=all`
   - **Visible pages** is only `filters`, and that's the page you see
   - **Stack** is `/a  >/filters?show=all` (`>` marks the current entry)
   - **Params** includes `show: "all"`
   - **Log** is `update filters (replace)`
   - **url-changed events** are `/filters?show=all`
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /filters?show=all` (`>` marks the current entry)
   - **Errors** is empty

### A3: Forward after replacing an entry in the middle

This is what happens when you go back to a filtered list, change its filter, then go forward again. Replacing mustn't affect the order of entries.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/filters`.
3. In **Links**, click `/c`.
4. Press the browser's **Back** button.
5. In **Commands**, type `/filters?show=all` into the box and click **replace(value)**.
6. **Check that:**
   - the address bar shows `/filters?show=all`
   - **Visible pages** is only `filters`, and that's the page you see
   - **Stack** is `/a  >/filters?show=all  /c` (`>` marks the current entry)
   - **Errors** is empty
7. Click **Clear log**.
8. Press the browser's **Forward** button.
9. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /filters?show=all  >/c` (`>` marks the current entry)
   - **Log** is `hide filters`, `show c (fwd)`
   - **Errors** is empty
10. Press the browser's **Back** button.
11. **Check that:**
   - the address bar shows `/filters?show=all`
   - **Visible pages** is only `filters`, and that's the page you see
   - **Stack** is `/a  >/filters?show=all  /c` (`>` marks the current entry)
   - **Errors** is empty

### A3-first: Forward after replacing the first entry

As A3, where there's nowhere further back for the pointer to go.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Press the browser's **Back** button.
4. In **Commands**, type `/c` into the box and click **replace(value)**.
5. Press the browser's **Forward** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/c  >/b` (`>` marks the current entry)
   - **Errors** is empty

### R5: Jumping over replaced entries

As A3, moving several entries at once, in both directions, past entries replaced at different times.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/d`.
5. Hold down the browser's **Back** button and choose the entry **2 places** back.
6. In **Commands**, type `/item/1` into the box and click **replace(value)**.
7. Press the browser's **Back** button.
8. In **Commands**, type `/item/2` into the box and click **replace(value)**.
9. **Check that:**
   - the address bar shows `/item/2`
   - **Visible pages** is only `item`, and that's the page you see
   - **Stack** is `>/item/2  /item/1  /c  /d` (`>` marks the current entry)
   - **Errors** is empty
10. Hold down the browser's **Forward** button and choose the entry **3 places** forward.
11. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/item/2  /item/1  /c  >/d` (`>` marks the current entry)
   - **Errors** is empty
12. Hold down the browser's **Back** button and choose the entry **2 places** back.
13. **Check that:**
   - the address bar shows `/item/1`
   - **Visible pages** is only `item`, and that's the page you see
   - **Stack** is `/item/2  >/item/1  /c  /d` (`>` marks the current entry)
   - **Errors** is empty
14. Press the browser's **Forward** button.
15. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/item/2  /item/1  >/c  /d` (`>` marks the current entry)
   - **Errors** is empty

### R4: Replacing with the previous URL collapses the two entries

Otherwise there would be two neighbouring entries for the same page, and pressing Back would appear to do nothing.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Commands**, type `/b` into the box and click **replace(value)**.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b` (`>` marks the current entry)
   - **Errors** is empty

### A5: Collapsing entries after a reload

After a reload the stack is restored, but the pages of earlier entries haven't been made yet. Collapsing has to cope with that.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/d`.
5. Press the browser's **Reload** button (F5).
6. In **Commands**, type `/c` into the box and click **replace(value)**.
7. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - the tab's title is "Page c"
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the tab's title is "Page b"
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty
10. Press the browser's **Back** button.
11. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c` (`>` marks the current entry)
   - **Errors** is empty
12. Hold down the browser's **Forward** button and choose the entry **2 places** forward.
13. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Errors** is empty

## Staying on the same page

Hash changes, query changes, refreshing, and showing without navigating.

### S1: Navigating to a hash on the same page

It's a new entry, but the same page, so the page is updated rather than hidden and shown.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. Click **Clear log**.
3. In **Commands**, type `/a#one` into the box and click **navigate(value)**.
4. **Check that:**
   - the address bar shows `/a#one`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/a  >/a#one` (`>` marks the current entry)
   - **Params** includes `hash: "one"`
   - **Log** is `update a (push)`
   - **url-changed events** are `/a#one`
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /a#one` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Forward** button.
8. **Check that:**
   - the address bar shows `/a#one`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/a  >/a#one` (`>` marks the current entry)
   - **Params** includes `hash: "one"`
   - **Errors** is empty

### S2: Navigating to just a hash

`navigate('#one')` is short for the current URL with that hash.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `#one` into the box and click **navigate(value)**.
3. **Check that:**
   - the address bar shows `/a#one`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/a  >/a#one` (`>` marks the current entry)
   - **Params** includes `hash: "one"`
   - **Errors** is empty

### A10: Navigating to just a hash, when there already is one

The new hash should replace the old one in the URL.

1. Open a **new tab** (so that it has no history) and go to `/a#one`.
2. In **Commands**, type `#two` into the box and click **navigate(value)**.
3. **Check that:**
   - the address bar shows `/a#two`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/a#one  >/a#two` (`>` marks the current entry)
   - **Params** includes `hash: "two"`
   - **Errors** is empty
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/a#one`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a#one  /a#two` (`>` marks the current entry)
   - **Params** includes `hash: "one"`
   - **Errors** is empty

### S9: Navigating to just a hash keeps the query

Only the hash should change.

1. Open a **new tab** (so that it has no history) and go to `/a?x=1#one`.
2. In **Commands**, type `#two` into the box and click **navigate(value)**.
3. **Check that:**
   - the address bar shows `/a?x=1#two`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/a?x=1#one  >/a?x=1#two` (`>` marks the current entry)
   - **Params** includes `x: "1"`, `hash: "two"`
   - **Errors** is empty

### S10: Replacing with just a hash

`replace('#two')` is short for the current URL with that hash, as for `navigate()`.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Commands**, type `#one` into the box and click **navigate(value)**.
4. In **Commands**, type `#two` into the box and click **replace(value)**.
5. **Check that:**
   - the address bar shows `/b#two`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /b  >/b#two` (`>` marks the current entry)
   - **Params** includes `hash: "two"`
   - **Errors** is empty

### S3: Navigating to a different query on the same page

The path is the same, so the page is updated.

1. Open a **new tab** (so that it has no history) and go to `/a?x=1`.
2. Click **Clear log**.
3. In **Commands**, type `/a?x=2` into the box and click **navigate(value)**.
4. **Check that:**
   - the address bar shows `/a?x=2`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/a?x=1  >/a?x=2` (`>` marks the current entry)
   - **Params** includes `x: "2"`
   - **Log** is `update a (push)`
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/a?x=1`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a?x=1  /a?x=2` (`>` marks the current entry)
   - **Params** includes `x: "1"`
   - **Errors** is empty

### A11: The browser changing the hash itself

Setting `location.hash` adds an entry which page manager didn't make. It should be recognised, and the page stay as it is.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Commands**, type `one` into the box and click **location.hash = value**.
4. **Check that:**
   - the address bar shows `/b#one`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /b  >/b#one` (`>` marks the current entry)
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /b#one` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /b#one` (`>` marks the current entry)
   - **Errors** is empty

### A11-link: A hash link which the app doesn't handle

As A11, by an ordinary `<a href="#section">` which nothing intercepts.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **plain #section link**.
4. **Check that:**
   - the address bar shows `/b#section`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /b  >/b#section` (`>` marks the current entry)
   - **Errors** is empty

### S13: The browser changing the hash on the first page

As A11. The first entry was made by the browser too, so both entries started without ids.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `one` into the box and click **location.hash = value**.
3. **Check that:**
   - the address bar shows `/a#one`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/a  >/a#one` (`>` marks the current entry)
   - **Params** includes `hash: "one"`
   - **Errors** is empty
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /a#one` (`>` marks the current entry)
   - **Errors** is empty
6. Press the browser's **Forward** button.
7. **Check that:**
   - the address bar shows `/a#one`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/a  >/a#one` (`>` marks the current entry)
   - **Params** includes `hash: "one"`
   - **Errors** is empty

### S14: The browser changing the hash after going back

As any new entry, it discards the entries which were ahead.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Press the browser's **Back** button.
5. In **Commands**, type `one` into the box and click **location.hash = value**.
6. **Check that:**
   - the address bar shows `/b#one`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /b  >/b#one` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Forward** button.
8. **Check that:**
   - the address bar shows `/b#one`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /b  >/b#one` (`>` marks the current entry)
   - **Errors** is empty

### S15: Reloading an entry made by the browser changing the hash

It should be remembered like any other.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Commands**, type `one` into the box and click **location.hash = value**.
4. Press the browser's **Reload** button (F5).
5. **Check that:**
   - the address bar shows `/b#one`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /b  >/b#one` (`>` marks the current entry)
   - **Params** includes `hash: "one"`
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /b#one` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /b#one` (`>` marks the current entry)
   - **Errors** is empty

### S16: The browser changing the hash twice

Each is a separate entry.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `one` into the box and click **location.hash = value**.
3. In **Commands**, type `two` into the box and click **location.hash = value**.
4. **Check that:**
   - the address bar shows `/a#two`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/a  /a#one  >/a#two` (`>` marks the current entry)
   - **Params** includes `hash: "two"`
   - **Errors** is empty
5. Hold down the browser's **Back** button and choose the entry **2 places** back.
6. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /a#one  /a#two` (`>` marks the current entry)
   - **Errors** is empty

### A9: refresh() updates the current page

It shows the page again with its original data, as a `replace` of itself, and doesn't affect history.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **Clear log**.
4. Click **refresh()**.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - **Log** is `update b (replace)`
   - **Errors** is empty

### S4: History works after refresh()

Refreshing shouldn't disturb the entries around it.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **refresh()**.
4. In **Links**, click `/c`.
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c` (`>` marks the current entry)
   - **Errors** is empty

### S5: show() shows a page without changing the URL

The address bar and history stay as they were.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Commands**, type `/a` into the box and click **show(value)**.
3. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/b` (`>` marks the current entry)
   - **url-changed events** are `/b`
   - **Errors** is empty

### A7-show: Navigating away from a page shown by show()

The page which is actually visible is the one to hide.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Commands**, type `/a` into the box and click **show(value)**.
3. In **Links**, click `/c`.
4. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/b  >/c` (`>` marks the current entry)
   - **Errors** is empty

### S6: Going to the entry's own URL after show()

The URL is the same as the entry's, but the page showing is another, so it's a change of page, rather than an update.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Commands**, type `/a` into the box and click **show(value)**.
3. Click **Clear log**.
4. In **Links**, click `/b`.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/b  >/b` (`>` marks the current entry)
   - **Log** is `hide a`, `show b (push)`
   - **Errors** is empty

### S7: Going back to an entry after show() shows its own page

show() doesn't change the entry's URL or data, so returning to it shows the page for its URL.

1. Open a **new tab** (so that it has no history) and go to `/c`.
2. In **Links**, click `/b`.
3. In **Commands**, type `/a` into the box and click **show(value)**.
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `>/c  /b` (`>` marks the current entry)
   - **Errors** is empty
6. Press the browser's **Forward** button.
7. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/c  >/b` (`>` marks the current entry)
   - **Errors** is empty
8. In **Links**, click `/d`.
9. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/c  /b  >/d` (`>` marks the current entry)
   - **Errors** is empty

### S8: show() of a page with the same path updates it

It's the page already showing.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. Click **Clear log**.
3. In **Commands**, type `/a?x=1` into the box and click **show(value)**.
4. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a` (`>` marks the current entry)
   - **Params** includes `x: "1"`
   - **Log** is `update a (show)`
   - **Errors** is empty

### S11: refresh() when the entry before has the same URL

Replacing with the previous entry's URL collapses the two (see R4), but refreshing doesn't change the URL, so should leave both.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/b`.
4. Click **refresh()**.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /b  >/b` (`>` marks the current entry)
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /b` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /b` (`>` marks the current entry)
   - **Errors** is empty

### S12: refresh() of a page which fails

Refreshing updates the page, which can fail like anything else, so the error page is shown.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/crash-update`.
3. Click **refresh()**.
4. **Check that:**
   - the address bar shows `/crash-update`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `/a  >/crash-update` (`>` marks the current entry)
   - **Error** is `crash in update`
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /crash-update` (`>` marks the current entry)
   - **Errors** is empty

### S17: Navigating to just a query

`navigate('?page=2')` is short for the current path with that query, as for a hash.

1. Open a **new tab** (so that it has no history) and go to `/b#one`.
2. In **Commands**, type `?x=1` into the box and click **navigate(value)**.
3. **Check that:**
   - the address bar shows `/b?x=1`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/b#one  >/b?x=1` (`>` marks the current entry)
   - **Params** includes `x: "1"`
   - **Errors** is empty
4. In **Commands**, type `?x=2` into the box and click **replace(value)**.
5. **Check that:**
   - the address bar shows `/b?x=2`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/b#one  >/b?x=2` (`>` marks the current entry)
   - **Params** includes `x: "2"`
   - **Errors** is empty

### S18: Navigating to the same hash again adds another entry

As with any link followed twice.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `#x` into the box and click **navigate(value)**.
3. In **Commands**, type `#x` into the box and click **navigate(value)**.
4. **Check that:**
   - the address bar shows `/a#x`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/a  /a#x  >/a#x` (`>` marks the current entry)
   - **Errors** is empty

### S19: Replacing with the current URL updates the page

It's the same page and URL, so the page is updated, and history stays as it is.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **Clear log**.
4. In **Commands**, type `/b` into the box and click **replace(value)**.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - **Log** is `update b (replace)`
   - **Errors** is empty

### S20: refresh() after show() shows the entry's own page

Refreshing shows the entry again, which is for its own URL, not the page shown in its place.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Commands**, type `/a` into the box and click **show(value)**.
3. Click **refresh()**.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b` (`>` marks the current entry)
   - **Errors** is empty

## Reloading and page loads

The stack is kept in session storage, so that history carries on working across page loads.

### L1: Reloading keeps the stack

The current page is shown afresh, and the entries around it are remembered.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Press the browser's **Back** button.
5. Press the browser's **Reload** button (F5).
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Log** is `boot b`, `show b (load)`
   - **Errors** is empty

### L2: Forward after a reload

The entry ahead was made before the reload, so its page has to be made again.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Press the browser's **Back** button.
5. Press the browser's **Reload** button (F5).
6. Press the browser's **Forward** button.
7. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Errors** is empty

### A2: Back after a reload

A very common thing to do. The entry behind is the first one, made by the browser.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Press the browser's **Reload** button (F5).
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b` (`>` marks the current entry)
   - **Errors** is empty
6. Press the browser's **Forward** button.
7. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - **Errors** is empty

### L3: Back after a reload, to an entry other than the first

As A2, but the entry behind was made by page manager, so has an id.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Press the browser's **Reload** button (F5).
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty

### A2-jump: Jumping back to the first entry after a reload

As A2, over more than one entry.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Press the browser's **Reload** button (F5).
5. Hold down the browser's **Back** button and choose the entry **2 places** back.
6. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c` (`>` marks the current entry)
   - **Errors** is empty

### L4: Reloading the first page

There's nothing to restore but the one entry.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. Press the browser's **Reload** button (F5).
3. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a` (`>` marks the current entry)
   - **Errors** is empty
4. In **Links**, click `/b`.
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b` (`>` marks the current entry)
   - **Errors** is empty

### L5: Reloading twice

The stored stack is removed once it's read, so has to be stored again each time.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Press the browser's **Reload** button (F5).
5. Press the browser's **Reload** button (F5).
6. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty

### L6: Typing a URL adds an entry

It's a new entry, made by the browser, after the ones already there.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In the same tab, type `/c` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
4. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Log** is `boot c`, `show c (load)`
   - **Errors** is empty
5. In **Links**, click `/d`.
6. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /b  /c  >/d` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c  /d` (`>` marks the current entry)
   - **Errors** is empty

### L7: Back across a typed URL

Going back leaves one loaded page for another. Browsers usually restore the old one just as it was (from their back/forward cache).

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In the same tab, type `/c` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty

### L12: Back across a typed URL, without the back/forward cache

Going back leaves one loaded page for another. Here the browser loads the old one afresh.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **prevent back/forward cache**.
3. In **Links**, click `/b`.
4. In the same tab, type `/c` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty

### L11: Back then forward through everything, across a typed URL

Every entry should be reachable in both directions, however it was made.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In the same tab, type `/c` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
4. In **Links**, click `/d`.
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c  /d` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c  /d` (`>` marks the current entry)
   - **Errors** is empty
9. Press the browser's **Back** button.
10. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c  /d` (`>` marks the current entry)
   - **Errors** is empty
11. Press the browser's **Forward** button.
12. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c  /d` (`>` marks the current entry)
   - **Errors** is empty
13. Press the browser's **Forward** button.
14. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c  /d` (`>` marks the current entry)
   - **Errors** is empty
15. Press the browser's **Forward** button.
16. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /b  /c  >/d` (`>` marks the current entry)
   - **Errors** is empty

### A13: Back then forward through everything, across a typed URL, without the back/forward cache

Every entry should be reachable in both directions, however it was made. As L11, where the browser loads each page afresh when you return to it. Some browsers always do, and all do sometimes.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **prevent back/forward cache**.
3. In **Links**, click `/b`.
4. In the same tab, type `/c` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
5. In **Links**, click `/d`.
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c  /d` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c  /d` (`>` marks the current entry)
   - **Errors** is empty
10. Press the browser's **Back** button.
11. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c  /d` (`>` marks the current entry)
   - **Errors** is empty
12. Press the browser's **Forward** button.
13. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c  /d` (`>` marks the current entry)
   - **Errors** is empty
14. Press the browser's **Forward** button.
15. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c  /d` (`>` marks the current entry)
   - **Errors** is empty
16. Press the browser's **Forward** button.
17. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /b  /c  >/d` (`>` marks the current entry)
   - **Errors** is empty

### A13-typed: Back and forward between typed URLs

None of these entries were made by page manager, so none has an id to find it by.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In the same tab, type `/b` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
3. In the same tab, type `/c` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
4. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c` (`>` marks the current entry)
   - **Errors** is empty
9. Press the browser's **Forward** button.
10. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty
11. Press the browser's **Forward** button.
12. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Errors** is empty

### A13-typed-fresh: Back and forward between typed URLs, without the back/forward cache

None of these entries were made by page manager, so none has an id to find it by.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **prevent back/forward cache**.
3. In the same tab, type `/b` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
4. In the same tab, type `/c` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
5. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c` (`>` marks the current entry)
   - **Errors** is empty
10. Press the browser's **Forward** button.
11. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty
12. Press the browser's **Forward** button.
13. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Errors** is empty

### L8: Typing a URL after going back discards the future

As N5, for an entry made by the browser.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Press the browser's **Back** button.
5. In the same tab, type `/d` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
6. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /b  >/d` (`>` marks the current entry)
   - **Errors** is empty

### L9: Typing the current URL reloads it

Browsers treat this as a reload, rather than adding an entry.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In the same tab, type `/b` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - **Errors** is empty

### L10: Reloading a URL with a query and hash

All of the URL should survive.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/item/1?x=1#one` into the box and click **navigate(value)**.
3. Press the browser's **Reload** button (F5).
4. **Check that:**
   - the address bar shows `/item/1?x=1#one`
   - **Visible pages** is only `item`, and that's the page you see
   - **Stack** is `/a  >/item/1?x=1#one` (`>` marks the current entry)
   - **Params** includes `id: "1"`, `x: "1"`, `hash: "one"`
   - **Errors** is empty

### B9: Back after a reload without session storage

Page Manager keeps history in session storage across page loads. Without it, such as when the browser has it turned off, it forgets the entries around the page reloaded, but going back and forward should still show the right pages, if without the data they were given.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **no session storage**.
3. Press the browser's **Reload** button (F5).
4. In **Links**, click `/b`.
5. In **Links**, click `/c`.
6. Press the browser's **Reload** button (F5).
7. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `>/c` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b  /c` (`>` marks the current entry)
   - **Errors** is empty
10. Press the browser's **Back** button.
11. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c` (`>` marks the current entry)
   - **Errors** is empty
12. Press the browser's **Forward** button.
13. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty
14. In **Settings**, untick **no session storage**.

### B9-jump: Jumping back after a reload without session storage

As B9, moving several entries at once.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **no session storage**.
3. Press the browser's **Reload** button (F5).
4. In **Links**, click `/b`.
5. In **Links**, click `/c`.
6. In **Links**, click `/d`.
7. Press the browser's **Reload** button (F5).
8. Hold down the browser's **Back** button and choose the entry **2 places** back.
9. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b  /d` (`>` marks the current entry)
   - **Errors** is empty
10. Press the browser's **Forward** button.
11. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/b  >/c  /d` (`>` marks the current entry)
   - **Errors** is empty
12. In **Settings**, untick **no session storage**.

### L13: More history than the browser keeps

Browsers keep a limited number of entries, 50 in Chrome, and drop the oldest when there are more. Page Manager has to keep track of where its entries are as they move.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. Open the browser's developer tools, and in the **Console** run:
 
    ```js
    for (let i = 0; i < 55; i++) {
      fixture.pageManager.navigate('/item/' + i);
      await new Promise(r => setTimeout(r, 150));
    }
    ```
3. Wait about 1 seconds.
4. **Check that:**
   - the address bar shows `/item/54`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `id: "54"`
   - **Errors** is empty
5. Hold down the browser's **Back** button and choose the entry **3 places** back.
6. **Check that:**
   - the address bar shows `/item/51`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `id: "51"`
   - **Errors** is empty
7. Press the browser's **Forward** button.
8. **Check that:**
   - the address bar shows `/item/52`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `id: "52"`
   - **Errors** is empty
9. In **Commands**, type `/item/5` into the box and click **removeHistory(value)**.
10. **Check that:**
   - the address bar shows `/item/52`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - the test app is still there (you haven't left it)
   - **Errors** is empty
11. Press the browser's **Back** button.
12. **Check that:**
   - the address bar shows `/item/49`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `id: "49"`
   - **Errors** is empty

## Redirects and failures

A page can redirect, by calling `replace()`, `navigate()` or `show()` from its `boot()` or `show()`, then returning. The test app's `fail-` pages do. A page can also throw a `PageNotFoundError` or `PageForbiddenError` to show the 404 or 403 page in its place, and anything else it throws shows the error page.

### E1: Redirecting by replace()

A page which calls `replace()` from `show()` is never shown: its entry becomes one for the page it redirects to.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Links**, click `/fail-replace-a`.
3. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/b  >/a` (`>` marks the current entry)
   - **Errors** is empty
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b  /a` (`>` marks the current entry)
   - **Errors** is empty

### E2: Redirecting by replace(), on a page load

Someone might arrive at the failing page directly.

1. Open a **new tab** (so that it has no history) and go to `/fail-replace-a`.
2. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a` (`>` marks the current entry)
   - **Errors** is empty

### E3: Redirecting by replace(), on a page load with history

As E2, with entries before it.

1. Open a **new tab** (so that it has no history) and go to `/c`.
2. In **Links**, click `/b`.
3. In the same tab, type `/fail-replace-a` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
4. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/c  /b  >/a` (`>` marks the current entry)
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/c  >/b  /a` (`>` marks the current entry)
   - **Errors** is empty

### E4: Redirecting by replace(), to the previous page

It would leave two neighbouring entries for that page, so they're collapsed (see R4).

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Links**, click `/a`.
3. In **Links**, click `/fail-replace-a`.
4. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/b  >/a` (`>` marks the current entry)
   - **Pages in DOM** has `"a": 1`
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b  /a` (`>` marks the current entry)
   - **Errors** is empty

### B5: Redirecting by replace(), to the first page

As E4, where collapsing leaves just one entry. Both real apps redirect to `/` this way. The first entry can only be replaced, so a copy of it is left ahead, which going forward to only updates.

1. Open a **new tab** (so that it has no history) and go to `/`.
2. In **Links**, click `/fail-replace`.
3. **Check that:**
   - the address bar shows `/`
   - **Visible pages** is only `root`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Pages in DOM** has `"root": 1`
   - **Errors** is empty
4. In **Links**, click `/a`.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/  >/a` (`>` marks the current entry)
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/`
   - **Visible pages** is only `root`, and that's the page you see
   - **Stack** is `>/  /a` (`>` marks the current entry)
   - **Errors** is empty

### E5: Redirecting by navigate() reuses the entry

A page which calls `navigate()` from `show()` is never shown, so its entry is reused, as for `replace()`. Otherwise going back would return to it, and it would redirect again.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/fail-push`.
3. **Check that:**
   - the address bar shows `/forbidden`
   - **Visible pages** is only `forbidden`, and that's the page you see
   - **Stack** is `/a  >/forbidden` (`>` marks the current entry)
   - **Errors** is empty

### A6: Back from a page redirected to by navigate()

You should be able to get back to where you were.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/fail-push`.
3. Press the browser's **Back** button.
4. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty

### E6: Redirecting by show() shows the other page in place

A page which calls `show()` from `show()` leaves its URL in the address bar.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Links**, click `/fail-show`.
3. **Check that:**
   - the address bar shows `/fail-show`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/b  >/fail-show` (`>` marks the current entry)
   - **Errors** is empty

### A7: Navigating on from a page redirected to by show()

The page which is actually visible is the one to hide.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Links**, click `/fail-show`.
3. In **Links**, click `/c`.
4. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/b  /fail-show  >/c` (`>` marks the current entry)
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/fail-show`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/b  >/fail-show  /c` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b  /fail-show  /c` (`>` marks the current entry)
   - **Errors** is empty

### B10: replace() to a page which redirects

A redirect should work however you get to the page.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Links**, click `/c`.
3. In **Commands**, type `/fail-replace-a` into the box and click **replace(value)**.
4. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/b  >/a` (`>` marks the current entry)
   - **Errors** is empty

### B10-show: show() of a page which redirects

As B10.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Commands**, type `/fail-replace-a` into the box and click **show(value)**.
3. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a` (`>` marks the current entry)
   - **Errors** is empty

### B10-confirmed: Leaving unsaved changes for a page which redirects

As B10. Navigating after confirming is a separate path through the code.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Links**, click `/dirty`.
3. In **Links**, click `/fail-replace-a`.
4. In the red dialog, click **Leave**.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/b  /dirty  >/a` (`>` marks the current entry)
   - **Errors** is empty

### A14: An unexpected error shows the error page

A page whose `show` throws an error is replaced by the page named by `errorPageName` (by default "error"), which is given the error. The requested URL stays in the address bar, so that reloading tries again.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/crash`.
3. **Check that:**
   - the address bar shows `/crash`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `/a  >/crash` (`>` marks the current entry)
   - **Error** is `crash`
   - **Errors** is empty

### A14-boot: An unexpected error in boot shows the error page

As A14, where the page couldn't even be made.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/crash-boot`.
3. **Check that:**
   - the address bar shows `/crash-boot`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `/a  >/crash-boot` (`>` marks the current entry)
   - **Error** is `crash in boot`
   - **Errors** is empty

### A14-load: An unexpected error on a page load shows the error page

As A14, when arriving directly.

1. Open a **new tab** (so that it has no history) and go to `/crash`.
2. **Check that:**
   - the address bar shows `/crash`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `>/crash` (`>` marks the current entry)
   - **Error** is `crash`
   - **Errors** is empty

### A14-update: An unexpected error updating the current page shows the error page

As A14, for a page which fails when its query changes. The page should be hidden, as the error page is shown in its place. Going back shows the page afresh, rather than updating it, which here works.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/crash-update`.
3. In **Commands**, type `/crash-update?x=1` into the box and click **navigate(value)**.
4. **Check that:**
   - the address bar shows `/crash-update?x=1`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `/a  /crash-update  >/crash-update?x=1` (`>` marks the current entry)
   - **Error** is `crash in update`
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/crash-update`
   - **Visible pages** is only `crash-update`, and that's the page you see
   - **Stack** is `/a  >/crash-update  /crash-update?x=1` (`>` marks the current entry)
   - **Errors** is empty

### A14-replace: An unexpected error from replace() shows the error page

As A14, for a replaced entry.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Commands**, type `/crash` into the box and click **replace(value)**.
4. **Check that:**
   - the address bar shows `/crash`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `/a  >/crash` (`>` marks the current entry)
   - **Error** is `crash`
   - **Errors** is empty

### A14-redirect: A redirect to a page which fails shows the error page

The page redirected to can itself fail.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/fail-to-crash`.
3. **Check that:**
   - the address bar shows `/crash`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `/a  >/crash` (`>` marks the current entry)
   - **Error** is `crash`
   - **Errors** is empty

### A14-loop: A page which redirects to itself shows the error page

Rather than going round in circles forever. After 10 navigations, each taking over from the last before it finished, it gives up.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/loop`.
3. **Check that:**
   - the address bar shows `/loop`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `/a  >/loop` (`>` marks the current entry)
   - **Error** is `Too many redirects, ending at '/loop'`
   - **Errors** is empty

### E9: Reloading the error page tries again

The address bar has the URL of the page which failed, so reloading tries it again, and here it fails again.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/crash`.
3. Click **Clear log**.
4. Press the browser's **Reload** button (F5).
5. **Check that:**
   - the address bar shows `/crash`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `/a  >/crash` (`>` marks the current entry)
   - **Error** is `crash`
   - **Log** is `boot crash`, `show crash (load)`, `boot error`, `show error (load)`
   - **Errors** is empty

### E10: Without an error page, an unexpected error leaves nothing visible

If there's no page with the name given by `errorPageName`, there's nothing to show. The loading page still mustn't be left up.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **no error page**.
3. Press the browser's **Reload** button (F5).
4. In **Links**, click `/crash`.
5. **Check that:**
   - the `loading` page isn't one of the **Visible pages**

### E7: Back and forward through a page which fails

One broken page shouldn't break the app. Going back passes through the broken page again, which fails again.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/crash`.
3. In **Links**, click `/b`.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /crash  >/b` (`>` marks the current entry)
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/crash`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `/a  >/crash  /b` (`>` marks the current entry)
   - **Error** is `crash`
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /crash  /b` (`>` marks the current entry)
   - **Errors** is empty
9. Hold down the browser's **Forward** button and choose the entry **2 places** forward.
10. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /crash  >/b` (`>` marks the current entry)
   - **Errors** is empty

### E8: Navigating works after an unexpected error on a page load

As E7, when arriving directly.

1. Open a **new tab** (so that it has no history) and go to `/crash`.
2. In **Links**, click `/b`.
3. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/crash  >/b` (`>` marks the current entry)
   - **Errors** is empty
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/crash`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `>/crash  /b` (`>` marks the current entry)
   - **Errors** is empty

### E11: Redirecting from boot()

A page may know it has to redirect before it's first shown.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In **Links**, click `/redirect-boot`.
3. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/b  >/a` (`>` marks the current entry)
   - **Errors** is empty
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b  /a` (`>` marks the current entry)
   - **Errors** is empty

### E12: Redirecting from boot(), on a page load

As E11, arriving directly.

1. Open a **new tab** (so that it has no history) and go to `/redirect-boot`.
2. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a` (`>` marks the current entry)
   - **Errors** is empty

### NF1: PageNotFoundError shows the 404 page in place

For a page whose data doesn't exist. The URL stays in the address bar, as a server's 404 page would, and nothing extra is added to history, so going back works as normal. The 404 page is given the error.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/missing`.
3. **Check that:**
   - the address bar shows `/missing`
   - **Visible pages** is only `error-404`, and that's the page you see
   - **Stack** is `/a  >/missing` (`>` marks the current entry)
   - **Error** is `Thing not found`
   - **Errors** is empty
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /missing` (`>` marks the current entry)
   - **Errors** is empty
6. Press the browser's **Forward** button.
7. **Check that:**
   - the address bar shows `/missing`
   - **Visible pages** is only `error-404`, and that's the page you see
   - **Stack** is `/a  >/missing` (`>` marks the current entry)
   - **Error** is `Thing not found`
   - **Errors** is empty

### NF2: PageNotFoundError from boot()

As NF1, where the page found out in `boot()`.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/missing-boot`.
3. **Check that:**
   - the address bar shows `/missing-boot`
   - **Visible pages** is only `error-404`, and that's the page you see
   - **Stack** is `/a  >/missing-boot` (`>` marks the current entry)
   - **Error** is `Thing not found in boot`
   - **Errors** is empty

### NF3: PageNotFoundError on a page load

As NF1, arriving directly.

1. Open a **new tab** (so that it has no history) and go to `/missing`.
2. **Check that:**
   - the address bar shows `/missing`
   - **Visible pages** is only `error-404`, and that's the page you see
   - **Stack** is `>/missing` (`>` marks the current entry)
   - **Error** is `Thing not found`
   - **Errors** is empty
3. In **Links**, click `/b`.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/missing  >/b` (`>` marks the current entry)
   - **Errors** is empty

### NF4: An unknown URL gives the 404 page an error

The 404 page shows for unknown URLs and `PageNotFoundError` alike, so is given an error either way.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/nowhere`.
3. **Check that:**
   - the address bar shows `/nowhere`
   - **Visible pages** is only `error-404`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Error** is `Can't find page: '/nowhere'`
   - **Errors** is empty

### FB1: PageForbiddenError shows the 403 page in place

As NF1, for a page which isn't allowed.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/denied`.
3. **Check that:**
   - the address bar shows `/denied`
   - **Visible pages** is only `error-403`, and that's the page you see
   - **Stack** is `/a  >/denied` (`>` marks the current entry)
   - **Error** is `Not yours`
   - **Errors** is empty
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /denied` (`>` marks the current entry)
   - **Errors** is empty

### NF5: Going from the 404 page to another page which isn't found

Both use the 404 page, which is shown again with the new error.

1. Open a **new tab** (so that it has no history) and go to `/missing`.
2. In **Links**, click `/nowhere`.
3. **Check that:**
   - the address bar shows `/nowhere`
   - **Visible pages** is only `error-404`, and that's the page you see
   - **Stack** is `/missing  >/nowhere` (`>` marks the current entry)
   - **Error** is `Can't find page: '/nowhere'`
   - **Errors** is empty
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/missing`
   - **Visible pages** is only `error-404`, and that's the page you see
   - **Stack** is `>/missing  /nowhere` (`>` marks the current entry)
   - **Error** is `Thing not found`
   - **Errors** is empty

### E13: Redirecting by navigate() from a page shown by replace()

The redirect takes the place of the replaced page, so replaces the entry too.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Commands**, type `/fail-push` into the box and click **replace(value)**.
4. **Check that:**
   - the address bar shows `/forbidden`
   - **Visible pages** is only `forbidden`, and that's the page you see
   - **Stack** is `/a  >/forbidden` (`>` marks the current entry)
   - **Errors** is empty

### E14: Redirecting from a page reached by going back

The browser has already moved to the entry, so a redirect by `replace()` replaces it.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **signed in**.
3. In **Links**, click `/b`.
4. In **Links**, click `/c`.
5. Hold down the browser's **Back** button and choose the entry **2 places** back.
6. In **Commands**, type `/fail-replace-a` into the box and click **replace(value)**.
7. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Forward** button.
9. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty

### A16: Redirecting by show() on a page load

As E6, when arriving directly. The page shown in place should be recorded like any other.

1. Open a **new tab** (so that it has no history) and go to `/fail-show`.
2. **Check that:**
   - the address bar shows `/fail-show`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/fail-show` (`>` marks the current entry)
   - **Errors** is empty
3. In **Links**, click `/b`.
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/fail-show`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/fail-show  /b` (`>` marks the current entry)
   - **Errors** is empty

### A18: A page which redirects doesn't count as a URL change

Apps use `page-manager.url-changed` to record page views, so it should only fire for pages which are shown.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. Click **Clear log**.
3. In **Links**, click `/fail-replace-a`.
4. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **url-changed events** are `/a`
   - **Errors** is empty

### E15: A page which redirects on a page load doesn't count as a URL change

As A18, when arriving directly.

1. Open a **new tab** (so that it has no history) and go to `/fail-replace-a`.
2. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **url-changed events** are `/a`
   - **Errors** is empty

### E16: A page which redirects by navigate() doesn't count as a URL change

As A18.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. Click **Clear log**.
3. In **Links**, click `/fail-push`.
4. **Check that:**
   - the address bar shows `/forbidden`
   - **Visible pages** is only `forbidden`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **url-changed events** are `/forbidden`
   - **Errors** is empty

### A16-history: Redirecting by show() on a page load, with history

As A16, with entries before the page load.

1. Open a **new tab** (so that it has no history) and go to `/b`.
2. In the same tab, type `/fail-show` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
3. **Check that:**
   - the address bar shows `/fail-show`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/b  >/fail-show` (`>` marks the current entry)
   - **Errors** is empty
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b  /fail-show` (`>` marks the current entry)
   - **Errors** is empty

### A16-show: show() during the first page load

The page load hasn't finished, so isn't recorded yet. `show()` takes over from it, and its entry should be recorded with the page shown.

1. Do the following **quickly**, all within half a second, before the first has finished:
   - Open a **new tab** (so that it has no history) and go to `/slow-load`.
   - In **Commands**, type `/b` into the box and click **show(value)**.
2. Wait about 1.5 seconds.
3. **Check that:**
   - the address bar shows `/slow-load`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/slow-load` (`>` marks the current entry)
   - **Errors** is empty
4. In **Links**, click `/c`.
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/slow-load`
   - **Visible pages** is only `slow-load`, and that's the page you see
   - **Stack** is `>/slow-load  /c` (`>` marks the current entry)
   - **Errors** is empty

### A16-refresh: refresh() during the first page load

There's no entry to refresh yet, so the page load starts again.

1. Do the following **quickly**, all within half a second, before the first has finished:
   - Open a **new tab** (so that it has no history) and go to `/slow-load`.
   - Click **refresh()**.
2. Wait about 1.5 seconds.
3. **Check that:**
   - the address bar shows `/slow-load`
   - **Visible pages** is only `slow-load`, and that's the page you see
   - **Stack** is `>/slow-load` (`>` marks the current entry)
   - **Pages in DOM** has `"slow-load": 1`
   - **Errors** is empty

### A16-hash: Navigating to just a hash during the first page load

The hash goes with the URL in the address bar. As a navigation during the load, it takes the load's place.

1. Do the following **quickly**, all within half a second, before the first has finished:
   - Open a **new tab** (so that it has no history) and go to `/slow-load`.
   - In **Commands**, type `#one` into the box and click **navigate(value)**.
2. Wait about 1.5 seconds.
3. **Check that:**
   - the address bar shows `/slow-load#one`
   - **Visible pages** is only `slow-load`, and that's the page you see
   - **Stack** is `>/slow-load#one` (`>` marks the current entry)
   - **Params** includes `hash: "one"`
   - **Errors** is empty

### A16-link: A link during the first page load

As A16-hash. The link takes the load's place, as the page loading was never shown.

1. Do the following **quickly**, all within half a second, before the first has finished:
   - Open a **new tab** (so that it has no history) and go to `/slow-load`.
   - In **Links**, click `/b`.
2. Wait about 1.5 seconds.
3. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b` (`>` marks the current entry)
   - **Errors** is empty
4. Press the browser's **Reload** button (F5).
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b` (`>` marks the current entry)
   - **Errors** is empty

### E17: An error checking whether to interrupt shows the error page

`pageInterrupt` can fail, such as if checking whether someone is signed in does. It's an error like any other. In the test app, `/auth-down`'s check fails.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/auth-down`.
3. **Check that:**
   - the address bar shows `/auth-down`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `/a  >/auth-down` (`>` marks the current entry)
   - **Error** is `Sign-in service unavailable`
   - **Errors** is empty
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /auth-down` (`>` marks the current entry)
   - **Errors** is empty

### E18: An error checking whether to interrupt on a page load shows the error page

As E17, when arriving directly. The loading page mustn't be left up.

1. Open a **new tab** (so that it has no history) and go to `/auth-down`.
2. **Check that:**
   - the address bar shows `/auth-down`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `>/auth-down` (`>` marks the current entry)
   - **Error** is `Sign-in service unavailable`
   - **Errors** is empty

### E19: A page whose hide() fails can still be left

The page being shown is fine, so the navigation carries on. The error is logged to the console. In the test app, `/crash-hide` hides itself, then fails.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/crash-hide`.
3. In **Links**, click `/b`.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /crash-hide  >/b` (`>` marks the current entry)
   - **Errors** is empty

## Unsaved changes

A page's `beforeHide` can return a message, in which case the app asks whether to leave. Here it asks in a red dialog.

### U1: Following a link asks first, and can be confirmed

Nothing should change until it's confirmed.

1. Open a **new tab** (so that it has no history) and go to `/dirty`.
2. In **Links**, click `/b`.
3. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `>/dirty` (`>` marks the current entry)
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
4. In the red dialog, click **Leave**.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/dirty  >/b` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U2: Following a link can be cancelled

Nothing should have changed, and it should ask again next time.

1. Open a **new tab** (so that it has no history) and go to `/dirty`.
2. In **Links**, click `/b`.
3. In the red dialog, click **Stay**.
4. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `>/dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty
5. In **Links**, click `/b`.
6. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty

### U3: It doesn't ask if there's nothing to ask about

`beforeHide` returns nothing when there are no unsaved changes.

1. Open a **new tab** (so that it has no history) and go to `/dirty`.
2. In **Settings**, untick **unsaved changes**.
3. In **Links**, click `/b`.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/dirty  >/b` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `>/dirty  /b` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U4: Back asks first, and can be confirmed

The browser has already gone back by the time page manager knows, so it goes forward again while it asks.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/dirty`.
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/a  /b  >/dirty` (`>` marks the current entry)
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
6. In the red dialog, click **Leave**.
7. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U5: Back can be cancelled, then tried again

Cancelling should leave everything ready to ask again.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/dirty`.
4. Press the browser's **Back** button.
5. In the red dialog, click **Stay**.
6. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/a  /b  >/dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
9. In the red dialog, click **Leave**.
10. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U6: Back to the first page asks first

The first entry was made by the browser, so is a special case.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/dirty`.
3. Press the browser's **Back** button.
4. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
5. In the red dialog, click **Leave**.
6. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U7: Forward asks first, and can be confirmed

As U4, in the other direction.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, untick **unsaved changes**.
3. In **Links**, click `/dirty`.
4. In **Links**, click `/b`.
5. Press the browser's **Back** button.
6. In **Settings**, tick **unsaved changes**.
7. Press the browser's **Forward** button.
8. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/a  >/dirty  /b` (`>` marks the current entry)
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
9. In the red dialog, click **Leave**.
10. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /dirty  >/b` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U8: Forward can be cancelled

As U5, in the other direction.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, untick **unsaved changes**.
3. In **Links**, click `/dirty`.
4. In **Links**, click `/b`.
5. Press the browser's **Back** button.
6. In **Settings**, tick **unsaved changes**.
7. Press the browser's **Forward** button.
8. In the red dialog, click **Stay**.
9. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/a  >/dirty  /b` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### B1-confirm: Jumping back several entries can be confirmed

It should come all the way forward to ask, then go all the way to the entry you chose.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/dirty`.
5. Hold down the browser's **Back** button and choose the entry **2 places** back.
6. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
7. In the red dialog, click **Leave**.
8. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c  /dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### B1: Jumping back several entries can be cancelled

The browser has gone back several entries, so has to come forward by the same number.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/dirty`.
5. Hold down the browser's **Back** button and choose the entry **2 places** back.
6. In the red dialog, click **Stay**.
7. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/a  /b  /c  >/dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### A3-dirty: Forward from a replaced page with unsaved changes asks first

As A3. Asking depends on knowing the direction, in order to undo it.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Press the browser's **Back** button.
5. In **Commands**, type `/dirty` into the box and click **replace(value)**.
6. Press the browser's **Forward** button.
7. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/a  >/dirty  /c` (`>` marks the current entry)
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
8. In the red dialog, click **Leave**.
9. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /dirty  >/c` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U10: back() asks first

It should be just like the browser's button.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/dirty`.
3. Click **back()**.
4. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
5. In the red dialog, click **Leave**.
6. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U11: back(data, false) doesn't ask

For when the app already knows, such as having just saved.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/dirty`.
4. Click **back(data, false)**.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U12: It still asks, after a back(data, false) elsewhere

Not asking should only apply the once.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Click **back(data, false)**.
5. In **Links**, click `/dirty`.
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty

### U13: replace() asks first

It hides the page, so asks as `navigate()` does.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/dirty`.
3. In **Commands**, type `/b` into the box and click **replace(value)**.
4. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/a  >/dirty` (`>` marks the current entry)
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
5. In the red dialog, click **Leave**.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U21: replace(url, data, false) doesn't ask

As `navigate(url, data, false)`, for when the app already knows.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/dirty`.
3. In **Commands**, type `/b` into the box and click **replace(value, null, false)**.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U22: replace() can be cancelled

Nothing should change.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/dirty`.
3. In **Commands**, type `/b` into the box and click **replace(value)**.
4. In the red dialog, click **Stay**.
5. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/a  >/dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U23: show() asks first

It hides the page, so asks.

1. Open a **new tab** (so that it has no history) and go to `/dirty`.
2. In **Commands**, type `/b` into the box and click **show(value)**.
3. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
4. In the red dialog, click **Leave**.
5. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U24: refresh() doesn't ask

It updates the page, rather than leaving it.

1. Open a **new tab** (so that it has no history) and go to `/dirty`.
2. Click **refresh()**.
3. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - there is no red dialog
   - **Errors** is empty

### U25: Going to another URL for the same page doesn't ask

The page is updated rather than hidden, so nothing is lost. Such as a hash or a query.

1. Open a **new tab** (so that it has no history) and go to `/dirty`.
2. In **Commands**, type `#one` into the box and click **navigate(value)**.
3. **Check that:**
   - the address bar shows `/dirty#one`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/dirty  >/dirty#one` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty
4. In **Commands**, type `/dirty?x=1` into the box and click **replace(value)**.
5. **Check that:**
   - the address bar shows `/dirty?x=1`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - there is no red dialog
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `>/dirty  /dirty?x=1` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U26: Pressing Back again while it asks

It should keep asking the once, and stay where it is until answered.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/dirty`.
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/dirty`
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/a  /b  >/dirty` (`>` marks the current entry)
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
8. In the red dialog, click **Leave**.
9. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U27: Following a link to the goal asks first

Navigating to `goal` goes to another page, so asks as any navigation does, and doesn't use up the goal if cancelled.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/secure`.
3. In **Settings**, tick **signed in**.
4. In **Links**, click `/dirty`.
5. In **Commands**, type `goal` into the box and click **navigate(value)**.
6. In the red dialog, click **Stay**.
7. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - there is no red dialog
   - **Errors** is empty
8. In **Commands**, type `goal` into the box and click **navigate(value)**.
9. In the red dialog, click **Leave**.
10. **Check that:**
   - the address bar shows `/secure`
   - **Visible pages** is only `secure`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - there is no red dialog
   - **Errors** is empty

### U14: Going from one page with unsaved changes to another

Each should ask for itself.

1. Open a **new tab** (so that it has no history) and go to `/dirty`.
2. In **Links**, click `/dirty2`.
3. In the red dialog, click **Leave**.
4. **Check that:**
   - the address bar shows `/dirty2`
   - **Visible pages** is only `dirty2`, and that's the page you see
   - **Stack** is `/dirty  >/dirty2` (`>` marks the current entry)
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/dirty2`
   - **Visible pages** is only `dirty2`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty2?"
   - **Errors** is empty
7. In the red dialog, click **Leave**.
8. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `>/dirty  /dirty2` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### U15: It asks after a reload

The page is made afresh, so needs finding again.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Settings**, untick **unsaved changes**.
4. In **Links**, click `/dirty`.
5. Press the browser's **Reload** button (F5).
6. In **Settings**, tick **unsaved changes**.
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
9. In the red dialog, click **Leave**.
10. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### A15: The browser asks before leaving the site

Leaving the app altogether, or closing the tab, can only be interrupted by the browser's own prompt.

1. Open a **new tab** (so that it has no history) and go to `/dirty`.
2. Click anywhere in the page (browsers only prompt after some interaction), then type `about:blank` in the address bar and press Enter. If the browser asks whether to leave, choose to **stay**.
3. **Check that:**
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - the browser showed its own "Leave site?" prompt once
   - **Errors** is empty

### U16: The browser doesn't ask if there's nothing to ask about

Being asked unnecessarily is annoying.

1. Open a **new tab** (so that it has no history) and go to `/dirty`.
2. In **Settings**, untick **unsaved changes**.
3. Press the browser's **Reload** button (F5).
4. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - the browser showed its own "Leave site?" prompt zero times
   - **Errors** is empty

### U17: The browser asks before leaving the site after a redirect on loading

The prompt is for whichever page is showing, however it was reached.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In the same tab, type `/fail-replace-a` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
4. In **Links**, click `/dirty`.
5. Click anywhere in the page (browsers only prompt after some interaction), then type `about:blank` in the address bar and press Enter. If the browser asks whether to leave, choose to **stay**.
6. **Check that:**
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - the browser showed its own "Leave site?" prompt once
   - **Errors** is empty

### U18: The browser asks before leaving the site after the first page failed

As U17, where the app started on its error page.

1. Open a **new tab** (so that it has no history) and go to `/crash`.
2. In **Links**, click `/dirty`.
3. Click anywhere in the page (browsers only prompt after some interaction), then type `about:blank` in the address bar and press Enter. If the browser asks whether to leave, choose to **stay**.
4. **Check that:**
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - the browser showed its own "Leave site?" prompt once
   - **Errors** is empty

### U19: The browser asks before leaving the site after a reload

The page has been loaded afresh, so its current state is what counts.

1. Open a **new tab** (so that it has no history) and go to `/dirty`.
2. In **Settings**, untick **unsaved changes**.
3. Press the browser's **Reload** button (F5).
4. In **Settings**, tick **unsaved changes**.
5. Click anywhere in the page (browsers only prompt after some interaction), then type `about:blank` in the address bar and press Enter. If the browser asks whether to leave, choose to **stay**.
6. **Check that:**
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - the browser showed its own "Leave site?" prompt once
   - **Errors** is empty

### U20: Leaving the site doesn't open the app's own dialog

The page is going, so there's nobody to answer it. Only the browser's prompt is possible.

1. Open a **new tab** (so that it has no history) and go to `/dirty`.
2. Click anywhere in the page (browsers only prompt after some interaction), then type `about:blank` in the address bar and press Enter. If the browser asks whether to leave, choose to **stay**.
3. **Check that:**
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - there is no red dialog
   - the browser showed its own "Leave site?" prompt once
   - **Errors** is empty

### U28: Two quick links from a page with unsaved changes ask once

Whichever is confirmed, the address bar and page should agree, with no second dialog.

1. Open a **new tab** (so that it has no history) and go to `/dirty`.
2. Do the following **quickly**, all within half a second, before the first has finished:
   - In **Links**, click `/a`.
   - In **Links**, click `/b`.
3. **Check that:**
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
4. In the red dialog, click **Leave**.
5. Wait about 0.5 seconds.
6. **Check that:**
   - the **Stack** entry marked `>` is the same as the address bar
   - there's exactly one page in **Visible pages**, and it's the one named in the address bar
   - there is no red dialog
   - **Errors** is empty

### U29: A page whose beforeHide() fails can still be left

The error is logged, and taken to mean there's nothing to ask about, rather than the page never being able to be left. In the test app, `/crash-ask`'s beforeHide() fails.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/crash-ask`.
3. In **Links**, click `/b`.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /crash-ask  >/b` (`>` marks the current entry)
   - **Errors** is empty
5. Press the browser's **Back** button.
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /crash-ask  /b` (`>` marks the current entry)
   - **Errors** is empty

### U30: If asking fails, it stays

The app's dialog can fail. That's taken as an answer to stay, as the safer choice, and the error logged.

1. Open a **new tab** (so that it has no history) and go to `/dirty`.
2. In **Settings**, tick **asking about unsaved changes fails**.
3. In **Links**, click `/b`.
4. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `>/dirty` (`>` marks the current entry)
   - **Errors** is empty

### U31: If asking fails on Back, it stays, and asks next time

As U30. Back moved the browser, so it moves back again, and is ready to ask again.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/dirty`.
3. In **Settings**, tick **asking about unsaved changes fails**.
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/a  >/dirty` (`>` marks the current entry)
   - **Errors** is empty
6. In **Settings**, untick **asking about unsaved changes fails**.
7. Press the browser's **Back** button.
8. **Check that:**
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
9. In the red dialog, click **Leave**.
10. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - there is no red dialog
   - **Errors** is empty

### U32: Data passed to a cancelled back() isn't kept for later

It was for the move which was cancelled. In the test app, **back()** passes `{ some: 'from back' }`.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/dirty`.
4. Click **back()**.
5. In the red dialog, click **Stay**.
6. In **Settings**, untick **unsaved changes**.
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `null`
   - **Errors** is empty

## Signing in

`pageInterrupt` can show another page instead of the one requested, such as to sign in. Afterwards, navigating to `goal` goes to the page originally requested. In the test app, `/secure` needs you to be signed in, and the sign-in page's button navigates to `goal`, or `/c` if there isn't one.

### G1: Being interrupted, then signing in

The whole URL originally requested should be remembered.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/secure?x=1#one` into the box and click **navigate(value)**.
3. **Check that:**
   - the address bar shows `/sign-in`
   - **Visible pages** is only `sign-in`, and that's the page you see
   - **Stack** is `/a  >/sign-in` (`>` marks the current entry)
   - **Errors** is empty
4. On the sign-in page, click **Sign in**.
5. **Check that:**
   - the address bar shows `/secure?x=1#one`
   - **Visible pages** is only `secure`, and that's the page you see
   - **Stack** is `/a  /sign-in  >/secure?x=1#one` (`>` marks the current entry)
   - **Params** includes `x: "1"`, `hash: "one"`
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/sign-in`
   - **Visible pages** is only `sign-in`, and that's the page you see
   - **Stack** is `/a  >/sign-in  /secure?x=1#one` (`>` marks the current entry)
   - **Errors** is empty

### G2: Not being interrupted when signed in

It should go straight there.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **signed in**.
3. In **Links**, click `/secure`.
4. **Check that:**
   - the address bar shows `/secure`
   - **Visible pages** is only `secure`, and that's the page you see
   - **Stack** is `/a  >/secure` (`>` marks the current entry)
   - **Errors** is empty

### G3: Signing in without being interrupted goes to the fallback

There's no goal if you went to sign in of your own accord.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/sign-in`.
3. On the sign-in page, click **Sign in**.
4. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /sign-in  >/c` (`>` marks the current entry)
   - **Errors** is empty

### G4: A goal is only used once

Signing in again later shouldn't return to an old goal.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/secure`.
3. On the sign-in page, click **Sign in**.
4. **Check that:**
   - the address bar shows `/secure`
   - **Visible pages** is only `secure`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty
5. In **Links**, click `/sign-in`.
6. On the sign-in page, click **Sign in**.
7. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty

### G5: Being interrupted on a page load

The requested URL stays in the address bar, but the sign-in page is what's in the stack.

1. Open a **new tab** (so that it has no history) and go to `/secure`.
2. **Check that:**
   - the address bar shows `/secure`
   - **Visible pages** is only `sign-in`, and that's the page you see
   - the **Stack** entry marked `>` is `/sign-in`
   - **Errors** is empty
3. On the sign-in page, click **Sign in**.
4. **Check that:**
   - the address bar shows `/secure`
   - **Visible pages** is only `secure`, and that's the page you see
   - **Stack** is `/sign-in  >/secure` (`>` marks the current entry)
   - **Errors** is empty

### A12: Back after being interrupted on a page load and signing in

It should go back to the entry for the sign-in page, even though both have the same URL.

1. Open a **new tab** (so that it has no history) and go to `/secure`.
2. On the sign-in page, click **Sign in**.
3. Press the browser's **Back** button.
4. **Check that:**
   - the address bar shows `/secure`
   - **Visible pages** is only `sign-in`, and that's the page you see
   - **Stack** is `>/sign-in  /secure` (`>` marks the current entry)
   - **Errors** is empty

### G6: Being interrupted by going back

Such as having signed out since. The entry stays, but the sign-in page is shown.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **signed in**.
3. In **Links**, click `/secure`.
4. In **Links**, click `/b`.
5. In **Settings**, untick **signed in**.
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/secure`
   - **Visible pages** is only `sign-in`, and that's the page you see
   - **Stack** is `/a  >/secure  /b` (`>` marks the current entry)
   - **Errors** is empty

### G7: Navigating on after being interrupted by going back

The sign-in page is the one to hide.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **signed in**.
3. In **Links**, click `/secure`.
4. In **Links**, click `/b`.
5. In **Settings**, untick **signed in**.
6. Press the browser's **Back** button.
7. In **Links**, click `/c`.
8. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /secure  >/c` (`>` marks the current entry)
   - **Errors** is empty

### G8: Reloading when interrupted on a page load

You might reload the sign-in page before using it. It shouldn't add another entry.

1. Open a **new tab** (so that it has no history) and go to `/secure`.
2. Press the browser's **Reload** button (F5).
3. **Check that:**
   - the address bar shows `/secure`
   - **Visible pages** is only `sign-in`, and that's the page you see
   - **Stack** is `>/sign-in` (`>` marks the current entry)
   - **Errors** is empty
4. On the sign-in page, click **Sign in**.
5. **Check that:**
   - the address bar shows `/secure`
   - **Visible pages** is only `secure`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty

### G9: Data passed to navigate() reaches the goal

The page was asked for with data, so it should get it once you've signed in, just as it would have without being interrupted. The sign-in page doesn't get it, as it wasn't meant for it.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/secure` into the box and click **navigate(value, { some: 'data' })**.
3. **Check that:**
   - the address bar shows `/sign-in`
   - **Visible pages** is only `sign-in`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `null`
   - **Errors** is empty
4. On the sign-in page, click **Sign in**.
5. **Check that:**
   - the address bar shows `/secure`
   - **Visible pages** is only `secure`, and that's the page you see
   - **Stack** is `/a  /sign-in  >/secure` (`>` marks the current entry)
   - **Data (some)** is `data`
   - **Errors** is empty

### G10: The goal keeps its data when returned to

Data is kept with the history entry, so going back and forward to the goal gives it the same data, as for any other entry.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/secure?x=1` into the box and click **navigate(value, { some: 'data' })**.
3. On the sign-in page, click **Sign in**.
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/sign-in`
   - **Visible pages** is only `sign-in`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty
6. Press the browser's **Forward** button.
7. **Check that:**
   - the address bar shows `/secure?x=1`
   - **Visible pages** is only `secure`, and that's the page you see
   - **Stack** is `/a  /sign-in  >/secure?x=1` (`>` marks the current entry)
   - **Params** includes `x: "1"`
   - **Data (some)** is `data`
   - **Errors** is empty

### G11: Data passed to navigate() without being interrupted

For comparison with G9.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **signed in**.
3. In **Commands**, type `/secure` into the box and click **navigate(value, { some: 'data' })**.
4. **Check that:**
   - the address bar shows `/secure`
   - **Visible pages** is only `secure`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `data`
   - **Errors** is empty
5. In **Links**, click `/b`.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `null`
   - **Errors** is empty

### G12: An interrupt which sends a page to itself shows the error page

Such as a misconfigured app requiring signing in to see the sign-in page. Rather than going round forever, it gives up after 10 interrupts. In the test app, `/auth-loop` interrupts to itself.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/auth-loop`.
3. **Check that:**
   - the address bar shows `/auth-loop`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `/a  >/auth-loop` (`>` marks the current entry)
   - **Error** is `Too many interrupts, ending at '/auth-loop'`
   - **Errors** is empty

### G13: An interrupt which sends a page to itself, on a page load

As G12, when arriving directly.

1. Open a **new tab** (so that it has no history) and go to `/auth-loop`.
2. **Check that:**
   - the address bar shows `/auth-loop`
   - **Visible pages** is only `error`, and that's the page you see
   - **Stack** is `>/auth-loop` (`>` marks the current entry)
   - **Errors** is empty

## Removing history

History can forget entries, such as the steps of a wizard once it's finished. `navigate(url, data, { removeHistory })` does so while going to the next page, and `removeHistory()` while staying on the current one. The browser can't remove entries, so Page Manager goes back to the last entry it keeps, and adds the rest again. In the test app, **removeHistory(value)** removes entries whose path starts with the value, and **navigate('/done', removing /wizard/ entries)** finishes the wizard.

### X1: Removing an entry from the middle

You should stay on the current page, and going back should miss out what was removed.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/d`.
5. In **Commands**, type `/c` into the box and click **removeHistory(value)**.
6. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /b  >/d` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /d` (`>` marks the current entry)
   - **Errors** is empty
9. Press the browser's **Back** button.
10. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /d` (`>` marks the current entry)
   - **Errors** is empty
11. Hold down the browser's **Forward** button and choose the entry **2 places** forward.
12. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /b  >/d` (`>` marks the current entry)
   - **Errors** is empty

### X2: Removing several entries

As for a wizard of several steps.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/item/1`.
3. In **Links**, click `/item/2`.
4. In **Links**, click `/b`.
5. In **Commands**, type `/item` into the box and click **removeHistory(value)**.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b` (`>` marks the current entry)
   - **Errors** is empty

### X3: Removing the first entry

The first entry is replaced by the one after it.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Commands**, type `/a` into the box and click **removeHistory(value)**.
5. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/b  >/c` (`>` marks the current entry)
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b  /c` (`>` marks the current entry)
   - **Errors** is empty

### X4: Removing nothing

If nothing matches, nothing should happen.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **Clear log**.
4. In **Commands**, type `/zzz` into the box and click **removeHistory(value)**.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - **Log** is empty
   - **url-changed events** are empty
   - **Errors** is empty

### X5: Navigating after removing history

Everything should carry on as normal.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/d`.
5. In **Commands**, type `/c` into the box and click **removeHistory(value)**.
6. In **Links**, click `/item/1`.
7. **Check that:**
   - the address bar shows `/item/1`
   - **Visible pages** is only `item`, and that's the page you see
   - **Stack** is `/a  /b  /d  >/item/1` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /b  >/d  /item/1` (`>` marks the current entry)
   - **Errors** is empty

### X6: Removing all but the current entry

You should stay where you are, with nothing behind. See B5-remove for what's left ahead.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Click **removeHistory(all but current)**.
5. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Errors** is empty

### B5-remove: Removing all but the current entry leaves a copy of it ahead

The first entry can only be replaced, and the entries after it only discarded by adding one, so a copy of the current entry is left ahead. It's the same page, so going forward to it only updates the page.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **removeHistory(all but current)**.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b  /b` (`>` marks the current entry)
   - **Errors** is empty
5. Press the browser's **Forward** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/b  >/b` (`>` marks the current entry)
   - **Errors** is empty

### B3: Removing an entry ahead, when at the first

There's nowhere to go back to, as you're already at the first entry.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Press the browser's **Back** button.
4. In **Commands**, type `/b` into the box and click **removeHistory(value)**.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /a` (`>` marks the current entry)
   - the test app is still there (you haven't left it)
   - **Errors** is empty

### B4: Removing an entry when not at the end

You should stay on the current page, with the entries ahead still there.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/d`.
5. Press the browser's **Back** button.
6. In **Commands**, type `/b` into the box and click **removeHistory(value)**.
7. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  >/c  /d` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Forward** button.
9. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /c  >/d` (`>` marks the current entry)
   - **Errors** is empty

### X7: Removing history from a page with unsaved changes doesn't ask

You aren't leaving the page, so there's nothing to ask about.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/dirty`.
5. In **Commands**, type `/c` into the box and click **removeHistory(value)**.
6. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/a  /b  >/dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### B2: Going back from a page with unsaved changes, having removed history

It should ask, then go back by one entry.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/dirty`.
5. In **Commands**, type `/c` into the box and click **removeHistory(value)**.
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
8. In the red dialog, click **Leave**.
9. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### A5-remove: Removing history after a reload

After a reload the stack is restored, but the pages of earlier entries haven't been made yet.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/d`.
5. Press the browser's **Reload** button (F5).
6. In **Commands**, type `/c` into the box and click **removeHistory(value)**.
7. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - the tab's title is "Page d"
   - **Stack** is `/a  /b  >/d` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the tab's title is "Page b"
   - **Stack** is `/a  >/b  /d` (`>` marks the current entry)
   - **Errors** is empty
10. Press the browser's **Back** button.
11. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /d` (`>` marks the current entry)
   - **Errors** is empty
12. Hold down the browser's **Forward** button and choose the entry **2 places** forward.
13. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /b  >/d` (`>` marks the current entry)
   - **Errors** is empty

### X8: The title is the current page's after removing history

Removing history adds entries for several pages, but you stay on the current one, so the tab's title should be its.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/d`.
5. In **Commands**, type `/b` into the box and click **removeHistory(value)**.
6. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - the tab's title is "Page d"
   - **Stack** is `/a  /c  >/d` (`>` marks the current entry)
   - **Errors** is empty

### X9: Removing history doesn't count as URL changes

Page Manager re-adds entries to rewrite history, but you stay on the same page, so nothing should look like a page view.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/d`.
5. Click **Clear log**.
6. In **Commands**, type `/c` into the box and click **removeHistory(value)**.
7. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /b  >/d` (`>` marks the current entry)
   - **Log** is empty
   - **url-changed events** are empty
   - **Errors** is empty

### X10: Collapsing entries counts as one URL change

Replacing with the previous entry's URL rewrites history, but it's one navigation.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Click **Clear log**.
5. In **Commands**, type `/b` into the box and click **replace(value)**.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - **url-changed events** are `/b`
   - **Errors** is empty

### W1: Finishing a wizard removes its steps

The main use: once a wizard is finished, going back from its result should return to before the wizard, not through its steps.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/wizard/1`.
3. In **Links**, click `/wizard/2`.
4. In **Links**, click `/wizard/3`.
5. Click **Clear log**.
6. Click **navigate('/done', removing /wizard/ entries)**.
7. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `/a  >/done` (`>` marks the current entry)
   - **url-changed events** are `/done`
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /done` (`>` marks the current entry)
   - **Errors** is empty
10. Press the browser's **Forward** button.
11. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `/a  >/done` (`>` marks the current entry)
   - **Errors** is empty

### W2: Finishing a wizard keeps the entries before it

Only the steps are removed.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/wizard/1`.
4. In **Links**, click `/wizard/2`.
5. Click **navigate('/done', removing /wizard/ entries)**.
6. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `/a  /b  >/done` (`>` marks the current entry)
   - **Errors** is empty
7. Hold down the browser's **Back** button and choose the entry **2 places** back.
8. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /done` (`>` marks the current entry)
   - **Errors** is empty

### W3: Finishing a wizard which started on the first page loaded

Such as one opened from a link in an email. The first entry can only be replaced, so the result takes its place, and a copy of the result is left ahead, as nothing else can be.

1. Open a **new tab** (so that it has no history) and go to `/wizard/1`.
2. In **Links**, click `/wizard/2`.
3. In **Links**, click `/wizard/3`.
4. Click **navigate('/done', removing /wizard/ entries)**.
5. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `>/done  /done` (`>` marks the current entry)
   - **Errors** is empty
6. Press the browser's **Forward** button.
7. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `/done  >/done` (`>` marks the current entry)
   - **Errors** is empty

### W4: Finishing a wizard after a reload

The pages of the earlier steps haven't been made since the reload.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/wizard/1`.
3. In **Links**, click `/wizard/2`.
4. Press the browser's **Reload** button (F5).
5. Click **navigate('/done', removing /wizard/ entries)**.
6. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `/a  >/done` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /done` (`>` marks the current entry)
   - **Errors** is empty

### W5: Finishing a wizard from a step that isn't the last visited

Having gone back a step, the steps ahead are discarded too, as with any navigation.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/wizard/1`.
3. In **Links**, click `/wizard/2`.
4. In **Links**, click `/wizard/3`.
5. Press the browser's **Back** button.
6. Click **navigate('/done', removing /wizard/ entries)**.
7. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `/a  >/done` (`>` marks the current entry)
   - **Errors** is empty

### W6: Finishing a wizard with nothing to remove

It's an ordinary navigation.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. Click **navigate('/done', removing /wizard/ entries)**.
3. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `/a  >/done` (`>` marks the current entry)
   - **Errors** is empty

### W7: Finishing a wizard from a step with unsaved changes asks first

As any navigation. Nothing is removed if cancelled.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/wizard/1`.
3. In **Links**, click `/dirty`.
4. Click **navigate('/done', removing /wizard/ entries)**.
5. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/a  /wizard/1  >/dirty` (`>` marks the current entry)
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
6. In the red dialog, click **Stay**.
7. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - **Stack** is `/a  /wizard/1  >/dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty
8. Click **navigate('/done', removing /wizard/ entries)**.
9. In the red dialog, click **Leave**.
10. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `/a  /dirty  >/done` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### B14: Finishing a wizard whose first step was loaded by typing its address

The entry to go back to was made by an earlier page load, so going back to it loads that page, which ends whatever Page Manager was doing. It carries on once that page has loaded.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In the same tab, type `/wizard/1` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
3. In **Links**, click `/wizard/2`.
4. Click **navigate('/done', removing /wizard/ entries)**.
5. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `/a  >/done` (`>` marks the current entry)
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /done` (`>` marks the current entry)
   - **Errors** is empty

### W8: Finishing a wizard, every step of which is removed, across page loads

As W3 and B14 together: the first entry is replaced, after going back to it loads its page.

1. Open a **new tab** (so that it has no history) and go to `/wizard/1`.
2. In the same tab, type `/wizard/2` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
3. In **Links**, click `/wizard/3`.
4. Click **navigate('/done', removing /wizard/ entries)**.
5. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `>/done  /done` (`>` marks the current entry)
   - **Errors** is empty

### X11: Removing history across page loads

As B14, staying on the current page.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In the same tab, type `/b` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
3. In **Links**, click `/c`.
4. In **Commands**, type `/b` into the box and click **removeHistory(value)**.
5. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  >/c` (`>` marks the current entry)
   - **Errors** is empty
6. Press the browser's **Back** button.
7. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /c` (`>` marks the current entry)
   - **Errors** is empty

### X12: Removing history never goes back past another site

Having visited another site, its entries are in the browser's history between the app's. Going back past them would load an earlier page of the app, which may not be able to carry on, and might leave the app on the other site. So entries before another site's are kept.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In the same tab, type `https://example.com` in the address bar and press Enter, to visit another site.
3. In the same tab, type `/c` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
4. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  >/c` (`>` marks the current entry)
   - **Errors** is empty
5. In **Commands**, type `/a` into the box and click **removeHistory(value)**.
6. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  >/c` (`>` marks the current entry)
   - the test app is still there (you haven't left it)
   - **Errors** is empty

### X13: Finishing a wizard after visiting another site part way through

As X12. The steps after the other site are removed, and the first of those can only be replaced, so a copy of the result is left ahead. The step before the other site is out of reach, so is kept.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/wizard/1`.
4. In the same tab, type `https://example.com` in the address bar and press Enter, to visit another site.
5. In the same tab, type `/wizard/2` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
6. In **Links**, click `/wizard/3`.
7. Click **navigate('/done', removing /wizard/ entries)**.
8. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `/a  /b  /wizard/1  >/done  /done` (`>` marks the current entry)
   - the test app is still there (you haven't left it)
   - **Errors** is empty

### X14: Finishing a wizard which started after visiting another site

As X13, with the whole wizard after the other site, and a page of the app before it.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In the same tab, type `https://example.com` in the address bar and press Enter, to visit another site.
3. In the same tab, type `/b` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
4. In **Links**, click `/wizard/1`.
5. In **Links**, click `/wizard/2`.
6. Click **navigate('/done', removing /wizard/ entries)**.
7. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `/a  /b  >/done` (`>` marks the current entry)
   - the test app is still there (you haven't left it)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /done` (`>` marks the current entry)
   - **Errors** is empty

### X15: Replacing with the URL of an entry before another site

As X12. The previous entry is out of reach, so the two aren't collapsed: it's an ordinary replace.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In the same tab, type `https://example.com` in the address bar and press Enter, to visit another site.
3. In the same tab, type `/b` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
4. In **Commands**, type `/a` into the box and click **replace(value)**.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `/a  >/a` (`>` marks the current entry)
   - the test app is still there (you haven't left it)
   - **Errors** is empty

### X16: Removing history twice at once

Each removal is done in turn, so neither is lost.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/d`.
5. Open the browser's developer tools, and in the **Console** run:
 
    ```js
    fixture.pageManager.removeHistory(entry => entry.data.route.path == '/b');
    fixture.pageManager.removeHistory(entry => entry.data.route.path == '/c');
    ```
6. Wait about 1.5 seconds.
7. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  >/d` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /d` (`>` marks the current entry)
   - **Errors** is empty

### X17: Navigating while history is being removed

The navigation waits for the removal, rather than adding an entry part way through it.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/d`.
5. Open the browser's developer tools, and in the **Console** run:
 
    ```js
    fixture.pageManager.removeHistory(entry => entry.data.route.path == '/b');
    fixture.pageManager.navigate('/item/1');
    ```
6. Wait about 1.5 seconds.
7. **Check that:**
   - the address bar shows `/item/1`
   - **Visible pages** is only `item`, and that's the page you see
   - **Stack** is `/a  /c  /d  >/item/1` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /c  >/d  /item/1` (`>` marks the current entry)
   - **Errors** is empty

### X18: Removing history straight after going back

The removal is relative to where you are once back.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/d`.
5. Do the following **quickly**, all within half a second, before the first has finished:
   - Press the browser's **Back** button.
   - In **Commands**, type `/b` into the box and click **removeHistory(value)**.
6. Wait about 2 seconds.
7. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  >/c  /d` (`>` marks the current entry)
   - **Errors** is empty

### X19: Removing history while asking about unsaved changes

The removal happens, and confirming then goes back as asked, to the entry now before the page.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. In **Links**, click `/dirty`.
5. Press the browser's **Back** button.
6. **Check that:**
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
7. In **Commands**, type `/b` into the box and click **removeHistory(value)**.
8. In the red dialog, click **Leave**.
9. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  >/c  /dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### B17: Removing history before the first page has been shown

An app might call `removeHistory()` while starting up. There's nothing to remove yet, so nothing should happen.

1. Open a **new tab** and go to `/slow-load`. While it's loading, before the page appears, open the developer tools and in the **Console** run:
 
    ```js
    fixture.pageManager.removeHistory(() => false)
    ```
2. **Check that:**
   - the address bar shows `/slow-load`
   - **Visible pages** is only `slow-load`, and that's the page you see
   - **Stack** is `>/slow-load` (`>` marks the current entry)
   - **Errors** is empty

## Doing things in quick succession

Pages can take a while to load and hide, and people don't wait. Whatever happens, you should end up with the right page, and only that one. The `slow` pages take 0.8 seconds to hide or load, to give you time.

### A4: Two quick presses of Back

Probably the commonest case.

1. Open a **new tab** (so that it has no history) and go to `/slow1`.
2. In **Links**, click `/slow2`.
3. In **Links**, click `/slow3`.
4. Do the following **quickly**, all within half a second, before the first has finished:
   - Press the browser's **Back** button.
   - Press the browser's **Back** button.
5. Wait about 2 seconds.
6. **Check that:**
   - the address bar shows `/slow1`
   - **Visible pages** is only `slow1`, and that's the page you see
   - **Stack** is `>/slow1  /slow2  /slow3` (`>` marks the current entry)
   - **Errors** is empty

### A4-forward: Two quick presses of Forward

As A4, in the other direction.

1. Open a **new tab** (so that it has no history) and go to `/slow1`.
2. In **Links**, click `/slow2`.
3. In **Links**, click `/slow3`.
4. Hold down the browser's **Back** button and choose the entry **2 places** back.
5. Do the following **quickly**, all within half a second, before the first has finished:
   - Press the browser's **Forward** button.
   - Press the browser's **Forward** button.
6. Wait about 2 seconds.
7. **Check that:**
   - the address bar shows `/slow3`
   - **Visible pages** is only `slow3`, and that's the page you see
   - **Stack** is `/slow1  /slow2  >/slow3` (`>` marks the current entry)
   - **Errors** is empty

### A4-back-forward: Back then quickly Forward

Such as changing your mind. You should end up where you started.

1. Open a **new tab** (so that it has no history) and go to `/slow1`.
2. In **Links**, click `/slow2`.
3. In **Links**, click `/slow3`.
4. Press the browser's **Back** button.
5. Do the following **quickly**, all within half a second, before the first has finished:
   - Press the browser's **Back** button.
   - Press the browser's **Forward** button.
6. Wait about 2 seconds.
7. **Check that:**
   - the address bar shows `/slow2`
   - **Visible pages** is only `slow2`, and that's the page you see
   - **Stack** is `/slow1  >/slow2  /slow3` (`>` marks the current entry)
   - **Errors** is empty

### A4-links: Two different links in quick succession

The last one clicked should be the one shown.

1. Open a **new tab** (so that it has no history) and go to `/slow1`.
2. Do the following **quickly**, all within half a second, before the first has finished:
   - In **Links**, click `/slow2`.
   - In **Links**, click `/slow3`.
3. Wait about 2 seconds.
4. **Check that:**
   - the address bar shows `/slow3`
   - **Visible pages** is only `slow3`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty

### A4-same: The same link twice in quick succession

A double click, on a page which hasn't been loaded before. It should only be made once.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. Do the following **quickly**, all within half a second, before the first has finished:
   - In **Links**, click `/slow-load`.
   - In **Links**, click `/slow-load`.
3. Wait about 2 seconds.
4. **Check that:**
   - the address bar shows `/slow-load`
   - **Visible pages** is only `slow-load`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Pages in DOM** has `"slow-load": 1`
   - **Markup loads** has `"slow-load": 1`
   - **Errors** is empty

### A4-link-back: A link then quickly Back

Whether or not the link counts, the address bar and page should agree.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/slow1`.
3. Do the following **quickly**, all within half a second, before the first has finished:
   - In **Links**, click `/b`.
   - Press the browser's **Back** button.
4. Wait about 2 seconds.
5. **Check that:**
   - the **Stack** entry marked `>` is the same as the address bar
   - there's exactly one page in **Visible pages**, and it's the one named in the address bar
   - **Errors** is empty

### A4-back-link: Back then quickly a link

The link was last, so should be the one shown.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/slow1`.
3. In **Links**, click `/slow2`.
4. Do the following **quickly**, all within half a second, before the first has finished:
   - Press the browser's **Back** button.
   - In **Links**, click `/c`.
5. Wait about 2 seconds.
6. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /slow1  >/c` (`>` marks the current entry)
   - **Errors** is empty

### A4-leave: A slow page, left before it has loaded

It shouldn't appear once it does load.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. Do the following **quickly**, all within half a second, before the first has finished:
   - In **Links**, click `/slow-load`.
   - In **Links**, click `/b`.
3. Wait about 2 seconds.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty

### A4-replace: Two quick replaces

Such as changing a filter twice. The last should be the one shown.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/filters`.
3. Do the following **quickly**, all within half a second, before the first has finished:
   - In **Commands**, type `/filters?show=1` into the box and click **replace(value)**.
   - In **Commands**, type `/filters?show=2` into the box and click **replace(value)**.
4. **Check that:**
   - the address bar shows `/filters?show=2`
   - **Visible pages** is only `filters`, and that's the page you see
   - **Stack** is `/a  >/filters?show=2` (`>` marks the current entry)
   - **Params** includes `show: "2"`
   - **Errors** is empty

### O1: Reloading part way through a navigation

Reloading abandons whatever was happening. The address bar and page should agree.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/slow1`.
3. Do the following **quickly**, all within half a second, before the first has finished:
   - In **Links**, click `/b`.
   - Press the browser's **Reload** button (F5).
4. Wait about 1 seconds.
5. **Check that:**
   - the **Stack** entry marked `>` is the same as the address bar
   - there's exactly one page in **Visible pages**, and it's the one named in the address bar
   - **Errors** is empty

### O2: Only the last of two quick links counts as a URL change

Apps record page views from `page-manager.url-changed`, so it should only fire for the page which is shown.

1. Open a **new tab** (so that it has no history) and go to `/slow1`.
2. Click **Clear log**.
3. Do the following **quickly**, all within half a second, before the first has finished:
   - In **Links**, click `/slow2`.
   - In **Links**, click `/slow3`.
4. Wait about 2 seconds.
5. **Check that:**
   - the address bar shows `/slow3`
   - **Visible pages** is only `slow3`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **url-changed events** are `/slow3`
   - **Errors** is empty

### O3: A link, Back and another link in quick succession

However they overlap, the address bar and page should agree.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/slow1`.
3. Do the following **quickly**, all within half a second, before the first has finished:
   - In **Links**, click `/slow-load`.
   - Press the browser's **Back** button.
   - In **Links**, click `/c`.
4. Wait about 2.5 seconds.
5. **Check that:**
   - the **Stack** entry marked `>` is the same as the address bar
   - there's exactly one page in **Visible pages**, and it's the one named in the address bar
   - **Errors** is empty

### B16: Many navigations in quick succession

Each navigation which starts before the last has finished takes over from it, and after 10 in a row Page Manager assumes a page is redirecting in circles. Navigations started by people, rather than by pages redirecting, shouldn't count.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. Open the browser's developer tools, and in the **Console** run:
 
    ```js
    for (let i = 0; i < 12; i++) {
      fixture.pageManager.navigate('/slow-load?i=' + i);
      await new Promise(r => setTimeout(r, 30));
    }
    ```
3. Wait about 3 seconds.
4. **Check that:**
   - the address bar shows `/slow-load?i=11`
   - **Visible pages** is only `slow-load`, and that's the page you see
   - **Stack** is `/a  >/slow-load?i=11` (`>` marks the current entry)
   - **Errors** is empty

### O4: Many quick clicks, while pages are showing

As B16, where each click comes while the last page's `show()` is running. A page redirecting from `show()` would start a navigation then too, but these are started by a person, which Page Manager can tell, so don't count. In the test app, `/slow-show` takes 0.8s to show.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/slow-show` 12 times, about 5 times a second.
3. Wait about 1.5 seconds.
4. **Check that:**
   - the address bar shows `/slow-show`
   - **Visible pages** is only `slow-show`, and that's the page you see
   - **Stack** is `/a  >/slow-show` (`>` marks the current entry)
   - **Errors** is empty

## Caching

Pages are kept once made. By default there's one for each path, or with `cacheMarkupBy: 'route'` one for each route. Markup is only loaded once for each route.

### C1: Cached by path, each path has its own page

The pages are separate, so each can keep its own contents.

1. Open a **new tab** (so that it has no history) and go to `/item/1`.
2. In **Links**, click `/item/2`.
3. **Check that:**
   - the address bar shows `/item/2`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Booted** says `booted for /item/2`
   - **Pages in DOM** has `"item": 2`
   - **Markup loads** has `"item": 1`
   - **Errors** is empty
4. Click **Clear log**.
5. In **Links**, click `/item/1`.
6. **Check that:**
   - the address bar shows `/item/1`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Booted** says `booted for /item/1`
   - **Log** is `hide item`, `show item (push)`
   - **Pages in DOM** has `"item": 2`
   - **Errors** is empty

### C2: Cached by path, the query and hash don't matter

They're the same path, so the same page.

1. Open a **new tab** (so that it has no history) and go to `/item/1?x=1`.
2. In **Links**, click `/a`.
3. In **Commands**, type `/item/1?x=2#one` into the box and click **navigate(value)**.
4. **Check that:**
   - the address bar shows `/item/1?x=2#one`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `x: "2"`, `hash: "one"`
   - **Booted** says `booted for /item/1?x=1`
   - **Pages in DOM** has `"item": 1`
   - **Errors** is empty

### C3: Cached by path, case matters

Ids can differ only by case. Before router 2 these shared a page, so could show the wrong item.

1. Open a **new tab** (so that it has no history) and go to `/item/AbC`.
2. In **Links**, click `/item/aBc`.
3. **Check that:**
   - the address bar shows `/item/aBc`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `id: "aBc"`
   - **Booted** says `booted for /item/aBc`
   - **Pages in DOM** has `"item": 2`
   - **Errors** is empty

### C4: Cached by route, one page is shared

The page is hidden and shown again with new parameters, but not booted again.

1. Open a **new tab** (so that it has no history) and go to `/shared/1`.
2. Click **Clear log**.
3. In **Links**, click `/shared/2`.
4. **Check that:**
   - the address bar shows `/shared/2`
   - **Visible pages** is only `shared`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `id: "2"`
   - **Booted** says `booted for /shared/1`
   - **Log** is `hide shared`, `show shared (push)`
   - **Pages in DOM** has `"shared": 1`
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/shared/1`
   - **Visible pages** is only `shared`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `id: "1"`
   - **Pages in DOM** has `"shared": 1`
   - **Errors** is empty

### B7: Navigating after purgeCache()

`purgeCache()` discards pages, such as on signing out. The app should still work.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **purgeCache()**.
4. In **Links**, click `/c`.
5. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Errors** is empty

### B7-back: Going back after purgeCache()

The page has to be made again.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **purgeCache()**.
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b` (`>` marks the current entry)
   - **Errors** is empty

### B7-current: The current page stays after purgeCache()

It's in use, so discarding it leaves nothing to look at.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **purgeCache()**.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty

### C5: purgeCache() destroys the pages not in use

Each page discarded has its `destroy()` called, and its markup removed. The page showing isn't discarded.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Links**, click `/c`.
4. Click **Clear log**.
5. Click **purgeCache()**.
6. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Log** is, in any order, `destroy a`, `destroy b`
   - **Pages in DOM** has `"a": 0` (or doesn't mention it)
   - **Pages in DOM** has `"b": 0` (or doesn't mention it)
   - **Pages in DOM** has `"c": 1`
   - **Errors** is empty

### C6: A page discarded by purgeCache() is made again

It's booted afresh, as if it hadn't been visited.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. Click **purgeCache()**.
4. Click **Clear log**.
5. In **Links**, click `/a`.
6. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Log** is, in any order, `hide b`, `boot a`, `show a (push)`
   - **Pages in DOM** has `"a": 1`
   - **Errors** is empty

### C7: purgeCache() part way through a navigation

The page being hidden and the page being shown are in use, so are kept, and the navigation finishes as normal.

1. Open a **new tab** (so that it has no history) and go to `/slow1`.
2. Do the following **quickly**, all within half a second, before the first has finished:
   - In **Links**, click `/slow2`.
   - Click **purgeCache()**.
3. Wait about 1.5 seconds.
4. **Check that:**
   - the address bar shows `/slow2`
   - **Visible pages** is only `slow2`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Pages in DOM** has `"slow2": 1`
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/slow1`
   - **Visible pages** is only `slow1`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Pages in DOM** has `"slow1": 1`
   - **Errors** is empty

## Parameters

Parameters come from the path, query and hash. They're given to pages along with page manager's own data, which they mustn't interfere with.

### P1: Parameters from the path, query and hash

All are given to the page, decoded.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/item/a%20b%2Fc?x=1&y=2%203&y=4&flag#one` into the box and click **navigate(value)**.
3. **Check that:**
   - the address bar shows `/item/a%20b%2Fc?x=1&y=2%203&y=4&flag#one`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `id: "a b/c"`, `x: "1"`, `y: ["2 3","4"]`, `flag: null`, `hash: "one"`
   - **Errors** is empty

### P2: Parameters on a page load

As P1, arriving directly.

1. Open a **new tab** (so that it has no history) and go to `/item/a%20b?x=1&flag#one`.
2. **Check that:**
   - the address bar shows `/item/a%20b?x=1&flag#one`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `id: "a b"`, `x: "1"`, `flag: null`, `hash: "one"`
   - **Errors** is empty

### P3: A badly encoded parameter

A bad link shouldn't stop the page from working. Before router 2 it did.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/item/1?x=100%` into the box and click **navigate(value)**.
3. **Check that:**
   - the address bar shows `/item/1?x=100%`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `id: "1"`, `x: "100%"`
   - **Errors** is empty

### P4: Repeated parameters on a page load

Before router 2 this left the loading page up forever.

1. Open a **new tab** (so that it has no history) and go to `/a?x=1&x=2`.
2. **Check that:**
   - the address bar shows `/a?x=1&x=2`
   - **Visible pages** is only `a`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `x: ["1","2"]`
   - **Errors** is empty

### A8: A parameter called event, on the first page

Any link could have this in its query. Page manager's own event shouldn't be affected. Parameters with Page Manager's reserved names are only in `opts.route.params`.

1. Open a **new tab** (so that it has no history) and go to `/a?event=x`.
2. **Check that:**
   - the address bar shows `/a?event=x`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a?event=x` (`>` marks the current entry)
   - **Params** includes `event: "x"`
   - **Errors** is empty
3. In **Links**, click `/b`.
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/a?event=x`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a?event=x  /b` (`>` marks the current entry)
   - **Errors** is empty

### A8-original: A parameter called originalEvent, on the first page

As A8. Page manager uses its own original event to recognise the first entry.

1. Open a **new tab** (so that it has no history) and go to `/a?originalEvent=x`.
2. In **Links**, click `/b`.
3. Press the browser's **Back** button.
4. Press the browser's **Forward** button.
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/a?originalEvent=x`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a?originalEvent=x  /b` (`>` marks the current entry)
   - **Errors** is empty

### A8-scroll: A parameter called scrollY

Pages scroll to the position page manager gives them, which is for returning to where you were. A link shouldn't be able to set it.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b?scrollY=400` into the box and click **navigate(value)**.
3. **Check that:**
   - the address bar shows `/b?scrollY=400`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `scrollY: "400"`
   - **Scroll** is about 0
   - **Errors** is empty

### P5: A parameter called route

As A8. The route given to the page should be the real one.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b?route=x` into the box and click **navigate(value)**.
3. **Check that:**
   - the address bar shows `/b?route=x`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b?route=x` (`>` marks the current entry)
   - **Params** includes `route: "x"`
   - **Errors** is empty
4. Press the browser's **Back** button.
5. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty

### B13: getPath() encodes the hash

Its other values are encoded, and a URL given to `navigate()` should be what the address bar shows, so that the entry's URL matches it.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `a b` into the box and click **navigate(getPath('item', { id: 1, hash: value }))**.
3. **Check that:**
   - the address bar shows `/item/1#a%20b`
   - **Visible pages** is only `item`, and that's the page you see
   - **Stack** is `/a  >/item/1#a%20b` (`>` marks the current entry)
   - **Params** includes `hash: "a b"`
   - **Errors** is empty
4. Press the browser's **Reload** button (F5).
5. **Check that:**
   - the address bar shows `/item/1#a%20b`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `hash: "a b"`
   - **Errors** is empty

### P8: getPath() leaves characters which are allowed in a hash readable

Such as slashes and question marks, as browsers do.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `x/y?z=1` into the box and click **navigate(getPath('item', { id: 1, hash: value }))**.
3. **Check that:**
   - the address bar shows `/item/1#x/y?z=1`
   - **Visible pages** is only `item`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `hash: "x/y?z=1"`
   - **Errors** is empty

### P9: An encoded hash is given to the page decoded

However the URL was made, such as by a link, the page gets the hash as it was meant.

1. Open a **new tab** (so that it has no history) and go to `/a#caf%C3%A9`.
2. **Check that:**
   - the address bar shows `/a#caf%C3%A9`
   - **Visible pages** is only `a`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `hash: "café"`
   - **Errors** is empty
3. In **Commands**, type `/b#100%` into the box and click **navigate(value)**.
4. **Check that:**
   - the address bar shows `/b#100%`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `hash: "100%"`
   - **Errors** is empty

### P6: A parameter called error

As A8. The error page is given the real error, whatever the URL says.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/crash?error=x` into the box and click **navigate(value)**.
3. **Check that:**
   - the address bar shows `/crash?error=x`
   - **Visible pages** is only `error`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Error** is `crash`
   - **Errors** is empty
4. In **Commands**, type `/b?error=x` into the box and click **navigate(value)**.
5. **Check that:**
   - the address bar shows `/b?error=x`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Params** includes `error: "x"`
   - **Errors** is empty

### P7: Data passed with a reserved name is refused

As for parameters, data passed to `navigate()` can't use the names Page Manager uses for its own data.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b` into the box and click **navigate(value, { event: 'mine' })**.
3. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a` (`>` marks the current entry)
   - **Refused** says `can't have a property called event`
   - **Errors** is empty

## Data passed to pages

Data passed to `navigate()`, `replace()` and so on belongs to that showing of the page, as the URL's parameters do. It's kept with the history entry, including across page loads, and a new navigation, even to the same URL, has its own. It must be JSON, so that it can be kept across page loads. In the test app, the **navigate(value, { some: 'data' })** button passes data, and **Data (some)** shows what the page was given.

### D1: Data passed to navigate() reaches the page

The basic case.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b` into the box and click **navigate(value, { some: 'data' })**.
3. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - **Data (some)** is `data`
   - **Errors** is empty

### D2: Data is kept when going back and forward

Returning to the entry gives the page the same data.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b` into the box and click **navigate(value, { some: 'data' })**.
3. In **Links**, click `/c`.
4. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `null`
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `data`
   - **Errors** is empty
7. Press the browser's **Back** button.
8. Press the browser's **Forward** button.
9. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `data`
   - **Errors** is empty

### D3: Data is kept when reloading

Reloading shows the same entry again, so it has the same data.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b` into the box and click **navigate(value, { some: 'data' })**.
3. Press the browser's **Reload** button (F5).
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - **Data (some)** is `data`
   - **Errors** is empty

### D4: Data is kept when returning across a page load

Here the browser has to load the page afresh to return to it.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **prevent back/forward cache**.
3. In **Commands**, type `/b` into the box and click **navigate(value, { some: 'data' })**.
4. In the same tab, type `/c` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Data (some)** is `data`
   - **Errors** is empty

### D5: Data is kept when returning across a page load, after reloading elsewhere

The entry's page was never made in this page load.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b` into the box and click **navigate(value, { some: 'data' })**.
3. In **Links**, click `/c`.
4. Press the browser's **Reload** button (F5).
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `data`
   - **Errors** is empty

### D6: A new navigation to the same URL has its own data

Data belongs to a navigation, not to the URL. Going back returns to the entry which had data.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b` into the box and click **navigate(value, { some: 'data' })**.
3. In **Links**, click `/c`.
4. In **Links**, click `/b`.
5. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /b  /c  >/b` (`>` marks the current entry)
   - **Data (some)** is `null`
   - **Errors** is empty
6. Press the browser's **Reload** button (F5).
7. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `null`
   - **Errors** is empty
8. Hold down the browser's **Back** button and choose the entry **2 places** back.
9. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `data`
   - **Errors** is empty

### D7: A new navigation to the same page has its own data

As D6, where the page is already showing, so is updated.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b` into the box and click **navigate(value, { some: 'data' })**.
3. In **Commands**, type `/b?x=1` into the box and click **navigate(value)**.
4. **Check that:**
   - the address bar shows `/b?x=1`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `null`
   - **Errors** is empty
5. Press the browser's **Back** button.
6. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `data`
   - **Errors** is empty

### D8: Data is kept by refresh()

Refreshing shows the same entry again.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b` into the box and click **navigate(value, { some: 'data' })**.
3. Click **refresh()**.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `data`
   - **Errors** is empty

### D9: Data isn't restored to a different URL

Loading a page afresh with a new address is a new navigation.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b` into the box and click **navigate(value, { some: 'data' })**.
3. In the same tab, type `/b?x=1` after `localhost:4571` in the address bar and press Enter, which loads the page afresh.
4. **Check that:**
   - the address bar shows `/b?x=1`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  /b  >/b?x=1` (`>` marks the current entry)
   - **Data (some)** is `null`
   - **Errors** is empty

### D10: The goal's data is kept when reloading

As D3, for data which reached the goal after signing in (see G9).

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/secure` into the box and click **navigate(value, { some: 'data' })**.
3. On the sign-in page, click **Sign in**.
4. Press the browser's **Reload** button (F5).
5. **Check that:**
   - the address bar shows `/secure`
   - **Visible pages** is only `secure`, and that's the page you see
   - **Stack** is `/a  /sign-in  >/secure` (`>` marks the current entry)
   - **Data (some)** is `data`
   - **Errors** is empty

### D11: Data which isn't JSON is refused

A date, for example, would come back from a page load as a string, so `navigate()` refuses it straight away, where the mistake is, rather than the page finding out later.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b` into the box and click **navigate(value, { when: new Date() })**.
3. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a` (`>` marks the current entry)
   - **Refused** says `data.when is a Date`
   - **Errors** is empty

### D12: Data which refers to itself is refused, and history carries on

Such data can't be stored at all. Before it was refused, it stopped the whole stack being stored, so a reload forgot every other entry.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Links**, click `/b`.
3. In **Commands**, type `/c` into the box and click **navigate(value, data which refers to itself)**.
4. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b` (`>` marks the current entry)
   - **Refused** says `data.self is the object it's in`
   - **Errors** is empty
5. In **Links**, click `/c`.
6. Press the browser's **Reload** button (F5).
7. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Errors** is empty

### D13: A page adding data which can't be stored doesn't lose history

A page can add anything to the data it's given, which Page Manager can't check. That data is left out when storing, rather than everything being lost.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Commands**, type `/b` into the box and click **navigate(value, { some: 'data' })**.
3. Click **page adds data which refers to itself**.
4. In **Links**, click `/c`.
5. Press the browser's **Reload** button (F5).
6. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /c` (`>` marks the current entry)
   - **Data (some)** is `data`
   - **Errors** is empty

## Without session storage

Page Manager keeps its record of history in session storage, so that it survives page loads. Some browsers don't have it, such as when site data is blocked. Page Manager then only knows the entries visited since the last page load, though each entry's own state still holds its page's data. In the test app, **no session storage** makes it unavailable, as blocking site data does, until it's unticked. Start each of these tests by ticking it and reloading.

### NS1: Navigating works as normal

Session storage is only needed across page loads.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **no session storage**.
3. Press the browser's **Reload** button (F5).
4. In **Links**, click `/b`.
5. In **Commands**, type `/c` into the box and click **navigate(value, { some: 'data' })**.
6. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Data (some)** is `data`
   - **Errors** is empty
7. Press the browser's **Back** button.
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c` (`>` marks the current entry)
   - **Errors** is empty
10. Hold down the browser's **Forward** button and choose the entry **2 places** forward.
11. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Data (some)** is `data`
   - **Errors** is empty

### NS2: Reloading keeps the page and its data, but forgets the other entries

The entry's own state has its data. The other entries are only known again once visited.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **no session storage**.
3. Press the browser's **Reload** button (F5).
4. In **Links**, click `/b`.
5. In **Commands**, type `/c` into the box and click **navigate(value, { some: 'data' })**.
6. Press the browser's **Reload** button (F5).
7. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `>/c` (`>` marks the current entry)
   - **Data (some)** is `data`
   - **Errors** is empty

### NS3: Back and forward after reloading show the right pages, with their data

Each entry is placed in the stack by the position held in its own state, as it's visited.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **no session storage**.
3. Press the browser's **Reload** button (F5).
4. In **Commands**, type `/b` into the box and click **navigate(value, { some: 'data' })**.
5. In **Links**, click `/c`.
6. Press the browser's **Reload** button (F5).
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b  /c` (`>` marks the current entry)
   - **Data (some)** is `data`
   - **Errors** is empty
9. Press the browser's **Back** button.
10. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /b  /c` (`>` marks the current entry)
   - **Data (some)** is `null`
   - **Errors** is empty
11. Hold down the browser's **Forward** button and choose the entry **2 places** forward.
12. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - **Stack** is `/a  /b  >/c` (`>` marks the current entry)
   - **Errors** is empty

### NS4: Unsaved changes are asked about after reloading

As U15.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **no session storage**.
3. Press the browser's **Reload** button (F5).
4. In **Links**, click `/b`.
5. In **Settings**, untick **unsaved changes**.
6. In **Links**, click `/dirty`.
7. Press the browser's **Reload** button (F5).
8. In **Settings**, tick **unsaved changes**.
9. Press the browser's **Back** button.
10. **Check that:**
   - the address bar shows `/dirty`
   - **Visible pages** is only `dirty`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - a red dialog asks "Leave dirty?"
   - **Errors** is empty
11. In the red dialog, click **Leave**.
12. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b  /dirty` (`>` marks the current entry)
   - there is no red dialog
   - **Errors** is empty

### NS5: Finishing a wizard works as normal

Removing history doesn't need session storage, unless it has to carry on after a page load.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **no session storage**.
3. Press the browser's **Reload** button (F5).
4. In **Links**, click `/wizard/1`.
5. In **Links**, click `/wizard/2`.
6. Click **navigate('/done', removing /wizard/ entries)**.
7. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `/a  >/done` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /done` (`>` marks the current entry)
   - **Errors** is empty

### NS6: Removing history works as normal

As NS5.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **no session storage**.
3. Press the browser's **Reload** button (F5).
4. In **Links**, click `/b`.
5. In **Links**, click `/c`.
6. In **Links**, click `/d`.
7. In **Commands**, type `/c` into the box and click **removeHistory(value)**.
8. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/a  /b  >/d` (`>` marks the current entry)
   - **Errors** is empty
9. Press the browser's **Back** button.
10. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `/a  >/b  /d` (`>` marks the current entry)
   - **Errors** is empty

### NS7: Finishing a wizard after reloading only removes the steps visited since

A limitation: the steps before the reload aren't known, so can't be removed, and going back from the result returns to them. The step the reload was on can only be replaced, as nothing before it is known, so a copy of the result is left ahead.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **no session storage**.
3. Press the browser's **Reload** button (F5).
4. In **Links**, click `/wizard/1`.
5. In **Links**, click `/wizard/2`.
6. Press the browser's **Reload** button (F5).
7. In **Links**, click `/wizard/3`.
8. Click **navigate('/done', removing /wizard/ entries)**.
9. **Check that:**
   - the address bar shows `/done`
   - **Visible pages** is only `done`, and that's the page you see
   - **Stack** is `>/done  /done` (`>` marks the current entry)
   - **Errors** is empty
10. Press the browser's **Back** button.
11. **Check that:**
   - the address bar shows `/wizard/1`
   - **Visible pages** is only `wizard`, and that's the page you see
   - **Stack** is `>/wizard/1  /done  /done` (`>` marks the current entry)
   - **Errors** is empty

### NS8: Replacing with the previous entry's URL after reloading

A limitation: the previous entry isn't known, so the two aren't collapsed into one, and going back shows the same page again.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **no session storage**.
3. Press the browser's **Reload** button (F5).
4. In **Links**, click `/b`.
5. Press the browser's **Reload** button (F5).
6. In **Commands**, type `/a` into the box and click **replace(value)**.
7. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a` (`>` marks the current entry)
   - **Errors** is empty
8. Press the browser's **Back** button.
9. **Check that:**
   - the address bar shows `/a`
   - **Visible pages** is only `a`, and that's the page you see
   - **Stack** is `>/a  /a` (`>` marks the current entry)
   - **Errors** is empty

### NS9: Removing history after reloading doesn't go back before the reload

As NS7. Entries from before the reload are kept.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. In **Settings**, tick **no session storage**.
3. Press the browser's **Reload** button (F5).
4. In **Links**, click `/b`.
5. In **Links**, click `/c`.
6. Press the browser's **Reload** button (F5).
7. In **Links**, click `/d`.
8. In **Commands**, type `/b` into the box and click **removeHistory(value)**.
9. **Check that:**
   - the address bar shows `/d`
   - **Visible pages** is only `d`, and that's the page you see
   - **Stack** is `/c  >/d` (`>` marks the current entry)
   - **Errors** is empty
10. Press the browser's **Back** button.
11. Press the browser's **Back** button.
12. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - **Stack** is `>/b  /c  /d` (`>` marks the current entry)
   - **Errors** is empty

### NS10: Session storage being full

Storing the stack fails, which leaves Page Manager as if without session storage after a reload, but still working.

1. Open a **new tab** (so that it has no history) and go to `/a`.
2. Open the browser's developer tools, and in the **Console** run:
 
    ```js
    for (let i = 0; i < 1000; i++) sessionStorage.setItem('fill' + i, 'x'.repeat(10000));
    ```
3. In **Links**, click `/b`.
4. In **Commands**, type `/c` into the box and click **navigate(value, { some: 'data' })**.
5. Press the browser's **Reload** button (F5).
6. **Check that:**
   - the address bar shows `/c`
   - **Visible pages** is only `c`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Data (some)** is `data`
   - **Errors** is empty
7. Press the browser's **Back** button.
8. **Check that:**
   - the address bar shows `/b`
   - **Visible pages** is only `b`, and that's the page you see
   - the **Stack** entry marked `>` is the same as the address bar
   - **Errors** is empty
