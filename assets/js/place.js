/* web-counteurope01 (1 Jan 2027, coordinator 3; rule from eb-privacy): one answer for the page's three counters, visit.js, ev.js and PostHog (ph.js):
   may this page count? Not in Europe and the UK, and not when the country isn't known. Nothing is counted or kept for counting before the answer.
   The country: two letters from our own site's /cdn-cgi/trace, which Cloudflare answers. Asked once per visit (this tab); only yes or no is remembered, never the country.
   The counters put themselves in window.ebPlaceQ and load this file; the page never waits for it. Doesn't load, or no answer = nothing runs.
   The restaurant form asks our server itself and starts the counters only after its yes (or "Agree" in Europe): window.ebCounting. That answer is taken over, for that page only.
   EUROPE is the same list as in the server function form-check: change both together. */
(function () {
  "use strict";
  var EUROPE = " AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH GB GI JE GG IM AD MC SM VA AL BA ME MK RS XK MD UA BY RU AX FO GL SJ GP MQ GF RE YT MF BL PM WF PF NC TF AW CW SX BQ AI BM VG KY FK MS PN SH TC GS IO ";
  var W = window, K = "eb.web.place", wait = W.ebPlaceQ || [], n = navigator;
  function run(f) { try { f(); } catch (e) {} }
  function answer(yes) {
    W.ebPlaceQ = { push: function (f) { if (yes) run(f); } };
    if (yes) for (var i = 0; i < wait.length; i++) run(wait[i]);
  }
  function europe() {   // what was kept for counting goes, as with the browser signals. The device id stays: booking uses it
    ["eb.web.plink", "eb.web.first", "eb.web.last"].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    answer(false);
  }
  try {
    // off or asked not to: the counters stop by themselves, so the country isn't asked either
    if (localStorage.getItem("eb.web.off") === "1" || n.doNotTrack === "1" || n.doNotTrack === "yes" || W.doNotTrack === "1" || n.msDoNotTrack === "1" || n.globalPrivacyControl === true) return answer(false);
  } catch (e) { return answer(false); }
  if (W.ebCounting) return answer(true);
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return answer(true);   // local tests: there is no Cloudflare, and the counters have their own local switches
  var kept = null; try { kept = sessionStorage.getItem(K); } catch (e) {}
  if (kept === "yes") return answer(true);
  if (kept === "no") return europe();
  try {
    fetch("/cdn-cgi/trace", { cache: "no-store", credentials: "omit" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (t) {
      var m = /^loc=([A-Z]{2})$/m.exec(t), c = m ? m[1] : "";
      if (!c || c === "XX") return answer(false);   // not known: nothing remembered, the next page asks again
      var yes = EUROPE.indexOf(" " + c + " ") < 0;
      try { sessionStorage.setItem(K, yes ? "yes" : "no"); } catch (e) {}
      if (yes) answer(true); else europe();
    }).catch(function () { answer(false); });
  } catch (e) { answer(false); }
})();
