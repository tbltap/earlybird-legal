// Venuu rewards ad images, drawn fresh on every visit from the places that have joined Early Bird (see index.html).
// Post 1080x1350, story 1080x1920, carousel (cover + one slide per place, at most 10 slides: Instagram's limit).
(function () {
  "use strict";
  var C = window.EB_CONFIG || {};
  var CITIES = [
    { key: "la", name: "Los Angeles", lat: 34.0522, lng: -118.2437, km: 60 },
    { key: "nyc", name: "New York", lat: 40.7128, lng: -74.006, km: 40 }
  ];
  var PAGES = 4, PAGE = 50; // 200 places per city: the same reach as the site's "Deals starting soon" (find.js)
  var NIGHT = "#0A0A0B", RAISE = "#131314", BONE = "#F3F0EA", DIM = "#A09A90", EMBER = "#C9A55F";
  var SERIF = '"EB Serif", Didot, serif', SANS = '"EB Sans", -apple-system, "Helvetica Neue", Arial, sans-serif';
  var statusEl = document.getElementById("status"), out = document.getElementById("out");
  var q = new URLSearchParams(location.search);
  var only = (q.get("city") || "").toLowerCase();

  // Same rule as venuu.menu's Local spots and the website (book/core.js hasBookableDeal): a deal only where it can be booked.
  function hasBookableDeal(v) {
    return !!v && v.is_partner === true && !!v.deal && !(v.preview && v.can_book === false) && v.can_book !== false;
  }
  // Allowed photo: the restaurant's own photos only: from its own website (media/venues/<id>/site/) or uploaded by the
  // restaurant in the app (media/venues/<id>/owner/, migration 0190). Never the cover when it came from a delivery app,
  // OpenTable, Google, Instagram or an unknown source.
  function ownPhoto(v) {
    var list = (v.place_photos || []).filter(function (u) { return typeof u === "string" && /\/venues\/[^/]+\/(site|owner)\//.test(u); });
    return list[0] || null;
  }

  function rpc(name, body) {
    return fetch(C.url + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: { apikey: C.key, "Content-Type": "application/json", "Content-Profile": "api", "Accept-Profile": "api" },
      body: JSON.stringify(body)
    }).then(function (r) { if (!r.ok) throw new Error("search " + r.status); return r.json(); });
  }

  async function joinedPlaces() {
    var seen = {}, places = [];
    for (var c of CITIES) {
      if (only && only !== c.key) continue;
      for (var p = 0; p < PAGES; p++) {
        var rows = await rpc("search_venues", { p_query: null, p_lat: c.lat, p_lng: c.lng, p_radius_km: c.km, p_cuisines: null,
          p_areas: null, p_price: null, p_limit: PAGE, p_offset: p * PAGE, p_sort: "featured" });
        (Array.isArray(rows) ? rows : []).forEach(function (v) {
          if (!v || v.is_partner !== true || !v.slug || seen[v.id]) return;
          var photo = ownPhoto(v); if (!photo) return;
          seen[v.id] = 1;
          places.push({ id: v.id, name: v.name, slug: v.slug, area: v.area || c.name, city: c.name, photo: photo,
            deal: hasBookableDeal(v) ? (v.deal.title || null) : null });
        });
        if (!Array.isArray(rows) || rows.length < PAGE) break;
      }
    }
    return places;
  }

  function loadImg(src) {
    return new Promise(function (res) {
      var i = new Image(); i.crossOrigin = "anonymous"; i.decoding = "async";
      i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src;
    });
  }

  // ---------- drawing ----------
  function canvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; var g = c.getContext("2d");
    g.fillStyle = NIGHT; g.fillRect(0, 0, w, h); return { c: c, g: g }; }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function cover(g, img, x, y, w, h, r) {
    g.save(); rr(g, x, y, w, h, r); g.clip();
    g.fillStyle = RAISE; g.fillRect(x, y, w, h);
    if (img) { var s = Math.max(w / img.width, h / img.height), iw = img.width * s, ih = img.height * s;
      g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); }
    var gr = g.createLinearGradient(0, y + h * 0.45, 0, y + h); gr.addColorStop(0, "rgba(10,10,11,0)"); gr.addColorStop(1, "rgba(10,10,11,.88)");
    g.fillStyle = gr; g.fillRect(x, y, w, h); g.restore();
  }
  function fit(g, text, max, font, size) { var s = size; do { g.font = font.replace("{s}", s); } while (g.measureText(text).width > max && --s > 12); return s; }
  function pill(g, text, x, y, size) {
    g.font = "600 " + size + "px " + SANS; var w = g.measureText(text).width + size * 1.2, h = size * 1.9;
    g.fillStyle = EMBER; rr(g, x, y, w, h, h / 2); g.fill(); g.fillStyle = NIGHT; g.textBaseline = "middle"; g.fillText(text, x + size * 0.6, y + h / 2); g.textBaseline = "alphabetic";
  }
  function tile(g, p, img, x, y, w, h) {
    var big = w > 600, pad = big ? 34 : 24;
    cover(g, img, x, y, w, h, big ? 34 : 26);
    if (p.deal) pill(g, p.deal, x + pad, y + pad, big ? 30 : 22);
    g.fillStyle = BONE; var ns = fit(g, p.name, w - pad * 2, "600 {s}px " + SANS, big ? 46 : 32);
    g.fillText(p.name, x + pad, y + h - pad - (big ? 44 : 34));
    g.fillStyle = DIM; g.font = "400 " + Math.round(ns * 0.72) + "px " + SANS; g.fillText(p.area, x + pad, y + h - pad);
  }
  function mark(g, x, y, size, color) { g.fillStyle = color || BONE; g.font = "600 " + size + "px " + SANS;
    if ("letterSpacing" in g) g.letterSpacing = Math.round(size * 0.32) + "px"; g.fillText("VENUU", x, y); if ("letterSpacing" in g) g.letterSpacing = "0px"; }
  function headline(g, x, y, size, center) {
    g.textAlign = center ? "center" : "left"; g.fillStyle = BONE; g.font = "italic " + size + "px " + SERIF; g.fillText("Eat out", x, y);
    g.fillStyle = DIM; g.font = "italic " + Math.round(size * 0.62) + "px " + SERIF; g.fillText("and", x, y + size * 0.82);
    g.fillStyle = BONE; g.font = size + "px " + SERIF; g.fillText("get Venuu Cash back.", x, y + size * 1.72); g.textAlign = "left";
  }
  function grid(g, ps, imgs, x, y, w, h, gap) {
    var n = Math.min(ps.length, 4);
    if (n === 1) return tile(g, ps[0], imgs[0], x, y, w, h);
    if (n === 2) { var cw = (w - gap) / 2; tile(g, ps[0], imgs[0], x, y, cw, h); return tile(g, ps[1], imgs[1], x + cw + gap, y, cw, h); }
    var hh = (h - gap) / 2, hw = (w - gap) / 2;
    if (n === 3) { tile(g, ps[0], imgs[0], x, y, w, hh); tile(g, ps[1], imgs[1], x, y + hh + gap, hw, hh); return tile(g, ps[2], imgs[2], x + hw + gap, y + hh + gap, hw, hh); }
    for (var i = 0; i < 4; i++) tile(g, ps[i], imgs[i], x + (i % 2) * (hw + gap), y + Math.floor(i / 2) * (hh + gap), hw, hh);
  }
  function post(ps, imgs) {
    var k = canvas(1080, 1350), g = k.g;
    mark(g, 72, 112, 30, EMBER);
    headline(g, 72, 232, 92);
    g.fillStyle = DIM; g.font = "400 32px " + SANS; g.fillText("3% back on every receipt at your local spots.", 72, 470);
    grid(g, ps, imgs, 72, 520, 936, 680, 18);
    g.fillStyle = BONE; g.font = "600 34px " + SANS; g.fillText("venuu.menu", 72, 1280);
    g.fillStyle = DIM; g.font = "400 28px " + SANS; g.textAlign = "right"; g.fillText("Snap a receipt. Get cash back.", 1008, 1280); g.textAlign = "left";
    return k.c;
  }
  function story(ps, imgs) {
    var k = canvas(1080, 1920), g = k.g; // Instagram covers the top ~250 px and bottom ~340 px with its own buttons
    mark(g, 540 - 70, 300, 34, EMBER);
    headline(g, 540, 430, 104, true);
    g.fillStyle = DIM; g.font = "400 36px " + SANS; g.textAlign = "center"; g.fillText("3% back on every receipt at your local spots.", 540, 700); g.textAlign = "left";
    grid(g, ps, imgs, 72, 760, 936, 720, 18);
    g.fillStyle = BONE; rr(g, 340, 1520, 400, 84, 42); g.fill();
    g.fillStyle = NIGHT; g.font = "600 34px " + SANS; g.textAlign = "center"; g.fillText("venuu.menu", 540, 1574); g.textAlign = "left";
    return k.c;
  }
  function slide(p, img) {
    var k = canvas(1080, 1350), g = k.g;
    cover(g, img, 0, 0, 1080, 1010, 0);
    var top = g.createLinearGradient(0, 0, 0, 260); top.addColorStop(0, "rgba(10,10,11,.6)"); top.addColorStop(1, "rgba(10,10,11,0)");
    g.fillStyle = top; g.fillRect(0, 0, 1080, 260);
    mark(g, 72, 112, 30, BONE);
    if (p.deal) pill(g, p.deal, 72, 150, 30);
    g.fillStyle = BONE; fit(g, p.name, 936, "{s}px " + SERIF, 96); g.fillText(p.name, 72, 1120);
    g.fillStyle = DIM; g.font = "400 34px " + SANS; g.fillText(p.area + " · " + p.city, 72, 1180);
    g.fillStyle = BONE; g.font = "600 34px " + SANS; g.fillText("venuu.menu/" + p.slug, 72, 1278);
    g.fillStyle = EMBER; g.font = "600 30px " + SANS; g.textAlign = "right"; g.fillText("3% Venuu Cash back", 1008, 1278); g.textAlign = "left";
    return k.c;
  }

  // ---------- page ----------
  var stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  function show(title, canvases, base) {
    var h2 = document.createElement("h2"); h2.textContent = title; out.appendChild(h2);
    var row = document.createElement("div"); row.className = "row"; out.appendChild(row);
    canvases.forEach(function (c, i) {
      var f = document.createElement("figure"), im = document.createElement("img"), cap = document.createElement("figcaption"), a = document.createElement("a");
      im.alt = title + (canvases.length > 1 ? " " + (i + 1) : ""); im.width = c.width; im.height = c.height;
      var name = "venuu-rewards-" + base + (canvases.length > 1 ? "-" + (i + 1) : "") + "-" + stamp + ".png";
      a.className = "save"; a.textContent = "Save"; a.download = name;
      c.toBlob(function (b) { var u = URL.createObjectURL(b); im.src = u; a.href = u; }, "image/png");
      cap.appendChild(document.createTextNode(c.width + " × " + c.height)); cap.appendChild(a);
      f.appendChild(im); f.appendChild(cap); row.appendChild(f);
    });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); }

  (async function () {
    try {
      await Promise.all([document.fonts.load('48px "EB Serif"'), document.fonts.load('600 48px "EB Sans"'), document.fonts.load('400 48px "EB Sans"')]).catch(function () {});
      var places = await joinedPlaces();
      var imgs = await Promise.all(places.map(function (p) { return loadImg(p.photo); }));
      places = places.filter(function (p, i) { return imgs[i]; }); imgs = imgs.filter(Boolean);
      window.__VENUU_ADS = { at: new Date().toISOString(), places: places }; // read by the proof script
      if (!places.length) { statusEl.textContent = "No joined places with their own photos yet. Open this page again after a restaurant joins."; return; }
      // Newest joined first is not in the public search; deals first, then the search's own order.
      var order = places.map(function (p, i) { return i; }).sort(function (a, b) { return (!!places[b].deal - !!places[a].deal) || a - b; });
      var ps = order.map(function (i) { return places[i]; }), im = order.map(function (i) { return imgs[i]; });
      statusEl.innerHTML = esc(ps.length) + " joined place" + (ps.length === 1 ? "" : "s") + " with their own photos, as of " +
        esc(new Date().toLocaleString()) + ". Open this page again any time: a restaurant that joins shows up here right away.";
      show("Post", [post(ps.slice(0, 4), im.slice(0, 4))], "post");
      show("Story", [story(ps.slice(0, 4), im.slice(0, 4))], "story");
      show("Carousel", [post(ps.slice(0, 4), im.slice(0, 4))].concat(ps.slice(0, 9).map(function (p, i) { return slide(p, im[i]); })), "carousel");
      var h2 = document.createElement("h2"); h2.textContent = "Places in these images"; out.appendChild(h2);
      var ul = document.createElement("ul"); ul.innerHTML = ps.map(function (p) {
        return "<li>" + esc(p.name) + " (" + esc(p.area) + ")" + (p.deal ? " · " + esc(p.deal) : "") + " · venuu.menu/" + esc(p.slug) + "</li>"; }).join("");
      out.appendChild(ul);
    } catch (e) {
      statusEl.textContent = "Couldn't load the places (" + (e && e.message || e) + "). Try again.";
    }
  })();
})();
