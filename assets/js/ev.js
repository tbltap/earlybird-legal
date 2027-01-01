/* web-events-01 (od-120, 5 Dec 2026; Privacy v2.21.0 covers it); web-events-02 (5 Dec 2026): Find marks, leave fix. Early Bird's own page and form counts.
   Sends a few small events to our own server (api.web_event, backend 0680) so we can see which pages and forms work.
   What is sent: the browser's random Early Bird id (eb.web.device, the same one visit.js and the booking use), the event
   name and a few fixed facts: the page name, the part of the site, where the visitor first came from (window.ebFirstSrc),
   how long the page was on screen (a range, like 15-30 s), how far down it was scrolled (0/25/50/75/100), which marked
   sections and buttons were seen or tapped, and for marked forms: the form name, field NAMES, a check's error code, and
   per field only whether it was empty or not.
   Never sent: anything typed, cookies (none are set), IP or user agent from this script, mouse moves, keystrokes.
   Nothing at all when the browser asks not to be tracked (Do Not Track or Global Privacy Control).
   Live site only, like visit.js. Local test only: on localhost / 127.0.0.1 with ?ev=local (kept for the tab), and only
   when the page's config points at the local stack (http://127.0.0.1:...).
   Marks the pages use:
     <meta name="eb-page" content="home">        page name (else taken from the path)
     data-ev="join|get-app|book|share"           a button or link: web.cta on tap, web.cta_seen after 1 s on screen
     data-ev-sec="how"                           a section to count as seen (sections with an id count too)
     data-ev-form="waitlist"                     a form (or the box around it)
   A form's own code tells us how it went, with events that bubble from inside the form:
     el.dispatchEvent(new CustomEvent("ev:form-error", { bubbles: true, detail: { error: "invalid_email", field: "email" } }))
     el.dispatchEvent(new CustomEvent("ev:form-submit", { bubbles: true }))   // only after the server said ok
   Sent with fetch keepalive (sendBeacon can't send the apikey and schema headers the server needs), so the last
   events still go out when the page is closed. */
(function (main) {   // web-counteurope01: waits for place.js (may this page count? not in Europe and the UK, not when the country isn't known)
  var W = window; (W.ebPlaceQ = W.ebPlaceQ || []).push(main); if (W.ebPlaceAsked) return; W.ebPlaceAsked = true;
  var s = document.createElement("script"); s.src = "/assets/js/place.js?v=20270101eu2"; (document.head || document.body).appendChild(s);
})(function () {
  "use strict";
  try { if (localStorage.getItem("eb.web.off") === "1") return; } catch (e) {}   // web-planchat17: turned off on the Privacy page
  if (window.EBev) return;
  var n = navigator;
  try {
    if (n.doNotTrack === "1" || n.doNotTrack === "yes" || window.doNotTrack === "1" || n.msDoNotTrack === "1" || n.globalPrivacyControl === true) return;
  } catch (e) { return; }

  var URL_ = "https://xopcdblqmmrvyocqomqz.supabase.co", KEY = "sb_publishable_TW9FPHv3ijsOZx4QPTIsdA_hSWFafW4";
  var host = location.hostname;
  if (!/(^|\.)eatearlybird\.com$/.test(host)) {
    // local test override: never on any other host, never against anything but the local stack
    var on = false;
    try {
      if (/^(localhost|127\.0\.0\.1)$/.test(host)) {
        if (/[?&]ev=local\b/.test(location.search)) sessionStorage.setItem("eb.ev.local", "1");
        on = sessionStorage.getItem("eb.ev.local") === "1";
      }
    } catch (e) {}
    var C = window.EB_CONFIG || {};
    if (!on || !/^http:\/\/127\.0\.0\.1:\d+$/.test(String(C.url || "")) || !C.key) return;
    URL_ = C.url; KEY = C.key;
  }

  var device;
  try {
    device = localStorage.getItem("eb.web.device");
    if (!device) {
      device = (function () { var c = window.crypto; if (c && c.randomUUID) return c.randomUUID(); if (c && c.getRandomValues) { var b = c.getRandomValues(new Uint8Array(16)), h = ""; b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; for (var i = 0; i < 16; i++) { h += (b[i] + 256).toString(16).slice(1); if (i === 3 || i === 5 || i === 7 || i === 9) h += "-"; } return h; } return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, function () { return ((Math.random() * 16) | 0).toString(16); }); })().toLowerCase();
      localStorage.setItem("eb.web.device", device);
    }
  } catch (e) { return; }   // private mode: nothing

  // about 6 to 10 events a page (Find, one page for the whole visit: 16); the server also keeps 30 per browser per 10 minutes
  var MAX = /^\/book(\/|$)/.test(location.pathname) ? 16 : 10, sent = 0;
  var clean = function (s) { return String(s || "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40); };
  function send(kind, props, last) {
    if (sent >= MAX && !last) return;
    if (sent >= MAX + 2) return;   // two places kept for the leave events
    sent++;
    try {
      fetch(URL_ + "/rest/v1/rpc/web_event", {
        method: "POST", keepalive: true, credentials: "omit",
        headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json", "Content-Profile": "api", "Accept-Profile": "api" },
        body: JSON.stringify({ p_device: device, p_kind: kind, p_props: props || {} })
      }).catch(function () {});
    } catch (e) {}
  }

  // the page
  var path = location.pathname.toLowerCase();
  var meta = document.querySelector('meta[name="eb-page"]');
  var page = clean((meta && meta.content) || document.documentElement.getAttribute("data-eb-page") ||
    (path.replace(/\/index\.html$/, "/").replace(/^\/|\/$/g, "").replace(/\//g, ".") || "home"));
  var section = ("/" + (path.split("/").filter(Boolean).slice(0, 2).join("/"))).replace(/[^a-z0-9\/_-]/g, "").slice(0, 40);
  var bucket = function (ms) { var s = ms / 1000; return s < 5 ? "0-5" : s < 15 ? "5-15" : s < 30 ? "15-30" : s < 60 ? "30-60" : s < 180 ? "60-180" : "180+"; };

  // time on screen and scroll depth
  var shownMs = 0, shownAt = document.visibilityState === "visible" ? Date.now() : 0, depth = 0;
  function scrolled() {
    var d = document.documentElement, h = Math.max(1, d.scrollHeight - innerHeight);
    var p = d.scrollHeight <= innerHeight ? 100 : Math.min(100, (scrollY / h) * 100);
    var q = p >= 99 ? 100 : p >= 75 ? 75 : p >= 50 ? 50 : p >= 25 ? 25 : 0;
    if (q > depth) depth = q;
  }
  addEventListener("scroll", scrolled, { passive: true });

  // sections and buttons seen
  var seen = [], ctaSeen = {}, timers = new Map(), ctaSeenN = 0, IO = window.IntersectionObserver;
  // a button counts as seen when half of it is on screen for 1 s
  var io = IO ? new IO(function (list) {
    list.forEach(function (e) {
      var el = e.target, cta = el.getAttribute("data-ev");
      if (cta) {
        if (e.isIntersecting && e.intersectionRatio >= 0.5 && !timers.has(el)) timers.set(el, setTimeout(function () {
          timers.delete(el); io.unobserve(el);
          var id = clean(cta);
          if (!id || ctaSeen[id] || ctaSeenN >= 5) return;
          ctaSeen[id] = 1; ctaSeenN++;
          send("web.cta_seen", { page: page, cta: id });
        }, 1000));
        else if (e.intersectionRatio < 0.5 && timers.has(el)) { clearTimeout(timers.get(el)); timers.delete(el); }
      }
    });
  }, { threshold: [0, 0.5] }) : null;
  // a section counts as seen when half of it, or half the screen, shows it (tall sections never reach half)
  var sio = IO ? new IO(function (list) {
    list.forEach(function (e) {
      if (!e.isIntersecting || e.intersectionRect.height < Math.min(e.boundingClientRect.height, innerHeight) * 0.5) return;
      var el = e.target, k = clean(el.getAttribute("data-ev-sec") || el.id);
      if (k && seen.indexOf(k) < 0 && seen.length < 8) seen.push(k);
      sio.unobserve(el);
    });
  }, { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] }) : null;
  var watched = typeof WeakSet === "function" ? new WeakSet() : null;
  function watch() {
    if (!io || !watched) return;
    var els = document.querySelectorAll("[data-ev], [data-ev-sec], main section[id], body > section[id]");
    for (var i = 0; i < els.length; i++) if (!watched.has(els[i])) { watched.add(els[i]); (els[i].hasAttribute("data-ev") ? io : sio).observe(els[i]); }
  }

  // taps on marked buttons (at most 6 a page, 2 of each)
  var taps = 0, tapsBy = {};
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest && e.target.closest("[data-ev]");
    if (!el || taps >= 6) return;
    var id = clean(el.getAttribute("data-ev")); if (!id || (tapsBy[id] || 0) >= 2) return;
    taps++; tapsBy[id] = (tapsBy[id] || 0) + 1;
    send("web.cta", { page: page, cta: id });
  }, true);

  // forms: names only, never what was typed
  var forms = {};
  var formOf = function (el) { var f = el && el.closest && el.closest("[data-ev-form]"); return f ? { el: f, id: f.getAttribute("data-ev-form") } : null; };
  var fieldName = function (el) { return clean(el.getAttribute("name") || el.id); };
  var skip = function (el) { return el.type === "hidden" || el.type === "submit" || el.type === "button" || el.getAttribute("tabindex") === "-1" || el.getAttribute("aria-hidden") === "true"; };
  var state = function (id) { return forms[id] || (forms[id] = { start: 0, last: "", order: 0, names: {}, errors: 0, done: false, left: false, el: null }); };
  document.addEventListener("focusin", function (e) {
    var t = e.target, f = formOf(t);
    if (!f || !/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || skip(t)) return;
    var s = state(f.id); s.el = f.el;
    if (!s.start) { s.start = Date.now(); send("form.start", { page: page, form: f.id }); }
    var k = fieldName(t);
    if (k) { s.last = k; if (!s.names[k]) s.names[k] = ++s.order; }
  });
  function formError(f, error, field) {
    var s = state(f.id); s.el = f.el;
    if (s.errors >= 2) return;
    s.errors++;
    // only short codes like invalid_email; anything else (a long server message) is sent as "other"
    var code = String(error || "check");
    var p = { page: page, form: f.id, error: /^[a-z0-9_.-]{1,40}$/.test(code) ? code : "other" };
    if (clean(field)) p.field = clean(field);
    send("form.error", p);
  }
  document.addEventListener("ev:form-error", function (e) {
    var f = formOf(e.target); if (!f) return;
    var d = e.detail || {};
    formError(f, d.error, d.field);
  });
  // forms that let the browser check them (no novalidate): the first failed field on each try
  var lastInvalid = 0;
  document.addEventListener("invalid", function (e) {
    var f = formOf(e.target); if (!f || Date.now() - lastInvalid < 1000) return;
    lastInvalid = Date.now();
    var v = e.target.validity || {};
    formError(f, v.valueMissing ? "missing" : v.typeMismatch ? "invalid_format" : "invalid", fieldName(e.target));
  }, true);
  document.addEventListener("ev:form-submit", function (e) {
    var f = formOf(e.target); if (!f) return;
    var s = state(f.id);
    if (s.done) return;
    s.done = true;
    send("form.submit", { page: page, form: f.id });
  });

  // leaving (the page is hidden or closed): web.page_leave once per page; and each form started and not sent, once,
  // says which fields were filled (yes or no only)
  // web-events-02: a page hidden within 2 s of being shown (a tab opened behind, a pane hidden at load) has not been
  // left yet: wait for the next hide or the close (go-live, 5 Dec: page_leave came 37 ms after load)
  var left = false;
  function leave(e) {
    if (shownAt) { shownMs += Date.now() - shownAt; shownAt = 0; }
    if (!left && shownMs < 2000 && !(e && e.type === "pagehide")) return;
    if (!left) {
      left = true;
      scrolled();
      var p = { page: page, secs: bucket(shownMs), scroll: String(depth) };
      if (seen.length) p.seen = seen.slice(0, 8);
      send("web.page_leave", p, true);
    }
    Object.keys(forms).forEach(function (id) {
      var s = forms[id];
      if (!s.start || s.done || s.left) return;
      s.left = true;
      var filled = {}, nf = 0, box = s.el && s.el.isConnected ? s.el : document.querySelector('[data-ev-form="' + id + '"]');
      var els = box ? box.querySelectorAll("input, select, textarea") : [];
      for (var i = 0; i < els.length && nf < 20; i++) {
        var el = els[i], k = fieldName(el);
        if (!k || skip(el)) continue;
        var has = el.type === "checkbox" || el.type === "radio" ? !!el.checked : String(el.value || "").trim() !== "";   // empty or not, nothing more
        if (k in filled) { filled[k] = filled[k] || has; continue; }
        filled[k] = has; nf++;
      }
      var q = { page: page, form: id, secs: bucket(Date.now() - s.start), filled: filled };
      if (s.last) q.last_field = s.last;
      send("form.leave", q, true);
    });
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") leave(null);
    else if (!shownAt) shownAt = Date.now();
  });
  addEventListener("pagehide", leave);

  function start() {
    var src = null;
    try { src = window.ebFirstSrc ? window.ebFirstSrc(null) : null; } catch (e) {}
    if (!src) src = (location.search.match(/[?&]src=([A-Za-z0-9_.-]{1,40})/) || [])[1] || null;
    var p = { page: page, section: section };
    if (src) p.src = src;
    send("web.page", p);
    scrolled(); watch();
    // boxes and buttons drawn later (the waitlist box, Find's views)
    if (window.MutationObserver && io) { var q = false; new MutationObserver(function () { if (q) return; q = true; setTimeout(function () { q = false; watch(); }, 300); }).observe(document.body, { childList: true, subtree: true }); }
  }
  // after load, so visit.js (which keeps the first-touch source) has run
  if (document.readyState === "complete") start(); else addEventListener("load", start, { once: true });
  window.EBev = { page: page };
});
