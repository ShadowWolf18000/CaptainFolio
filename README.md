# CaptainFolio 0.4
Hungarian personal finance interface with synthetic HUF data. Open public/index.html locally. No build or installation is required.

## Cloudflare Pages
Connect this repository using Git integration. Select main, use no framework, build command `exit 0` and output directory `public`. No environment variables are required. Only the demo is intended for public deployment.

## Scope
Three gauges track monthly spending, a travel target and an emergency buffer. Edit targets in the planner. The scale stops at 100%, while the actual percentage remains visible. Spending over budget turns burgundy. Current balances include all accounts once. The two savings accounts are excluded from spendable funds. Transfers affect neither income nor spending. The chart follows transaction order, not elapsed calendar time. Negative balances are allowed.

## Privacy and limitations
This is an in-memory demo. Reload resets every change. The privacy switch only blurs the screen. Do not enter real information. Use Mentés és súgó to export a full backup before reloading. No authentication, cloud persistence, bank connection, automatic currency pricing or private workbook import is configured. Keep those data and credentials out of Git. Before private use, implement owner-only authentication, database access policies, protected recovery, backups and session expiry.

## Verification
Run `node test.cjs` and `node smoke.cjs` with Node 24. The smoke checks use a simulated DOM. Separately check the actual desktop and mobile layouts, switches and transaction forms in a browser before release.

## Annual planner
Open Tervező for a fictional 2027 forecast. Choose a month to change paid hours and minutes for A and B, shared net hourly rate, other income, spending and the total month-end reserve. January receives the starting salary. Pay is rounded to whole HUF once per month and received in the following month. December earnings are reported separately for January 2028. The reserve is a snapshot each month, never a cash outflow. A negative free balance is a shortfall against the reserve. The chart and table show month-end figures and cannot detect intra-month shortages.

Terv mentése exports only the annual forecast as unencrypted JSON. Betöltés validates and replaces that plan after confirmation. Neither action updates the current ledger. The public site contains synthetic examples only. Keep backups private. The demo has no network API and no automatic saving.

## Accounts and subscriptions (0.4)
The opening amount excludes pockets. The first two pockets are linked to the dashboard gauges. Bank totals include children, but allocation and net worth sum only individual balances once. A transfer cannot further overdraw its source. Negative balances from expenses are possible. Only the last four digits of an account number are accepted. Investments use current manual HUF prices across the entire dashboard graph. Enter sales proceeds separately. There is no trading integration, cost basis or realized gain calculation.

Schedules produce one pending item per schedule and due date, including skipped months when a backup is restored. The billing day is clamped to month-end and restored in longer months. Existing pending charges retain their original price. Once a charge has been processed the cycle and start are locked. Pausing keeps the queue, resuming after the start resets the cycle to today. The annualized price covers currently active rules at today's rates. Google Calendar opens a single event draft with the service name and date on click. The icons are local simplified SVG drawings.

Full JSON backups include the plan, accounts, assets, entries, deleted entries, targets, schedules and processed queue. Export requires confirmation. Restore replaces all in-memory data after validation and confirmation. The weekly reminder uses only a local timestamp starting at first visit or latest export request. It cannot verify that a download completed. No automatic financial storage. Browser storage for local files may be restricted. For private use keep the HTML and backups off public hosting.
