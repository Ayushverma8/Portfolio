// Interactive architecture map for /homelab/.
// Plain SVG + vanilla JS: drag nodes, click for details, live status, animated traffic,
// path highlighting, and an "engineer / plain English" toggle. Text is only ever set
// with textContent, never HTML.
(function () {
  var root = document.querySelector("[data-archmap]");
  var dataEl = document.getElementById("arch-data");
  if (!root || !dataEl) return;

  var NS = "http://www.w3.org/2000/svg";
  var data = JSON.parse(dataEl.textContent);
  var svg = root.querySelector("svg");
  var gLinks = svg.querySelector("[data-links]");
  var gFlow = svg.querySelector("[data-flow]");
  var gNodes = svg.querySelector("[data-nodes]");
  var panel = root.querySelector("[data-panel]");
  var plain = false;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Narrow screens get their own vertical layout instead of a scaled-down (or scrolling) wide one.
  var NARROW = root.clientWidth < 640;
  var W = NARROW ? 400 : 1000, H = NARROW ? 900 : 620;
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  var STORE = NARROW ? "archmap-layout-v1-narrow" : "archmap-layout-v1";
  var NARROW_POS = { internet: [298, 45], remote: [105, 45], router: [200, 135], sw: [200, 225], node01: [200, 325], node02: [200, 740] };

  // ---------- build the graph ----------
  var nodes = {}, links = [];
  data.nodes.forEach(function (n) {
    var p = NARROW && NARROW_POS[n.id];
    nodes[n.id] = Object.assign({ w: n.kind === "host" ? (NARROW ? 180 : 190) : (NARROW ? 175 : 170), h: 54 }, n, p ? { x: p[0], y: p[1] } : {});
  });

  // place services under their host (2 rows of 4 on wide screens, 2 columns on narrow)
  var byHost = {};
  data.services.forEach(function (s) { (byHost[s.host] = byHost[s.host] || []).push(s); });
  Object.keys(byHost).forEach(function (h) {
    var host = nodes[h], list = byHost[h], perRow = NARROW ? 2 : 4, gap = NARROW ? 190 : 148;
    list.forEach(function (s, i) {
      var row = Math.floor(i / perRow), col = i % perRow;
      var cols = Math.min(perRow, list.length - row * perRow);
      var x = host.x - ((cols - 1) * gap) / 2 + col * gap;
      var y = host.y + (NARROW ? 95 : 120) + row * (NARROW ? 68 : 74);
      nodes[s.id] = Object.assign({ kind: "svc", x: Math.max(60, Math.min(W - 60, x)), y: y, w: NARROW ? 175 : 140, h: 46 }, s);
      links.push({ a: h, b: s.id, speed: "virtual", label: "", plain: "", planned: s.planned });
    });
  });
  links = data.links.concat(links);

  // restore a layout the visitor dragged earlier (their browser only)
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || "{}"); } catch (e) {}
  Object.keys(saved).forEach(function (id) { if (nodes[id]) { nodes[id].x = saved[id][0]; nodes[id].y = saved[id][1]; } });

  // ---------- draw ----------
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  links.forEach(function (l) {
    l.el = el("line", { class: "ln ln-" + l.speed + (l.planned ? " planned" : "") }, gLinks);
    // on narrow screens the long vertical links to node-02 would put their labels over the services
    if (l.label && !(NARROW && (l.b === "node02" || l.speed === "tunnel"))) {
      l.tag = el("text", { class: "ln-label" }, gLinks);
    }
  });

  Object.keys(nodes).forEach(function (id) {
    var n = nodes[id];
    var g = el("g", { class: "nd nd-" + n.kind + (n.planned ? " planned" : ""), tabindex: "0", role: "button", "data-id": id }, gNodes);
    n.g = g;
    n.box = el("rect", { x: -n.w / 2, y: -n.h / 2, width: n.w, height: n.h, rx: n.kind === "svc" ? 9 : 12 }, g);
    n.dot = el("circle", { class: "st", cx: -n.w / 2 + 14, cy: -n.h / 2 + 15, r: 4.5 }, g);
    n.t1 = el("text", { class: "t1", x: -n.w / 2 + 26, y: n.kind === "svc" ? -2 : -4 }, g);
    n.t2 = el("text", { class: "t2", x: -n.w / 2 + 26, y: n.kind === "svc" ? 13 : 14 }, g);
    if (n.planned) {
      var badge = el("text", { class: "badge-planned", x: n.w / 2 - 8, y: -n.h / 2 - 6, "text-anchor": "end" }, g);
      badge.textContent = "PLANNED";
    }
    if (id === "router") {
      var lock = el("text", { class: "lock", x: n.w / 2 - 12, y: 5, "text-anchor": "middle" }, g);
      lock.textContent = "🔒";
    }
  });

  function label() {
    Object.keys(nodes).forEach(function (id) {
      var n = nodes[id];
      n.t1.textContent = plain ? n.plain : n.label;
      n.t2.textContent = plain ? (n.plainDesc || n.plainSub || "") : (n.desc || n.sub || "");
      n.g.setAttribute("aria-label", (plain ? n.plain : n.label) + ": " + (plain ? n.plainInfo : n.info));
    });
    links.forEach(function (l) { if (l.tag) l.tag.textContent = plain ? l.plain : l.label; });
    fit();
  }

  // grow each box to fit its text (labels differ between the two views)
  function fit() {
    Object.keys(nodes).forEach(function (id) {
      var n = nodes[id], base = n.kind === "svc" ? (NARROW ? 175 : 140) : n.kind === "host" ? (NARROW ? 180 : 190) : (NARROW ? 175 : 170);
      if (n.kind === "svc") {
        n.w = base; // fixed width in the grid; trim long text, full text is in the details panel
        [n.t1, n.t2].forEach(function (t) {
          var full = t.textContent, max = base - 34;
          while (t.getComputedTextLength() > max && t.textContent.length > 3) t.textContent = t.textContent.slice(0, -2) + "…";
          if (t.textContent !== full) t.textContent = t.textContent.replace(/…+$/, "").replace(/\s+\S{0,2}$/, "") + "…";
        });
      } else {
        var need = 40 + Math.max(n.t1.getComputedTextLength(), n.t2.getComputedTextLength()) + (id === "router" ? 22 : 0);
        n.w = Math.max(base, Math.ceil(need));
      }
      n.x = Math.max(n.w / 2 + 8, Math.min(W - n.w / 2 - 8, n.x));
      n.box.setAttribute("x", -n.w / 2); n.box.setAttribute("width", n.w);
      n.dot.setAttribute("cx", -n.w / 2 + 14);
      n.t1.setAttribute("x", -n.w / 2 + 26); n.t2.setAttribute("x", -n.w / 2 + 26);
      n.g.querySelectorAll(".badge-planned").forEach(function (b) { b.setAttribute("x", n.w / 2 - 8); });
      n.g.querySelectorAll(".lock").forEach(function (b) { b.setAttribute("x", n.w / 2 - 12); });
    });
    if (gLinks.childNodes.length) layout();
  }

  function layout() {
    Object.keys(nodes).forEach(function (id) {
      var n = nodes[id];
      n.g.setAttribute("transform", "translate(" + n.x + "," + n.y + ")");
    });
    links.forEach(function (l) {
      var a = nodes[l.a], b = nodes[l.b];
      l.el.setAttribute("x1", a.x); l.el.setAttribute("y1", a.y);
      l.el.setAttribute("x2", b.x); l.el.setAttribute("y2", b.y);
      if (l.tag) {
        l.tag.setAttribute("x", (a.x + b.x) / 2);
        l.tag.setAttribute("y", (a.y + b.y) / 2 - 8);
      }
    });
  }

  // ---------- path to the internet (for hover highlighting) ----------
  var adj = {};
  links.forEach(function (l) {
    (adj[l.a] = adj[l.a] || []).push({ to: l.b, l: l });
    (adj[l.b] = adj[l.b] || []).push({ to: l.a, l: l });
  });
  function pathTo(start, goal) {
    var prev = {}, seen = {}, q = [start]; seen[start] = 1;
    while (q.length) {
      var cur = q.shift();
      if (cur === goal) break;
      (adj[cur] || []).forEach(function (e) {
        if (!seen[e.to] && !e.l.planned) { seen[e.to] = 1; prev[e.to] = { from: cur, l: e.l }; q.push(e.to); }
      });
    }
    var out = { nodes: [start], links: [] }, c = goal;
    if (!prev[goal]) return out;
    while (c !== start) { out.links.push(prev[c].l); out.nodes.push(c); c = prev[c].from; }
    return out;
  }
  function highlight(id) {
    svg.classList.toggle("focus", !!id);
    links.forEach(function (l) { l.el.classList.remove("hot"); });
    Object.keys(nodes).forEach(function (k) { nodes[k].g.classList.remove("hot"); });
    if (!id) return;
    var p = id === "remote" ? pathTo("remote", "node01") : pathTo(id, "internet");
    p.links.forEach(function (l) { l.el.classList.add("hot"); });
    p.nodes.concat([id]).forEach(function (k) { nodes[k].g.classList.add("hot"); });
  }

  // ---------- details panel ----------
  var live = null;
  function show(id) {
    var n = nodes[id];
    panel.hidden = false;
    panel.querySelector("[data-p-title]").textContent = plain ? n.plain : n.label;
    panel.querySelector("[data-p-sub]").textContent = plain ? (n.label) : (n.desc || n.sub || "");
    panel.querySelector("[data-p-body]").textContent = plain ? n.plainInfo : n.info;
    var st = panel.querySelector("[data-p-status]"), txt = "";
    if (n.planned) txt = "○ planned: ordered, being set up";
    else if (live && n.role && live.up[n.role] !== undefined) txt = live.up[n.role] ? "● up · checked just now" : "● down right now";
    else if (id === "node01" && live) txt = "● up " + live.uptime_days + " d · cpu " + live.cpu + "% · ram " + live.ram + "%";
    st.textContent = txt;
    st.className = "p-status mono " + (n.planned ? "planned" : txt.indexOf("down") > -1 ? "down" : txt ? "up" : "");
    highlight(id);
  }
  panel.querySelector("[data-p-close]").addEventListener("click", function () { panel.hidden = true; highlight(null); });

  // ---------- dragging (mouse + touch) ----------
  function pt(e) {
    var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    return p.matrixTransform(svg.getScreenCTM().inverse());
  }
  var drag = null;
  gNodes.addEventListener("pointerdown", function (e) {
    var g = e.target.closest(".nd"); if (!g) return;
    var n = nodes[g.dataset.id], p = pt(e);
    drag = { n: n, dx: n.x - p.x, dy: n.y - p.y, moved: false };
    g.setPointerCapture(e.pointerId);
    g.classList.add("dragging");
  });
  gNodes.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var p = pt(e);
    var nx = Math.max(60, Math.min(W - 60, p.x + drag.dx)), ny = Math.max(30, Math.min(H - 30, p.y + drag.dy));
    if (Math.abs(nx - drag.n.x) + Math.abs(ny - drag.n.y) > 1) drag.moved = true;
    drag.n.x = nx; drag.n.y = ny; layout();
  });
  function end() {
    if (!drag) return;
    drag.n.g.classList.remove("dragging");
    if (!drag.moved) show(drag.n.g.dataset.id);
    else {
      var s = {}; Object.keys(nodes).forEach(function (k) { s[k] = [Math.round(nodes[k].x), Math.round(nodes[k].y)]; });
      try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) {}
    }
    drag = null;
  }
  gNodes.addEventListener("pointerup", end);
  gNodes.addEventListener("pointercancel", end);
  gNodes.addEventListener("keydown", function (e) {
    var g = e.target.closest(".nd"); if (!g) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(g.dataset.id); }
  });
  gNodes.addEventListener("pointerover", function (e) { var g = e.target.closest(".nd"); if (g && panel.hidden) highlight(g.dataset.id); });
  gNodes.addEventListener("pointerout", function (e) { if (panel.hidden && !drag) highlight(null); });
  gNodes.addEventListener("focusin", function (e) { var g = e.target.closest(".nd"); if (g) highlight(g.dataset.id); });

  root.querySelector("[data-reset]").addEventListener("click", function () {
    try { localStorage.removeItem(STORE); } catch (e) {}
    location.reload();
  });

  // ---------- engineer / plain-English toggle ----------
  document.querySelectorAll("[data-mode]").forEach(function (b) {
    b.addEventListener("click", function () {
      plain = b.dataset.mode === "plain";
      document.querySelectorAll("[data-mode]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      document.documentElement.classList.toggle("plain-mode", plain);
      label();
      if (!panel.hidden) { var cur = panel.dataset.id; if (cur) show(cur); }
    });
  });
  panel.dataset.id = "";
  var _show = show; show = function (id) { panel.dataset.id = id; _show(id); };

  // ---------- live status ----------
  function applyStatus(s) {
    live = s;
    Object.keys(nodes).forEach(function (id) {
      var n = nodes[id], cls = "";
      if (n.planned) cls = "planned";
      else if (n.role && s.up[n.role] !== undefined) cls = s.up[n.role] ? "up" : "down";
      else if (["internet", "router", "sw", "node01", "remote"].indexOf(id) > -1) cls = "up";
      n.dot.setAttribute("class", "st " + cls);
    });
  }
  fetch("/api/status", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (d && d.latest && d.latest.up && Date.now() - d.latest.at < 15 * 60000) applyStatus(d.latest);
  }).catch(function () {});

  // ---------- animated traffic ----------
  var flows = [];
  var rate = { "3g": 3, "1g": 2, virtual: 0.6, tunnel: 1, backup: 0.5 };
  links.forEach(function (l) {
    var count = l.planned && l.speed !== "backup" ? 0 : Math.round(rate[l.speed] || 1);
    for (var i = 0; i < count; i++) {
      flows.push({ l: l, t: i / count, c: el("circle", { class: "pk pk-" + l.speed, r: l.speed === "3g" ? 3 : 2.2 }, gFlow) });
    }
  });
  var speed = { "3g": 0.0016, "1g": 0.0009, virtual: 0.0005, tunnel: 0.0007, backup: 0.0003 };
  function tick() {
    flows.forEach(function (f) {
      var a = nodes[f.l.a], b = nodes[f.l.b];
      f.t = (f.t + speed[f.l.speed]) % 1;
      f.c.setAttribute("cx", a.x + (b.x - a.x) * f.t);
      f.c.setAttribute("cy", a.y + (b.y - a.y) * f.t);
    });
    requestAnimationFrame(tick);
  }

  label(); layout();
  if (!reduce) requestAnimationFrame(tick); else gFlow.remove();
})();
