/* Timeless Luxury Agency — public site.
   Data comes from /api/data (brands + stores managed in /admin). Nothing here is hard-coded
   about the network: counts, cities, brands and the hero constellation are all derived from it. */
(function () {
  "use strict";

  /* Agency contact details (given by Antonio on 1-dic-2026). Leave a field empty to keep it off the page. */
  var CONTACT = {
    email: "arcangelo.aelle@gmail.com",
    phone: "+39 393 330 6909",
    whatsapp: "393933306909", // international format, digits only — reseller requests go here first
    address: "Via Giuseppe Pollaci 27, 90135 Palermo",
    vat: "03249130828",
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var smooth = function (a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeIn = function (t) { return t * t * t; };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var norm = function (s) {
    return String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  };
  var pad2 = function (n) { return (n < 10 ? "0" : "") + n; };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isDesktop = window.matchMedia("(min-width: 960px)");

  var DATA = { brands: [], stores: [] };

  /* ------------------------------------------------------------------ */
  /* Reveal on scroll                                                    */
  /* ------------------------------------------------------------------ */
  var revealIO = "IntersectionObserver" in window
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); }
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" })
    : null;
  function reveal(el) {
    if (revealIO && !reduced) revealIO.observe(el); else el.classList.add("in");
  }
  $$("[data-reveal]").forEach(reveal);

  /* ------------------------------------------------------------------ */
  /* Navigation                                                          */
  /* ------------------------------------------------------------------ */
  var nav = $("#nav"), menu = $("#menu"), toggle = $("#navToggle"), heroEl = $("#top");
  function setMenu(open) {
    menu.classList.toggle("open", open);
    nav.classList.toggle("menu-open", open);
    menu.setAttribute("aria-hidden", open ? "false" : "true");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Chiudi il menu" : "Apri il menu");
    document.documentElement.style.overflow = open ? "hidden" : "";
  }
  toggle.addEventListener("click", function () { setMenu(!menu.classList.contains("open")); });
  $$("a", menu).forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
  isDesktop.addEventListener("change", function () { setMenu(false); });

  function onScrollNav() {
    var end = heroEl.offsetHeight - window.innerHeight - 8;
    nav.classList.toggle("is-solid", window.scrollY > end);
  }
  window.addEventListener("scroll", onScrollNav, { passive: true });
  onScrollNav();
  $("#year").textContent = new Date().getFullYear();

  /* ------------------------------------------------------------------ */
  /* Hero — the camera enters the dial and comes out over the island     */
  /* ------------------------------------------------------------------ */
  var hero = (function () {
    var stage = $("#heroStage"), canvas = $("#heroCanvas");
    var title = $("#heroTitle"), intro = $("#heroIntro"), mid = $("#heroMid"), end = $("#heroEnd");
    var word = $(".hero__word", title);
    var ctx = canvas.getContext("2d");
    var W = 0, H = 0, dpr = 1;
    var target = 0, p = reduced ? 0 : -1, visible = true, lastDrawnP = -2, raf = 0;
    var points = [], labels = [];

    // Projection: plain equirectangular with latitude correction, fitted on the main island.
    var rings = (window.TLA_SICILY || []);
    var COS = Math.cos(37.5 * Math.PI / 180);
    var box = { w: 12.42, e: 15.66, s: 36.64, n: 38.31 };
    var LONC = (box.w + box.e) / 2, LATC = (box.s + box.n) / 2;
    var SPANX = (box.e - box.w) * COS, SPANY = box.n - box.s;
    var proj = function (lng, lat) { return [(lng - LONC) * COS, LATC - lat]; };
    var shape = rings
      .filter(function (r) {
        // keep the islands that sit around the main one (Egadi, Ustica, Eolie)
        var c = r[0];
        return c[0] > 12.0 && c[1] > 36.6;
      })
      .map(function (r) { return r.map(function (c) { return proj(c[0], c[1]); }); });

    var CAPITALS = ["palermo", "trapani", "agrigento", "caltanissetta", "enna", "ragusa", "siracusa", "catania", "messina"];

    function setStores(stores) {
      var list = stores.slice().sort(function (a, b) { return a.lng - b.lng; });
      points = list.map(function (s) { return proj(s.lng, s.lat); });
      var seen = {};
      labels = [];
      list.forEach(function (s) {
        var c = norm(s.city);
        if (CAPITALS.indexOf(c) < 0 || seen[c]) return;
        seen[c] = 1;
        labels.push({ t: s.city.toUpperCase(), xy: proj(s.lng, s.lat) });
      });
      lastDrawnP = -2;
    }

    function resize() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = w; H = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      lastDrawnP = -2;
    }

    function measure() {
      if (reduced) { target = 0; return; }
      var total = heroEl.offsetHeight - stage.offsetHeight;
      target = total > 0 ? clamp(-heroEl.getBoundingClientRect().top / total, 0, 1) : 0;
    }

    function drawDial(cx, cy, pA, now) {
      var alpha = 1 - smooth(0.4, 0.92, pA);
      if (alpha <= 0.002) return;
      var R = Math.min(W * 0.45, H * 0.31) * (1 + easeIn(pA) * 12);
      var roll = pA * 0.9;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = alpha;

      // guilloché rosette
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(200,169,107,0.075)";
      var N = W < 600 ? 30 : 42, rr = R * 0.445;
      for (var i = 0; i < N; i++) {
        var a = (i / N) * Math.PI * 2 + roll * 0.4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, rr, 0, Math.PI * 2);
        ctx.stroke();
      }

      // rings
      ctx.strokeStyle = "rgba(200,169,107,0.6)";
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(200,169,107,0.28)";
      ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, Math.PI * 2); ctx.stroke();

      // minute track
      ctx.rotate(roll);
      for (var k = 0; k < 60; k++) {
        var five = k % 5 === 0;
        ctx.strokeStyle = five ? "rgba(236,217,174,0.85)" : "rgba(200,169,107,0.42)";
        ctx.lineWidth = five ? 1.4 : 1;
        ctx.beginPath();
        ctx.moveTo(0, -R * (five ? 0.915 : 0.945));
        ctx.lineTo(0, -R * 0.985);
        ctx.stroke();
        ctx.rotate(Math.PI / 30);
      }
      ctx.rotate(-roll);

      // hands: the real time, right now
      var d = new Date(now);
      var s = d.getSeconds() + d.getMilliseconds() / 1000;
      var m = d.getMinutes() + s / 60;
      var h = (d.getHours() % 12) + m / 60;
      var hand = function (angle, len, tail, width, color) {
        ctx.save();
        ctx.rotate(angle);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath(); ctx.moveTo(0, R * tail); ctx.lineTo(0, -R * len); ctx.stroke();
        ctx.restore();
      };
      hand((h / 12) * Math.PI * 2, 0.5, 0.06, 1.6, "rgba(236,230,218,0.3)");
      hand((m / 60) * Math.PI * 2, 0.76, 0.08, 1.2, "rgba(236,230,218,0.3)");
      hand((s / 60) * Math.PI * 2, 0.86, 0.14, 1, "rgba(236,217,174,0.6)");
      ctx.fillStyle = "rgba(236,217,174,0.9)";
      ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawIsland(cx, cy, pB, pC) {
      if (pB <= 0 || !shape.length) return;
      var e = easeOut(pB);
      var k = Math.min((W * 0.88) / SPANX, (H * 0.42) / SPANY, 1000 / SPANX);
      var s = k * lerp(0.42, 1, e) * (1 + 0.05 * pC);
      var tilt = lerp(0.4, 1, e);
      var lift = lerp(H * 0.1, 0, e);
      var alpha = smooth(0, 0.3, pB);
      var X = function (q) { return cx + q[0] * s; };
      var Y = function (q) { return cy + q[1] * s * tilt + lift; };

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineJoin = "round";

      // graticule: real meridians and parallels crossing the island
      var small = W < 600;
      ctx.font = "500 " + (small ? 9 : 10.5) + "px Jost, sans-serif";
      if ("letterSpacing" in ctx) ctx.letterSpacing = "0.14em";
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(236,230,218,0.07)";
      ctx.fillStyle = "rgba(180,171,156," + 0.55 * smooth(0.55, 0.9, pB) + ")";
      var gx0 = proj(box.w - 0.25, 0)[0], gx1 = proj(box.e + 0.25, 0)[0];
      var gy0 = proj(0, box.n + 0.3)[1], gy1 = proj(0, box.s - 0.22)[1];
      [37, 38].forEach(function (lat) {
        var q = proj(0, lat)[1];
        ctx.beginPath(); ctx.moveTo(X([gx0, q]), Y([gx0, q])); ctx.lineTo(X([gx1, q]), Y([gx1, q])); ctx.stroke();
        ctx.textAlign = "left"; ctx.textBaseline = "bottom";
        ctx.fillText(lat + "° N", X([gx0, q]) + 2, Y([gx0, q]) - 4);
      });
      [13, 14, 15].forEach(function (lng) {
        var q = proj(lng, 0)[0];
        ctx.beginPath(); ctx.moveTo(X([q, gy0]), Y([q, gy0])); ctx.lineTo(X([q, gy1]), Y([q, gy1])); ctx.stroke();
        ctx.textAlign = "left"; ctx.textBaseline = "bottom";
        ctx.fillText(lng + "° E", X([q, gy1]) + 5, Y([q, gy1]));
      });

      // coastline
      var trace = function () {
        ctx.beginPath();
        for (var i = 0; i < shape.length; i++) {
          var r = shape[i];
          ctx.moveTo(X(r[0]), Y(r[0]));
          for (var j = 1; j < r.length; j++) ctx.lineTo(X(r[j]), Y(r[j]));
          ctx.closePath();
        }
      };
      trace();
      var fill = ctx.createLinearGradient(0, cy - SPANY * s * 0.5, 0, cy + SPANY * s * 0.5);
      fill.addColorStop(0, "rgba(200,169,107,0.11)");
      fill.addColorStop(1, "rgba(200,169,107,0.02)");
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = "rgba(200,169,107,0.14)";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = "rgba(236,217,174,0.78)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // stores: each one is a real point of sale, lit from west to east
      var n = points.length;
      var rad = small ? 2.4 : 3.2;
      ctx.globalCompositeOperation = "lighter";
      for (var i2 = 0; i2 < n; i2++) {
        var t0 = 0.34 + 0.5 * (n > 1 ? i2 / (n - 1) : 0);
        var a = clamp((pB - t0) / 0.14, 0, 1);
        if (a <= 0) continue;
        var x = X(points[i2]), y = Y(points[i2]);
        var gr = (small ? 13 : 18) * (0.6 + 0.4 * a);
        var g = ctx.createRadialGradient(x, y, 0, x, y, gr);
        g.addColorStop(0, "rgba(236,217,174," + 0.5 * a + ")");
        g.addColorStop(1, "rgba(236,217,174,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, gr, 0, Math.PI * 2); ctx.fill();
        if (a < 1) {
          ctx.strokeStyle = "rgba(236,217,174," + 0.6 * (1 - a) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(x, y, rad + a * 20, 0, Math.PI * 2); ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = "source-over";
      for (var i3 = 0; i3 < n; i3++) {
        var t1 = 0.34 + 0.5 * (n > 1 ? i3 / (n - 1) : 0);
        var a1 = clamp((pB - t1) / 0.14, 0, 1);
        if (a1 <= 0) continue;
        ctx.fillStyle = "rgba(246,239,224," + a1 + ")";
        ctx.beginPath(); ctx.arc(X(points[i3]), Y(points[i3]), rad * easeOut(a1), 0, Math.PI * 2); ctx.fill();
      }

      // provincial capitals that host at least one store
      var la = smooth(0.8, 1, pB);
      if (la > 0) {
        if ("letterSpacing" in ctx) ctx.letterSpacing = "0.2em";
        ctx.fillStyle = "rgba(236,230,218," + 0.82 * la + ")";
        ctx.textAlign = "center"; ctx.textBaseline = "bottom";
        labels.forEach(function (l) {
          // keep the label inside the stage on narrow screens
          var half = ctx.measureText(l.t).width / 2 + 10;
          ctx.fillText(l.t, clamp(X(l.xy) + 1, half, W - half), Y(l.xy) - (small ? 9 : 12));
        });
      }
      ctx.restore();
    }

    function draw(now) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var pA = clamp(p / 0.42, 0, 1);
      var pB = clamp((p - 0.22) / 0.52, 0, 1);
      var pC = clamp((p - 0.8) / 0.2, 0, 1);
      var cx = W / 2, cy = H * 0.46;

      // a warm lamp over black velvet
      var g = ctx.createRadialGradient(cx, cy - H * 0.12, 0, cx, cy, Math.max(W, H) * 0.8);
      g.addColorStop(0, "rgba(108,82,44," + (0.36 - 0.12 * pB) + ")");
      g.addColorStop(0.42, "rgba(44,34,22,0.24)");
      g.addColorStop(1, "rgba(11,10,9,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      drawIsland(cx, H * 0.47, pB, pC);
      drawDial(cx, cy, pA, now);

      // DOM layers
      var to = 1 - smooth(0.3, 0.78, pA);
      title.style.opacity = to;
      title.style.visibility = to <= 0.002 ? "hidden" : "visible";
      title.style.transform = "translateY(-50%) scale(" + (1 + easeIn(pA) * 6.5).toFixed(4) + ")";
      word.style.setProperty("--sheen", (30 + p * 260).toFixed(1) + "%");
      var io = 1 - smooth(0.015, 0.13, p);
      intro.style.opacity = io;
      intro.style.visibility = io <= 0.002 ? "hidden" : "visible";
      intro.style.transform = "translateY(" + (-p * 160).toFixed(1) + "px)";
      mid.style.opacity = smooth(0.5, 0.62, p);
      var eo = smooth(0.8, 0.93, p);
      end.style.opacity = eo;
      end.style.visibility = eo <= 0.002 ? "hidden" : "visible";
      end.style.transform = "translateY(" + ((1 - eo) * 26).toFixed(1) + "px)";
      nav.classList.toggle("show-brand", p > 0.3);
    }

    function frame(now) {
      raf = 0;
      if (!visible) return;
      measure();
      if (p < 0) p = target; // first frame: no intro glide
      var diff = target - p;
      p = Math.abs(diff) < 0.0004 ? target : p + diff * 0.09;
      var dialOn = p < 0.42;
      if (dialOn || p !== lastDrawnP) { draw(Date.now()); lastDrawnP = p; }
      raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && visible) raf = requestAnimationFrame(frame); }

    if ("ResizeObserver" in window) new ResizeObserver(function () { resize(); kick(); }).observe(stage);
    else window.addEventListener("resize", resize);
    resize();
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (!visible) nav.classList.add("show-brand");
        kick();
      }).observe(heroEl);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { lastDrawnP = -2; });
    kick();

    return { setStores: setStores };
  })();

  /* ------------------------------------------------------------------ */
  /* Data                                                                */
  /* ------------------------------------------------------------------ */
  function loadData() {
    return fetch("/api/data", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (d) {
        var stores = (Array.isArray(d && d.stores) ? d.stores : []).filter(function (s) {
          return s && isFinite(Number(s.lat)) && isFinite(Number(s.lng)) && s.lat != null && s.lng != null;
        }).map(function (s) {
          return Object.assign({}, s, { lat: Number(s.lat), lng: Number(s.lng), brands: Array.isArray(s.brands) ? s.brands : [] });
        });
        stores.sort(function (a, b) {
          return norm(a.city).localeCompare(norm(b.city), "it") || norm(a.name).localeCompare(norm(b.name), "it");
        });
        return { brands: Array.isArray(d && d.brands) ? d.brands : [], stores: stores };
      });
  }

  function brandCount(name) {
    return DATA.stores.filter(function (s) { return s.brands.indexOf(name) >= 0; }).length;
  }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }

  /* ------------------------------------------------------------------ */
  /* Figures + brands                                                    */
  /* ------------------------------------------------------------------ */
  function renderFigures() {
    var cities = {}, provs = {};
    DATA.stores.forEach(function (s) {
      if (s.city) cities[norm(s.city)] = 1;
      if (s.province) provs[norm(s.province)] = 1;
    });
    var nC = Object.keys(cities).length, nP = Object.keys(provs).length, nS = DATA.stores.length;
    var set = function (k, v) { var el = $('[data-fig="' + k + '"]'); if (el) el.textContent = v; };
    set("brands", DATA.brands.length);
    set("stores", nS);
    set("cities", nC);
    set("provinces", nP);
    $("#heroCount").innerHTML = "<em>" + nS + "</em> " + (nS === 1 ? "gioielleria" : "gioiellerie") +
      (nC ? " in <em>" + nC + "</em> " + (nC === 1 ? "città" : "città") + " dell’isola" : "");
  }

  // Presentation only: how each known logo file sits on a dark plate.
  function logoClass(b) {
    var k = norm(b.id) + " " + norm(b.name);
    return /aquaforte|garmin|milor|burroni/.test(k) ? "brand__logo brand__logo--mono" : "brand__logo";
  }
  function logoSrc(b) {
    // The Burroni file is white on an opaque black square: use its transparent twin.
    return /\/assets\/logo-burroni\.png$/.test(b.logo) ? "/assets/logo-burroni-light.png" : b.logo;
  }

  function renderBrands() {
    var grid = $("#brandsGrid");
    grid.setAttribute("data-n", DATA.brands.length);
    grid.innerHTML = DATA.brands.map(function (b, i) {
      var n = brandCount(b.name);
      var plate = b.logo
        ? '<img class="' + logoClass(b) + '" src="' + esc(logoSrc(b)) + '" alt="' + esc(b.name) + '" decoding="async" />'
        : '<span class="brand__name">' + esc(b.name) + "</span>";
      return '<button type="button" class="brand" data-brand="' + esc(b.name) + '" data-reveal style="--d:' + (i % 4) * 0.08 + 's"' +
        ' aria-label="' + esc(b.name) + ": " + plural(n, "gioielleria", "gioiellerie") + ', mostra sulla mappa">' +
        '<span class="brand__plate">' + plate + "</span>" +
        '<span class="brand__meta"><b>' + esc(b.name) + '</b><span class="brand__go">' + plural(n, "gioielleria", "gioiellerie") + "</span></span>" +
        "</button>";
    }).join("");
    $$(".brand", grid).forEach(function (el) {
      reveal(el);
      var img = $("img", el);
      // logos drawn inside a square canvas carry their own margins: give them more room
      var fit = function () {
        if (img.naturalWidth && img.naturalWidth / img.naturalHeight < 1.6) img.classList.add("brand__logo--tall");
      };
      if (img) { if (img.complete) fit(); else img.addEventListener("load", fit); }
      if (img) img.addEventListener("error", function () {
        var s = document.createElement("span");
        s.className = "brand__name";
        s.textContent = el.getAttribute("data-brand");
        img.replaceWith(s);
      });
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty("--mx", ((e.clientX - r.left) / r.width) * 100 + "%");
        el.style.setProperty("--my", ((e.clientY - r.top) / r.height) * 100 + "%");
      });
      el.addEventListener("click", function () {
        locator.setBrand(el.getAttribute("data-brand"));
        $("#rete").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Store locator                                                       */
  /* ------------------------------------------------------------------ */
  var locator = (function () {
    var listEl = $("#storeList"), countEl = $("#resultCount"), chipsEl = $("#brandChips"), qEl = $("#q");
    var map = null, markers = {}, group = null;
    var state = { q: "", brand: "", active: null };

    function address(s) {
      var a = String(s.address || "").trim().replace(/,\s*$/, "");
      var c = String(s.city || "").trim();
      var first = norm(c).split(/\s+/)[0] || "";
      if (c && !(first.length > 3 && norm(a).indexOf(first) >= 0)) {
        a += (a ? " · " : "") + c + (s.province ? " (" + String(s.province).toUpperCase() + ")" : "");
      }
      return a;
    }
    function dirUrl(s) {
      return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(s.lat + "," + s.lng);
    }
    function telHref(ph) {
      var d = String(ph || "").replace(/[^\d+]/g, "");
      if (d.replace(/\D/g, "").length < 6) return "";
      return "tel:" + (d.charAt(0) === "+" ? d : "+39" + d);
    }
    function haystack(s) {
      return norm([s.name, s.address, s.city, s.province, s.cap, s.brands.join(" ")].join(" "));
    }
    function filtered() {
      var tokens = norm(state.q).split(/\s+/).filter(Boolean);
      return DATA.stores.filter(function (s) {
        if (state.brand && s.brands.indexOf(state.brand) < 0) return false;
        if (!tokens.length) return true;
        var h = s._h || (s._h = haystack(s));
        return tokens.every(function (t) { return h.indexOf(t) >= 0; });
      });
    }

    function initMap() {
      if (!window.L) return;
      map = L.map("map", { scrollWheelZoom: false, zoomControl: false, attributionControl: true, zoomSnap: 0.25 })
        .setView([37.55, 14.05], 7.5);
      map.attributionControl.setPrefix(false);
      L.control.zoom({ position: "bottomright", zoomInTitle: "Ingrandisci", zoomOutTitle: "Riduci" }).addTo(map);
      // Esri Dark Gray Canvas: free, no API key (base + labels).
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
        attribution: "Tiles &copy; Esri", maxZoom: 16,
      }).addTo(map);
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 16,
      }).addTo(map);
      group = L.layerGroup().addTo(map);
      map.on("popupclose", function () { setActive(null); });
    }

    function popupHtml(s) {
      var tel = telHref(s.phone);
      return '<div class="pop__name">' + esc(s.name) + "</div>" +
        '<div class="pop__addr">' + esc(address(s)) + "</div>" +
        (s.brands.length ? '<div class="pop__tags">' + s.brands.map(esc).join(" · ") + "</div>" : "") +
        '<div class="pop__links"><a href="' + dirUrl(s) + '" target="_blank" rel="noopener noreferrer">Indicazioni</a>' +
        (tel ? '<a href="' + tel + '">Chiama</a>' : "") + "</div>";
    }

    function buildMarkers() {
      if (!map) return;
      DATA.stores.forEach(function (s) {
        var m = L.marker([s.lat, s.lng], {
          icon: L.divIcon({ className: "pin-wrap", html: '<span class="pin"></span>', iconSize: [44, 44], iconAnchor: [22, 22], popupAnchor: [0, -8] }),
          title: s.name, alt: s.name, riseOnHover: true,
        }).bindPopup(popupHtml(s), { maxWidth: 280, closeButton: true, autoPanPadding: [24, 80] });
        m.on("click", function () { select(s.id, "map"); });
        markers[s.id] = m;
      });
    }

    function setActive(id) {
      state.active = id;
      $$(".store", listEl).forEach(function (li) { li.classList.toggle("is-active", li.getAttribute("data-id") === String(id)); });
      Object.keys(markers).forEach(function (k) {
        var el = markers[k].getElement();
        var pin = el && el.querySelector(".pin");
        if (pin) pin.classList.toggle("is-active", k === String(id));
      });
    }

    function select(id, from) {
      var s = DATA.stores.filter(function (x) { return String(x.id) === String(id); })[0];
      if (!s) return;
      var m = markers[s.id];
      if (from === "list" && map && m) {
        if (!isDesktop.matches) $("#map").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
        var z = Math.max(map.getZoom(), 14);
        var open = function () { m.openPopup(); setActive(s.id); };
        if (reduced) { map.setView([s.lat, s.lng], z); open(); }
        else { map.once("moveend", open); map.flyTo([s.lat, s.lng], z, { duration: 1.2 }); }
      }
      setActive(s.id);
      if (from === "map" && isDesktop.matches) {
        var li = $('.store[data-id="' + (window.CSS && CSS.escape ? CSS.escape(String(s.id)) : s.id) + '"]', listEl);
        if (li) listEl.scrollTo({ top: li.offsetTop - 12, behavior: reduced ? "auto" : "smooth" });
      }
    }

    function renderChips() {
      var html = '<button type="button" class="chip" data-brand="" aria-pressed="' + (!state.brand) + '">Tutti i marchi</button>';
      html += DATA.brands.map(function (b) {
        return '<button type="button" class="chip" data-brand="' + esc(b.name) + '" aria-pressed="' + (state.brand === b.name) + '">' +
          esc(b.name) + "<sup>" + brandCount(b.name) + "</sup></button>";
      }).join("");
      chipsEl.innerHTML = html;
      $$(".chip", chipsEl).forEach(function (c) {
        c.addEventListener("click", function () { setBrand(c.getAttribute("data-brand")); });
      });
    }

    function render(fit) {
      var items = filtered();
      var total = DATA.stores.length;
      countEl.innerHTML = items.length === total
        ? "<b>" + total + "</b> " + (total === 1 ? "gioielleria" : "gioiellerie")
        : "<b>" + items.length + "</b> di " + total + (state.brand ? " · " + esc(state.brand) : "");

      if (!items.length) {
        listEl.innerHTML = '<li class="locator__empty"><p>Nessuna gioielleria per questa ricerca.</p>' +
          '<button type="button" class="textbtn" id="resetFilters">Azzera i filtri</button></li>';
        $("#resetFilters").addEventListener("click", function () { qEl.value = ""; state.q = ""; setBrand(""); });
      } else {
        listEl.innerHTML = items.map(function (s, i) {
          var tel = telHref(s.phone);
          return '<li class="store' + (String(state.active) === String(s.id) ? " is-active" : "") + '" data-id="' + esc(s.id) + '">' +
            '<button type="button" class="store__btn">' +
            '<span class="store__no">' + pad2(i + 1) + "</span>" +
            '<span class="store__name">' + esc(s.name) + "</span>" +
            '<span class="store__addr">' + esc(address(s)) + "</span>" +
            (s.brands.length ? '<span class="store__tags">' + s.brands.map(function (b) { return "<span>" + esc(b) + "</span>"; }).join("") + "</span>" : "") +
            "</button>" +
            '<div class="store__links"><a href="' + dirUrl(s) + '" target="_blank" rel="noopener noreferrer"><span>Indicazioni</span></a>' +
            (tel ? '<a href="' + tel + '"><span>Chiama ' + esc(s.phone) + "</span></a>" : "") + "</div></li>";
        }).join("");
        $$(".store", listEl).forEach(function (li) {
          $(".store__btn", li).addEventListener("click", function () { select(li.getAttribute("data-id"), "list"); });
        });
      }

      if (map) {
        var keep = {};
        items.forEach(function (s) { keep[s.id] = 1; });
        Object.keys(markers).forEach(function (k) {
          var on = group.hasLayer(markers[k]);
          if (keep[k] && !on) group.addLayer(markers[k]);
          if (!keep[k] && on) group.removeLayer(markers[k]);
        });
        if (fit && items.length) {
          map.closePopup();
          var b = L.latLngBounds(items.map(function (s) { return [s.lat, s.lng]; }));
          map.flyToBounds(b, { padding: [56, 56], maxZoom: items.length === 1 ? 14 : 13, duration: reduced ? 0 : 0.9, animate: !reduced });
        }
      }
    }

    function setBrand(name) {
      state.brand = name || "";
      $$(".chip", chipsEl).forEach(function (c) {
        c.setAttribute("aria-pressed", String(c.getAttribute("data-brand") === state.brand));
      });
      render(true);
    }

    var qTimer = 0;
    qEl.addEventListener("input", function () {
      clearTimeout(qTimer);
      qTimer = setTimeout(function () { state.q = qEl.value; render(true); }, 160);
    });

    function start() {
      var cities = {};
      DATA.stores.forEach(function (s) { if (s.city) cities[s.city.trim()] = 1; });
      $("#cityList").innerHTML = Object.keys(cities).sort(function (a, b) { return a.localeCompare(b, "it"); })
        .map(function (c) { return '<option value="' + esc(c) + '"></option>'; }).join("");
      initMap();
      buildMarkers();
      renderChips();
      render(false);
      if (map) {
        Object.keys(markers).forEach(function (k) { group.addLayer(markers[k]); });
        if (DATA.stores.length) {
          map.fitBounds(L.latLngBounds(DATA.stores.map(function (s) { return [s.lat, s.lng]; })), { padding: [40, 40] });
        }
      }
    }

    function fail(retry) {
      countEl.textContent = "";
      listEl.innerHTML = '<li class="locator__empty"><p>L’elenco non è disponibile in questo momento.</p>' +
        '<button type="button" class="textbtn" id="retryData">Riprova</button></li>';
      $("#retryData").addEventListener("click", retry);
    }

    return { start: start, setBrand: setBrand, fail: fail };
  })();

  /* ------------------------------------------------------------------ */
  /* Resellers: contacts + request form                                  */
  /* ------------------------------------------------------------------ */
  var formBrands = {};
  function renderContacts() {
    var rows = [];
    if (CONTACT.email) rows.push('<a href="mailto:' + esc(CONTACT.email) + '"><small>Email</small>' + esc(CONTACT.email) + "</a>");
    if (CONTACT.phone) rows.push('<a href="tel:' + esc(CONTACT.phone.replace(/[^\d+]/g, "")) + '"><small>Telefono</small>' + esc(CONTACT.phone) + "</a>");
    if (CONTACT.whatsapp) rows.push('<a href="https://wa.me/' + esc(CONTACT.whatsapp) + '" target="_blank" rel="noopener noreferrer"><small>WhatsApp</small>Scrivici</a>');
    if (CONTACT.address) rows.push("<div><small>Sede</small>" + esc(CONTACT.address) + "</div>");
    $("#contacts").innerHTML = rows.join("");
    $("#legalExtra").textContent = CONTACT.vat ? "P.IVA " + CONTACT.vat : "";

    var canSend = Boolean(CONTACT.email || CONTACT.whatsapp);
    $("#formSubmit").disabled = !canSend;
    $("#formNote").textContent = canSend ? "" : "Modulo non ancora attivo: i recapiti dell’agenzia sono in aggiornamento.";
  }
  function renderFormBrands() {
    var el = $("#formBrands");
    el.innerHTML = DATA.brands.map(function (b) {
      return '<button type="button" class="chip" aria-pressed="false" data-brand="' + esc(b.name) + '">' + esc(b.name) + "</button>";
    }).join("");
    $$(".chip", el).forEach(function (c) {
      c.addEventListener("click", function () {
        var n = c.getAttribute("data-brand");
        formBrands[n] = !formBrands[n];
        c.setAttribute("aria-pressed", String(formBrands[n]));
      });
    });
    if (!DATA.brands.length) el.closest(".field").classList.add("hidden");
  }
  $("#resellerForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, ok = true;
    ["store", "city"].forEach(function (n) {
      var input = f.elements[n], bad = !input.value.trim();
      input.closest(".field").classList.toggle("is-invalid", bad);
      if (bad && ok) { input.focus(); ok = false; }
    });
    if (!ok) { $("#formNote").textContent = "Indica il nome della gioielleria e la città."; return; }
    var brands = Object.keys(formBrands).filter(function (k) { return formBrands[k]; });
    var lines = [
      "Gioielleria: " + f.elements.store.value.trim(),
      "Città: " + f.elements.city.value.trim(),
      f.elements.name.value.trim() ? "Referente: " + f.elements.name.value.trim() : "",
      brands.length ? "Marchi di interesse: " + brands.join(", ") : "",
      f.elements.message.value.trim() ? "\n" + f.elements.message.value.trim() : "",
    ].filter(Boolean).join("\n");
    var subject = "Richiesta rivenditore — " + f.elements.store.value.trim() + ", " + f.elements.city.value.trim();
    // WhatsApp first (agency choice, 1-dic-2026); email only as a fallback.
    if (CONTACT.whatsapp) {
      window.open("https://wa.me/" + CONTACT.whatsapp + "?text=" + encodeURIComponent(subject + "\n\n" + lines), "_blank", "noopener");
      $("#formNote").textContent = "Abbiamo preparato il messaggio su WhatsApp: controlla e invia.";
    } else if (CONTACT.email) {
      window.location.href = "mailto:" + CONTACT.email + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(lines);
      $("#formNote").textContent = "Abbiamo preparato l’email nel tuo programma di posta: controlla e invia.";
    }
  });

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */
  renderContacts();
  function boot() {
    loadData().then(function (d) {
      DATA = d;
      hero.setStores(d.stores);
      renderFigures();
      renderBrands();
      renderFormBrands();
      locator.start();
    }).catch(function (err) {
      console.warn("[timeless] dati non disponibili:", err);
      locator.fail(boot);
    });
  }
  boot();
})();
