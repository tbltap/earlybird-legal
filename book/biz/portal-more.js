import i18n from "../language.js?v=global04";
// errfirst-web-01: errors that need another step first say which, with a button to it (biz.js errNote)
// Early Bird for restaurants: the newer owner portal screens (W7, 29 Nov 2026), drawn in the shared portal frame from portal.js.
// Results (api.venue_results), What guests like (api.guest_likes + api.guest_insights), one guest (api.guest_profile,
// api.add_guest_note, api.delete_guest_note, with the row from api.customers), Reviews (api.venue_reviews, api.reply_review),
// QR codes and pucks (api.venue_codes, make_sticker_code, rename_code, remove_sticker_code, venue_supply_orders, order_supplies)
// and the monthly statement (api.statement). Every number comes from the server; nothing is sample data.
// Mock-ups: portal-results(-empty), portal-guest-likes, portal-guest, portal-reviews, portal-qr, portal-statement.
import { errText, note, confirmInline, billingCall, busyForm, errNote } from "./biz.js?v=global04";
import { rate10 } from "../core.js?v=global04";
import { showPortal, venueInfo, loadingFrame, failFrame, tiles, lineChart, darkCard, pic, num, cnt } from "./portal.js?v=global04";
const EB = window.EB;
const { rpc, esc, toast, go, setTitle } = EB;

const money = (c) => new Intl.NumberFormat(i18n.locale, { style: "currency", currency: "USD", maximumFractionDigits: c % 100 ? 2 : 0 }).format((c || 0) / 100);
const dollars = n => i18n.money(Math.round(n || 0) * 100, "USD", true);
const short = (iso) => (iso ? new Date(String(iso).length === 10 ? iso + "T12:00:00Z" : iso).toLocaleDateString(i18n.locale, { month: "short", day: "numeric", timeZone: String(iso).length === 10 ? "UTC" : undefined }) : "");
const pl = (n, w, ws = w + "s") => `${num(n)} ${n === 1 ? w : ws}`;
const cap = (s) => String(s || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const DAYS = [i18n.phrase("Sundays", false), i18n.phrase("Mondays", false), i18n.phrase("Tuesdays", false), i18n.phrase("Wednesdays", false), i18n.phrase("Thursdays", false), i18n.phrase("Fridays", false), i18n.phrase("Saturdays", false)];
const kv = (k, v, sub = "") => `<div class="pt-kv"><span>${k}${sub ? `<small>${sub}</small>` : ""}</span><b>${v}</b></div>`;
// change from the period before: "↑ 12%" style, only when there is a period before with data
const change = (a, b) => {
  if (b === undefined || b === null) return ["", ""];
  if (!b) return a ? [i18n.phrase("new", false), "up"] : [i18n.phrase("same", false), ""];   // global12b
  const p = Math.round(((a - b) / b) * 100);
  return [p === 0 ? i18n.phrase("same", false) : `${Math.abs(p)}%`, p > 0 ? "up" : p < 0 ? "down" : ""];
};

export default async function viewMore(vid, q) {
  if (q.tab === "results") return viewResults(vid, q);
  if (q.tab === "likes") return viewLikes(vid, q);
  if (q.tab === "guest") return viewGuest(vid, q);
  if (q.tab === "reviews") return viewReviews(vid, q);
  if (q.tab === "codes") return viewCodes(vid, q);
  if (q.tab === "statement") return viewStatement(vid, q);
}

/* ───────────────────────────── Results ───────────────────────────── */
async function viewResults(vid, q) {
  // offer-case-web-01: the case for a higher offer (offercase.js), its page and the POS page
  if (q.case || q.pos) { const oc = await import("./offercase.js?v=20261223oc1"); return q.pos ? oc.viewPos(vid) : oc.viewCase(vid); }
  setTitle(i18n.phrase("Results", false));
  const period = q.period === "month" ? "month" : "week";
  const toggle = `<div class="pt-seg">${[["week", i18n.phrase("Week", false)], ["month", i18n.phrase("Month", false)]].map(([k, l]) => k === period ? `<span class="on">${l}</span>` : `<a href="#/biz/v/${vid}?tab=results&period=${k}">${l}</a>`).join("")}</div>`;
  loadingFrame(vid, "results", i18n.phrase("Results", false), { toggle });
  // Receipts from guests (0516, the app's Insights): counts only, this month and all time. Any error: the card is left out.
  const from = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10), to = new Date(Date.now() + 864e5).toISOString().slice(0, 10);   // owner-insights: today − 29 to tomorrow
  let r, venue, ins;
  try { [r, venue, ins] = await Promise.all([rpc("venue_results", { p_venue: vid, p_period: period, p_count: period === "week" ? 8 : 6 }), venueInfo(vid),
    rpc("owner_insights", { p_venue: vid, p_from: from, p_to: to }).catch(() => null)]); }
  catch (e) { return failFrame(vid, "results", i18n.phrase("Results", false), e); }
  const rows = r.rows || [], cur = rows[rows.length - 1] || {}, prev = rows[rows.length - 2];
  const label = (x) => period === "week" ? short(x.start) : new Date(x.start + "T12:00:00Z").toLocaleDateString(i18n.locale, { month: "short", timeZone: "UTC" });
  const curName = period === "week" ? i18n.phrase("Week of %@", false, `${short(cur.start)}`) : new Date((cur.start || "2026-01-01") + "T12:00:00Z").toLocaleDateString(i18n.locale, { month: "long", timeZone: "UTC" });
  const was = (f, k) => (prev ? (period === "week" ? i18n.phrase("%@ the week before", false, `${f(prev[k] || 0)}`) : i18n.phrase("%@ the month before", false, `${f(prev[k] || 0)}`)) : "");
  const t = (k) => change(cur[k] || 0, prev ? prev[k] || 0 : undefined);
  const T = r.totals || {}, meal = cur.covers_by_meal || {}, src = cur.bookings_by_source || {};
  const srcTxt = [["app", i18n.phrase("the app", false)], ["web", i18n.phrase("the website", false)], ["ai", i18n.phrase("AI assistants", false)], ["link", i18n.phrase("your links", false)], ["unknown", "other"]].filter(([k]) => src[k]).map(([k, l]) => i18n.phrase("%@ from %@", false, `${src[k]}`, `${l}`)).join(" · ");
  const mealTxt = [["breakfast", "breakfast"], ["lunch", "lunch"], ["dinner", "dinner"]].filter(([k]) => meal[k]).map(([k, l]) => i18n.phrase("%@ at %@", false, `${meal[k]}`, `${l}`)).join(" · ");
  const body = ("\n    " + `${tiles([[i18n.phrase("Guests seated", false), "users", num(cur.covers), t("covers")[0], was(num, "covers"), t("covers")[1]],
      [i18n.phrase("Bookings", false), "cal", num(cur.bookings), t("bookings")[0], was(num, "bookings"), t("bookings")[1]],
      [i18n.phrase("Guests paid for food", false), "card", dollars(cur.food_paid), t("food_paid")[0], was(dollars, "food_paid"), t("food_paid")[1]],
      [i18n.phrase("No-shows", false), "pause", num(cur.no_shows), t("no_shows")[0], was(num, "no_shows"), t("no_shows")[1] === "up" ? "upbad" : t("no_shows")[1] === "down" ? "downgood" : ""]])}` + "\n    " + `${lineChart({ title: (period === "week" ? i18n.phrase("Guests seated by week", false) : i18n.phrase("Guests seated by month", false)), vals: rows.map((x) => x.covers || 0), labels: rows.map(label), pick: rows.length - 1,
      right: ("<span class=\"pt-period\">" + (period === "week" ? i18n.phrase("Last %@ weeks", true, `${rows.length}`) : i18n.phrase("Last %@ months", true, `${rows.length}`)) + "</span>"), foot: r.has_data ? (period === "week" ? i18n.phrase("%@ seated in the last %@ weeks", false, i18n.phrase((T.covers || 0) === 1 ? "%@ guest" : "%@ guests", false, num(T.covers || 0)), `${rows.length}`) : i18n.phrase("%@ seated in the last %@ months", false, i18n.phrase((T.covers || 0) === 1 ? "%@ guest" : "%@ guests", false, num(T.covers || 0)), `${rows.length}`)) : "",
      btn: `<a class="btn line sm" href="#/biz/v/${vid}?tab=bookings">${i18n.ui("Today")}</a>`, empty: i18n.phrase("Your results show here after your first Early Bird guests check in.", false) })}` + "\n    " + `${darkCard(curName, [
      kv(i18n.phrase("Bookings", false), num(cur.bookings)), kv(i18n.phrase("Diners booked", false), num(cur.booked_covers)), kv(i18n.phrase("Diners seated", false), num(cur.covers), mealTxt),
      kv(i18n.phrase("No-shows", false), num(cur.no_shows)), kv(i18n.phrase("Guests paid for food", false), dollars(cur.food_paid), i18n.phrase("After the offer.", false)),
      kv(i18n.phrase("Offer discount given", false), dollars(cur.discount)),
      ...(r.extras_item ? [kv(i18n.phrase("Estimated %@ sold", false, `${esc(String(r.extras_item).toLowerCase())}`), dollars(cur.extras_estimate), i18n.phrase("%@ seated × %@ from your menu", false, `${num(cur.covers)}`, `${dollars(r.extras_price)}`))] : []),
      kv(i18n.phrase("Where bookings came from", false), srcTxt ? esc(srcTxt) : "—")].join(""), { cls: "pt-kvs" })}` + "\n    <section class=\"pt-card\"><h3>" + (period === "week" ? i18n.phrase("Last %@ weeks", true, `${rows.length}`) : i18n.phrase("Last %@ months", true, `${rows.length}`)) + "</h3>\n      " + `${kv(i18n.phrase("Bookings", false), num(T.bookings))}` + `${kv(i18n.phrase("Diners seated", false), num(T.covers))}` + `${kv(i18n.phrase("No-shows", false), num(T.no_shows))}` + `${kv(i18n.phrase("Guests paid for food", false), dollars(T.food_paid))}` + `${kv(i18n.phrase("Offer discount given", false), dollars(T.discount))}` + "</section>\n    <div id=\"oc-slot\"></div>\n    " + `${""}` + "\n    <p class=\"fine\">" + i18n.phrase("From your Early Bird bookings. Guests paid for food is the food bill after the offer; the estimate of extras uses your menu price.", true) + "</p>");
  showPortal(venue, "results", i18n.phrase("Results", false), body, { toggle });
  import("./offercase.js?v=20261223oc1").then((m) => m.fillCard(vid)).catch(() => document.getElementById("oc-slot")?.remove());
}

// Words as the app's "Receipts from guests" page (OwnerInsights.swift).
function receiptsCard(rc) {
  if (!rc || (!rc.month && !rc.all_time)) return "";
  const block = (title, c) => (c ? `<p class="eyebrow pt-rc-h">${title}</p>${kv(i18n.phrase("Guests who sent one", false), cnt(c.guests))}${kv(i18n.phrase("Receipts", false), cnt(c.receipts))}${kv(i18n.phrase("Approved", false), cnt(c.approved))}${kv(i18n.phrase("Waiting", false), cnt(c.waiting))}` : "");
  const g = rc.month?.guests || 0;
  return ("<section class=\"pt-card\"><h3>" + i18n.phrase("Receipts from guests", true) + "</h3><p class=\"small\">" + i18n.phrase("%@ sent a receipt from your place this month.", true, `${g >= 5 ? i18n.phrase("%@ guests", true, `${num(g)}`) : i18n.phrase("Fewer than 5 guests", true)}`) + "</p>" + `${block(i18n.phrase("This month", false), rc.month)}` + `${block(i18n.phrase("All time", false), rc.all_time)}` + "\n    <p class=\"small muted\">" + i18n.phrase("Guests snap their receipt after eating here to earn Venuu cash. Approved: we checked it. Waiting: we're still checking. You never see their photo or name.", true) + "</p></section>");
}

/* ───────────────────────────── What guests like ───────────────────────────── */
async function viewLikes(vid, q) {
  setTitle(i18n.phrase("What guests like", false));
  loadingFrame(vid, "likes", i18n.phrase("What guests like", false));
  let L, ins, venue;
  try { [L, ins, venue] = await Promise.all([rpc("guest_likes", { p_venue: vid }), rpc("guest_insights", { p_venue: vid }), venueInfo(vid)]); }
  catch (e) { return failFrame(vid, "likes", i18n.phrase("What guests like", false), e); }
  const g = ins.guests || {}, lp = g.lapsed || {}, lapsed = (lp.d30_60 || 0) + (lp.d60_90 || 0) + (lp.d90_plus || 0);
  const busy = (ins.when || []).slice().sort((a, b) => b.bookings - a.bookings)[0];
  const looked = L.looked || [], ordered = L.ordered || [], rated = L.rated || [], away = L.elsewhere || [];
  const taste = ins.taste || null;
  const chips = (arr, key = "key") => `<div class="pt-chips">${arr.map((x) => `<span class="chip"><b>${esc(cap(x[key]))}</b> ${num(x.guests)}</span>`).join("")}</div>`;
  const body = ("\n    " + `${tiles([[i18n.phrase("New in the last 30 days", false), "users", cnt(g.new_30d), "", g.total >= 5 ? i18n.phrase("of %@", false, `${pl(g.total, "guest")}`) : "", ""],
      [i18n.phrase("Came back more than once", false), "star", cnt(g.repeat), "", g.total >= 5 ? i18n.phrase("of %@", false, `${pl(g.total, "guest")}`) : "", ""],
      [i18n.phrase("Not back in over 30 days", false), "clock", cnt(lapsed), "", i18n.phrase("each number from 5", false), ""],
      [i18n.phrase("Busiest", false), "cal", busy ? DAYS[busy.weekday] : "—", "", busy ? `${busy.meal ? (i18n.phrase("at %@,", true, `${esc(busy.meal)}`) + " ") : ""}${pl(busy.bookings, "booking")}` : i18n.phrase("last 180 days", false), ""]])}` + "\n    " + `${lineChart({ title: i18n.phrase("Most looked at on your menu", false), vals: looked.map((x) => x.views), labels: looked.map((x) => x.name), fmt: (v) => i18n.phrase("%@ views", false, `${num(v)}`),
      right: ("<span class=\"pt-period\">" + i18n.phrase("Last 30 days", true) + "</span>"), foot: looked.length ? i18n.phrase("%@ was opened %@", false, `${esc(looked[0].name)}`, `${pl(looked[0].views, "time")}`) : "",
      empty: i18n.phrase("Shows once a dish on your menu has been opened 5 times in 30 days.", false) })}` + "\n    " + `${""}` + "\n    <div class=\"pt-two\">\n      <section class=\"pt-card\"><h3>" + i18n.phrase("Best rated here", true) + "</h3>" + `${rated.length ? rated.map((x) => kv(esc(x.name), `★ ${x.score} · ${pl(x.guests, "guest")}`)).join("") : ("<p class=\"small muted\">" + i18n.phrase("Shows once %@ guests rate a dish.", true, `${L.min_here}`) + "</p>")}` + "\n        <p class=\"small muted\">" + i18n.phrase("Dishes your guests rated here, out of 10.", true) + "</p></section>\n      <section class=\"pt-card\"><h3>" + i18n.phrase("Out and about", true) + "</h3>\n        " + `${away.length ? ("<p class=\"small muted\">" + i18n.phrase("Also order elsewhere", true) + "</p>" + `${chips(away)}`) : ""}` + "\n        " + `${taste?.cuisines?.length ? ("<p class=\"small muted\">" + i18n.phrase("Food they love", true) + "</p>" + `${chips(taste.cuisines)}`) : ""}` + "\n        " + `${taste?.vibes?.length ? ("<p class=\"small muted\">" + i18n.phrase("The kind of night out", true) + "</p>" + `${chips(taste.vibes)}`) : ""}` + "\n        " + `${!away.length && !taste ? ("<p class=\"small muted\">" + i18n.phrase("Not enough guests yet.", true) + "</p>") : ""}` + "\n        <p class=\"small muted\">" + `${esc(L.elsewhere_note || "")}` + " " + `${esc(ins.taste_note || "")}` + "</p></section>\n    </div>\n    <p class=\"fine\">" + i18n.phrase("%@ This fills in as guests visit and rate dishes.", true, `${esc(ins.privacy || "")}`) + "</p>");
  showPortal(venue, "likes", i18n.phrase("What guests like", false), body);
}

/* ───────────────────────────── One guest ───────────────────────────── */
async function viewGuest(vid, q) {
  setTitle(i18n.tr("Guest"));
  const back = [`#/biz/v/${vid}?tab=guests`, i18n.phrase("Your guests", false)];
  loadingFrame(vid, "guests", i18n.phrase("Guest", false));
  let p, cs, venue;
  try { [p, cs, venue] = await Promise.all([rpc("guest_profile", { p_venue: vid, p_guest: q.g }), rpc("customers", { p_venue: vid, p_limit: 200 }), venueInfo(vid)]); }
  catch (e) { return failFrame(vid, "guests", i18n.phrase("Guest", false), e); }
  const c = (cs.customers || []).find((x) => x.id === q.g) || {};
  const name = [c.first_name, c.last_name].filter(Boolean).join(" ") || i18n.phrase("Guest", false);
  if (!p.listed) return showPortal(venue, "guests", name, (`${note(i18n.phrase("Early Bird shows how many guests come, not who.", false), "info")}` + "<p><a class=\"btn line sm\" href=\"" + `${back[0]}` + "\">" + i18n.phrase("Your guests", true) + "</a></p>"));
  const h = p.habits || null, notes = p.notes || [], orders = p.orders || [], rated = p.rated || [], reviews = p.reviews || [], reqs = p.requests || [];
  const said = reviews.map((r) => `<div class="pt-said"><b>★ ${r.score}${r.dish ? ` · ${esc(r.dish)}` : ""} · ${esc(short(r.at))}</b>${r.text ? `<p>“${esc(r.text)}”</p>` : ""}${r.reply ? ("<small>" + i18n.phrase("Your reply: %@", true, `${esc(r.reply)}`) + "</small>") : ""}</div>`)
    .concat(reqs.map((r) => ("<div class=\"pt-said\"><b>" + i18n.phrase("Asked when booking · %@", true, `${esc(short(r.at))}`) + "</b><p>“" + `${esc(r.text)}` + "”</p><small>" + i18n.phrase("Booking requests are kept for 30 days.", true) + "</small></div>"))).join("");
  const body = ("\n    " + `${tiles([[i18n.phrase("Visits here", false), "users", num(c.visits), "", `${pl(c.bookings || 0, "booking")}`, ""],
      [i18n.phrase("Usually a table for", false), "cal", h?.party ? num(h.party) : "—", "", h ? i18n.phrase("from %@", false, `${pl(h.kept, "booking")}`) : i18n.phrase("shows after 2 bookings", false), ""],
      [i18n.phrase("Last visit", false), "clock", c.last_visit ? esc(short(c.last_visit)) : "—", "", c.last_booking ? i18n.phrase("last booked %@", false, `${esc(short(c.last_booking))}`) : "", ""],
      [i18n.phrase("Rated a dish here", false), "star", num(rated.length), "", rated[0] ? `${esc(rated[0].name)}, ${rated[0].score}` : "", ""]])}` + "\n    <div class=\"pt-split\">\n      <div class=\"pt-col\">\n        " + `${darkCard(i18n.phrase("Visits", false), [kv(i18n.phrase("Visits", false), num(c.visits)), kv(i18n.phrase("Bookings", false), num(c.bookings)), kv(i18n.phrase("Diners brought", false), num(c.covers)),
          kv(i18n.phrase("Cancellations", false), num(c.cancellations)), kv(i18n.phrase("No-shows", false), num(c.no_shows)), kv(i18n.phrase("First seen", false), c.first_seen ? esc(short(c.first_seen)) : "—"),
          ...(c.receipt_visits ? [kv(i18n.phrase("Visits with a receipt", false), num(c.receipt_visits))] : []), ...(c.reviews ? [kv(i18n.phrase("Reviews", false), num(c.reviews))] : [])].join(""),
          { cls: "pt-kvs", right: `<span class="pt-note0">${[c.share_contact ? i18n.phrase("Shared contact", false) : "", c.marketing ? i18n.phrase("Hears about your rewards", false) : "", c.favourite ? i18n.phrase("♥ Favorite", false) : "", c.following ? i18n.phrase("Follows you", false) : ""].filter(Boolean).join(" · ")}</span>`,
            foot: /* od165-web-02 */ i18n.phrase("Only this restaurant's visits. Up to 50% off, at the tables and times you pick.", false) })}` + "\n        " + `${said ? ("<section class=\"pt-card\"><h3>" + i18n.phrase("What they've said", true) + "</h3>" + `${said}` + "<p class=\"small muted\">" + i18n.phrase("Their reviews of you and what they asked for when booking.", true) + "</p></section>") : ""}` + "\n      </div>\n      <div class=\"pt-col\">\n        <section class=\"pt-card\"><h3>" + i18n.phrase("Notes from your team", true) + "</h3>\n          " + `${notes.map((n) => `<div class="pt-noteitem"><p>${esc(n.body)}</p><small>${esc(n.by)} · ${esc(short(n.at))}</small><button class="btn sm line gn-del" type="button" id="gn-${esc(n.id)}" data-id="${esc(n.id)}">${i18n.ui("Delete")}</button></div>`).join("") || ("<p class=\"small muted\">" + i18n.phrase("No notes yet.", true) + "</p>")}` + "\n          <form class=\"pt-addnote\" id=\"gn\" novalidate><label class=\"field\"><span>" + i18n.phrase("Add a note", true) + "</span><textarea id=\"gn-body\" rows=\"3\" maxlength=\"500\" placeholder=\"" + i18n.phrase("Add a note, like “Likes the window table”", true) + "\"></textarea></label><button class=\"btn navy sm\" type=\"submit\">" + `${i18n.ui("Save")}` + "</button></form>\n          <div id=\"gn-msg\"></div>\n          <p class=\"small muted\">" + i18n.phrase("Only your team sees notes. No card numbers, phone numbers or anything unkind.", true) + "</p></section>\n        <section class=\"pt-card\"><h3>" + i18n.phrase("Contact", true) + "</h3>" + `${c.share_contact ? (`${c.email ? kv(i18n.phrase("Email", false), `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`) : ""}` + `${c.phone ? kv(i18n.phrase("Phone", false), `<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>`) : ""}` + "\n          <p class=\"small muted\">" + i18n.phrase("Shown only because this guest chose to share it.", true) + "</p>") : ("<p class=\"small muted\">" + i18n.phrase("This guest hasn't shared their phone or email.", true) + "</p>")}` + "</section>\n        <section class=\"pt-card\"><h3>" + i18n.phrase("What they order here", true) + "</h3>" + `${orders.map((o) => kv(esc(o.name), o.times === 1 ? i18n.phrase("Once", false) : i18n.phrase("%@ times", false, `${o.times}`))).join("")}` + `${rated.map((d) => kv(i18n.phrase("Rated %@", false, `${esc(d.name)}`), `★ ${d.score}`)).join("")}` + "\n          " + `${(p.likes || []).length ? ("<p class=\"small muted\">" + i18n.phrase("Tends to like: %@", true, `${esc(p.likes.map(cap).join(", "))}`) + "</p>") : ""}` + "\n          <p class=\"small muted\">" + `${orders.length || rated.length ? i18n.phrase("From receipts they added here and dishes they rated here.", true) : i18n.phrase("Nothing yet. This fills in from receipts they add here and dishes they rate.", true)}` + "</p></section>\n        <section class=\"pt-card\"><h3>" + i18n.phrase("How they come", true) + "</h3>" + `${h ? (`${h.party ? kv(i18n.phrase("Usually a table for", false), num(h.party)) : ""}` + `${h.weekday !== undefined || h.meal ? kv(i18n.phrase("Usually comes", false), `${h.weekday !== undefined ? DAYS[h.weekday] : ""}${h.meal ? `${h.weekday !== undefined ? (" " + i18n.phrase("for", true) + " ") : ""}${esc(h.meal)}` : ""}`) : ""}` + `${(h.occasions || []).length ? kv(i18n.phrase("Has told you about", false), esc(h.occasions.map(cap).join(", "))) : ""}` + "\n          <p class=\"small muted\">" + i18n.phrase("From %@ here. A habit shows once it happened at least twice.", true, `${pl(h.kept, "booking")}`) + "</p>") : ("<p class=\"small muted\">" + i18n.phrase("Shows after 2 bookings here.", true) + "</p>")}` + "</section>\n      </div>\n    </div>");
  showPortal(venue, "guests", name, body, { extra: ("<a class=\"btn line sm\" href=\"" + `${back[0]}` + "\">" + i18n.phrase("%@Your guests", true, `${pic("back")}`) + "</a>") });
  document.getElementById("gn").onsubmit = async (e) => {
    e.preventDefault();
    const t = document.getElementById("gn-body").value.trim(), msg = document.getElementById("gn-msg");
    if (!t) { msg.innerHTML = note(i18n.phrase("Type a note first.", false)); return; }
    try { const x = await rpc("add_guest_note", { p_venue: vid, p_guest: q.g, p_body: t }); if (!x.ok) { msg.innerHTML = note(x.reason || i18n.phrase("That note couldn't be saved.", false)); return; } toast(i18n.phrase("Note saved.", false)); viewGuest(vid, q); }
    catch (err) { msg.innerHTML = errNote(err); }
  };
  document.querySelectorAll(".gn-del").forEach((b) => { b.onclick = async () => {
    if (!confirmInline(b.id, i18n.phrase("Tap again to delete", false))) return;
    try { await rpc("delete_guest_note", { p_venue: vid, p_note: b.dataset.id }); toast(i18n.phrase("Note deleted.", false)); viewGuest(vid, q); }
    catch (err) { toast(errText(err)); }
  }; });
}

/* ───────────────────────────── Reviews ───────────────────────────── */
async function viewReviews(vid, q) {
  setTitle(i18n.tr("Reviews"));
  loadingFrame(vid, "reviews", i18n.phrase("Reviews", false));
  let r, venue;
  try { [r, venue] = await Promise.all([rpc("venue_reviews", { p_venue: vid, p_limit: 50 }), venueInfo(vid)]); }
  catch (e) { return failFrame(vid, "reviews", i18n.phrase("Reviews", false), e); }
  const list = (r.reviews || []).slice().sort((a, b) => (!!a.reply - !!b.reply) || (new Date(b.date) - new Date(a.date)));
  const waiting = list.filter((x) => !x.reply).length, replied = list.length - waiting;
  const sub = (x) => [x.ratings?.service ? i18n.phrase("Service %@", false, `${x.ratings.service * 2}`) : "", x.ratings?.atmosphere ? i18n.phrase("Atmosphere %@", false, `${x.ratings.atmosphere * 2}`) : ""].filter(Boolean).join(" · ");
  const rows = list.map((x) => `<article class="pt-rv" data-id="${esc(x.id)}">
      <div class="pt-rh"><b>${esc(x.author || i18n.phrase("Guest", false))}</b><span>★ ${x.rating * 2}</span>${x.verified ? `<span class="pt-pill gold">${i18n.ui("Verified booking")}</span>` : ""}<small>${esc(short(x.date))}${x.edited ? (" " + i18n.phrase("· edited", true)) : ""}</small></div>
      ${sub(x) ? `<small class="pt-meta">${sub(x)}</small>` : ""}${x.earned_credit ? ("<small class=\"pt-meta\">" + i18n.phrase("Earned Early Bird credit", true) + "</small>") : ""}
      ${x.dish ? ("<b class=\"pt-dish\">" + i18n.phrase("Had the %@", true, `${esc(x.dish)}`) + "</b>") : ""}${x.text ? `<p>${esc(x.text)}</p>` : ""}
      ${(x.good_for || []).length ? ("<small class=\"pt-meta\">" + i18n.phrase("Good for: %@", true, `${esc(x.good_for.join(", "))}`) + "</small>") : ""}
      ${x.reply ? ("<div class=\"pt-reply\"><b>" + i18n.phrase("Your reply", true) + "</b><p>" + `${esc(x.reply.text)}` + "</p></div>") : ""}
      ${r.can_reply ? `<div class="pt-act"><button class="btn sm ${x.reply ? "pt-ghost" : ""} rv-open" type="button">${x.reply ? i18n.phrase("Edit reply", true) : i18n.phrase("%@Reply", true, `${pic("reply")}`)}</button></div>` : ""}</article>`).join("");
  // owner-conflicts-03: the rating (venues.rating_avg / rating_count, 0394) counts each guest's review or public Tried ranking; "Reviews in all"
  // counts written reviews only. So a rating can have more guests than reviews: its count says ratings, as the guest page does
  const rN = r.rating ? i18n.phrase("· %@ rating%@", false, `${num(r.review_count)}`, `${r.review_count === 1 ? "" : "s"}`).replace(/^·\s*/, "") : "";
  const body = `
    ${tiles([[i18n.phrase("Rating", false), "star", r.rating ? `${rate10(r.rating)}` : "—", "", r.rating ? rN : i18n.phrase("no rating yet", false), ""],
      [i18n.phrase("Reviews in all", false), "chat", num(r.review_total), "", i18n.phrase("from guests", false), ""],
      [i18n.phrase("Waiting for a reply", false), "reply", num(waiting), "", waiting ? i18n.phrase("shown first below", false) : "", ""],
      [i18n.phrase("Replied", false), "check", num(replied), "", i18n.phrase("in this list", false), ""]])}
    ${darkCard(i18n.phrase("All reviews", false), list.length ? ("<p class=\"pt-sum\">" + i18n.phrase("%@%@ in all.%@", true, `${r.rating ? `${rate10(r.rating)} · ${rN} · ` : ""}`, `${pl(r.review_total || 0, "review")}`, `${(r.review_total || 0) > list.length ? (" " + i18n.phrase("Showing the %@ newest.", true, `${list.length}`)) : ""}`) + "</p>" + `${rows}`) : ("<p class=\"pt-none\">" + i18n.phrase("No reviews yet. They show here after guests visit.", true) + "</p>"),
      { right: `<span class="pt-note0">${r.can_reply ? i18n.phrase("Replies waiting first, then newest", true) : i18n.phrase("Only an owner or manager can reply", true)}</span>`, foot: list.length ? i18n.phrase("Ratings only count reviews from checked-in visits. Reviews without one still list here.", false) : "" })}`;
  showPortal(venue, "reviews", i18n.phrase("Reviews", false), body);
  document.querySelectorAll(".rv-open").forEach((b) => { b.onclick = () => {
    const art = b.closest(".pt-rv"), x = list.find((y) => y.id === art.dataset.id);
    if (art.querySelector(".rv-box")) return;
    b.closest(".pt-act").hidden = true;
    art.insertAdjacentHTML("beforeend", ("<form class=\"pt-replybox rv-box\" novalidate><label class=\"field\"><span>" + i18n.phrase("Reply to %@", true, `${esc(x.author || i18n.phrase("this guest", false))}`) + "</span><textarea rows=\"3\" maxlength=\"600\" placeholder=\"" + i18n.phrase("Thanks for coming in…", true) + "\">" + `${esc(x.reply?.text || "")}` + "</textarea></label>\n      <p class=\"small muted\">" + i18n.phrase("Guests see it under the review. Up to 600 characters.%@ Early Bird may check a reply before guests see it.", true, `${x.reply ? (" " + i18n.phrase("Send it empty to remove your reply.", true)) : ""}`) + "</p><div class=\"rv-msg\"></div>\n      <div class=\"pt-btns\"><button class=\"btn navy sm\" type=\"submit\">" + i18n.phrase("Send reply", true) + "</button><button class=\"btn line sm rv-cancel\" type=\"button\">" + `${i18n.ui("Cancel")}` + "</button></div></form>"));
    const f = art.querySelector(".rv-box");
    f.querySelector("textarea").focus();
    f.querySelector(".rv-cancel").onclick = () => { f.remove(); b.closest(".pt-act").hidden = false; };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const t = f.querySelector("textarea").value.trim();
      if (!t && !x.reply) { f.querySelector(".rv-msg").innerHTML = note(i18n.phrase("Type a reply first.", false)); return; }
      try { const y = await rpc("reply_review", { p_review: x.id, p_text: t }); toast(y.held ? i18n.phrase("Early Bird is checking your reply first.", false) : t ? i18n.phrase("Reply sent.", false) : i18n.phrase("Reply removed.", false)); viewReviews(vid, q); }
      catch (err) { f.querySelector(".rv-msg").innerHTML = note(/reply_too_long/.test(err.code || err.message || "") ? i18n.phrase("Keep the reply to 600 characters.", false) : errText(err)); }
    };
  }; });
}

/* ───────────────────────────── QR codes and pucks ───────────────────────────── */
const CODE_KIND = { puck: i18n.phrase("Check-in puck · checks guests in", false), menu: i18n.phrase("Menu sticker from Early Bird · checks guests in", false), sticker: i18n.phrase("Your own code · menu and rewards only", false) };
const ORDER_ST = { requested: i18n.phrase("Requested", false), awaiting_payment: i18n.phrase("Waiting for payment", false), paid: i18n.phrase("Paid", false), sent: i18n.phrase("Sent", false), cancelled: i18n.phrase("Cancelled", false) };
const usd = (c) => (c == null ? "–" : i18n.money(c, "USD", true));
async function viewCodes(vid, q) {
  // simp-web-biz-01 (simp-23): "Check-in puck": one line and the puck order; codes, scans and stickers hidden (kept in the page)
  setTitle(i18n.phrase("Check-in puck", false));
  loadingFrame(vid, "codes", i18n.phrase("Check-in puck", false));
  let codes, orders, venue;
  let prices = null;   // 0415: pucks and stickers are paid once prices are set (live); none set = the old free request
  let freePuck = false;   // founding-price-02: 0619 founding_json.free_puck
  try { [codes, orders, venue, prices, freePuck] = await Promise.all([rpc("venue_codes", { p_venue: vid }), rpc("venue_supply_orders", { p_venue: vid }), venueInfo(vid), rpc("supply_prices").catch(() => null),
    rpc("restaurant_pricing", { p_venue: vid }).then((r) => !!r?.founding?.free_puck).catch(() => false)]); }
  catch (e) { return failFrame(vid, "codes", i18n.phrase("Check-in puck", false), e); }
  codes = codes || []; orders = orders || [];
  const n = (k) => codes.filter((c) => c.kind === k).length;
  const scans = codes.reduce((a, c) => a + (c.scans_30d || 0), 0), joins = codes.reduce((a, c) => a + (c.joins || 0), 0);
  const rows = codes.map((c) => ("<div class=\"pt-row pt-qr\" data-id=\"" + `${esc(c.id)}` + "\">\n      <div class=\"pt-mc\"><b>" + `${esc(c.label)}` + "</b><span>" + `${esc(CODE_KIND[c.kind] || c.kind)}` + "</span></div>\n      <div class=\"pt-c\"><small>" + i18n.phrase("Last 30 days", true) + "</small>" + i18n.phrase("%@ · %@ joined", true, `${pl(c.scans_30d || 0, "scan")}`, `${num(c.joins)}`) + "</div>\n      <div class=\"pt-c pt-url\"><small>" + i18n.phrase("Link", true) + "</small><span>" + `${esc(c.url)}` + "</span></div>\n      <div class=\"pt-act\"><button class=\"btn sm pt-ghost qr-copy\" type=\"button\" data-url=\"" + `${esc(c.url)}` + "\">" + `${i18n.ui("Copy link")}` + "</button><button class=\"btn sm pt-ghost qr-ren\" type=\"button\">" + i18n.phrase("Rename", true) + "</button>" + `${c.kind === "sticker" ? `<button class="btn sm pt-ghost qr-del" type="button" id="qd-${esc(c.id)}">${i18n.ui("Remove")}</button>` : ""}` + "</div></div>")).join("");
  const body = ("\n    <section class=\"pt-card\"><p>" + i18n.phrase("Guests tap it when they arrive to check in.", true) + "</p></section>\n    <div style=\"display:none\">" + `${darkCard(i18n.phrase("Your QR codes", false), ("<p class=\"pt-sum\">" + i18n.phrase("Guests scan to see your photo menu and join your rewards, straight from the menu. Check-in pucks and menu stickers we send you also check guests in for their booking.", true) + "</p>\n      " + `${rows || ("<p class=\"pt-none\">" + i18n.phrase("No codes yet.", true) + "</p>")}` + "\n      <form class=\"pt-make\" id=\"qm\" novalidate><label class=\"field\"><span>" + i18n.phrase("Make a QR code", true) + "</span><input id=\"qm-label\" maxlength=\"40\" placeholder=\"" + i18n.phrase("Name it, like “Front window”", true) + "\"></label><button class=\"btn\" type=\"submit\">" + i18n.phrase("%@Make a QR code", true, `${pic("plus")}`) + "</button></form><div id=\"qm-msg\"></div>"),
      { foot: i18n.phrase("Codes you make yourself show your menu and rewards only. Removing a code means printed copies of it stop working. People who joined are in Your guests, by first name. You reach them with messages in Early Bird.", false) })}` + "</div>\n    <section class=\"pt-card\"><h3 id=\"so-h\">" + `${prices ? i18n.phrase("Order a puck · Step 1 of 2", true) : i18n.phrase("Order a puck", true)}` + "</h3>\n      " + `${prices ? ("<form id=\"so\" novalidate><div id=\"so-p1\">\n        <p class=\"small muted so-lead\">" + i18n.phrase("One puck per table, or one at the host stand.", true) + "</p>\n        " + `${prodPhoto(/* od172-web-02: no Venuu print */ "/img/puck-plain.jpg?v=20261220bls1", "/img/puck-plain.jpg?v=20261220bls1", i18n.phrase("A black and a white check-in puck: photo menu, tap or scan", false))}` + "\n        <div class=\"pt-two\"><label class=\"field\"><span>" + i18n.phrase("Black pucks", true) + "</span><input id=\"so-b\" type=\"number\" min=\"0\" max=\"50\" value=\"0\" inputmode=\"numeric\"></label>\n        <label class=\"field\"><span>" + i18n.phrase("White pucks", true) + "</span><input id=\"so-w\" type=\"number\" min=\"0\" max=\"50\" value=\"0\" inputmode=\"numeric\"></label></div>\n        <p class=\"small muted\" style=\"margin:-4px 0 12px\">" + i18n.phrase("%@ each.", true, `${usd(prices.puck_cents)}`) + "</p>\n        " + `${freePuck ? note(i18n.phrase("Founding partner: your first puck is free. Order just one and there's nothing to pay.", false), "ok") : ""}` + "\n        <div style=\"display:none\"><label class=\"field\"><span>" + i18n.phrase("Sticker rolls", true) + "</span><input id=\"so-r\" type=\"number\" min=\"0\" max=\"30\" value=\"0\" inputmode=\"numeric\"><small class=\"hint\">" + i18n.phrase("%@ clear QR stickers a roll, for your menus. %@ a roll.", true, `${num(prices.stickers_per_sheet)}`, `${usd(prices.sticker_sheet_cents)}`) + "</small></label>\n        " + `${stickerPicker(prices)}` + "</div>\n        <p class=\"small muted so-shipline\">" + i18n.phrase("%@, %@ anywhere else.", true, `${prices.ship_la_cents === 0 ? i18n.phrase("Shipping is free in Los Angeles County", true) : i18n.phrase("Shipping is %@ in Los Angeles County", true, `${usd(prices.ship_la_cents)}`)}`, `${usd(prices.ship_other_cents)}`) + "</p>\n        <div id=\"so-msg1\"></div><div class=\"pt-btns\"><button class=\"btn navy\" type=\"button\" id=\"so-next\" disabled>" + `${i18n.ui("Next")}` + "</button></div></div>\n        <div id=\"so-p2\" hidden><p><button type=\"button\" class=\"linkbtn link\" id=\"so-back\">" + i18n.phrase("← Back", true) + "</button></p>\n        <div class=\"field so-ship\"><span>" + i18n.phrase("Send to", true) + "</span>\n          <div class=\"so-card\" id=\"so-card\" hidden><span class=\"so-tick\" aria-hidden=\"true\">✓</span><span id=\"so-card-t\"></span><button type=\"button\" class=\"btn sm line\" id=\"so-change\">" + `${i18n.ui("Change")}` + "</button></div>\n          <div id=\"so-edit\"><input id=\"so-find\" type=\"text\" autocomplete=\"off\" placeholder=\"" + i18n.phrase("Start typing the address", true) + "\" aria-label=\"" + i18n.phrase("Search for the address", true) + "\" aria-controls=\"so-sugs\">\n            <ul class=\"so-sugs\" id=\"so-sugs\" role=\"listbox\" hidden></ul><p class=\"small muted so-google\" id=\"so-google\" hidden>" + i18n.phrase("Powered by Google", true) + "</p>\n            <div class=\"so-edit-links\"><button type=\"button\" class=\"linkbtn link\" id=\"so-keep\" hidden>" + i18n.phrase("Keep the address on file", true) + "</button><button type=\"button\" class=\"linkbtn link\" id=\"so-type\">" + i18n.phrase("Type it myself", true) + "</button></div></div>\n          <div id=\"so-manual\" hidden><textarea id=\"so-a\" rows=\"2\" maxlength=\"300\" placeholder=\"" + i18n.phrase("Street, city, state ZIP", true) + "\"></textarea><p class=\"small muted\" id=\"so-a-hint\" hidden>" + i18n.phrase("Add the street number, then Use this address.", true) + "</p>\n            <button type=\"button\" class=\"btn sm line\" id=\"so-use\">" + i18n.phrase("Use this address", true) + "</button></div></div>\n        <label class=\"field\"><span>" + i18n.phrase("Anything we should know (optional)", true) + "</span><textarea id=\"so-n\" rows=\"2\" maxlength=\"300\"></textarea></label>\n        <div id=\"so-sum\" class=\"so-sum\"></div>\n        <div id=\"so-q\">" + `${kv(i18n.phrase("Items", false), "–")}` + `${kv(i18n.phrase("Shipping", false), i18n.phrase("Add your ZIP", false))}` + `${kv(`<b>${i18n.ui("Total")}</b>`, "–")}` + "</div>\n        <div id=\"so-msg\"></div><div class=\"pt-btns\"><button class=\"btn navy\" type=\"submit\" id=\"so-go\" disabled>" + `${i18n.ui("Pay")}` + "</button></div></div></form>") : ("<form id=\"so\" novalidate><div class=\"pt-two\"><label class=\"field\"><span>" + i18n.phrase("Check-in pucks", true) + "</span><input id=\"so-p\" type=\"number\" min=\"0\" max=\"50\" value=\"0\" inputmode=\"numeric\"><small class=\"hint\">" + i18n.phrase("Check guests in at the table", true) + "</small></label>\n        <label class=\"field\" style=\"display:none\"><span>" + i18n.phrase("Menu stickers", true) + "</span><input id=\"so-s\" type=\"number\" min=\"0\" max=\"200\" value=\"0\" inputmode=\"numeric\"><small class=\"hint\">" + i18n.phrase("For your menus: menu, rewards and check-in", true) + "</small></label></div>\n        <label class=\"field\"><span>" + i18n.phrase("Send to", true) + "</span><textarea id=\"so-a\" rows=\"2\" maxlength=\"300\" placeholder=\"" + i18n.phrase("Street, city, ZIP", true) + "\"></textarea></label>\n        <label class=\"field\"><span>" + i18n.phrase("Anything we should know (optional)", true) + "</span><textarea id=\"so-n\" rows=\"2\" maxlength=\"300\"></textarea></label>\n        <div id=\"so-msg\"></div><div class=\"pt-btns\"><button class=\"btn navy\" type=\"submit\">" + i18n.phrase("Send request", true) + "</button></div></form>")}` + "\n      " + `${orders.length ? ("<h3 class=\"so-past-h\">" + i18n.phrase("Earlier orders", true) + "</h3>") : ""}` + "\n      " + `${orders.map((o) => kv(`${[o.black_pucks ? pl(o.black_pucks, i18n.phrase("black puck", false)) : "", o.white_pucks ? pl(o.white_pucks, i18n.phrase("white puck", false)) : "", !o.black_pucks && !o.white_pucks && o.pucks ? pl(o.pucks, "puck") : "", o.sheets ? pl(o.sheets, i18n.phrase("sticker roll", false)) + (o.sticker_color === "white" ? i18n.phrase(", white print", false) : "") : o.stickers ? pl(o.stickers, i18n.phrase("menu sticker", false)) : ""].filter(Boolean).join(" · ")}${o.total_cents != null ? ` · ${usd(o.total_cents)}` : ""}`,
        o.status === "awaiting_payment" ? `<button class="btn sm navy so-pay" type="button" data-id="${esc(o.id)}">${i18n.ui("Pay")}</button>` : o.status === "requested" && o.free_pucks > 0 && !(o.total_cents > 0) ? i18n.phrase("Ordered · your first puck is free", false) : esc(ORDER_ST[o.status] || cap(o.status)), esc(short(o.ordered_at)))).join("")}` + "\n      <p class=\"small muted\">" + `${prices ? i18n.phrase("You pay by card on Stripe's page. Early Bird posts your order and marks it sent. You link a puck when it arrives, in the Early Bird app.", true) : i18n.phrase("Early Bird sees the request and marks it sent when it is posted. You link a puck when it arrives, in the Early Bird app.", true)}` + "</p></section>");
  showPortal(venue, "codes", i18n.phrase("Check-in puck", false), body);
  const reload = () => viewCodes(vid, q);
  document.querySelectorAll(".qr-copy").forEach((b) => { b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.url); toast(i18n.phrase("Link copied.", false)); } catch { toast(b.dataset.url); } }; });
  document.querySelectorAll(".qr-ren").forEach((b) => { b.onclick = () => {
    const row = b.closest(".pt-qr"), c = codes.find((x) => x.id === row.dataset.id);
    if (row.querySelector(".qr-renf")) return;
    row.insertAdjacentHTML("beforeend", ("<form class=\"pt-make qr-renf\" novalidate><label class=\"field\"><span>" + i18n.phrase("New name", true) + "</span><input maxlength=\"40\" value=\"" + `${esc(c.label)}` + "\"></label><button class=\"btn sm\" type=\"submit\">" + `${i18n.ui("Save")}` + "</button><button class=\"btn sm pt-ghost qr-x\" type=\"button\">" + `${i18n.ui("Cancel")}` + "</button></form>"));
    const f = row.querySelector(".qr-renf");
    f.querySelector(".qr-x").onclick = () => f.remove();
    f.onsubmit = async (e) => { e.preventDefault(); try { await rpc("rename_code", { p_venue: vid, p_code: c.id, p_label: f.querySelector("input").value.trim() }); toast(i18n.phrase("Renamed.", false)); reload(); } catch (err) { toast(errText(err)); } };
  }; });
  document.querySelectorAll(".qr-del").forEach((b) => { b.onclick = async () => {
    if (!confirmInline(b.id, i18n.phrase("Tap again to remove", false))) return;
    try { await rpc("remove_sticker_code", { p_venue: vid, p_code: b.closest(".pt-qr").dataset.id }); toast(i18n.phrase("Code removed.", false)); reload(); }
    catch (err) { toast(errText(err)); }
  }; });
  document.getElementById("qm").onsubmit = async (e) => {
    e.preventDefault(); const l = document.getElementById("qm-label").value.trim(), msg = document.getElementById("qm-msg");
    if (!l) { msg.innerHTML = note(i18n.phrase("Give the code a name first.", false)); return; }
    await busyForm(e.currentTarget, async () => {
      try { await rpc("make_sticker_code", { p_venue: vid, p_label: l }); toast(i18n.phrase("QR code made.", false)); reload(); }
      catch (err) { msg.innerHTML = note(/too_many_codes/.test(err.code || err.message || "") ? i18n.phrase("You have 50 codes. Remove one first.", false) : errText(err)); }
    });
  };
  if (prices) return bindPaidOrder(vid, q, prices, freePuck);
  document.getElementById("so").onsubmit = async (e) => {
    e.preventDefault(); const msg = document.getElementById("so-msg");
    const P = Math.round(+document.getElementById("so-p").value || 0), St = Math.round(+document.getElementById("so-s").value || 0);
    const why = { nothing_ordered: i18n.phrase("Ask for at least one puck or sticker.", false), too_many: i18n.phrase("Up to 50 pucks and 200 stickers at a time.", false), address_required: i18n.phrase("Add the address to send them to.", false), orders_waiting: i18n.phrase("You have 3 requests waiting. We'll send those first.", false) };
    await busyForm(e.currentTarget, async () => {
      try { await rpc("order_supplies", { p_venue: vid, p_pucks: P, p_stickers: St, p_address: document.getElementById("so-a").value.trim(), p_note: document.getElementById("so-n").value.trim() || null }); toast(i18n.phrase("Request sent.", false)); reload(); }
      catch (err) { const k = Object.keys(why).find((x) => (err.code || err.message || "").includes(x)); msg.innerHTML = note(k ? why[k] : errText(err)); }
    });
  };
}

// Sticker print (0502, the app's SupplyStickerPreview): shown only when api.supply_prices lists sticker_colors. Black print
// is for light menus, white print for dark menus; the photo swaps at once (no animation). The choice goes to
// order_paid_supplies as p_sticker_color when the order has sticker rolls.
// [label, on-menu photo, line, its full photo, roll photo, its full photo]; the roll photos: owner-approved 30 Nov (clear stickers on white liner)
const ROLL_PHOTOS = true;   // the realistic round-3 roll photos (coordinator, 30 Nov)
const STICKER_PRINT = { black: [i18n.phrase("Black print", false), "/img/sticker-print-black.jpg", i18n.phrase("Black print stands out on light menus.", false), "/img/sticker-print-black-full.jpg", "/img/sticker-roll-black.jpg", "/img/sticker-roll-black-full.jpg"],
  white: [i18n.phrase("White print", false), "/img/sticker-print-white.jpg", i18n.phrase("White print stands out on dark menus.", false), "/img/sticker-print-white-full.jpg", "/img/sticker-roll-white.jpg", "/img/sticker-roll-white-full.jpg"] };
// owner 30 Nov ("product images … framed correctly and shown so u can see them"): each photo is cropped to the product;
// a tap opens the full photo (tap it again to see it at full size and scroll), like the app.
const prodPhoto = (src, full, alt, id = "") => ("<button type=\"button\" class=\"so-photo\" data-full=\"" + `${full}` + "\" aria-label=\"" + i18n.phrase("See the photo full size: %@", true, `${esc(alt)}`) + "\"><img " + `${id ? `id="${id}" ` : ""}` + "src=\"" + `${src}` + "\" alt=\"" + `${esc(alt)}` + "\" width=\"928\" height=\"696\" loading=\"lazy\"><span class=\"so-zoomic\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"><circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\"/><path d=\"M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6\"/></svg></span></button>");
function openPhoto(src, alt) {
  // owner 30 Nov: "zoom in to wherever u want and it stay wile u look": pinch or wheel/trackpad zooms at the pointer (up to 8x),
  // it stays zoomed, a drag pans, and only a double-click / double-tap (or Close) goes back to fit. No animation.
  const v = document.createElement("div"); v.className = "so-viewer"; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", alt);
  v.innerHTML = `<button type="button" class="so-viewer-x" aria-label="${i18n.ui("Close")}">✕</button><div class="so-viewer-in"><img src="${src}" alt="${esc(alt)}" draggable="false"></div>
`;
  const box = v.querySelector(".so-viewer-in"), img = box.querySelector("img"), MAX = 8;
  let s = 1, x = 0, y = 0;
  const apply = () => { img.style.transform = `translate(${x}px, ${y}px) scale(${s})`; v.dataset.scale = s.toFixed(3); v.dataset.x = Math.round(x); v.dataset.y = Math.round(y); };
  const clamp = () => {   // never lose the photo: kept inside the screen when smaller, no gaps at the edges when bigger
    const b = box.getBoundingClientRect(), bl = img.offsetLeft, bt = img.offsetTop, w = img.offsetWidth * s, h = img.offsetHeight * s;   // layout box, not the transformed one
    const fit = (base, size, room, t) => { const a = -base, b = room - size - base; return Math.min(Math.max(a, b), Math.max(Math.min(a, b), t)); };
    x = fit(bl, w, b.width, x); y = fit(bt, h, b.height, y);
  };
  const zoomAt = (cx, cy, ns) => {
    ns = Math.min(MAX, Math.max(1, ns)); const r = img.getBoundingClientRect();
    const px = (cx - r.left) / s, py = (cy - r.top) / s, bl = r.left - x, bt = r.top - y;
    s = ns; x = cx - px * s - bl; y = cy - py * s - bt; if (s === 1) { x = 0; y = 0; } clamp(); apply();
  };
  const fit = () => { s = 1; x = 0; y = 0; apply(); };
  box.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002))); }, { passive: false });
  v.addEventListener("gesturestart", (e) => e.preventDefault());   // Safari: no page zoom underneath
  const pts = new Map(); let pinch = null, lastTap = 0, moved = false;
  box.addEventListener("pointerdown", (e) => { box.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s }; } });
  box.addEventListener("pointermove", (e) => { const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 2 && pinch) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...pts.values()];
      zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, pinch.d)); moved = true; return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
    if (s > 1) { x += dx; y += dy; clamp(); apply(); } });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
    if (e.type === "pointerup" && !moved && pts.size === 0) { const now = Date.now();
      if (now - lastTap < 320) { lastTap = 0; if (s > 1) fit(); else zoomAt(e.clientX, e.clientY, 3); } else lastTap = now; } };
  box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
  const close = () => { v.remove(); document.removeEventListener("keydown", key); last?.focus(); };
  const key = (e) => { if (e.key === "Escape") close(); };
  const last = document.activeElement;
  v.querySelector(".so-viewer-x").onclick = close;
  document.addEventListener("keydown", key); document.body.appendChild(v); apply(); v.querySelector(".so-viewer-x").focus();
}
function bindPhotos() { document.querySelectorAll(".so-photo").forEach((b) => { b.onclick = () => openPhoto(b.dataset.full, b.querySelector("img")?.alt || ""); }); }
function stickerPicker(prices) {
  const cs = (prices.sticker_colors || []).filter((c) => STICKER_PRINT[c]);
  if (!cs.length) return "";
  if (!cs.includes("black")) cs.unshift("black");
  return ("<div class=\"so-print\" id=\"so-print\" data-c=\"black\"><span class=\"so-print-h\">" + i18n.phrase("Sticker color", true) + "</span>\n    <div class=\"pt-seg\" role=\"radiogroup\" aria-label=\"" + i18n.phrase("Sticker color", true) + "\">" + `${cs.map((c) => `<button type="button" role="radio" data-c="${c}" class="${c === "black" ? "on" : ""}" aria-checked="${c === "black"}">${STICKER_PRINT[c][0]}</button>`).join("")}` + "</div>\n    " + `${ROLL_PHOTOS ? prodPhoto(STICKER_PRINT.black[4], STICKER_PRINT.black[5], i18n.phrase("A roll of clear menu stickers with black print on white backing paper", false), "so-roll-img") : ""}` + "\n    " + `${prodPhoto(STICKER_PRINT.black[1], STICKER_PRINT.black[3], i18n.phrase("A clear QR sticker with black print on a light menu", false), "so-print-img")}` + "\n    <p class=\"small muted\" id=\"so-print-t\">" + `${STICKER_PRINT.black[2]}` + "</p></div>");
}
function bindStickerPicker() {
  const box = document.getElementById("so-print"); if (!box) return;
  const pre = {}; Object.keys(STICKER_PRINT).forEach((c) => { pre[c] = Promise.all((ROLL_PHOTOS ? [1, 4] : [1]).map((k) => { const i = new Image(); i.src = STICKER_PRINT[c][k]; return i.decode ? i.decode().catch(() => {}) : null; })); });
  box.querySelectorAll("button[data-c]").forEach((b) => { b.onclick = () => {
    const c = b.dataset.c; box.dataset.c = c;
    // the photo, pill and line change together, after the photo has decoded (no new words over the old photo)
    Promise.resolve(pre[c]).then(() => { if (box.dataset.c !== c) return;
      box.querySelectorAll("button[data-c]").forEach((x) => { const on = x.dataset.c === c; x.classList.toggle("on", on); x.setAttribute("aria-checked", String(on)); });
      const img = document.getElementById("so-print-img"); img.src = STICKER_PRINT[c][1]; img.closest(".so-photo").dataset.full = STICKER_PRINT[c][3];
      const roll = document.getElementById("so-roll-img");
      if (roll) { roll.src = STICKER_PRINT[c][4]; roll.closest(".so-photo").dataset.full = STICKER_PRINT[c][5]; roll.alt = i18n.phrase("A roll of clear menu stickers with %@ print on white backing paper", false, `${c}`); }
      img.alt = c === "white" ? i18n.phrase("A clear QR sticker with white print on a dark menu", false) : i18n.phrase("A clear QR sticker with black print on a light menu", false);
      document.getElementById("so-print-t").textContent = STICKER_PRINT[c][2]; });
  }; });
}

// "Send to" (owner 30 Nov, eb-venuu-menu): the address on file (api.venue_ship_address: the last order's, else the
// listing's) as a ticked card; "Change" searches Google through find-restaurant (address_suggest / address_details, one
// session per new address, 3+ characters, 300 ms); not a full street address, or Google off: a plain box. The hidden
// #so-a keeps the address the quote and the order use.
const SHIP_OK = /\d+\s+\S+.*,.+,\s*[A-Z]{2}\s+\d{5}(-\d{4})?(,\s*(USA|US|United States))?\s*$/;
async function placesCall(body) {
  const token = await EB.Auth.token();
  const res = await fetch(`${EB.CFG.functionsUrl || EB.CFG.url + "/functions/v1"}/find-restaurant`, { method: "POST",
    headers: { apikey: EB.CFG.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok) throw new Error(j.reason || "error");
  return j;
}
function bindShipTo(vid, changed) {
  const $ = (id) => document.getElementById(id); if (!$("so-edit")) return;
  const a = $("so-a"), card = $("so-card"), edit = $("so-edit"), manual = $("so-manual"), find = $("so-find"), sugs = $("so-sugs");
  let onFile = "", session = null, t = null, seq = 0;
  const set = (v) => { a.value = v; changed(); };
  const show = (mode) => { card.hidden = mode !== "card"; edit.hidden = mode !== "edit"; manual.hidden = mode !== "manual"; $("so-keep").hidden = !onFile; };
  const toCard = (v) => { set(v); $("so-card-t").textContent = v; show("card"); };
  const toManual = (v, partial) => { show("manual"); a.value = v || a.value; $("so-a-hint").hidden = !partial; changed(); a.focus(); };
  const startEdit = () => { session = crypto.randomUUID?.() || String(Date.now()); find.value = ""; sugs.innerHTML = ""; sugs.hidden = true; $("so-google").hidden = true; show("edit"); find.focus(); };
  $("so-change").onclick = startEdit;
  $("so-keep").onclick = () => toCard(onFile);
  $("so-type").onclick = () => toManual("", false);
  $("so-use").onclick = () => { const v = a.value.trim(); if (!SHIP_OK.test(v)) { $("so-msg").innerHTML = note(i18n.phrase("Write it as street, city, state ZIP, like 123 Ocean Ave, Santa Monica, CA 90401.", false)); return; } $("so-msg").innerHTML = ""; toCard(v); };
  find.oninput = () => { clearTimeout(t); const q = find.value.trim(); if (q.length < 3) { sugs.hidden = true; $("so-google").hidden = true; return; }
    t = setTimeout(async () => { const my = ++seq;
      try { const j = await placesCall({ action: "address_suggest", q, session }); if (my !== seq) return;
        const list = j.suggestions || [];
        sugs.innerHTML = list.map((x) => `<li><button type="button" role="option" class="so-sug" data-id="${esc(x.place_id)}"><b>${esc(x.main)}</b><span>${esc(x.secondary || "")}</span></button></li>`).join("");
        sugs.hidden = !list.length; $("so-google").hidden = !list.length;
        sugs.querySelectorAll(".so-sug").forEach((b) => { b.onclick = async () => {
          try { const d = await placesCall({ action: "address_details", place_id: b.dataset.id, session }); session = null;
            const ad = d.address || {}; if (ad.complete && ad.formatted) toCard(ad.formatted); else toManual(ad.formatted || "", true);
          } catch { toManual("", false); } }; });
      } catch { if (my === seq) toManual(find.value.trim(), false); }   // google_off or any error: type it
    }, 300); };
  rpc("venue_ship_address", { p_venue: vid }).then((r) => { const v = typeof r === "string" ? r : r?.address || r?.formatted || "";
    if (v) { onFile = v; toCard(v); } else show("edit"); }).catch(() => show("edit"));
}

// Paid pucks and stickers (0415, the app's VenueQRCodes.swift): a live total from api.supply_quote, then
// api.order_paid_supplies, then the billing function's Stripe page ({action: "supply_checkout", order_id}). Stripe sends
// the owner back to ?tab=codes&order=paid|cancelled. No card details ever touch this page.
function bindPaidOrder(vid, q, prices, freePuck = false) {
  const $ = (id) => document.getElementById(id), msg = $("so-msg"), go = $("so-go"), nx = $("so-next");
  // Two pages, like the app (owner 30 Nov: "2 step pages please so its easy"): what you order, then where it goes and Pay.
  // One form, so Back keeps every choice; step 2 adds a history entry, so the browser's Back returns to step 1 too.
  const step2 = () => !$("so-p2").hidden;
  const showStep = (n) => { $("so-p1").hidden = n !== 1; $("so-p2").hidden = n !== 2; $("so-h").textContent = n === 1 ? i18n.phrase("Order a puck · Step 1 of 2", false) : i18n.phrase("Shipping and payment · Step 2 of 2", false);
    if (n === 2) { const b = n2("so-b"), w = n2("so-w"), r = n2("so-r"), c = $("so-print")?.dataset.c;
      $("so-sum").innerHTML = [b ? pl(b, i18n.phrase("black puck", false)) : "", w ? pl(w, i18n.phrase("white puck", false)) : "", r ? pl(r, i18n.phrase("sticker roll", false)) + (c === "white" ? i18n.phrase(", white print", false) : "") : ""].filter(Boolean).map((t) => `<p class="small">${esc(t)}</p>`).join(""); }
    $("so-h").scrollIntoView({ block: "start" }); };
  const n2 = (id) => Math.max(0, Math.round(+$(id).value || 0));
  nx.onclick = () => { if (nx.disabled) return; showStep(2); history.pushState({ soStep: 2 }, "", location.href); };
  $("so-back").onclick = () => { if (history.state?.soStep === 2) history.back(); else showStep(1); };
  const onPop = () => { if ($("so-p2") && step2()) showStep(1); };
  addEventListener("popstate", onPop); EB.setCleanup?.(() => removeEventListener("popstate", onPop));
  const n = (id) => Math.max(0, Math.round(+$(id).value || 0));
  const WHY = { nothing_ordered: i18n.phrase("Add at least one puck or sticker roll.", false), too_many: i18n.phrase("Up to 50 pucks and 30 sticker rolls at a time.", false), address_required: i18n.phrase("Add the address to send them to.", false),
    zip_required: i18n.phrase("Add the ZIP code to the address.", false), orders_waiting: i18n.phrase("You have 3 orders on the way. Order more once one arrives.", false), not_for_sale: i18n.phrase("Ordering isn't open right now. Try again later.", false),
    price_changed: i18n.phrase("Our prices changed since this order. Start a new order to see the new total.", false), not_awaiting_payment: i18n.phrase("This order is already paid or was replaced by a newer one.", false) };
  const why = (err, fb) => { const k = Object.keys(WHY).find((x) => (err.code || err.message || "").includes(x)); return k ? WHY[k] : fb || errText(err); };
  bindStickerPicker(); bindPhotos();
  if (q.order === "paid") toast(i18n.phrase("Paid. We'll post your order and mark it sent.", false));
  if (q.order === "cancelled") msg.innerHTML = note(i18n.phrase("Payment cancelled. Your order is saved below: tap Pay when you're ready.", false));
  let seq = 0, timer = null, quote = null;
  const empty = () => kv(i18n.phrase("Items", false), "–") + kv(i18n.phrase("Shipping", false), i18n.phrase("Add your ZIP", false)) + kv(`<b>${i18n.ui("Total")}</b>`, "–");
  const refresh = () => { clearTimeout(timer); timer = setTimeout(async () => {
    const my = ++seq, b = n("so-b"), w = n("so-w"), r = n("so-r"), a = $("so-a").value.trim();
    if (!b && !w && !r) { quote = null; $("so-q").innerHTML = empty(); go.disabled = true; go.textContent = i18n.tr("Pay"); nx.disabled = true; nx.textContent = i18n.tr("Next"); return; }
    try {
      // Tax (coordinator, 2 Dec 2026): billing's "supply_quote" adds Stripe's tax to the database's quote (billing v13);
      // an older billing answers an error: then the database's quote, without a tax row (Stripe's page still adds tax).
      let x = await billingCall({ action: "supply_quote", venue_id: vid, black: b, white: w, sheets: r, address: a || null }).catch(() => null);
      if (!x || x.tax_cents == null) x = await rpc("supply_quote", { p_black: b, p_white: w, p_sheets: r, p_address: a || null });
      if (my !== seq) return;
      // founding-price-02: supply_quote shows full price; the founding first puck comes off (just that puck: free shipping, $0)
      if (freePuck && b + w > 0 && x.subtotal_cents != null) {
        const only = b + w === 1 && !r;
        x = { ...x, free_cents: prices.puck_cents, subtotal_cents: x.subtotal_cents - prices.puck_cents, shipping_cents: only ? 0 : x.shipping_cents, tax_cents: only ? 0 : null };
        x.total_cents = x.shipping_cents == null ? null : x.subtotal_cents + x.shipping_cents + (x.tax_cents || 0);
      }
      quote = x; msg.innerHTML = "";
      $("so-q").innerHTML = (x.free_cents ? kv(i18n.phrase("First puck", false), i18n.phrase("Free for founding partners", false)) : "") + kv(i18n.phrase("Items", false), usd(x.subtotal_cents)) + kv(i18n.phrase("Shipping", false), x.shipping_cents == null ? i18n.phrase("Add your ZIP", false) : x.shipping_cents === 0 ? i18n.phrase("Free", false) : usd(x.shipping_cents)) + (x.tax_cents == null ? "" : kv(i18n.phrase("Tax", false), i18n.money(x.tax_cents, "USD"))) + kv(`<b>${i18n.ui("Total")}</b>`, `<b>${x.total_cents == null ? "–" : usd(x.total_cents)}</b>`);
      go.disabled = x.total_cents == null; go.textContent = x.total_cents == null ? i18n.tr("Pay") : x.total_cents === 0 ? i18n.phrase("Order my free puck", false) : i18n.phrase("Pay %@", false, `${usd(x.total_cents)}`);
      nx.disabled = !(x.subtotal_cents > 0 || x.free_cents); nx.textContent = x.subtotal_cents > 0 ? i18n.phrase("Next · %@", false, `${usd(x.subtotal_cents)}`) : x.free_cents ? i18n.phrase("Next · Free", false) : i18n.tr("Next");
    } catch (err) { if (my !== seq) return; quote = null; go.disabled = true; go.textContent = i18n.tr("Pay"); nx.disabled = true; nx.textContent = i18n.tr("Next"); (step2() ? msg : $("so-msg1")).innerHTML = note(why(err)); }
  }, 300); };
  ["so-b", "so-w", "so-r", "so-a"].forEach((id) => $(id).addEventListener("input", refresh));
  bindShipTo(vid, refresh);
  const checkout = async (orderId, btn) => {
    btn.disabled = true; const was = btn.textContent; btn.textContent = i18n.phrase("Opening the payment page…", false);
    try { const r = await billingCall({ action: "supply_checkout", order_id: orderId });
      if (r && r.url) { addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); }, { once: true }); location.assign(r.url); return; } throw new EB.ApiError("no_url", i18n.phrase("The payment page didn't open. Try again.", false)); }
    catch (err) { btn.disabled = false; btn.textContent = was; msg.innerHTML = note(why(err, i18n.phrase("The payment page didn't open. Check your internet and try again.", false))); }
  };
  $("so").onsubmit = async (e) => {
    e.preventDefault(); if (!step2()) { nx.click(); return; }   // Enter on step 1 = Next
    if (!quote || quote.total_cents == null) return;
    if (!SHIP_OK.test($("so-a").value.trim())) { msg.innerHTML = note(i18n.phrase("Write it as street, city, state ZIP, like 123 Ocean Ave, Santa Monica, CA 90401.", false)); return; }
    go.disabled = true;
    try {
      const args = { p_venue: vid, p_black: n("so-b"), p_white: n("so-w"), p_sheets: n("so-r"), p_address: $("so-a").value.trim(), p_note: $("so-n").value.trim() || null };
      const pc = $("so-print")?.dataset.c; if (pc && args.p_sheets > 0) args.p_sticker_color = pc;
      // founding-price-02: just the founding free puck = api.founding_free_puck ($0, 'requested', no Stripe)
      const free1 = freePuck && args.p_black + args.p_white === 1 && !args.p_sheets && !args.p_note;
      const o = free1 ? await rpc("founding_free_puck", { p_venue: vid, p_address: args.p_address, p_color: args.p_black ? "black" : "white" })
        : await rpc("order_paid_supplies", args);
      if (o && o.status === "requested" && !(o.total_cents > 0)) { toast(i18n.phrase("Ordered. Your first puck is free. We'll post it and mark it sent.", false)); return viewCodes(vid, q); }
      await checkout(o.id, go);
    } catch (err) { go.disabled = false; msg.innerHTML = note(why(err)); }
  };
  document.querySelectorAll(".so-pay").forEach((b) => { b.onclick = () => checkout(b.dataset.id, b); });
}

/* ───────────────────────────── Monthly statement ───────────────────────────── */
const LINE_KIND = { ad: i18n.phrase("Ads", false), credit: i18n.phrase("Venuu cash", false), offer: i18n.phrase("Reward credits", false), ad_offset: i18n.phrase("Venuu cash, off your ads", false) };
async function viewStatement(vid, q) {
  setTitle(i18n.phrase("Statement", false));
  const back = [`#/biz/v/${vid}?tab=billing`, i18n.phrase("Billing", false)];
  // owner-conflicts-03: the side menu marks Statement, not Billing
  loadingFrame(vid, "statement", i18n.phrase("Statement", false), { back });
  const m = /^\d{4}-\d{2}-01$/.test(q.month || "") ? q.month : null;
  let s, venue;
  try { [s, venue] = await Promise.all([rpc("statement", { p_venue: vid, p_month: m }), venueInfo(vid)]); }
  // owner-conflicts-03: the side menu marks Statement, not Billing
  catch (e) { return failFrame(vid, "statement", i18n.phrase("Statement", false), e); }
  const mo = s.month || m || "";
  const step = (k) => { const d = new Date(mo + "T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() + k, 1); return d.toISOString().slice(0, 10); };
  const mName = mo ? new Date(mo + "T12:00:00Z").toLocaleDateString(i18n.locale, { month: "long", year: "numeric", timeZone: "UTC" }) : i18n.phrase("This month", false);
  const stTxt = { open: i18n.phrase("This month so far", false), closed: i18n.phrase("Final", false), upcoming: i18n.phrase("Not started", false) }[s.status] || "";
  const lines = s.lines || [];
  const nav = mo ? ("<div class=\"pt-daynav\"><a class=\"pt-round\" href=\"#/biz/v/" + `${vid}` + "?tab=statement&month=" + `${step(-1)}` + "\" aria-label=\"" + i18n.phrase("Month before", true) + "\">" + `${pic("back")}` + "</a><b>" + `${esc(mName)}` + "</b>" + `${s.status !== "open" ? ("<a class=\"pt-round\" href=\"#/biz/v/" + `${vid}` + "?tab=statement&month=" + `${step(1)}` + "\" aria-label=\"" + i18n.phrase("Next month", true) + "\">" + `${pic("next")}` + "</a>") : ""}` + "</div>") : "";
  // owner-conflicts-03: listing is free; the Bill tile shows only when there is something to pay
  const body = `
    ${tiles([...(s.bill_cents > 0 ? [[i18n.phrase("Bill", false), "card", money(s.bill_cents), "", stTxt, ""]] : []),
      [i18n.phrase("Ads", false), "bars", money(s.spend_cents), "", s.budget_cents ? i18n.phrase("of %@ budget", false, `${money(s.budget_cents)}`) : i18n.phrase("no ad budget", false), ""],
      [i18n.phrase("Reward credits", false), "tag", money(s.offers_funded_cents), "", i18n.phrase("paid to guests as credit", false), ""]])}
    ${darkCard(mName, lines.length ? lines.map((l) => `<div class="pt-row pt-line"><div class="pt-mc"><b>${esc(l.label || LINE_KIND[l.kind] || cap(l.kind))}</b><span>${esc(LINE_KIND[l.kind] || cap(l.kind))} · ${esc(short(l.date))}</span></div><div class="pt-c pt-r">${l.cents < 0 ? "−" : ""}${money(Math.abs(l.cents || 0))}</div></div>`).join("")
        + ("<div class=\"pt-row pt-line pt-total\"><div class=\"pt-mc\"><b>" + i18n.phrase("Bill", true) + "</b></div><div class=\"pt-c pt-r\"><b>" + `${money(s.bill_cents)}` + "</b></div></div>")
        : ("<p class=\"pt-none\">" + i18n.phrase("Nothing on this statement%@.", true, `${s.status === "open" ? " yet" : ""}`) + "</p>"),
      { right: `<span class="pt-note0">${esc(stTxt)}${s.payment_status ? ` · ${esc(cap(s.payment_status))}` : ""}</span>`, foot: i18n.phrase("This statement covers ads and reward credits.", false) })}`;
  // owner-conflicts-03: the side menu marks Statement, not Billing
  showPortal(venue, "statement", i18n.phrase("Statement", false), body, { back, extra: nav });
}
