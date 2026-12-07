# Masters & lists division ticks Implementation Plan
> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Spec: docs/superpowers/specs/2026-12-07-masters-division-design.md
**Goal:** per-row JCGG/MKJ/Family ticks with cascade; Settings Super Admin only; level prompt when granting rights.
**Architecture:** new `js/mastdiv.js` (pure `_md` helpers + wrappers of `J.expCats`, `J.incCats`, `J.divOf`, tab UI hook); small edits in core.js (canSee) and mod-settings.js (level prompt).
## Global Constraints
Divisions `jcgg|mkj|fam`; category key `"e|"+name` / `"i|"+name` in `meta/cats.div`; capitalised headers; compact tables; Manual map updated; cache tag bumped.
## Review Focus
Ledger created later in a Family category must be hidden from non-Family logins (Task 1 test); Admin must not open Settings (Task 3 check); changing a category back to JCGG restores ledgers.
### Task 1: Category division core + tests (`js/mastdiv.js`, `tests/mastdiv.test.js`)
Produces: `_md.catDivOf(doc,kind,name)`, `_md.visibleCat(doc,kind,name,all,seen)`, `_md.accDiv(a,doc,catOf)`, `_md.nextCats(doc,kind,name,div)`; `J.setCatDiv(kind,name,div)`.
### Task 2: Masters & lists tick columns (same file) — rows for expense/income categories with exclusive ticks; other lists locked to JCGG.
### Task 3: Settings Super Admin only (core.js `J.canSee`) and level prompt on Give access / role change (mod-settings.js).
### Task 4: Manual, release, live restricted-login verification.
