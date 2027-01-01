/* posthog-web01 (owner, 11 Dec 2026: "post hog isnt connected to the web page"). PostHog on the website, same project as the app.
   Loaded by visit.js (every page that counts visits, /book and /restaurants included) and by /t.
   What is sent: page views (the address WITHOUT its query or the private part of a link: /book#/manage?t=… becomes
   /book#/manage), taps on links and buttons (which element and its short label, never anything typed: form fields are
   not recorded), form sent (the form's name), App Store badge taps, and two booking steps (booking started, booking
   confirmed). Each event carries "web", the page name, and the browser's random Early Bird id (eb.web.device, the one
   visit.js and the booking already use) when the browser has one.
   No cookies and nothing stored by PostHog (memory only), no session recording, no profiles, no feature flags or surveys.
   Nothing at all when the browser asks not to be tracked (Do Not Track or Global Privacy Control).
   Live site only. Local test: open a page on localhost / 127.0.0.1 with ?ph=local (kept for the tab); events say
   backend=local, which the PostHog dashboard filters out. */
(function (main) {   // web-counteurope01: waits for place.js (may this page count? not in Europe and the UK, not when the country isn't known)
  var W = window; (W.ebPlaceQ = W.ebPlaceQ || []).push(main); if (W.ebPlaceAsked) return; W.ebPlaceAsked = true;
  var s = document.createElement("script"); s.src = "/assets/js/place.js?v=20270101eu2"; (document.head || document.body).appendChild(s);
})(function () {
  "use strict";
  try { if (localStorage.getItem("eb.web.off") === "1") return; } catch (e) {}   // web-planchat17: turned off on the Privacy page
  if (window.ebPH) return;
  var n = navigator;
  try {
    if (n.doNotTrack === "1" || n.doNotTrack === "yes" || window.doNotTrack === "1" || n.msDoNotTrack === "1" || n.globalPrivacyControl === true) return;
  } catch (e) { return; }
  var host = location.hostname, live = /(^|\.)eatearlybird\.com$/.test(host), local = false;
  if (!live) {
    try {
      if (/[?&]ph=local\b/.test(location.search)) sessionStorage.setItem("eb.web.ph", "1");
      local = /^(localhost|127\.0\.0\.1)$/.test(host) && sessionStorage.getItem("eb.web.ph") === "1";
    } catch (e) {}
    if (!local) return;
  }
  window.ebPH = true;

  var KEY = "phc_zjqaioiceJrKYBZVpsfWsUpgc9oaH2GwRkGEzQwLZ3yY";   // public project key (project 810982, US), the app's too

  // A link without its query, and the in-page route (/book#/booking/123?new=1) without its query, ids or tokens.
  var idLike = /^(?=.*\d)[a-z0-9_-]{12,}$|^\d+$|^[0-9a-f-]{32,36}$/i;
  function cleanRoute(h) {
    h = String(h || "").replace(/^#/, "").split("?")[0];
    return h.split("/").map(function (s) { return idLike.test(s) ? ":id" : s; }).join("/").slice(0, 80);
  }
  function cleanUrl(u) {
    try {
      var x = new URL(u, location.href);
      var route = x.hash ? cleanRoute(x.hash) : "";
      return x.origin + x.pathname + (route ? "#" + route : "");
    } catch (e) { return ""; }
  }
  function cleanText(t) {
    t = String(t || "").replace(/\s+/g, " ").trim();
    if (!t || t.length > 40 || /@|\d{4,}/.test(t)) return null;   // long text, emails and numbers are not labels
    return t;
  }
  var urlKeys = ["$current_url", "$referrer", "$initial_referrer", "$initial_current_url", "$prev_pageview_pathname"];
  function beforeSend(ev) {
    if (!ev || !ev.properties) return ev;
    var p = ev.properties;
    for (var i = 0; i < urlKeys.length; i++) if (p[urlKeys[i]] && /^https?:/.test(p[urlKeys[i]])) p[urlKeys[i]] = cleanUrl(p[urlKeys[i]]);
    if (p.$pathname) p.$pathname = String(p.$pathname).split("?")[0];
    delete p.$search_engine_keyword; delete p.$initial_search_engine_keyword;
    for (var k in p) if (/clid$/.test(k)) delete p[k];   // ad click ids (gclid, fbclid…) are not kept; utm_* tags are
    if (p.$el_text !== undefined) { var c = cleanText(p.$el_text); if (c) p.$el_text = c; else delete p.$el_text; }
    if (p.$elements_chain) p.$elements_chain = String(p.$elements_chain)
      .replace(/href="([^"?#]*)[^"]*"/g, 'href="$1"')
      .replace(/text="([^"]*)"/g, function (m, t) { var c = cleanText(t); return c ? 'text="' + c.replace(/"/g, "") + '"' : ""; });
    if (p.$elements) for (var j = 0; j < p.$elements.length; j++) {
      var el = p.$elements[j];
      if (el.attr__href) el.attr__href = String(el.attr__href).split(/[?#]/)[0];
      if (el.href) el.href = String(el.href).split(/[?#]/)[0];
      if (el.$el_text !== undefined) { var c2 = cleanText(el.$el_text); if (c2) el.$el_text = c2; else delete el.$el_text; }
    }
    return ev;
  }

  // PostHog's loader stub: queues calls until array.js has loaded from PostHog's US host.
  !function (t, e) { var o, i, p, r; e.__SV || (window.posthog = e, e._i = [], e.init = function (k, s, a) { function g(t, e) { var o = e.split("."); 2 == o.length && (t = t[o[0]], e = o[1]); t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; } (p = t.createElement("script")).type = "text/javascript"; p.crossOrigin = "anonymous"; p.async = !0; p.src = "https://us-assets.i.posthog.com/static/array.js"; (r = t.getElementsByTagName("script")[0]).parentNode.insertBefore(p, r); var u = e; for (void 0 !== a ? u = e[a] = [] : a = "posthog", u.people = u.people || [], o = "capture register register_once unregister opt_out_capturing opt_in_capturing reset".split(" "), i = 0; i < o.length; i++) g(u, o[i]); e._i.push([k, s, a]); }, e.__SV = 1); }(document, window.posthog || []);

  var device = null;
  try { device = localStorage.getItem("eb.web.device"); } catch (e) {}
  var meta = document.querySelector('meta[name="eb-page"]');
  var path = location.pathname.toLowerCase();
  var page = String((meta && meta.content) || path.replace(/\/index\.html$/, "/").replace(/^\/|\/$/g, "").replace(/\//g, ".") || "home").slice(0, 40);
  var section = "/" + path.split("/").filter(Boolean).slice(0, 1).join("/");

  var cfg = {
    api_host: "https://us.i.posthog.com",
    persistence: "memory",                  // no cookies, nothing kept in the browser by PostHog
    person_profiles: "identified_only",     // and we never identify: no profiles
    disable_session_recording: true,
    disable_surveys: true,
    advanced_disable_feature_flags: true,
    capture_heatmaps: false,                // no mouse positions or scroll maps
    capture_dead_clicks: false,
    capture_performance: false,             // no page-speed or network timings
    capture_exceptions: false,
    enable_recording_console_log: false,
    capture_pageview: false,                // sent below, with the cleaned address (and again on in-page routes)
    capture_pageleave: true,
    autocapture: { dom_event_allowlist: ["click", "submit"], element_allowlist: ["a", "button", "form", "label", "select"] },
    mask_all_element_attributes: true,
    respect_dnt: true,
    before_send: beforeSend
  };
  if (device) cfg.bootstrap = { distinctID: device };
  window.posthog.init(KEY, cfg);
  window.posthog.register({ surface: "web", page: page, site_section: section, backend: live ? "production" : "local", live_data: live });

  function cap(name, props) { try { window.posthog.capture(name, props || {}); } catch (e) {} }

  // page views, and the /book in-page routes
  var lastRoute = null, startedFor = null, confirmedFor = null;
  function view(e) {
    var h = location.hash;
    try { if (e && e.newURL) h = new URL(e.newURL).hash; } catch (x) {}   // the route asked for, even if the app redirects at once
    var route = h ? cleanRoute(h) : "";
    if (route === lastRoute) return;
    lastRoute = route;
    cap("$pageview", { $current_url: cleanUrl(location.href), route: route || null });
    if (section !== "/book") return;
    if (/^#\/book(\/|\?|$)/.test(h) && startedFor !== route) { startedFor = route; cap("book_started", { route: route }); }
    if (/^#\/(manage|booking\/)/.test(h) && /[?&]new=1\b/.test(h) && confirmedFor !== route) {
      confirmedFor = route; cap("book_confirmed", { guest: /^#\/manage/.test(h) });
    }
  }
  view();
  window.addEventListener("hashchange", view);

  // forms our pages mark (data-ev-form), only once the server said ok (the ev:form-submit event ev.js already uses)
  document.addEventListener("ev:form-submit", function (e) {
    var f = e.target && e.target.closest && e.target.closest("[data-ev-form]");
    cap("form_submitted", { form: f ? String(f.getAttribute("data-ev-form")).slice(0, 40) : "form" });
  });

  // App Store badge and links
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href*="apps.apple.com"], [data-ev="get-app"]');
    if (a) cap("app_store_tap", { where: page });
  }, true);
});
