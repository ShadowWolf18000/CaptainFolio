# CaptainFolio 0.2
Hungarian personal finance interface with synthetic HUF data. Open public/index.html locally. No build or installation is required.

## Cloudflare Pages
Connect this repository using Git integration. Select main, use no framework, build command `exit 0` and output directory `public`. No environment variables are required. Only the demo is intended for public deployment.

## Scope
Three gauges track monthly spending, a travel target and an emergency buffer. Edit targets in the planner. The scale stops at 100%, while the actual percentage remains visible. Spending over budget turns burgundy. Current balances include all accounts once. The two savings accounts are excluded from spendable funds. Transfers affect neither income nor spending. The chart follows transaction order, not elapsed calendar time. Negative balances are allowed.

## Privacy and limitations
This is an in-memory demo. Reload resets every change. The privacy switch only blurs the screen. Do not enter real information. The approval queue is pre-populated, without recurrence scheduling. No authentication, cloud persistence, bank connection, currency pricing or private workbook import is configured. Keep those data and credentials out of Git. Before private use, implement owner-only authentication, database access policies, protected recovery, backups and session expiry.

## Verification
Run `node test.cjs` and `node smoke.cjs` with Node 24. The smoke checks use a simulated DOM. Separately check the actual desktop and mobile layouts, switches and transaction forms in a browser before release.
