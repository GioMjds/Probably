# "Can I Afford This?" — Spec & Implementation Plan

**Project Name**: **Probably**

**Status:** Draft v0.1 (handoff for review and iteration)

**Goal:** A local-first web app that turns your real bank history into a probability: _"If I buy X on date Y, how likely am I to stay solvent and on track?"_

---

## 1. Purpose and positioning

**Problem.** People decide on purchases using gut feel or a static budget. Budgets ignore variance: spending is noisy, income can be irregular, and recurring bills quietly creep up.

**Solution.** Import your transactions, detect what is fixed vs variable, then simulate thousands of plausible futures to give a probability and a range, not a single number.

**Why this stands out (portfolio angle).**

- Real modeling (Monte Carlo with bootstrapped history), not CRUD.
- Privacy by design: data never leaves the browser.
- Explainable output: every assumption is visible and adjustable.
- Demoable in 30 seconds via a built-in sample dataset.

### Non-goals (v1)

- No bank API connections (Plaid etc.).
- No accounts, auth, backend, or sync.
- No investment/portfolio modeling.
- No multi-currency conversion.
- No LLM dependency. Everything is deterministic or seeded-random.

---

## 2. Users and core flows

**Primary user:** an individual managing personal cash flow who wants a defensible answer to "can I afford this?"

**Flow A — First run**

1. Open app, choose "Try demo data" or "Import my CSV".
2. Map CSV columns (date, amount, description), pick date format and sign convention.
3. Enter current balance (CSVs often lack it).
4. Review auto-detected recurring items; confirm or dismiss.

**Flow B — Ask the question**

1. Enter: purchase amount, date (or installment plan), optional safety buffer.
2. App runs the simulation in a Web Worker.
3. See: probability of staying above the buffer, probability of ending above a goal, and a fan chart (P10 / P50 / P90).
4. Adjust assumptions (see §6) and re-run.

**Flow C — Leak review**

1. View detected subscriptions and bills, with monthly/yearly cost.
2. See price-creep flags (amount increased vs earlier history).

---

## 3. Functional requirements

### MVP (must have)

- CSV import with column mapping, date/sign handling, and de-duplication.
- Manual current-balance entry.
- Rule-based merchant normalization and categorization (user-editable).
- Recurring transaction detection (§7).
- Purchase scenario input: lump sum or N installments.
- Monte Carlo simulation with seeded RNG, running in a Web Worker.
- Results: probability metrics + fan chart + assumptions panel.
- Local persistence (IndexedDB) and JSON export/import.
- Built-in demo dataset.

### v1.1 (should have)

- Multiple scenarios compared side by side.
- Goal tracking ("have X saved by date Y").
- Price-creep alerts and "cancel candidate" list.
- Category-level spend trend view.

### Later (could have)

- Multiple accounts.
- Irregular-income modeling presets (freelance).
- PWA install and offline support polish.
- Shareable scenario summary (exports an image/PDF, not data).

---

## 4. Architecture

```
┌───────────────────────────── Browser ─────────────────────────────┐
│  UI (React)                                                       │
│   ├─ Import wizard        ├─ Scenario form   ├─ Results + charts  │
│   └─ Recurring review     └─ Assumptions panel                    │
│                                                                   │
│  Domain layer (pure TS, no framework imports, fully unit-tested)  │
│   ├─ csv/        parse, map, normalize, dedupe                    │
│   ├─ recurring/  detection + price-creep                          │
│   ├─ categorize/ rules engine                                     │
│   └─ sim/        model builder + Monte Carlo engine               │
│                                                                   │
│  Workers: simulation.worker.ts (runs sim/ off the main thread)    │
│  Storage: Dexie (IndexedDB) + JSON export/import                  │
└───────────────────────────────────────────────────────────────────┘
```

**Key principle:** the domain layer is pure functions over plain data. UI and storage are thin shells. This keeps the hard logic testable and portable (e.g., could later move to a mobile or desktop shell).

---

## 5. Data model

All money is stored as **integer minor units** (e.g., cents). Convention: **negative = outflow, positive = inflow**.

```ts
type Transaction = {
  id: string;
  accountId: string;
  date: string; // ISO yyyy-mm-dd, local date, no time
  amountMinor: number; // integer, signed
  currency: string; // ISO 4217
  rawDescription: string;
  merchant: string; // normalized
  categoryId: string | null;
  importBatchId: string;
  dedupeKey: string; // hash(accountId + date + amountMinor + rawDescription)
};

type Account = {
  id: string;
  name: string;
  currency: string;
  anchorBalanceMinor: number; // user-entered balance
  anchorDate: string; // date the balance applies to
};

type RecurringItem = {
  id: string;
  merchant: string;
  kind: "income" | "expense";
  cadenceDays: number; // median interval
  nextExpectedDate: string;
  typicalAmountMinor: number;
  amountStdMinor: number;
  confidence: number; // 0..1
  status: "detected" | "confirmed" | "dismissed";
  priceCreepPct: number | null;
};

type Scenario = {
  id: string;
  label: string;
  purchases: { date: string; amountMinor: number }[]; // installments = many rows
  bufferMinor: number; // minimum acceptable balance
  goal?: { date: string; targetBalanceMinor: number };
  horizonDays: number;
  paths: number; // default 5000
  seed: number;
  assumptions: SimAssumptions;
};
```

---

## 6. Simulation design

### Approach

Split future cash flow into two parts, then combine:

1. **Deterministic-ish part: confirmed recurring items.**
   Scheduled on their expected dates. Amount drawn from a normal/empirical distribution around the typical amount (std from history). Income can be given a timing jitter (e.g., ±N days) as an assumption.

2. **Stochastic part: everything else (variable spending and irregular inflows).**
   **Block bootstrap** from history: resample whole weeks (7-day blocks) of historical non-recurring net flow, with replacement. Whole-week blocks preserve weekday patterns and short-term correlation better than sampling individual days.

3. **Purchase:** subtracted on its date(s) in every path.

### Algorithm per path

```
balance = starting balance (anchor balance rolled forward to today)
for each day in horizon:
    balance += scheduled recurring flows (with sampled amount noise)
    balance += bootstrapped variable flow for that day
    balance += scenario purchases due that day
    track min balance so far
record: min balance, balance at goal date, full daily series (or sampled percentiles)
```

### Outputs

- **P(min balance ≥ buffer)** over the horizon — the headline number.
- **P(balance at goal date ≥ target)** if a goal is set.
- Daily **P10 / P50 / P90** balance bands for the fan chart.
- Expected shortfall: average depth below buffer in failing paths.

### Assumptions panel (user-adjustable)

- Lookback window for history (e.g., 6 / 12 months, default 12).
- Exclude one-off outliers (toggle + threshold).
- Income timing jitter (days).
- Spending scale factor (e.g., "assume I spend 10% more").
- Path count and seed (reproducibility).

### Engineering notes

- Use a **seeded PRNG** (e.g., mulberry32 or sfc32) so results are reproducible and testable.
- Run in a **Web Worker**; report progress; allow cancel.
- Precompute weekly blocks once per run; each path is just indexed lookups, so 5,000 paths × 365 days is fast.
- Confidence note: with limited history (< ~3 months), show a visible warning that the estimate is low-confidence.

---

## 7. Recurring detection

Heuristic, no ML:

1. Group transactions by normalized merchant (and sign).
2. Within each group, cluster by amount similarity (e.g., within ±15% of cluster median) to separate different products from the same merchant.
3. Require **≥ 3 occurrences**.
4. Compute day-gaps between occurrences. Accept if median gap is near a known cadence (7, 14, ~30, ~91, ~365 days, with tolerance) and the coefficient of variation of gaps is low (e.g., < 0.15).
5. Confidence = f(occurrence count, gap regularity, amount stability).
6. **Price creep:** compare the latest amount to the median of earlier ones; flag if increase exceeds a threshold (e.g., 5%).
7. Predict `nextExpectedDate` from last occurrence + cadence.

User can confirm, dismiss, or edit any detected item. Only confirmed items feed the simulation; detected-but-unreviewed items are shown with a warning.

---

## 8. Tech stack

| Concern     | Choice                                                       |
| ----------- | ------------------------------------------------------------ |
| Language    | TypeScript (strict)                                          |
| Build/UI    | Vite + React                                                 |
| Styling     | Tailwind CSS                                                 |
| Storage     | Dexie (IndexedDB)                                            |
| CSV         | PapaParse                                                    |
| Charts      | Recharts or Observable Plot                                  |
| Simulation  | Plain TS in a Web Worker                                     |
| Tests       | Vitest (+ fast-check for property tests on the domain layer) |
| Lint/format | ESLint + Prettier                                            |
| CI/Hosting  | GitHub Actions + Vercel or GitHub Pages                      |

---

## 9. Suggested project structure

```
src/
  domain/
    csv/            parse.ts, mapColumns.ts, dedupe.ts
    categorize/     rules.ts, normalizeMerchant.ts
    recurring/      detect.ts, priceCreep.ts
    sim/            buildModel.ts, engine.ts, rng.ts, stats.ts
  workers/
    simulation.worker.ts
  storage/
    db.ts, exportImport.ts
  ui/
    import/ scenario/ results/ recurring/ shared/
  demo/
    demoData.ts
tests/
  domain/...
```

---

## 10. Testing strategy

- **Unit tests:** CSV parsing edge cases, dedupe, merchant normalization, recurring detection (clean, noisy, and non-recurring fixtures).
- **Property tests (fast-check):** money never becomes non-integer; sim is deterministic for a given seed; probabilities lie in [0, 1]; larger purchase never _increases_ success probability.
- **Sanity scenarios for the sim:** zero-variance history → probability is exactly 0 or 1; huge purchase → near 0; no purchase and positive net flow → near 1.
- **Golden fixtures:** a small demo dataset with known expected recurring items and stable seeded outputs.

---

## 11. Risks, assumptions, and edge cases

| Risk / assumption                                     | Mitigation                                                          |
| ----------------------------------------------------- | ------------------------------------------------------------------- |
| Bank CSV formats vary wildly                          | Column-mapping wizard; remember mappings; no format guessing        |
| Date formats and locale decimals (`1.234,56`)         | Explicit format pickers; preview before import                      |
| Sign convention differs (debits positive vs negative) | Explicit toggle; preview totals                                     |
| No balance in CSV                                     | Required manual anchor balance + date                               |
| Transfers between own accounts distort flow           | Flag likely transfers; let user exclude                             |
| Refunds/reversals look like income                    | Allow category override; outlier exclusion                          |
| Short or gappy history                                | Low-confidence warning; minimum-history check                       |
| Past ≠ future (job change, one-offs)                  | Spending scale factor, outlier toggle, honest framing as "estimate" |
| False-positive recurring detection                    | Require confirmation before use                                     |
| Browser can clear IndexedDB                           | JSON export/import; prompt periodically                             |
| Users over-trust a precise-looking number             | Show ranges, assumptions, and confidence notes next to every result |

**Product note:** this is a decision aid, not financial advice. Include a short disclaimer in the UI.

---

## 12. Implementation plan

### Milestone 0 — Scaffold (½ day)

Vite + React + TS strict, Tailwind, Vitest, ESLint/Prettier, CI running tests.
**Done when:** CI is green on an empty-but-wired project.

### Milestone 1 — Import pipeline (2–3 days)

CSV parse, column mapping UI, date/sign handling, integer money, dedupe, Dexie persistence.
**Done when:** a messy sample CSV imports correctly and re-import creates no duplicates.

### Milestone 2 — Normalization and recurring detection (2–3 days)

Merchant normalization, basic category rules, recurring detection + review UI.
**Done when:** the demo dataset yields the expected recurring items with sensible confidence.

### Milestone 3 — Simulation engine (3 days)

Seeded RNG, block bootstrap, recurring scheduling, purchase handling, stats, Web Worker wiring.
**Done when:** sanity and property tests pass; 5,000 × 365 run completes in about a second or two without blocking the UI.

### Milestone 4 — Scenario + results UI (2–3 days)

Scenario form, headline probability, fan chart, assumptions panel, re-run flow.
**Done when:** changing an assumption visibly and sensibly changes the output.

### Milestone 5 — Polish and ship (2 days)

Demo mode, empty/error states, JSON export/import, README with GIF, deploy.
**Done when:** a stranger can open the link and get an answer in under a minute.

### Milestone 6 — Write-up (1 day)

Post on the modeling choices: why block bootstrap, how recurring detection works, what the limits are.
**Done when:** published and linked from the README.

**Rough total:** ~2–3 weeks part-time.

---

## 13. Open questions for the next iteration

1. Which currency/locale and bank CSV formats do you want to support first?
2. Is the headline metric "stay above buffer" or "reach goal" — or both equally?
3. How should irregular income (freelance) be modeled by default?
4. Do you want a "needs vs wants" categorization layer in v1, and should the simulation treat them differently (e.g., a "cut wants by X%" lever)?
5. Should the priority-planning idea from the earlier brainstorm become a later module here?
6. Open-source license and repo naming/branding.
7. Any accessibility or mobile-first requirements for the UI?

---

## 14. First concrete next steps (for tomorrow)

1. Decide answers to the open questions above (at least 1, 2, and 3).
2. Create a sample CSV (or pick the demo dataset shape) so the import pipeline has a real target.
3. Start Milestone 0 and scaffold the repo under your dev folder.
