# Settings (Super Admin only) and division ticks on Masters & lists (approved 7 Dec 2026)
Intent: Settings opens only for the Super Admin. In Settings → Masters & lists every row has JCGG / MKJ / Family ticks; ticking moves the whole chain (category → ledgers → entries) to that division so it vanishes for logins without the right. When rights are granted the Super Admin is asked which levels to give.
- Expense and income categories: listed as rows; ticks are exclusive (a ledger has one division); the tick sets `div` on every ledger of the category, stores `meta/cats.div["e|name"|"i|name"]`, keeps the legacy `cats.personal` list in step for MKJ; new ledgers in the category inherit it (divOf wrapper); category names are hidden from `J.expCats/incCats` for logins without the division.
- Stock categories, units, menu categories and staff designations: JCGG-only (lists of restaurant records); MKJ/Family locked (call: nothing personal lives there).
- Rights: Users & roles asks MKJ / Family levels when giving access and when a role is changed; JCGG always on.
- Non-goals: ledger/voucher hiding (personal.js) unchanged.
