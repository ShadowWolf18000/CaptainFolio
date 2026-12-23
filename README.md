# CaptainFolio 0.9
Hungarian financial planner. The public source contains fictional examples only. HTTPS mode requires a Cloudflare Worker or Pages Function and a single-owner Supabase project. Local file mode is an offline sandbox with no automatic storage. Never deploy a private HTML copy or backup.

## Production setup
1. Create a dedicated Supabase project. Disable new signups and anonymous sign-ins. Create exactly one confirmed email/password user in Authentication. Verify it belongs to the owner before binding it.
2. Apply database/schema.sql once. Check the user again, then run database/owner.sql once. Neither script needs an application secret. If already applied, skip these steps. The singleton row may only be read and updated by the matching auth.uid(). The client cannot insert rows, change owner, or delete the row. An empty table denies everyone. Never attach a user based solely on a sign-up event.
3. Workers (primary) — Connect the repository, project name captainfolio, no build command, deploy command `npx wrangler deploy`, preview command `npx wrangler preview`. The checked-in wrangler.toml routes /api to the same gateway and serves static files from public. Configure runtime Variables and Secrets after the first deployment, not build-only variables. APP_ORIGIN must be the exact production workers.dev origin. Pages alternative — Connect the GitHub repository to Cloudflare Pages, main branch, no framework, build command `exit 0`, output `public`, repository root unchanged. The functions directory must remain alongside public. Do not deploy just the public folder. Allow Pages Functions to run. Use the Production environment only.
4. Under Settings → Variables and Secrets add SUPABASE_URL (project HTTPS origin), SUPABASE_PUBLISHABLE_KEY (sb_publishable_ only), APP_ORIGIN (canonical HTTPS site URL without a trailing slash). No service role or database password. Redeploy after changes. Keep previews disconnected: leave the `[previews]` block in wrangler.toml empty and set no preview variables or secrets, so a preview shows the login page but cannot reach the database. Set Supabase Auth Site URL and allowed redirect URL to the exact production URL with a trailing slash. Configure a verified email sender for reliable password recovery. Test email delivery before relying on recovery.
5. Sign in. Import a private full JSON backup under Mentés és súgó → Visszaállítás. Wait for Mentve before switching devices. Switch browsers and confirm identical balances. Simultaneous changes reject stale revisions. Back up the unsynced copy locally before reloading. The client reads on login and reload. There is no live push.
6. Verify signed-out access, non-owner rejection, password change and reset, mobile layout, and logout after an hour of inactivity in the deployed environment. Apply rate limits to /api at the edge, especially before inviting traffic. Supabase email delivery and rate limits apply. Access and refresh cookies are Secure, HttpOnly and SameSite Strict. The UI locks after an idle hour, also on tab resume. Access tokens may remain valid until expiry after logout. No permanent recovery bypass. Use the provider's recovery procedures if email access is lost.

## Data handling
Supabase Auth manages email and password hashing. Data is sent via HTTPS. Neither the database JSON nor downloaded backups are end-to-end encrypted. Only timestamps for the weekly export reminder and the unsaved-changes warning go into localStorage. Backups and the private edition contain sensitive information. Keep them out of source control. The privacy toggle is only a visual blur. Avatar previews are resized locally. Calendar and document links open external sites only when clicked. Automatic asset pricing requests only the chosen currency pairs from Frankfurter and Coinbase. Manual pricing is the default.

## Accounting and reports
Opening balances exclude pockets. Existing snapshots keep their original first two pocket goal links, if present. New empty production accounts do not get mandatory pockets. In the goal settings, select any active pocket or leave a goal unlinked. The two built-in savings targets remain editable; they no longer require particular account indices. Empty, unreferenced pockets can be permanently removed; referenced empty pockets can be archived and restored. A pocket with a nonzero balance, a recurring rule or a pending charge cannot be removed until those are resolved. Removal never deletes ledger history; deleting or restoring historic transactions that create a nonzero archived balance reopens that pocket. The backup format remains CaptainFolio-4; the client migrates the optional goal links on load. Do not restore an older running client after removing default pockets; reload all open browser tabs. Only the last four digits of an account number are accepted. Transfers leave net worth unchanged. Current market values and outstanding debt are applied across the dashboard chart, which tracks transactions, not historic quotes. Sale proceeds are cash income. Edits to that entry do not automatically reverse units. No cost-basis calculation. Daily refresh occurs on opening or returning to the app after the date changes. Unsupported instruments use manual HUF prices.
Recurring charges use the original billing day clamped to each month's last day. Approving posts once. Skipping and pausing do not debit the account. Pending items keep their original price. Resuming a past schedule starts a new cycle. Annualized active costs extrapolate current rates, not actual year totals.
The planner starts in 2027 and never changes the ledger; the Terv és valóság tab compares the two. Monthly net wages are rounded and received the following month. Reserves are month-end snapshots. Negative free balance indicates a reserve shortfall. Intra-month timing is not modeled. Excel exports a static monthly report. Use print to save a PDF. The CSV importer accepts UTF-8 semicolon or comma separated data with a header, ISO date, description and signed whole HUF amount. Exact matches on date, description, amount, kind and accounts are skipped. Check legitimate identical transactions. No direct bank feed.
The application uses a single versioned JSON snapshot for a small personal ledger. Keep saves under 9 MB and below 20,000 entries per collection. A failed save requires manual backup. No automatic external backups.

## Verification
Node 24, no package install. Run `node test.cjs`, `node smoke.cjs`, `node pocket.test.cjs`, `node session.test.cjs`, `node recovery.test.cjs`, `node save.test.cjs`, `node history.test.cjs` and `node gateway.test.mjs`. DOM and gateway tests use mocks. These tests are separate from live provider checks.

Use the separate balance CSV importer for an exact two-column header and rows such as `Account name;12000`. It matches unique account names, adjusts opening values after preview and expects balances excluding pockets. Manual category renaming updates all historical records. Run `node session.test.cjs` to check the client save queue and stale revisions with a mocked endpoint.


## UI revision (0.6)
- Compact responsive navigation, cards, reports and transaction controls; concentric circular progress indicators show the achieved fraction (outer ring) and remaining fraction (inner ring). The percentage is not capped, but the arc is.
- Hungarian labels distinguish physical bank transfers from bookkeeping: the app records movements only. Pocket deposit/withdrawal preselects the appropriate source and destination.
- The serif type system uses locally hosted Fraunces and Captain Text (a renamed Latin/Hungarian subset of Lora); no font requests to third parties. Original SIL OFL licenses are included in public/fonts.
- Run `node pocket.test.cjs` for deletion, archive, reference remapping, goal changes and legacy backup tests.
- GitHub Actions runs every test suite on each pull request and each push to `main` (`.github/workflows/tests.yml`). To do the same locally: `node --test test.cjs smoke.cjs "*.test.cjs" "*.test.mjs"`. New suites named `*.test.cjs` or `*.test.mjs` in the repository root are included automatically.

## 0.6.1
The dashboard lists occasional 2027 planned costs for the current and next two calendar months, plus the next payment of each active or upcoming subscription of at least HUF 20,000. Subscription names take precedence over matching plan names. Estimates remain visible through the month, irrespective of ledger payments. Select a planned item to open that month. Scrollbars follow the selected theme where supported by the browser. Transaction date labels float on field borders.

## 0.7 — Account dials
The first bank balance includes all its active pockets. Its available balance is listed separately. The matching cash dial reports the first cash account and current-month cash income and expenses, excluding transfers. Additional accounts remain below. The scales use 276 degrees times max(0, balance) / (max(0, balance) + 100000). The exact amount is shown even for negative balances.
The three largest active main-account pockets appear by default. Click a subdial to choose a pocket or drag it to swap positions. Empty slots create pockets. Manual selection pins the arrangement in preferences.watchPins until reset under the dials. Closing a pocket clears its pin. No transaction is created by rearranging dials.

## 0.8 — Relief dials
Rounded arcs replace pointers and tick marks. The account plate contour is the smooth union of a central disk and the subdial seats with 12 units of clearance on a 420-unit face. CSS positions and the SVG outline share the same geometry. The account scale, goal ratios, and pocket pins are unchanged.
Canvas projects a solid tube with spherical caps and directional lighting using per-pixel 3D normals. SVG arcs remain available when Canvas is unavailable. CSS perspective, highlight and shadow layers carry the effect through the interface. Reduced-motion mode disables the hover tilt and transitions. No new dependencies, remote rendering, database changes or bank access.

## 0.9 — Layered chronographs
Circular cases replace the 0.8 relief outline. Three raised bank registers and two cash registers overlap the lower case edge. The main arc covers 228 degrees so low balances stay visible above the registers. Subdials retain 276 degrees. Both use the same balance scale. The larger center pocket is a position, not a separate goal.
Each bezel uses a revolved profile with 3,072 triangles projected into cached light/dark canvases. The tube renderer remains independent, with SVG fallback. Main dials respond to pointer position. Pocket swaps use center-based 3D translation and scaling. Overview hover scales uniformly by 7.5 percent. Reduced motion disables animated transforms.

## 0.9.1 — Bezel smoothing and pocket alignment
The renderer blends inner and outer bezel edges at higher resolution. Bank pocket radii are 58, 74 and 58 on the 420-unit face. Each center sits one radius above a shared baseline so swapping pockets preserves alignment.

## 0.9.2 — Date validation and recovery
New and imported dates must be real calendar days between 2000 and 2099, and transactions cannot be dated after today. Stored records only need a real calendar day, so a snapshot with a mistyped year such as 0026 still opens and can be corrected. The client runs the same validation before saving as on loading and pauses saving with the failing item named, so it cannot store a snapshot that it would refuse to load.
If a stored snapshot still fails validation, the owner stays signed in on a recovery screen. It offers the untouched original for download first, then accepts a valid full backup after confirmation. Nothing is saved before that. The idle logout applies there too. The backup format and the database are unchanged.

## 0.9.3 — Reliable saving
A save that fails because of the network or the server is retried after 5, 15, 45 seconds and so on, up to every 5 minutes, and when the browser comes back online. When the server reports another revision, the client loads the stored snapshot and compares values, not text, because JSONB does not keep key order. It continues only if the stored data equals a snapshot this page sent, or the one it started from. Everything else stays an explicit conflict and nothing is overwritten.
An unchanged login no longer writes to the database. When the idle hour ends with unsaved changes, the page is hidden, one last save is attempted, and logout follows within seconds. If changes may be lost, only a timestamp is kept in localStorage, and the next login shows a warning. No financial data is stored in the browser.
The gateway reports a busy or unavailable Supabase as 429 or 502 instead of logging the owner out, and keeps a rotated refresh token even if the request fails later. `test-client.cjs` is the shared mock client for `recovery.test.cjs` and `save.test.cjs`.

## 0.9.6 — Stable record identifiers

Snapshot format `CaptainFolio-5`. Accounts, transactions (also in the bin) and schedules have a permanent `uid`, and stored references (`account`, `target`, `parent`, `rule`, goal and watch pockets) use it instead of a list position. In memory the app still works with positions; `pack` and `unpack` in `public/backup.js` convert at the border.

- `CaptainFolio-4` snapshots, backups and earlier versions still load. Conversion is deterministic, and logging in alone does not store it: the owner's next change does.
- 0.9.5 and older cannot read a stored `CaptainFolio-5` snapshot and show the recovery screen without changing it. To go back, first restore a `CaptainFolio-4` version or backup.
- Categories are still referenced by position, because they can only be renamed. Assets and debts have no `uid`, because nothing refers to them.

## 0.9.5 — Small interface fixes

- Transaction filters survive edits and saves; they reset when another page is opened.
- Dark mode and hidden amounts are remembered in this browser (`cf.theme`, `cf.mask`; no financial data).
- Captain Text: the space is no longer widened by tabular figures, and → and ↗ are part of the font.
- Date filter labels no longer cover the field border; the smallest phone text is larger and settings buttons fit their labels.

## 0.9.4 — Version history
`database/history.sql` is an additive migration. Apply it once after schema.sql and owner.sql; running it again is safe. A trigger archives each replaced snapshot in the same transaction as the save. Clients can only read their own versions. The newest 30 versions stay, plus the last one of each of the past 30 days. Above 100 MB in total the oldest are removed, except the newest 3.
Beállítások és súgó lists the versions. Restoring one is an ordinary save with a new revision, so the current state is archived first. Until the migration is applied, the panel says that history is not enabled and everything else works as before. History lives in the same database, so downloaded full backups are still needed.
To test the migration, run `psql -v ON_ERROR_STOP=1 -f database/history.test.sql` in an empty throwaway PostgreSQL database, never in Supabase. GitHub Actions does this on every pull request.
To remove it: drop the trigger captain_archive on public.captain_state, then the function public.captain_archive() and the table public.captain_history.

## 0.10.0 — New look, clock dials and goals
- `ground.js` paints the page ground once per size and theme: random carbon shards, so nothing repeats. `dials.js` draws the clock dials with one WebGL2 shader and no library. Amounts stay HTML text above the canvas. Without WebGL plain CSS and SVG dials remain. Frames are painted only while something moves, and reduced motion is respected.
- Dial geometry lives in `dialScenes` (portfolio.js) and is shared by the shader and the text. Only the cases overlap; `smoke.cjs` checks that no dial covers the scale of another.
- The hand of a dial shows progress towards a goal: twelve is zero, a full turn is the goal. Every account can have one (`accounts[i].goal`), and net worth has `preferences.wealthGoal`. Both are optional additions to the `CaptainFolio-5` snapshot. Without a goal there is no hand.
- Overview cards can be reordered and hidden. The theme follows the device until the switch is used; the choice is stored on the device only.
- The menu is an icon rail that opens on hover or keyboard focus, and a bottom bar on phones.

## 0.10.1
Pages are centred beside the menu rail on windows wider than about 1640 px.

## 0.11.0 — Glass, motion, clearer transactions and planner
- Surfaces are tinted glass in the existing colours (`style.css`). The dial shader gained a glass edge, a deeper recess and a raised middle plate; dials lean slightly towards the pointer.
- `transactions.js` owns the transactions page: a filter panel with removable chips, entries grouped by day, and the trash as a separate view.
- `motion.js` holds movement that CSS alone cannot do: the throw into the trash, sunset and moonrise between themes (View Transitions, instant where unsupported), and light following the pointer. Reduced motion switches all of it off.
- The planner keeps its chart. A month is picked from the chart or the tiles and edited in place while the results update; a month can be copied to the later ones. The large tables are closed until needed.
- The logo leads to the overview. The snapshot format is unchanged.

## 0.12.0 — Chart tooltips, pocket icons and icon buttons
- `charts.js` draws the net worth chart and owns the tooltip of both charts. The pointer, a tap or the arrow keys pick a point; between two points the tooltip tells the change. Tooltips stay off while amounts are hidden.
- `icons.js` lists the icons a pocket can have. The key is stored in `accounts[i].icon`, an optional addition to the `CaptainFolio-5` snapshot. Unknown keys are dropped on loading, and 0.11.0 ignores the field.
- Recurring payments use icon buttons (approve, edit, skip, pause, resume). The menu icons play once and spring to rest.

## 0.12.1
Only the fields of a dialog scroll. The button row lies on the glass without a background of its own.

## 0.13.0 — Phone dials and slower entrances
- Below 620 px the wealth page shows the net worth dial alone, the main accounts as rows and the pockets as tiles, each with a small dial (`smallWatch` in portfolio.js). The separate slim dial scene is gone.
- `floatIn` in motion.js lifts the parts of a page in one after the other, and those below the window when they are scrolled to.

## 0.21.0 — Glass lens and sideways paging on phones
`pager.js` moves a glass lens in the bottom menu. It glides to a tapped item, can be dragged along the menu, and follows a sideways swipe over the page. The leaving page is a still copy without ids and names, removed after the slide. Charts, scrolling tables, fields and pocket dials keep their own gestures. With reduced motion the page changes at once.

## 0.18.0 — iPhone widget
- The widget runs in the free Scriptable app. Settings create a key and show the code (`public/widget-script.txt` with the address and the key filled in). The database stores only the hash of the key.
- `GET /widget` (functions/widget.js) returns one small summary to the holder of the key: monthly limit, spending of the month and of today, free balance, next recurring payment. It cannot reach the snapshot. Switching the widget off or asking for a new code ends the old key at once.
- `widget.js` sends the summary after a save and after login, and only while the widget is on. Until the next save, the widget itself starts a new day or month from zero. The lock screen shows percentages and a date, no amounts.
- Apply `database/widget.sql` once, after history.sql. To remove it: drop the function public.captain_widget_read(text), then the table public.captain_widget.

## 0.17.0 — Quick entry and staying logged in
- `quick.js` is the entry form on phones: amount, then a category on the dial, and the expense is stored under the name of the category. Recent expenses can be repeated with one tap, and the last entry can be undone. The dial seats eight categories; with more, the most used ones get a seat and the rest are listed below. The full form is behind the pencil. Wide windows keep the full form.
- "Maradjak bejelentkezve ezen az eszközön" at login keeps this browser logged in: its cookies last 400 days, the longest that browsers allow, and every use starts that again. The idle hour does not apply there. Without it nothing changed: one hour.
- To lock out a lost device, change the password. That ends the sessions of every device once their access token expires (an hour at most).

## 0.15.0 — Installable on a phone
- `app.webmanifest` makes the site installable. On an iPhone: Safari, Share, Add to Home Screen. The installed app keeps its own login, separate from Safari.
- The page keeps clear of the notch and the home bar, and fields no longer make iOS zoom in.
- When the page becomes visible again, `refreshOnReturn` in cloud.js loads what another device saved since. It does nothing while there are unsaved changes, an open dialog or a focused field.

## 0.13.1 — No mixed releases
For a few seconds after a deployment Cloudflare can serve files of two releases at once. Each script and the stylesheet end with their release number, and `release.js` compares them with `index.html` before `cloud.js` may touch the data. On a mismatch the page loads again by itself. `release.test.cjs` checks the numbers. To raise them: `sed -i 's/0\.22\.0/0.23.0/g' public/index.html public/*.js public/style.css`.

## 0.14.0 — Icon buttons
Repeated actions (edit, move money, deposit, withdraw, sell, restore, refresh rates and others) are animated icon buttons made by `iconButton()` in `transactions.js`. The name shows on hover and is read by screen readers. Main actions, dialog buttons and backup buttons keep their text.

## 0.16.0 — Several years, and the plan next to actual spending
- `plans` holds one plan per year from 2027. The first stays in `plan` of the snapshot, the later ones are the optional `laterPlans`, which is left out while there is only one. A later year whose `opening` and `first` are null continues the December balance and pay of the year before it, for A and B separately. The format stays `CaptainFolio-5`; older releases open such a snapshot but drop the later years with their next save.
- `progress.js` owns the Terv és valóság tab, which replaces the monthly budget tab. Transfers do not count. The year-end estimate adds the average monthly difference of the closed months to the plan for each remaining month, the current one included. Closed months without entries are left out. A month without a plan is measured against the monthly budget.
- Categories belong to the cost line with the same name until the owner pairs them; the pairs are stored in the optional `links` of a plan, by category position.
- `plan.test.cjs` covers all of this with fictional data.

## 0.19.0 — What can be spent today
- `daily.js` owns the first card of the overview. A day may spend (free money - recurring payments still due this month - unpaid fixed lines of the plan - the planned savings that are not in pockets yet - the amount that always stays) / (days left, today included), rounded down to 100 Ft. Free money is every account except pockets. Income counts once it is booked.
- Everyday spending of a day is compared with the allowance that the same day had. Approved recurring payments and fixed lines are not everyday spending.
- Optional additions to the `CaptainFolio-5` snapshot: `fixed` (cost line positions) in a plan and `preferences.keep`. Both are absent until used.

## 0.20.0 — When does a purchase fit
- `purchase.js` owns the Belefér? tab of the planner. It stores and books nothing.
- `moneyAhead` starts from today's free money, adds the income and subtracts the costs and the growing savings of the plan, month by month. In the current month only the part that has not happened yet counts. After the last planned year its plan repeats, up to ten years.
- A purchase fits in the first month after which the free money covers it for a whole year. Pockets with a goal fill one after the other, the smallest gap first, from planned savings and free money. The purchase comes before them, but never takes the planned savings.

## 0.22.0 — Monthly summary
`summary.js` owns the Havi összefoglaló tab of the transactions page: income, spending and the rest of a month, spending by category next to the month before, the largest changes, and the yearly cost of the active recurring payments. It opens on the last full month. A running month is compared with the same days of the month before. Transfers do not count, and nothing is stored.

## 0.23.0 — Pages that scroll and glide on their own
- On phones each page is a pane with its own scrolling (`pager.js`). A page keeps its place, and it glides on while another one comes in. The app still draws into `#view`; `pager.js` moves that id, the header and the top bar to the pane in front. Resting panes carry their old ids as `data-was`, so look elements up under `#view` when a class or data attribute can occur on several pages.
- The bottom menu lies outside the panes and reacts when the finger lifts, so the first tap counts even while a page is gliding. A tap on the open page's item goes back to the top.
- Pages and the glass lens hang on springs. They follow the finger, keep its speed and can be caught midway. Dragging along the menu turns the pages with it.
- Coming back to the app checks for a new release and loads it, if nothing is open or unsaved. An app on a home screen could otherwise run an old release for days.

## 0.24.0 — Calmer menu
- On wide windows the open menu pushes the page aside instead of covering it. Below 1150 px the page slides as a whole.
- On phones the lens sits exactly on its button while it is raised, and it moves without swinging over. The whole way of a page or the lens is worked out first and runs as a browser animation, so drawing the new page cannot make it jump.
- A swipe along the bottom menu opens the neighbouring page: to the right the item on the left, to the left the item on the right. This replaces dragging the lens. Pages and lens stop at both ends.

## 0.25.0 — Easier swipes
- A swipe over the page now starts on charts, pocket dials, fields and at the edge of the screen too, with a slant, and while the page still rolls. A short flick is enough.
- The resting pages are drawn in quiet moments, so nothing is drawn under the finger. The page that comes in is drawn again when it stands still. Until then the app must not rely on `draw()` having run for `page`.
- A swipe along the bottom menu follows the finger: to the right opens the item on the right. Paging is faster.
- On phones a pocket dial is picked up by resting a finger on it for a moment.
- Changing the theme keeps the open side menu, the scroll position and anything half typed. The sky animation plays as before.

## 0.25.1 — Two icons at a time
- When the page changes on a phone, only the icon that is left (closing) and the new one (opening) move. The icon of the open page stays open.

## 0.25.2 — Hidden amounts stay hidden
The blur over hidden amounts grows with the size of the text, so large figures cannot be read through it. The percentages of small pocket dials are hidden too.

## 0.25.3 — No halt between two pages
- After a swipe over the page nothing is opened or drawn until the track stands still; `heading()` in `pager.js` names the page that is on its way. The two neighbours are kept painted beside the screen, and cards on phones no longer blur what is behind them.

## 0.26.0 — Sliding markers
- The marker of the side menu slides to the chosen page. Only the icon that is left and the new one move; passing over the menu with the pointer no longer starts icons.
- Every row of tabs has the same sliding marker (`slideTabs()` in `motion.js`). A new row of tabs only needs `class="tab"`, buttons with one data attribute and `active` on the chosen one.

## 0.26.1 — Home screen icon in two flat colours
- iOS turns the icon into glass by itself and offers web apps no separate clear, dark or tinted version. It removes the background colour, so the cream bars on the cream icon lost their outer halves. The icon is now one light mark on one brick background.
- iOS keeps the old picture until the app is deleted from the home screen and added again.

## 0.27.0 — Dials as solid models, clearer glass
- `dials.js` draws each dial as a solid model (case, face, raised plate, hour blocks, progress bead, hand) under a clear watch glass. The same model is used on the wealth page, the overview, the planner and on phones.
- Dials no longer lean towards the mouse. They are seen from the middle of the screen, so scrolling shows their side, and they swing once when their page opens. `prefers-reduced-motion` keeps them still. The text turns with the dial through `--turn`.
- Panels, buttons, menus and dialogs let more of the ground through and blur it less (`--cloud`, `--blur`).

## 0.28.0 — Buttons set into corners
- `cornered(panel, button)` in `transactions.js` curves the top right corner of a panel round a button. It is used for the goals, the accounts and the month of the plan. A mask cuts the corner, so the shadow sits on the wrapper.
- Dials face straight ahead and no longer swing when a page opens. Only scrolling tips them. The watch glass has a curved, clearly visible edge.
- Deposit and withdraw show a coin going into or out of a pocket. The account icons on the overview open the accounts page. The header no longer says that the data was loaded.

## 0.28.1 — Tabs that really slide
- The chosen tab is no longer painted before the marker gets there (dark theme), its label changes colour under the edge of the marker, and what stands under the tabs turns sideways with it.
- With the pointer over the side menu the mouse wheel steps through the pages.

## 0.29.0 — Buttons embraced by their panel
- `cornered(panel, top, low)` closes the panel about three quarters of the way round a button, in the upper or the lower right corner. `addButton` puts a labelled plus into the lower corner: new pocket, new asset.
- `leading(panel, page, title)` in `app.js` puts an arrow to another page into the corner. It replaces the "Összes" and "Megnyitás" links on the overview.
- The light on the dials follows the time of day instead of the mouse (`daylight` in `dials.js`).
