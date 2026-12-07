# Bills & taxes: JCGG / Personal marking and privacy (approved by Joshi, 7 Dec 2026)

## Intent
Every Bills & taxes item (commitments incl. subscriptions, EMIs, licences/taxes, electricity bills, credit cards, mobile/internet connections) is marked JCGG or Personal up front. Personal items are visible only to the Super Admin or logins granted that division in Settings → Users & roles. Nobody else sees the item, its reminders, popup rows, counts or MIS lines.

## Goals / non-goals
- Reuse the existing divisions (jcgg, mkj, fam) and rights (`J.divsSeen`, `meta/roles.divs`). No new rights model.
- Non-goal: changing ledger or voucher hiding (js/personal.js already does it).
- Anti-goal: a restricted login saving a list and erasing hidden records.

## Approach (chosen: B)
Filter once at the read layer, like `J.all` in personal.js, not per screen. Rejected: per-screen filters (a missed screen leaks).

## Design
- Field `div` on each record. Add forms get a required "Belongs to" picker, no default.
- Read filter: for logins that cannot see a record's division, the records are removed from the meta docs (`dues` items/emis/lics, `ebill-*`, `cc-*`, `telecom` items) as returned by `J.get`/`J.all`. Unmarked records (no `div`) count as hidden from restricted logins.
- Save guard: when a restricted login saves one of these docs, hidden records are merged back unchanged.
- One-time pre-mark: `div` = division of the linked ledger (`ledger`/`exp`/`svc`/`cled`); no link → left unmarked.
- Super Admin screen in Bills, taxes & dues: lists unmarked and all items, tick and set division (like Accounts → Divisions).
- Update Manual map (`LINKS`/`tabs` text in js/manual.js), bump cache tag, release, verify live including a restricted-login save test.
