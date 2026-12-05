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

// Live homelab status. Data is pushed by the lab to /api/status (a Cloudflare
// Pages Function); this only reads it. Everything is written with textContent.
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

  function load() {
    if (document.visibilityState === "hidden") return;
    fetch("/api/status", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.latest && d.latest.up) render(d);
        else unavailable();
      })
      .catch(unavailable);
  }
  load();
  setInterval(load, 60000);
})();
