# Probably

**Know the odds before you buy.**

Probably is a local-first web app that turns your real bank history into a probability. Import your transactions, describe a purchase, and see the odds you stay above your safety buffer, as a range of outcomes instead of a single guess.

> **Status:** In development (pre-MVP). Everything below describes the intended v1 scope. Sections marked _(planned)_ are not built yet.

> **Disclaimer:** Probably is a decision aid, not financial advice. Results are estimates based on your past data and the assumptions you choose.

---

## Why this exists

Budgets give a single number, but real spending is noisy, income can be irregular, and recurring bills quietly creep up. Static budgets ignore all of that.

Probably models the variance. It separates what is fixed (recurring bills and income) from what is variable (everything else), then simulates thousands of plausible futures from your own history.

## What it does _(planned for v1)_

- **Import** bank transactions from CSV, with a column-mapping step for any bank's format.
- **Detect recurring items:** subscriptions, bills, and income, with price-creep flags.
- **Simulate a purchase:** lump sum or installments, on a date you choose.
- **Answer with odds:**
  - Probability your balance stays above your safety buffer.
  - Probability you reach an optional goal by a target date.
  - A fan chart showing the P10 / P50 / P90 balance range.
- **Show its assumptions:** lookback window, outlier handling, income timing jitter, spending scale, path count, and seed are all visible and adjustable.
- **Stay private:** all data lives in your browser. Nothing is uploaded.

### Not in v1

- Bank API connections (no Plaid or similar).
- Accounts, login, backend, or sync.
- Investment or portfolio modeling.
- Multi-currency conversion.
- Any LLM or AI dependency.

---

## How it works (short version)

1. **Normalize:** transactions become integer minor units with ISO dates and normalized merchants.
2. **Split:** confirmed recurring items are scheduled on their expected dates; everything else is treated as variable flow.
3. **Resample:** variable flow is block-bootstrapped from history in whole-week blocks, which preserves weekday patterns.
4. **Simulate:** thousands of daily-balance paths are run with a seeded random generator inside a Web Worker.
5. **Summarize:** per-path minimum balance and end balance are reduced to probabilities and percentile bands.

Details live in [`ARCHITECTURE.md`](./ARCHITECTURE.md).

---

## Tech stack

| Concern    | Choice                                              |
| ---------- | --------------------------------------------------- |
| Language   | TypeScript (strict)                                 |
| UI         | React + Vite                                        |
| Styling    | Tailwind CSS, shadcn components                     |
| Storage    | Dexie (IndexedDB)                                   |
| CSV        | PapaParse                                           |
| Dates      | date-fns                                            |
| Validation | zod                                                 |
| Charts     | Recharts                                            |
| Simulation | Plain TypeScript in a Web Worker                    |
| Tests      | Vitest, fast-check, Testing Library, fake-indexeddb |

---

## Getting started

**Prerequisites:** Node.js LTS and Git.

```bash
git clone <repo-url>
cd probably
npm install
npm run dev
```

**Common commands**

| Command                 | Purpose              |
| ----------------------- | -------------------- |
| `npm run dev`           | Start the dev server |
| `npm run build`         | Production build     |
| `npx vitest run`        | Run all tests once   |
| `npx vitest --coverage` | Tests with coverage  |
| `npm run lint`          | Lint                 |

**Try it without your own data:** use the built-in demo dataset from the first-run screen _(planned)_.

---

## Using your own data _(planned)_

1. Export transactions from your bank as CSV.
2. In the import wizard, map the date, amount, and description columns, and choose the date format and sign convention.
3. Enter your current balance and its date. Most CSVs do not include one.
4. Review detected recurring items: confirm, edit, or dismiss.
5. Enter a purchase and run the simulation.

**Tips for better estimates**

- Use at least 3 months of history; 12 is better. Short history triggers a low-confidence warning.
- Exclude transfers between your own accounts and one-off outliers.
- Confirm recurring items before relying on results. Only confirmed items feed the simulation.

---

## Privacy

- All processing happens in your browser.
- Transactions are stored in IndexedDB on your device.
- No analytics, accounts, or network calls involving your data.
- Browsers can clear local storage, so use **Export JSON** regularly to keep a backup.

---

## Project structure

```
src/
  domain/      Pure logic: csv, categorize, recurring, sim
  workers/     Simulation worker
  storage/     IndexedDB and JSON export/import
  ui/          React views and shared components
  demo/        Built-in demo dataset
tests/         Mirrors src/
```

Full explanation: [`ARCHITECTURE.md`](./ARCHITECTURE.md). Contributor and agent rules: [`AGENTS.md`](./AGENTS.md).

---

## Roadmap

| Milestone | Scope                                    |
| --------- | ---------------------------------------- |
| 0         | Scaffold, tooling, CI                    |
| 1         | Import pipeline and persistence          |
| 2         | Normalization and recurring detection    |
| 3         | Simulation engine                        |
| 4         | Scenario and results UI                  |
| 5         | Polish, demo mode, export/import, deploy |
| 6         | Write-up on modeling choices             |

**After v1:** side-by-side scenarios, goal tracking, category trends, multiple accounts, irregular-income presets, PWA install.

---

## Known limitations

- The past is not the future. Job changes and one-off events are not predicted.
- Estimates depend on history quality; refunds and transfers can distort inflows if not excluded.
- Precision is not accuracy. Treat the probability as a range-aware guide, not a guarantee.

---

## Contributing

Read [`AGENTS.md`](./AGENTS.md) and [`ARCHITECTURE.md`](./ARCHITECTURE.md) first. In short: keep domain logic pure, add tests with every change to `src/domain/**`, and never send user data over the network.

## License

To be decided.
