# Bills & taxes JCGG/Personal privacy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every Bills & taxes record carries a division (jcgg / mkj / fam); logins without that division never receive the record.

**Architecture:** New `js/billdiv.js` wraps `J.get` for the bill meta docs (filtering records a login may not see) and wraps `J.store.put`/`patch` for the same docs (merging hidden records back). Visibility reuses `J.divsSeen()` from js/personal.js. A Super Admin tab marks records in bulk.

**Tech Stack:** Vanilla JS SPA, Firestore, `node` for the pure-logic test, `tools/smoke.py`, `tools/release.py`.

**Spec:** docs/superpowers/specs/2026-12-07-bills-division-privacy-design.md

## Global Constraints
- Divisions are exactly `jcgg`, `mkj`, `fam` (`J.DIVS`); a record with no `div` is "unmarked".
- Unmarked records are hidden from every login except Super Admin / owner (`J.seePersonal()`).
- Records covered: `meta/dues` arrays `items`, `emis`, `lics`; `meta/ebill-*` docs; `meta/cc-*` docs; `meta/telecom` array `items`.
- Header words start with capital letters; compact table layout; Manual map updated in the same commit; cache tag bumped; release via `python3 tools/release.py`.

## Review Focus
- Restricted login edits Commitments and saves: hidden records must survive (Task 1 test).
- Restricted login deletes a visible item: only that item goes (Task 1 test).
- Home reminders and the bills-to-settle popup for a restricted login list no Personal item (Task 4 live check).
- Item whose linked ledger is Personal but has no `div`: pre-marked Personal, not JCGG (Task 2 test).
- Super Admin sees everything unchanged, including unmarked records (Task 1 test).

---

### Task 1: Visibility filter and save guard

**Files:**
- Create: `js/billdiv.js`, `tests/billdiv.test.js`
- Modify: `index.html` (load `billdiv.js` after `telecom.js`; bump cache tag)

**Interfaces:**
- Produces: `J.billDivOf(rec): "jcgg"|"mkj"|"fam"|""`; `J.billVisible(rec): boolean`; pure `J._bd.filterDoc(doc, seeAll, seen): doc`; `J._bd.mergeHidden(next, raw, seeAll, seen): doc`; `J._bd.isBillDoc(id): boolean` (true for `dues`, `telecom`, ids starting `ebill-` or `cc-`).

- [ ] **Step 1:** Write `tests/billdiv.test.js` (node, no framework, `assert`) loading the pure functions with a stub `window.J`: (a) `filterDoc` drops `{id:"x",div:"mkj"}` from `items` when `seen={"jcgg"}` and drops unmarked; keeps `jcgg`; (b) seeAll returns the doc unchanged incl. unmarked; (c) `mergeHidden` of a next doc missing a hidden record re-adds it, and a record deleted by the user that was visible stays deleted; (d) a card doc `cc-1234` with `div:"mkj"` filters to `null`.
- [ ] **Step 2:** Run `node tests/billdiv.test.js`; expected FAIL (module missing).
- [ ] **Step 3:** Implement the pure functions in `js/billdiv.js`, exported on `J._bd` (and `module.exports` when `window` is undefined).
- [ ] **Step 4:** Add the wiring: `J.get` wrapper for bill doc ids (uses `J.seePersonal()` and `J.divsSeen()`), `J.store.put`/`patch` wrappers calling `mergeHidden` against the raw `S.c.meta.get(id)`, and `J.allRaw("meta")` untouched. Guard with `J._bdOn` so a double load is harmless.
- [ ] **Step 5:** Run `node tests/billdiv.test.js` (PASS) and `python3 tools/smoke.py` (0 failed).
- [ ] **Step 6:** Commit.

### Task 2: Pre-mark from linked ledger and the Super Admin screen

**Files:**
- Modify: `js/billdiv.js`, `js/dues.js` (tab registration only, same polling pattern as `ccard.js:298`)
- Test: `tests/billdiv.test.js`

**Interfaces:**
- Consumes: `J.divOf(account)`, `J.allRaw("accounts")`.
- Produces: `J.billPremark(): Promise<{set:number,left:number}>` (sets `div` only on unmarked records, from the linked ledger: dues item `exp`/`ledger`, lic `exp`/`cled`, ebill `ledger`, card `ledger`, telecom `svc`); tab `["bdiv","Mark JCGG / Personal",vBdiv]` in the dues module, Super Admin only.

- [ ] **Step 1:** Add tests for a pure `premarkDoc(doc, accountsById): doc`: ledger with `div:"mkj"` gives `mkj`; Personal-flagged ledger without `div` gives `mkj` (via `divOf`); no link stays unmarked; an already marked record is untouched.
- [ ] **Step 2:** Run it; FAIL. Implement `premarkDoc` and `J.billPremark` (reads raw docs, writes through `J.store.put`).
- [ ] **Step 3:** Implement `vBdiv`: table of every record (Type, Name, Linked ledger, Division, ticked) with search, type and division filters, "Tick all shown", and one button per division like js/divisions.js; unmarked rows highlighted; a "Pre-mark from ledgers" button calling `J.billPremark`.
- [ ] **Step 4:** Run tests and smoke; commit.

### Task 3: Required "Belongs to" picker on every add/edit form

**Files:**
- Modify: `js/dues.js` (commitment, EMI, licence drawers, electricity bill setup), `js/ccard.js` (add/edit card), `js/telecom.js` (`telEdit`)

**Interfaces:**
- Consumes: `J.DIVS`.
- Produces: `J.billDivField(current): string` (select with a blank first option "Choose…") and `J.billDivCheck(fd): string|null` (error text "Mark it JCGG or Personal." when blank), both in `js/billdiv.js`.

- [ ] **Step 1:** Add tests for `billDivCheck` (blank gives the message, valid gives null).
- [ ] **Step 2:** Implement both helpers; insert the field and the check in each form's `onSubmit` and store `div` on the saved record.
- [ ] **Step 3:** Run tests and smoke; commit.

### Task 4: Manual, release and live verification

**Files:**
- Modify: `js/manual.js` (dues `tabs` text and `LINKS` dues line: marking and the new tab), `index.html` (cache tag)

- [ ] **Step 1:** Update the Manual text; run `python3 tools/check_map.py` (no "Not mapped yet").
- [ ] **Step 2:** Bump the tag, `python3 tools/release.py "Bills: JCGG/Personal marking and privacy"`, commit with trailers, `git pull --rebase`, push, wait for Pages (`gh run list -L1`).
- [ ] **Step 3:** Live in the pane (tab `seed`): as Super Admin run Pre-mark, mark leftovers; then simulate a restricted login by setting `S.me` to a non-owner with role Staff and re-rendering; expected: Home reminders, the bills-to-settle popup, Commitments, Credit cards, Mobile & internet show no Personal item; save an edit as that login and confirm the hidden records are still in `S.c.meta.get("dues")` raw.
- [ ] **Step 4:** Tell the user which items stayed unmarked.
