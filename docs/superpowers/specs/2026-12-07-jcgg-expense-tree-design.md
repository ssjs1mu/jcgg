# JCGG expense tree and item trail (approved approach: expense at purchase) — 7 Dec 2026
## Intent
Why: for any day, month or period, know how much of each material was used, and compare that with what was sold, so Joshi can see whether staff reporting of usage is justified or stock is being manipulated.
At any time Joshi can ask "how many lighters / onions / utensils did we buy, from where, at what quality and rate, and where did they finally land?" and get one chain. Accounts show the category / micro-category bought, never "Kitchen Purchases (Raw Material)".
## Model (one tree, no duplicates)
Category (marked JCGG, e.g. "JCGG - Groceries") › Sub-category = expense ledger ("Groceries – Dairy") › Micro-category = `ledger.svc[]` tag (Milk) › Item = brand + pack (Amul · 2 L) on `items` with `ledger`, `svc`, `brand`, `packQty`, `packUnit`. Unique key: svc + brand + packQty + packUnit. Old inventory category list (`J.INV.CATS`) is retired as a source of truth and shown as the sub-category/category of the item.
## Accounts (approach 1)
Purchase lines post Dr the item's sub-category ledger (line.s = micro tag), Cr vendor; GST as today. Month-end stock valuation journal is split by sub-category (Dr Stock / Cr each ledger). Fixed-asset and personal lines keep their existing routes (grp asset / personal).
## Item trail
Per micro-category, brand+pack or item: purchases (date, vendor, bill no., qty, rate, GST, quality, mfg/expiry), stock on hand now (per brand+pack), and the end of each unit: consumed (to department), adjusted (wastage / damage), returned to vendor, capitalised as asset, personal. Opening quantity + bought − consumed − adjusted − returned − assets = holding, reconciled in the trail.
## Delivery order (each independently usable)
A. Tree + item fields + migration review screen (derives categories, sub-categories, micros, brand and pack from existing items and purchase lines in the app; nothing is written until Joshi approves; look-alike names flagged, never merged silently).
B. Posting: purchases to sub-category ledgers with micro tags; month-end split; Manual and books map updated.
C. Item trail view and quality grade on purchase lines.
D. Usage audit: actual vs expected vs reported, tolerances, who-entered stamps, flags.
## Usage audit (part D) — builds on what already exists
Already in the app: Sales → stock (beverages), Recipe → stock (dishes sold take recipe ingredients out), hand-logged issues (consume), wastage/count adjustments (adjust), and a recipe-vs-logged-vs-wastage report. New: one audit per micro-category, brand+pack or item for any period:
Opening + purchases − physical closing count = ACTUAL usage; expected usage from sales (recipes / beverage matches); staff-reported usage (issues + wastage); variances actual vs expected and reported vs expected, each in qty and ₹ at cost, with a tolerance per sub-category (editable, my defaults e.g. staples 2%, oils 3%, fresh produce 8%) and red/amber flags beyond it.
Accountability: every issue, adjustment, count and purchase receipt records who entered it and when (`by`, `at`); the audit lists the people behind each flagged variance, repeated flags per person, and days with sales but no usage logged (or usage with no sales). Items with no recipe link are listed as "cannot be checked" so gaps are visible, never silently passed.
Counts: a variance is only trustworthy against a physical count, so the audit shows the date of the last count per item and flags items not counted in the period.
## Non-goals / constraints
No perpetual-inventory accounting. Past vouchers are re-pointed only through the review screen (old head vouchers listed, re-tagged on approval). Data lives in Firestore, so derivation runs inside the app on live data; node tests cover the pure logic.
