# ARCHITECTURE.md — Probably

How the codebase is organized and the rules that keep it that way.

---

## 1. Principles

1. **Pure core, thin shells.** Business logic is pure functions over plain data. UI, storage, and workers are adapters around it.
2. **Dependencies point inward.** Outer layers may import inner layers. Never the reverse.
3. **Privacy by construction.** No server, no network calls with user data.
4. **Determinism.** Same input and seed produce the same output.
5. **Explainability.** Every number shown can be traced to a visible assumption.
6. **Simplest thing that works.** Add a library or abstraction only when a milestone needs it.

---

## 2. System overview

```
┌──────────────────────────── Browser (single-page app) ───────────────────────────┐
│                                                                                  │
│   UI layer (React)                                                               │
│   import · recurring · scenario · results · shared                               │
│        │                     │                          │                        │
│        ▼                     ▼                          ▼                        │
│   Storage adapter       Worker adapter            Domain layer (pure TS)         │
│   Dexie / IndexedDB     simulation.worker.ts      csv · categorize ·             │
│   JSON export/import    (calls domain/sim)        recurring · sim                │
│                                                                                  │
└──────────────────────────────────────────────────────────────────────────────────┘
```

There is no backend. The browser is the entire runtime.

---

## 3. Layers and dependency rules

| Layer   | Folder         | May import                                                      | Must not import                                                    |
| ------- | -------------- | --------------------------------------------------------------- | ------------------------------------------------------------------ |
| Domain  | `src/domain/`  | Other domain modules, `date-fns`, `zod`, `papaparse` (csv only) | React, Dexie, DOM/`window`, `src/ui`, `src/storage`, `src/workers` |
| Workers | `src/workers/` | `src/domain/sim`                                                | `src/ui`, `src/storage`                                            |
| Storage | `src/storage/` | `src/domain` (types only), `dexie`, `zod`                       | `src/ui`, `src/workers`                                            |
| UI      | `src/ui/`      | `src/domain`, `src/storage`, worker entry, React libs           | Nothing restricted, but no business logic here                     |
| Demo    | `src/demo/`    | `src/domain` types                                              | `src/ui`, `src/storage`                                            |

**Allowed direction:**

```
ui ──► storage ──► domain
ui ──► workers ──► domain
ui ──► domain
```

**Enforcement:** add an ESLint import-restriction rule (for example `no-restricted-imports` or `eslint-plugin-boundaries`) so violations fail CI instead of relying on review.

---

## 4. Folder structure

```
src/
  domain/
    csv/            parse.ts, mapColumns.ts, dedupe.ts
    categorize/     rules.ts, normalizeMerchant.ts
    recurring/      detect.ts, priceCreep.ts
    sim/            buildModel.ts, engine.ts, rng.ts, stats.ts
    types.ts        Shared domain types
  workers/
    simulation.worker.ts
  storage/
    db.ts           Dexie schema and versions
    exportImport.ts JSON backup and restore
  ui/
    import/         Import wizard
    recurring/      Recurring review
    scenario/       Scenario form and assumptions
    results/        Headline odds and fan chart
    shared/         shadcn components and small shared pieces
  demo/
    demoData.ts
tests/
  domain/ ...       Mirrors src/domain
  storage/ ...
  ui/ ...
```

### Module responsibilities

| Module       | Responsibility                                            | Inputs → Outputs                              |
| ------------ | --------------------------------------------------------- | --------------------------------------------- |
| `csv`        | Turn raw CSV text into validated, normalized transactions | text + mapping → `Transaction[]`              |
| `categorize` | Normalize merchants and assign categories                 | `Transaction[]` + rules → `Transaction[]`     |
| `recurring`  | Find recurring items and price creep                      | `Transaction[]` → `RecurringItem[]`           |
| `sim`        | Build a model from history and run Monte Carlo            | transactions + recurring + scenario → results |
| `storage`    | Persist and restore state                                 | domain objects ↔ IndexedDB / JSON             |
| `workers`    | Run `sim` off the main thread                             | messages ↔ results and progress               |
| `ui`         | Collect input, display output                             | user actions ↔ domain/storage calls           |

---

## 5. Core data conventions

- **Money:** signed integer minor units. Negative is outflow, positive is inflow. Never floats.
- **Dates:** ISO `yyyy-mm-dd` strings, local date, no time or timezone.
- **IDs:** opaque strings generated at creation.
- **De-duplication:** `dedupeKey = hash(accountId + date + amountMinor + rawDescription)`.
- **Schemas at the edges:** validate CSV rows and imported JSON with `zod` when data enters the system. Inside the domain, types are trusted.

Core entities: `Transaction`, `Account`, `RecurringItem`, `Scenario`. See `src/domain/types.ts`.

---

## 6. Data flow

### Import

```
CSV file ─► parse ─► map columns ─► normalize (money, date) ─► dedupe
         ─► normalize merchant ─► categorize ─► save (Dexie)
         ─► detect recurring ─► user review ─► save confirmed items
```

### Simulate

```
UI scenario form ─► load history + confirmed recurring (Dexie)
                 ─► post to worker { history, recurring, scenario }
                 ─► domain/sim: buildModel ─► engine (N paths)
                 ─► worker posts progress + final results
                 ─► UI renders odds, percentiles, fan chart
```

The worker receives plain, serializable data and returns plain data. No class instances or functions cross the boundary.

---

## 7. Simulation architecture

**Model split**

- **Scheduled flows:** confirmed recurring items on expected dates; amount noise from historical variance; optional income timing jitter.
- **Variable flows:** block bootstrap of non-recurring history in whole-week blocks, sampled with replacement.
- **Scenario flows:** purchases applied on their dates in every path.

**Per-path state:** running balance and minimum balance; optional daily series for percentile bands.

**Outputs:** P(min balance ≥ buffer), P(balance at goal date ≥ target), daily P10 / P50 / P90, expected shortfall in failing paths.

**Engineering constraints**

- Seeded PRNG (`rng.ts`) for reproducibility. No `Math.random()` in `src/domain/sim/`.
- Blocks are precomputed once per run; paths use indexed lookups.
- Worker reports progress and supports cancellation.
- Short or gappy history surfaces a low-confidence flag in the results.

---

## 8. State management

- **Persistent state:** Dexie tables, read in the UI with live queries.
- **Ephemeral UI state:** local React state and a single `useView()` hook for view switching.
- **No global store and no router** in v1. Add either only when a milestone demands it, and keep view switching behind `useView()` so the swap is local.

---

## 9. Testing discipline

| Level    | Tooling                 | Targets                                                                                                                    |
| -------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Unit     | Vitest                  | CSV edge cases, dedupe, merchant normalization, recurring detection                                                        |
| Property | fast-check              | Money stays integer; sim deterministic per seed; probabilities in [0, 1]; larger purchase never raises success probability |
| Sanity   | Vitest                  | Zero-variance history gives 0 or 1; huge purchase gives near 0; positive net flow and no purchase gives near 1             |
| Golden   | Vitest                  | Demo dataset yields known recurring items and stable seeded outputs                                                        |
| Storage  | Vitest + fake-indexeddb | Schema, migrations, export/import round-trip                                                                               |
| UI       | Testing Library         | Import wizard and scenario form behavior                                                                                   |

**Rules**

- Any change in `src/domain/**` ships with tests in the same change.
- Tests mirror source paths.
- Golden fixtures are updated deliberately, never auto-accepted.

---

## 10. Error handling and failure modes

| Situation                           | Behavior                                                         |
| ----------------------------------- | ---------------------------------------------------------------- |
| Unparseable CSV row                 | Skip, count, and list in the import preview; never silently drop |
| Ambiguous date or sign convention   | Require explicit user choice before import                       |
| No balance in data                  | Block simulation until an anchor balance is entered              |
| History below minimum length        | Run, but show a low-confidence warning                           |
| Unreviewed recurring items          | Excluded from simulation; show a visible notice                  |
| Worker error or cancel              | Surface message, keep previous results, allow retry              |
| Corrupt or incompatible backup JSON | Reject with a clear message; never partially import              |

---

## 11. Storage and versioning

- Dexie schema versions live in `src/storage/db.ts`. Every shape change gets a new version and a migration.
- JSON backups carry a `schemaVersion` field. Import validates it with `zod` and migrates or rejects.
- Browsers may evict IndexedDB; the UI prompts users to export backups.

---

## 12. Decisions log

| Decision            | Choice                 | Reason                                                        |
| ------------------- | ---------------------- | ------------------------------------------------------------- |
| Platform            | Web app (PWA-capable)  | Zero install, easy demo, private by design                    |
| Backend             | None                   | Privacy and simplicity                                        |
| Simulation location | Web Worker             | Keeps UI responsive                                           |
| Resampling method   | Weekly block bootstrap | Preserves weekday patterns and short-term correlation         |
| Money type          | Integer minor units    | Avoids floating-point error                                   |
| Routing             | None in v1             | About four linear views; local data means no deep links       |
| UI kit              | shadcn on Tailwind     | Accessible primitives for form-heavy screens; source is owned |
| Numeric libraries   | None                   | Simulation is sampling and arithmetic                         |
| LLM features        | None                   | Deterministic, explainable, private                           |

---

## 13. Extension points

| Future need              | Where it plugs in                                                  |
| ------------------------ | ------------------------------------------------------------------ |
| Multiple accounts        | `Account` entity; scope queries by `accountId`                     |
| Irregular-income presets | New income strategy inside `src/domain/sim/buildModel.ts`          |
| Side-by-side scenarios   | Multiple `Scenario` records; results view compares runs            |
| Needs vs wants levers    | Category tag plus a spending-scale assumption per tag              |
| PWA install              | Add a PWA plugin at the polish milestone                           |
| Routing                  | Replace `useView()` internals; prefer hash routing on static hosts |
| Sync or backend          | Out of scope; would require revisiting the privacy principle       |

---

## 14. Anti-patterns to avoid

- Putting business logic in React components or hooks.
- Using floats for money.
- Importing Dexie or React inside `src/domain/`.
- Using `Math.random()` or `Date.now()` inside simulation code.
- Passing class instances or functions to the worker.
- Adding dependencies or abstractions ahead of the milestone that needs them.
- Showing a single precise number without its range and assumptions.
