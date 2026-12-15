/* Payment links — one check that every sale, supplier bill and card bill is tied to the payment that settled it.
   Accounts → Weekly reconcile → Payment links. Read-only: it changes nothing; sure matches are applied by Auto-match.
   1 Supplier bills still open next to statement lines left in Suspense: one payment of the same amount, or a bill paid
     in two or three parts across bank / card / wallet (part cash is already on the ledger, so the open part is the rest).
   2 Paid twice: a payment typed with the bill (or by hand) and the same payment again from the statement.
   3 Statement payments booked straight to an expense head while the supplier's own bill is also booked (expense twice).
   4 Suppliers paid more than billed (bill missing or paid twice).
   5 Card bills: statement lines that look like a card payment but sit in Suspense.
   6 Sales: Google Pay collections not tied to any bill, set against customer dues (old dues paid later, alone or with
     the day's bill), and UPI bills with no collection. */
(() => {
  const J = window.J;
  if (!J) return;
  const { esc, inr, fmtDate, today } = J;
  const arr = (x) => (Array.isArray(x) ? x : []);
  const r2 = (x) => Math.round(x * 100) / 100;
  const acc = (a) => J.get("accounts", a);
  const kind = (a) => acc(a)?.kind;
  const biz = (a) => {
    const x = acc(a);
    try {
      return !x || !J.divOf || J.divOf(x) === "jcgg";
    } catch (e) {
      return true;
    }
  };
  const dd = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 864e5);
  const add = (d, n) => {
    const x = new Date(d + "T00:00:00");
    x.setDate(x.getDate() + n);
    return x.toISOString().slice(0, 10);
  };
  const flat = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "");
  const words = (s) =>
    String(s || "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 && !/^\d+$/.test(w));
  const STOP = new Set(
    "bank kotak mahindra hdfc icici axis state india private limited pvtltd payment paytm phonepe google amazon store stores traders trading enterprise enterprises services service company agency agencies shop mart joshi corner staff client party vendor sales foods food kitchen online dues walkin".split(
      " ",
    ),
  );
  const keys = (a) => {
    const out = new Set();
    const put = (s) => {
      for (const w of String(s || "")
        .toLowerCase()
        .split(/[^a-z0-9]+/))
        if (w.length >= 5 && !STOP.has(w) && !/^\d+$/.test(w)) out.add(w);
    };
    put(String(a.name || "").split(/ - | — /)[0]);
    arr(a.aliases).forEach(put);
    put(a.upiName);
    if (a.upi) {
      const l = String(a.upi).split("@")[0];
      if (l.length >= 6) out.add(l.toLowerCase().replace(/[^a-z0-9]/g, ""));
    }
    return [...out];
  };
  const txt = (v) => flat([v.narr, v.ref, v.bank?.narr, v.bank?.ref].join(" "));
  const CARDW = /\bcred\b|credit ?card|\bcc ?(bill|pay|payment)\b|card ?(bill|pay|payment|dues)|\bsbi ?card|\bamex\b|onecard|cardpay|ccpay|billdesk.*card|card.*billdesk/i;
  const sheet = (head, rows, more) =>
    `<div class="tbl-wrap"><table class="sheet"><thead><tr>${head.map((h) => `<th${/₹$|^Amount$|^Open bills$/.test(h) ? ' class="num"' : ""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.join("") || `<tr><td colspan="${head.length}" class="muted">None</td></tr>`}</tbody></table></div>${more ? `<p class="hint pb" style="margin:0">${more}</p>` : ""}`;
  const cut = (L, n) => ({ rows: L.slice(0, n), more: L.length > n ? `+ ${L.length - n} more not shown` : "" });
  const amt = (x) => inr.format(x);
  const vlink = (v) => (v ? `<button type="button" class="linkbtn" data-a="editv" data-x="${esc(v.id)}">${esc(v.no || "—")}</button>` : "");

  let memo = null;
  function scan() {
    const sig = J.all("vouchers").length + "|" + J.all("accounts").length + "|" + (J.D.post?.size || 0) + "|" + J.all("meta").length;
    if (memo && memo.sig === sig) return memo;
    const shape = J.bankShape;
    const V = J.all("vouchers");
    const accs = J.all("accounts");
    const vendors = accs.filter((a) => a.kind === "vendor" && biz(a.id));
    const vKeys = vendors.map((a) => ({ a, k: keys(a) })).filter((x) => x.k.length);
    const named = (v) => vKeys.filter((x) => x.k.some((w) => txt(v).includes(w))).map((x) => x.a);
    /* money lines */
    const M = [];
    for (const v of V) {
      const s = shape?.(v.lines);
      if (!s || !biz(s.acc)) continue;
      M.push({ v, s, mk: kind(s.acc) });
    }
    const U = M.filter((x) => x.v.imp && x.s.others.length === 1 && kind(x.s.others[0]) === "suspense" && ["bank", "card", "wallet"].includes(x.mk));
    const Uout = U.filter((x) => x.s.side === "out");
    /* supplier ledgers, oldest bill cleared first */
    const VB = [];
    for (const a of vendors) {
      const P = (J.D.post?.get(a.id) || []).slice().sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
      const bills = [];
      const op = +(a.opening || 0);
      if (op < -0.5) bills.push({ date: "", amt: -op, left: -op, v: null });
      let paid = op > 0.5 ? op : 0,
        billed = 0,
        lastPay = "",
        lastBill = "";
      for (const p of P) {
        if (p.cr > 0) {
          bills.push({ date: p.date, amt: r2(p.cr), left: r2(p.cr), v: p.v });
          billed += p.cr;
          lastBill = p.date;
        }
        if (p.dr > 0) {
          paid += p.dr;
          lastPay = p.date;
        }
      }
      let pool = r2(paid);
      for (const b of bills) {
        const t = Math.min(pool, b.left);
        b.left = r2(b.left - t);
        pool = r2(pool - t);
      }
      VB.push({ a, open: bills.filter((b) => b.left > 0.5), over: pool > 1 ? pool : 0, lastPay, lastBill, billed: r2(billed), nb: bills.length });
    }
    /* 1 open supplier bills vs Suspense payments */
    const openAll = VB.flatMap((x) => x.open.filter((b) => b.date).map((b) => ({ ...b, a: x.a })));
    const C = [];
    for (const b of openAll) {
      const W = Uout.filter((u) => u.v.date >= add(b.date, -2) && u.v.date <= add(b.date, 60));
      const one = W.filter((u) => Math.abs(u.s.amt - b.left) <= 1);
      for (const u of one) C.push({ b, L: [u], how: "same amount" });
      if (!one.length) {
        const P2 = W.filter((u) => u.s.amt < b.left - 0.5)
          .sort((x, y) => (x.v.date < y.v.date ? -1 : 1))
          .slice(0, 30);
        let n = 0;
        for (let i = 0; i < P2.length && n < 4; i++)
          for (let j = i + 1; j < P2.length && n < 4; j++) {
            if (Math.abs(dd(P2[i].v.date, P2[j].v.date)) > 15) continue;
            const s2 = r2(P2[i].s.amt + P2[j].s.amt);
            if (Math.abs(s2 - b.left) <= 1) {
              C.push({ b, L: [P2[i], P2[j]], how: "two parts" });
              n++;
              continue;
            }
            for (let k = j + 1; k < P2.length && n < 4; k++) {
              if (Math.abs(dd(P2[i].v.date, P2[k].v.date)) > 15) continue;
              if (Math.abs(r2(s2 + P2[k].s.amt) - b.left) <= 1) {
                C.push({ b, L: [P2[i], P2[j], P2[k]], how: "three parts" });
                n++;
              }
            }
          }
      }
    }
    const perBill = new Map(),
      perLine = new Map();
    for (const c of C) {
      const kb = (c.b.v?.id || "op") + "|" + c.b.a.id + "|" + c.b.date + "|" + c.b.amt;
      c.kb = kb;
      perBill.set(kb, (perBill.get(kb) || 0) + 1);
      for (const u of c.L) perLine.set(u.v.id, (perLine.get(u.v.id) || 0) + 1);
    }
    for (const c of C) {
      const nm = c.L.map((u) => named(u.v));
      c.named = nm.every((x) => x.length === 1 && x[0].id === c.b.a.id);
      c.other = nm.some((x) => x.length && !x.some((a) => a.id === c.b.a.id));
      c.unique = perBill.get(c.kb) === 1 && c.L.every((u) => perLine.get(u.v.id) === 1);
      c.sure = !c.other && c.unique && (c.named || (c.L.length === 1 && Math.abs(c.L[0].s.amt - c.b.left) <= 0.5));
      c.why = c.other
        ? "narration names another party"
        : !c.unique
          ? "more than one bill or payment fits"
          : c.L.length > 1 && !c.named
            ? "parts do not name the supplier"
            : !c.named && Math.abs(c.L[0].s.amt - c.b.left) > 0.5
              ? "amount differs by a rupee"
              : "";
    }
    /* 2 paid twice: payment entered with the bill or by hand, and the same payment again from the statement */
    const hand = M.filter((x) => !x.v.imp && x.s.side === "out" && x.v.type !== "contra");
    const T2 = [];
    const seen2 = new Set();
    for (const h of hand) {
      const hv = h.v;
      const vend = arr(hv.lines).find((l) => kind(l.a) === "vendor" && +l.dr > 0);
      if (!vend) continue;
      const tw = M.filter(
        (x) =>
          x.v.imp &&
          x.s.side === "out" &&
          x.s.acc === h.s.acc &&
          Math.abs(x.s.amt - h.s.amt) <= 0.5 &&
          Math.abs(dd(hv.date, x.v.date)) <= 5 &&
          (x.s.others.includes(vend.a) || (x.s.others.length === 1 && kind(x.s.others[0]) === "suspense")),
      );
      for (const x of tw) {
        const k = hv.id + "|" + x.v.id;
        if (seen2.has(k)) continue;
        seen2.add(k);
        T2.push({ h, x, vend: vend.a, inBill: arr(hv.lines).some((l) => kind(l.a) === "vendor" && +l.cr > 0) });
      }
    }
    /* 3 statement payment booked to an expense head while the supplier's bill is booked too */
    const T3 = [];
    for (const x of M) {
      if (!x.v.imp || x.s.side !== "out" || x.s.others.length !== 1) continue;
      const k = kind(x.s.others[0]);
      if (k !== "expense" && k !== "purchase") continue;
      const nm = named(x.v);
      const pv = x.v.party && kind(x.v.party) === "vendor" ? [acc(x.v.party)] : [];
      const cand = [...new Map([...pv, ...nm].map((a) => [a.id, a])).values()];
      if (cand.length !== 1) continue;
      const vb = VB.find((y) => y.a.id === cand[0].id);
      if (!vb || !vb.nb) continue;
      const hit = vb.open.find((b) => b.date && Math.abs(b.left - x.s.amt) <= 1 && dd(b.date, x.v.date) >= -2 && dd(b.date, x.v.date) <= 60);
      T3.push({ x, a: cand[0], hit, vb });
    }
    /* 4 paid more than billed */
    const T4 = VB.filter((x) => x.over > 1).sort((a, b) => b.over - a.over);
    /* 5 card payments in Suspense */
    const cards = accs.filter((a) => a.kind === "card" && a.active !== false && biz(a.id));
    const T5 = U.filter((u) => CARDW.test([u.v.narr, u.v.bank?.narr].join(" ")) || (u.mk === "card" && u.s.side === "in")).map((u) => {
      const t = txt(u.v);
      const hit = cards.filter((c) => c.id !== u.s.acc && keys(c).some((w) => t.includes(w)));
      return { u, hit };
    });
    /* 6 sales: Google Pay collections and customer dues */
    let G = null;
    try {
      G = J.gpay?.run();
    } catch (e) {}
    const dues = (J.dueList?.() || []).map((c) => ({ ...c, bills: c.bills.slice().sort((a, b) => (a.date < b.date ? -1 : 1)) }));
    const free = G ? G.colls.filter((c) => !c.used) : [];
    const pend = G ? G.O.filter((o) => !o.used) : [];
    const sim = (a, b) => {
      const A = words(a),
        B = words(b);
      return A.some((w) => B.some((x) => x === w || (w.length > 3 && x.length > 3 && (x.startsWith(w) || w.startsWith(x)))));
    };
    const T6 = [];
    for (const c of free) {
      const who = dues.filter((d) => d.bills.some((b) => b.date <= c.d) && sim(d.name, c.n));
      const fits = [];
      for (const d of who) {
        const od = d.bills.filter((b) => b.date <= c.d);
        const today_ = pend.filter((o) => o.date === c.d && (sim(o.n, d.name) || (d.phone && o.ph === d.phone)));
        let s = 0;
        for (let i = 0; i < od.length; i++) {
          s = r2(s + od[i].amt);
          if (Math.abs(s - c.a) <= 1) fits.push({ d, n: i + 1, with: [] });
          const t = r2(s + today_.reduce((q, o) => q + o.a, 0));
          if (today_.length && Math.abs(t - c.a) <= 1) fits.push({ d, n: i + 1, with: today_ });
        }
      }
      T6.push({ c, fits, who });
    }
    const suspIn = U.filter((u) => u.s.side === "in" && u.mk === "bank");
    const plan = [];
    memo = { sig, U, Uout, VB, C, T2, T3, T4, T5, T6, G, free, pend, dues, suspIn, plan, cards };
    return memo;
  }
  J.payLinks = scan;

  function view() {
    try {
      return view0();
    } catch (e) {
      console.warn("paylinks view", e);
      return `<section class="panel"><div class="pb">Could not show the check: ${esc(e.message || e)}</div></section>`;
    }
  }
  function view0() {
    let R;
    try {
      R = scan();
      R.plan = J.matchAllPlan?.() || [];
    } catch (e) {
      console.warn("paylinks", e);
      return `<section class="panel"><div class="pb">Could not run the check: ${esc(e.message || e)}</div></section>`;
    }
    const sure = R.C.filter((c) => c.sure),
      doubt = R.C.filter((c) => !c.sure);
    const openN = R.VB.reduce((s, x) => s + x.open.length, 0),
      openAmt = r2(R.VB.reduce((s, x) => s + x.open.reduce((q, b) => q + b.left, 0), 0));
    const t2 = R.T2;
    const t3hit = R.T3.filter((x) => x.hit);
    const dueAmt = r2(R.dues.reduce((s, c) => s + c.total, 0));
    const fit6 = R.T6.filter((x) => x.fits.length);
    const kpi = (l, v, n) => (J.kpi ? J.kpi(l, v, n) : `<div class="kpi"><small>${esc(l)}</small><strong>${v}</strong><em>${esc(n || "")}</em></div>`);
    const billRow = (c) =>
      `<tr><td>${c.b.date ? fmtDate(c.b.date) : "Opening"}</td><td>${esc(c.b.a.name)}</td><td>${vlink(c.b.v)}</td><td class="num">${amt(c.b.left)}</td><td>${c.L.map((u) => `${fmtDate(u.v.date)} ${vlink(u.v)} ${esc(J.accName(u.s.acc))} ${amt(u.s.amt)}`).join("<br>")}</td><td>${esc(c.how)}</td><td>${c.sure ? '<span class="chip ok">Sure</span>' : `<span class="chip warn">${esc(c.why || "check")}</span>`}</td></tr>`;
    const c1 = cut(sure.concat(doubt), 80);
    const c2 = cut(t2, 60);
    const c3 = cut(R.T3, 60);
    const c4 = cut(R.T4, 40);
    const c5 = cut(R.T5, 60);
    const c6 = cut(
      R.T6.slice().sort((a, b) => b.fits.length - a.fits.length || (a.c.d < b.c.d ? 1 : -1)),
      60,
    );
    const nb = R.VB.filter((x) => x.open.length).sort((a, b) => b.open.reduce((s, q) => s + q.left, 0) - a.open.reduce((s, q) => s + q.left, 0));
    const c7 = cut(nb, 40);
    return `<div class="kpis">${kpi("Statement lines in Suspense", String(R.U.length), R.Uout.length + " payments out")}${kpi("Supplier bills open", inr.format(openAmt), openN + " bills")}${kpi("Bill ↔ payment found", String(R.C.length), sure.length + " sure · " + doubt.length + " to check")}${kpi("Paid twice?", String(t2.length), "hand + statement")}${kpi("Expense booked twice?", String(t3hit.length), R.T3.length + " named payments")}${kpi("Customer dues", inr.format(dueAmt), R.dues.length + " clients")}${kpi("Google Pay not tied", String(R.free.length), fit6.length + " fit customer dues")}${kpi("UPI bills with no collection", String(R.pend.length), "")}${kpi("Auto-match waiting", String(R.plan.length), "sure, not yet applied")}</div>
  <p class="hint">Read-only check of every entry. Nothing here changes the books. “Sure” rows are settled by Auto-match; the rest wait for you.</p>
  <section class="panel"><h2>1 · Supplier bills and the payments that fit them (${R.C.length})</h2>${sheet(["Bill date", "Supplier", "Bill", "Open ₹", "Payment line(s) in Suspense", "How", "Status"], c1.rows.map(billRow), c1.more)}</section>
  <section class="panel"><h2>2 · Paid twice? Payment with the bill or by hand, and again from the statement (${t2.length})</h2>${sheet(
    ["Date", "Supplier", "Hand entry", "Statement line", "Account", "Amount", "Statement line now in"],
    c2.rows.map((x) => `<tr><td>${fmtDate(x.h.v.date)}</td><td>${esc(J.accName(x.vend))}</td><td>${vlink(x.h.v)}${x.inBill ? ' <span class="chip">inside the bill</span>' : ""}</td><td>${fmtDate(x.x.v.date)} ${vlink(x.x.v)}</td><td>${esc(J.accName(x.h.s.acc))}</td><td class="num">${amt(x.h.s.amt)}</td><td>${esc(x.x.s.others.map((a) => J.accName(a)).join(", "))}</td></tr>`),
    c2.more,
  )}</section>
  <section class="panel"><h2>3 · Statement payments booked to an expense head for a supplier who also has bills (${R.T3.length})</h2>${sheet(
    ["Date", "Supplier", "Statement line", "Booked to", "Amount", "Open bill of the same amount"],
    c3.rows.map((x) => `<tr><td>${fmtDate(x.x.v.date)}</td><td>${esc(x.a.name)}</td><td>${vlink(x.x.v)}</td><td>${esc(J.accName(x.x.s.others[0]))}</td><td class="num">${amt(x.x.s.amt)}</td><td>${x.hit ? `${fmtDate(x.hit.date)} ${vlink(x.hit.v)} ${amt(x.hit.left)}` : '<span class="muted">none</span>'}</td></tr>`),
    c3.more,
  )}</section>
  <section class="panel"><h2>4 · Suppliers paid more than billed (${R.T4.length})</h2>${sheet(
    ["Supplier", "Paid over ₹", "Billed ₹", "Last bill", "Last payment"],
    c4.rows.map((x) => `<tr><td>${J.ledLink ? J.ledLink(x.a.id, x.a.name, "2026-04-01", today()) : esc(x.a.name)}</td><td class="num">${amt(x.over)}</td><td class="num">${amt(x.billed)}</td><td>${x.lastBill ? fmtDate(x.lastBill) : "—"}</td><td>${x.lastPay ? fmtDate(x.lastPay) : "—"}</td></tr>`),
    c4.more,
  )}</section>
  <section class="panel"><h2>5 · Card payments still in Suspense (${R.T5.length})</h2>${sheet(
    ["Date", "Line", "From", "In / out", "Amount", "Card named"],
    c5.rows.map((x) => `<tr><td>${fmtDate(x.u.v.date)}</td><td>${vlink(x.u.v)}<div class="hint">${esc((x.u.v.narr || x.u.v.bank?.narr || "").slice(0, 60))}</div></td><td>${esc(J.accName(x.u.s.acc))}</td><td>${x.u.s.side}</td><td class="num">${amt(x.u.s.amt)}</td><td>${x.hit.length === 1 ? esc(x.hit[0].name) : x.hit.length ? x.hit.length + " cards" : '<span class="muted">none</span>'}</td></tr>`),
    c5.more,
  )}</section>
  <section class="panel"><h2>6 · Google Pay collections not tied to a bill (${R.free.length})</h2>${sheet(
    ["Date", "Payer", "Amount", "Customer with dues", "Fits"],
    c6.rows.map((x) => `<tr><td>${fmtDate(x.c.d)} ${esc(x.c.t || "")}</td><td>${esc(x.c.n || "")}</td><td class="num">${amt(x.c.a)}</td><td>${esc(x.who.map((d) => d.name).join(", ")) || '<span class="muted">—</span>'}</td><td>${x.fits.map((f) => `${f.n} oldest due bill${f.n > 1 ? "s" : ""}${f.with.length ? " + that day's UPI bill" + (f.with.length > 1 ? "s" : "") : ""}`).join("; ") || '<span class="muted">no fit</span>'}</td></tr>`),
    c6.more,
  )}</section>
  <section class="panel"><h2>7 · Suppliers with open bills (${nb.length})</h2>${sheet(
    ["Supplier", "Open bills", "Open ₹", "Oldest open bill", "Last payment"],
    c7.rows.map((x) => `<tr><td>${J.ledLink ? J.ledLink(x.a.id, x.a.name, "2026-04-01", today()) : esc(x.a.name)}</td><td class="num">${x.open.length}</td><td class="num">${amt(r2(x.open.reduce((s, b) => s + b.left, 0)))}</td><td>${x.open[0].date ? fmtDate(x.open[0].date) : "Opening"}</td><td>${x.lastPay ? fmtDate(x.lastPay) : "—"}</td></tr>`),
    c7.more,
  )}</section>
  <section class="panel"><h2>Receipts into the bank still in Suspense (${R.suspIn.length})</h2>${sheet(
    ["Date", "Line", "Bank", "Amount", "Narration"],
    cut(R.suspIn, 40).rows.map((u) => `<tr><td>${fmtDate(u.v.date)}</td><td>${vlink(u.v)}</td><td>${esc(J.accName(u.s.acc))}</td><td class="num">${amt(u.s.amt)}</td><td class="hint">${esc((u.v.narr || u.v.bank?.narr || "").slice(0, 70))}</td></tr>`),
    cut(R.suspIn, 40).more,
  )}</section>${view2()}`;
  }

  /* ---- deep look: every Suspense entry, its counterpart, card credits, bank lines twice, expense vs supplier ledger ---- */
  let memo2 = null;
  const MK = ["bank", "card", "wallet", "cash", "aggregator"];
  function scan2() {
    const sig = J.all("vouchers").length + "|" + (J.D.post?.size || 0) + "|" + J.all("meta").length;
    if (memo2 && memo2.sig === sig) return memo2;
    const V = J.all("vouchers");
    const vendors = J.all("accounts").filter((a) => (a.kind === "vendor" || a.kind === "customer") && a.active !== false);
    const vk = vendors.map((a) => ({ a, k: keys(a) })).filter((x) => x.k.length);
    const nameOf = (v) => {
      const t = txt(v);
      const out = vk.filter((x) => x.k.some((w) => t.includes(w))).map((x) => x.a);
      if (v.party && acc(v.party) && ["vendor", "customer"].includes(kind(v.party)) && !out.some((a) => a.id === v.party)) out.unshift(acc(v.party));
      return out;
    };
    /* every Suspense entry, signed + = Dr */
    const S = [];
    for (const v of V)
      for (const l of arr(v.lines))
        if (kind(l.a) === "suspense") {
          const n = r2((+l.dr || 0) - (+l.cr || 0));
          if (Math.abs(n) < 0.005) continue;
          const mo = arr(v.lines).find((x) => MK.includes(kind(x.a)));
          S.push({ v, l, n, mo: mo ? mo.a : "", nm: nameOf(v) });
        }
    S.sort((a, b) => (a.v.date < b.v.date ? -1 : a.v.date > b.v.date ? 1 : 0));
    for (const e of S) {
      e.pair = S.filter((o) => o !== e && o.v.id !== e.v.id && Math.abs(o.n + e.n) <= 0.5 && Math.abs(dd(e.v.date, o.v.date)) <= 10);
      e.sum = [];
      if (!e.pair.length) {
        const W = S.filter((o) => o.v.id !== e.v.id && Math.sign(o.n) === -Math.sign(e.n) && Math.abs(o.n) < Math.abs(e.n) && Math.abs(dd(e.v.date, o.v.date)) <= 3);
        for (let i = 0; i < W.length && !e.sum.length; i++)
          for (let j = i + 1; j < W.length && !e.sum.length; j++) {
            const s2 = r2(Math.abs(W[i].n) + Math.abs(W[j].n));
            if (Math.abs(s2 - Math.abs(e.n)) <= 0.5) e.sum = [W[i], W[j]];
            for (let k = j + 1; k < W.length && !e.sum.length; k++) if (Math.abs(r2(s2 + Math.abs(W[k].n)) - Math.abs(e.n)) <= 0.5) e.sum = [W[i], W[j], W[k]];
          }
      }
      /* card credited (payment received on the card) → the bank lines that could have paid it */
      e.bank = [];
      if (e.mo && kind(e.mo) === "card" && e.n < 0)
        for (const v of V) {
          if (v.id === e.v.id || dd(v.date, e.v.date) < -2 || dd(v.date, e.v.date) > 5) continue;
          const b = arr(v.lines).find((x) => ["bank", "wallet"].includes(kind(x.a)) && Math.abs((+x.cr || 0) - Math.abs(e.n)) <= 0.5);
          if (b) e.bank.push({ v, b, to: arr(v.lines).filter((x) => x !== b).map((x) => x.a) });
        }
    }
    /* the same bank / card line twice */
    const G2 = new Map();
    for (const v of V) {
      if (!v.imp) continue;
      const s = J.bankShape?.(v.lines);
      if (!s) continue;
      const k = s.acc + "|" + v.date + "|" + s.side + "|" + s.amt + "|" + flat(v.bank?.ref || "");
      (G2.get(k) || G2.set(k, []).get(k)).push(v);
    }
    const twice = [...G2.values()].filter((x) => x.length > 1);
    /* statement payment booked to an expense, and the supplier's own ledger around that day */
    const R = scan();
    const T3x = R.T3.map((x) => {
      const P = (J.D.post?.get(x.a.id) || []).filter((p) => Math.abs(dd(p.date, x.x.v.date)) <= 12);
      return { ...x, near: P.map((p) => ({ p, other: arr(p.v.lines).filter((l) => l.a !== x.a.id).map((l) => l.a), same: Math.abs((p.cr || p.dr) - x.x.s.amt) <= 1 })) };
    });
    memo2 = { sig, S, twice, T3x };
    return memo2;
  }
  J.payLinks2 = scan2;
  function view2() {
    let R;
    try {
      R = scan2();
    } catch (e) {
      return `<section class="panel"><div class="pb">Could not run the deep look: ${esc(e.message || e)}</div></section>`;
    }
    const an = (a) => esc(J.accName(a) || "—");
    const side = (n) => (n > 0 ? `<span style="color:#1f5fbf">${amt(n)} Dr</span>` : `<span style="color:#c0392b">${amt(-n)} Cr</span>`);
    const sx = (e) => `${fmtDate(e.v.date)} ${vlink(e.v)} ${side(e.n)}`;
    const rows8 = R.S.map(
      (e) =>
        `<tr><td>${fmtDate(e.v.date)}</td><td>${vlink(e.v)}${e.v.imp ? ' <span class="chip">statement</span>' : ""}</td><td>${an(e.l.a)}</td><td class="num">${side(e.n)}</td><td>${e.mo ? an(e.mo) : '<span class="muted">—</span>'}</td><td class="hint">${esc((e.v.narr || e.v.bank?.narr || "").slice(0, 70))}${e.v.party ? " · party " + an(e.v.party) : ""}</td><td>${esc(e.nm.map((a) => a.name).join(", "))}</td><td>${e.pair.map(sx).join("<br>")}${e.sum.length ? "sum of " + e.sum.map(sx).join(" + ") : ""}${e.bank.map((b) => `${fmtDate(b.v.date)} ${vlink(b.v)} ${an(b.b.a)} → ${b.to.map(an).join(", ")}`).join("<br>")}</td></tr>`,
    );
    const rows9 = R.T3x.flatMap((x) => [
      `<tr><td><b>${fmtDate(x.x.v.date)}</b></td><td><b>${vlink(x.x.v)}</b></td><td><b>${esc(x.a.name)}</b></td><td class="num"><b>${amt(x.x.s.amt)}</b></td><td>${an(x.x.s.acc)} → ${an(x.x.s.others[0])}</td></tr>`,
      ...x.near.map(
        (n) => `<tr${n.same ? ' style="background:#fff6d6"' : ""}><td>${fmtDate(n.p.date)}</td><td>${vlink(n.p.v)}${n.p.v.imp ? ' <span class="chip">statement</span>' : ""}</td><td class="hint">${esc((n.p.v.narr || "").slice(0, 60))}</td><td class="num">${n.p.dr ? side(n.p.dr) : side(-n.p.cr)}</td><td>${n.other.map(an).join(", ")}</td></tr>`,
      ),
    ]);
    const rows10 = R.twice.flatMap((g) => {
      const s = J.bankShape(g[0].lines),
        d = dupVerdict(g);
      return g.map(
        (v, i) =>
          `<tr${i ? "" : ' style="border-top:2px solid #ccc"'}><td>${i ? "" : fmtDate(v.date)}</td><td>${vlink(v)}</td><td>${i ? "" : an(s.acc)}</td><td class="num">${i ? "" : (s.side === "out" ? side(-s.amt) : side(s.amt))}</td><td class="hint">${esc(String(v.bank?.narr || v.narr || "").slice(0, 120))}</td><td>${esc(others(v, s).split(",").filter(Boolean).map((a) => J.accName(a)).join(", "))}</td><td>${d.sure ? (d.keep.id === v.id ? '<span class="chip ok">keep</span>' : '<span class="chip warn">copy, removed by Auto-match</span>') : i ? "" : `<span class="chip">${esc(d.why)}</span>`}</td></tr>`,
      );
    });
    return `<section class="panel"><h2>8 · Every Suspense entry and what it may belong to (${R.S.length})</h2>${sheet(["Date", "Entry", "Suspense ledger", "Amount", "Money account", "Narration", "Names", "Counterpart"], rows8, "")}</section>
  <section class="panel"><h2>9 · Expense-booked supplier payments and the supplier's ledger 12 days around (${R.T3x.length})</h2>${sheet(["Date", "Entry", "Narration / supplier", "Amount", "Other side"], rows9, "")}</section>
  <section class="panel"><h2>10 · The same statement line twice (${R.twice.length})</h2>${sheet(["Date", "Entry", "Account", "Amount", "Narration", "Booked to", "Verdict"], rows10, "")}</section>`;
  }

  /* ---- sure fixes, applied by Auto-match: each is logged with a copy of every entry it touches, Undo puts it back ---- */
  const NOTDUP = /gst|tax|chrg|charge|fee|cess|insuf|salary|payroll|wages/i;
  const links = (v) => Object.keys(v.rec || {}).length + Object.keys(v.f || {}).length + (v.party ? 1 : 0);
  const others = (v, s) =>
    arr(v.lines)
      .filter((l) => l.a !== s.acc)
      .map((l) => l.a)
      .sort()
      .join(",");
  const isSusp = (v) => arr(v.lines).some((l) => kind(l.a) === "suspense");
  /* a statement line read twice from the same file: same account, day, side, amount, reference and full narration,
     and the narration carries a reference no second payment can share (UPI / IMPS / NEFT number, or a cash
     withdrawal stamped to the minute). Tax, charge and salary lines are never removed here. */
  function dupVerdict(g) {
    const N = g.map((v) => String(v.bank?.narr || v.narr || ""));
    const s0 = J.bankShape(g[0].lines);
    if (!g.every((v, i) => flat(N[i]) === flat(N[0]) && flat(v.bank?.ref || "") === flat(g[0].bank?.ref || "") && v.imp === g[0].imp)) return { sure: false, why: "different lines" };
    if (!/\d{12,}/.test(N[0]) && !(/cwdr|atw|nwd/i.test(N[0]) && /\d{1,2}:\d{2}/.test(N[0]))) return { sure: false, why: "no unique reference" };
    if (NOTDUP.test(N[0]) || g.some((v) => arr(v.lines).some((l) => ["staff", "employee", "payroll"].includes(kind(l.a))))) return { sure: false, why: "tax, charge or salary line: check" };
    const bal = g.map((v) => v.bank?.balance).filter((b) => b != null && b !== "");
    if (bal.length === g.length && new Set(bal.map(Number)).size > 1) return { sure: false, why: "balance moved each time: real repeats" };
    const cls = g.filter((v) => !isSusp(v));
    if (new Set(cls.map((v) => others(v, s0))).size > 1) return { sure: false, why: "booked to different ledgers: check" };
    const ord = [...g].sort((a, b) => isSusp(a) - isSusp(b) || links(b) - links(a) || (a.createdAt || 0) - (b.createdAt || 0));
    return { sure: true, keep: ord[0], drop: ord.slice(1), s: s0, why: "same line twice" };
  }
  const vend = (v) => (v.party && kind(v.party) === "vendor" && biz(v.party) ? v.party : "");
  const OD = (v) => (txt(v).match(/od\d{12,}/) || [""])[0];
  const names = (v, a) => vend(v) === a || keys(acc(a) || {}).some((w) => txt(v).includes(w));
  function repoint(list, to) {
    return async () => {
      for (const [id, a, n] of list) {
        const v = J.get("vouchers", id);
        if (!v) continue;
        let hit = false;
        const lines = arr(v.lines).map((l) => {
          if (!hit && l.a === a && Math.abs(r2((+l.dr || 0) - (+l.cr || 0)) - n) <= 0.005) {
            hit = true;
            return { ...l, a: to };
          }
          return l;
        });
        if (hit) await J.postVoucher({ ...v, id: v.id, lines, party: v.party || to });
      }
    };
  }
  function plan2() {
    const R = scan2(),
      P = [],
      used = new Set();
    for (const g of R.twice) {
      const d = dupVerdict(g);
      if (!d.sure) continue;
      const k = d.keep,
        dr = d.drop.map((v) => v.id);
      P.push({
        ids: [k.id, ...dr],
        tag: "Statement line twice",
        title: `${k.no} · ${fmtDate(k.date)} · ${inr.format(d.s.amt)} ${J.accName(d.s.acc)}`,
        what: `The same ${d.s.side === "out" ? "payment" : "receipt"} was read ${g.length} times from one statement (same reference). ${d.drop.map((v) => v.no).join(", ")} removed; ${k.no} kept.`,
        run: async () => {
          const kv = J.get("vouchers", k.id);
          if (!kv) return;
          let rec = { ...(kv.rec || {}) };
          for (const id of dr) {
            const e = J.get("vouchers", id);
            if (e) rec = { ...(e.rec || {}), ...rec };
          }
          await J.store.patch("vouchers", kv.id, { rec });
          for (const id of dr) if (J.get("vouchers", id)) await J.store.del("vouchers", id);
        },
      });
    }
    /* two (or a few) Suspense lines that cancel each other and belong to one supplier: a bill booked against
       "to classify" and the card / bank charge that paid it, or an order paid and refunded. Both move to the
       supplier together, so the supplier nets to the same figure and nothing else changes. */
    for (const e of R.S) {
      if (used.has(e.v.id)) continue;
      let grp = null;
      if (e.pair.length === 1 && e.pair[0].pair.length === 1 && e.pair[0].pair[0] === e && Math.abs(dd(e.v.date, e.pair[0].v.date)) <= 3 && Math.abs(r2(e.n + e.pair[0].n)) <= 0.01) grp = [e, e.pair[0]];
      else if (!e.pair.length && e.sum.length && e.sum.every((o) => !o.pair.length) && Math.abs(r2(e.n + e.sum.reduce((q, o) => q + o.n, 0))) <= 0.01) grp = [e, ...e.sum];
      if (!grp || grp.some((x) => used.has(x.v.id)) || new Set(grp.map((x) => x.v.id)).size !== grp.length) continue;
      const P0 = [...new Set(grp.map((x) => vend(x.v)).filter(Boolean))];
      if (P0.length !== 1) continue;
      const to = P0[0];
      const od = OD(grp[0].v);
      if (!grp.every((x) => names(x.v, to) || (od && OD(x.v) === od))) continue;
      grp.forEach((x) => used.add(x.v.id));
      P.push({
        ids: grp.map((x) => x.v.id),
        tag: "Suspense pair to supplier",
        title: `${grp.map((x) => x.v.no).join(" + ")} · ${inr.format(Math.abs(e.n))} → ${J.accName(to)}`,
        what: `${grp.map((x) => x.v.no).join(" and ")} cancel each other in ${J.accName(e.l.a)} and both name ${J.accName(to)}: both move to ${J.accName(to)}, so the bill and its payment sit together.`,
        run: repoint(
          grp.map((x) => [x.v.id, x.l.a, x.n]),
          to,
        ),
      });
    }
    return P;
  }
  J.payLinkFixes = plan2;
  {
    const base = J.matchAllPlan;
    let busy = false;
    if (base && !base._pl) {
      const w = () => {
        const P = base();
        if (busy) return P;
        busy = true;
        try {
          const ids = new Set(P.flatMap((x) => x.ids));
          for (const x of plan2()) if (!x.ids.some((id) => ids.has(id))) P.push(x);
        } catch (e) {
          console.warn("paylinks plan", e);
        } finally {
          busy = false;
        }
        return P;
      };
      w._pl = 1;
      J.matchAllPlan = w;
    }
  }

  const m = J.MODS?.find((x) => x.id === "accounts");
  if (m && !m.tabs.some((t) => t[0] === "paylinks")) m.tabs.push(["paylinks", "Payment links", view]);
})();
