(function () {
  var root = document.documentElement;
  var btn = document.querySelector(".theme-toggle");
  if (!btn) return;

  function current() {
    if (root.dataset.theme) return root.dataset.theme;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function sync() {
    btn.setAttribute("aria-pressed", current() === "dark" ? "true" : "false");
  }

  btn.addEventListener("click", function () {
    var next = current() === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    localStorage.setItem("theme", next);
    sync();
  });

  sync();
})();

// Riding season follows the visitor's calendar, not the last build date.
(function () {
  var el = document.querySelector("[data-season-label]");
  if (!el) return;
  var m = new Date().getMonth() + 1;
  el.textContent = m >= 4 && m <= 10
    ? "riding season: open 🚲"
    : "riding season: closed · homelab season ❄️";
})();

// Count numbers up once when they scroll into view (skipped for reduced motion).
(function () {
  var els = document.querySelectorAll("[data-count]");
  if (!els.length || !("IntersectionObserver" in window)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var fmt = new Intl.NumberFormat("en-CA");
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      var el = e.target, end = +el.dataset.count, t0 = null;
      function step(t) {
        if (!t0) t0 = t;
        var k = Math.min((t - t0) / 1200, 1);
        el.textContent = fmt.format(Math.round(end * (1 - Math.pow(1 - k, 3))));
        if (k < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  });
  els.forEach(function (el) { io.observe(el); });
})();

// Live homelab status. Data is pushed by the lab to /api/status (handled by
// the Worker); this only reads it. Everything is written with textContent.
(function () {
  var tile = document.querySelector("[data-live]");
  if (!tile || !window.fetch) return;
  var badge = tile.querySelector("[data-live-badge]");
  var vitals = tile.querySelector("[data-vitals]");
  var avail = tile.querySelector("[data-avail]");
  var spark = tile.querySelector("[data-spark]");
  var availText = tile.querySelector("[data-avail-text]");
  var FRESH_MS = 15 * 60 * 1000;

  function ago(ms) {
    var m = Math.max(0, Math.round(ms / 60000));
    if (m < 1) return "just now";
    if (m < 60) return m + " min ago";
    var h = Math.round(m / 60);
    return h < 48 ? h + " h ago" : Math.round(h / 24) + " d ago";
  }

  function vital(label, value) {
    var b = document.createElement("b");
    b.textContent = value;
    vitals.append(label + " ", b, " · ");
  }

  function render(d) {
    var s = d.latest, age = Date.now() - s.at, fresh = age < FRESH_MS;
    tile.querySelectorAll("[data-role]").forEach(function (li) {
      var v = s.up[li.dataset.role];
      li.classList.toggle("up", fresh && v === true);
      li.classList.toggle("down", v === false);
    });
    badge.className = "live-badge mono " + (fresh ? "fresh" : "stale");
    badge.textContent = fresh ? "live · " + ago(age) : "last seen " + ago(age);
    badge.hidden = false;

    var big = { uptime: s.uptime_days + " d", cpu: s.cpu + "%", ram: s.ram + "%", backup: s.backup_ok ? "✓ ok" : "✗ failed" };
    tile.querySelectorAll("[data-v]").forEach(function (el) { el.textContent = big[el.dataset.v]; });

    if (vitals) {
    vitals.textContent = "";
    vital("up", s.uptime_days + "d");
    vital("cpu", s.cpu + "%");
    vital("ram", s.ram + "%");
    vital("backup", s.backup_ok ? "✓" : "✗");
    vitals.lastChild.remove();
    vitals.hidden = false;
    }

    if (Array.isArray(d.spark) && d.spark.length) {
      spark.textContent = "";
      d.spark.forEach(function (p) {
        var i = document.createElement("span");
        i.style.height = Math.max(12, Math.min(100, +p || 0)) + "%";
        if (p < 100) i.className = "bad";
        spark.appendChild(i);
      });
      availText.textContent = d.availability_24h != null ? "24 h · " + d.availability_24h + "%" : "";
      avail.hidden = false;
    }
  }

  function unavailable() {
    if (badge.classList.contains("fresh") || badge.classList.contains("stale")) return;
    badge.className = "live-badge mono waiting";
    badge.textContent = "status unavailable";
  }

  function load(always) {
    if (!always && document.visibilityState === "hidden") return;
    fetch("/api/status", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.latest && d.latest.up) render(d);
        else unavailable();
      })
      .catch(unavailable);
  }
  load(true);
  setInterval(load, 60000);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") load();
  });
})();

// Email is stored reversed so scrapers reading the HTML don't find it.
(function () {
  document.querySelectorAll("[data-m]").forEach(function (el) {
    var a = el.dataset.m.split("").reverse().join("");
    if (el.hasAttribute("data-copy")) { el.dataset.copy = a; return; }
    if (el.tagName === "A") el.href = "mailto:" + a;
    if (!el.hasAttribute("data-m-keep")) el.textContent = (el.dataset.mPre || "") + a;
  });
})();

// Contact page: copy address, local time in Toronto, cycling subject line.
(function () {
  var copy = document.querySelector("[data-copy]");
  if (copy) {
    copy.addEventListener("click", function () {
      var text = copy.dataset.copy, label = copy.textContent;
      var done = function () {
        copy.textContent = "copied ✓"; copy.classList.add("done");
        setTimeout(function () { copy.textContent = label; copy.classList.remove("done"); }, 1800);
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, function () {});
      else {
        var t = document.createElement("textarea"); t.value = text; document.body.appendChild(t);
        t.select(); try { document.execCommand("copy"); done(); } catch (e) {} t.remove();
      }
    });
  }

  var clock = document.querySelector("[data-clock]");
  if (clock) {
    var tz = document.querySelector("[data-tz]"), doing = document.querySelector("[data-doing]");
    var fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "2-digit", minute: "2-digit", hour12: false });
    var zone = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", timeZoneName: "short" });
    var tick = function () {
      var now = new Date(), hm = fmt.format(now), h = parseInt(hm, 10) % 24;
      var month = +new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", month: "numeric" }).format(now);
      var summer = month >= 4 && month <= 10;
      clock.textContent = hm;
      var part = zone.formatToParts(now).find(function (p) { return p.type === "timeZoneName"; });
      tz.textContent = part ? "(" + part.value + ")" : "";
      doing.textContent =
        h < 6 ? "probably asleep" :
        h < 9 ? (summer ? "probably out on an early ride" : "probably on the first coffee") :
        h < 17 ? "probably at work" :
        h < 21 ? (summer ? "probably on the bike" : "probably in the homelab") :
        "probably winding down";
    };
    tick(); setInterval(tick, 30000);
  }

  var type = document.querySelector("[data-type]");
  if (type && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var items = JSON.parse(type.dataset.type), i = 0;
    setInterval(function () {
      i = (i + 1) % items.length;
      var word = items[i], n = 0;
      type.textContent = "";
      var step = setInterval(function () {
        type.textContent = word.slice(0, ++n);
        if (n >= word.length) clearInterval(step);
      }, 45);
    }, 3200);
  }
})();

// 404 page: show the path the visitor tried (as text, never HTML).
(function () {
  var els = document.querySelectorAll("[data-path]");
  if (!els.length) return;
  var p = location.pathname;
  try { p = decodeURI(p); } catch (e) {}
  p = p.slice(0, 80);
  els.forEach(function (el) { el.textContent = p; });
})();

// Keyboard shortcuts: g then h/l/r/p/c to navigate, t for theme, ? for help.
(function () {
  var go = { h: "/", l: "/homelab/", r: "/rides/", p: "/projects/", c: "/contact/" };
  var pending = false, timer;
  var help = document.querySelector("[data-keys]");
  document.addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;
    var k = e.key.toLowerCase();
    if (pending) {
      pending = false; clearTimeout(timer);
      if (go[k]) { e.preventDefault(); location.href = go[k]; }
      return;
    }
    if (k === "g") { pending = true; timer = setTimeout(function () { pending = false; }, 1200); return; }
    if (k === "t") { var b = document.querySelector(".theme-toggle"); if (b) b.click(); return; }
    if (e.key === "?" && help) { help.hidden = !help.hidden; return; }
    if (e.key === "Escape" && help) help.hidden = true;
  });
})();

// 90-day uptime bars and incidents from /api/uptime (text only, never HTML).
(function () {
  var box = document.querySelector("[data-uptime]");
  if (!box || !window.fetch) return;
  fetch("/api/uptime", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !d.days || !d.days.length) return;
    var bars = box.querySelector("[data-ubars]");
    bars.textContent = "";
    d.days.forEach(function (x) {
      var s = document.createElement("span");
      if (x.pct === null) s.className = "none";
      else if (x.pct < 95) s.className = "bad";
      else if (x.pct < 99.5) s.className = "warn";
      s.title = x.d + (x.pct === null ? ": not tracked yet" : ": " + x.pct + "%");
      bars.appendChild(s);
    });
    box.querySelector("[data-uptime-overall]").textContent = d.overall === null ? "—" : d.overall + "% over " + d.tracked_days + " day" + (d.tracked_days === 1 ? "" : "s");
    box.querySelector("[data-uptime-since]").textContent = d.tracked_days < 90 ? "tracking since " + d.days.find(function (x) { return x.pct !== null; }).d : "";
    var ul = box.querySelector("[data-incidents]");
    ul.textContent = "";
    if (!d.incidents.length) {
      var li = document.createElement("li"); li.className = "ok"; li.textContent = "No incidents recorded."; ul.appendChild(li);
    }
    d.incidents.forEach(function (i) {
      var li = document.createElement("li"), b = document.createElement("b");
      b.textContent = new Date(i.start).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Toronto" });
      li.append(b, " · " + i.what + " · " + i.mins + " min");
      ul.appendChild(li);
    });
  }).catch(function () {});
})();
