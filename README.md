# Hishob Book

An offline-first personal expense tracker for Android and iOS, built with React
Native, Expo SDK 58, TypeScript and Expo Router. All financial records are stored
in the app's private SQLite database on the phone. No backend, login, API,
analytics, remote assets, cloud integration or over-the-air updates.

## Features

- Three main home cards: Salary remaining (monthly salary beneath), global Amazon Pay balance, and total outflow with expense/investment rows inside.
- Separate Amazon Pay wallet with manual top-ups and available-balance corrections; carries across months.
- Salary or Amazon Pay source on every transaction, defaulting to Salary.
- Expense or Investment categories (for example SIP or shares); every category's name/type is editable, including all twelve built-ins.
- Transaction creation, editing, confirmation before deletion and notes.
- Tap-to-pick transaction dates: Add stays within the selected month; Edit can move between months.
- Shared month selection, monthly transaction list and category pie/bar charts including both types and sources.
- Selected-month report download as a printable PDF or Excel-compatible CSV; the CSV keeps a single sortable transaction table.
- All transactions uses compact rows and 20 transactions per page, with Previous/Next controls, range and page counts. SQLite loads only the selected page; changing months starts at page 1, and removing the last row on a final page returns to the last valid page. Home still shows five recent transactions.
- Positive amounts with at most two decimal places, real calendar date validation.
- Built-in deletion protection, immutable built-in status, unique category names and linked-category deletion protection.
- Loading, retry, empty and error states; screen-focus refresh after changes.
- System, Light and Dark appearance, with matching forms, navigation and charts.

## All transactions

The monthly ledger uses compact rows only on **All transactions**. Category,
amount, date, Expense/Investment type, Salary/Amazon Pay source and optional note
remain visible, with labelled Edit/Delete actions and at least 44-point action
targets. Home retains its original cards and **five** recent transactions.

**Previous** and **Next** appear above and below populated pages. Each page has
at most **20** transactions; the range reads, for example, **1–20 of 85** with
**Page 1 of 5**. Boundaries and in-flight operations disable page controls.
An empty month displays **0 transactions**, not an inverted range.

Pagination happens in the repository, not by fetching and slicing the month.
A separate month-scoped `COUNT(*)` and joined `LIMIT ? OFFSET ?` query share a
transaction snapshot, ordered by `expense_date DESC, id DESC` for stable date
ties. Both platforms execute the same parameterized SQL: native uses an exclusive
transaction; browser SQLite uses the existing serialized connection adapter.
Reports and Home keep their existing full-month repository contract.

Changing months resets to page 1. Focus return, pull-to-refresh and successful
deletion reload data. If a final page disappears after deletion or a transaction
moves months, the repository clamps to the last valid page and the screen keeps
that clamped page for later focus loads. Older page/month requests, overlapping
refreshes and blurred-screen results cannot replace the current result. Loading,
retry/error and empty states remain distinct. No dependency or schema change.

## Monthly report exports

On **Reports**, select a month and choose **Download report**. **Excel-compatible
CSV (.csv)** is recommended for filtering and sorting; it starts with the monthly
grand total, expense/investment totals, and salary/Amazon Pay outflows, then has
one row per transaction with date, category, type, payment source, amount and
note. **PDF**
contains the month summary and every transaction, formatted for printing or
sharing. Both formats read the selected month's full transaction list and local
repository totals; they include no data from other months. CSV text is escaped
for spreadsheet safety. No server, upload or account is used. On phones the
native share sheet lets you save or share the generated file; in the browser the
CSV downloads and the PDF option opens the print dialog, where it can be saved
as PDF. On web, the PDF opens a separate print-ready report tab so the browser
can include all transactions across as many printed pages as needed; enable
pop-ups for localhost if prompted. These are human-readable reports, not a
restorable database backup.

## Transaction dates

Tap **Transaction date** to open the local calendar; no typing is needed. On
**Add transaction**, only the selected month's real calendar days are offered,
and saving also validates that month. The default is today for the current month,
otherwise its first day. Change the month above the form to add elsewhere; this
resets the new-transaction form. On **Edit**, the saved date is preserved even if
the ledger shows another month. Calendar arrows allow moving the transaction to
another month; saving switches the ledger to its new month. Tap a day to apply it;
**Cancel**, Android Back or web Escape closes without changing the date.
The calendar supports Light/Dark appearance and runs locally on native and web,
without a new dependency or network request.

## Appearance

Use **Appearance** on the dashboard to choose **System**, **Light** or **Dark**.
System is the default and follows device appearance changes. The choice is read
before the first app render and persists across restarts: a separate local SQLite
key-value store on phones, localStorage in the browser preview. No new storage dependency,
financial-schema migration, account or network request is needed. Expo System UI
enables Android's automatic appearance and matching native root backgrounds. Browser and phone
preferences are separate; clearing their local storage removes the preference.
If settings storage fails, the ledger still opens; an inline warning explains
the system fallback or session-only change and how to retry saving.

Native launch screens appear before JavaScript can read an explicit override;
they may briefly follow the device theme instead. Verify native dropdowns, status
bar, keyboard and cold-start behavior on a physical device after rebuilding.

## Salary and Amazon Pay

Choose **Salary** or **Amazon Pay** under **Pay from** when adding or editing an
transaction, including investments. New transactions default to Salary; old v1 records migrate to Salary.
Only the selected source is deducted:

- **Salary remaining** = selected month's salary/budget minus that month's Salary expenses **and investments**. Amazon Pay transactions do not reduce Salary.
- **Amazon Pay balance** = all manual credits/corrections minus all Amazon Pay
	transactions, across every month (including future-dated transactions).
- **Expenses** excludes investments. **Investments** is shown separately.
- **Total outflow / grand total** = selected month's expenses + investments, from **both sources**.
- Category charts include both types and sources; legends identify Expense or Investment. Reports also show source outflows. Top-ups/corrections are not expenses, investments or salary income.

## Categories and investments

In **Categories**, choose **Expense** or **Investment** when adding a category.
Edit any category's name and type, including built-ins. Built-ins cannot be deleted;
custom categories cannot be deleted while any transaction links to them.

Classification belongs to the category, not a frozen copy on each transaction.
Changing a category's type reclassifies **all its past transactions across all months**.
A visible warning and separate **Confirm reclassification and save** action precede
the change; cancel leaves stored data unchanged. The repository also requires an
explicit acknowledgment for a used category's type change. Names remain unique,
case-insensitively, across both types. IDs, amounts, dates, sources, notes and
transaction timestamps remain unchanged when reclassifying. Source balances and
grand totals do not change; the expense/investment split does.

Use the shared **Add transaction** form for expenses and investments; category
options show their type. Amount, source, date and notes keep the same validation.
Investments debit the **chosen source**, exactly like expenses; they are not a
separate wallet, asset valuation, return calculation or income. Existing internal
expense table/repository/route names remain for compatibility, but visible ledger
titles use transactions or outflow where both types are included.

Open **Manage Amazon Pay** on the dashboard. **Set initial available balance** or
**Adjust current available balance** takes the amount available **now**, after
any already-recorded transactions. Zero is valid. The app records the signed
correction needed to reach that amount; it never deletes transaction history.
**Add money (top up)** adds a positive amount instead of replacing the balance.
Use at most two decimal places. These operations do not change monthly budgets.

Changing months never resets the wallet. Editing a transaction's amount or source,
moving it between months, or deleting it automatically recalculates both balances.
Deleting an Amazon Pay transaction restores its debit even if a later manual balance
correction exists. If historical spending was already reflected in your opening
available balance, use a current-balance correction after entering that history
to avoid counting it twice.

Expenses and investments may take either balance below zero; saving is not blocked. The dashboard
warns for negative balances, and wallet management also warns for Amazon Pay.
This is **manual, local bookkeeping only**: no Amazon login, API, payment,
transfer, balance fetch or integration. The app does not move real money.

## Install

Node.js 24 LTS and npm are recommended. Installation requires internet; using the
installed release app does not. Native packages use Expo's SDK compatibility map.

```sh
npm ci
```

For reference, the dependencies were installed with:

```sh
npx expo install expo-router expo-sqlite @react-native-picker/picker react-native-svg react-native-safe-area-context react-native-screens expo-linking expo-constants expo-status-bar expo-file-system expo-print expo-sharing
npm install react-dom@19.3.0 react-native-chart-kit react-hook-form zod @hookform/resolvers
npm install --save-dev vitest
```

React DOM is pinned exactly to React's version for Router peer compatibility.
The local browser preview uses SDK-compatible react-native-web. In corporate
environments, Expo's metadata request may fail due to
certificate interception. Configure a trusted corporate CA or use
`EXPO_OFFLINE=1 npx expo install ...` to use the bundled SDK version map. Never
disable TLS verification. The lockfile makes repeat installation deterministic.

## Local laptop browser preview

Run `npm run web`, then open the localhost URL printed by Expo (normally
http://localhost:8081). No phone, tunnel, cloud, VPN change or backend is needed.
The launcher runs `expo start --web --localhost` with `EXPO_OFFLINE=1`; keep its
terminal running. SDK 58 rejects combining `--localhost` and `--offline` because
the latter forces LAN, so the launcher sets offline mode through the environment.
If the default port is occupied, use the actual URL printed in that terminal.

Use fictitious **TEST** records for preview. SQLite runs locally in a browser
worker and persists in browser storage, separate from the phone database. There
is no sync or upload. Reloading the same browser/profile/origin preserves records;
changing browser, profile, hostname or port opens separate storage. Clearing site
data or private-browsing storage removes records. Browser storage may also be
evicted: this preview is not a backup or a substitute for device acceptance.

Metro serves SQLite's bundled WASM and COOP/COEP headers for SharedArrayBuffer.
Use a modern browser supporting cross-origin isolation and local browser storage.
Web queries and whole transactions are serialized on the single connection;
native platforms retain Expo's exclusive transactions. Browser deletion uses
confirmation dialogs; native Alert behavior is unchanged.

## Development and local release builds

```sh
npm start
npm run typecheck
npm test
npm run export:android
```

VS Code's **Run Build Task** runs type checking, tests and Android Metro export.
No server is launched automatically. Metro's offline flag disables Expo network
lookups; a development session still uses a local computer-to-phone connection.
Expo Go/dev tooling is not the release app and has its own network behavior.

For a standalone Android build, install Android Studio, its Android SDK and JDK
as required by React Native, connect a device or start an emulator, then:

```sh
npm run android
npx expo run:android --variant release
```

Initial native dependency downloads need internet. Android releases block the
INTERNET permission and disable automatic Android backup. For Metro-connected
Android debug builds, permit development networking temporarily in a local debug
manifest if needed; never add it to the release manifest.

iOS builds require macOS, Xcode and signing; Windows cannot build iOS locally.
On a Mac use `npm run ios` for development or local Xcode Archive for release.
No EAS/cloud build or remote service is required. Signing and store distribution
are separate from the app's offline data handling.

## Project layout

- `app/`: Expo Router screens and root database initialization.
- `src/database/`: SQLite initialization, categories, budgets, expenses and wallet repositories.
- `src/components/`: reusable forms, cards, month picker, charts and list rows.
- `src/hooks/`: selected-month context and cancellation-safe focus loading.
- `src/types/`: data contracts.
- `src/utils/`: currency, date, calculations, report formatting and shared Zod validation.
- `src/theme/`: local styles and palette.
- `tests/`: real SQLite SQL integration through a Node adapter and utility tests.

SQL never appears in screen components. Values use placeholders; schema changes
and seeding run in an exclusive transaction on native, or a serialized transaction
in the browser preview. `PRAGMA user_version` records schema version 3,
WAL is enabled, and foreign keys are enforced. Dates use local
calendar keys, not UTC conversion; changing an expense date moves it to the
corresponding month. Amounts are validated to two decimals and stored as REAL per
the requested schema, with totals rounded to paise.

### Compatibility and migration

Versions 1 and 2 upgrade atomically to version 3 on both native and browser SQLite.
The v1-to-v2 step remains:
an additive `payment_source` column defaults existing rows to `salary`, and an
`amazon_pay_credits` ledger stores top-ups and signed corrections. Expense IDs,
timestamps, notes, categories and monthly budgets are preserved; no tables or
records are rebuilt or dropped.

The v2-to-v3 step adds `categories.type`, constrained to `expense` or `investment`,
defaulting **all existing categories and their history to Expense**. The old
`protect_default_category_update` trigger is dropped and replaced with an
immutable `is_default` flag trigger; built-in name/type editing is now allowed.
The built-in deletion trigger and transaction foreign keys remain enforced.
Existing Salary/Amazon Pay sources, credits, category IDs, transaction IDs,
timestamps, budgets and notes are preserved. Existing v3 databases do not rerun
either migration or reseed categories. Unknown newer versions are rejected
without downgrading. Keep only the upgraded app accessing this database; do not
run old and new builds against the same live ledger.

A failed migration rolls back its schema/version changes and can be retried.
Available-balance corrections read the current balance and write the delta in
one transaction; browser queries and transactions use the same serialized queue
as native repositories. There is no separate browser wallet store or cloud copy.

Rollback is not an automatic downgrade: the old app intentionally rejects schema
version 3. Retain the upgraded app, or restore a pre-upgrade database snapshot
using platform tooling if one was made. Do not lower `user_version` by hand;
monthly report exports are not full-database backups and cannot restore a ledger.
No destructive migration or old-column removal is performed.

## Persistence, privacy and device acceptance checklist

The private database is `pocket-ledger.sqlite`. Closing the app, restarting the
phone and switching it off/on do not delete data. Uninstalling the app, clearing
app storage or losing the device removes access to it. There is no full-database
backup/restore, cross-device sync, recovery service or app-level encryption.
Monthly reports can be exported; sharing them outside the app is user-directed.
Device security
protects the sandbox; platform-managed iOS backups can include app data. Disable
iCloud/device backup for this app if strict phone-only retention is required.
The app itself never uploads data. Use a device passcode for sensitive records.

Before relying on the app, test a standalone release on a phone:

1. Enable airplane mode and open the app: twelve defaults appear.
2. Set a budget, add a custom category and expenses, view both charts.
3. Edit an expense into another month and check totals there and in the old month.
4. Try duplicate names, zero/negative amounts, invalid dates and linked deletion.
5. Delete an expense after confirming; default categories remain protected.
6. Force-close and reopen, then restart the phone: records and budget persist.
7. Test keyboard behavior, picker, chart scrolling and screen reader labels.
8. Inspect the release Android manifest to verify INTERNET is absent.
9. Set an Amazon Pay balance (including zero), top up, and spend from each source.
	Switch months: Salary is monthly; Amazon Pay carries across months.
10. Switch an expense's source, move its month, then delete it. Check both balances,
	 total spending and category charts. Correct the current wallet balance after
	 historical debits, force-close and reopen; the corrected balance must persist.
11. Add an Investment category and transactions from both sources. Check exactly
	 three main home cards, separate expense/investment rows, combined outflow,
	 Salary deductions and the global wallet; edit/delete investments and recheck.
12. Rename a built-in; change a used category's type. Cancel the warning first
	 (no stored change), then confirm. All months' splits and chart labels update,
	 without changing source balances. Built-in and linked deletion stay blocked.
13. Add at least 21 TEST transactions in one month. Check 20-row pages, ranges,
	 Previous/Next boundaries, month reset, and final-page clamping after deletion
	 or a month move. Home must still show five original-style recent rows. Check
	 Edit/Delete touch targets and screen-reader labels in both Light and Dark.

Automated tests verify repository SQL using Node's real SQLite engine and a
minimal expo-sqlite adapter, not the native bridge. Physical-device persistence,
native chart rendering and operating-system backup behavior need device testing.

## Personal GitHub repository

The project is ready for Git, but has not been pushed or linked to an account.
Use VS Code Source Control to initialize/publish when desired, sign in through
the secure GitHub flow and choose a private or public personal repository.
Never commit phone databases, credentials, native signing keys or dependencies.

## Verification status

All transactions implementation checklist (latest validation):

- [x] Compact ledger-only rows; original Home five-row presentation unchanged.
- [x] Repository count plus 20-row LIMIT/OFFSET, month scoping and stable date/ID order.
- [x] Previous/Next ranges, empty/error/loading states, month reset and persistent final-page clamp.
- [x] Real SQLite integration tests on native-adapter and serialized browser-adapter paths:
	 85 rows, exact 20-row boundary, partial/empty pages, deletes/month moves,
	 oversized/invalid page requests, parameter binding and no full-month slicing.
- [x] Request-ownership tests cover stale page/month results, old reload closures,
	 overlapping refreshes, blur/refocus, error retry and successful empty results.
- [x] TypeScript, **114 tests**, Android Metro export and editor diagnostics passed.
- [x] Existing localhost:8081 browser checked with fictitious TEST records:
	 three-page navigation, month reset/scoping, confirmed last-page deletion,
	 focus reload after a month move, clamp retained when a new page becomes possible,
	 note editing, Light/Dark actions, 44-point targets and Home's five recent rows.
	 Test rows were seeded through repositories; navigation/actions used keyboard
	 controls because pointer automation encountered hit-interception errors.
- [x] All 44 transactions and the category created for this pagination check removed
	 (one transaction deleted during the check, 43 during cleanup); month counts
	 returned to their original zero values and System appearance was restored.
- [ ] Physical-device touch, screen-reader and standalone APK/IPA acceptance remain manual.

Monthly report export implementation checklist (latest validation):

- [x] One **Download report** action offers PDF and accurately labeled Excel-compatible CSV.
- [x] PDF includes selected-month totals, source breakdown and every transaction;
	 browser print-to-PDF plus native PDF file sharing are wired offline.
- [x] CSV is a single filterable table, safely escaped and downloadable/shared
	 without exposing other months.
- [x] TypeScript, **136 tests**, Android Metro export and web bundle export passed.
- [ ] Native share-sheet/device acceptance remains manual.

Amazon Pay implementation checklist:

- [x] Additive native/browser migration; old data defaults to Salary and retains IDs.
- [x] Global credit ledger, current-balance corrections, positive top-ups and zero-balance validation.
- [x] Source picker and saved-source editing; separate dashboard balances and report breakdowns.
- [x] TypeScript, all 58 tests, and Android Metro export passed.
- [x] Existing localhost browser checked with fictitious TEST records: migrated
	existing record remained Salary; initial balance 100 + top-up 25 - Amazon expense
	40 = 85; Salary budget 1000 retained 987.50 after its existing 12.50 debit.
	Month changes preserved the wallet; switching source restored wallet to 125
	and reduced Salary to 947.50; moving back to Amazon Pay in December retained
	wallet 85; reports/charts showed its 40 expense. Confirmed deletion restored
	wallet 125; setting zero persisted after reload; zero top-up was rejected.
- [ ] Physical-device acceptance and signed APK/IPA build remain manual.

Tests cover v1 preservation, v2 reopen, future-version rejection, migration
rollback/retry, native/web accounting, edits/deletes/month moves, signed corrections,
validation, browser serialization and platform dialogs. Browser charts rendered
but emitted a dependency DOM warning about `transform-origin`; no chart-library
changes were made. Preview retains a fictitious 1000 budget and zero wallet plus
manual TEST verification credit/correction history. The temporary TEST Amazon
expense was deleted; the pre-existing TEST expense was preserved.

TypeScript, all 28 tests, and Android/iOS Metro exports passed during setup.
The validation task is included in `.vscode/tasks.json`. No device was launched
and no signed APK/IPA was generated. `npm audit` reports three moderate entries
in one transitive advisory chain: Expo → @expo/fingerprint → minimatch (glob
denial-of-service). No forced downgrade or incompatible major override was
applied; update to an SDK-compatible upstream fix when available.