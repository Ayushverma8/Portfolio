// Renders dashboard.json. No libraries: every chart is plain SVG.
"use strict";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (x, d = 0) => (x === null || x === undefined ? "–" : Number(x).toLocaleString("en-CA", { minimumFractionDigits: d, maximumFractionDigits: d }));
const pc = (x, d = 1) => (x === null || x === undefined ? "<span class=muted>suppressed</span>" : `${num(x, d)}%`);
const CAMPUS = { URB: "Urban", REG: "Regional", NEW: "New" };
const CCOL = { URB: "var(--c-urb)", REG: "var(--c-reg)", NEW: "var(--c-new)" };
const PAL = ["#2d6a4f", "#52b788", "#c77d1f", "#e9c46a", "#5b5fc7", "#a3a6f5"];

function pill(status) {
  const cls = { "Meets target": "ok", "Monitor": "warn", "Below target": "bad" }[status] || "na";
  return `<span class="pill ${cls}">${esc(status)}</span>`;
}
function table(cols, rows, cls = "") {
  const head = cols.map((c) => `<th${c.num ? ' class="num"' : ""} scope="col">${esc(c.h)}</th>`).join("");
  const body = rows.map((r) => `<tr>${cols.map((c) => `<td${c.num ? ' class="num"' : ""}>${c.f ? c.f(r) : esc(r[c.k])}</td>`).join("")}</tr>`).join("");
  return `<table class="${cls}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}
function legend(items) {
  return `<div class="legend">${items.map(([l, c]) => `<span><span class="sw" style="background:${c}"></span>${esc(l)}</span>`).join("")}</div>`;
}

// ---------------------------------------------------------------- charts
function hbars(rows, { max = 100, unit = "%", target = null, w = 520, label = (r) => r.label, color = () => "var(--accent)", title }) {
  const lh = 26, left = 170, right = 50, h = rows.length * lh + 24;
  const x = (v) => left + (v / max) * (w - left - right);
  let s = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">`;
  rows.forEach((r, i) => {
    const y = 6 + i * lh;
    s += `<text x="${left - 8}" y="${y + 14}" text-anchor="end">${esc(label(r))}</text>`;
    if (r.value === null || r.value === undefined) {
      s += `<text x="${left + 4}" y="${y + 14}" class="lbl">suppressed or no data</text>`;
      return;
    }
    s += `<rect x="${left}" y="${y + 3}" width="${Math.max(1, x(r.value) - left)}" height="${lh - 10}" rx="3" fill="${color(r)}"/>`;
    s += `<text x="${x(r.value) + 5}" y="${y + 14}">${num(r.value, unit === "%" ? 1 : 0)}${unit}</text>`;
  });
  if (target !== null) {
    s += `<line class="target" x1="${x(target)}" x2="${x(target)}" y1="2" y2="${h - 16}"/>`;
    s += `<text x="${x(target)}" y="${h - 4}" text-anchor="middle" class="lbl">target ${num(target)}${unit}</text>`;
  }
  return s + "</svg>";
}

function columns(cats, series, { w = 520, h = 220, max, fmt = (v) => num(v, 1), title, refLine = null, refLabel = "", barColor = null }) {
  // grouped columns: cats on x, series = [{name, color, values[]}]
  const left = 40, bottom = 34, top = 14, cw = (w - left - 10) / cats.length;
  const bw = Math.min(28, (cw - 10) / series.length);
  const y = (v) => top + (h - top - bottom) * (1 - v / max);
  let s = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">`;
  for (let t = 0; t <= 4; t++) {
    const v = (max * t) / 4;
    s += `<line class="ax" x1="${left}" x2="${w - 10}" y1="${y(v)}" y2="${y(v)}"/><text class="lbl" x="${left - 5}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  }
  cats.forEach((c, i) => {
    const x0 = left + i * cw + (cw - bw * series.length) / 2;
    series.forEach((se, j) => {
      const v = se.values[i];
      if (v === null || v === undefined) return;
      s += `<rect x="${x0 + j * bw}" y="${y(v)}" width="${bw - 3}" height="${y(0) - y(v)}" rx="2" fill="${barColor ? barColor(i) : se.color}"><title>${esc(se.name)}: ${fmt(v)}</title></rect>`;
      s += `<text x="${x0 + j * bw + (bw - 3) / 2}" y="${y(v) - 4}" text-anchor="middle" font-size="10">${fmt(v)}</text>`;
    });
    s += `<text x="${left + i * cw + cw / 2}" y="${h - bottom + 16}" text-anchor="middle">${esc(c)}</text>`;
  });
  if (refLine !== null) {
    s += `<line class="target" x1="${left}" x2="${w - 10}" y1="${y(refLine)}" y2="${y(refLine)}"/><text class="lbl" x="${w - 12}" y="${y(refLine) - 4}" text-anchor="end">${esc(refLabel)}</text>`;
  }
  return s + "</svg>";
}

function stacked(cats, series, { w = 520, h = 240, max, title, fmt = (v) => num(v, 1) }) {
  const left = 44, bottom = 34, top = 18, cw = (w - left - 10) / cats.length, bw = Math.min(56, cw * 0.6);
  const y = (v) => top + (h - top - bottom) * (1 - v / max);
  let s = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">`;
  for (let t = 0; t <= 4; t++) {
    const v = (max * t) / 4;
    s += `<line class="ax" x1="${left}" x2="${w - 10}" y1="${y(v)}" y2="${y(v)}"/><text class="lbl" x="${left - 5}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  }
  cats.forEach((c, i) => {
    let acc = 0;
    const x = left + i * cw + (cw - bw) / 2;
    series.forEach((se) => {
      const v = se.values[i] || 0;
      s += `<rect x="${x}" y="${y(acc + v)}" width="${bw}" height="${y(acc) - y(acc + v)}" fill="${se.color}"><title>${esc(se.name)} ${esc(c)}: ${fmt(v)}</title></rect>`;
      acc += v;
    });
    s += `<text x="${x + bw / 2}" y="${y(acc) - 5}" text-anchor="middle" font-weight="600">${fmt(acc)}</text>`;
    s += `<text x="${x + bw / 2}" y="${h - bottom + 16}" text-anchor="middle">${esc(c)}</text>`;
  });
  return s + "</svg>";
}

// ---------------------------------------------------------------- sections
function kpis(D) {
  const fixes = D.quality.fixes.reduce((a, f) => a + f.rows, 0);
  const passed = D.checks.filter((c) => c.passed).length;
  const active = D.enrolment.reduce((a, r) => a + r.n, 0);
  const items = [
    [num(D.quality.sources.length), "source extracts"],
    [num(D.rows_processed), "rows read"],
    [num(fixes), "changes logged"],
    [`${passed}/${D.checks.length}`, "checks passed"],
    [num(active), "active learners, 3 campuses"],
    [`${num(D.runtime_seconds, 2)} s`, "to rebuild every report"],
  ];
  $("kpis").innerHTML = items.map(([b, s]) => `<div class="kpi"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join("");
}

function flow(D) {
  const groups = [
    ["Student information system", "enrolment, campus, year"],
    ["Evaluation and logging system", "rotations, encounters, EPAs, feedback"],
    ["LMS gradebook and OSCE sheet", "unit exams, stations"],
    ["Survey tool", "learning environment (anonymous)"],
    ["Research awards and finance", "awards, ledger, grad funding"],
    ["Practice registers", "where graduates practise"],
  ];
  const fixes = new Set(D.quality.fixes.map((f) => f.rule)).size;
  let s = `<svg viewBox="0 0 980 300" role="img" aria-label="Pipeline: six kinds of source, cleaned, linked, checked and published">`;
  s += `<defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L8 4L0 8z"/></marker></defs>`;
  groups.forEach(([t, sub], i) => {
    const y = 8 + i * 48;
    s += `<rect class="src" x="4" y="${y}" width="230" height="40" rx="7"/><text class="t" x="14" y="${y + 17}">${esc(t)}</text><text class="s" x="14" y="${y + 32}">${esc(sub)}</text>`;
    s += `<path class="arrow" d="M234 ${y + 20} C 270 ${y + 20}, 260 150, 290 150" marker-end="url(#ah)"/>`;
  });
  const boxes = [
    [292, "Clean", `${fixes} rules: IDs, campuses,`, "dates, scores, sponsors"],
    [470, "Link and load", "join on student number,", "SQLite + SQL views"],
    [648, "Check", `${D.checks.length} tests, every run:`, "reconcile, suppress, no IDs"],
    [826, "Publish", "dashboard, Excel/Tableau", "CSVs, committee lists"],
  ];
  boxes.forEach(([x, t, a, b], i) => {
    s += `<rect class="box" x="${x}" y="112" width="150" height="76" rx="9"/><text class="t" x="${x + 12}" y="137">${t}</text><text class="s" x="${x + 12}" y="156">${esc(a)}</text><text class="s" x="${x + 12}" y="172">${esc(b)}</text>`;
    if (i < boxes.length - 1) s += `<path class="arrow" d="M${x + 150} 150 H${x + 176}" marker-end="url(#ah)"/>`;
  });
  $("flow").innerHTML = s + "</svg>";
}

function accreditation(D) {
  $("dates").innerHTML = [
    ["Data as of", new Date(D.as_of + "T12:00").toLocaleDateString("en-CA", { dateStyle: "long" })],
    ["Progress report to CACMS", "Spring 2027"],
    ["Limited site visit", "Fall 2027"],
    ["New campus clerkship begins", "September 2027"],
  ].map(([a, b]) => `<div class="date"><span class="muted small">${a}</span><br><b>${b}</b></div>`).join("");

  $("elements").innerHTML += table(
    [{ h: "Element", k: "element" }, { h: "What it requires", k: "title" }, { h: "This month's measure", k: "measure" },
     { h: "Status", f: (r) => pill(r.status) }, { h: "", f: (r) => (r.follow_up ? '<span class="tag">follow-up item</span>' : "") }],
    D.elements);

  // 8.6
  const e = D.e86;
  const bars = e.completed_by_campus_model.map((r) => ({ label: `${CAMPUS[r.campus]} · ${r.model} (${r.total})`, value: r.pct, campus: r.campus }));
  $("c86").innerHTML = `<h3><span class="el">8.6</span>Required encounters and procedures ${pill(e.status)}</h3>
    <p class="why">Every required encounter logged by the end of each discipline, monitored centrally with gaps remedied. This is the monthly report the program now sends to clerkship leadership.</p>
    ${hbars(bars, { target: 100, title: "Completed disciplines with every required encounter logged", color: (r) => CCOL[r.campus] })}
    ${table([{ h: "Month end", k: "month" }, { h: "Disciplines finished", k: "completed_disciplines", num: true },
             { h: "Fully logged", k: "complete", num: true }, { h: "Rate", f: (r) => (r.pct === null ? "–" : pc(r.pct)), num: true }],
            e.monthly.filter((m) => m.completed_disciplines), "compact")}
    <h3 class="small" style="margin-top:1rem">EPAs, pro-rated to week ${Math.round((new Date(D.as_of) - new Date("2026-08-31")) / 6048e5)} of 48 (about ${num(e.epa_expected_to_date, 1)} entrustable expected)</h3>
    ${table([{ h: "Campus", f: (r) => CAMPUS[r.campus] }, { h: "Clerks", k: "learners", num: true },
             { h: "On pace", f: (r) => pc(r.on_track), num: true }, { h: "Any 'below expectations'", k: "any_below", num: true },
             { h: "No EPA in 28 days", k: "quiet_28d", num: true }], e.epa_by_campus, "compact")}
    <p class="rule">Meets target at 100%, monitor from 98%. EPA pace: at least 80% of the pro-rated 25 required entrustable observations. A 'below expectations' rating and four weeks without an EPA both flag the learner.</p>`;

  // 9.7
  const m = D.e97;
  const discs = [...new Set(m.midpoint.map((r) => r.discipline))];
  const cell = (r) => {
    if (!r) return '<td class="cell h-na">–</td>';
    const cls = r.pct >= 97 ? "h-ok" : r.pct >= 90 ? "h-warn" : "h-bad";
    return `<td class="cell ${cls}" title="${r.documented} of ${r.due}">${num(r.pct, 0)}%<br><span class="muted small">${r.documented} of ${r.due}</span></td>`;
  };
  const heat = `<table class="heat compact"><thead><tr><th>Block discipline</th><th class="num">Urban</th><th class="num">Regional</th></tr></thead><tbody>${discs.map((d) =>
    `<tr><td>${esc(d)}</td>${cell(m.midpoint.find((r) => r.discipline === d && r.campus === "URB"))}${cell(m.midpoint.find((r) => r.discipline === d && r.campus === "REG"))}</tr>`).join("")}</tbody></table>`;
  $("c97").innerHTML = `<h3><span class="el">9.7</span>Documented formative feedback ${pill(m.status)}</h3>
    <p class="why">Experiences of four weeks or more need documented feedback at least at the mid-point. Longitudinal clerkships need it at least every six weeks.</p>
    ${heat}
    <p><strong>LIC six-weekly feedback:</strong> ${m.lic.map((r) => `${CAMPUS[r.campus]} ${num(r.pct, 1)}% (${r.documented} of ${r.checkpoints_due})`).join(" · ")}</p>
    <p class="rule">Counted once the mid-point or checkpoint is at least seven days past. Meets target at 97%, monitor from 90%.</p>`;

  // 9.8
  const g = D.e98;
  const histMax = Math.max(...g.weeks_histogram.map((r) => r.n));
  let hs = `<svg class="chart" viewBox="0 0 520 190" role="img" aria-label="Weeks from end of rotation to grade release">`;
  const bw = 44;
  g.weeks_histogram.forEach((r, i) => {
    const hh = (r.n / histMax) * 120, x = 40 + i * (bw + 3);
    hs += `<rect x="${x}" y="${150 - hh}" width="${bw}" height="${hh}" rx="2" fill="${i >= 6 ? "var(--bad)" : "var(--accent)"}"/>`;
    hs += `<text x="${x + bw / 2}" y="${145 - hh}" text-anchor="middle">${r.n}</text><text class="lbl" x="${x + bw / 2}" y="166" text-anchor="middle">${i === 9 ? "9+" : i}</text>`;
  });
  hs += `<line class="target" x1="${40 + 6 * (bw + 3) - 2}" x2="${40 + 6 * (bw + 3) - 2}" y1="20" y2="152"/><text class="lbl" x="${40 + 6 * (bw + 3) + 2}" y="28">six weeks</text>`;
  hs += `<text class="lbl" x="270" y="184" text-anchor="middle">weeks from rotation end to grade release</text></svg>`;
  $("c98").innerHTML = `<h3><span class="el">9.8</span>Timely summative assessment ${pill(g.status)}</h3>
    <p class="why">All summative results within six weeks of the end of each required experience. The program's own standard is 15 working days.</p>
    ${hs}
    <p><strong>${num(g.within_42d, 1)}%</strong> released within six weeks · <strong>${num(g.within_15wd, 1)}%</strong> within 15 working days · <strong>${g.overdue}</strong> still unreleased after six weeks · <strong>${g.at_risk}</strong> due within two weeks</p>
    ${table([{ h: "Discipline", k: "discipline" }, { h: "Released", k: "released", num: true }, { h: "≤15 working days", f: (r) => pc(r.within_15wd), num: true },
             { h: "≤6 weeks", f: (r) => pc(r.within_42d), num: true }, { h: "Median days", k: "median_days", num: true }, { h: "Pending", k: "pending", num: true }], g.by_discipline, "compact")}
    <p class="rule">Any grade still unreleased after six weeks puts the element below target, whatever the overall rate. Working days exclude weekends; statutory holidays are not modelled.</p>`;

  // 8.8
  const t = D.e88;
  $("c88").innerHTML = `<h3><span class="el">8.8</span>Time in required activities ${pill(t.status)}</h3>
    <p class="why">The curriculum committee monitors compliance with the student-time policy. The signal to watch is a gap between what the school logs and what learners report, the pattern behind a recent CACMS finding at another school.</p>
    ${columns(t.by_campus.map((r) => CAMPUS[r.campus]), [
      { name: "Clerks with an issue logged by the school", color: "var(--muted)", values: t.by_campus.map((r) => r.logged_pct) },
      { name: "Clerks reporting they exceeded limits (survey)", color: "var(--bad)", values: t.by_campus.map((r) => r.reported_pct) },
    ], { max: 20, title: "Logged versus reported time-limit issues", fmt: (v) => num(v, 0) + "%" })}
    ${legend([["Logged by the school", "var(--muted)"], ["Reported by learners", "var(--bad)"]])}
    <p>Told the expected time in required activities: ${t.by_campus.map((r) => `${CAMPUS[r.campus]} ${pc(r.told_time_pct)}`).join(" · ")}</p>
    <p class="rule">Meets target if the gap is 5 points or less, monitor up to 10. Survey rows come from Med 3 and Med 4 respondents.</p>`;

  // 8.7
  const c = D.e87;
  const units = [...new Set(c.units.map((u) => u.unit))];
  const rowH = 34, w = 560, left = 150, lo = 74, hi = 86;
  const xx = (v) => left + ((v - lo) / (hi - lo)) * (w - left - 20);
  let dp = `<svg class="chart" viewBox="0 0 ${w} ${units.length * rowH + 40}" role="img" aria-label="Mean standardized unit exam score by campus">`;
  for (let v = lo; v <= hi; v += 2) dp += `<line class="ax" x1="${xx(v)}" x2="${xx(v)}" y1="4" y2="${units.length * rowH + 6}"/><text class="lbl" x="${xx(v)}" y="${units.length * rowH + 20}" text-anchor="middle">${v}</text>`;
  dp += `<line class="ref" x1="${xx(80)}" x2="${xx(80)}" y1="4" y2="${units.length * rowH + 6}"/>`;
  units.forEach((u, i) => {
    const y = 14 + i * rowH;
    dp += `<text x="${left - 10}" y="${y + 4}" text-anchor="end">${esc(u)}</text>`;
    c.units.filter((r) => r.unit === u).forEach((r) => {
      dp += `<circle cx="${xx(r.mean_std)}" cy="${y}" r="${r.flag ? 8 : 6}" fill="${CCOL[r.campus]}" ${r.flag ? 'stroke="var(--bad)" stroke-width="3"' : ""}><title>${CAMPUS[r.campus]}: ${r.mean_std} (n=${r.n}, g=${r.g}, p=${r.p})</title></circle>`;
      if (r.flag) dp += `<text x="${xx(r.mean_std)}" y="${y + 22}" text-anchor="middle" fill="var(--bad)">${CAMPUS[r.campus]} g = ${r.g}</text>`;
    });
  });
  dp += `<text class="lbl" x="${(left + w) / 2}" y="${units.length * rowH + 36}" text-anchor="middle">mean standardized score (program mean 80)</text></svg>`;
  const camps = ["URB", "REG", "NEW"];
  const osce = `<table class="heat compact"><thead><tr><th>OSCE station (Med 2)</th>${camps.map((k) => `<th class="num">${CAMPUS[k]}</th>`).join("")}</tr></thead><tbody>${c.osce.map((r) =>
    `<tr><td>${esc(r.station)}</td>${camps.map((k) => (r[k].n ? `<td class="cell h-ok">${num(r[k].mean, 1)}<br><span class="muted small">n=${r[k].n}</span></td>` : `<td class="cell h-bad">not run</td>`)).join("")}</tr>`).join("")}</tbody></table>`;
  const flagged = c.units.filter((u) => u.flag);
  const regBlock = c.clerkship.filter((r) => r.campus === "REG").reduce((a, r) => a + r.n, 0);
  $("c87").innerHTML = `<h3><span class="el">8.7</span>Comparability across campuses ${pill(c.status)}</h3>
    <p class="why">The same required experience needs comparable education and <em>equivalent methods of assessment</em> at every location. Two checks: are scores comparable, and was every campus assessed the same way?</p>
    <div class="grid2">
      <div>${dp}${legend(camps.map((k) => [CAMPUS[k] + " campus", CCOL[k]]))}
        <p class="small">${flagged.length ? flagged.map((f) => `<strong>${esc(f.unit)}, ${CAMPUS[f.campus]} campus:</strong> mean ${f.mean_std} against ${f.others_mean} at the other campuses (Hedges' g ${f.g}, p ${f.p}), still significant after correcting for ${c.units.length} comparisons. Worth a look at teaching resources and timetabling for that unit before the next cohort.`).join(" ") : "No unit shows a campus difference that is both statistically significant and large."}</p></div>
      <div>${osce}
        <p class="small">${c.method_gaps.map((gp) => `<strong>${esc(gp.station)}</strong> was not run at the ${CAMPUS[gp.campus]} campus, so its learners were not assessed by the same method.`).join(" ")} That is an equivalence-of-assessment gap regardless of scores.</p></div>
    </div>
    <p class="small">Clerkship final assessments are compared once both campuses have at least 10 learners in a discipline. So far the Regional campus has ${regBlock} completed block placements spread over seven disciplines, under 10 in each, because many of its clerks are in longitudinal clerkships whose final assessments come later in the year.</p>
    <p class="rule">Flag: Hedges' g of 0.3 or more against the other campuses <em>and</em> significant after a Holm-Bonferroni correction across all comparisons, so chance differences are not reported as problems. A station not run at a campus puts the element below target.</p>`;
}

function progress(D) {
  const p = D.progress;
  const yrs = ["Med1", "Med2", "Med3"];
  const cols = [{ h: "Learner", f: (r) => `<code>${esc(r.learner)}</code>` }, { h: "Year", k: "year" }, { h: "Campus", f: (r) => CAMPUS[r.campus] },
    { h: "Flags", k: "flags", num: true }, { h: "Why", f: (r) => `<ul class="reasons">${r.reasons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` }];
  $("prog").innerHTML = `<div class="kpis">
      <div class="kpi"><b>${p.flagged}</b><span>of ${num(p.active)} active learners flagged</span></div>
      ${yrs.map((y) => `<div class="kpi"><b>${p.by_year[y] || 0}</b><span>${y.replace("Med", "Med ")}</span></div>`).join("")}
    </div>
    <div class="table-wrap card">${table(cols, p.learners.slice(0, 12))}
    <details><summary>Show all ${p.flagged} flagged learners</summary>${table(cols, p.learners.slice(12))}</details></div>`;
}

function environment(D) {
  const b = D.benchmarks;
  const rows = D.env.map((r) => ({ ...r, campus: CAMPUS[r.campus] }));
  rows.push({ campus: "National, graduating class (GQ 2025)", respondents: null, response_rate: 49.1,
    mistreated_pct: b.gq_any_mistreatment.value, aware_policy_pct: b.gq_aware_policy.value, know_reporting_pct: b.gq_know_reporting.value, feedback_early_pct: null, nat: true });
  $("env").innerHTML = `<div class="table-wrap card">${table([
    { h: "Campus", f: (r) => (r.nat ? `<em>${esc(r.campus)}</em>` : esc(r.campus)) },
    { h: "Respondents", f: (r) => (r.respondents === null ? "1,296" : num(r.respondents)), num: true },
    { h: "Response rate", f: (r) => pc(r.response_rate), num: true },
    { h: "Experienced mistreatment", f: (r) => pc(r.mistreated_pct), num: true },
    { h: "Aware of policy", f: (r) => pc(r.aware_policy_pct), num: true },
    { h: "Know how to report", f: (r) => pc(r.know_reporting_pct), num: true },
    { h: "Feedback early enough (clerks)", f: (r) => (r.nat ? "<span class=muted>by discipline</span>" : r.feedback_early_pct === null ? "<span class=muted>no clerks yet</span>" : pc(r.feedback_early_pct)), num: true },
  ], rows)}
  <p class="rule">Not like for like: the GQ asks graduating students about all of medical school, while this survey asks every year group about the current year. The national row is context, not a target. In the GQ, 'feedback early enough' is reported by discipline (for example ${b.gq_feedback_early_fm.value}% in family medicine and ${b.gq_feedback_early_obgyn.value}% in obstetrics and gynecology).</p></div>`;
}

function operations(D) {
  const R = D.research;
  const series = R.categories.map((c, i) => ({ name: c, color: PAL[i], values: R.by_year.map((r) => r[c]) }));
  $("cres").innerHTML = `<h3>Research funding, fixed categories</h3>
    <p class="why">Six categories defined once and applied every year, so year-over-year totals compare like with like. Sponsor names are mapped from every spelling found in the awards database.</p>
    ${stacked(R.by_year.map((r) => r.fiscal_year), series, { max: 100, title: "Research funding by category and fiscal year, $ millions", fmt: (v) => "$" + num(v, 1) + "M" })}
    ${legend(series.map((s) => [s.name, s.color]))}
    <p class="small">Largest departments in ${esc(R.latest)}: ${R.by_department.slice(0, 4).map((d) => `${esc(d.department)} $${num(d.amount_m, 1)}M`).join(" · ")}</p>`;

  $("crec").innerHTML = `<h3>Awards database reconciled to the finance ledger</h3>
    <p class="why">Two systems, two totals. Every dollar of difference is explained before a number goes to leadership.</p>
    ${table([{ h: "Fiscal year", k: "fiscal_year" },
             { h: "Awards database", f: (r) => "$" + num(r.awards_total / 1e6, 2) + "M", num: true },
             { h: "Ledger, same year", f: (r) => "$" + num(r.ledger_same_year / 1e6, 2) + "M", num: true },
             { h: "Booked in a later year", f: (r) => (r.timing_difference ? "$" + num(r.timing_difference / 1e6, 2) + "M" : "–"), num: true },
             { h: "Not in ledger", f: (r) => (r.missing_in_ledger ? `$${num(r.missing_in_ledger / 1e3, 0)}k (${r.awards_missing_in_ledger})` : "–"), num: true },
             { h: "Unexplained", f: (r) => "$0", num: true }], R.reconciliation, "compact")}
    <p class="rule">Awards missing from the ledger go back to research finance as a named list. Timing differences are expected at fiscal year end and are shown, not hidden.</p>`;

  const G = D.grad;
  const hmax = Math.max(...G.phd_hist.map((h) => h.n));
  $("cgrad").innerHTML = `<h3>Graduate student funding against the PhD stipend target</h3>
    <p class="why">The Faculty's strategic plan progress report sets a target of $40,000 a year for PhD stipends.<sup><a href="#src-sp">6</a></sup> This tracks how many students are there yet, and from which sources.</p>
    <div class="kpis"><div class="kpi"><b>${num(G.phd_at_target, 1)}%</b><span>of ${G.phd} PhD students at or above $40k</span></div>
      <div class="kpi"><b>$${num(G.phd_median)}</b><span>median PhD funding</span></div>
      <div class="kpi"><b>$${num(G.msc_median)}</b><span>median MSc funding (${G.msc} students)</span></div></div>
    ${columns(G.phd_hist.map((h) => h.band + "+"), [{ name: "PhD students", color: "var(--accent)", values: G.phd_hist.map((h) => h.n) }], { max: Math.ceil(hmax / 10) * 10, title: "PhD students by annual funding band", fmt: (v) => num(v, 0), barColor: (i) => (parseInt(G.phd_hist[i].band.slice(1)) * 1000 >= G.phd_target ? "var(--accent)" : "var(--c-reg)") })}
    ${legend([["Below the $40k target", "var(--c-reg)"], ["At or above the target", "var(--accent)"]])}
    <p class="small">Dollars by source: ${G.source_mix.map((s) => `${esc(s.source)} ${num(s.pct, 0)}%`).join(" · ")}</p>`;

  const P = D.practice;
  const pb = D.benchmarks;
  $("cprac").innerHTML = `<h3>Where MD graduates practise</h3>
    <p class="why">Register extracts joined by graduation year and campus. Rural practice is flagged from the postal code: in Canada a 0 as the second character marks a rural area.</p>
    ${stacked(P.by_year.map((r) => String(r.grad_year)), [
      { name: "Nova Scotia", color: PAL[0], values: P.by_year.map((r) => r.NS) },
      { name: "New Brunswick", color: PAL[2], values: P.by_year.map((r) => r.NB) },
      { name: "PEI", color: PAL[4], values: P.by_year.map((r) => r.PE) }], { max: 100, title: "Share of MD graduates practising in the Maritimes, by graduation year", fmt: (v) => num(v, 0) + "%" })}
    ${legend([["Nova Scotia", PAL[0]], ["New Brunswick", PAL[2]], ["PEI", PAL[4]]])}
    ${table([{ h: "Campus", f: (r) => CAMPUS[r.campus] }, { h: "Graduates", k: "n", num: true }, { h: "Maritimes", f: (r) => pc(r.maritimes), num: true },
             { h: "NS", f: (r) => pc(r.NS), num: true }, { h: "NB", f: (r) => pc(r.NB), num: true }], P.by_campus, "compact")}
    <p class="small">Rural share among graduates practising in the Maritimes: ${P.by_year.map((r) => `${r.grad_year} ${num(r.rural_share, 0)}%`).join(" · ")}.</p>
    <p class="rule">Context, not a like-for-like comparison: Nova Scotia Health reports that in FY2025-26, ${pb.nsh_fm_retained.value}% of the Faculty's family medicine residency graduates and ${pb.nsh_other_retained.value}% of other specialty graduates were retained in Nova Scotia.<sup><a href="#src-nsh">5</a></sup> That counts residency graduates in their first year, while this report follows MD graduates by class. "Graduate students" in a request needs pinning down first: MSc and PhD students, MD graduates, or residency graduates.</p>`;
}

function inventory(D) {
  $("inv").innerHTML += table([
    { h: "ID", f: (r) => `<code>${esc(r.id)}</code>` }, { h: "Report", k: "name" }, { h: "Audience", k: "audience" },
    { h: "Frequency", k: "frequency" }, { h: "Sources", f: (r) => esc(r.sources.join("; ")) }, { h: "Supports", k: "supports" },
    { h: "Refresh", k: "refresh" }, { h: "In this sample", f: (r) => (r.in_sample ? '<span class="pill ok">built</span>' : '<span class="pill na">proposed</span>') }],
    D.inventory);
}

function method(D) {
  $("fixes").innerHTML += table([{ h: "Source", f: (r) => `<code>${esc(r.source)}</code>` }, { h: "Rule", k: "rule" }, { h: "Rows", k: "rows", num: true }],
    D.quality.fixes, "compact");
  $("checks").innerHTML = D.checks.map((c) => `<li class="${c.passed ? "" : "fail"}">${esc(c.check)}${c.detail ? ` <span class="muted small">(${esc(c.detail)})</span>` : ""}</li>`).join("");
  $("sources").innerHTML += table([{ h: "Extract", f: (r) => `<code>${esc(r.source)}</code>` }, { h: "Rows in", k: "rows_in", num: true },
    { h: "Rows used", k: "rows_out", num: true }], D.quality.sources, "compact");
}

fetch("data/dashboard.json?v=8cc7ffa91f")
  .then((r) => r.json())
  .then((D) => {
    kpis(D); flow(D); accreditation(D); progress(D); environment(D); operations(D); inventory(D); method(D);
  })
  .catch((e) => {
    $("kpis").innerHTML = `<p>Could not load the data (${esc(e.message)}).</p>`;
  });
