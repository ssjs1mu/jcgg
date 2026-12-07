# JCGG expense tree and item trail (approved approach: expense at purchase) — 7 Dec 2026
## Intent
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
## Non-goals / constraints
No perpetual-inventory accounting. Past vouchers are re-pointed only through the review screen (old head vouchers listed, re-tagged on approval). Data lives in Firestore, so derivation runs inside the app on live data; node tests cover the pure logic.
