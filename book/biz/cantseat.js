// web-cantseat01: a restaurant cancels ONE coming booking. The same steps and words as the app (restocancel01).
// Owner, 28 Dec 2026: "I don't want the cancel to be easy for restaurants." So: a quiet line, call the guest first, then why and what
// happened in their own words, then press and hold. Harder, never impossible.
// Server: 1736 version 3 (review/2026-12-28-restocancel1736v3/CONTRACT.md). A server without it, or with its switch off: no line at all.
import i18n from "../language.js?v=global10";
import { note } from "./biz.js?v=global10";
const { rpc, esc, toast, time12 } = window.EB;
const t = (k, ...v) => i18n.phrase(k, false, ...v), h = (k, ...v) => esc(t(k, ...v));
const LEAST = 15, MOST = 200, HOLD = 2000;   // the server's own two limits; two seconds, as in the app
const REASONS = [["full", "We're full"], ["closed", "We're closed"], ["event", "Private event"], ["other", "Something else"]];

/** Counted as the server counts it: no spaces at the ends, several in a row are one. */
export const clean = (s) => String(s || "").trim().replace(/\s+/g, " ");
export const ready = (why, words) => !!why && [...clean(words)].length >= LEAST;
/** What the guest gets back, only as far as the server says it for this booking. */
export const backWords = (gets) => {
  const g = Array.isArray(gets) ? [...new Set(gets)].sort().join() : null;
  return g === "credit" ? t("They get the full service fee back as credit.") : g === "card" ? t("They get the full service fee back on their card.")
    : g === "card,credit" ? t("They get the full service fee back, part as credit and part on their card.") : g === "pass" ? t("They get their free booking back.")
    : g === "" ? t("They paid no service fee.") : t("They get everything back.");
};
const problem = (e) => {
  const raw = `${e?.code || ""} ${e?.message || ""}`;
  const k = [["not_signed_in", "Please sign in again."], ["signed_out", "Please sign in again."], ["admin_step_up_required", "Confirm your admin sign-in first."],
    ["restaurant_cancel_off", "Cancelling is off right now."], ["not_confirmed", "This booking has changed, so it can't be cancelled."], ["not_found", "This booking has changed, so it can't be cancelled."],
    ["started", "The booking's time has come, so it can't be cancelled."], ["not_allowed", "Only an owner or manager can cancel a booking."],
    ["note_needed", "Please write a little more about what happened."]].find(([c]) => raw.includes(c));
  return t(k ? k[1] : "Couldn't cancel this booking. Check your internet and try again.");
};
/** Only a number the server gives this restaurant for this booking. */
export const phoneOf = (b) => { const p = b?.contact_shared === true ? String(b.contact?.phone || "") : "", d = p.replace(/[^\d+]/g, ""); return d.length >= 7 ? { tel: d, show: p } : null; };

const CSS = `.cs-l{grid-column:1/-1;justify-self:center;min-height:44px;padding:0 14px;margin:4px 0 -12px;border:0;background:none;font:500 14px var(--sans);color:var(--muted);cursor:pointer}
.cs-l:disabled{opacity:.5}.tb-r.ask .cs-l{display:none}
.tb-c.cs{display:block;padding:20px;scroll-margin:76px 0 16px}.cs h3{font:700 22px/1.2 var(--sans)!important;text-transform:none!important;letter-spacing:0!important;margin:0;outline:none}.cs h4{font:600 16px/1.3 var(--sans)!important;text-transform:none!important;letter-spacing:0!important;margin:20px 0 10px}
.cs p{margin:6px 0 0;font-size:16px;line-height:1.4;color:var(--ink)}.cs p.cs-m{color:var(--muted)}.cs ul{list-style:none;margin:14px 0 0;padding:0 16px;background:var(--card);border-radius:14px}
.cs li{padding:12px 0;font-size:16px;line-height:1.4}.cs li+li{border-top:1px solid var(--line)}
.cs-w{display:flex;flex-wrap:wrap;gap:8px}.cs-w button{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:600 15px var(--sans);cursor:pointer}
.cs-w button[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:#fff}
.cs textarea{display:block;box-sizing:border-box;width:100%;min-height:96px;padding:12px 14px;border:1px solid var(--line);border-radius:14px;background:var(--card);color:var(--ink);font:400 16px/1.4 var(--sans);resize:vertical}
.cs .cs-f{font-size:14px;color:var(--muted)}
.cs-b{display:flex;flex-direction:column;align-items:stretch;gap:10px;max-width:440px;margin-top:20px}.pt-app .cs-b .btn{display:flex;width:100%;min-height:54px;font-size:17px;padding:0 18px;white-space:normal}
.cs-b .cs-q{min-height:44px;border:0;background:none;font:500 14px var(--sans);color:var(--muted);cursor:pointer}
.cs-b a.btn{flex-wrap:wrap;gap:0 10px;padding:8px 18px!important}.cs-b a.btn b,.cs-b a.btn bdi{display:inline;font-size:inherit;font-weight:inherit;white-space:nowrap}
.cs-h{position:relative;overflow:hidden;min-height:54px;padding:0 18px;border-radius:12px;border:1.5px solid var(--red);background:var(--card);color:var(--red);font:600 17px var(--sans);cursor:pointer;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.cs-h:disabled{border-color:var(--line);color:var(--muted);cursor:default}.cs-h i{position:absolute;inset:0;background:var(--red);opacity:.28;transform:scaleX(0);transform-origin:0 50%}
[dir=rtl] .cs-h i{transform-origin:100% 50%}.cs-h.on i{transform:scaleX(1);transition:transform ${HOLD}ms linear}.tb-c.cs .cs-h span{position:relative;color:inherit;font-size:inherit}
.cs-k{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.cs-b .cs-k:focus{position:static;width:auto;height:auto;clip-path:none}
.cs :focus-visible,.cs-l:focus-visible{outline:3px solid var(--ink);outline-offset:2px}.cs h3:focus-visible{outline:none}
@media (max-width:359px){.tb-c.cs{padding:16px 12px}.cs-w button{padding:0 12px}}`;

/** Called after the Bookings tab is drawn. list = its bookings, date = its day. */
export async function cantSeat({ vid, list, date, onDay, dayName, back, reload }) {
  const rowOf = (b) => document.querySelector(`.tb-card .tb-r[data-id="${CSS_escape(b.id)}"]`);
  const coming = list.filter((b) => b.status === "confirmed" && ["upcoming", "check_in_open"].includes(b.phase)), rows = new Map(coming.map((b) => [b, rowOf(b)]));
  if (!coming.length) return;
  const checkOf = (b) => rpc("restaurant_cancel_check", { p_venue: vid, p_booking: b.id });
  // The restaurant's own list says who can be cancelled (can_cancel), and gives the phone number where the guest shares it.
  const suite = await rpc("owner_suite", { p_venue: vid, p_days: onDay ? 14 : 1 }).catch(() => null), day = suite?.days?.find((x) => x.date === date);
  const own = new Map((day?.bookings || []).map((b) => [String(b.id), b]));
  // That list ends 13 days ahead; guests can book one day further. For that day each booking is asked for by itself.
  const can = day || !suite ? coming.filter((b) => own.get(String(b.id))?.can_cancel === true)
    : (await Promise.all(coming.map((b) => checkOf(b).then((c) => (c?.can === true ? b : null), () => null)))).filter(Boolean);
  if (!can.length) return;
  if (!document.getElementById("css-cantseat")) { const s = document.createElement("style"); s.id = "css-cantseat"; s.textContent = CSS; document.head.appendChild(s); }
  const when = (b) => `${date === suite?.today ? t("Today") : dayName(date)}, ${time12(b.time)}`;
  can.forEach((b) => {
    const row = rows.get(b); if (!row?.isConnected) return;   // another screen by now
    row.insertAdjacentHTML("beforeend", `<button type="button" class="cs-l">${h("Can't seat this guest?")}</button>`);
    const line = row.lastElementChild;
    line.onclick = async () => {
      line.disabled = true; let c;
      try { c = await checkOf(b); } catch (e) { toast(problem(e)); return; } finally { line.disabled = false; }
      if (c?.can !== true) { toast(t("This booking can't be cancelled here.")); return reload(); }
      if (row.isConnected) open(b, row, line, c);
    };
  });

  function open(b, row, line, check) {
    const name = row.getAttribute("aria-label"), phone = phoneOf(own.get(String(b.id))), n = b.diners;
    const who = `<p>${esc([name, when(b), n === 1 ? t("%@ guest", `${n}`) : t("%@ guests", `${n}`)].join(" · "))}</p>`;
    const S = { why: null, words: "" }; let box;
    const draw = (title, html) => {
      back(); row.classList.add("ask");
      row.insertAdjacentHTML("beforeend", `<div class="tb-c cs" role="group" aria-label="${esc(title)}"><h3 tabindex="-1">${esc(title)}</h3>${html}</div>`);
      box = row.lastElementChild; box.querySelectorAll(".cs-keep").forEach((x) => { x.onclick = keep; });
      box.querySelector("h3").focus({ preventScroll: true }); box.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: box.offsetHeight > innerHeight - 110 ? "start" : "nearest" });
    };
    const keep = () => { back(); line.focus(); };
    const KEEP = `<button type="button" class="btn cs-keep">${h("Keep the booking")}</button>`;
    const CALL = phone ? `<a class="btn" href="tel:${esc(phone.tel)}"><b>${h("Call the guest")}</b><bdi>${esc(phone.show)}</bdi></a>` : "";
    const first = () => {
      draw(t("Can't seat this guest?"), `${who}<p class="cs-m">${phone ? h("Call them first. Maybe you can still work it out.") : h("Can you still find them a table?")}</p>
        <div class="cs-b">${CALL}${KEEP}<button type="button" class="cs-q">${h("Cancel the booking")}</button></div>`);
      box.querySelector(".cs-q").onclick = () => form();
    };
    const form = (err) => {
      draw(t("Cancel the booking"), `${who}<ul><li>${h("They are counting on this table.")}</li><li>${h("We tell the guest right away.")} ${esc(backWords(check.gets))}</li><li>${h("Early Bird sees every cancellation.")}</li></ul>
        <h4 id="cs-why">${h("Why?")}</h4><div class="cs-w" role="group" aria-labelledby="cs-why">${REASONS.map(([k, w]) => `<button type="button" data-w="${k}" aria-pressed="${S.why === k}">${h(w)}</button>`).join("")}</div>
        <h4><label for="cs-t">${h("What happened?")}</label></h4><textarea id="cs-t" maxlength="${MOST}" aria-describedby="cs-f" placeholder="${h("In your own words")}">${esc(S.words)}</textarea><p class="cs-f" id="cs-f" aria-live="polite"></p>
        <div class="cs-e">${note(err)}</div>
        <div class="cs-b">${KEEP}<button type="button" class="cs-h"><i></i><span>${h("Press and hold to cancel")}</span></button><button type="button" class="cs-q cs-k">${h("Cancel without holding")}</button></div>`);
      const hold = box.querySelector(".cs-h"), word = hold.querySelector("span"), other = box.querySelector(".cs-k"), text = box.querySelector("textarea"), foot = box.querySelector("#cs-f");
      const look = () => { const ok = ready(S.why, S.words); hold.disabled = other.disabled = !ok; if (!ok) stop();
        const f = S.words && [...clean(S.words)].length < LEAST ? t("Please write a little more.") : t("Only Early Bird can see this. The guest doesn't."); if (foot.textContent !== f) foot.textContent = f; };
      box.querySelectorAll("[data-w]").forEach((x) => { x.onclick = () => { S.why = x.dataset.w; box.querySelectorAll("[data-w]").forEach((y) => y.setAttribute("aria-pressed", String(y === x))); look(); }; });
      text.oninput = () => { S.words = text.value; look(); };
      // Press and hold with a finger or the mouse. Letting go early, sliding away or scrolling stops it.
      let timer = 0, at = null;
      const stop = () => { clearTimeout(timer); timer = 0; at = null; hold.classList.remove("on"); word.textContent = t("Press and hold to cancel"); };
      hold.onpointerdown = (e) => { if (e.button || !e.isPrimary || hold.disabled) return; stop(); at = [e.clientX, e.clientY]; hold.classList.add("on"); word.textContent = t("Keep holding"); document.addEventListener("visibilitychange", stop, { once: true });
        timer = setTimeout(() => { stop(); if (hold.isConnected) send(); }, HOLD); };
      hold.onpointermove = (e) => { if (at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 40) stop(); };
      hold.onpointerup = hold.onpointercancel = hold.onpointerleave = hold.onblur = stop; hold.oncontextmenu = (e) => e.preventDefault();
      // Keyboard and screen readers can't hold: one more clear question instead.
      hold.onclick = (e) => { if (e.detail === 0) sure(); };
      other.onclick = () => sure();
      look();
    };
    const sure = () => {
      if (!ready(S.why, S.words)) return;
      draw(t("Cancel the booking?"), `${who}<div class="cs-b">${KEEP}<button type="button" class="cs-h cs-yes"><span>${h("Yes, cancel it")}</span></button></div>`);
      box.querySelector(".cs-yes").onclick = send;
    };
    let busy = false;
    const send = async () => {
      if (busy || !ready(S.why, S.words)) return; busy = true;
      const mine = box; mine.querySelectorAll("button,textarea").forEach((x) => { x.disabled = true; }); mine.setAttribute("aria-busy", "true");
      try {
        const r = await rpc("restaurant_cancel_booking", { p_venue: vid, p_booking: b.id, p_reason: S.why, p_note: [...clean(S.words)].slice(0, MOST).join("") });
        if (r?.ok !== true) throw new Error("no_answer");
        if (r.guest_told === false && mine.isConnected) {
          draw(t("Cancelled"), `<p>${h("We couldn't write to %@, so please call them.", name)}</p><div class="cs-b">${CALL}<button type="button" class="btn line cs-ok">${h("OK")}</button></div>`);
          box.querySelector(".cs-ok").onclick = reload; return;
        }
        toast(r.guest_told === false ? t("We couldn't write to %@, so please call them.", name) : r.already === true ? t("This booking is cancelled.") : t("Cancelled. The guest has been told."));
        if (row.isConnected) reload();
      } catch (e) { busy = false; if (mine.isConnected) { form(problem(e)); box.querySelector(".cs-e").scrollIntoView({ block: "nearest" }); } else toast(problem(e)); }
    };
    first();
  }
}
const CSS_escape = (s) => window.CSS.escape(String(s));
