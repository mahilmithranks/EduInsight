import { RAW } from './data.js';

// ═══════════════════════════════════════════════════════════
//  CONSTANTS
// ═══════════════════════════════════════════════════════════
const STATES = ['Andhra Pradesh','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Tamil Nadu','Telangana'];
const YEARS  = [2016, 2018, 2022];
const COLORS = {
  'Andhra Pradesh': '#e84c1e',
  'Karnataka':      '#2563eb',
  'Kerala':         '#16a34a',
  'Madhya Pradesh': '#d97706',
  'Maharashtra':    '#7c3aed',
  'Tamil Nadu':     '#0891b2',
  'Telangana':      '#db2777',
};
const LEVEL_COLORS_READ  = ['#ef4444','#f97316','#22c55e','#3b82f6'];
const LEVEL_COLORS_ARITH = ['#ef4444','#22c55e'];
const READ_LEVELS  = ['Word','Line','Paragraph','Story'];
const ARITH_LEVELS = ['Subtraction','Division'];

const CHART_DEFAULTS = {
  font: { family: "'DM Sans', sans-serif" },
  color: '#6b6b6b',
};
Chart.defaults.font.family = CHART_DEFAULTS.font.family;
Chart.defaults.color       = CHART_DEFAULTS.color;

// ═══════════════════════════════════════════════════════════
//  HELPERS
// ═══════════════════════════════════════════════════════════
const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

/** Filter RAW. All params optional — pass null/undefined/'all' to skip. */
const filterData = (state, year, cat, grade) =>
  RAW.filter(d =>
    (!state || state === 'all' || d.State    === state)   &&
    (!year  || year  === 'all' || d.Year     === +year)   &&
    (!cat   || cat   === 'all' || d.Category === cat)     &&
    (!grade || grade === 'all' || d.Grade    === grade)
  );

const stateLabel = s =>
  s.replace('Madhya Pradesh','M.Pradesh')
   .replace('Andhra Pradesh','A.Pradesh')
   .replace('Tamil Nadu','Tamil Nadu')
   .replace('Maharashtra','Maharashtra');

// Short label for KPI cards (fits the box)
const stateShort = s =>
  s.replace('Madhya Pradesh','M. Pradesh')
   .replace('Andhra Pradesh','A. Pradesh')
   .replace('Tamil Nadu','Tamil Nadu')
   .replace('Maharashtra','Maharashtra')
   .replace('Karnataka','Karnataka')
   .replace('Telangana','Telangana')
   .replace('Kerala','Kerala');

// Domain label for a skill level
const levelDomain = l =>
  ['Word','Line','Paragraph','Story'].includes(l) ? 'Reading' : 'Arithmetic';

// Chart instance registry to allow clean destroy/recreate
const CHARTS = {};
function mkChart(id, cfg) {
  if (CHARTS[id]) { CHARTS[id].destroy(); }
  CHARTS[id] = new Chart(document.getElementById(id), cfg);
  return CHARTS[id];
}

// Shared tick/grid style
const gridOpts = (color = '#ede9e0') => ({
  color, drawBorder: false,
});

// ═══════════════════════════════════════════════════════════
//  TAB SYSTEM
// ═══════════════════════════════════════════════════════════
window.showTab = id => {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.tabs button').forEach(b => b.classList.remove('active'));
  document.getElementById(id)?.classList.add('active');
  document.getElementById(`btn-${id}`)?.classList.add('active');
  // Smooth scroll to top on every tab change
  window.scrollTo({ top: 0, behavior: 'smooth' });
  // Lazy-render on first visit
  if (id === 'states')         renderStateView();
  if (id === 'trends')         renderTrends();
  if (id === 'insights')       renderInsights();
  if (id === 'state-insights') renderStateInsights();
};

// ═══════════════════════════════════════════════════════════
//  OVERVIEW
// ═══════════════════════════════════════════════════════════
function getOvFilters() {
  return {
    year:  document.getElementById('ov-year')?.value  || 'all',
    grade: document.getElementById('ov-grade')?.value || 'all',
    state: document.getElementById('ov-state')?.value || 'all',
  };
}

window.resetOverviewFilters = () => {
  ['ov-year','ov-grade','ov-state'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = 'all';
  });
  updateOverview();
};

window.updateOverview = () => {
  const { year, grade, state } = getOvFilters();
  const fd = filterData(state, year, null, grade);

  // ── KPIs ──────────────────────────────────────────────────
  const overall    = avg(fd.map(d => d.Percentage));
  const stateAvgs  = STATES.map(s => ({ s, v: avg(fd.filter(d => d.State === s).map(d => d.Percentage)) }))
                           .filter(x => x.v > 0)
                           .sort((a, b) => b.v - a.v);
  const allLevels  = [...new Set(fd.map(d => d.Level))];
  const levelAvgs  = allLevels.map(l => ({ l, v: avg(fd.filter(d => d.Level === l).map(d => d.Percentage)) }))
                              .sort((a, b) => b.v - a.v);

  setText('kpi-overall', overall ? overall.toFixed(1) + '%' : '—');
  if (stateAvgs.length > 0) {
    const top = stateAvgs[0];
    const low = stateAvgs[stateAvgs.length - 1];
    setText('kpi-top-state', stateShort(top.s));
    setText('kpi-top-avg',   top.v.toFixed(1) + '% overall avg');
    setText('kpi-low-state', stateShort(low.s));
    setText('kpi-low-avg',   low.v.toFixed(1) + '% overall avg');
  }
  if (levelAvgs.length > 0) {
    const best = levelAvgs[0];
    const weak = levelAvgs[levelAvgs.length - 1];
    setText('kpi-best-level',     best.l);
    setText('kpi-best-level-avg', levelDomain(best.l) + ' · ' + best.v.toFixed(1) + '% avg');
    setText('kpi-weak-level',     weak.l);
    setText('kpi-weak-level-avg', levelDomain(weak.l) + ' · ' + weak.v.toFixed(1) + '% avg');
  }

  // ── Reading Bar ───────────────────────────────────────────
  const readVals = READ_LEVELS.map(l =>
    +(avg(fd.filter(d => d.Category === 'Reading' && d.Level === l).map(d => d.Percentage))).toFixed(1)
  );
  mkChart('readingBar', {
    type: 'bar',
    data: {
      labels: READ_LEVELS,
      datasets: [{
        data: readVals,
        backgroundColor: LEVEL_COLORS_READ.map(c => c + '22'),
        borderColor:     LEVEL_COLORS_READ,
        borderWidth: 2, borderRadius: 8, borderSkipped: false,
      }],
    },
    options: {
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.raw}%` } } },
      scales:  { y: { max: 100, grid: gridOpts(), ticks: { callback: v => v + '%' } }, x: { grid: { display: false } } },
      responsive: true,
    },
  });

  // ── Arithmetic Bar ────────────────────────────────────────
  const arithVals = ARITH_LEVELS.map(l =>
    +(avg(fd.filter(d => d.Category === 'Arithmetic' && d.Level === l).map(d => d.Percentage))).toFixed(1)
  );
  mkChart('arithBar', {
    type: 'bar',
    data: {
      labels: ARITH_LEVELS,
      datasets: [{
        data: arithVals,
        backgroundColor: LEVEL_COLORS_ARITH.map(c => c + '22'),
        borderColor:     LEVEL_COLORS_ARITH,
        borderWidth: 2, borderRadius: 8, borderSkipped: false,
      }],
    },
    options: {
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.raw}%` } } },
      scales:  { y: { max: 100, grid: gridOpts(), ticks: { callback: v => v + '%' } }, x: { grid: { display: false } } },
      responsive: true,
    },
  });

  // ── State Rank Bar (horizontal, sorted) ───────────────────
  const rankedStates = STATES.map(s => ({
    s, v: +(avg(fd.filter(d => d.State === s).map(d => d.Percentage))).toFixed(1)
  })).filter(x => x.v > 0).sort((a, b) => a.v - b.v); // ascending for ChartJS horizontal (bottom→top)

  mkChart('stateRankBar', {
    type: 'bar',
    data: {
      labels: rankedStates.map(x => stateLabel(x.s)),
      datasets: [{
        data:            rankedStates.map(x => x.v),
        backgroundColor: rankedStates.map(x => COLORS[x.s] + '30'),
        borderColor:     rankedStates.map(x => COLORS[x.s]),
        borderWidth: 2, borderRadius: 6, borderSkipped: false,
      }],
    },
    options: {
      indexAxis: 'y',
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.raw}%` } } },
      scales:  {
        x: { min: 20, max: 65, grid: gridOpts(), ticks: { callback: v => v + '%' } },
        y: { grid: { display: false } },
      },
      responsive: true,
    },
  });

  // ── Grade Comparison Bar (grouped) ────────────────────────
  const gradeLabels = ['Grade VII', 'Grade VIII'];
  const readGrade   = ['VII','VIII'].map(g => +(avg(fd.filter(d => d.Grade === g && d.Category === 'Reading').map(d => d.Percentage))).toFixed(1));
  const arithGrade  = ['VII','VIII'].map(g => +(avg(fd.filter(d => d.Grade === g && d.Category === 'Arithmetic').map(d => d.Percentage))).toFixed(1));

  mkChart('gradeCompBar', {
    type: 'bar',
    data: {
      labels: gradeLabels,
      datasets: [
        { label: 'Reading',    data: readGrade,  backgroundColor: '#2563eb22', borderColor: '#2563eb', borderWidth: 2, borderRadius: 8 },
        { label: 'Arithmetic', data: arithGrade, backgroundColor: '#16a34a22', borderColor: '#16a34a', borderWidth: 2, borderRadius: 8 },
      ],
    },
    options: {
      plugins: { legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 8, gap: 12 } },
                 tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${c.raw}%` } } },
      scales:  { y: { max: 80, grid: gridOpts(), ticks: { callback: v => v + '%' } }, x: { grid: { display: false } } },
      responsive: true,
    },
  });

  // ── Category Trajectory Line (always all years, grade filter applies) ──
  const yearCatRead  = YEARS.map(y => +(avg(filterData(state, y, 'Reading',    grade).map(d => d.Percentage))).toFixed(1));
  const yearCatArith = YEARS.map(y => +(avg(filterData(state, y, 'Arithmetic', grade).map(d => d.Percentage))).toFixed(1));

  mkChart('catYearLine', {
    type: 'line',
    data: {
      labels: YEARS,
      datasets: [
        {
          label: 'Reading', data: yearCatRead,
          borderColor: '#2563eb', backgroundColor: '#2563eb11',
          fill: true, tension: 0.4, pointRadius: 7, pointHoverRadius: 9, borderWidth: 3,
          pointBackgroundColor: '#2563eb', pointBorderColor: '#fff', pointBorderWidth: 2,
        },
        {
          label: 'Arithmetic', data: yearCatArith,
          borderColor: '#16a34a', backgroundColor: '#16a34a11',
          fill: true, tension: 0.4, pointRadius: 7, pointHoverRadius: 9, borderWidth: 3,
          pointBackgroundColor: '#16a34a', pointBorderColor: '#fff', pointBorderWidth: 2,
        },
      ],
    },
    options: {
      plugins: {
        legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 8, gap: 12 } },
        tooltip: { mode: 'index', intersect: false, callbacks: { label: c => ` ${c.dataset.label}: ${c.raw}%` } },
      },
      scales: {
        y: { min: 20, max: 65, grid: gridOpts(), ticks: { callback: v => v + '%' } },
        x: { grid: { display: false } },
      },
      responsive: true,
      maintainAspectRatio: false,
    },
  });
};

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

// ═══════════════════════════════════════════════════════════
//  STATE ANALYSIS
// ═══════════════════════════════════════════════════════════
window.resetStateFilters = () => {
  ['st-year','st-cat','st-grade'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = 'all';
  });
  renderStateView();
};

function renderStateView() {
  const year  = document.getElementById('st-year')?.value  || 'all';
  const cat   = document.getElementById('st-cat')?.value   || 'all';
  const grade = document.getElementById('st-grade')?.value || 'all';

  const avgs = STATES.map(s => +(avg(filterData(s, year, cat, grade).map(d => d.Percentage))).toFixed(1));

  // ── Radar ─────────────────────────────────────────────────
  mkChart('stateRadar', {
    type: 'radar',
    data: {
      labels: STATES.map(stateLabel),
      datasets: [{
        label: 'Avg %',
        data:  avgs,
        borderColor:     '#e84c1e',
        backgroundColor: '#e84c1e11',
        pointBackgroundColor: STATES.map(s => COLORS[s]),
        pointBorderColor:     '#fff',
        pointBorderWidth:     2,
        pointRadius:          6,
        borderWidth:          2.5,
      }],
    },
    options: {
      plugins: { legend: { display: false } },
      scales:  {
        r: {
          min: 20, max: 65,
          angleLines: { color: '#e0d9cc' },
          grid:        { color: '#e0d9cc' },
          pointLabels: { font: { family: "'DM Mono', monospace", size: 10 }, color: '#444' },
          ticks:       { display: false },
        },
      },
      responsive: true,
    },
  });

  // ── Sorted Horizontal Bar ─────────────────────────────────
  const sorted = STATES.map((s, i) => ({ s, v: avgs[i] }))
                       .filter(x => x.v > 0)
                       .sort((a, b) => a.v - b.v);
  mkChart('stateSortedBar', {
    type: 'bar',
    data: {
      labels: sorted.map(x => stateLabel(x.s)),
      datasets: [{
        data:            sorted.map(x => x.v),
        backgroundColor: sorted.map(x => COLORS[x.s] + '30'),
        borderColor:     sorted.map(x => COLORS[x.s]),
        borderWidth: 2, borderRadius: 6, borderSkipped: false,
      }],
    },
    options: {
      indexAxis: 'y',
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.raw}%` } } },
      scales:  {
        x: { min: 20, max: 65, grid: gridOpts(), ticks: { callback: v => v + '%' } },
        y: { grid: { display: false } },
      },
      responsive: true,
    },
  });

  // ── Heatmap Table ─────────────────────────────────────────
  let html = `<table>
    <thead><tr>
      <th>State</th>${YEARS.map(y => `<th>${y}</th>`).join('')}<th>Trend 2016→2022</th>
    </tr></thead><tbody>`;

  STATES.forEach(s => {
    const vals  = YEARS.map(y => +(avg(filterData(s, y, cat, grade).map(d => d.Percentage))).toFixed(1));
    const delta = vals[2] - vals[0];
    const trendLabel = (delta >= 0 ? '▲ +' : '▼ ') + Math.abs(delta).toFixed(1) + 'pp';
    const trendColor = delta >= 0 ? 'var(--positive-txt)' : 'var(--negative-txt)';
    const dotColor   = COLORS[s];

    html += `<tr>
      <td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${dotColor};margin-right:8px;vertical-align:middle"></span><strong>${s}</strong></td>`;

    vals.forEach(v => {
      const bg = v >= 43 ? '#dcfce7' : v >= 36 ? '#fef9c3' : '#fee2e2';
      const fc = v >= 43 ? '#15803d' : v >= 36 ? '#a16207' : '#dc2626';
      html += `<td style="background:${bg};color:${fc};font-weight:700;text-align:center;font-family:'DM Mono',monospace">${v > 0 ? v + '%' : '—'}</td>`;
    });

    html += `<td style="color:${trendColor};font-weight:700;font-family:'DM Mono',monospace;text-align:center">${trendLabel}</td>
    </tr>`;
  });

  html += '</tbody></table>';
  document.getElementById('heatmapTable').innerHTML = html;
}
window.renderStateView = renderStateView;

// ═══════════════════════════════════════════════════════════
//  TRENDS
// ═══════════════════════════════════════════════════════════
window.resetTrendFilters = () => {
  const stEl = document.getElementById('tr-state');
  const ctEl = document.getElementById('tr-cat');
  if (stEl) stEl.value = 'all';
  if (ctEl) ctEl.value = 'Reading';
  renderTrends();
};

function renderTrends() {
  const stateVal = document.getElementById('tr-state')?.value || 'all';
  const catVal   = document.getElementById('tr-cat')?.value   || 'Reading';
  const levels   = catVal === 'Reading' ? READ_LEVELS : ARITH_LEVELS;
  const lcols    = catVal === 'Reading' ? LEVEL_COLORS_READ : LEVEL_COLORS_ARITH;

  // ── Level Trend Lines ─────────────────────────────────────
  const levelDatasets = levels.map((l, i) => ({
    label:              l,
    data:               YEARS.map(y => +(avg(filterData(stateVal, y, catVal, null).filter(d => d.Level === l).map(d => d.Percentage))).toFixed(1)),
    borderColor:        lcols[i],
    backgroundColor:    lcols[i] + '11',
    fill:               false,
    tension:            0.4,
    pointRadius:        7,
    pointHoverRadius:   9,
    borderWidth:        3,
    pointBackgroundColor: lcols[i],
    pointBorderColor:   '#fff',
    pointBorderWidth:   2,
  }));

  mkChart('levelTrend', {
    type: 'line',
    data: { labels: YEARS, datasets: levelDatasets },
    options: {
      plugins: {
        legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 8, gap: 12 } },
        tooltip: { mode: 'index', intersect: false, callbacks: { label: c => ` ${c.dataset.label}: ${c.raw}%` } },
      },
      scales: {
        y: { min: 0, max: 100, grid: gridOpts(), ticks: { callback: v => v + '%' } },
        x: { grid: { display: false } },
      },
      responsive: true,
      maintainAspectRatio: false,
    },
  });

  // ── All-State Comparison Line (always all states) ─────────
  const stateCompDatasets = STATES.map(s => ({
    label:              stateLabel(s),
    data:               YEARS.map(y => +(avg(filterData(s, y, catVal, null).map(d => d.Percentage))).toFixed(1)),
    borderColor:        COLORS[s],
    backgroundColor:    'transparent',
    fill:               false,
    tension:            0.3,
    pointRadius:        5,
    pointHoverRadius:   7,
    borderWidth:        2.5,
    pointBackgroundColor: COLORS[s],
    pointBorderColor:   '#fff',
    pointBorderWidth:   2,
  }));

  mkChart('stateCompLine', {
    type: 'line',
    data: { labels: YEARS, datasets: stateCompDatasets },
    options: {
      plugins: {
        legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 6, font: { size: 10 }, gap: 8 } },
        tooltip: { mode: 'index', intersect: false, callbacks: { label: c => ` ${c.dataset.label}: ${c.raw}%` } },
      },
      scales: {
        y: { min: 25, max: 65, grid: gridOpts(), ticks: { callback: v => v + '%' } },
        x: { grid: { display: false } },
      },
      responsive: true,
      maintainAspectRatio: false,
    },
  });

  // ── COVID Impact Bar ─────────────────────────────────────
  const impactData = STATES.map(s => {
    const v18 = avg(filterData(s, 2018, catVal, null).map(d => d.Percentage));
    const v22 = avg(filterData(s, 2022, catVal, null).map(d => d.Percentage));
    return +(v22 - v18).toFixed(2);
  });

  mkChart('covidBar', {
    type: 'bar',
    data: {
      labels: STATES.map(stateLabel),
      datasets: [{
        data:            impactData,
        backgroundColor: impactData.map(v => v >= 0 ? '#dcfce7' : '#fee2e2'),
        borderColor:     impactData.map(v => v >= 0 ? '#16a34a' : '#e84c1e'),
        borderWidth: 2, borderRadius: 6, borderSkipped: false,
      }],
    },
    options: {
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: c => ` ${c.raw > 0 ? '+' : ''}${c.raw}pp` } },
      },
      scales: {
        y: { grid: gridOpts(), ticks: { callback: v => v + 'pp' } },
        x: { grid: { display: false }, ticks: { font: { size: 10 } } },
      },
      responsive: true,
    },
  });
}
window.renderTrends = renderTrends;

// ═══════════════════════════════════════════════════════════
//  INSIGHTS — Dynamic stats computation
// ═══════════════════════════════════════════════════════════
function renderInsights() {
  const overall  = avg(RAW.map(d => d.Percentage));
  const avg2018  = avg(RAW.filter(d => d.Year === 2018).map(d => d.Percentage));
  const avg2022  = avg(RAW.filter(d => d.Year === 2022).map(d => d.Percentage));
  const delta    = (avg2022 - avg2018);
  const keralaAv = avg(RAW.filter(d => d.State === 'Kerala').map(d => d.Percentage));
  const mpAv     = avg(RAW.filter(d => d.State === 'Madhya Pradesh').map(d => d.Percentage));
  const gap      = keralaAv - mpAv;
  const storyAv  = avg(RAW.filter(d => d.Level === 'Story').map(d => d.Percentage));
  const wordAv   = avg(RAW.filter(d => d.Level === 'Word').map(d => d.Percentage));
  const subAv    = avg(RAW.filter(d => d.Level === 'Subtraction').map(d => d.Percentage));
  const divAv    = avg(RAW.filter(d => d.Level === 'Division').map(d => d.Percentage));

  // Stats strip
  setText('is-overall', overall.toFixed(1) + '%');
  setText('is-covid',   (delta >= 0 ? '+' : '') + delta.toFixed(1) + 'pp');
  setText('is-gap',     '+' + gap.toFixed(1) + 'pp');
  setText('is-story',   storyAv.toFixed(1) + '%');
  setText('is-sub',     subAv.toFixed(1) + '%');

  // Data pills in panel text
  setText('ip-story-val',  storyAv.toFixed(1) + '%');
  setText('ip-div-val',    divAv.toFixed(1) + '%');
  setText('ip-sub-val',    subAv.toFixed(1) + '%');
  setText('ip-word-val',   wordAv.toFixed(1) + '%');
  setText('ip-covid-val',  (delta >= 0 ? '+' : '') + delta.toFixed(1));
  setText('ip-gap-val',    gap.toFixed(1));
}
window.renderInsights = renderInsights;

// ═══════════════════════════════════════════════════════════
//  FEEDBACK FORM — NodeMailer via /api/feedback
// ═══════════════════════════════════════════════════════════
window.submitFeedback = async e => {
  e.preventDefault();

  const name     = document.getElementById('fb-name').value.trim();
  const rating   = document.querySelector('input[name="rating"]:checked')?.value || '3';
  const category = document.getElementById('fb-category').value;
  const message  = document.getElementById('fb-message').value.trim();

  if (!message) {
    showFbStatus('error', '⚠ Please write a feedback message before submitting.');
    return;
  }

  const btn  = document.getElementById('submitBtn');
  const text = document.getElementById('btn-text');
  btn.disabled = true;
  text.textContent = 'Sending…';

  try {
    const res  = await fetch('/api/feedback', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ name, rating, category, message }),
    });
    const data = await res.json();

    if (res.ok && data.success) {
      showFbStatus('success', '✅ Thank you! Your feedback has been submitted successfully.');
      e.target.reset();
    } else {
      showFbStatus('error', `⚠ ${data.error || 'Something went wrong. Please try again.'}`);
    }
  } catch {
    showFbStatus('error', '⚠ Network error. Please check your connection and try again.');
  } finally {
    btn.disabled = false;
    text.textContent = 'Send Feedback';
  }
};

function showFbStatus(type, msg) {
  const el = document.getElementById('fb-status');
  if (!el) return;
  el.className = `fb-status ${type}`;
  el.textContent = msg;
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  // Auto-clear success after 8s
  if (type === 'success') setTimeout(() => { el.className = 'fb-status'; el.textContent = ''; }, 8000);
}

// ═══════════════════════════════════════════════════════════
//  STATE INSIGHTS
// ═══════════════════════════════════════════════════════════
const SI_META = {
  'Andhra Pradesh': { strength:'Arithmetic', note:'Strong division scores; reading comprehension lags at word-level. Post-COVID arithmetic dip is notable.', badges:[{t:'Division Leader',c:'good'},{t:'Word Reading Gap',c:'bad'}] },
  'Karnataka':      { strength:'Reading',    note:'Consistent reading growth 2016–2022; arithmetic recovery post-COVID is slow relative to peers.', badges:[{t:'Reading Improver',c:'good'},{t:'Slow Arith Recovery',c:'warn'}] },
  'Kerala':         { strength:'Both',       note:'Highest overall performer. Structural policy advantages sustain a consistent national lead.', badges:[{t:'National Leader',c:'good'},{t:'Consistent All Years',c:'good'}] },
  'Madhya Pradesh': { strength:'Neither',    note:'Persistent underperformer. Largest gap from national average in both domains across all years.', badges:[{t:'Critical Attention',c:'bad'},{t:'Widening Gap',c:'bad'}] },
  'Maharashtra':    { strength:'Reading',    note:'Above-average reading; arithmetic scores dropped sharply post-COVID. Recovery is in progress.', badges:[{t:'Reading Strength',c:'good'},{t:'High COVID Impact',c:'bad'}] },
  'Tamil Nadu':     { strength:'Arithmetic', note:'Best arithmetic scores nationally; story comprehension consistently high across all survey years.', badges:[{t:'Arithmetic Excellence',c:'good'},{t:'Story Reading Strong',c:'good'}] },
  'Telangana':      { strength:'Both',       note:'Mid-tier performer with an upward trend. Faster post-COVID recovery than most peer states.', badges:[{t:'Positive Trend',c:'good'},{t:'Post-COVID Resilient',c:'good'}] },
};

let _siBuilt = false;

function renderStateInsights() {
  const chipsEl = document.getElementById('si-chips');
  if (chipsEl && !_siBuilt) {
    _siBuilt = true;
    const makeChip = (label, state) => {
      const btn = document.createElement('button');
      btn.className = 'si-chip' + (state === 'all' ? ' active' : '');
      btn.textContent = label;
      btn.onclick = () => {
        document.querySelectorAll('.si-chip').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        buildGrid(state);
      };
      chipsEl.appendChild(btn);
    };
    makeChip('All States', 'all');
    STATES.forEach(s => makeChip(s, s));
  }
  buildGrid('all');
}
window.renderStateInsights = renderStateInsights;

function buildGrid(stateFilter) {
  const grid = document.getElementById('si-grid');
  if (!grid) return;
  const targets = stateFilter === 'all' ? STATES : [stateFilter];
  const natAvg  = avg(RAW.map(d => d.Percentage));
  const ranked  = STATES
    .map(s => ({ s, v: avg(RAW.filter(d => d.State === s).map(d => d.Percentage)) }))
    .sort((a, b) => b.v - a.v);

  const pSign  = v => v >= 0 ? '+' : '';
  const pColor = v => v >= 0 ? 'var(--positive-txt)' : 'var(--negative-txt)';

  grid.innerHTML = targets.map(s => {
    const color   = COLORS[s];
    const meta    = SI_META[s];
    const rank    = ranked.findIndex(r => r.s === s) + 1;
    const overall = avg(RAW.filter(d => d.State === s).map(d => d.Percentage));
    const readAv  = avg(RAW.filter(d => d.State === s && d.Category === 'Reading').map(d => d.Percentage));
    const arithAv = avg(RAW.filter(d => d.State === s && d.Category === 'Arithmetic').map(d => d.Percentage));
    const vsNat   = overall - natAvg;
    const yVals   = YEARS.map(y => avg(RAW.filter(d => d.State === s && d.Year === y).map(d => d.Percentage)));
    const delta   = yVals[2] - yVals[0];
    const badges  = meta.badges.map(b => `<span class="si-badge ${b.c}">${b.t}</span>`).join('');
    const trends  = YEARS.map((y, i) =>
      `<div class="si-trend-item"><span class="si-trend-year">${y}</span><span class="si-trend-val" style="color:${color}">${yVals[i].toFixed(1)}%</span></div>`
    ).join('');
    return `
    <div class="si-card">
      <div class="si-card-header" style="background:${color}">
        <span class="si-state-name">${s}</span><span class="si-rank">#${rank} of 7</span>
      </div>
      <div class="si-card-body">
        <div class="si-metric-row"><span class="si-metric-label">Overall Avg</span><span class="si-metric-val">${overall.toFixed(1)}%</span></div>
        <div class="si-metric-row"><span class="si-metric-label">vs National</span><span class="si-metric-val" style="color:${pColor(vsNat)}">${pSign(vsNat)}${vsNat.toFixed(1)} ppts</span></div>
        <div class="si-metric-row"><span class="si-metric-label">Reading Avg</span><span class="si-metric-val">${readAv.toFixed(1)}%</span></div>
        <div class="si-metric-row"><span class="si-metric-label">Arithmetic Avg</span><span class="si-metric-val">${arithAv.toFixed(1)}%</span></div>
        <div class="si-metric-row"><span class="si-metric-label">2016→2022</span><span class="si-metric-val" style="color:${pColor(delta)}">${pSign(delta)}${delta.toFixed(1)} ppts</span></div>
        <div class="si-metric-row" style="border-bottom:none"><span class="si-metric-label">Strength</span><span class="si-metric-val">${meta.strength}</span></div>
        <div class="si-highlights">${badges}</div>
        <p style="font-size:0.82rem;color:var(--muted);line-height:1.65;margin-top:0.75rem;padding-top:0.75rem;border-top:1px solid var(--border)">${meta.note}</p>
        <div class="si-trend-row">${trends}</div>
      </div>
    </div>`;
  }).join('');
}

// ═══════════════════════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  updateOverview();
  renderInsights();
});
