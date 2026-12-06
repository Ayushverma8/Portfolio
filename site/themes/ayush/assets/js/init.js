// Runs before first paint: apply saved theme and the current season.
(function () {
      var t = localStorage.getItem("theme");
      if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
      var m = new Date().getMonth() + 1;
      document.documentElement.dataset.season = m >= 4 && m <= 10 ? "summer" : "winter";
    })();
