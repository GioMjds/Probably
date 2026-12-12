# AGENTS.md — Probably

Format rule for this file: every entry states **Use case** and **Where**. Nothing else.

---

## 1. Project

- **Use case:** Local-first web app that imports bank CSVs and simulates a purchase to give the odds of staying above a safety buffer.
- **Where:** Entire repo. Root folder: `D:\dev\probably`.

---

## 2. Global rules

### Domain purity

- **Use case:** Keep business logic as pure TypeScript functions over plain data.
- **Where:** `src/domain/**` only. No React, Dexie, DOM, or `window` imports here.

### Money handling

- **Use case:** Store and compute money as signed integer minor units (negative = outflow).
- **Where:** Every file that touches amounts, mainly `src/domain/**` and `src/storage/**`.

### Dates

- **Use case:** Represent dates as ISO `yyyy-mm-dd` strings with no time component.
- **Where:** Transaction, scenario, and recurring types in `src/domain/**`.

### Determinism

- **Use case:** Make simulation output reproducible from a seed.
- **Where:** `src/domain/sim/**` and `src/workers/simulation.worker.ts`.

### Privacy

- **Use case:** Keep all user data on the device.
- **Where:** All code. No network calls that send transaction data, anywhere.

---

## 3. Directory map

### `src/domain/csv/`

- **Use case:** Parse CSV text, apply column mapping, normalize rows, de-duplicate.
- **Where:** Called by the import wizard in `src/ui/import/`.

### `src/domain/categorize/`

- **Use case:** Normalize merchant names and assign categories from rules.
- **Where:** Called after CSV normalization and when the user edits a category.

### `src/domain/recurring/`

- **Use case:** Detect recurring income and expenses and flag price creep.
- **Where:** Called after import completes; results shown in `src/ui/recurring/`.

### `src/domain/sim/`

- **Use case:** Build the cash-flow model and run the Monte Carlo engine.
- **Where:** Called only from `src/workers/simulation.worker.ts` and from tests.

### `src/workers/`

- **Use case:** Run the simulation off the main thread with progress and cancel.
- **Where:** Started from `src/ui/scenario/` when the user runs a scenario.

### `src/storage/`

- **Use case:** Persist data in IndexedDB and handle JSON export/import.
- **Where:** Called from UI hooks and import flows. Domain code never imports it.

### `src/ui/import/`

- **Use case:** Import wizard: file pick, column mapping, preview, balance entry.
- **Where:** First-run view and any "import more data" action.

### `src/ui/recurring/`

- **Use case:** Review, confirm, dismiss, or edit detected recurring items.
- **Where:** Recurring view, shown after import.

### `src/ui/scenario/`

- **Use case:** Scenario form and assumptions panel.
- **Where:** Scenario view.

### `src/ui/results/`

- **Use case:** Headline probability, fan chart, and result details.
- **Where:** Results view after a simulation run.

### `src/ui/shared/`

- **Use case:** Reusable UI primitives, including shadcn components.
- **Where:** Imported by any `src/ui/**` folder. Set the shadcn `ui` alias to `@/ui/shared`.

### `src/demo/`

- **Use case:** Built-in demo dataset.
- **Where:** "Try demo data" action on the first-run view and in tests.

### `tests/`

- **Use case:** Automated tests mirroring `src/` paths.
- **Where:** `tests/domain/**` for pure logic; `tests/ui/**` for components.

---

## 4. Packages

### `react`, `react-dom`

- **Use case:** Render the UI.
- **Where:** `src/ui/**` and app entry.

### `vite`

- **Use case:** Dev server, bundling, worker bundling.
- **Where:** `vite.config.ts`.

### `typescript`

- **Use case:** Strict typing.
- **Where:** All source files; `tsconfig*.json`.

### `dexie`, `dexie-react-hooks`

- **Use case:** IndexedDB access and live queries.
- **Where:** `src/storage/db.ts` for schema; hooks in `src/ui/**` for reads.

### `papaparse`

- **Use case:** Parse CSV text.
- **Where:** `src/domain/csv/parse.ts` only.

### `date-fns`

- **Use case:** Parse CSV date formats and do date math.
- **Where:** `src/domain/csv/**`, `src/domain/recurring/**`, `src/domain/sim/**`.

### `zod`

- **Use case:** Validate mapped CSV rows and imported JSON backups.
- **Where:** `src/domain/csv/**` and `src/storage/exportImport.ts`.

### `recharts`

- **Use case:** Draw the fan chart and trend charts.
- **Where:** `src/ui/results/**`.

### `tailwindcss`, `@tailwindcss/vite`

- **Use case:** Styling.
- **Where:** `vite.config.ts` plugin; main CSS file imports Tailwind; class names in `src/ui/**`.

### shadcn components

- **Use case:** Accessible primitives: button, card, input, label, select, tabs, dialog, table, slider, switch, tooltip, badge, alert, sonner.
- **Where:** Installed into `src/ui/shared/`. Add a component only when a screen needs it.

### `vitest`, `@vitest/coverage-v8`

- **Use case:** Run tests and measure coverage.
- **Where:** `tests/**`; config in `vite.config.ts`.

### `fast-check`

- **Use case:** Property-based tests.
- **Where:** `tests/domain/sim/**` and `tests/domain/csv/**`.

### `fake-indexeddb`

- **Use case:** Run Dexie in tests.
- **Where:** `tests/storage/**` and any UI test that touches storage.

### `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`

- **Use case:** Component tests.
- **Where:** `tests/ui/**`.

### `eslint`, `prettier`

- **Use case:** Lint and format.
- **Where:** Whole repo, run before commit.

### Not installed

- **Use case:** Routing, global state, numeric libraries, PWA plugin.
- **Where:** Add only when a milestone requires it. View switching uses one `useView()` hook in `src/ui/shared/`.

---

## 5. Commands

### `npm run dev`

- **Use case:** Start the local dev server.
- **Where:** Repo root.

### `npm run build`

- **Use case:** Production build check.
- **Where:** Repo root, before deploy.

### `npx vitest run`

- **Use case:** Run all tests once.
- **Where:** Repo root, before commit and in CI.

### `npx vitest --coverage`

- **Use case:** Check coverage on domain logic.
- **Where:** Repo root, after changing `src/domain/**`.

### `npm run lint`

- **Use case:** Lint check.
- **Where:** Repo root, before commit.

---

## 6. Task routing

### Changing CSV import behavior

- **Use case:** Edit parsing, mapping, or dedupe.
- **Where:** `src/domain/csv/**`, then update `tests/domain/csv/**`.

### Changing recurring detection thresholds

- **Use case:** Tune cadence tolerance, confidence, or price-creep percentage.
- **Where:** `src/domain/recurring/**`, then update its golden fixtures in `tests/domain/recurring/**`.

### Changing simulation behavior

- **Use case:** Edit sampling, scheduling, or output stats.
- **Where:** `src/domain/sim/**`, then run seeded sanity and property tests.

### Adding a new assumption control

- **Use case:** Expose a new simulation parameter to the user.
- **Where:** Type in `src/domain/sim/**`, control in `src/ui/scenario/`, display in `src/ui/results/`.

### Adding a new UI primitive

- **Use case:** Add a shadcn component.
- **Where:** Run the shadcn CLI; output lands in `src/ui/shared/`.

### Changing stored data shape

- **Use case:** Add or change a field in a stored table.
- **Where:** Types in `src/domain/**`, schema version in `src/storage/db.ts`, and backup format in `src/storage/exportImport.ts`.

### Adding demo data

- **Use case:** Extend or change the sample dataset.
- **Where:** `src/demo/demoData.ts`, then refresh golden fixtures.

---

## 7. Copy and wording

### Product name and tagline

- **Use case:** Display brand text.
- **Where:** App header, `README.md`, page `<title>`. Name: **Probably**. Tagline: **Know the odds before you buy.**

### Disclaimer

- **Use case:** State the tool is a decision aid and not financial advice.
- **Where:** Results view footer and `README.md`.
