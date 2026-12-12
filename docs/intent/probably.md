# Probably — Statement of Intent

**Status:** Confirmed — 2026-12-12

**Project:** Probably — _Know the odds before you buy._

**Source spec:** `probably-project-context.md`

---

## Intent

- **Outcome:** A PH-native "can I afford this?" app that turns transaction history into a probability plus a named tight spot — not a budget, not a chart for its own sake.
- **User:** The owner first, against a real low-thousands purchase in the next 1–3 months. PH strangers later, once the number is credible. Portfolio viewers next, via a demo that sells itself.
- **Why now:** The purchase is dated, and nothing PH-built models semi-monthly payroll, 13th-month pay, or GCash float.
- **Success:** The owner would act on its answer for that real purchase. The verdict reads like a sentence a human would say: _"₱35,000 on 15 March — 86% likely you stay above ₱20,000. Tightest: second week of February."_ The demo sells itself in under 60 seconds with a PH-shaped dataset.
- **Constraint:** Local-first, no backend/auth/bank APIs; pure TypeScript domain over plain data, integer minor units, seeded worker simulation. Since no CSV exists yet, the importer stays a generic mapping wizard — no bank-specific parsers until a real export is in hand.
- **Out of scope (MVP):** Bank-specific format detection (BPI/BDO/Metrobank/GCash/Maya parsers), price-creep / cancel-candidate UI, side-by-side scenario comparison, goal tracking, multi-account, PWA polish, multi-currency, LLMs, accounts/auth/sync.

## Priority order

The app is meant to serve three audiences — (A) portfolio viewers, (B) the owner on real purchases, (C) PH strangers — but they pull the build in different directions. **B wins on collision.**

1. **(B) Credibility on the owner's own data** — the MVP must be correct and honest on one real dataset.
2. **(A) Portfolio-grade presentation** — rides on top of B; the demo and verdict sentence are the proof.
3. **(C) Stranger adoption** — downstream of B; only worth pursuing once the number is trustworthy on real PH data.

## Signature moments

The MVP optimizes for two moments, in this order:

1. **The verdict sentence (primary hook):** probability + buffer + a named tight spot.
   _"₱35,000 on 15 March — 86% likely you stay above ₱20,000. Tightest: second week of February."_
2. **The fan chart reveal:** P10 / P50 / P90 bands fanning out after Run.

Supporting, downstream of those two:

- **Leak review** (subscriptions the user forgot, price-creep flags) — v1.1's second act, not part of proving the simulation engine.
- **Assumptions panel** — what makes a technical audience trust the number; every assumption visible and adjustable.

## Data strategy

- **Eventual real sources:** (A) GCash / Maya statement + (B) one PH bank (BPI / BDO / Metrobank) — GCash/Maya for spending, the bank for semi-monthly payroll.
- **First provable dataset:** hand-built (or a manually pulled GCash statement) covering ~3 months of big items. Enough to prove the engine honestly without waiting on a bank export or guessing at CSV formats.
- **Importer shape:** generic column-mapping wizard (date / amount / description, date-format picker, sign-convention toggle, preview). No format guessing, no bank-specific parsers in MVP.
- **Anchor balance:** required manual entry — PH exports typically lack a running balance, and a GCash balance is not the same thing as a bank balance.

## PH-native modeling (the differentiator)

Not an edge case — the reason this app exists for PH:

- **Semi-monthly payroll** (typically 15th + last day of month) as a first-class cadence, not just ~30-day monthly.
- **13th-month pay** and the **Dec–Jan spending spike** handled explicitly.
- **GCash/Maya float** — everyday flow that lives outside a bank account — accounted for in how variable spending is modeled.
- Default currency: **PHP (₱)**, minor units = centavos.

## Scope decisions for MVP

- Recurring **detection** stays in MVP because the simulation depends on it; the **leak-review surface** (price-creep UI, cancel-candidate list) goes to v1.1.
- Headline metric: **P(stay above buffer)** — with the tight-spot date attached. Goal probability is secondary, only if the verdict sentence still fits above the fold.
- Every result ships with its range, assumptions, and a low-confidence warning when history is short (< ~3 months).
- This is a decision aid, not financial advice — disclaimer in the results footer and README.

## Non-goals (unchanged from spec)

- No bank API connections (Plaid, etc.), no accounts/auth/backend/sync.
- No investment or portfolio modeling.
- No multi-currency conversion, no LLM dependency — everything deterministic or seeded-random.

## References

- Full spec & milestones: `probably-project-context.md`
- Codebase rules (use case / where): `AGENTS.md`
- Architecture & layer rules: `ARCHITECTURE.md`

## Next step

Draft the MVP spec / build order from this intent (cut to: generic import wizard → recurring detection → PH-aware simulation engine → verdict + fan chart + PH demo dataset), or run a bloom/ideation pass constrained by this intent before specifying.
