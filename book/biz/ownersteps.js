// web-ownersteps31 (30 Dec 2026): one address for one thing a restaurant still has to do: #/biz/v/<id>?open=terms, ?open=timezone, ?open=pin.
// The app's buttons and the website's own error notes lead here. What only Early Bird can do says so, with the way to reach us: no button the server would refuse.
import i18n from "../language.js?v=global22";
import { page as bizPage, back, claimFor, errNote, myClaims, note } from "./biz.js?v=global22";
import { pinSheet, termsGate, termsHref } from "./onboarding.js?v=global22";
import { timezoneSheet } from "./timezone.js?v=global22";
const { rpc, esc, setTitle } = window.EB;
const H = (s, ...a) => i18n.phrase(s, true, ...a), T = (s, ...a) => i18n.phrase(s, false, ...a);
export const STEPS = ["terms", "timezone", "pin"];
export default async function viewStep(venueId, q) {
  const k = q.open, here = location.hash, title = { terms: T("Restaurant Terms"), timezone: T("Your time zone"), pin: T("Your pin on the map") }[k], V = encodeURIComponent(venueId);
  setTitle(title);
  const draw = (name, body, home) => { if (location.hash !== here) return false; bizPage(`${back(home, i18n.ui("Back"))}<div class="lp"><h1>${esc(title)}</h1>${name ? `<p class="small muted" style="margin-top:4px">${esc(name)}</p>` : ""}<div id="os-body" style="display:grid;gap:18px;margin-top:18px">${body}</div></div>`); return true; };
  if (!draw("", `<p class="loading">${i18n.ui("Loading…")}</p>`, "#/biz")) return;
  let ls, prof;
  try { [ls, prof] = await Promise.all([rpc("listing_status", { p_venue: venueId }), rpc("venue_profile", { p_venue: venueId })]); }
  catch (e) { draw("", errNote(e), "#/biz"); return; }
  const home = ls.live || ls.status === "approved" ? `#/biz/v/${V}` : `#/biz/ready/${V}`, name = ls.venue_name || prof?.name || "", need = (b) => (ls.blockers || []).includes(b);
  const ok = (t) => draw(name, `${note(t, "ok")}<a class="btn lg block" href="${home}">${i18n.ui("Done")}</a>`, home);
  // the tap that opens the box; it also opens by itself the first time
  const ask = (line, btn, open) => {
    if (!draw(name, `<p>${esc(line)}</p><button class="btn lg block" type="button" id="os-go">${esc(btn)}</button>`, home)) return;
    const b = document.getElementById("os-go"), go = async () => { b.disabled = true; try { if (await open()) viewStep(venueId, q); } finally { b.disabled = false; } }; b.onclick = go; go();
  };
  const us = (line) => draw(name, `<p>${esc(line)}</p><a class="btn lg block" href="/support.html">${H("Contact Early Bird")}</a>`, home);
  if (k === "terms") {
    const t = (ls.checklist || []).find((c) => c.key === "terms");
    if (t ? t.done : !need("terms_required") && !need("terms_update_required")) { draw(name, `${note(T("You've accepted the Restaurant Terms."), "ok")}<p><a class="link" href="${esc(termsHref(ls.pledge?.terms_url))}" target="_blank" rel="noopener">${H("Read the Restaurant Terms")}</a></p><a class="btn lg block" href="${home}">${i18n.ui("Done")}</a>`, home); return; }
    // the same two sources as the Terms box: this person's claim, else restaurant_pricing. Can't tell: the owner's words, and the box or the server says who may accept
    let boss = true; try { const c = claimFor(await myClaims(), venueId); boss = c?.role ? c.role !== "manager" : (await rpc("restaurant_pricing", { p_venue: venueId })).can_manage !== false; } catch { boss = true; }
    if (!boss) { draw(name, `<p>${H("The restaurant's owner has to accept the Restaurant Terms, so your offers can go live. Please ask them to sign in and do it here.")}</p><a class="btn lg block" href="${esc(termsHref(ls.pledge?.terms_url))}" target="_blank" rel="noopener">${H("Read the Terms")}</a>`, home); return; }
    return ask(T("Accept the Restaurant Terms, so your offers can go live. Only the restaurant's owner can accept them."), T("Read and accept the Terms"), () => termsGate(venueId, { force: true }));
  }
  const own = ls.venue_status === "draft";   // the server's own rule (set_venue_timezone, set_venue_location): after that only Early Bird changes them
  if (k === "timezone") {
    // web-ownersteps32: the blocker comes only for a draft with a pin, so the server is asked itself; timezone null = not known
    let z; try { z = await rpc("venue_timezone", { p_venue: venueId }); } catch (e) { draw(name, errNote(e), home); return; }
    if (z?.timezone && !z.needed) return ok(T("Your time zone is set."));
    if (own && !z?.needed && need("location_needed")) return ask(T("First put a pin on your door on the map. Then we can check your time zone."), T("Put the pin on the map"), () => pinSheet(venueId, prof?.address || ""));
    return own && z?.needed ? ask(T("Choose your time zone, so your offers run at the right hours."), T("Choose your time zone"), () => timezoneSheet(venueId))
      : us(T("We're not sure of your restaurant's time zone. Contact us, tell us your city, and we'll set it for you."));
  }
  if (own && !need("location_needed")) return ok(T("Your pin is on the map."));
  return own ? ask(T("Put a pin on your door on the map, so guests can find you."), T("Put the pin on the map"), () => pinSheet(venueId, prof?.address || ""))
    : us(T("Contact us to put your restaurant's pin on the map or move it. We'll do it for you."));
}
