# AGENTS.md — לוח שבת / Shabbat Board

> **Start here for any AI agent or developer.** This file describes the *current deployed architecture* as of **2026-11-22**, not just the original prototype. Read this before editing. Keep it updated with structural or behavioral changes. The user communicates primarily in Hebrew; answer in Hebrew by default.

## 0. Read this in 60 seconds

- **Repository:** https://github.com/Danielrouach/Shabbat_board (default branch **main**).
- **Production main board:** https://shabbat.rouach.org/
- **Production elevator display:** https://elevator.rouach.org/ (redirects to https://shabbat.rouach.org/elevator/).
- **Private admin shortcut:** https://shabbat-admin.rouach.org/ (redirects to a separately deployed Google Apps Script app).
- **Stack:** static HTML/CSS/vanilla JavaScript on **GitHub Pages**; **Google Drive JSON** is the persistent schedule source; two distinct **Google Apps Script** web-app deployments bridge admin writes and public reads; **Hebcal** provides calendar, Shabbat, sunrise/sunset, and other halachic data.
- **There is no server-side GitHub JSON synchronization** and no framework, backend server, build pipeline or package manager in this repository. Pages only serves static files.
- **Critical:** changing apps-script-admin/Code.gs or apps-script-public/Code.gs *in GitHub does not redeploy Google Apps Script*. The owner must copy changes to the corresponding Apps Script project and deploy a **new version**. Browser code changes to main are published by GitHub Pages.
- **Security:** public Apps Script is **read-only**, invoked by browsers with JSONP. Private admin alone writes to Google Drive. Never add public write routes or secrets to static code; schedules exposed by the public endpoint are public information.
- **Current design principle:** a missing elevator schedule for the current week **reuses the most recent valid prior schedule** instead of showing a blank timetable. The update-warning text remains visible but **does not blink**.
- **Language and layout:** Hebrew, RTL, no-scroll kiosk on wide displays. Phones/tablets **in portrait** use a readable scrollable one-/two-column layout; **in landscape up to 1024px** they switch to a **three-column, no-scroll, content-aware scaled kiosk** (`responsive.css` + `fitLandscapeBoard()` in `index.html`). Automatic light/dark theme, 24h clock. Portrait phones use a single horizontal header row (parasha right, clock center, Gregorian date/location at the physical left edge); landscape uses a compact header. Narrow screens have a second, synchronized theme button and auto checkbox immediately below the header.

## 1. Architecture & trust boundaries

~~~text
Owner (browser)
  -> PRIVATE Admin Apps Script web app [execute as owner; access: only owner]
       -> Google Drive, ONE existing JSON file (read/modify/write)
  -> PUBLIC Read-only Apps Script web app [execute as owner; access: anyone]
       -> reads the same Drive JSON file
       -> returns JavaScript / JSONP callback (NOT a write API)
  -> public browser screens:
       shabbat.rouach.org/          main index.html
       shabbat.rouach.org/elevator/ elevator/index.html
       -> cloud-config.js provides public /exec endpoint URL
       -> cache returned weekly data in browser localStorage
       -> also fetch public Hebcal information when online
GitHub Pages serves only the static HTML/JS/CSS and assets.
Cloudflare handles DNS and redirect aliases; this setup is OUTSIDE this repo.
~~~

The public reader uses a generated **shabbatCloudCallback_...** callback name and a cache-busting query parameter. It accepts validated read requests only and runs with the owner's identity; public viewers do **not** receive Google Drive permission or an OAuth token.

**Production configuration lives in two places:** (1) the Git repository for the static site; (2) the *live* Apps Script projects / Drive document outside GitHub. The Apps Script code under Git is the source copy, not evidence of which version was last deployed. Likewise Cloudflare rules and Apps Script deployment IDs are external.

## 2. File map (verified current repository)

| File | Role / edit when... |
|---|---|
| **index.html** | Main Hebrew clock / Shabbat board, prayers, birthdays, Hebcal rendering, developer QA, wake lock, fullscreen; also cloud read and footer update statuses. Contains the portrait header fallback CSS, the additional `#mobile-theme-controls` markup directly after `</header>`, and conditional right-panel weekday section headings. |
| **lg-legacy.js** | ES5-only read-only fallback for old LG webOS 3 browsers lacking modern JavaScript parsing; uses XHR/JSONP and local cache for Haifa Hebcal, Shabbat times and prayer/elevator entries. Its time calculations/display are separate from modern modules, and some advanced halacha/birthday features may not have full parity. Loaded conditionally only on LG TV engines that fail optional-chaining feature detection; do not edit modern desktop/mobile paths to fix LG. |
| **responsive.css** | Responsive main-board overrides loaded after the main kiosk CSS (but before the final inline narrow-header fallback). Portrait: two columns on tablets (up to 1024px), one on phones (up to 768px), scrolling. Landscape up to 1024px: three columns, compact header/footer and no scrolling via CSS scale variables set by `fitLandscapeBoard()`. Also narrow-screen theme controls and readable right-panel section headings. |
| **elevator/index.html** | Canonical separate elevator screen at /elevator/; its own UI and cloud refresh, shared modules; display and preview of all elevator time windows. |
| **elevator.html** | Legacy direct URL to the elevator screen. Maintain behavior in BOTH elevator HTML files for any relevant screen change. |
| **shabbat-elevator.js** | Shared time-zone-aware logic: Israel local time, Hebcal havdalah/parasha caching, elevator time windows including Saturday evening continuation, cutoff. |
| **update-status.js** | Shared per-feature last-update parasha and timestamp status, warnings, and most-recent-prior-elevator-timetable lookup. |
| **theme.js** | Sunrise/sunset-based theme, manual override and checkbox, synchronization of *all* main-board theme buttons/checkboxes via `[data-theme-toggle]` / `[data-theme-auto]`, and storage synchronization between the two displays. |
| **cloud-config.js** | **Public read-only** Apps Script /exec URL. Not an API secret and not a write endpoint. |
| **apps-script-admin/Code.gs** | **Private write service**: savePrayerTimes and saveElevatorNotice. Copies new timestamps per feature and merges existing JSON. |
| **apps-script-admin/Admin.html** | Private HTML UI for admin, pasted elevator messages, prayer entry, OCR-assisted manual review; not on the public Pages UI. |
| **apps-script-public/Code.gs** | **Public read-only** doGet JSONP service reading the Drive file. |
| **CNAME** | Custom GitHub Pages domain: shabbat.rouach.org. |
| **.nojekyll** | Disable Jekyll processing on Pages. |
| **README.md** | Current human-friendly Hebrew overview, screens, architecture, operating instructions and the short deployment history. **This AGENTS.md remains the detailed agent/developer handoff.** |

Use focused changes; do not reformat or regenerate the entire ~1 MB main HTML. Avoid accidentally deleting embedded base64 images. No package install or build step is necessary.

## 3. Weekly JSON contract (do not break it)

The single Drive file is an object like:

~~~json
{
  "format": "halachic-weekly-v1",
  "updatedAt": "2026-11-22T12:27:00.000Z",
  "weeks": {
    "2026-11-22": {
      "weekdayMincha": "16:20",
      "weekdayArvit": "17:00",
      "fridayMinchaGedola": "12:30",
      "fridayCandles": "16:15",
      "fridayMinchaArvit": "+15",
      "shabbatMinchaGedola": "12:30",
      "shabbatMinchaKetana": "16:00",
      "shabbatArvit": "17:35",
      "prayersUpdatedAt": "2026-11-22T12:20:00.000Z",
      "elevatorFriday": [
        {"start":"18:00","end":"19:00"},
        {"start":"20:00","end":"21:00"}
      ],
      "elevatorSaturday": [
        {"start":"08:00","end":"09:00"}
      ],
      "elevatorUpdatedAt": "2026-11-22T12:27:00.000Z"
    }
  }
}
~~~

**Example only:** these are fictitious hours, not actual halachic or elevator times; never publish them as real schedules.

- Key for each week = **Gregorian Sunday date**, in YYYY-MM-DD. The admin accepts a date within that Sunday–Saturday week, normalizes to Sunday, and merges the entry. This storage key convention is distinct from the *displayed* parasha rollover.
- Prayer time fields are optional; "fridayMinchaArvit" can be a clock time or a **+N** minute offset relative to candle lighting.
- Elevator windows are arrays of HH:MM start/end pairs, Friday and Saturday separately. The private parser expects the first **two** detected intervals to be Friday and the remaining intervals Saturday (currently 3–40 total). It validates start < end and 24-hour values.
- Always **merge** with the same week's existing entry and preserve all other weeks: saving elevators must not erase prayers, and vice versa. Private writers use LockService when updating the single Drive file.
- **prayersUpdatedAt** and **elevatorUpdatedAt** are separate ISO timestamps written at successful save. **updatedAt** on the root is an overall timestamp; NEVER use it as proof that both features were updated. Legacy records may have no per-feature timestamp—do not invent one.
- Cloud reader wraps the above as callback({ok:true,data:...}) and does NOT directly expose a raw static JSON file on GitHub.

## 4. Refresh, caching, data persistence

| Action | Main board | Separate elevator |
|---|---|---|
| Cloud schedule fetch | DOMContentLoaded; every **15 minutes while visible** | At load; every **5 minutes**; also on visibility return |
| Visual clock | Every second | Every second |
| Hebcal / calendrical data | Main fetch at load and every **30 min**; other intervals vary | Elevator Shabbat/havdalah/parasha prefetch; hourly retry/prime |
| Offline data | localStorage key **halachic_kiosk_weekly_v1** | Same key, same origin when routed to /elevator/ |

Each screen stores a merged weekly DB in localStorage. This is a **cache**, not the authority. The browser can show previously retrieved data if the network becomes unavailable; first-time offline use may not have any cache. Cloud/Drive changes do not require a git commit or browser F5; the next successful sync picks them up.

**Elevator fallback invariant:** update-status.js / **elevatorSchedule(weeks,selectedWeek)** finds the most recent **valid** elevator timetable from a week at or before the selected week; prayer-only records must not hide a previous elevator schedule. This fallback is used by the separate elevator display AND the main board's next-three-windows widget. The fallback **must never pretend** that a fresh save occurred; last-update status remains based on the original saved timestamp. A future scheduled entry should not be displayed early.

**Parasha update status:** update-status.js / **status(weeks,feature,now)** computes the parasha of the actual last save for each feature independently, compares with the current parasha, and displays e.g.:
- Updated: "עודכן בפרשת נח (עדכון אחרון: ...)"
- Missing new update: "⚠ שים לב, לא עודכן עבור פרשת וירא (עדכון אחרון: ... · פרשת נח)"
- Displays in bottom-left footer of main board (two separate lines for Sh'erit Israel prayers and elevator), and in the elevator status line instead of "נתוני הענן נבדקו". **No flashing animation.**
- The status rollover is intended at **actual havdalah**, using cached Hebcal times where available; if havdalah/parasha is not available offline, handle uncertainty and don't invent an exact transition.
- Important: a week with unchanged elevator hours is a valid operational case: **retain the last real timetable**, while keeping the informational stale-update warning.

## 5. Halachic / display behaviors to protect

- Hebcal is queried with **Haifa** location identifier **294801** and time zone **Asia/Jerusalem** (not the viewer's arbitrary device time zone for shared calculations). Times must not silently be changed to a different city.
- shabbat-elevator.js computes Friday/Saturday active windows and repeats Friday night elevator windows on **Saturday evening**, capped at **havdalah + 30 minutes**. If havdalah is unavailable, do not claim a verified cutoff; retain appropriate warning.
- Main page includes fixed shacharit schedules, other calendrical widgets, birthdays, and Sh'erit Israel variable prayer times. Do not treat the fixed shacharit entries as cloud-edited.
- **Right-panel weekday section headings:** `#prayer-times-heading` (״זמני תפילות״) and `#shabbat-times-heading` (״זמני השבת״) are `.panel-title.weekday-section-title` siblings in `#right`, matching the other two panels' heading treatment. `updatePrayerOrder(now,data)` shows them only on ordinary Sunday–Thursday or Friday **before candle lighting**, and hides them on Shabbat and Yom Tov; the prayers title is also hidden if no prayer rows exist. The Shabbat title sits in the DOM **immediately before `#row-candles`**. The `weekday-prayers-first` flex orders keep the optional elevator widget first, then the prayers heading, prayer rows, Shabbat heading, and candle/havdalah rows. Preserve the current schedule values, Friday candle-time detection and weekend rendering. Right-column desktop auto-fit scales both headings using `--schedule-scale`; `responsive.css` gives them readable fixed sizing on scrollable screens.
- Main board has a small widget for the **next three elevator activity windows**; elevator page displays the full daily schedule / preview. Preserve the distinction.
- The public kiosk **must not expose editable prayer/elevator management controls**. Admin operates on its private Apps Script URL. User previously removed the settings button "ניהול זמני בית הכנסת ומעלית השבת"; do not reintroduce it.
- **Viewport fitting:** wide-screen desktop kiosk fits without scrolling; phones/tablets **in portrait** scroll to preserve readability. In **landscape at width <=1024px**, `#app` uses three columns, fixed positioning and a `transform:scale()` with logical width/height from `--landscape-board-*` variables. `fitLandscapeBoard()` binary-searches the largest scale fitting the visible viewport, measuring `scrollHeight`/`scrollWidth` and panel child bounds so it does not silently clip prayer, elevator, halacha or Shabbat rows. `requestColumnFit()` and `requestRightFit()` route landscape updates to this fitter; header, birthday banner, footer and panels are observed for resizes; orientation/fullscreen/visualViewport changes also refit. The original desktop font-fit runs above 1024px only. CSS lives in `responsive.css` (loaded after kiosk rules); the final inline narrow-header fallback in `index.html` is **portrait-only**. On exceptionally small landscape phones, text becomes smaller to keep every row visible. Test controls and accessibility on iPad Safari.
- **Theme behavior (`theme.js`):** the auto checkbox is checked by default; daylight between Hebcal sunrise and sunset = light, night = dark. With auto **on**, manual switching applies immediately and overrides the solar choice until page reload (F5); with auto **off**, the selected theme persists across reloads. Both main-board control pairs and the separate elevator screen share the applicable localStorage preference when served from the same origin. Preserve the temporary-override-versus-persistent-choice distinction.
- **Main-board theme controls:** the original footer button (`#theme-toggle`) and checkbox (`[data-theme-auto]`) remain. A compact additional pair (`#mobile-theme-toggle`, `#mobile-theme-auto`) lives inside `#mobile-theme-controls` directly after `#header` and before the prayer panels. The extra bar is **visible at width <=768px**, and in **landscape at any width 769–1024px**; otherwise it is hidden. In landscape <=1024px the redundant footer theme button/checkbox are hidden (the header pair remains usable), but all four controls remain synchronized. Both pairs use `[data-theme-toggle]` and `[data-theme-auto]`, which `theme.js` binds and refreshes with `querySelectorAll`; **never give them separate state or duplicate click logic**. The toggle label names the *destination* theme.
- **Narrow header layout:** portrait width <=768px uses a single compact grid row `"parasha clock location"` (RTL: parasha on physical right, clock centered, Gregorian day/date/Haifa on physical left). Keep the location column's `align-items: flex-end` and `text-align: left`: in RTL flex-start is the physical **right**, which caused the earlier misalignment. For landscape <=1024px, `responsive.css` uses a compact three-area header; short landscape 1025–1100px also has a compact header. The final inline CSS in `index.html` deliberately overrides the earlier phone-header CSS **only in portrait**; review both CSS sources and their cascade before editing. Bump the `responsive.css?v=...` cache key when changing the external stylesheet.
- Wake Lock requests start enabled by default on both screens, can be denied by OS/browser, and retry under supported conditions. This **cannot** bypass OS screen lock, battery restrictions or forced updates. Fullscreen API may be unavailable in iOS Safari; home-screen standalone mode may be needed.
- QA/developer mode: **Ctrl+Shift+Q** (main and elevator), or **?qa=1**; main also supports settings-button double-click. Date/time simulation must keep the visible clock, selected date, theme and highlighted current times consistent. Main supports preset-day dropdown and date/time override; resets back to actual time.
- Status warnings are **static (non-blinking)** by user request.

## 6. Recommended editing workflow for the next agent

1. **Read AGENTS.md and the exact source file(s)** from the current **main** branch; do not rely on memory alone. For a browser change, inspect index.html, elevator/index.html, elevator.html plus the relevant shared .js first.
2. State briefly in **Hebrew** what you will change, then make **focused** changes with GitHub's file edit operations. If the user requests edits, perform them in the repo rather than merely explaining how.
3. For an elevator UI change, patch **both** elevator/index.html and legacy elevator.html consistently. Put truly shared logic in shabbat-elevator.js or update-status.js where practical.
4. If altering the Drive schema/writers, change **apps-script-admin/Code.gs**, review public reader and both consumers, keep read-only public surface, preserve old data and backward compatibility. Explicitly tell the owner they must copy/redeploy Apps Script separately.
5. Never invent schedule times or enable writes from publicly readable code. Validate malformed JSON, absent weeks, network errors, and storage failures. Treat the public endpoint response as untrusted data for DOM rendering (prefer textContent, not unescaped HTML).
6. Verify targeted strings/logic in the committed files after each change and provide the changed-file/commit links. If browser/device testing wasn't performed, say so. No need to publish a special build or edit the Drive file for static-only changes.
7. Keep this document current if architecture, files, URLs, refresh cycles, schema or core invariants change.

## 7. Smoke tests / regression checklist

- **Admin saves prayers only:** prayers timestamp changes; elevator timestamp and its saved Friday/Saturday ranges stay unchanged.
- **Admin saves elevator only:** elevator timestamp changes; prayers remain unchanged. Verify both displays pick up the change on refresh.
- **Week rollover without elevator update:** elevator page displays the **last valid saved schedule**, including weekday preview and Shabbat activity windows; no "please save in admin" message if there is cached older schedule; informational parasha warning remains **static**.
- **Week rollover without prayer update:** main board warns; does not confuse a newer elevator update with a prayer update.
- **Parasha text:** "לא עודכן עבור פרשת X", not "לא עודכן מפרשת X"; last update date and former parasha are accurate if stored/cached.
- **Offline:** after one successful load, schedules persist; havdalah cutoff uncertainty clearly indicated if Hebcal cutoff wasn't cached.
- **Both themes:** check default auto on, manual-to-F5 behavior when on, persistent manual when off, and cross-screen coordination. Verify that clicking **either** main-board theme button changes the appearance immediately and updates **both** button labels/ARIA state; changing **either** checkbox updates both checkbox states and persists the auto preference. Test solar-time updates while a manual override is active, and reload with auto on/off.
- **Mobile theme bar:** verify `#mobile-theme-controls` appears **between header and panels** at portrait 320/360/390/430/768px and landscape <=1024px, is absent in ordinary desktop layouts, wraps cleanly, and keeps theme toggles/auto checkboxes synchronized. In landscape the duplicated footer theme controls are hidden to save height; the other footer controls must remain usable. The separate elevator display must remain unchanged.
- **Header RTL regression:** in portrait <=768px, keep parasha/date, clock and Gregorian day/date/location in one horizontal row; location text must align to the **physical left edge** of its grid cell, not its right edge. On short landscape (height <=600px, width <=1100px), verify the clock does not dominate the height or clip text. Check both dark and light themes.
- **Right-panel headings:** on ordinary Sunday–Thursday and Friday **before** candle lighting, show ״זמני תפילות״ directly above prayer entries and ״זמני השבת״ directly above `#row-candles`, with the same visual treatment as the other panel titles. Verify the optional Friday elevator widget remains above prayers, both headings disappear on Shabbat / Yom Tov / Friday after candle lighting, and the prayer heading disappears when no prayer entries exist. Test Sun, Fri before/after candles, Shabbat and narrow/desktop layouts, including QA simulation and viewport-fit. Do not change times or hide any schedule rows.
- **QA:** Ctrl+Shift+Q, select day preset, date/time pickers, start and reset; on-screen time must reflect the simulated instant with no mismatch.
- **Device layout:** desktop and **landscape phones/tablets <=1024px** must have no page scroll and no clipped content. Test at 568×320, 667×375, 844×390, 1024×768, plus landscape Friday with three elevator windows, Saturday and holidays; check header, all three panels, prayer/Shabbat headings, footer and copyright are visible, and rotate back to portrait to confirm scrolling returns. Test portrait at 320/360/390/430/768px for readability and no horizontal overflow. iPad Safari controls remain usable. Landscape fitting intentionally trades text size for full visibility; never solve overflow by hiding schedule rows. Inspect the portrait-only inline mobile-header fallback after `responsive.css` when investigating CSS precedence.
- **Safety:** no public write endpoint, no private admin buttons in public settings, no secrets committed, and no claim that Wake Lock is guaranteed.

## 8. External deployment / operations quick reference

- **Static release:** commit to **main** -> GitHub Pages (root) -> https://shabbat.rouach.org/. GitHub Pages custom domain is in **CNAME**.
- **Private write service:** separately deploy **apps-script-admin/Code.gs + Admin.html** as Web App, **Execute as me / Only myself**; share no write API publicly. Owner uses private shortcut domain.
- **Public read service:** separately deploy **apps-script-public/Code.gs** as Web App, **Execute as me / Anyone**; paste its public /exec URL into **cloud-config.js** *only if the endpoint changes*.
- **Drive source:** one existing JSON file referenced by both Apps Script projects' DATA_FILE_ID; an admin save rewrites the existing file's merged content.
- **DNS/redirects:** Cloudflare currently routes elevator.rouach.org to shabbat.rouach.org/elevator/ and shabbat-admin.rouach.org to the private Apps Script admin. These rules are NOT defined by the repo's CNAME and cannot be deployed by a Git commit alone.
- **Before Shabbat:** load both screens with internet, verify intended week's prayer and elevator data, verify havdalah cache, display fits and screen-sleep configuration. Browser wake-lock does not replace kiosk OS configuration.

## 9. Do not accidentally "fix" these intentional choices

- Missing this week's elevator entry is **not an instruction to hide the timetable**—use the last saved valid one.
- Last-update metadata is by **separate feature**, not global JSON updatedAt or time of last cloud fetch.
- "Updated in Parasha X" refers to the **save instant**, not necessarily the week-key assigned in the admin form.
- Public JSONP/Apps Script is deliberately **read-only**; don't move admin writes into the public endpoint.
- Both canonical and legacy elevator HTML files exist; don't leave them divergent.
- Static warning text must **not blink**.
- Never assume GitHub is actively fetching or storing Drive JSON, or that a Git commit automatically redeploys Apps Script.

---

**Pointers:** See README.md for the current human-friendly overview and the brief original deployment story. Source code is authoritative for implementation details. If anything conflicts, inspect the latest code and update both docs accordingly.

## Android blank-screen recovery

For Android Chrome phones <=768px in portrait, the early inline head script adds `android-board-recovery` to `html`. The final rules in `responsive.css` force a safe, normal-flow vertical flex layout without whole-app transforms, fixed positioning, clipping or GPU compositing. The burn-in pixel-shift transform is disabled for those devices. This is intentionally a temporary **scrollable** safety fallback after a Galaxy screenshot showed an entirely blank board; do not claim the universal no-scroll requirement is met on Android. The fetch error handler also dismisses the loading overlay. Keep the cache-busting CSS query current and validate on an actual Galaxy before attempting another compact layout.

## Android compact kiosk (CSS zoom)

Android <=1024px is routed to `fitAndroidBoard()` ahead of the legacy landscape fitter. The layout uses CSS `zoom` on `#app`, **not** `transform: scale`, because whole-app compositing caused a blank Galaxy screen. In narrow portrait <=599px, left and right schedules sit side-by-side and halacha cards form a three-column strip above; in wider/landscape, three panels share a row. All main board content remains present, and the fit is retriggered by existing resize/observer/data hooks. The old Android scroll-only safety fallback has been replaced. Test real Galaxy Chrome in portrait and landscape before declaring production rendering verified; do not reintroduce whole-app transforms.

- **Phone panel order:** On Android phones in portrait <=599px and landscape <=900px/height <=500px, show `left` and `right` schedule panels above the `center` halacha strip, followed by footer. Use grid areas `left right` then `center center`, with schedules receiving the flexible row and halacha an auto-sized row. Keep Android CSS zoom and anti-blank transform protection intact.

## LG UH617Y / legacy webOS 3 compatibility (2026-11-23)

- The first small inline script in `index.html` identifies LG TV webOS user agents and adds `lg-tv-board` before CSS. The second script after `cloud-config.js` detects unavailable optional chaining and uses `document.write` to load `lg-legacy.js` synchronously before the modern scripts. Modern JS syntax errors on old TV engines do not prevent the separate ES5 runtime from running.
- `lg-legacy.js` is deliberately ES5 syntax (no `let`, `const`, arrow, `async`, destructuring, template strings, optional chaining); it uses XMLHttpRequest for the same public Hebcal APIs and JSONP for the same public read-only cloud endpoint. It never writes schedule data to the cloud. Last successful responses are cached locally for the same Gregorian day.
- `responsive.css` contains LG-only flexbox layout rules in `html.lg-tv-board` and readable content sizing for `html.lg-tv-board.lg-legacy-runtime`. Never apply those styles to Android/mobile/desktop. The CSS URL is cache-busted in index.html.
- Legacy mode does NOT guarantee parity with all modern dashboard features: some halachic cards, birthdays and advanced settings need future verification on the actual device. Do not invent missing halachic values or elevator cutoff times. If older TV browsers reject CORS/TLS for Hebcal, they can show cached content only after a successful request.
- Follow-up test on the actual LG UH617Y firmware 05.70.50: verify seconds advance, Hebrew date and parasha, zmanim, prayer/elevator JSONP, day-night theme, regular and Shabbat mode, and no scrolling. Existing modern clients should be smoke tested separately; this TV was not remotely emulated.

## Legacy LG webOS 3 follow-up (2026-11-23, second pass)

- The main TV layout is RTL flex now: **zmanim on the physical right**, halacha center and prayer/Shabbat on the left, matching the normal dashboard. This is limited to `html.lg-tv-board` in responsive.css, not modern layouts.
- `lg-legacy.js` now initializes the fullscreen button using supported browser API prefixes, and explicitly explains that Screen Wake Lock is **not available** in this old LG webOS browser. No website can force webOS not to sleep. The two footer update indicators use the latest recorded `prayersUpdatedAt` and `elevatorUpdatedAt`; missing timestamps are shown as missing rather than guessed.
- The legacy halacha display hides unverified cards; Tachanun is only shown after the public holiday/calendar feed succeeds. Holiday, Rosh Chodesh and Omer cards do not display uncomputed placeholder values.
- The elevator screen and the legacy elevator.html URL now have an independent `lg-elevator-legacy.js` ES5 entrypoint loaded only on legacy LG browsers. It renders schedule preview on weekdays, active Friday/Shabbat intervals, last recorded elevator timestamp, date and clock, data caching and a read-only cloud sync. The two files have the correct relative URL to the same script. The normal elevator JS and HTML remain unchanged for modern clients.
- On the legacy elevator, Saturday-evening repetition of Friday intervals is displayed **only when a verified Havdalah cutoff is available**, otherwise it is omitted with a warning. Do not invent cutoff times. Test preview/Friday/Saturday and no-connection caching on the real LG; legacy mode is not equivalent to the full modern display.
- Both legacy scripts were syntax checked for ES5-only constructs. **No physical LG test or end-to-end browser test was performed**; verify on UH617Y firmware 05.70.50 and modern clients before claiming complete parity.


## LG UH617Y: standalone Shabbat board route (2026-11-23)

- **New authoritative legacy UI:** `/lg/index.html`, available at `https://shabbat.rouach.org/lg/`. It is a small independent ES5/flexbox kiosk containing the main board's clock, Haifa zmanim, holiday/halacha cards, prayers, upcoming elevator windows, theme and status indicators. It intentionally does **not** load the ~176 KB modern index page's scripts, theme.js, update-status.js or responsive.css. This avoids obsolete webOS 3 syntax failures which had repeatedly left the clock at 00:00:00 even after patching modern page.
- Root `index.html` now runs a tiny early UA/feature check and redirects **only** old LG webOS engines to `/lg/` before modern JS and CSS load. Other browsers, including Android, continue on the unchanged modern route; newer LG engines that support optional chaining are not redirected. The direct `/lg/` URL is the fallback if the TV caches an older root page.
- `lg/index.html` has a tiny inline seconds clock separate from `lg-legacy.js` plus a readable `#legacy-status` diagnostic indicator. The ES5 runtime initializes the clock and interval first and catches other initialization errors, so a failed cloud/halachic request does not freeze the clock. Expected IDs include `#ch/#cm/#cs`, panels `#left/#center/#right`, prayer board and both update badges. The optional legacy admin IDs are absent, intentionally.
- On public data success, the ES5 runtime updates the last-updated text and statuses. On failed cloud JSONP, it displays a visible warning; it continues to use last known valid schedule cache, never invented times.
- Use `lg/index.html` for any further changes to the main TV layout; retain old `lg-legacy.js` as an independent ES5 runtime also used by the route. When changing it, update the script URL version in `lg/index.html`. The standalone URL is a static GitHub Pages path, not an extra deployment.
- Local JS mock checks: ES5 script executed with simulated LG browser globals and populated live clock digits and footer controls; new standalone page required IDs were checked. Actual old LG device and HTTPS/CORS were **not** tested; verify on the user's UH617Y 05.70.50 after GitHub Pages propagation.

## LG follow-up: 2026-11-23 (calendar visibility, JSONP and bootstrap)

- Diagnosis: The public Apps Script reader in `apps-script-public/Code.gs` strictly accepts callbacks matching `^shabbatCloudCallback_[A-Za-z0-9_]{1,45}$`. Previously the legacy scripts sent `lgShabbatCloud...` / `lgElevatorCloud...`, so live schedules failed. Both `lg-legacy.js` and `lg-elevator-legacy.js` now use `shabbatCloudCallback_...`. The live Apps Script was not changed or redeployed.
- Legacy script loading now uses ordinary `<script src=...>` tags, **before** modern bundles, rather than `document.write`. ES5 modules self-gate using the LG user agent and an old-syntax feature test, and return immediately on modern browsers. The URL version parameters were updated to invalidate old cached code.
- LG halacha: `responsive.css` now explicitly gives `display:none!important` priority to hidden cards; its earlier forced `display:inline-block!important` erroneously revealed placeholders. `lg-legacy.js` now applies the same basic `renderHoliday` / `renderRoshChodesh` selection window as the main display: Sunday–Saturday; today's main holiday or an upcoming major holiday, and current week's Rosh Chodesh. Neither should display a placeholder card without relevant events. This uses the monthly Hebcal feed, and the cards stay hidden until it arrives.
- Legacy elevator renders Hebrew day and year in gematria rather than Arabic numerals. It still needs actual LG device verification; webOS 3 browser compatibility and public cross-origin access remain device-dependent. All static changes are on main, with no cloud schema changes.


## LG standalone runtime boot fix (2026-11-24)

- The user's actual UH617Y screenshot of `/lg/` showed a live clock but blank parasha, dates, and zmanim; the clock was coming only from the standalone fallback inline script, **not** evidence that `lg-legacy.js` had started. The fullscreen/theme buttons were also inert because the main ES5 module had not initialized.
- `lg/index.html` now deliberately sets `window.SHABBAT_FORCE_LEGACY=true` and loads `../lg-legacy.js` **after** the board DOM at the end of the body, instead of the head. The external script has an explicit load failure warning in `#legacy-status`. The fallback inline code always displays the civil date, binds light/dark and fullscreen buttons, and keeps the clock running. Do not remove this safety net.
- `lg-legacy.js` now bypasses UA/optional-chaining feature tests ONLY when `SHABBAT_FORCE_LEGACY` is true (the dedicated `/lg/` route). Normal root and all modern clients still self-gate. The standalone initialization is scheduled with a zero-delay callback even if `DOMContentLoaded` is not fired; a `started` guard prevents multiple initializations. Sets `window.SHABBAT_LEGACY_LOADED` and `window.SHABBAT_LEGACY_STARTED` flags for diagnostics.
- Fullscreen uses the same standard and WebKit-prefixed Fullscreen API calls used on the working LG elevator; external browser fullscreen UI remains available if the API refuses. Do not claim that fullscreen cannot work on the device: user explicitly reports it works on the elevator screen.
- Mock execution of the forced ES5 module with an unrelated UA and fake successful public APIs populated clock, Gregorian and Hebrew dates, parasha, prayer entries, and last update timestamps. Actual TV verification and real network access are still outstanding. Keep future LG changes isolated and test status indicator `#legacy-status`.


## LG UH617Y critical fallback after TV test (2026-11-24)

- User verified that `/lg/` displayed a working clock/fullscreen and native civil date but **none of the public Hebcal/weekly schedule data**; the primary `lg-legacy.js` runtime either did not start or had not populated the data. The problem was not the clock or the CSS layout.
- `lg/index.html` now has an independent, ES5-only **inline recovery data loader**. After 5.5 seconds it inspects the real UI: if date/parasha/zmanim are still missing (even when `SHABBAT_LEGACY_STARTED` is set), it fetches the same public Hebcal zmanim, Shabbat, converter and calendar endpoints using XHR; it renders Hebrew date in gematria, halacha rules for rain/barech, hides unconfirmed holiday/omer/tachanun cards, populates the prayer board from fixed times and verified cloud schedules via correct `shabbatCloudCallback_` JSONP callback, and updates the footer. If old verified same-day Hebcal cache exists, it is rendered first. The fallback uses NO modern JS/CSS libraries and does not alter server data. It does not guarantee all advanced modern features.
- A standalone inline fallback now binds the fullscreen button (same old standard/WebKit prefixes as elevator), the light/dark toggle and the unsupported wake-lock message **independently of `lg-legacy.js`**, so these remain usable even if the main script fails to load. Fix: the previous fallback erroneously used a double-escaped whitespace regex and could not remove `light-theme`; current code removes the class correctly, and manual selection is respected when automatic sunrise/sunset styling loads. The wake-lock button clearly says unsupported and explains it on click.
- The footer now has two separate high-contrast diagnostic lines: `#last-updated` reports how many of the four Hebcal sources succeeded and which failed (HTTP/CORS/timeout), while `#legacy-status` reports the separate public schedules/JSONP result. Do not merge these into one line because a later cloud callback can otherwise overwrite Hebcal errors. Users can photograph these for debugging.
- Simulated ES5 runtime tests verified two-way light/dark class changes, wake-lock alert, successful mock Hebcal+JSONP rendering (parasha, Hebrew date, zmanim, prayer update metadata) and failure-path diagnostics when the remote API is blocked. **The actual LG device has not yet confirmed data loading from the new recovery path.** Next tests should be done at `https://shabbat.rouach.org/lg/?v=20261124-recovery`, preserving the user’s working elevator screen and modern desktop/mobile pathways.


## LG TV typography, screen fit and LCD image-retention mitigation (2026-11-24)

- Only `/lg/index.html` was changed. The main board and elevator code are intentionally untouched. A scoped CSS block increases title, row labels, times, dates, halacha and prayers while preserving RTL three-column layout and spacing. The two sides of each Shabbat time row use equal 27px fonts, with gap and max-width constraints.
- The header is increased to 25% and clock block to 48% of its row. The runtime **attempts** a fourfold 240px clock (was 60px), shrinking in 5px steps to fit actual clock-block width and header height. Fourfold size is a *ceiling*, not a guarantee on old TV CSS viewport; legibility without clipping is the priority.
- A small ES5 fitter inspects panel scrollHeight/clientHeight and reduces typography when displayed data exceeds panel height; reruns after async schedules, on resize and every minute, preserving no-scroll requirement. Old browser DOM geometry and layout should be verified on actual UH617Y 05.70.50.
- To reduce persistent pixel-edge concentration, `#app` shifts at most +/-2 CSS pixels via prefixed and ordinary transforms every 30 minutes, with interior padding as safety margin. Starts at zero offset. No server or date calculations are affected and no fullscreen dependencies were added. The clock itself already changes each second.
- **Safety caveat:** UH617Y is a LED-backlit LCD TV, not an OLED TV. The motion is modest image-retention mitigation, not a guarantee against burn-in or an alternative to lowering brightness, configuring TV power settings and turning the display off when not needed. The browser frame (when present) does not move.

## LG clock 3x stability fix (2026-11-24)

- User observed the prior 4x attempt immediately shrank back to ~original size because the fitter used unreliable legacy browser scrollHeight/scrollWidth. `/lg/index.html` now uses a stable 180px clock (3x original 60px) and removes the loop which repeatedly reduced the clock font to ~60px. If text overflows horizontally, an ES5 measurement may apply only horizontal scaleX, never vertical or font-size reduction. All other typography and 30-minute +/-2px screen shifts were left unchanged. LG device visual confirmation is still needed.

## LG TV panel-only zoom and living-room footer controls (2026-11-24)

- The standalone `lg/index.html` footer includes two user-facing buttons `#lg-text-grow` (א+) and `#lg-text-shrink` (א−). They are **only on /lg/**, not on the desktop/mobile board or elevator screen. The current text scale is persisted in `localStorage['rouach_lg_panel_text_scale_v1']` (supported levels 80%–150% in 10% steps, default 100%).
- The existing LG ES5 `fitTypography()` script scales ONLY the typography of panels `#left/#center/#right`: panel headings, zmanim labels/times, prayer rows, halacha cards, and elevator-preview text. The clock/header and footer/diagnostic statuses are expressly excluded. The clock stays at the previously requested 180px with a horizontal fit if needed; this feature never increases or decreases it.
- The fit routine first applies the selected scale, then reduces the **effective rendered** scale if panel height or a row width overflows. This bounds clipping/no-scroll even when prayers expand. The user's preferred scale remains saved; view changes are reevaluated after async data, resize, and every minute. The internal effective size may be less than chosen when needed for fit. Do not remove the no-scroll fit protection.
- LG-only footer control buttons and the elevator link are now at least ~44px tall with 19px text in normal height, and smaller but still tap/remote-friendly in short viewports. The footer left side has 69% width and status right side 30%, with wrapped controls. The top header and all time/date/network data logic are unchanged.
- Existing subtle 2px max pixel shift every 30 minutes in the same ES5 module remains enabled. It is only mitigation for static image retention, not a guarantee against LCD image retention or OLED burn-in.
- Verification: all 8 inline scripts were syntax-checked. A lightweight mock verified increment/decrement persistence (`1.0 -> 1.1 -> 1.2 -> 1.1`), panel font updates, no clock scaling and preserved pixel shift. No real LG screenshot test has been performed since this change.

## LG checkbox / footer-hard-stop text fit (2026-11-24)

- /lg/ now enlarges **only** the auto-sunrise/sunset checkbox square to 27×27 pixels; the checkbox label font size is unchanged.
- The three typography panes (#left, #center, #right) now fit **independently** instead of globally. Each panel's content size is checked with scrollWidth/scrollHeight and with visible row/card getBoundingClientRect().bottom relative to the footer's TOP minus 12px safety space. Scales down effective text size, rather than allowing it to overlap the bottom bar. The footer itself uses flex-shrink:0 and the panel flex region reserves bottom padding.
- The user-selected zoom level in localStorage is preserved even when a busy panel hits its max effective size. Further '+' clicks cannot make a panel grow past its physical content height; other panels still use available space. The fit runs after async data and every 15 seconds. All comma-separated typography selectors are re-scoped to the correct panel to avoid accidental cross-column adjustments.
- All changes are restricted to lg/index.html; no modifications to modern clients, public cloud reader, or elevator. No real device validation yet; inspect the exact bottom overlap and check if cramped prayer content is still readable.

## LG visual rollback to last user-approved layout (2026-11-24)

- After subsequent text-fitting updates, the user reported missing prayer labels, tiny times and disappearing footer/header content on the physical LG UH617Y. Reverting just the *last* checkbox/hard-fit edit was insufficient because earlier independent-panel reflow modifications were also responsible.
- Restored **all** of `lg/index.html` from verified Git history at commit `984a502d991939a6a84cd81a680b62ddff759e2d` (the first font zoom feature with the full footer and 180px clock), except the persisted zoom key changed from `rouach_lg_panel_text_scale_v1` to `rouach_lg_panel_text_scale_restored_v2` to reset the user's previously saved oversized/small effective text back to default 100%. The two zoom buttons remain, as do the original network loading, Shabbat details, fullscreen/light-mode, clock and 30-minute pixel shift. No other runtime files were changed.
- **Do not reintroduce** the later per-panel `hasOverflow` / `applyPanelScale` coordinate checks from commits `ddfb7ab`, `987e253`, or `818547c` without real LG testing. Those updates preceded the user-observed regression and did not reliably handle old webOS DOM geometry. Do not make further CSS/font changes until the user verifies visual restoration.
- All inline scripts in this restored HTML passed a syntax check; physical webOS verification is pending.

## LG webOS 3 light-mode contrast repair (2026-11-24)

- Physical LG screenshot after restored zoom layout showed missing/invisible header labels and footer button captions **while times still loaded**. The current working hypothesis is low or broken inherited text contrast in legacy webOS light mode, not missing schedule data. Scoped, explicitly colored and prefixed `-webkit-text-fill-color` overrides were added at the end of `lg/index.html` CSS for the header (weekday, parasha, dates), footer controls, status and prayer labels. Button backgrounds/borders now have strong light-mode contrast. This is a **visual-only fix**; no changes to layout dimensions, font scaling, async data, Fullscreen API, or screen shift.
- All eight inline JavaScript blocks syntax-validated. A physical TV retest is required to confirm that missing captions return; if not, inspect webOS paint/overlay or DOM visibility before making additional font-fit modifications.


## LG missing captions in BOTH themes (2026-11-24)

- Physical LG photos show header titles/day-of-week and footer button labels missing or nearly invisible in **both** light and dark modes, though static markup and timetable data exist. Previous light-only contrast patch was inadequate.
- Current `lg/index.html` includes a final scoped CSS block for both theme states that explicitly sets `color`, `-webkit-text-fill-color`, `visibility` and `opacity` on header titles/dates and footer buttons/links/statuses. Dark theme uses light text on dark controls; light theme uses dark text on light controls. This is a rendering-only change with no font sizing, panel fitting, or cloud logic changes.
- The root cause is still a hypothesis: possible old Chromium 38 text painting/inheritance. Test the TV in both modes. If captions still vanish, verify whether DOM `textContent` is present or whether clipping/layer composition is the root cause before making more CSS modifications.

## LG old Chromium missing header/footer labels — CPU-safe pixel shifting (2026-11-24)

- User reported that static Hebrew text in the top header and bottom toolbar was missing in both light and dark themes, although dynamically updated clock, row labels and times remained visible. The preceding CSS color-only fixes did not resolve it. Hypothesis: webOS 3 / Chromium 38 compositor paint bug because the full `#app` was translated via `transform` every 30 minutes and flagged with `backface-visibility:hidden`.
- In `lg/index.html`, the periodic +/-2px retention-mitigation movement now uses `position:relative` with small `left/top` offsets and explicitly disables the GPU transform/backface-hidden path. The exact half-hour timing and offset sequence are retained. Header/footer text display and footer button font are explicitly specified, but the DOM texts, clock, schedules, light/dark toggling, zoom behavior and panel geometry are not changed.
- All eight inline scripts parse successfully. On-device verification of the text painting is still needed; do not claim this is a proven cause until the LG user confirms.

## LG UH617Y missing header/footer text: fixed-position layout trial (2026-11-24)

- The user still saw only Gregorian date and Hebrew date in the header, and footer control rectangles with partial/absent Hebrew captions, even after exact rollback of `lg/index.html` to commit `31ff694b`. Times and central/prayer/zmanim rows remained populated. Thus the symptom was not resolved by reverting prayer-column fitting or by changing light/dark text colors.
- Current change is a tightly scoped CSS override at the END of `lg/index.html` stylesheet: replace **only** `#header` and `#footer` flexbox layout with old-engine-compatible `display:block;position:relative` parents, and explicitly positioned parasha/clock/date header blocks and control/status footer blocks. Child text is block/static and overflow-visible; footer controls are inline-block. All three data panels, font zoom, clock JavaScript, cloud schedules, main board and elevator app are unchanged. Do not add experimental color/transform changes before device verification.
- Eight inline scripts still parse as JavaScript. **Real LG screenshot verification is pending**; if text remains absent, diagnose computed dimensions and actual DOM text values rather than assuming CSS or replacing the same layout again.

## LG display diagnostic opt-in (2026-11-24)

- After repeated failed visual fixes, the latest physical screenshot still showed a visible clock, Hebrew date and loaded zmanim/prayers but **missing weekday/parasha and illegible footer button captions**. Do not assume inherited CSS colors or missing API data without evidence: both have plausible alternative causes.
- The board at `/lg/` now supports `?diagnose=1` as a strictly opt-in, read-only visual overlay. It reports DOM `textContent`, displayed size and vertical coordinate, CSS display/visibility/color, topmost element at its center, viewport and whether the advanced and recovery LG runtimes started for the header/footer IDs. ES5 only. No layout/data/style mutation in the normal route. User should photograph the overlay to distinguish blank DOM text, invisible CSS paint and blocked/overlapping geometry.
- Do not continue stacking speculative layout fixes; use real diagnostic readings to decide which narrowly scoped correction is justified, and keep a verifiable restore point.


## Private visits dashboard (added 2026-11-26; separate deployment required)

* **Purpose:** private access-controlled live visits dashboard; Cloudflare Worker + D1 (NOT Google Analytics). This is separate from both existing Google Apps Script schedule services. **Committing files to GitHub does not deploy Cloudflare Worker or create D1.**
* **Route:** Cloudflare orange-cloud/proxied route shabbat.rouach.org/datapanel וגם shabbat.rouach.org/datapanel/*; admin at https://shabbat.rouach.org/datapanel, health at /datapanel/health, privacy at /datapanel/privacy. Do not change GitHub Pages origins or existing Apps Script routes.
* **Code:** analytics/src/worker.js (Worker/API/auth/retention), analytics/src/dashboard.html, dashboard.css and dashboard-client.js (private RTL interface), analytics/src/privacy.html (transparency), analytics/schema.sql (D1 tables), analytics/wrangler.toml.example (copy locally to ignored wrangler.toml and fill D1 UUID), analytics/package.json. Public ES5 analytics-tracker.js is included at the **end** of index.html, elevator.html, elevator/index.html and lg/index.html. DO NOT move it into critical render/bootstrap logic or make it required for display.
* **Privacy and security boundaries:** do not put ADMIN_PASSWORD or SESSION_SECRET in GitHub. ADMIN_PASSWORD must be at least 8 characters; SESSION_SECRET must be at least 32 characters. Authentication and detailed visits/IP access run on the Worker only; session cookie HttpOnly/Secure/SameSite=Strict, HMAC checked on every stats request; 5 failed logins per IP hash/15 minutes. Public /collect accepts bounded visitor heartbeats (public telemetry is inherently spoofable) and cannot access schedules or detailed analytics. IPs originate from Cloudflare CF-Connecting-IP, not client JSON; sanitize all displayed content; prevent XSS. Raw IP is cleared on daily cron for visits older than 7 days; full visits deleted after 90 days. Referrer is a hostname only; URL query parameters are never collected. User-level unique counts are browser IDs, not persons; active means a visibility heartbeat in last 90 seconds.
* **No-op until infrastructure is configured:** tracker probes same-origin /datapanel/health ONCE on page load. It does not send events unless health returns true. A 404/timeout is harmless, leaves the site functional and does not retry repeatedly. Actual live stats require Cloudflare account route, D1 database and secrets; see README section for command-line setup and confirmation. Current GitHub branch alone is NOT evidence of production activation.
* **Smoke tests:** verify tracking health fail-closed before deploy; verify /datapanel/collect payload validation; validate unauthorized /datapanel/api/stats returns 401 and never exposes IPs; wrong password produces 401 and rate limit; login sets safe cookie; dashboard views separate board/elevator hits; last_seen expiry after 90 seconds; scheduled retention; LG/webOS 3 display remains unchanged; both elevator paths and board path send correct screen IDs. No new remote JS dependencies.

## 2026-11-29: LG weekly prayer board stuck on Shabbat after Sunday transition

- Device screenshot on Sunday 2026-11-29 at 15:07 showed *Shabbat morning 08:00 and Shabbat mincha gedola 13:00* even though the header/day clock was already Sunday. Underlying problem was the standalone LG recovery routine in `lg/index.html`, which rendered `onSchedule(localStore())` once at startup and only reran it when a new cloud response happened, not when the local date changed. The reliable `lg-legacy.js` runtime is often not started in this TV; keep fixes in the recovery route as well.
- Fix: `onSchedule(db)` now records `lastPrayerDay`, the recovery start registers a 30-second check and calls `onSchedule(localStore())` and `cloudRequest()` on date rollover. It also periodically checks for newer cloud schedules (~15-minute cadence), with a simple `cloudPending` guard to avoid overlapping JSONP requests. The visual layout, font sizes, header/footer, and the working LG backup branch `stable-lg-working-2026-11-24` are untouched.
- Date-change test simulated Saturday 2026-11-28 at 20:30 showing Shabbat Shacharit 08:00 / Mincha Gedola 13:00, then Sunday 2026-11-29 at 15:07 on the same page; after the 30-second callback the board showed weekday synagogue Shacharit 07:10, 07:00, 08:00 and weekday Mincha 16:20 / Arvit 16:55 from the prior-week cache with an explicit stale-week warning. It passed without a page reload. The actual UH617Y still needs a live check.
- IMPORTANT: if cloud week key for the new Sunday is missing, the UI falls back to the preceding week's weekday time fields, **marked as stale**. It must not imply those times are freshly verified.

## LG next-three elevator windows and weekend lifecycle (2026-11-29)

- **Root cause:** In the *actually running* standalone LG recovery path in `lg/index.html` (`SHABBAT_LG_RECOVERY_ACTIVE=true`, advanced legacy runtime frequently not started), the HTML contained `#elevator-next-widget` but `onSchedule()` never populated it. The older `lg-legacy.js` had a partial widget implementation but did not run on this set. Do not rely on that script alone for LG fixes.
- The recovery route now uses an ES5 `latestElevatorSource(db,week)` selecting the latest week **at or before current Sunday week** with at least one valid `elevatorFriday` or `elevatorSaturday` range, regardless of prayer-only weekly updates. When fallback is older than current week, title explicitly says `⚠ עדכון קודם`. Future-dated weeks are never shown prematurely. Validation requires `HH:MM` start/end and `end>start`.
- Widget appears **only on Friday/Saturday**. On Friday show next up-to-three Friday intervals; Saturday show next up-to-three Saturday intervals; Saturday-evening also repeat Friday intervals, capped at **verified Saturday Havdalah + 30 min**. Havdalah is drawn from actual Hebcal `havdalah` data and keyed by Saturday ISO date in `localStorage['rouach_lg_havdalah_by_saturday_v1']`. A different Saturday's Havdalah is never accepted. Without verified cutoff, show a warning rather than claim an exact stop. Show 'finished' once cutoff passes and hide widget on Sunday. Highlight current window with text `פעיל עכשיו`. CSS uses **three compact slots in one row** inside physical-left prayer panel to avoid height overlap; no other panel/clock/header/footer geometry changed.
- The Sunday-rollover fix from 2026-11-29 remains: 30-second date check rebuilds weekday prayers and fetches cloud data. The loop also refreshes upcoming elevator windows every 30 seconds (active/inactive time changes without F5). A fresh day triggers `refreshDailySources(now)` including Hebcal zmanim, weekly Shabbat, Hebrew date and calendar, instead of continuing to show yesterday's data forever. Cloud schedules update about every 15 min and when day changes.
- Prayer display now also matches regular board Friday candle-time transition: after verified current Friday candle lighting switch fixed Shacharit from weekday to Shabbat. The combined Friday Mincha/Kabbalat Shabbat/Arvit `HH:MM` or `+N` offset is supported; Saturday Sh'erit Israel Mincha Gedola, Mincha Ketana, and Motzaei-Shabbat Arvit are supported. Sunday/weekday restores weekday Shacharit and Mincha/Arvit, with stale-week warning as applicable. Previous week's *candle time* is never treated as verified for a new Friday.
- **Regression checks:** ES5 parsing passed for all 10 standalone inline scripts. Time-controlled simulation in Asia/Jerusalem (+02 in December) covering Friday 2026-12-04 16:03 / 16:05 / 17:20, Saturday 2026-12-05 07:40 / 17:20 / 17:50 / 18:01, and Sunday 2026-12-06 00:01 verified weekday -> Shabbat morning switch, three upcoming slots, Friday intervals recurring in Motzaei Shabbat clipped to verified 18:00 cutoff (test fixture Havdalah=17:30), finished after cutoff, and disappearance of widget / restoration of weekday prayers on Sunday. **These times are TEST FIXTURES, not verified live prayer/elevator schedules.** The actual LG device still needs checking with real data; avoid claims of on-device verification.
- Existing backup branch `stable-lg-working-2026-11-24` remains untouched; no changes to original normal desktop/mobile board, cloud backend, or dedicated elevator screen.

## 2026-11-30 LG duplicate Mincha/Arvit and unsupported button icons

- User photographed LG Monday 2026-11-30 at ~15:21; the Sh'erit Yisrael weekday Mincha and Arvit both displayed **16:55**, while the user expects Mincha **16:20**, Arvit **16:55**. Inspection confirmed `lg/index.html` recovery `onSchedule()` uses distinct `item.weekdayMincha` and `item.weekdayArvit` values; `lg-legacy.js`, public board and the private Apps Script writer also use separate fields. **This alone does not establish whether the error is in the cloud record or LG localStorage.** Live Google Apps Script read could not be verified externally. The on-device read-only comparison `/lg/prayer-check.html` (introduced in commit `2c1fdcb`) shows the current week or latest earlier week's `weekdayMincha`/`weekdayArvit` values separately from local cache and live JSONP. User has not yet supplied its result. Do not hard-code 16:20 as if confirmed live, silently swap fields, or overwrite the cloud without evidence. Ask for a photo of the diagnostic specifically, not another photo of the normal board.
- The old webOS 3 browser does not reliably render Unicode moon `☾` for `מצב כהה` or elevator pictogram `🛗` in the footer. In `lg/index.html` and `lg-legacy.js`, the unsupported moon was removed from all dark-mode button labels, and `🛗` was removed from the `מסך מעלית` link; the supported `☀ מצב בהיר` glyph remains. No dimensions/layout/data logic was changed. Stable backup branch remains untouched.

## 2026-12-01: upcoming Chanukah "1 Candle" incorrectly appeared current

- Confirmed first Chanukah lighting of 5787: Friday 2026-12-04 (25 Kislev begins that evening); user reported the card appearing prematurely on Tuesday 2026-12-01. Hebcal uses `date:2026-12-04`, `hebrew:'חנוכה: א׳ נר'` (for illustration). The calendar source was correct; UI presented `chosen.hebrew||chosen.title` without indicating that `chosen.date` was later in the *same week*. This affected BOTH main `index.html renderHoliday()` and old LG `lg/index.html onCalendar()`; `lg-legacy.js renderWeeklyCalendarCards()` shared the same ambiguity.
- Preserve existing semantic product requirement: show important festivals that occur **during the current Sunday–Saturday week**, even when upcoming, but never imply they have already begun. For `chosen.date > today's local YYYY-MM-DD`, prefix the holiday value `בהמשך השבוע (יום שישי, 4.12):` (weekday/date derived from event). Current-day candle events are labelled `הדלקה היום בערב:` rather than presented unqualified; other current-day major holiday names are unchanged. The card remains hidden outside relevant weeks. No CSS, prayer, elevator, cloud endpoint, theme, or pixel-shift changes.
- Regressed the Dec 1 / Dec 4 / Dec 5 scenarios with representative calendar events: both main and LG recovery displayed upcoming Friday on Dec 1 and same-day candle label on Dec 4/5; all inline JS and `lg-legacy.js` passed parser checks. Actual browser verification remains outstanding. Preserve backup branch `stable-lg-working-2026-11-24`.

## Annual 21 Kislev birthday takeover (2026-12-01)

- New standalone ES5 script `kislev-birthday.js` loaded by **both** `index.html` and `lg/index.html`. Trigger determined by that day's Hebcal Gregorian-to-Hebrew converter result (`hm = Kislev / 9`, `hd = 21`), checked against actual local YYYY-MM-DD to reject stale cache. Normal display is untouched except during birthday windows.
- On 21 Kislev of **every Hebrew year**, start a fullscreen, high-z-index 10-second countdown at **15:54:50** for **אליה משה**, then show `מזל טוב לאליה משה!` from **15:55:00 through 15:59:59**; next begin countdown at **16:13:50** for **שילה אברהם**, show `מזל טוב לשילה אברהם!` from **16:14:00 through 16:18:59**. At each endpoint display disappears automatically without reloading the board. Times are based on the device's local wall clock (kiosk configured for Israel). Event scheduler checks every 200ms and suppresses redundant DOM paints; starting the page during an active window will still show the greeting for the remaining duration, and other dates never activate. Confetti and glows are CSS/DOM, with font-size fallbacks for legacy LG webOS 3.
- Main board calls `RouachKislevCelebration.setHebrewDate(hebDate,dateStr)` after successful converter fetch, and LG recovery calls `setHebrewDate(v,dayKey(new Date()))` in `onHebrew`. The script is included near end of both pages and does not modify prayer/elevator/clock/theme logic. Stable backup branch `stable-lg-working-2026-11-24` remains untouched.
- **Licensed sound requirement:** User requested the commercial recording `יום הולדת` by להקת עדן. NO recording was supplied/authorized and none is bundled; `AUDIO_URL` is deliberately blank. Once the user supplies a legally usable audio asset, set `AUDIO_URL` to the same-origin path. Even then, old LG / web autoplay policies may block unprompted audio without user gesture; do not promise guaranteed autoplay.
- Regression simulated the exact two countdown beginnings, both five-minute endings, and next-day absence; all checks passed. Physical device verification still needed. Date checked with Hebcal: 2026-12-01 is 21 Kislev 5787.

## 2026-12-01 user-uploaded Eden birthday MP3: integration awaiting binary asset publication

- User supplied an MP3 in the chat titled `♫ Happy Birthday - יום הולדת - - להקת עדן ♫.mp3` (~4,326,641 bytes, duration 180.245s, stereo MPEG Layer III 192kbps). It currently exists **only as a chat attachment**, not a web-hosted GitHub Pages asset. Do not imply the soundtrack is already playing.
- `kislev-birthday.js` now points `AUDIO_URL` to the future same-origin website asset `/assets/birthday-eden.mp3`. It tries to autoplay only when the five-minute birthday segment begins, loops the 180s track while the celebration remains open, and pauses/resets it exactly when the segment finishes. For browsers refusing autoplay, a large `נגן מוזיקה` action is displayed so the viewer can start playback manually. If the audio resource cannot load, the button hides and the animation continues silently.
- The **binary still needs to be uploaded through GitHub's web UI or another binary-capable upload mechanism** into repo path `assets/birthday-eden.mp3`. Available tool only supports text/blob content, with no bridge to this chat attachment's raw bytes. Uploading this recording into a public repository makes it publicly accessible, so check permission for online use. Do not change the user's layout, LG compatibility, birthday times or backup branch.
