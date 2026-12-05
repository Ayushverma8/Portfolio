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

// Live homelab status. Data is pushed by the lab to /api/status (a Cloudflare
// Pages Function); this only reads it. Everything is written with textContent.
(function () {
  var box = document.querySelector("[data-live]");
  if (!box || !window.fetch) return;
  var $ = function (sel) { return box.querySelector(sel); };
  var badge = $("[data-live-badge]"), vitals = $("[data-vitals]");
  var spark = $("[data-spark]"), availText = $("[data-avail-text]");
  var FRESH_MS = 15 * 60 * 1000, shown = false;

  function ago(ms) {
    var m = Math.max(0, Math.round(ms / 60000));
    if (m < 1) return "just now";
    if (m < 60) return m + " min ago";
    var h = Math.round(m / 60);
    return h < 48 ? h + " h ago" : Math.round(h / 24) + " d ago";
  }

  function render(d) {
    var s = d.latest, age = Date.now() - s.at, fresh = age < FRESH_MS;
    var roles = Object.keys(s.up), ok = roles.filter(function (k) { return s.up[k]; }).length;
    shown = true;

    box.querySelectorAll("[data-role]").forEach(function (li) {
      var v = s.up[li.dataset.role];
      li.classList.toggle("up", fresh && v === true);
      li.classList.toggle("down", v === false);
    });
    if (badge) {
      badge.className = "live-badge " + (fresh ? "fresh" : "stale");
      badge.textContent = fresh ? "live, " + ago(age) : "last seen " + ago(age);
    }
    if (vitals) {
      vitals.textContent = "";
      [[ok + "/" + roles.length, " up"], [s.uptime_days + " d", " uptime"], [s.cpu + "%", " cpu"], [s.ram + "%", " ram"],
       [s.backup_ok ? "ok" : "failed", " backups"]].forEach(function (pair, i) {
        var b = document.createElement("b");
        b.textContent = pair[0];
        vitals.append(i ? " · " : "", b, pair[1]);
      });
    }
    if (spark && Array.isArray(d.spark) && d.spark.length) {
      spark.textContent = "";
      d.spark.forEach(function (p) {
        var i = document.createElement("span");
        i.style.height = Math.max(12, Math.min(100, +p || 0)) + "%";
        if (p < 100) i.className = "bad";
        spark.appendChild(i);
      });
      if (availText) availText.textContent = d.availability_24h != null ? "24 h · " + d.availability_24h + "%" : "";
    }
  }

  function unavailable() {
    if (shown || !badge) return;
    badge.className = "live-badge";
    badge.textContent = "status unavailable";
  }

  function load() {
    if (document.visibilityState === "hidden") return;
    fetch("/api/status", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.latest && d.latest.up) render(d); else unavailable(); })
      .catch(unavailable);
  }
  load();
  setInterval(load, 60000);
})();
