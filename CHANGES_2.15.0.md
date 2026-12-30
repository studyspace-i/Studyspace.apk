# Study Space app 2.15.0

## App feel (new)
* **Layout-matched skeleton screens** (`app-shell/skeleton.js`): while a page loads the shell shows a ghost of THAT page —
  dashboard (hero + tiles + rows), lists (search + chips + rows), seat map grid, forms, profile/detail, notifications, calendar,
  public home, settings. The real page then glides in (fade + rise) instead of popping.
* **In-page app feel** (`app-shell/app-feel.js` + `app-feel.css`, injected into every bundled page right after `child.js`):
  * "Loading…" placeholders turn into shimmering skeleton rows automatically (tables, lists, panels);
  * cards reveal one after another as they scroll into view (staggered, once);
  * soft touch feedback (press scale + tiny ripple) and a light vibration on buttons;
  * thin gradient progress bar at the top while the page calls the API;
  * big numbers (students, seats, amounts) count up;
  * everything respects the phone's *Reduce motion* and the new **Settings → Appearance → Animations / Haptic feedback** switches.
* Page frames in the shell fade/rise in once loaded; dark-mode skeletons included.

## Website features now in the app
`web/` was re-synced with the latest website (40 pages updated, 28 new files), including: admission **Requests** (owner review + admit
with seat map), **student library finder** and **request tracker**, new **sign-up flows** (student 3 steps, library 5 steps), new
dashboard / students list UI (`dash-ui`), **bill**, **statement**, **shifts** and **seat tools**, devices page, page editor, OTP flow.
App-only files are kept (`public.html`, wizard `admin/add-student.html` with the in-app camera + photo editor, `photo-editor.js`, `app-cards.js`).
Navigation: Admin → More now lists *Admissions* and *Profile changes*; Student → Home has *Find a library* and *My requests*.

## Removed
Donation / Pay Now / Supporters pages, links and the public "Support the developer" section (the website and API removed them).

## Build
`scripts/build-www.mjs`: dead donation patches removed; `app-feel` is injected after `child.js`; the website's `/welcome.html`
chooser maps to the app's own `/create-account.html`.
