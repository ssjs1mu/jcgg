# JCGG expense tree and item trail Implementation Plan
> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Spec: docs/superpowers/specs/2026-12-07-jcgg-expense-tree-design.md
**Goal:** one JCGG expense tree (category › sub-category ledger › micro tag › brand+pack item), purchases posting to it, an item trail, and a usage audit.
**Architecture:** new files `js/exptree.js` (pure `_et` + review screen), `js/purchtag.js` (posting), `js/itemtrail.js` (trail), `js/useaudit.js` (audit); tests in `tests/`. Items get `ledger`, `svc`, `brand`, `packQty`, `packUnit`.
## Global Constraints
Unique item key = micro + brand + packQty + packUnit; no silent merges; nothing written before approval; header words capitalised; compact tables; Manual map and cache tag updated each release; derivation runs in-app on live data (Firestore), logic tested in node.
## Review Focus
Look-alike micros ("Tomato"/"Tomatoes") flagged not merged; items with no brand or no size still get a row; purchases never double-post when re-tagged; counts missing => audit says "cannot be checked".
### Task A1: Pure derivation + tests (`js/exptree.js`, `tests/exptree.test.js`): `parseSize`, `deriveItem`, `itemKey`, `dupGroups`, `lookAlikes`.
### Task A2: Review screen in Inventory ("Item tree" tab) and Apply (ledger per sub-category with cat, micro in `svc[]`, item fields).
### Task B: Purchase lines post to the item's sub-category ledger with `line.s`; month-end stock journal split by sub-category; re-tag screen for past head vouchers.
### Task C: Item trail view + quality grade on purchase lines.
### Task D: Usage audit with `by`/`at` stamps, tolerances and flags.
