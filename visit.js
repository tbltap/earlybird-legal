// Counts one website visit for Early Bird's own admin Traffic screen (backend 0206, api.visit).
// What is sent: the browser's random Early Bird id (the same `eb.web.device` the web booking uses), "web", a coarse
// platform (ios / android / desktop), the referring site's address (the server keeps the host only, e.g.
// l.instagram.com) and which part of the site (/, /book, /restaurants, /v). No cookies, no IP kept, no third parties.
// One count per browser per 30 minutes; a page reached through a /go/ link isn't counted again (the link tap was).
// The landing page with its query (0316): the server keeps only src, utm_*, l, meal and diners from it. A link tagged
// ?src=… (a story or post) always counts, even within the 30 minutes; the server counts the same tag once per 30 minutes.
(function () {
  try { if (localStorage.getItem("eb.web.off") === "1") return; } catch (e) {}   // web-planchat17: turned off on the Privacy page
  // web-visitquiet01: Do Not Track or Global Privacy Control (same check as ev.js): no visit line, no person-link notes, no first touch,
  // and what this browser kept for them goes. The device id stays: booking uses it.
  var quiet = false;
  try {
    var n = navigator;
    quiet = n.doNotTrack === "1" || n.doNotTrack === "yes" || window.doNotTrack === "1" || n.msDoNotTrack === "1" || n.globalPrivacyControl === true;
  } catch (e) { quiet = true; }
  if (quiet) {
    window.ebQuiet = true;
    window.ebFirstSrc = function (fallback) { return fallback || null; };
    ["eb.web.plink", "eb.web.first", "eb.web.last"].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    return;
  }
  var HERE = location.pathname + location.search;   // the address as it was opened
  (function (main) {   // web-counteurope01: waits for place.js (may this page count? not in Europe and the UK, not when the country isn't known)
    var W = window; (W.ebPlaceQ = W.ebPlaceQ || []).push(main); if (W.ebPlaceAsked) return; W.ebPlaceAsked = true;
    var s = document.createElement("script"); s.src = "/assets/js/place.js?v=20270101eu2"; (document.head || document.body).appendChild(s);
  })(function () {
  (function () {
  // funnel-utm-01: first touch. A visit tagged from outside (?src= that isn't one of our own page tags, or ?utm_source=)
  // is kept in this browser (eb.web.first, 30 days; eb.web.last = newest), so a sign-up on a later page can say where the
  // visitor first came from (window.ebFirstSrc). Runs on test hosts too; nothing is sent from here.
  try {
    var q0 = new URLSearchParams((sessionStorage.getItem("eb.web.landing") || HERE).split("?")[1] || "");
    var cl = function (s) { return String(s || "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40); };
    var tag = { src: cl(q0.get("src")), utm_source: cl(q0.get("utm_source")), utm_medium: cl(q0.get("utm_medium")),
                utm_campaign: cl(q0.get("utm_campaign")), utm_content: cl(q0.get("utm_content")) };
    var internal = /^(home|find|waitlist|share_tap|direct)$/;
    if ((tag.src && !internal.test(tag.src)) || tag.utm_source) {
      tag.landing = location.pathname.slice(0, 80); tag.at = Date.now();
      var f0 = JSON.parse(localStorage.getItem("eb.web.first") || "null");
      if (!f0 || Date.now() - f0.at > 30 * 864e5) localStorage.setItem("eb.web.first", JSON.stringify(tag));
      localStorage.setItem("eb.web.last", JSON.stringify(tag));
    }
  } catch (e) { /* private mode: no first touch */ }
  window.ebFirstSrc = function (fallback) {   // the source to send with a sign-up
    try {
      var f = JSON.parse(localStorage.getItem("eb.web.first") || "null");
      if (f) return (f.src && !/^(home|find|waitlist|share_tap|direct)$/.test(f.src) ? f.src
                     : (f.utm_source + (f.utm_medium ? "-" + f.utm_medium : ""))).slice(0, 60) || fallback || null;
    } catch (e) {}
    return fallback || null;
  };
  try {
    if (!/(^|\.)eatearlybird\.com$/.test(location.hostname)) return;            // live site only, not local tests
    // The home page forwards to /book/ at once and leaves the original referrer here (index.html).
    var kept = sessionStorage.getItem("eb.web.ref");
    if (kept !== null) sessionStorage.removeItem("eb.web.ref");
    var ref = kept !== null ? kept : (document.referrer || "");
    var own = /^https?:\/\/([^\/]*\.)?eatearlybird\.com(\/|$)/i;
    if (own.test(ref) && /^https?:\/\/[^\/]+\/go\//i.test(ref)) return;    // came through one of our /go/ links: counted there
    if (own.test(ref)) ref = "";                                                   // our own pages: no outside referrer
    var landing = sessionStorage.getItem("eb.web.landing");
    if (landing !== null) sessionStorage.removeItem("eb.web.landing");
    landing = (landing || HERE).slice(0, 500);
    var tagged = /[?&](src|utm_[a-z]+)=/i.test(landing);
    var last = Number(sessionStorage.getItem("eb.web.visit") || 0);
    if (!tagged && Date.now() - last < 30 * 60 * 1000) return;
    var id = localStorage.getItem("eb.web.device");
    if (!id) {
      id = (function () { var c = window.crypto; if (c && c.randomUUID) return c.randomUUID(); if (c && c.getRandomValues) { var b = c.getRandomValues(new Uint8Array(16)), h = ""; b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; for (var i = 0; i < 16; i++) { h += (b[i] + 256).toString(16).slice(1); if (i === 3 || i === 5 || i === 7 || i === 9) h += "-"; } return h; } return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, function () { return ((Math.random() * 16) | 0).toString(16); }); })().toLowerCase();
      localStorage.setItem("eb.web.device", id);
    }
    var ua = navigator.userAgent || "";
    var platform = /iPhone|iPad|iPod/.test(ua) ? "ios" : /Android/.test(ua) ? "android" : /Mobi/.test(ua) ? "other" : "desktop";
    var p = landing.split("?")[0];
    var path = p === "/" || p === "/index.html" ? "/" : p.indexOf("/book") === 0 ? "/book"
             : p.indexOf("/restaurants") === 0 ? "/restaurants" : p.indexOf("/v/") === 0 ? "/v" : "other";
    var KEY = "sb_publishable_TW9FPHv3ijsOZx4QPTIsdA_hSWFafW4";
    sessionStorage.setItem("eb.web.visit", String(Date.now()));
    fetch("https://xopcdblqmmrvyocqomqz.supabase.co/rest/v1/rpc/visit", {
      method: "POST", keepalive: true,
      headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json", "Content-Profile": "api", "Accept-Profile": "api" },
      body: JSON.stringify({ p_device: id, p_surface: "web", p_platform: platform, p_referrer: ref.slice(0, 300), p_path: path, p_landing: landing })
    }).catch(function () {});
  } catch (e) { /* private mode or old browser: no count */ }
})();
// person-links-01 (owner 18 Dec 2026: "A LINK TO KNOW IF A SPECIFIC PERSON VIEWED IT"): after a person link
// (eatearlybird.com/go/<code>, made on #/people), each page this browser opens in the next 7 days is noted for that link:
// the page's path only, with the same random device id. Not for any other link (the server says stop and we forget it).
(function () {
  try { if (localStorage.getItem("eb.web.off") === "1") return; } catch (e) {}   // web-planchat17: turned off on the Privacy page
  if (window.ebQuiet) return;   // web-visitquiet01: the answer from above
  try {
    var C = window.EB_CONFIG || {};
    if (!/(^|\.)eatearlybird\.com$/.test(location.hostname) && C.env !== "local-test") return;
    var pl = JSON.parse(localStorage.getItem("eb.web.plink") || "null");
    if (!pl || !pl.c || Date.now() - pl.at > 7 * 864e5) { localStorage.removeItem("eb.web.plink"); return; }
    var dev = localStorage.getItem("eb.web.device"); if (!dev) return;
    var url = C.url || "https://xopcdblqmmrvyocqomqz.supabase.co", key = C.key || "sb_publishable_TW9FPHv3ijsOZx4QPTIsdA_hSWFafW4";
    var last = "";
    var send = function () {
      var h = (location.hash.split("?")[0] || "").split("/").slice(0, 3).join("/");
      var path = (location.pathname + (h && h !== "#/" ? h : "")).slice(0, 120);
      if (path === last || /^\/go\//.test(path)) return; last = path;
      fetch(url + "/rest/v1/rpc/link_page", {
        method: "POST", keepalive: true,
        headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json", "Content-Profile": "api", "Accept-Profile": "api" },
        body: JSON.stringify({ p_code: pl.c, p_device: dev, p_path: path })
      }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (r) { if (r && r.stop) { try { localStorage.removeItem("eb.web.plink"); } catch (e) {} window.removeEventListener("hashchange", send); } }, function () {});
    };
    send();
    window.addEventListener("hashchange", send);
  } catch (e) { /* private mode: nothing noted */ }
})();
// posthog-web01 (owner, 11 Dec 2026): PostHog page and tap counts, in assets/js/ph.js (Privacy v2.27). It checks Do Not
// Track / GPC and the host itself; loaded once per page.
(function () {
  try { if (localStorage.getItem("eb.web.off") === "1") return; } catch (e) {}   // web-planchat17: turned off on the Privacy page
  try {
    if (window.ebPH || document.querySelector('script[src^="/assets/js/ph.js"]')) return;
    var s = document.createElement("script"); s.src = "/assets/js/ph.js?v=20270101eu2"; s.defer = true;
    (document.body || document.head).appendChild(s);
  } catch (e) {}
})();
  });
})();
