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
  var el = document.querySelector("[data-season]");
  if (!el) return;
  var m = new Date().getMonth() + 1;
  el.textContent = m >= 4 && m <= 10
    ? "riding season: open 🚲"
    : "riding season: closed · homelab season ❄️";
})();
