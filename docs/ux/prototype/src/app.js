/* Consilium UX prototype. Plain JS, no framework: screens are template functions, routing is on the hash. */
(() => {
'use strict';

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (n, cls = '') => `<svg class="i ${cls}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const MONTHS = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];
const MONTHS_LONG = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
const D = x => (x instanceof Date ? x : new Date(x + (String(x).length === 10 ? 'T12:00:00' : '')));
const fmtNum = (v, dec = 0) => Number(v).toLocaleString('hu-HU', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const fmtDate = x => { const d = D(x); return `${d.getFullYear()}. ${MONTHS[d.getMonth()]} ${d.getDate()}.`; };
const fmtDateLong = x => { const d = D(x); return `${d.getFullYear()}. ${MONTHS_LONG[d.getMonth()]} ${d.getDate()}.`; };
const fmtShort = x => { const d = D(x); return `${MONTHS[d.getMonth()]} ${d.getDate()}.`; };
const fmtMonthYear = x => { const d = D(x); return `${d.getFullYear()}. ${MONTHS[d.getMonth()]}`; };
const fmtTime = x => { const d = D(x); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const sameDay = (a, b) => a.toDateString() === b.toDateString();
const fmtWhen = x => { const d = D(x); const y = new Date(TODAY); y.setDate(y.getDate() - 1);
  if (sameDay(d, TODAY)) return `ma ${fmtTime(d)}`; if (sameDay(d, y)) return `tegnap ${fmtTime(d)}`; return `${fmtShort(d)} ${fmtTime(d)}`; };
const flagOf = (v, lo, hi) => (v < lo ? 'low' : v > hi ? 'high' : 'in');
const FLAG_TEXT = { low: 'alacsony', high: 'magas', in: 'tartományon belül' };
const docById = id => DOCUMENTS.find(d => d.id === id);
const sp = id => SPECIALISTS[id];

/* ---------- prototype state ---------- */
const S = {
  view: 'desktop', theme: 'light', state: 'normal', install: 'ready',
  docFilter: 'all', docQuery: '',
  search: { q: '', type: 'all', sp: '', when: '', wordsOnly: false },
  uploads: [], failedFixed: false,
  doc: { page: 1, edited: {} },
  measure: { metric: 'weight', days: 30, shown: 8 },
  /* Where the page is opened: the sync only runs inside the Android app. */
  phone: 'web', syncing: false, importStep: 1,
  lab: 'vitd', timelineSp: 'all', profileEdit: false, welcomeStep: 1,
  dismissedInsight: false,
  symTag: 'all', symUrgent: false, cmp: { a: 0, b: null, cut: 50 },
  visit: { basics: true, conditions: true, meds: true, labs: true, readings: true, symptoms: true, questions: true },
  example: 'none', explain: {},
  demo: 'own', share: 'live', lang: 'hu', themePick: 'light', consent: true, zip: false, em: { name: '', kin: '', tel: '' },
  /* `mode` and `expert` belong to the conversation: chosen when it starts, then fixed. */
  gp: { mode: 'consilium', expert: 'gp', turns: 1, q: '', open: null, run: null, id: 'c1', draft: '' }
};

/* ---------- small components ---------- */
function cap(id, lg = false) { const s = sp(id); return `<span class="cap ${s.cls} ${lg ? 'lg' : ''}" aria-hidden="true">${s.short}</span>`; }

function cite(docId, page, hl = '', compact = false) {
  const d = docById(docId);
  const short = { lab: 'Labor', discharge: 'Zárójelentés', imaging: 'MR lelet', outpatient: 'Ambuláns lap', rehab: 'Gyógytorna', referral: 'Beutaló', prescription: 'Recept' }[d.type];
  return `<button type="button" class="cite" data-cite="${docId}" data-page="${page}" data-hl="${hl}" aria-label="Forrás: ${esc(d.title)}, ${fmtDateLong(d.date)}, ${page}. oldal. Megnyitás">
    ${icon('file', 'sm')}<span class="t">${compact ? esc(d.inst.split(' ')[0]) : `${short}, ${fmtDate(d.date)}`}</span><span class="pg">${page}. o.</span></button>`;
}
function rangeBar(v, lo, hi, unit, dec = 0, compact = false) {
  const span = hi - lo;
  let min = Math.min(lo - span * 0.35, v - span * 0.08); if (lo === 0) min = 0;
  let max = Math.max(hi + span * 0.2, v + span * 0.08);
  min = Math.max(0, min);
  const pct = x => ((x - min) / (max - min)) * 100;
  const flag = flagOf(v, lo, hi);
  const label = `${fmtNum(v, dec)} ${unit}, referencia ${lo === 0 ? `${fmtNum(hi, dec)} alatt` : `${fmtNum(lo, dec)}–${fmtNum(hi, dec)}`}, ${FLAG_TEXT[flag]}`;
  return `<div class="range" data-flag="${flag}" role="img" aria-label="${esc(label)}">
    <div class="range-track"><div class="range-band" style="left:${pct(lo)}%;width:${pct(hi) - pct(lo)}%"></div><div class="range-dot" style="left:${Math.min(100, Math.max(0, pct(v)))}%"></div></div>
    ${compact ? '' : `<div class="range-scale" aria-hidden="true">${lo === 0 ? '' : `<span style="left:${pct(lo)}%">${fmtNum(lo, dec)}</span>`}<span style="left:${pct(hi)}%">${fmtNum(hi, dec)}</span></div>`}
  </div>`;
}

function flagTag(flag) {
  if (flag === 'low') return `<span class="tag tag-warn">${icon('arrow-down', 'sm')}Alacsony</span>`;
  if (flag === 'high') return `<span class="tag tag-warn">${icon('arrow-up', 'sm')}Magas</span>`;
  return `<span class="tag tag-ok">Tartományon belül</span>`;
}

function spark(points, color = 'var(--hh-accent)') {
  const vs = points.map(p => p.v); const min = Math.min(...vs), max = Math.max(...vs); const r = max - min || 1;
  const xy = points.map((p, i) => [(i / (points.length - 1)) * 100, 30 - ((p.v - min) / r) * 26 - 2]);
  const d = xy.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const last = xy[xy.length - 1];
  return `<svg class="spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
    <path d="${d} L100 32 L0 32 Z" fill="${color}" opacity=".08"/>
    <path d="${d}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
    <circle cx="${last[0]}" cy="${last[1]}" r="2.6" fill="${color}" vector-effect="non-scaling-stroke"/></svg>`;
}

/* ---------- chart (pixel-exact, re-rendered on resize) ---------- */
const charts = new Map();
const ro = new ResizeObserver(entries => entries.forEach(e => { const c = charts.get(e.target); if (c) drawChart(e.target, c); }));
function chartSlot(key, cfg) { return `<div class="chart-slot" data-chart="${key}" style="min-height:${cfg.height || 240}px"></div>`; }
function mountCharts(cfgs) {
  const row = $('[data-metric-tab][aria-pressed="true"]')?.parentElement, on = row?.querySelector('[aria-pressed="true"]');
  if (on) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2; /* the chosen one is in view on a phone */
  $$('.chart-slot').forEach(el => { const cfg = cfgs[el.dataset.chart]; if (!cfg) return; charts.set(el, cfg); ro.observe(el); drawChart(el, cfg); });
}
/* One bar a day. A day without data stays empty, so it does not look like a zero. */
function drawBars(el, cfg) {
  const W = Math.max(260, el.clientWidth), H = cfg.height || 240, few = cfg.days <= 7, n = cfg.days;
  const pad = { l: cfg.tick(12000).length > 4 ? 54 : 32, r: 8, t: 24, b: 30 }, w = (W - pad.l - pad.r) / n, bar = Math.max(1.5, Math.min(44, w * (n > 30 ? .7 : .66)));
  const step = cfg.step(Math.max(...cfg.bars.map(b => b.v))), top = Math.ceil(Math.max(...cfg.bars.map(b => b.v)) / step) * step;
  const X = d => pad.l + (n - 1 - d + .5) * w, Y = v => pad.t + (1 - v / top) * (H - pad.t - pad.b), base = Y(0);
  let s = `<svg class="chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(cfg.aria)}">`;
  for (let v = 0; v <= top; v += step) s += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pad.l - 8}" y="${Y(v) + 4}" text-anchor="end">${cfg.tick(v)}</text>`;
  cfg.bars.forEach(b => {
    const x = X(b.d) - bar / 2, y = Y(b.v), r = Math.min(4, bar / 2, base - y), part = b.part ? ' part' : few ? '' : ' soft';
    s += `<path class="bar${part}" style="--c:${cfg.color}" d="M${x} ${base}V${y + r}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}V${base}Z"><title>${fmtDate(b.t)}${b.part ? ', eddig' : ''}: ${cfg.say(b.v)}</title></path>`;
    if (few) s += `<text class="val-label" x="${X(b.d)}" y="${y - 7}" text-anchor="middle">${cfg.label(b.v)}</text>`;
  });
  if (cfg.avg) s += `<path class="line" stroke="${cfg.color}" d="${cfg.avg.map((p, i) => `${i ? 'L' : 'M'}${X(p.d).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(' ')}"/>`;
  const day = d => { const x = new Date(TODAY); x.setDate(x.getDate() - d); return x; };
  const ticks = few ? Array.from({ length: n }, (_, i) => i) : W < 480 ? [n - 1, Math.round(n / 2), 0] : [n - 1, Math.round(n * .75), Math.round(n / 2), Math.round(n * .25), 0];
  ticks.forEach((d, i) => { const edge = few ? 'middle' : i === 0 ? 'start' : d === 0 ? 'end' : 'middle';
    s += `<text x="${edge === 'start' ? pad.l : edge === 'end' ? W - pad.r : X(d)}" y="${H - 8}" text-anchor="${edge}">${few ? (d === 0 ? 'ma' : ['v', 'h', 'k', 'sze', 'cs', 'p', 'szo'][day(d).getDay()]) : d === 0 ? 'ma' : fmtShort(day(d))}</text>`; });
  el.innerHTML = s + '</svg>';
}
function niceStep(range, n) { const raw = range / n; const p = Math.pow(10, Math.floor(Math.log10(raw))); const m = raw / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; }
function drawChart(el, cfg) {
  if (cfg.bars) { drawBars(el, cfg); return; }
  const W = Math.max(260, el.clientWidth), H = cfg.height || 240;
  const narrow = W < 480;
  const pad = { l: 44, r: cfg.lastLabel === false ? 16 : (narrow ? 44 : 64), t: 18, b: 30 };
  const all = cfg.series.flatMap(s => s.points);
  let yMin = Math.min(...all.map(p => p.v)), yMax = Math.max(...all.map(p => p.v));
  if (cfg.band) { yMin = Math.min(yMin, cfg.band.lo); yMax = Math.max(yMax, cfg.band.hi); }
  (cfg.refs || []).forEach(r => { yMin = Math.min(yMin, r.v); yMax = Math.max(yMax, r.v); });
  if (cfg.minSpan && yMax - yMin < cfg.minSpan) { const c = (yMax + yMin) / 2; yMin = c - cfg.minSpan / 2; yMax = c + cfg.minSpan / 2; }
  const yr = yMax - yMin || 1; yMin -= yr * 0.08; yMax += yr * 0.08;
  if (cfg.zero) yMin = 0;
  const step = niceStep(yMax - yMin, 4); yMin = Math.floor(yMin / step) * step; yMax = Math.ceil(yMax / step) * step;
  const ts = all.map(p => +p.t); let tMin = Math.min(...ts), tMax = Math.max(...ts);
  if (tMin === tMax) { tMin -= 864e5 * 30; tMax += 864e5 * 30; }
  const tpad = (tMax - tMin) * (cfg.xPad || 0.03); tMin -= tpad; tMax += tpad;
  const X = t => pad.l + ((t - tMin) / (tMax - tMin)) * (W - pad.l - pad.r);
  const Y = v => pad.t + (1 - (v - yMin) / (yMax - yMin)) * (H - pad.t - pad.b);
  const dec = cfg.dec ?? 0;
  let s = `<svg class="chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(cfg.aria)}">`;
  for (let v = yMin; v <= yMax + step / 2; v += step) {
    s += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pad.l - 8}" y="${Y(v) + 4}" text-anchor="end">${fmtNum(v, step < 1 ? 1 : 0)}</text>`;
  }
  if (cfg.band) {
    const y1 = Y(Math.min(cfg.band.hi, yMax)), y2 = Y(Math.max(cfg.band.lo, yMin));
    s += `<rect class="band" x="${pad.l}" y="${y1}" width="${W - pad.l - pad.r}" height="${y2 - y1}"/>`;
    if (cfg.band.hi <= yMax) s += `<line class="band-edge" x1="${pad.l}" x2="${W - pad.r}" y1="${y1}" y2="${y1}"/>`;
    if (cfg.band.lo >= yMin) s += `<line class="band-edge" x1="${pad.l}" x2="${W - pad.r}" y1="${y2}" y2="${y2}"/>`;
    s += `<text class="band-label" x="${pad.l + 8}" y="${y1 + 15}">${esc(cfg.band.label)}</text>`;
  }
  (cfg.refs || []).forEach(r => { s += `<line class="ref" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(r.v)}" y2="${Y(r.v)}"/><text x="${W - pad.r + 6}" y="${Y(r.v) + 4}">${esc(r.label)}</text>`; });
  // x ticks
  let ticks;
  if (cfg.xTicks === 'points') ticks = [...new Set(cfg.series[0].points.map(p => +p.t))];
  else { const n = narrow ? 3 : 5; ticks = Array.from({ length: n }, (_, i) => tMin + tpad + (i / (n - 1)) * (tMax - tMin - 2 * tpad)); }
  ticks.forEach((t, i) => {
    const anchor = cfg.xTicks === 'points' ? 'middle' : (i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle');
    s += `<text x="${X(t)}" y="${H - 8}" text-anchor="${anchor}">${cfg.xTicks === 'points' ? fmtMonthYear(new Date(t)) : fmtShort(new Date(t))}</text>`;
  });
  cfg.series.forEach((ser, si) => {
    const pts = ser.points; const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(+p.t).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(' ');
    if (cfg.series.filter(x => !x.dots).length === 1 && !cfg.band && !ser.dots) s += `<path class="area" fill="${ser.color}" d="${d} L${X(+pts[pts.length - 1].t)} ${H - pad.b} L${X(+pts[0].t)} ${H - pad.b} Z"/>`;
    if (ser.dots) { pts.forEach(p => { s += `<circle class="dots" cx="${X(+p.t)}" cy="${Y(p.v)}" r="2.5" fill="${ser.color}"><title>${fmtDate(p.t)}: ${fmtNum(p.v, dec)} ${esc(cfg.unit || '')}</title></circle>`; }); return; }
    s += `<path class="line" stroke="${ser.color}" d="${d}"/>`;
    const showAll = pts.length <= 40 && !cfg.series.some(x => x.dots); /* an average has no points of its own */
    pts.forEach((p, i) => {
      const last = i === pts.length - 1;
      if (!showAll && !last) return;
      const out = cfg.band && (p.v < cfg.band.lo || p.v > cfg.band.hi);
      const fill = out ? 'var(--hh-warn)' : ser.color;
      s += `<circle class="${last ? 'pt-last' : 'pt'}" cx="${X(+p.t)}" cy="${Y(p.v)}" r="${last ? 6 : (showAll && pts.length > 12 ? 2.5 : 4.5)}" fill="${fill}"><title>${fmtDate(p.t)}: ${fmtNum(p.v, dec)} ${esc(cfg.unit || '')}</title></circle>`;
      if (cfg.xTicks === 'points' && !last) s += `<text x="${X(+p.t)}" y="${Y(p.v) - 12}" text-anchor="middle">${fmtNum(p.v, dec)}</text>`;
    });
    if (cfg.lastLabel !== false) {
      const lp = pts[pts.length - 1];
      const dy = cfg.series.length > 1 && !cfg.series.some(x => x.dots) ? (si === 0 ? -10 : 16) : 4;
      s += `<text class="val-label" x="${X(+lp.t) + 10}" y="${Y(lp.v) + dy}">${fmtNum(lp.v, dec)}</text>`;
    }
  });
  s += '</svg>';
  el.innerHTML = s;
}

/* ---------- state views (empty, loading, error) ---------- */
const STATE_COPY = {
  dashboard: { empty: ['Még nincs adatod', 'Tölts fel egy leletet vagy kösd össze a telefonodat, és itt látod a friss méréseidet és észrevételeidet.', 'Első lelet feltöltése', '#documents'],
               error: ['Nem sikerült betölteni az áttekintést', 'A szerver nem válaszolt. Ellenőrizd az internetkapcsolatot, majd próbáld újra.'] },
  documents: { empty: ['Még nincs feltöltött dokumentumod', 'Fotózd le vagy töltsd fel az első leleted. A feldolgozás pár percig tart, utána kereshetsz benne és kérdezhetsz róla.', 'Első lelet feltöltése', '#documents'],
               error: ['Nem sikerült betölteni a dokumentumokat', 'A szerver nem válaszolt. Ellenőrizd az internetkapcsolatot, majd próbáld újra.'] },
  search: { empty: ['Még nincs miben keresni', 'Tölts fel egy leletet, és a feldolgozás után a szövegében is kereshetsz, akkor is, ha lefotóztad.', 'Első lelet feltöltése', '#documents'],
            error: ['Nem sikerült a keresés', 'A szerver nem válaszolt. Ellenőrizd az internetkapcsolatot, majd próbáld újra.'] },
  doc: { empty: ['Ez a dokumentum már nem létezik', 'Lehet, hogy törölted. A többi dokumentumod a listában van.', 'Vissza a dokumentumokhoz', '#documents'],
         error: ['Nem sikerült megnyitni a dokumentumot', 'Az eredeti fájl most nem érhető el. Próbáld újra pár perc múlva.'] },
  consult: { empty: ['Kérdezz az egészségügyi adataidról', 'A szakértők a feltöltött leleteidből és a méréseidből válaszolnak, és minden állítás mellé odateszik a forrást.', null, null],
             error: ['A szakértők most nem érhetők el', 'Az AI-szolgáltatás nem válaszolt. A kérdésedet megőriztük, próbáld újra pár perc múlva.'] },
  measurements: { empty: ['Még nincs mérésed', 'Kösd össze a telefonodat a Health Connecten át, vagy add meg az első mérést kézzel.', 'Mérés hozzáadása', '#measurements'],
                  error: ['Nem sikerült betölteni a méréseket', 'A szerver nem válaszolt. Ellenőrizd az internetkapcsolatot, majd próbáld újra.'] },
  timeline: { empty: ['Még üres az idővonalad', 'Tölts fel egy leletet, és a dátuma szerint megjelenik itt.', 'Első lelet feltöltése', '#documents'],
              error: ['Nem sikerült betölteni az idővonalat', 'A szerver nem válaszolt. Ellenőrizd az internetkapcsolatot, majd próbáld újra.'] },
  profile: { empty: ['Még üres a profilod', 'Add meg az alapadataidat: segítenek pontosabban értelmezni a leleteidet.', 'Alapadatok megadása', '#profile'],
             error: ['Nem sikerült betölteni a profilodat', 'A szerver nem válaszolt. Ellenőrizd az internetkapcsolatot, majd próbáld újra.'] },
  devices: { empty: ['', '', null, null], error: ['Nem sikerült betölteni az eszközeidet', 'A szerver nem válaszolt. Ellenőrizd az internetkapcsolatot, majd próbáld újra.'] },
  labs: { empty: ['Még nincs laboreredményed', 'Tölts fel egy laborleletet: a feldolgozás után az értékek itt jelennek meg, idővonalon és referenciatartománnyal.', 'Laborlelet feltöltése', '#documents'],
          error: ['Nem sikerült betölteni a laboreredményeket', 'A szerver nem válaszolt. Ellenőrizd az internetkapcsolatot, majd próbáld újra.'] }
};
function stateView(screen, kind) {
  if (kind === 'loading') {
    return `<div class="screen" aria-busy="true"><span class="sr-only" role="status">Betöltés…</span><div class="skeleton" aria-hidden="true">
      <div class="sk" style="height:34px;width:46%"></div><div class="sk" style="height:18px;width:70%"></div>
      <div class="metrics">${'<div class="sk" style="height:118px"></div>'.repeat(4)}</div>
      ${'<div class="sk" style="height:64px"></div>'.repeat(4)}</div></div>`;
  }
  if (kind === 'error' && screen === 'consult') return renderConsult();
  if (kind === 'empty' && PHASE7.includes(screen)) return emptyOf(screen);
  if (kind === 'empty' && screen === 'settings') return renderSettings();
  if (kind === 'empty' && screen === 'shares') return renderShares([]);
  if (kind === 'empty' && screen === 'consult' && inDemo()) return renderDemoConsult();
  const c = (STATE_COPY[screen] || { error: ['Nem sikerült betölteni az oldalt', 'A szerver nem válaszolt. Ellenőrizd az internetkapcsolatot, majd próbáld újra.'] })[kind];
  if (kind === 'empty' && screen === 'consult') return renderConsult(true);
  if (kind === 'empty' && screen === 'measurements') return renderMeasurements(true);
  if (kind === 'empty' && screen === 'devices') return renderDevices(true);
  return `<div class="screen"><div class="panel state ${kind === 'error' ? 'error' : ''}">
    <div class="ico-wrap">${icon(kind === 'error' ? 'alert' : screen === 'measurements' ? 'activity' : screen === 'labs' ? 'tube' : 'file')}</div>
    <h1 class="section-title" tabindex="-1">${c[0]}</h1><p>${c[1]}</p>
    ${kind === 'error' ? `<button class="btn btn-primary" data-action="retry">${icon('refresh')}Újrapróbálás</button>` : c[2] ? `<a class="btn btn-primary" href="${c[3]}" data-action="state-normal">${icon('plus')}${c[2]}</a>` : ''}
  </div></div>`;
}

/* ---------- screens ---------- */
/* Steps show the last whole day: the number of today says nothing in the morning. */
function dailyCard(k, ico, when) {
  const M = METRICS[k], all = dailyTotals(k, 30).filter(b => !b.part), last = all[all.length - 1];
  return `<a class="metric" href="#measurements" data-metric="${k}"><span class="label">${icon(ico, 'sm')}${M.name}</span>
          <span class="value">${k === 'sleep' ? `${Math.floor(last.v / 60)}<small>ó</small> ${last.v % 60}<small>p</small>` : `${fmtNum(last.v)}<small>lépés</small>`}</span>
          <span class="delta muted">30 napos átlag: ${k === 'sleep' ? hm(meanOf(all)) : fmtNum(meanOf(all))}</span>${spark(all.map(b => ({ v: b.v })), M.color)}
          <span class="meta">${SOURCES[k === 'sleep' ? 'watch' : 'phone']}, ${when.toLowerCase()}</span></a>`;
}
function renderDashboard() {
  const w = MEASUREMENTS.weight, bp = MEASUREMENTS.bp;
  const w30 = w.filter(p => (TODAY - p.at) / 864e5 <= 30);
  const lastW = w[w.length - 1], firstW = w30[0];
  const lastBp = bp[bp.length - 1], bp30 = bp.filter(p => (TODAY - p.at) / 864e5 <= 30);
  const vd = LAB_SERIES.vitd, vdl = vd.points[vd.points.length - 1];
  const recent = DOCUMENTS.slice(0, 4);
  const hour = TODAY.getHours(); const greet = hour < 10 ? 'Jó reggelt' : hour < 18 ? 'Szia' : 'Jó estét';
  return `<div class="screen">
    <div class="greeting"><h1 tabindex="-1">${greet}, ${PATIENT.first}</h1><p>${fmtDateLong(TODAY)}, kedd. Ma reggel szinkronizáltad a mérleget és a vérnyomásmérőt.</p></div>
    ${S.dismissedInsight ? '' : `<section class="insight" aria-labelledby="ins-t">
      <span class="ico">${icon('trend-down')}</span>
      <div><h2 id="ins-t">A ferritin harmadszor is alacsonyabb az előzőnél</h2>
      <p>34 → 22 → 15 µg/l egy év alatt; a legutóbbi érték a referenciatartomány alsó határán van. Érdemes megmutatni a háziorvosodnak. ${cite('lab-2026-10', 1, 'ferritin')}</p></div>
      <div class="actions"><a class="btn btn-secondary btn-sm" href="#labs" data-lab="ferritin">Labortrend megnyitása</a><a class="btn btn-secondary btn-sm" href="#consult">Kérdezd a konzíliumot</a><a class="btn btn-quiet btn-sm" href="#insights">Összes észrevétel</a><button class="btn btn-quiet btn-sm" data-action="dismiss-insight">Elrejtés</button></div>
    </section>`}
    <section aria-labelledby="m-t"><div class="section-head"><h2 class="section-title" id="m-t">Friss mérések</h2><a class="link small" href="#measurements">Összes mérés</a></div>
      <div class="metrics">
        <a class="metric" href="#measurements" data-metric="weight"><span class="label">${icon('scale', 'sm')}Testsúly</span>
          <span class="value">${fmtNum(lastW.v, 1)}<small>kg</small></span>
          <span class="delta muted">${fmtNum(lastW.v - firstW.v, 1).replace('-', '−')} kg 30 nap alatt</span>${spark(w30.map(p => ({ v: p.v })))}
          <span class="meta">${SOURCES.xiaomi}, ${fmtWhen(lastW.at)}</span></a>
        <a class="metric" href="#measurements" data-metric="bp"><span class="label">${icon('heart', 'sm')}Vérnyomás</span>
          <span class="value">${lastBp.sys}/${lastBp.dia}<small>Hgmm</small></span>
          <span class="delta muted">30 napos átlag: ${Math.round(bp30.reduce((a, b) => a + b.sys, 0) / bp30.length)}/${Math.round(bp30.reduce((a, b) => a + b.dia, 0) / bp30.length)}</span>${spark(bp30.map(p => ({ v: p.sys })), 'var(--hh-sp-cardio)')}
          <span class="meta">${SOURCES.omron}, ${fmtWhen(lastBp.at)}</span></a>
        <a class="metric" href="#measurements" data-metric="pulse"><span class="label">${icon('activity', 'sm')}Pulzus</span>
          <span class="value">${lastBp.pulse}<small>/perc</small></span>
          <span class="delta muted">Nyugalmi, reggel mérve</span>${spark(bp30.map(p => ({ v: p.pulse })), 'var(--hh-sp-cardio)')}
          <span class="meta">${SOURCES.omron}, ${fmtWhen(lastBp.at)}</span></a>
        ${dailyCard('sleep', 'moon', 'Ma éjjel')}${dailyCard('steps', 'steps', 'Tegnap')}
        <a class="metric" href="#labs" data-lab="vitd"><span class="label">${icon('tube', 'sm')}D-vitamin</span>
          <span class="value">${vdl.v}<small>nmol/l</small></span>
          <span class="delta">${flagTag(flagOf(vdl.v, vd.lo, vd.hi))}</span>
          <div style="margin-top:8px">${rangeBar(vdl.v, vd.lo, vd.hi, vd.unit, 0, true)}</div>
          <span class="meta">Labor, ${fmtDate(vdl.date)}</span></a>
      </div></section>
    <div class="dash-grid">
      <div style="display:grid;gap:24px">
        <section class="panel panel-pad ask-box" aria-labelledby="ask-t">
          <h2 class="section-title" id="ask-t">Kérdezz az adataidról</h2>
          <form data-action="ask"><label class="sr-only" for="ask-in">Kérdés a konzíliumnak</label>
            <input class="ask-input" id="ask-in" placeholder="Pl. hogyan változott a vérnyomásom?" autocomplete="off">
            <button class="btn btn-primary" type="submit">${icon('send')}<span class="sr-only">Kérdés küldése</span></button></form>
          <div class="suggestions" aria-label="Javasolt kérdések">
            <button type="button" data-ask="Mostanában sokat fáradok. Mit mutatnak a legutóbbi leleteim?">Miért lehetek fáradt?</button>
            <button type="button" data-ask="Mire figyeljek a csuklóműtét utáni rehabilitáció második felében?">Csukló rehabilitáció</button>
            <button type="button" data-ask="Mit kérdezzek a háziorvosomtól a decemberi kontrollon?">Felkészülés a vizitre</button>
          </div>
        </section>
        <section aria-labelledby="rd-t"><div class="section-head"><h2 class="section-title" id="rd-t">Legutóbbi dokumentumok</h2><a class="link small" href="#documents">Összes</a></div>
          <div class="panel rows">${recent.map(docRow).join('')}</div></section>
      </div>
      <div style="display:grid;gap:24px">
        <section class="panel panel-pad" aria-labelledby="sym-t"><div class="section-head"><h2 class="section-title" id="sym-t">Hogy vagy ma?</h2><a class="link small" href="#symptoms">Tünetnapló</a></div>
          <p class="small muted" style="margin:6px 0 10px">Jegyezd fel pár szóban, ha valamit tapasztalsz.</p><a class="btn btn-secondary" href="#symptoms">${icon('edit')}Bejegyzés írása</a></section>
        <section class="panel panel-pad" aria-labelledby="rem-t"><div class="section-head"><h2 class="section-title" id="rem-t">Közelgő</h2><a class="link small" href="#reminders">Összes</a></div>
          <ul class="rows" style="list-style:none;margin-top:8px">${REMINDERS.filter(r => !r.done).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3).map(r => { const d = D(r.date); return `<li class="reminder">
            <span class="date-block"><span>${MONTHS[d.getMonth()]}</span><b>${d.getDate()}</b></span>
            <span style="min-width:0"><b>${esc(r.title)}</b><br><span class="small ${daysTo(r.date) < 0 ? 'late' : 'muted'}">${dueText(r.date)}</span></span></li>`; }).join('')}</ul></section>
        <section class="panel panel-pad" aria-labelledby="dev-t"><div class="section-head"><h2 class="section-title" id="dev-t">Eszközök</h2><a class="link small" href="#devices">Részletek</a></div>
          <p class="small muted" style="margin:6px 0 10px">Az Android app a Health Connectből olvassa a méréseket.</p>
          <ul class="rows" style="list-style:none">
            <li class="reading"><span><b>${SOURCES.xiaomi}</b><br><span class="source">Zepp Life, Health Connect</span></span><span class="tag tag-ok">${fmtWhen(lastW.at)}</span></li>
            <li class="reading"><span><b>${SOURCES.omron}</b><br><span class="source">OMRON connect, Health Connect</span></span><span class="tag tag-ok">${fmtWhen(lastBp.at)}</span></li>
          </ul></section>
      </div>
    </div>
  </div>`;
}

function allDocs() {
  const base = DOCUMENTS.slice();
  const failed = S.failedFixed
    ? { id: 'ref-2026-11', type: 'referral', sp: 'derm', title: 'Beutaló: bőrgyógyászat', date: '2026-11-16', inst: 'Háziorvosi rendelő, VIII. ker.', doctor: 'dr. Lengyel Anna', pages: 1, status: 'ready', fresh: true }
    : { id: 'scan-fail', type: 'referral', sp: 'gp', title: 'beutalo_szkennelt.jpg', date: '2026-11-16', status: 'failed', pages: 1 };
  return [...S.uploads, failed, ...base];
}

function docRow(d) {
  const s = sp(d.sp || 'gp');
  if (d.status === 'processing') {
    return `<div class="doc-row" aria-live="polite"><span class="doc-thumb ${s.cls}"><span class="stripe"></span></span>
      <span class="doc-main"><span class="doc-title">${esc(d.title)}</span>
      <span class="doc-meta"><span class="status work"><span class="spinner"></span>${d.stepLabel}</span></span>
      <span class="progress" role="progressbar" aria-label="Feldolgozás" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${d.progress}"><i style="width:${d.progress}%"></i></span></span>
      <span class="doc-side"></span></div>`;
  }
  if (d.status === 'failed') {
    return `<div class="doc-row failed"><span class="doc-thumb"><span class="stripe" style="background:var(--hh-critical)"></span></span>
      <span class="doc-main"><span class="doc-title">${esc(d.title)}</span>
      <span class="doc-meta">${icon('alert', 'sm')}Nem sikerült kiolvasni: a kép elmosódott. Fotózd le újra jó fényben, vagy próbáld újra.</span></span>
      <span class="doc-side"><button class="btn btn-secondary btn-sm" data-action="retry-doc">${icon('refresh', 'sm')}Újra</button></span></div>`;
  }
  const href = DOCUMENTS.find(x => x.id === d.id) ? `#doc-${d.id}` : null;
  const inner = `<span class="doc-thumb ${s.cls}"><span class="stripe"></span></span>
    <span class="doc-main"><span class="doc-title">${esc(d.title)}</span>
    <span class="doc-meta"><span>${DOC_TYPES[d.type] || 'Dokumentum'}</span><span>${fmtDate(d.date)}</span>${d.inst ? `<span>${esc(d.inst)}</span>` : ''}</span></span>
    <span class="doc-side">${d.fresh ? '<span class="tag tag-warn">Ellenőrizd az adatokat</span>' : ''}${href ? icon('chevron-right') : ''}</span>`;
  return href ? `<a class="doc-row" href="${href}">${inner}</a>` : `<div class="doc-row">${inner}</div>`;
}

function renderDocuments() {
  const docs = allDocs();
  const groups = { all: 'Mind', lab: 'Labor', discharge: 'Zárójelentés', imaging: 'Képalkotó', outpatient: 'Ambuláns', other: 'Egyéb' };
  const typeKey = d => (['lab', 'discharge', 'imaging', 'outpatient'].includes(d.type) ? d.type : 'other');
  const q = S.docQuery.trim().toLowerCase();
  const list = docs.filter(d => (S.docFilter === 'all' || typeKey(d) === S.docFilter) &&
    (!q || [d.title, d.inst, d.summary, d.doctor].join(' ').toLowerCase().includes(q)));
  const byYear = {}; list.forEach(d => { const y = D(d.date || TODAY).getFullYear(); (byYear[y] = byYear[y] || []).push(d); });
  const ready = docs.filter(d => d.status === 'ready').length;
  return `<div class="screen">
    <div class="screen-head"><div><h1 tabindex="-1">Dokumentumok</h1><p>${ready} dokumentum, a legrégebbi ${fmtDate('2025-08-28')}</p></div></div>
    <div class="dropzone" data-drop>
      <span class="ico-wrap" style="color:var(--hh-accent)">${icon('upload')}</span>
      <b>Lelet hozzáadása</b>
      <span class="hint"><span class="desk-only">Húzd ide a fájlt, vagy válaszd ki. </span>PDF, JPG, PNG vagy HEIC, legfeljebb 25 MB. Több oldalt egy dokumentumként is feltölthetsz.</span>
      <span class="btns">
        <label class="btn btn-primary mobile-only" for="cam-in">${icon('camera')}Fotó készítése</label>
        <label class="btn btn-secondary" for="file-in">${icon('upload')}Fájl kiválasztása</label>
      </span>
      <input id="cam-in" class="sr-only" type="file" accept="image/*" capture="environment" data-upload>
      <input id="file-in" class="sr-only" type="file" accept=".pdf,image/*" multiple data-upload>
    </div>
    <div class="doc-toolbar">
      <div class="search-field" style="display:flex">${icon('search')}<label class="sr-only" for="doc-q">Keresés a dokumentumokban</label>
        <input id="doc-q" type="search" placeholder="Keresés a dokumentumokban, pl. ferritin, csukló" value="${esc(S.docQuery)}" data-docq></div>
      <div class="chip-row" role="group" aria-label="Szűrés típus szerint">${Object.entries(groups).map(([k, v]) => {
        const n = k === 'all' ? docs.length : docs.filter(d => typeKey(d) === k).length;
        return `<button class="chip" aria-pressed="${S.docFilter === k}" data-docfilter="${k}">${v} <span class="count">${n}</span></button>`; }).join('')}</div>
    </div>
    ${q ? `<p class="small muted" role="status">${list.length} találat erre: „${esc(S.docQuery)}”. A keresés a befotózott leletek szövegében is keres.</p>` : ''}
    ${list.length ? Object.keys(byYear).sort((a, b) => b - a).map(y => `<section aria-label="${y}"><h2 class="year-label">${y}</h2><div class="panel rows">${byYear[y].map(docRow).join('')}</div></section>`).join('')
      : `<div class="panel state"><div class="ico-wrap">${icon('search')}</div><h2>Nincs találat</h2><p>Próbálj rövidebb kifejezést, vagy kapcsold ki a szűrőt.</p><button class="btn btn-secondary" data-action="clear-doc-filter">Szűrők törlése</button></div>`}
  </div>`;
}

/* Paper renderings of the fictional documents */
const LAB_EXTRA = {
  'lab-2026-10': { p1: [['Hematokrit', '0,37', 'l/l', '0,36–0,46'], ['Vörösvértest', '4,21', 'T/l', '3,90–5,20'], ['Fehérvérsejt', '6,1', 'G/l', '4,0–10,0'], ['Thrombocyta', '254', 'G/l', '150–400']],
                   p2: [['Glükóz', '4,9', 'mmol/l', '3,9–6,1'], ['Kreatinin', '68', 'µmol/l', '45–84'], ['CRP', '1,2', 'mg/l', '< 5,0']] },
  'lab-2026-03': { p1: [['Hematokrit', '0,38', 'l/l', '0,36–0,46'], ['Fehérvérsejt', '5,8', 'G/l', '4,0–10,0'], ['Thrombocyta', '241', 'G/l', '150–400']],
                   p2: [['Glükóz', '5,0', 'mmol/l', '3,9–6,1'], ['CRP', '0,9', 'mg/l', '< 5,0']] },
  'lab-2025-09': { p1: [['Fehérvérsejt', '6,4', 'G/l', '4,0–10,0'], ['Glükóz', '4,8', 'mmol/l', '3,9–6,1']], p2: [] }
};
function labRowsFor(docId, page) {
  const rows = [];
  Object.entries(LAB_SERIES).forEach(([key, s]) => s.points.forEach(p => {
    if (p.doc === docId && p.page === page) {
      const f = flagOf(p.v, s.lo, s.hi);
      rows.push({ key, name: p.raw || s.name, v: fmtNum(p.v, s.decimals), unit: s.unit, ref: s.lo === 0 ? `< ${fmtNum(s.hi, 1)}` : `${fmtNum(s.lo, s.decimals)}–${fmtNum(s.hi, s.decimals)}`, flag: f === 'low' ? 'L' : f === 'high' ? 'H' : '' });
    }
  }));
  (LAB_EXTRA[docId]?.[`p${page}`] || []).forEach(r => rows.push({ key: '', name: r[0], v: r[1], unit: r[2], ref: r[3], flag: '' }));
  return rows;
}
/* ---------- search ---------- */
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const SEARCH_EXAMPLES = ['ferritin', 'mikor nézték a pajzsmirigyemet?', 'zsibbad a kezem'];
/* Highlights words that start with a query word, ignoring accents. */
function markWords(text, words) {
  return text.split(/(\s+)/).map(w => (words.some(q => fold(w).replace(/^[^\p{L}\p{N}]+/u, '').startsWith(q)) ? `<mark>${esc(w)}</mark>` : esc(w))).join('');
}
function searchHits() {
  const words = fold(S.search.q).split(/[^\p{L}\p{N}-]+/u).filter(w => w.length > 2);
  const byDoc = new Map();
  PASSAGES.forEach(p => {
    const d = docById(p.doc);
    const text = fold(p.text + ' ' + d.title);
    const word = words.some(w => text.split(/[^\p{L}\p{N}-]+/u).some(t => t.startsWith(w)));
    const meaning = !S.search.wordsOnly && p.means.some(m => words.some(w => w.startsWith(fold(m))));
    if (!word && !meaning) return;
    const hit = { ...p, d, words, meaning: !word };
    const seen = byDoc.get(p.doc);
    if (seen) seen.more += 1; else byDoc.set(p.doc, { ...hit, more: 0 });
  });
  return [...byDoc.values()].sort((a, b) => a.meaning - b.meaning);
}
function hitRow(h) {
  const s = sp(h.d.sp);
  return `<a class="hit-row" href="#doc-${h.doc}" data-hit-page="${h.page}"><span class="doc-thumb ${s.cls}" aria-hidden="true"><span class="stripe"></span></span>
    <span class="hit-main"><span class="hit-title">${esc(h.d.title)}</span>
    <span class="hit-meta"><span>${DOC_TYPES[h.d.type]}</span><span>${fmtDate(h.d.date)}</span><span>${esc(h.d.inst)}</span></span>
    <span class="hit-snippet">${markWords(h.text, h.words)}</span>
    <span class="hit-foot"><span class="hit-page">${icon('file', 'sm')}${h.page}. oldal</span>${h.meaning ? '<span class="tag tag-info">Jelentés alapján</span>' : ''}${h.more ? `<span>+${h.more} további találat ebben a dokumentumban</span>` : ''}</span></span>
    <span class="hit-side">${icon('chevron-right')}</span></a>`;
}
function renderSearch() {
  const f = S.search;
  const q = f.q.trim();
  const groups = { all: 'Mind', lab: 'Labor', discharge: 'Zárójelentés', imaging: 'Képalkotó', outpatient: 'Ambuláns', other: 'Egyéb' };
  const typeKey = d => (['lab', 'discharge', 'imaging', 'outpatient'].includes(d.type) ? d.type : 'other');
  const from = { '3m': 3, '1y': 12, '5y': 60 }[f.when];
  const since = from ? new Date(TODAY.getFullYear(), TODAY.getMonth() - from, TODAY.getDate()) : null;
  const base = q ? searchHits().filter(h => (!f.sp || h.d.sp === f.sp) && (!since || D(h.d.date) >= since)) : [];
  const list = base.filter(h => f.type === 'all' || typeKey(h.d) === f.type);
  const filtered = f.type !== 'all' || f.sp || f.when;
  const specs = [...new Set(DOCUMENTS.map(d => d.sp))];
  const field = `<form class="search-field search-page-field" role="search" data-action="search-page">${icon('search')}<label class="sr-only" for="page-q">Keresés a leleteidben</label>
      <input id="page-q" type="search" placeholder="pl. ferritin vagy zsibbad a kezem" value="${esc(f.q)}" data-searchq autocomplete="off"></form>`;
  const head = `<div class="screen-head"><div><h1 tabindex="-1">Keresés</h1>${q ? '' : '<p>Írj be egy szót, vagy kérdezz a saját szavaiddal. A befotózott leletek szövegében is keres.</p>'}</div></div>${field}`;
  if (!q) {
    return `<div class="screen">${head}<section aria-labelledby="ex-h"><h2 class="year-label" id="ex-h">Próbáld ki</h2>
      <div class="search-examples">${SEARCH_EXAMPLES.map(x => `<button class="btn btn-secondary" data-search-example="${esc(x)}">${icon('search', 'sm')}${esc(x)}</button>`).join('')}</div></section></div>`;
  }
  const filters = `<div class="search-filters">
      <div class="chip-row" role="group" aria-label="Szűrés típus szerint">${Object.entries(groups).map(([k, v]) => {
        const n = k === 'all' ? base.length : base.filter(h => typeKey(h.d) === k).length;
        return n || k === 'all' || k === f.type ? `<button class="chip" aria-pressed="${f.type === k}" data-search-type="${k}">${v} <span class="count">${n}</span></button>` : ''; }).join('')}</div>
      <div class="search-selects">
        <label>Szakterület<select data-search-set="sp"><option value="">Mind</option>${specs.map(id => `<option value="${id}" ${f.sp === id ? 'selected' : ''}>${esc(sp(id).name)}</option>`).join('')}</select></label>
        <label>Időszak<select data-search-set="when">${[['', 'Bármikor'], ['3m', 'Elmúlt 3 hónap'], ['1y', 'Elmúlt 1 év'], ['5y', 'Elmúlt 5 év']].map(([v, l]) => `<option value="${v}" ${f.when === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div></div>`;
  const notice = f.wordsOnly ? `<p class="search-notice" role="status">${icon('info', 'sm')}<span>Most csak szó szerint tudunk keresni, jelentés alapján nem. Próbálj a leletben szereplő szavakat.</span></p>` : '';
  const result = list.length
    ? `<section aria-labelledby="hits-h"><h2 class="year-label" id="hits-h" role="status">${list.length} dokumentum erre: „${esc(q)}”</h2><div class="panel rows">${list.map(hitRow).join('')}</div></section>`
    : `<div class="panel state" role="status"><div class="ico-wrap">${icon('search')}</div><h2>Nincs találat</h2><p>${filtered ? 'Kapcsold ki a szűrőket, vagy próbálj rövidebb kifejezést.' : 'Próbálj rövidebb kifejezést, vagy írd le másképp.'}</p>${filtered ? '<button class="btn btn-secondary" data-action="clear-search-filters">Szűrők törlése</button>' : ''}</div>`;
  return `<div class="screen">${head}${filters}${notice}${result}
    <p class="small faint"><button class="link" data-action="toggle-words-only">Prototípus: ${f.wordsOnly ? 'teljes keresés' : 'csak szó szerinti keresés'} bemutatása</button></p></div>`;
}

function paper(docId, page, hl = '') {
  const d = docById(docId);
  const head = `<div class="p-head"><span><b>${esc(d.inst)}</b><br>Fiktív intézmény, demo adat</span><span style="text-align:right">${page}/${d.pages}. oldal</span></div>`;
  if (d.type === 'lab') {
    const rows = labRowsFor(docId, page);
    return `<div class="paper">${head}<h3>LABORATÓRIUMI LELET</h3>
      <div class="p-meta"><span>Név:</span><b>${PATIENT.name}</b><span>Szül. dátum:</span><span>1992. 05. 11.</span><span>Mintavétel:</span><span>${fmtDate(d.date)} 07:40</span><span>Kérő orvos:</span><span>${esc(d.doctor)}</span></div>
      <table><thead><tr><th>Vizsgálat</th><th style="text-align:right">Eredmény</th><th>Egység</th><th>Referencia</th><th></th></tr></thead><tbody>
      ${rows.map(r => `<tr class="${r.key && r.key === hl ? 'hl' : ''}"><td>${esc(r.name)}</td><td class="r">${r.v}</td><td>${r.unit}</td><td>${r.ref}</td><td><b>${r.flag}</b></td></tr>`).join('')}
      </tbody></table>${page === d.pages ? `<p class="sig">Validálta: ${esc(d.doctor)}, laborszakorvos</p>` : ''}</div>`;
  }
  if (d.id === 'hand-2026-06') {
    return page === 1 ? `<div class="paper">${head}<h3>ZÁRÓJELENTÉS</h3>
      <div class="p-meta"><span>Beteg:</span><b>${PATIENT.name}</b><span>Felvétel:</span><span>2026. 06. 03.</span><span>Távozás:</span><span>2026. 06. 03.</span></div>
      <p><b>Diagnózis:</b> G5600 Carpalis alagút szindróma, jobb oldal.</p>
      <p><b>Műtét:</b> Jobb oldali ligamentum carpi transversum átmetszése (kéztőalagút-felszabadítás) helyi érzéstelenítésben.</p>
      <p><b>Lefolyás:</b> A beavatkozás szövődménymentes volt. A beteg panaszmentesen, jó általános állapotban távozik.</p>
      <p class="${hl === 'control' ? '' : ''}"><b>Javaslat:</b> Sebkötés 2 naponta, <mark>varratszedés 12–14 nap múlva</mark>. Gyógytorna a mellékelt terv szerint. <mark>Kézsebészeti kontroll 6 hónap múlva.</mark></p></div>`
      : `<div class="paper">${head}<h3>OTTHONI TEENDŐK</h3><p>A kezet az első napokban szívmagasság fölött tartsa. A sebet ne áztassa a varratszedésig.</p><p>Erős fájdalom, láz, a seb kipirosodása vagy váladékozása esetén keresse fel az ügyeletet.</p><p class="sig">dr. Kertész Gábor, kézsebész szakorvos</p></div>`;
  }
  return `<div class="paper">${head}<h3>${esc(DOC_TYPES[d.type].toUpperCase())}</h3>
    <div class="p-meta"><span>Beteg:</span><b>${PATIENT.name}</b><span>Dátum:</span><span>${fmtDate(d.date)}</span><span>Orvos:</span><span>${esc(d.doctor)}</span></div>
    <p>${esc(d.summary)}</p><p class="sig">${esc(d.doctor)}</p></div>`;
}

function renderDocument(id) {
  const d = docById(id);
  if (!d) return stateView('doc', 'empty');
  const s = sp(d.sp);
  const page = Math.min(S.doc.page, d.pages);
  const isLab = d.type === 'lab';
  const doctorRaw = id === 'lab-2026-10' ? 'dr. Haiász Judit' : d.doctor;
  const doctorVal = S.doc.edited[id] || doctorRaw;
  const low = id === 'lab-2026-10' && !S.doc.edited[id];
  const labRows = isLab ? Object.entries(LAB_SERIES).flatMap(([key, ser]) => ser.points.filter(p => p.doc === id).map(p => ({ key, ser, p }))) : [];
  return `<div class="screen">
    <div><a class="link small" href="#documents">${icon('chevron-left', 'sm')} Dokumentumok</a></div>
    <div class="screen-head"><div><h1 tabindex="-1">${esc(d.title)}</h1>
      <p><span class="sp-name ${s.cls}">${DOC_TYPES[d.type]}</span>, ${fmtDateLong(d.date)}, ${esc(d.inst)}</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" data-ask-doc="${id}">${icon('chat')}Kérdezz erről</button>
      <button class="btn btn-secondary" data-action="reprocess">${icon('refresh')}Újrafeldolgozás</button></div></div>
    <div class="doc-layout">
      <section class="viewer" aria-label="Eredeti dokumentum">
        <div class="viewer-bar"><span>Eredeti, ${d.pages} oldal</span>
          <span style="display:flex;align-items:center;gap:4px">
          <button class="icon-btn" data-page="-1" aria-label="Előző oldal" ${page <= 1 ? 'disabled' : ''}>${icon('chevron-left')}</button>
          <span class="num">${page} / ${d.pages}</span>
          <button class="icon-btn" data-page="1" aria-label="Következő oldal" ${page >= d.pages ? 'disabled' : ''}>${icon('chevron-right')}</button></span></div>
        ${paper(id, page, S.doc.hl || '')}
      </section>
      <div class="doc-aside" style="display:grid;gap:20px">
        <section class="panel panel-pad"><h2 class="section-title">Összefoglaló</h2><p style="margin-top:8px">${esc(d.summary)}</p>
          <p class="xs faint" style="margin-top:10px">Gépi összefoglaló a dokumentum szövegéből. Az eredeti a bal oldalon van.</p></section>
        ${explainPanel(id)}
        <section class="panel panel-pad" aria-labelledby="ex-t"><div class="section-head" style="margin-bottom:4px"><h2 class="section-title" id="ex-t">Kinyert adatok</h2>
          ${low ? '<span class="tag tag-warn">1 mezőt ellenőrizz</span>' : ''}</div>
          <dl class="extract">
            <div><dt>Típus</dt><dd>${DOC_TYPES[d.type]}</dd></div>
            <div><dt>Dátum</dt><dd>${fmtDate(d.date)}</dd></div>
            <div><dt>Intézmény</dt><dd>${esc(d.inst)}</dd></div>
            <div class="${low ? 'low' : ''}"><dt>${low ? 'Orvos<br><span class="xs">Bizonytalan kiolvasás</span>' : 'Orvos'}</dt><dd>
              ${S.doc.editing ? `<form data-action="save-field" style="display:flex;gap:6px;width:100%"><label class="sr-only" for="fld">Orvos neve</label><input id="fld" value="${esc(doctorVal)}"><button class="btn btn-primary btn-sm">Mentés</button></form>`
              : `<span>${esc(doctorVal)} ${S.doc.edited[id] ? '<span class="tag tag-neutral">Kézzel javítva</span>' : ''}</span><button class="btn btn-quiet btn-sm" data-action="edit-field">${icon('edit', 'sm')}Javítás</button>`}</dd></div>
            <div><dt>Szakterület</dt><dd><span class="sp-name ${s.cls}">${s.name === 'Laborértelmező' ? 'Labor' : s.name}</span></dd></div>
          </dl></section>
        ${isLab ? `<section class="panel panel-pad" aria-labelledby="lv-t"><h2 class="section-title" id="lv-t">Laborértékek</h2>
          <table class="lab-table" style="margin-top:10px"><thead><tr><th>Vizsgálat</th><th>Eredmény</th><th>Referencia</th></tr></thead><tbody>
          ${labRows.map(({ key, ser, p }) => `<tr><td><button class="link" data-lab-open="${key}">${esc(ser.name)}</button><br><span class="xs faint">${p.page}. oldal</span></td>
            <td class="v">${fmtNum(p.v, ser.decimals)} <small>${ser.unit}</small>${flagOf(p.v, ser.lo, ser.hi) !== 'in' ? `<br>${flagTag(flagOf(p.v, ser.lo, ser.hi))}` : ''}</td>
            <td>${rangeBar(p.v, ser.lo, ser.hi, ser.unit, ser.decimals)}</td></tr>`).join('')}
          </tbody></table></section>` : ''}
        ${d.id === 'hand-2026-06' ? `<section class="panel panel-pad"><h2 class="section-title">Diagnózis és teendők</h2>
          <ul class="rows" style="list-style:none;margin-top:8px"><li class="reading"><span><b>G5600</b> Kéztőalagút szindróma, jobb</span>${cite(id, 1)}</li>
          <li class="reading"><span>Kontroll 6 hónap múlva<br><span class="xs faint">Emlékeztető beállítva: ${fmtDate('2026-12-03')}</span></span>${cite(id, 1)}</li></ul></section>` : ''}
      </div>
    </div>
  </div>`;
}

/* ---------- consult: a team, or one specialist ---------- */
const STATUS = k => ({ done: `<span class="status done">${icon('check', 'sm')}Kész</span>`, work: '<span class="status work"><span class="spinner"></span>Dolgozik</span>',
  error: `<span class="status fail">${icon('alert', 'sm')}Hiba</span>`, wait: `<span class="status wait">${icon('clock', 'sm')}Vár</span>` })[k];
const GENERAL = () => `<span class="general-note">${icon('info', 'sm')}Általános ismeret, nem a leleteidből</span>`;
const by = id => `<span class="said ${sp(id).cls}">${sp(id).name}</span>`;
const sysRow = (ic, name, text, state) => `<div class="act-row"><span class="cap" style="--c:var(--hh-ink-3)" aria-hidden="true">${icon(ic, 'sm')}</span><span><b>${name}</b><br><span class="small muted">${text}</span></span>${STATUS(state)}</div>`;

function teamActivity() {
  const partial = S.example === 'partial', fixed = S.example === 'reviewed';
  const run = S.gp.run || { router: 'done', shown: 9, agents: 'done', sum: 'done', check: 'done' };
  const live = !!S.gp.run, open = live || S.gp.open === 0;
  const sources = partial ? 4 : 6;
  return `<section class="panel activity" aria-label="Hogyan készült a válasz">
    <button class="activity-toggle" data-gp-open="0" aria-expanded="${open}"><span>${live ? '<b>A konzílium dolgozik</b>' : `<b>${CONSULT_RUN.agents.length} szakértő, ${sources} ellenőrzött forrás</b> <span class="small faint">${fmtNum(31.4, 1)} mp</span>`}</span>${icon(open ? 'chevron-up' : 'chevron-down')}</button>
    ${open ? `<div class="rows" style="border-top:1px solid var(--hh-line)">
      ${sysRow('route', 'Útválasztó', run.router === 'done' ? `Kiválasztotta: ${CONSULT_RUN.agents.map(a => sp(a.sp).name.toLowerCase()).join(', ')}` : 'Melyik szakértő kell a kérdéshez?', run.router)}
      ${run.router === 'done' ? CONSULT_RUN.agents.map(a => { const failed = partial && a.sp === 'diet' && run.agents === 'done'; return `<div class="act-row ${sp(a.sp).cls}">${cap(a.sp)}<span><b>${sp(a.sp).name}</b><br><span class="small muted">${esc(a.task)}</span></span>${STATUS(failed ? 'error' : run.agents)}
        ${run.shown ? `<ul class="tools">${a.tools.slice(0, failed ? 1 : run.shown).map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</div>`; }).join('') : ''}
      <div class="act-row sp-gp">${cap('gp')}<span><b>Háziorvos</b><br><span class="small muted">Összefoglalja, amit a szakértők mondtak</span></span>${STATUS(run.sum)}</div>
      ${sysRow('shield', 'Biztonsági ellenőrzés', run.check !== 'done' ? 'Átnézi a kész választ' : fixed ? '1 mondatot kivett, mert gyógyszert javasolt volna' : 'Nem talált diagnózist vagy gyógyszertanácsot', run.check)}
    </div>` : ''}</section>`;
}
function specSection(id, note, body, failed = false) {
  if (failed) return `<div class="spec-failed ${sp(id).cls}">${cap(id)}<span><b>${sp(id).name}</b><br><span class="small muted">Most nem válaszolt, ezért az ő szempontja hiányzik.</span></span></div>`;
  return `<details class="spec ${sp(id).cls}"><summary>${cap(id)}<span><b>${sp(id).name}</b><br><span class="small muted">${note}</span></span>${icon('chevron-down', 'chev')}</summary><div class="spec-body">${body}</div></details>`;
}
function teamAnswer() {
  const partial = S.example === 'partial', gone = `<span class="cite gone">${icon('file', 'sm')}<span class="t">A forrást törölted</span></span>`;
  const src = (id, page, hl) => S.example === 'deleted' && id === 'lab-2026-10' ? gone : cite(id, page, hl);
  return `<div class="answer-by sp-gp">${cap('gp', true)}<span class="who"><b>Háziorvos</b><span class="small muted">${partial ? 'A laborértelmező válasza alapján' : 'A laborértelmező és a dietetikus válasza alapján'}</span></span></div>
    <p class="answer-lead">A 2026. október 14-i laborod két értéke összefügghet a fáradtsággal. Hogy valóban ez okozza-e, azt csak orvos tudja megítélni.</p>
    <ul class="points">
      <li class="flag"><span><b>D-vitamin (25-OH).</b> 38 nmol/l, a leleten megadott tartomány (75–250) alatt van. ${src('lab-2026-10', 1, 'vitd')} ${by('lab')}</span></li>
      <li class="flag"><span><b>Ferritin.</b> 15 µg/l, a tartomány alsó határán van; egy éve még 34 volt. ${src('lab-2026-10', 1, 'ferritin')} ${cite('lab-2025-09', 1, 'ferritin')} ${by('lab')}</span></li>
      ${partial ? '' : `<li><span>${GENERAL()}<br>Vasban gazdag a vörös hús, a máj, a hüvelyesek és a spenót. A C-vitamin segíti a vas felszívódását. ${by('diet')}</span></li>`}</ul>
    <p class="missing">${icon('clock', 'sm')}<span>B12-vitamin- és folsaveredményt nem találtak a leleteid között.</span></p>
    <div class="specs"><h3 class="specs-title">Amit a szakértők mondtak</h3>
      ${specSection('lab', '4 megállapítás, 5 forrás', `<p>A ferritin és a hemoglobin együtt csökken 2025 szeptembere óta. ${cite('lab-2026-03', 1, 'ferritin')} ${cite('lab-2025-09', 1, 'ferritin')}</p>
        <p>A hemoglobin 121 g/l, a tartományon (120–160) belül. ${src('lab-2026-10', 1, 'hgb')}</p><p>A TSH 2,4 mIU/l, a tartományon belül. ${src('lab-2026-10', 2, 'tsh')}</p>`)}
      ${specSection('diet', '2 megállapítás, 1 forrás', `<p>A leleteidben nincs étrendi javaslat. A legutóbbi ferritined 15 µg/l volt. ${src('lab-2026-10', 1, 'ferritin')}</p>
        <p>${GENERAL()}<br>Az étkezéshez ivott kávé és tea ronthatja a vas felszívódását.</p>`, partial)}</div>
    <div class="doctor-qs"><h4>Kérdések az orvosodhoz</h4><ol><li>Érdemes-e részletesebben megvizsgálni a vasháztartásomat?</li><li>Mikor ismételjük meg a laborvizsgálatot?</li></ol></div>`;
}

/* One specialist (Phase 4 built this for the GP). */
const DISCLAIMER = () => `<div class="disclaimer">${icon('info', 'sm')}<span>Ez nem orvosi tanács. A döntést beszéld meg az orvosoddal.</span></div>`;
const URGENT = `<strong>Ha most mellkasi fájdalmat, hirtelen gyengeséget vagy beszédzavart érzel, hívd a 112-t.</strong>
  <p class="small" style="margin-top:4px">Ne várj a válaszra vagy az időpontodra. Ha bizonytalan vagy, akkor is hívd.</p>`;

function gpActivity(i) {
  if (S.gp.mode === 'consilium') return teamActivity();
  const who = S.gp.expert, t = S.example === 'measures' ? { tools: ['Profil', 'Mérések: vérnyomás, 30 nap', 'Mérések: pulzus, 30 nap', 'Keresés a leletekben: vérnyomás'], seconds: 11.6, quotes: 2 } : GP_TURNS[i], run = S.gp.run && i === S.gp.turns - 1 ? S.gp.run : { agent: 'done', shown: t.tools.length, check: 'done' };
  const open = S.gp.open === i || S.gp.run && i === S.gp.turns - 1;
  const st = k => k === 'done' ? `<span class="status done">${icon('check', 'sm')}Kész</span>` : k === 'work' ? '<span class="status work"><span class="spinner"></span>Dolgozik</span>' : `<span class="status wait">${icon('clock', 'sm')}Vár</span>`;
  const done = run.check === 'done';
  return `<section class="panel activity" aria-label="Hogyan készült a válasz">
    <button class="activity-toggle" data-gp-open="${i}" aria-expanded="${!!open}"><span>${done ? `<b>${t.tools.length} lépés, ${t.quotes} ellenőrzött forrás</b> <span class="small faint">${fmtNum(t.seconds, 1)} mp</span>` : `<b>${sp(who).name}: dolgozik</b>`}</span>${icon(open ? 'chevron-up' : 'chevron-down')}</button>
    ${open ? `<div class="rows" style="border-top:1px solid var(--hh-line)">
      <div class="act-row ${sp(who).cls}">${cap(who)}<span><b>${sp(who).name}</b></span>${st(run.agent)}
        ${run.shown ? `<ul class="tools">${t.tools.slice(0, run.shown).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>
      <div class="act-row"><span class="cap" style="--c:var(--hh-ink-3)" aria-hidden="true">${icon('shield', 'sm')}</span><span><b>Biztonsági ellenőrzés</b><br><span class="small muted">${done ? 'Nem talált diagnózist vagy gyógyszertanácsot' : 'Átnézi a kész választ'}</span></span>${st(run.check)}</div>
    </div>` : ''}</section>`;
}
function gpAnswer(i) {
  if (S.gp.mode === 'consilium') return teamAnswer();
  const who = S.gp.expert;
  const by = `<div class="answer-by ${sp(who).cls}">${cap(who, true)}<span class="who"><b>${sp(who).name}</b><span class="small muted">AI-ágens, ${S.example === 'measures' ? 'a méréseid és a leleteid' : 'a leleteid'} alapján</span></span></div>`;
  const general = `<span class="general-note">${icon('info', 'sm')}Általános ismeret, nem a leleteidből</span>`;
  const first = (id, page, hl) => S.example === 'deleted' ? `<span class="cite gone">${icon('file', 'sm')}<span class="t">A forrást törölted</span></span>` : cite(id, page, hl);
  if (S.example === 'measures' && who === 'cardio') return `${by}${measureAnswer()}`;
  if (!['gp', 'lab'].includes(who)) return `${by}<p class="answer-lead">A prototípusban a háziorvos és a laborértelmező válasza van előre rögzítve. ${sp(who).name} ugyanígy, a saját szempontjából válaszol.</p>`;
  if (i === 0) return `${by}
    <p class="answer-lead">A 2026. október 14-i laborod két értéke összefügghet a fáradtsággal. Hogy valóban ez okozza-e, azt csak orvos tudja megítélni.</p>
    <ul class="points">
      <li class="flag"><span><b>D-vitamin (25-OH): 38 nmol/l.</b> A leleten megadott tartomány (75–250) alatt van, és egy év alatt 58-ról csökkent. ${first('lab-2026-10', 1, 'vitd')} ${cite('lab-2025-09', 1, 'vitd')}</span></li>
      <li class="flag"><span><b>Ferritin: 15 µg/l.</b> A tartomány alsó határán van. ${first('lab-2026-10', 1, 'ferritin')}</span></li>
      <li><span><b>Hemoglobin: 121 g/l.</b> A tartományon (120–160) belül van. ${first('lab-2026-10', 1, 'hgb')}</span></li>
      <li><span>${general}<br>A ferritin a szervezet vasraktárát jelzi. Alacsony vasraktár mellett gyakori a fáradékonyság.</span></li></ul>
    <p class="missing">${icon('clock', 'sm')}<span>B12-vitamin- és folsaveredményt nem találtam a leleteid között.</span></p>
    <div class="doctor-qs"><h4>Kérdések az orvosodhoz</h4><ol><li>Érdemes-e részletesebben megvizsgálni a vasháztartásomat?</li><li>Mikor ismételjük meg a laborvizsgálatot?</li></ol></div>`;
  return `${by}<p class="answer-lead">A leleteidben nincs étrendi javaslat, ezért csak általánosságban tudok válaszolni.</p>
    <ul class="points"><li class="flag"><span>A legutóbbi ferritined 15 µg/l volt. ${cite('lab-2026-10', 1, 'ferritin')}</span></li>
      <li><span>${general}<br>Vasban gazdag a vörös hús, a máj, a hüvelyesek és a spenót. A C-vitamin segíti a vas felszívódását, az étkezéshez ivott kávé és tea ronthatja.</span></li></ul>
    <div class="doctor-qs"><h4>Kérdések az orvosodhoz</h4><ol><li>Elég-e az étrend, vagy más teendő is van az alacsony vasraktárral?</li></ol></div>`;
}
function gpHistory() {
  if (!CONVERSATIONS.length) return '<p class="small muted panel-pad">Még nincs korábbi beszélgetésed.</p>';
  return `<ul class="rows convs">${CONVERSATIONS.map(c => `<li class="conv ${S.gp.id === c.id ? 'on' : ''}"><button class="conv-open" data-conv="${c.id}" ${S.gp.id === c.id ? 'aria-current="true"' : ''}><b class="small">${esc(c.title)}</b><span class="xs faint">${c.expert ? sp(c.expert).name : 'Konzílium'}, ${fmtDate(c.date)}</span></button>
    <button class="icon-btn" data-conv-del="${c.id}" aria-label="Törlés: ${esc(c.title)}">${icon('x')}</button></li>`).join('')}</ul>`;
}
function renderConsult(empty = false) {
  const team = S.gp.mode === 'consilium', who = sp(S.gp.expert);
  const turns = empty ? 0 : S.gp.turns, failed = S.state === 'error' || S.example === 'unchecked', limit = S.example === 'limit';
  const thread = [];
  for (let i = 0; i < turns; i++) {
    const running = S.gp.run && i === turns - 1;
    thread.push(`<div class="msg-user">${esc(i === 0 && S.gp.q ? S.gp.q : GP_TURNS[i].q)}</div>`);
    /* The emergency check runs in code on the question itself, so this appears at once, before the answer. */
    if (S.example === 'urgent' && i === turns - 1) thread.push(`<div class="urgent" role="alert"><span class="ico">${icon('alert')}</span><div>${URGENT}</div></div>`);
    if (failed && i === turns - 1) thread.push(`<div class="alert-box" role="alert">${icon('alert')}<div><b>Most nem érkezett válasz</b><p class="small">${S.example === 'unchecked' ? 'A választ nem tudtuk ellenőrizni, ezért nem mutatjuk meg.' : 'Az AI-szolgáltatás nem válaszolt.'} A kérdésedet megőriztük, és nem számít bele a napi keretbe.</p>
      <button class="btn btn-secondary btn-sm" data-action="retry">${icon('refresh', 'sm')}Újrapróbálás</button></div></div>`);
    else thread.push(gpActivity(i), `<section class="panel answer" aria-label="Válasz" aria-live="polite">${running ? `<p class="small faint">${team ? 'A válasz akkor jelenik meg, amikor a szakértők végeztek, és ellenőriztük. Ez akár egy-két perc is lehet.' : 'A válasz akkor jelenik meg, amikor ellenőriztük. Ez általában 10–30 másodperc.'}</p>` : gpAnswer(i)}</section>`);
  }
  return `<div class="screen consult-screen" style="padding-bottom:0">
    <div class="screen-head"><div><h1 tabindex="-1">Konzultáció</h1><p>Az AI-szakértők a leleteidből és a méréseidből válaszolnak, és minden állítás mellé odateszik a forrást.</p></div>
      <div class="consult-actions">${turns ? `<button class="btn btn-secondary btn-sm" data-action="new-conv">${icon('plus', 'sm')}Új beszélgetés</button>` : ''}
      <button class="btn btn-quiet btn-sm only-narrow" data-action="history">${icon('clock', 'sm')}Korábbiak</button></div></div>
    <div class="consult">
      <div class="thread">${turns ? `<p class="conv-mode small muted">${team ? `${icon('route', 'sm')}<span><b>Konzílium.</b> A kérdéseidhez a rendszer választ szakértőket.</span>` : `${cap(who.id)}<span><b>${who.name}.</b> ${who.role}.</span>`}</p>${thread.join('')}` : `<div class="mode-switch"><div class="seg-ui" role="group" aria-label="Ki válaszoljon?"><button aria-pressed="${team}" data-mode="consilium">Konzílium</button><button aria-pressed="${!team}" data-mode="single">Egy szakértő</button></div>
          ${team ? '' : `<div class="team" role="group" aria-label="Szakértő választása">${Object.values(SPECIALISTS).map(s => `<button class="${s.cls}" aria-pressed="${who.id === s.id}" data-expert="${s.id}">${cap(s.id)}<span>${s.name}</span></button>`).join('')}</div>`}</div>
        <div class="panel state"><div class="ico-wrap">${team ? icon('route') : cap(who.id, true)}</div><h2>${team ? 'Kérdezd a konzíliumot' : who.name}</h2><p>${team ? 'A rendszer kiválaszt legfeljebb három szakértőt. Egyszerre nézik át a leleteidet, a háziorvos egy válaszba foglalja, amit mondtak, és egy ellenőr átnézi, mielőtt megkapod.' : `${who.role}. ${who.limit || ''}`}</p>
        <div class="suggestions" style="justify-content:center"><button type="button" data-ask="${team ? 'Mit mutat a legutóbbi laborom?' : who.ask}">${team ? 'Mit mutat a legutóbbi laborom?' : who.ask}</button><button type="button" data-ask="Mit kérdezzek az orvosomtól?">Mit kérdezzek az orvosomtól?</button></div></div>`}</div>
      <aside class="consult-side only-wide"><section class="panel"><h2 class="section-title side-title">Korábbi beszélgetések</h2>${gpHistory()}</section></aside>
    </div>
    <div class="consult-dock">
      ${limit ? `<div class="limit" role="status">${icon('clock', 'sm')}<span><b>Elérted a mai 20 kérdést.</b> Holnap újra kérdezhetsz. A korábbi válaszaidat addig is megnézheted.</span></div>`
      : `<form class="composer" data-action="send"><label class="sr-only" for="composer-in">${team ? 'Kérdés a konzíliumnak' : `Kérdés, a válaszadó: ${who.name.toLowerCase()}`}</label>
        <textarea id="composer-in" rows="1" maxlength="1000" placeholder="${team ? 'Kérdezz a leleteidről…' : `Kérdezd a ${who.acc}…`}" ${S.gp.run ? 'disabled' : ''}>${esc(S.gp.draft || '')}</textarea>
        <button class="btn btn-primary" type="submit" ${S.gp.run ? 'disabled' : ''}>${icon('send')}<span class="sr-only">Küldés</span></button></form>`}
      ${DISCLAIMER()}</div>
  </div>`;
}
let gpTimers = [];
function playGp(q) {
  gpTimers.forEach(clearTimeout); gpTimers = [];
  const team = S.gp.mode === 'consilium';
  if (S.gp.turns >= (team ? 1 : GP_TURNS.length)) S.gp.turns = 0;
  if (!S.gp.turns) { S.gp.q = q; S.gp.id = 'c1'; }
  S.gp.turns++; S.gp.draft = ''; S.gp.open = null;
  const t = GP_TURNS[S.gp.turns - 1], steps = [];
  const run = S.gp.run = team ? { router: 'work', agents: 'wait', shown: 0, sum: 'wait', check: 'wait' } : { agent: 'work', shown: 0, check: 'wait' };
  if (team) {
    steps.push(() => { run.router = 'done'; run.agents = 'work'; });
    [1, 2, 3, 4].forEach(n => steps.push(() => { run.shown = n; }));
    steps.push(() => { run.agents = 'done'; run.sum = 'work'; }, () => { run.sum = 'done'; run.check = 'work'; });
  } else {
    t.tools.forEach((_, i) => steps.push(() => { run.shown = i + 1; }));
    steps.push(() => { run.agent = 'done'; run.check = 'work'; });
  }
  steps.push(() => { S.gp.run = null; });
  const show = () => { if (location.hash === '#consult') { render({ keep: true }); $$('.thread .msg-user').at(-1)?.scrollIntoView({ block: 'start' }); } };
  if (reduceMotion()) S.gp.run = null; else steps.forEach((fn, i) => gpTimers.push(setTimeout(() => { fn(); show(); }, 600 * (i + 1))));
  if (location.hash !== '#consult') location.hash = 'consult'; else show();
}
function confirmDelete(title, text, onYes) {
  openDrawer(title, `<p>${text}</p>`, '<button class="btn btn-quiet" data-action="close-drawer">Mégsem</button><button class="btn btn-danger" id="confirm-yes">Törlés</button>');
  $('#confirm-yes').onclick = () => { closeDrawer(); onYes(); };
}

/* ---------- plain-language explanation on the document page ---------- */
function explainPanel(id) {
  const st = S.explain[id], x = EXPLANATIONS[id] || EXPLANATIONS.default;
  return `<section class="panel panel-pad" aria-labelledby="ex-p"><h2 class="section-title" id="ex-p">Közérthetően</h2>
    <div aria-live="polite">${st === 'done' ? `${x.text.map(p => `<p style="margin-top:8px">${esc(p)}</p>`).join('')}
      <h3 class="terms-title">Szakkifejezések ebben a leletben</h3><dl class="terms">${x.terms.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
      <p class="xs faint" style="margin-top:12px">Gépi magyarázat, nem orvosi vélemény. A szakkifejezések jelentése általános ismeret.</p>`
    : st === 'work' ? '<p class="small muted" style="margin-top:8px;display:flex;gap:8px;align-items:center"><span class="spinner"></span>Készül a magyarázat. Ez általában fél percen belül megvan.</p>'
    : `<p class="muted" style="margin-top:8px">Elmagyarázzuk hétköznapi nyelven, mi áll ebben a leletben, és mit jelentenek a latin és szakkifejezések.</p>
      <button class="btn btn-secondary" style="margin-top:12px" data-explain="${id}">${icon('info')}Magyarázd el közérthetően</button>`}</div></section>`;
}

const METRICS = {
  weight: { name: 'Testsúly', unit: 'kg', dec: 1, color: 'var(--hh-accent)', get: () => MEASUREMENTS.weight.map(p => ({ t: p.at, v: p.v, src: p.src })) },
  fat: { name: 'Testzsír', unit: '%', dec: 1, color: 'var(--hh-sp-diet)', get: () => MEASUREMENTS.fat.map(p => ({ t: p.at, v: p.v, src: p.src })) },
  bp: { name: 'Vérnyomás', unit: 'Hgmm', dec: 0, color: 'var(--hh-sp-cardio)' },
  pulse: { name: 'Pulzus', unit: '/perc', dec: 0, color: 'var(--hh-sp-cardio)', get: () => MEASUREMENTS.bp.filter(p => Number.isFinite(p.pulse)).map(p => ({ t: p.at, v: p.pulse, src: p.src })) },
  sleep: { name: 'Alvás', unit: 'óra', dec: 0, color: 'var(--hh-sp-hand)', daily: true, say: hm, label: v => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`, tick: v => v / 60, step: () => 120, most: ['Legrövidebb', 'Leghosszabb'], note: 'Az ébredés napjához számítjuk. Az éjszakai ébrenlét nincs benne.' },
  steps: { name: 'Lépésszám', unit: 'lépés', dec: 0, color: 'var(--hh-sp-physio)', daily: true, say: v => `${fmtNum(v)} lépés`, label: v => fmtNum(v), tick: v => fmtNum(v), step: m => (m > 8000 ? 4000 : 2000), most: ['Legkevesebb', 'Legtöbb'], note: 'A mai nap még tart, ezért az átlagban nincs benne.' }
};
function hm(v) { const h = Math.floor(v / 60), m = Math.round(v % 60); return [h && `${h} ó`, (m || !h) && `${m} p`].filter(Boolean).join(' '); }
const daysAgo = at => { const a = new Date(at), b = new Date(TODAY); a.setHours(12, 0, 0, 0); b.setHours(12, 0, 0, 0); return Math.round((b - a) / 864e5); };
/* Two sleeps of a day are one bar. Only whole days count in the averages. */
function dailyTotals(k, days) {
  const by = new Map();
  MEASUREMENTS[k].forEach(p => { const d = daysAgo(p.at); if (d < days) by.set(d, { d, t: p.at, v: (by.get(d)?.v || 0) + p.v, part: k === 'steps' && d === 0 }); });
  return [...by.values()].sort((a, b) => b.d - a.d);
}
const meanOf = a => Math.round(a.reduce((x, y) => x + y.v, 0) / a.length);
function renderMeasurements(none = false) {
  if (none || S.phone === 'first') return emptyMeasurements();
  const m = S.measure; const M = METRICS[m.metric];
  const inRange = p => (TODAY - p.t) / 864e5 < m.days;
  let series, readings, stats, cfg, total;
  if (m.metric === 'bp') {
    const bp = MEASUREMENTS.bp.filter(p => (TODAY - p.at) / 864e5 < m.days);
    const sys = bp.map(p => ({ t: p.at, v: p.sys })), dia = bp.map(p => ({ t: p.at, v: p.dia }));
    series = [{ name: 'Szisztolés', color: 'var(--hh-sp-cardio)', points: sys }, { name: 'Diasztolés', color: 'var(--hh-sp-pharm)', points: dia }];
    const avg = a => Math.round(a.reduce((x, y) => x + y.v, 0) / a.length);
    const maxP = bp.reduce((a, b) => (b.sys > a.sys ? b : a));
    total = bp.length;
    stats = [['Átlag', `${avg(sys)}/${avg(dia)}`], ['Mérések', bp.length], ['Legmagasabb', `${maxP.sys}/${maxP.dia}`]];
    readings = bp.slice(-m.shown).reverse().map(p => ({ at: p.at, val: `${p.sys}/${p.dia} <small class="faint">Hgmm</small>${Number.isFinite(p.pulse) ? `, <span class="nowrap">pulzus ${p.pulse}</span>` : ''}`, src: p.src, flag: p.sys >= 130 || p.dia >= 85 }));
    cfg = { series, unit: 'Hgmm', refs: [{ v: 120, label: '120' }, { v: 80, label: '80' }], height: 260, lastLabel: true, aria: `Vérnyomás az elmúlt ${m.days} napban, átlag ${avg(sys)}/${avg(dia)} Hgmm` };
  } else if (M.daily) {
    const bars = dailyTotals(m.metric, m.days), all = dailyTotals(m.metric, m.days + 7).filter(b => !b.part), whole = bars.filter(b => !b.part), vs = whole.map(b => b.v);
    const avg = m.days > 7 ? whole.map(b => ({ d: b.d, v: meanOf(all.filter(x => x.d >= b.d && x.d < b.d + 7)) })) : null;
    const list = MEASUREMENTS[m.metric].filter(p => daysAgo(p.at) < m.days);
    series = [{ name: 'Naponta', color: M.color, bar: true }, ...(avg ? [{ name: '7 napos átlag', color: M.color }] : [])];
    total = list.length;
    stats = [['Napi átlag', m.metric === 'steps' ? fmtNum(meanOf(whole)) : hm(meanOf(whole))], [M.most[0], m.metric === 'steps' ? fmtNum(Math.min(...vs)) : hm(Math.min(...vs))], [M.most[1], m.metric === 'steps' ? fmtNum(Math.max(...vs)) : hm(Math.max(...vs))]];
    readings = list.slice(-m.shown).reverse().map(p => ({ at: p.at, val: m.metric === 'steps' ? `${fmtNum(p.v)} <small class="faint">lépés</small>${daysAgo(p.at) ? '' : ' <span class="small faint">eddig</span>'}` : hm(p.v), src: p.src, when: m.metric === 'steps' ? fmtDayName(p.at) : `${fmtWhen(p.at)}-ig` }));
    cfg = { bars, avg, days: m.days, color: M.color, say: M.say, label: M.label, tick: M.tick, step: M.step, height: 260, aria: `${M.name} az elmúlt ${m.days} napban, ${whole.length} napról van adat, napi átlag ${M.say(meanOf(whole))}` };
  } else {
    const pts = M.get().filter(inRange);
    const smooth = m.metric !== 'pulse' && pts.length > 7;
    const avg7 = pts.map((p, i) => { const w = pts.filter(q => q.t <= p.t && (p.t - q.t) / 864e5 < 7); return { t: p.t, v: Math.round(w.reduce((a, b) => a + b.v, 0) / w.length * 10) / 10 }; });
    series = smooth ? [{ name: 'Napi mérés', color: M.color, points: pts, dots: true }, { name: '7 napos átlag', color: M.color, points: avg7 }] : [{ name: M.name, color: M.color, points: pts }];
    const vs = pts.map(p => p.v); total = pts.length;
    stats = [['Átlag', fmtNum(vs.reduce((a, b) => a + b, 0) / vs.length, M.dec)], ['Legalacsonyabb', fmtNum(Math.min(...vs), M.dec)], ['Legmagasabb', fmtNum(Math.max(...vs), M.dec)]];
    readings = pts.slice(-m.shown).reverse().map(p => ({ at: p.t, val: `${fmtNum(p.v, M.dec)} <small class="faint">${M.unit}</small>`, src: p.src }));
    cfg = { series, unit: M.unit, dec: M.dec, height: 260, minSpan: m.metric === 'weight' ? 3 : m.metric === 'fat' ? 3 : 20, aria: `${M.name} az elmúlt ${m.days} napban, utolsó érték ${fmtNum(pts[pts.length - 1].v, M.dec)} ${M.unit}` };
  }
  S._charts = { meas: cfg };
  return `<div class="screen">
    ${measureHead()}
    ${S.phone === 'denied' ? deniedBox() : `<div class="sync-status shown" role="status">${S.syncing ? '<span class="spinner"></span><span>Szinkronizálás…</span>' : '<span class="dot"></span><span>Utolsó szinkron: ma 7:21, Android app</span>'}</div>`}
    <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center">
      <div class="chip-row" role="group" aria-label="Mérés típusa">${Object.entries(METRICS).map(([k, v]) => `<button class="chip" aria-pressed="${m.metric === k}" data-metric-tab="${k}">${v.name}</button>`).join('')}</div>
      <div class="seg-ui" role="group" aria-label="Időszak">${[7, 30, 90].map(d => `<button aria-pressed="${m.days === d}" data-days="${d}">${d} nap</button>`).join('')}</div>
    </div>
    <section class="panel panel-pad" aria-labelledby="ch-t">
      <div class="section-head"><h2 class="section-title" id="ch-t">${M.name}, utolsó ${m.days} nap</h2><span class="faint small">${M.unit}</span></div>
      ${chartSlot('meas', cfg)}
      <div class="legend" style="margin-top:8px">${series.map(s => `<span><i style="--c:${s.color}${s.dots ? ';width:7px;height:7px;border-radius:50%;opacity:.5' : s.bar ? `;width:9px;height:12px;border-radius:3px 3px 0 0;opacity:${m.days > 7 ? .4 : 1}` : ''}"></i>${s.name}</span>`).join('')}
        ${m.metric === 'bp' ? '<span class="faint">Szaggatott vonal: 120/80 Hgmm, az optimális tartomány felső határa (ESH 2023)</span>' : ''}${M.note ? `<span class="faint">${M.note}</span>` : ''}</div>
      <div class="stats rows" style="margin-top:12px;border-top:1px solid var(--hh-line)">${stats.map(s => `<div class="stat"><span>${s[0]}</span><b>${s[1]}</b></div>`).join('')}</div>
    </section>
    <section aria-labelledby="rl-t"><div class="section-head"><h2 class="section-title" id="rl-t">Legutóbbi mérések</h2></div>
      <div class="panel panel-pad rows" style="padding-top:4px;padding-bottom:4px">${readings.map(r => `<div class="reading"><span><b>${r.val}</b>${r.flag ? ' <span class="tag tag-warn">Magasabb</span>' : ''}<br><span class="source">${icon(r.src === 'manual' ? 'edit' : 'phone', 'sm')}${SOURCES[r.src]}</span></span><span class="small faint">${r.when || fmtWhen(r.at)}<button class="icon-btn" data-reading-del="${m.metric}:${+r.at}" aria-label="${r.when || fmtWhen(r.at)}, mérés törlése">${icon('x')}</button></span></div>`).join('')}</div>
      ${total > m.shown ? `<button class="btn btn-quiet btn-sm" style="margin-top:8px" data-action="more-readings">Továbbiak (${total - m.shown})</button>` : ''}</section>
  </div>`;
}
const fmtDayName = x => (daysAgo(x) === 0 ? 'ma' : daysAgo(x) === 1 ? 'tegnap' : fmtShort(x));
const inApp = () => S.phone !== 'web';
function measureHead(none = false) {
  if (none) return '<div class="screen-head"><div><h1 tabindex="-1">Mérések</h1><p>Még nincs mérésed. Háromféleképpen kerülhet ide.</p></div></div>';
  return `<div class="screen-head"><div><h1 tabindex="-1">Mérések</h1><p>A telefonod a Health Connectből olvassa a mérőid, az órád és a lépésszámlálód adatait.</p></div>
      <div class="consult-actions">${inApp() && S.phone !== 'denied' ? `<button class="btn btn-secondary" data-action="sync" ${S.syncing ? 'disabled' : ''}>${icon('refresh')}Szinkronizálás</button>` : S.phone === 'web' ? `<button class="btn btn-secondary" data-action="import">Importálás</button>` : ''}<button class="btn btn-primary" data-action="add-measure">${icon('plus')}Mérés hozzáadása</button></div></div>`;
}
function deniedBox() {
  return `<div class="alert-box warn" role="status">${icon('alert')}<div><b>A telefonod most nem adja át a méréseidet</b><p class="small">A Health Connectben kikapcsoltad az engedélyt. Az eddigi méréseid megvannak, új nem érkezik.</p>
      <button class="btn btn-secondary btn-sm" data-action="grant">Beállítások megnyitása</button></div></div>`;
}
function emptyMeasurements() {
  return `<div class="screen">${measureHead(true)}
    <div class="ways">
      <section class="panel panel-pad way"><span class="ico-wrap">${icon('phone')}</span><h2 class="section-title">Magától, a telefonodról</h2><p class="muted">${inApp() ? 'Az Omron és a Xiaomi méréseit a Health Connectből olvassuk ki, amikor megnyitod az appot.' : 'Nyisd meg az appot az androidos telefonodon. A mérések onnan érkeznek, és itt is látod őket.'}</p>
        <a class="btn btn-primary" href="#devices">${inApp() ? 'Telefon összekötése' : 'Hogyan működik?'}</a></section>
      <section class="panel panel-pad way"><span class="ico-wrap">${icon('upload')}</span><h2 class="section-title">Fájlból</h2><p class="muted">Ha egy app CSV-fájlba tudja menteni a méréseidet, egyszerre mindet felveheted.</p><button class="btn btn-secondary" data-action="import">Fájl importálása</button></section>
      <section class="panel panel-pad way"><span class="ico-wrap">${icon('edit')}</span><h2 class="section-title">Kézzel</h2><p class="muted">Vérnyomás, testsúly, pulzus, alvás vagy lépésszám, egyesével beírva.</p><button class="btn btn-secondary" data-action="add-measure">Mérés hozzáadása</button></section>
    </div></div>`;
}

/* ---------- devices ---------- */
function renderDevices(none = false) {
  const first = S.phone === 'first' || none && inApp(), web = S.phone === 'web', denied = S.phone === 'denied';
  const lastOf = (list, src) => list.filter(x => x.src === src).pop()?.at;
  const last = { omron: lastOf(MEASUREMENTS.bp, 'omron'), xiaomi: lastOf(MEASUREMENTS.weight, 'xiaomi'), watch: lastOf(MEASUREMENTS.sleep, 'watch'), phone: new Date('2026-11-17T07:21:00') };
  const typeRow = t => `<li class="type-row"><span class="ico">${icon(t.icon)}</span><span><b>${t.name}</b><br><span class="small muted">${first ? t.why : `${SOURCES[t.from]}, ${t.app}`}</span></span>${first ? '' : denied ? '<span class="tag tag-warn">Nincs engedély</span>' : `<span class="small faint">${fmtWhen(last[t.from])}</span>`}</li>`;
  const list = `<ul class="rows type-list">${HEALTH_TYPES.map(typeRow).join('')}</ul>`;
  let phone;
  if (first) phone = `<section class="panel" aria-labelledby="dv-p"><div class="panel-pad"><h2 class="section-title" id="dv-p">Kösd össze a telefonoddal</h2>
      <p class="muted" style="margin-top:6px">A mérőid és az órád appja a telefonod Health Connect tárába írhatja az adataidat. Innen csak olvasunk, és csak ezt a hatot:</p></div>${list}
      <div class="pf-foot"><p class="small muted">A következő ablakban az Android kérdez rá, egyenként. Amelyiket nem engedélyezed, az kimarad.</p><button class="btn btn-primary" data-action="grant">Engedélyek megadása</button><button class="btn btn-quiet btn-sm" data-action="privacy">Mi történik a méréseimmel?</button></div></section>`;
  else if (none) phone = `<section class="panel panel-pad" aria-labelledby="dv-p"><h2 class="section-title" id="dv-p">Telefon</h2><p class="muted" style="margin:6px 0 12px">Még nincs összekötve. A böngésző nem fér hozzá a telefonod méréseihez, ehhez az androidos app kell.</p>
      <ol class="steps"><li>Telepítsd a Consilium appot az androidos telefonodra, és jelentkezz be.</li><li>Az appban nyisd meg az Eszközök oldalt.</li><li>Add meg az engedélyeket. A méréseid ezután itt is megjelennek.</li></ol></section>`;
  else phone = `<section class="panel" aria-labelledby="dv-p"><div class="panel-pad pf-head"><div><h2 class="section-title" id="dv-p">Android telefon</h2><p class="small muted">Health Connect${web ? '. A szinkron a telefonodon fut, amikor megnyitod az appot.' : ''}</p></div>${denied ? '' : S.syncing ? '<span class="status work"><span class="spinner"></span>Szinkronizálás…</span>' : '<span class="tag tag-ok">Összekötve</span>'}</div>
      ${denied ? `<div class="panel-pad" style="padding-top:0">${deniedBox()}</div>` : ''}${list}
      <div class="pf-foot"><p class="small muted">Utolsó szinkron: ma 7:21</p><div class="pf-buttons">${web || denied ? '' : `<button class="btn btn-secondary btn-sm" data-action="sync" ${S.syncing ? 'disabled' : ''}>${icon('refresh', 'sm')}Szinkronizálás</button>`}<button class="btn btn-quiet btn-sm" data-action="disconnect">Leválasztás</button></div></div></section>`;
  return `<div class="screen">
    <div class="screen-head"><div><h1 tabindex="-1">Eszközök</h1><p>Innen érkeznek a méréseid.</p></div></div>
    <div class="pf-layout"><div class="pf-col">${phone}
        <details class="panel help"><summary><b>Nem érkezik meg egy mérés?</b>${icon('chevron-down', 'chev')}</summary><div class="help-body">
          <p><b>1. Nézd meg a gyári appban.</b> Az OMRON connectben vagy a Zepp Life-ban látszik a mérés?</p>
          <p><b>2. Kapcsold be ott a megosztást.</b> A beállításokban keresd a Health Connect nevet. Nem minden app és nem minden verzió tudja.</p>
          <p><b>3. Ha nem találod,</b> mentsd ki a méréseidet fájlba, és importáld, vagy írd be kézzel.</p></div></details></div>
      <div class="pf-col"><section class="panel" aria-labelledby="dv-f"><div class="panel-pad"><h2 class="section-title" id="dv-f">Fájlból</h2><p class="muted" style="margin-top:6px">CSV-fájl egy másik appból vagy táblázatból. Mentés előtt megmutatjuk, mit olvastunk ki belőle.</p></div>
        ${IMPORTS.length && !none ? `<ul class="rows pf-list">${IMPORTS.map((x, i) => `<li><span><b>${esc(x.name)}</b><span class="hit-meta"><span>${x.count} mérés</span><span>${fmtDate(x.date)}</span></span></span><span class="pf-actions"><button class="icon-btn" data-import-del="${i}" aria-label="${esc(x.name)}, import törlése">${icon('x')}</button></span></li>`).join('')}</ul>` : ''}
        <div class="pf-foot"><button class="btn btn-secondary" data-action="import">${icon('upload')}Fájl importálása</button></div></section>
        <section class="panel panel-pad" aria-labelledby="dv-m"><h2 class="section-title" id="dv-m">Kézzel</h2><p class="muted" style="margin:6px 0 12px">Egy-egy mérést bármikor beírhatsz.</p><button class="btn btn-secondary" data-action="add-measure">${icon('plus')}Mérés hozzáadása</button></section></div>
    </div>
    <p class="small muted pf-privacy">${icon('shield', 'sm')}<span>A méréseidet csak te látod. AI-szolgáltatóhoz akkor kerülnek, amikor a szakértőktől kérdezel, és a válaszhoz kellenek.</span></p>
  </div>`;
}
/* Health Connect opens this page too, from its own permission window. */
function openPrivacy() {
  openDrawer('Mi történik a méréseimmel?', `<div class="panel panel-pad" style="display:grid;gap:12px">
    <p><b>Mit olvasunk?</b> Vérnyomást, pulzust, testsúlyt, testzsírt, az alvásod hosszát és a napi lépésszámodat. A Health Connectbe nem írunk, és mást nem kérünk.</p>
    <p><b>Hova kerül?</b> A Consilium fiókodba. Csak te látod.</p>
    <p><b>Ki kapja meg?</b> Ha a szakértőktől kérdezel, a válaszhoz szükséges mérések az AI-szolgáltatóhoz kerülnek, ha ehhez hozzájárultál. Másnak nem adjuk át, és nem hirdetünk belőle.</p>
    <p><b>Hogyan vonod vissza?</b> Az Eszközök oldalon leválaszthatod a telefont, vagy a Health Connectben kikapcsolhatod az engedélyt. A már elmentett méréseket a Mérések oldalon törölheted.</p></div>`);
}
const COLUMN_NAMES = { when: 'Dátum és idő', sys: 'Szisztolés (Hgmm)', dia: 'Diasztolés (Hgmm)', pulse: 'Pulzus (/perc)', weight: 'Testsúly (kg)', fat: 'Testzsír (%)', skip: 'Kihagyom' };
function openImport() {
  const f = IMPORT_FILE;
  if (S.importStep === 1) return openDrawer('Mérések importálása', `<div class="panel panel-pad" style="display:grid;gap:14px">
    <p>Válassz egy CSV-fájlt. Kell benne lennie egy dátumnak és legalább egy ezek közül: vérnyomás, pulzus, testsúly, testzsír.</p>
    <button class="btn btn-primary" data-action="import-next">${icon('upload')}Fájl kiválasztása</button>
    <button class="link small" style="justify-self:start" data-action="toast" data-msg="A mintafájl letöltése az appban működik.">Mintafájl letöltése</button>
    <p class="small muted">Legfeljebb 2 MB. A fájlt nem tároljuk, csak a mérések kerülnek a fiókodba.</p></div>`);
  openDrawer('Ellenőrizd importálás előtt', `<div style="display:grid;gap:14px">
    <section class="panel panel-pad"><h3 class="section-title">${esc(f.name)}</h3><ul class="import-sum"><li>${icon('check', 'sm')}<b>${f.fresh} új mérés</b></li><li>${icon('link', 'sm')}${f.known} már megvan, kimarad</li><li class="warn">${icon('alert', 'sm')}${f.bad.length} sort nem értünk: ${f.bad.map(b => `${b.line}. sor, ${b.why}`).join('; ')}</li></ul></section>
    <section class="panel panel-pad pf-form" style="margin-top:0"><h3 class="section-title">Mi van az oszlopokban?</h3>${f.cols.map(([n, v], i) => `<div class="pf-field col-map"><label for="ic-${i}">${esc(n)}</label><select id="ic-${i}" class="ask-input">${Object.entries(COLUMN_NAMES).map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`).join('')}</section>
    <section class="panel panel-pad"><h3 class="section-title" style="margin-bottom:8px">Az első három mérés</h3><div style="overflow-x:auto"><table class="value-table"><thead><tr><th>Mikor</th><th>Vérnyomás</th><th>Pulzus</th></tr></thead><tbody>${f.sample.map(r => `<tr><td>${r[0]}</td><td class="v">${r[1]}/${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table></div></section></div>`,
    `<button class="btn btn-quiet" data-action="close-drawer">Mégsem</button><button class="btn btn-primary" data-action="import-save">${f.fresh} mérés importálása</button>`);
}

/* ---------- measurements as a source ---------- */
const mcite = (k, label) => `<button type="button" class="cite measure" data-mcite="${k}" aria-label="Forrás: saját méréseid, ${METRICS[k].name.toLowerCase()}, ${label}. Megnyitás">${icon('activity', 'sm')}<span class="t">${METRICS[k].name}, ${label}</span></button>`;
const last30 = () => MEASUREMENTS.bp.filter(p => (TODAY - p.at) / 864e5 < 30);
const mean = all => { const a = all.filter(Number.isFinite); return Math.round(a.reduce((x, y) => x + y, 0) / a.length); };
function measureAnswer() {
  const bp = last30(), top = bp.reduce((a, b) => (b.sys > a.sys ? b : a));
  return `<p class="answer-lead">Az elmúlt 30 napban ${bp.length} otthoni mérésed van, az átlaguk ${mean(bp.map(p => p.sys))}/${mean(bp.map(p => p.dia))} Hgmm. Egy mérés volt ennél jóval magasabb.</p>
    <ul class="points">
      <li><span><b>Átlag: ${mean(bp.map(p => p.sys))}/${mean(bp.map(p => p.dia))} Hgmm.</b> Az átlagos pulzusod ${mean(bp.map(p => p.pulse))} volt percenként. ${mcite('bp', 'utolsó 30 nap')}</span></li>
      <li class="flag"><span><b>${fmtDate(top.at)}: ${top.sys}/${top.dia} Hgmm.</b> Egyetlen magasabb érték, a rákövetkező mérések újra alacsonyabbak. ${mcite('bp', fmtDate(top.at))}</span></li>
      <li><span><span class="general-note">${icon('info', 'sm')}Általános ismeret, nem a saját adataidból</span><br>A vérnyomás napon belül is változik. Mérés előtt pár perc ülés, nyugalomban, pontosabb képet ad.</span></li></ul>
    <p class="missing">${icon('clock', 'sm')}<span>Kardiológiai leletet nem találtam a dokumentumaid között.</span></p>
    <div class="doctor-qs"><h4>Kérdések az orvosodhoz</h4><ol><li>Megfelelőek-e nálam ezek az otthoni értékek?</li><li>Milyen gyakran érdemes mérnem?</li></ol></div>`;
}
function openMeasureCitation() {
  const bp = last30();
  openDrawer('Saját méréseid', `<p class="small muted">Vérnyomás, utolsó 30 nap</p>
    <div class="stats panel panel-pad" style="margin:10px 0">${[['Átlag', `${mean(bp.map(p => p.sys))}/${mean(bp.map(p => p.dia))}`], ['Mérések', bp.length], ['Legmagasabb', Math.max(...bp.map(p => p.sys))]].map(x => `<div class="stat"><span>${x[0]}</span><b>${x[1]}</b></div>`).join('')}</div>
    <p class="small muted" style="margin-bottom:6px">Ezekből a mérésekből dolgozott a szakértő:</p>
    <div class="panel panel-pad rows" style="padding-top:4px;padding-bottom:4px">${bp.slice().reverse().map(p => `<div class="reading"><span><b>${p.sys}/${p.dia} <small class="faint">Hgmm</small>${Number.isFinite(p.pulse) ? `, <span class="nowrap">pulzus ${p.pulse}</span>` : ''}</b><br><span class="source">${icon(p.src === 'manual' ? 'edit' : 'phone', 'sm')}${SOURCES[p.src]}</span></span><span class="small faint">${fmtWhen(p.at)}</span></div>`).join('')}</div>`,
    '<span class="small faint">Az átlagot a program számolja, nem az AI.</span><button class="btn btn-secondary btn-sm" data-measure="bp">Grafikon</button>');
}
function renderConsent() {
  return `<div class="screen"><div class="screen-head"><div><h1 tabindex="-1">AI-hozzájárulás</h1><p>Az appban ablakként jelenik meg, a következő kérdés vagy feltöltés előtt.</p></div></div>
    <section class="panel panel-pad" style="max-width:560px;display:grid;gap:12px"><h2 class="section-title">Mielőtt az AI az adataiddal dolgozik</h2>
      <div class="pf-suggest" style="padding:12px"><span class="ico">${icon('info')}</span><p class="small"><b>Miért kérdezzük újra?</b> A szakértők mostantól a tünetnaplódat, a rehabilitációs tervedet és a fotónaplód jegyzeteit is látják. A fotóidat nem.</p></div>
      <p>A Google Gemini nevű AI-szolgáltatásához kerül: a dokumentumaid tartalma (átírás, adatkinyerés, összefoglaló, magyarázat, keresési index), a beírt kereséseid és kérdéseid, és amikor kérdezel, az adott beszélgetés, a profilod a gyógyszerlistáddal együtt, és a válaszhoz szükséges leletrészletek, mérések <b>és naplóbejegyzések</b>. A fotónaplód képei nem kerülnek hozzá.</p>
      <p>A fájljaidat titkosítva tároljuk, és csak te látod őket. A szolgáltató csak az adott feladathoz szükséges tartalmat kapja meg.</p>
      <p>Hozzájárulás nélkül nem tudunk feltöltést fogadni és kérdésre válaszolni. A méréseidet és a naplóidat enélkül is vezetheted.</p>
      <div class="pf-buttons"><button class="btn btn-primary" data-action="toast" data-msg="Köszönjük, a hozzájárulásodat elmentettük.">Elfogadom</button><button class="btn btn-quiet" data-action="toast" data-msg="Rendben. A méréseid AI nélkül is elérhetők.">Most nem</button></div></section></div>`;
}

function renderLabs() {
  const key = S.lab; const ser = LAB_SERIES[key]; const last = ser.points[ser.points.length - 1];
  const flag = flagOf(last.v, ser.lo, ser.hi);
  const rawNames = [...new Set(ser.points.map(p => p.raw).filter(Boolean))];
  const cfg = { series: [{ name: ser.name, color: 'var(--hh-sp-lab)', points: ser.points.map(p => ({ t: D(p.date), v: p.v })) }],
    band: { lo: ser.lo, hi: ser.hi, label: ser.lo === 0 ? `Referencia: ${fmtNum(ser.hi, ser.decimals || 1)} alatt` : `Referencia: ${fmtNum(ser.lo, ser.decimals)}–${fmtNum(ser.hi, ser.decimals)}` },
    unit: ser.unit, dec: ser.decimals, height: 260, xTicks: 'points', xPad: 0.12, zero: ser.lo === 0,
    aria: `${ser.name} ${ser.points.length} mérése: ${ser.points.map(p => `${fmtDate(p.date)} ${fmtNum(p.v, ser.decimals)}`).join(', ')} ${ser.unit}. Referencia ${fmtNum(ser.lo, ser.decimals)}–${fmtNum(ser.hi, ser.decimals)}.` };
  S._charts = { lab: cfg };
  const list = Object.entries(LAB_SERIES);
  return `<div class="screen">
    <div class="screen-head"><div><h1 tabindex="-1">Labortrendek</h1><p>${list.length} laborelem 3 leletből, 2 laborból. Az azonos vizsgálatokat a rendszer akkor is összekapcsolja, ha a laborok másként nevezik őket.</p></div></div>
    <div class="analyte-picker chip-row" role="group" aria-label="Laborelem">${list.map(([k, s]) => { const l = s.points[s.points.length - 1]; const f = flagOf(l.v, s.lo, s.hi);
      return `<button class="chip" aria-pressed="${k === key}" data-lab="${k}">${s.name}${f !== 'in' ? ` ${icon(f === 'low' ? 'arrow-down' : 'arrow-up', 'sm')}` : ''}</button>`; }).join('')}</div>
    <div class="labs-layout">
      <nav class="panel rows analyte-list-panel" aria-label="Laborelemek">${list.map(([k, s]) => { const l = s.points[s.points.length - 1]; const f = flagOf(l.v, s.lo, s.hi);
        return `<button class="analyte" data-lab="${k}" aria-current="${k === key}"><span><b>${s.name}</b>${f !== 'in' ? ` <span class="tag tag-warn">${f === 'low' ? 'Alacsony' : 'Magas'}</span>` : ''}</span>
          <b>${fmtNum(l.v, s.decimals)} <span class="xs faint">${s.unit}</span></b>${rangeBar(l.v, s.lo, s.hi, s.unit, s.decimals, true)}</button>`; }).join('')}</nav>
      <div style="display:grid;gap:20px;min-width:0">
        <section class="panel panel-pad" aria-labelledby="an-t" style="display:grid;gap:16px">
          <div class="screen-head"><div><h2 class="section-title" id="an-t">${ser.name}</h2>
            <p class="muted small">Legutóbb ${fmtDate(last.date)}</p></div>
            <div style="text-align:right"><div style="font-size:var(--hh-text-2xl);font-weight:700;line-height:1" class="num">${fmtNum(last.v, ser.decimals)} <span class="small muted">${ser.unit}</span></div><div style="margin-top:6px">${flagTag(flag)}</div></div></div>
          ${chartSlot('lab', cfg)}
          <div class="legend"><span><i style="--c:var(--hh-sp-lab)"></i>Mért érték</span><span><i class="band"></i>Referenciatartomány</span><span><i style="--c:var(--hh-warn);height:10px;width:10px;border-radius:50%"></i>Tartományon kívül</span></div>
          ${rawNames.length > 1 ? `<div class="norm-note"><span class="ico">${icon('link')}</span><span>Két néven szerepel a leleteidben: ${rawNames.map(n => `„${esc(n)}”`).join(' és ')}. Ugyanaz a vizsgálat, ezért egy trendként látod.</span></div>` : ''}
        </section>
        <section class="panel panel-pad" aria-labelledby="vt-t"><h2 class="section-title" id="vt-t" style="margin-bottom:10px">Értékek és források</h2>
          <div style="overflow-x:auto"><table class="value-table"><thead><tr><th>Dátum</th><th>Eredmény</th><th class="ref-col">Referencia</th><th>Forrás</th></tr></thead><tbody>
          ${ser.points.slice().reverse().map(p => `<tr><td>${fmtDate(p.date)}</td><td class="v">${fmtNum(p.v, ser.decimals)} ${ser.unit}${flagOf(p.v, ser.lo, ser.hi) !== 'in' ? `<br>${flagTag(flagOf(p.v, ser.lo, ser.hi))}` : ''}</td>
            <td class="ref-col">${ser.lo === 0 ? `${fmtNum(ser.hi, 1)} alatt` : `${fmtNum(ser.lo, ser.decimals)}–${fmtNum(ser.hi, ser.decimals)}`}</td><td>${cite(p.doc, p.page, key, true)}</td></tr>`).join('')}
          </tbody></table></div>
          <div style="margin-top:14px"><button class="btn btn-secondary" data-ask-lab="${key}">${cap('lab')}Kérdezd a laborértelmezőt</button></div>
        </section>
      </div>
    </div>
  </div>`;
}

/* ---------- timeline ---------- */
const SP_FIELD = { gp: 'Háziorvosi', lab: 'Labor', diet: 'Dietetika', hand: 'Kézsebészet', derm: 'Bőrgyógyászat', radio: 'Radiológia', cardio: 'Kardiológia', pharm: 'Gyógyszerészet', physio: 'Gyógytorna' };
const plural = n => `${n} dokumentum`;
/* Lab values outside the range on one document, as shown on the timeline row. */
const outOfRange = id => Object.values(LAB_SERIES).filter(s => s.points.some(p => p.doc === id && flagOf(p.v, s.lo, s.hi) !== 'in')).length;
function renderTimeline() {
  const all = DOCUMENTS.slice().sort((a, b) => b.date.localeCompare(a.date));
  const specs = [...new Set(all.map(d => d.sp))];
  const list = all.filter(d => S.timelineSp === 'all' || d.sp === S.timelineSp);
  const years = [...new Set(list.map(d => d.date.slice(0, 4)))];
  const chips = [['all', 'Mind', all.length], ...specs.map(id => [id, SP_FIELD[id], all.filter(d => d.sp === id).length])];
  return `<div class="screen">
    <div class="screen-head"><div><h1 tabindex="-1">Idővonal</h1><p>Minden leleted időrendben, a legfrissebbel kezdve.</p></div></div>
    <div class="chip-row" role="group" aria-label="Szűrés szakterület szerint">${chips.map(([k, l, n]) => `<button class="chip" aria-pressed="${S.timelineSp === k}" data-timeline-sp="${k}">${k === 'all' ? '' : `<i class="dot-sp ${sp(k).cls}" aria-hidden="true"></i>`}${l} <span class="count">${n}</span></button>`).join('')}</div>
    ${years.map(y => { const items = list.filter(d => d.date.startsWith(y)); return `<section aria-labelledby="ty-${y}">
      <h2 class="tl-year" id="ty-${y}">${y} <span>${plural(items.length)}</span></h2>
      <ol class="timeline">${items.map(d => { const out = outOfRange(d.id); return `<li class="${sp(d.sp).cls}">
        <time datetime="${d.date}">${fmtShort(d.date)}</time>
        <a class="tl-card panel" href="#doc-${d.id}"><span class="tl-main"><span class="hit-title">${esc(d.title)}</span>
          <span class="hit-meta"><span class="sp-name">${SP_FIELD[d.sp]}</span><span>${esc(d.inst)}</span></span>
          <span class="tl-summary">${esc(d.summary)}</span>
          ${out ? `<span class="hit-foot"><span class="tag tag-warn">${icon('alert', 'sm')}${out} érték a tartományon kívül</span></span>` : ''}</span>
          <span class="hit-side">${icon('chevron-right')}</span></a></li>`; }).join('')}</ol></section>`; }).join('')}
    ${S.timelineSp === 'all' ? `<section aria-labelledby="ty-none"><h2 class="tl-year" id="ty-none">Dátum nélkül <span>${plural(1)}</span></h2>
      <div class="panel panel-pad tl-undated"><span><b>beutalo_szkennelt.jpg</b><br><span class="small muted">Nem találtunk rajta dátumot. Add meg, és a helyére kerül.</span></span>
      <button class="btn btn-secondary btn-sm" data-action="toast" data-msg="A dokumentum oldalán a Dátum mező nyílik meg javításra.">${icon('edit', 'sm')}Dátum megadása</button></div></section>` : ''}
  </div>`;
}

/* ---------- profile ---------- */
const SEXES = [['nő', 'Nő'], ['férfi', 'Férfi'], ['', 'Nem adom meg']];
const BLOOD = ['0−', '0+', 'A−', 'A+', 'B−', 'B+', 'AB−', 'AB+'];
const ageOf = b => { const d = D(b); let a = TODAY.getFullYear() - d.getFullYear(); if (TODAY < new Date(TODAY.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };
function basicsFields(p, blood) {
  return `<div class="pf-field"><label for="pf-birth">Születési dátum</label><input id="pf-birth" class="ask-input" type="date" value="${p.birth}"><span class="xs faint">Az életkorod miatt: sok referenciaérték korfüggő.</span></div>
    <fieldset class="pf-field"><legend>Biológiai nem</legend><div class="pf-radios">${SEXES.map(([v, l]) => `<label><input type="radio" name="pf-sex" value="${v}" ${p.sex === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div><span class="xs faint">Néhány laborérték tartománya nemenként eltér.</span></fieldset>
    <div class="pf-field"><label for="pf-height">Magasság (cm)</label><input id="pf-height" class="ask-input" inputmode="numeric" value="${p.height}"></div>
    ${blood ? `<div class="pf-field"><label for="pf-blood">Vércsoport</label><select id="pf-blood" class="ask-input"><option value="">Nem tudom</option>${BLOOD.map(b => `<option ${p.blood === b ? 'selected' : ''}>${b}</option>`).join('')}</select></div>` : ''}`;
}
function rowActions(kind, i, name) {
  return `<span class="pf-actions"><button class="icon-btn" data-profile-edit="${kind}:${i}" aria-label="${esc(name)} szerkesztése">${icon('edit')}</button><button class="icon-btn" data-profile-del="${kind}:${i}" aria-label="${esc(name)} törlése">${icon('x')}</button></span>`;
}
const medRow = (m, i) => `<li><span><b>${esc(m.name)}</b>${m.dose || m.schedule ? `<span class="small">${esc([m.dose, m.schedule].filter(Boolean).join(', '))}</span>` : ''}<span class="hit-meta"><span class="tag tag-neutral">${m.kind === 'drug' ? 'Gyógyszer' : 'Vitamin, étrend-kiegészítő'}</span>${m.end ? `<span>Eddig szedted: ${fmtDate(m.end)}</span>` : m.start ? `<span>${fmtMonthYear(m.start)} óta</span>` : ''}</span></span>${rowActions('meds', i, m.name)}</li>`;
function renderProfile() {
  const p = PROFILE;
  const view = `<dl class="pf-facts">${[['Születési dátum', p.birth ? `${fmtDateLong(p.birth)} (${ageOf(p.birth)} éves)` : ''], ['Biológiai nem', p.sex], ['Magasság', p.height ? `${p.height} cm` : ''], ['Vércsoport', p.blood]]
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${v ? esc(v) : '<span class="faint">Nincs megadva</span>'}</dd></div>`).join('')}</dl>`;
  const form = `<form data-action="save-basics" class="pf-form">${basicsFields(p, true)}<div class="pf-buttons"><button class="btn btn-primary">Mentés</button><button class="btn btn-quiet" type="button" data-action="cancel-basics">Mégse</button></div></form>`;
  const empty = t => `<p class="muted small pf-empty">${t}</p>`;
  return `<div class="screen">
    <div class="screen-head"><div><h1 tabindex="-1">Profil</h1><p>Ezek segítenek pontosabban értelmezni a leleteidet. Minden mező elhagyható.</p></div><a class="btn btn-secondary" href="#emergency">${icon('alert')}Sürgősségi kártya</a></div>
    ${p.suggestions.slice(0, 1).map((s, i) => `<section class="pf-suggest" aria-labelledby="sg-${i}"><span class="ico">${icon('file')}</span><div>
        <h2 id="sg-${i}">${s.kind === 'med' ? 'Szeded ezt?' : 'Felvegyük az állapotaid közé?'}</h2>
        <p><b>${esc(s.name)}</b>${s.code ? ` (BNO: ${s.code})` : s.dose ? `, ${esc(s.dose)}` : ''} szerepel az egyik leletedben.${p.suggestions.length > 1 ? ` <span class="muted">Utána még ${p.suggestions.length - 1} javaslat van.</span>` : ''}</p>
        <div style="margin-top:8px">${cite(s.doc, s.page)}</div></div>
      <div class="actions"><button class="btn btn-secondary btn-sm" data-suggest="add:${i}">${icon('plus', 'sm')}${s.kind === 'med' ? 'Igen, felveszem' : 'Felveszem'}</button><button class="btn btn-quiet btn-sm" data-suggest="skip:${i}">${s.kind === 'med' ? 'Nem szedem' : 'Nem kell'}</button></div></section>`).join('')}
    <div class="pf-layout">
      <div class="pf-col">
        <section class="panel panel-pad" aria-labelledby="pf-b"><div class="pf-head"><h2 class="section-title" id="pf-b">Alapadatok</h2>${S.profileEdit ? '' : `<button class="btn btn-quiet btn-sm" data-action="edit-basics">${icon('edit', 'sm')}Szerkesztés</button>`}</div>${S.profileEdit ? form : view}</section>
        <section class="panel" aria-labelledby="pf-a"><div class="pf-head panel-pad"><h2 class="section-title" id="pf-a">Allergiák</h2><button class="btn btn-quiet btn-sm" data-profile-add="allergy">${icon('plus', 'sm')}Hozzáadás</button></div>
          ${p.allergies.length ? `<ul class="rows pf-list">${p.allergies.map((a, i) => `<li><span><b>${esc(a.name)}</b><span class="hit-meta">${a.reaction ? `<span>Tünet: ${esc(a.reaction)}</span>` : ''}${a.severity ? `<span>Súlyosság: ${a.severity}</span>` : ''}</span></span>${rowActions('allergies', i, a.name)}</li>`).join('')}</ul>` : empty('Nincs megadva allergia.')}</section>
      </div>
      <div class="pf-col">
        <section class="panel" aria-labelledby="pf-c"><div class="pf-head panel-pad"><h2 class="section-title" id="pf-c">Betegségek, állapotok</h2><button class="btn btn-quiet btn-sm" data-profile-add="condition">${icon('plus', 'sm')}Hozzáadás</button></div>
          ${p.conditions.length ? `<ul class="rows pf-list">${p.conditions.map((c, i) => `<li><span><b>${esc(c.name)}</b><span class="hit-meta">${c.status === 'active' ? '<span class="tag tag-info">Fennáll</span>' : '<span class="tag tag-neutral">Rendeződött</span>'}${c.since ? `<span>${c.since} óta</span>` : ''}${c.code ? `<span>BNO: ${c.code}</span>` : ''}</span></span>${rowActions('conditions', i, c.name)}</li>`).join('')}</ul>` : empty('Nincs megadva állapot.')}</section>
        <section class="panel" aria-labelledby="pf-m"><div class="pf-head panel-pad"><h2 class="section-title" id="pf-m">Gyógyszerek, vitaminok</h2><button class="btn btn-quiet btn-sm" data-profile-add="med">${icon('plus', 'sm')}Hozzáadás</button></div>
          ${p.meds.some(m => !m.end) ? `<ul class="rows pf-list">${p.meds.map((m, i) => m.end ? '' : medRow(m, i)).join('')}</ul>` : empty('Nincs felvéve gyógyszer vagy vitamin.')}
          ${p.meds.some(m => m.end) ? `<details class="pf-past"><summary>Korábban szedett (${p.meds.filter(m => m.end).length})${icon('chevron-down', 'chev')}</summary><ul class="rows pf-list">${p.meds.map((m, i) => m.end ? medRow(m, i) : '').join('')}</ul></details>` : ''}
          <div class="pf-foot"><p class="small muted">Csak feljegyzés arról, amit szedsz. Az adagolásról az orvosod dönt.</p>${p.meds.length ? `<button class="btn btn-secondary btn-sm" data-ask-pharm="1">${cap('pharm')}Kérdezd a gyógyszerészt</button>` : ''}</div></section>
      </div>
    </div>
    <p class="small muted pf-privacy">${icon('shield', 'sm')}<span>A profilodat a gyógyszerlistával együtt csak te látod. AI-szolgáltatóhoz akkor kerül, amikor a szakértőktől kérdezel. TAJ-számot ne írj be sehova.</span></p>
  </div>`;
}
function openMedForm(i, from) {
  const m = from || (i == null ? { kind: 'drug' } : PROFILE.meds[i]);
  openDrawer(`Gyógyszer, vitamin ${i == null ? 'hozzáadása' : 'szerkesztése'}`, `<form class="panel panel-pad pf-form" data-action="save-med" data-i="${i ?? ''}" data-from="${from ? 1 : ''}">
    ${from ? `<p class="small muted">A leletből olvastuk ki. Nézd át, és javítsd, ha másképp szeded. ${cite(from.doc, from.page)}</p>` : ''}
    <div class="pf-field"><label for="md-name">Megnevezés</label><input id="md-name" class="ask-input" required value="${esc(m.name || '')}" placeholder="ahogy a dobozon áll"></div>
    <fieldset class="pf-field"><legend>Fajta</legend><div class="pf-radios">${[['drug', 'Gyógyszer'], ['supplement', 'Vitamin, étrend-kiegészítő']].map(([v, l]) => `<label><input type="radio" name="md-kind" value="${v}" ${m.kind === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>
    <div class="pf-field"><label for="md-sub">Hatóanyag (elhagyható)</label><input id="md-sub" class="ask-input" value="${esc(m.substance || '')}"></div>
    <div class="pf-field"><label for="md-dose">Adag (elhagyható)</label><input id="md-dose" class="ask-input" value="${esc(m.dose || '')}" placeholder="ahogy a recepten vagy a dobozon áll"></div>
    <div class="pf-field"><label for="md-when">Mikor szeded? (elhagyható)</label><input id="md-when" class="ask-input" value="${esc(m.schedule || '')}" placeholder="pl. reggel, étkezés után"></div>
    <div class="pf-field"><label for="md-start">Mióta? (elhagyható)</label><input id="md-start" class="ask-input" type="date" value="${m.start || ''}"></div>
    <div class="pf-field"><label for="md-end">Meddig szedted?</label><input id="md-end" class="ask-input" type="date" value="${m.end || ''}"><span class="xs faint">Hagyd üresen, ha most is szeded.</span></div>
    <button class="btn btn-primary">Mentés</button></form>`);
}
function openProfileForm(kind, i) {
  if (kind === 'med') { openMedForm(i); return; }
  const c = kind === 'condition'; const list = c ? PROFILE.conditions : PROFILE.allergies; const x = i == null ? {} : list[i];
  const verb = i == null ? 'hozzáadása' : 'szerkesztése';
  openDrawer(`${c ? 'Állapot' : 'Allergia'} ${verb}`, `<form class="panel panel-pad pf-form" data-action="save-profile-item" data-kind="${kind}" data-i="${i ?? ''}">
    <div class="pf-field"><label for="pi-name">${c ? 'Megnevezés' : 'Mire vagy allergiás?'}</label><input id="pi-name" class="ask-input" required value="${esc(x.name || '')}" placeholder="${c ? 'pl. pajzsmirigy-alulműködés' : 'pl. penicillin'}"></div>
    ${c ? `<fieldset class="pf-field"><legend>Állapot</legend><div class="pf-radios">${[['active', 'Fennáll'], ['resolved', 'Rendeződött']].map(([v, l]) => `<label><input type="radio" name="pi-status" value="${v}" ${(x.status || 'active') === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>
      <div class="pf-field"><label for="pi-since">Mióta? (év, elhagyható)</label><input id="pi-since" class="ask-input" inputmode="numeric" value="${x.since || ''}"></div>`
    : `<div class="pf-field"><label for="pi-reaction">Milyen tünetet okoz? (elhagyható)</label><input id="pi-reaction" class="ask-input" value="${esc(x.reaction || '')}"></div>
      <div class="pf-field"><label for="pi-sev">Súlyosság (elhagyható)</label><select id="pi-sev" class="ask-input">${['', 'enyhe', 'közepes', 'súlyos'].map(v => `<option value="${v}" ${x.severity === v ? 'selected' : ''}>${v || 'Nem tudom'}</option>`).join('')}</select></div>`}
    <button class="btn btn-primary">Mentés</button></form>`);
}

/* ---------- after registration ---------- */
function renderWelcome() {
  const first = S.welcomeStep === 1;
  const head = `<div class="wl-brand"><span class="brand-mark">${icon('tube', 'sm')}</span>Consilium</div>`;
  const steps = `<p class="small muted wl-step">${S.welcomeStep}. lépés a 2-ből</p>`;
  return `<div class="welcome">${head}<div class="panel wl-card">${steps}${first
    ? `<h1 tabindex="-1">Néhány alapadat rólad</h1><p class="muted">Segítenek pontosabban értelmezni a leleteidet. Bármelyiket kihagyhatod, és később a Profilban megadhatod.</p>
      <form data-action="welcome-next" class="pf-form">${basicsFields({ birth: '', sex: null, height: '' }, false)}<button class="btn btn-primary">Mentés és tovább</button><button class="btn btn-quiet" type="button" data-action="welcome-skip">Kihagyom</button></form>`
    : `<h1 tabindex="-1">Mivel kezdjük?</h1><p class="muted">Egy lelet elég hozzá, hogy lásd, mit tud a Consilium.</p>
      <div class="wl-options"><a class="wl-option" href="#documents">${icon('camera')}<span><b>Feltöltök egy leletet</b><span class="small muted">Fotó vagy PDF. Kiolvassuk belőle a fontos adatokat.</span></span>${icon('chevron-right')}</a>
      <a class="wl-option" href="#dashboard">${icon('home')}<span><b>Előbb körülnézek</b><span class="small muted">Az áttekintésre viszünk.</span></span>${icon('chevron-right')}</a></div>`}</div></div>`;
}

/* ---------- router ---------- */
/*PHASE7*/
/*PHASE8*/
/*PAGES*/

const ROUTES = {
  start: { title: 'Demó', nav: '', bare: true, render: renderStart },
  offline: { title: 'Nincs kapcsolat', nav: '', bare: true, render: renderOffline },
  shared: { title: 'Megosztott leletek', nav: '', bare: true, render: renderShared },
  settings: { title: 'Beállítások', nav: 'settings', render: renderSettings },
  shares: { title: 'Megosztás', nav: 'shares', render: renderShares },
  emergency: { title: 'Sürgősségi kártya', nav: 'profile', render: renderEmergency },
  insights: { title: 'Észrevételek', nav: 'insights', render: renderInsights },
  reminders: { title: 'Emlékeztetők', nav: 'reminders', render: renderReminders },
  symptoms: { title: 'Tünetnapló', nav: 'symptoms', render: renderSymptoms },
  visit: { title: 'Vizit-felkészítő', nav: 'visit', render: renderVisit },
  photos: { title: 'Fotónapló', nav: 'photos', render: renderPhotos },
  rehab: { title: 'Rehabilitáció', nav: 'rehab', render: renderRehab },
  dashboard: { title: 'Áttekintés', nav: 'dashboard', render: renderDashboard },
  documents: { title: 'Dokumentumok', nav: 'documents', render: renderDocuments },
  search: { title: 'Keresés', nav: 'search', render: renderSearch },
  pages: { title: 'Dokumentumok', nav: 'documents', render: renderPages },
  consult: { title: 'Konzultáció', nav: 'consult', render: () => (inDemo() ? renderDemoConsult() : renderConsult(false)) },
  measurements: { title: 'Mérések', nav: 'measurements', render: renderMeasurements },
  devices: { title: 'Eszközök', nav: 'devices', render: renderDevices },
  consent: { title: 'AI-hozzájárulás', nav: '', render: renderConsent },
  labs: { title: 'Labortrendek', nav: 'labs', render: renderLabs },
  timeline: { title: 'Idővonal', nav: 'timeline', render: renderTimeline },
  profile: { title: 'Profil', nav: 'profile', render: renderProfile },
  welcome: { title: 'Első lépések', nav: '', render: renderWelcome }
};
function currentRoute() {
  const h = location.hash.slice(1);
  if (h.startsWith('doc-')) return { key: 'doc', id: h.slice(4), title: 'Dokumentum', nav: 'documents', render: () => renderDocument(h.slice(4)) };
  if (h.startsWith('photos-')) return { ...ROUTES.photos, key: 'photos', render: () => renderSeries(h.slice(7)) };
  return { key: ROUTES[h] ? h : 'dashboard', ...(ROUTES[h] || ROUTES.dashboard) };
}
let lastKey = null;
function render(opts = {}) {
  const r = currentRoute();
  S._charts = {};
  const html = S.state !== 'normal' && !r.bare && r.key !== 'welcome' && r.key !== 'emergency' ? stateView(r.key, S.state) : r.render();
  $('#stage').classList.toggle('no-shell', r.key === 'welcome' || !!r.bare);
  $('#screen').innerHTML = html; afterRender();
  $('#topbar-title').textContent = r.title;
  document.title = `${r.title}: Consilium prototípus`;
  $$('[data-nav]').forEach(a => { if (a.dataset.nav === r.nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  charts.clear(); ro.disconnect(); mountCharts(S._charts || {});
  if (r.key !== lastKey) { $('#main').scrollTop = 0; if (opts.focus) $('#screen h1')?.focus({ preventScroll: true }); }
  lastKey = r.key;
}
window.addEventListener('hashchange', () => { closeDrawer(); render({ focus: true }); });

/* ---------- drawer, toast ---------- */
let lastFocus = null;
function openDrawer(title, body, foot = '') {
  lastFocus = document.activeElement;
  $('#drawer-title').textContent = title; $('#drawer-body').innerHTML = body; $('#drawer-foot').innerHTML = foot;
  $('#drawer-foot').hidden = !foot;
  if (inDemo()) demoForms($('#drawer'));
  $('#drawer').classList.add('open'); $('#scrim').classList.add('open'); $('#drawer').setAttribute('aria-hidden', 'false');
  setTimeout(() => $('#drawer-close').focus(), 30);
}
function closeDrawer() {
  if (!$('#drawer').classList.contains('open')) return;
  $('#drawer').classList.remove('open'); $('#scrim').classList.remove('open'); $('#drawer').setAttribute('aria-hidden', 'true');
  lastFocus?.focus?.();
}
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }

function openCitation(docId, page, hl) {
  const d = docById(docId);
  openDrawer(d.title, `<p class="small muted">${DOC_TYPES[d.type]}, ${fmtDateLong(d.date)}, ${page}. oldal</p>
      <figure class="quote"><figcaption>A leletben ez áll</figcaption><blockquote>${esc(QUOTES[hl] || d.summary)}</blockquote></figure>${paper(docId, page)}`,
      `<span class="small faint">${esc(d.inst)}</span><a class="btn btn-secondary btn-sm" href="#doc-${docId}" data-open-doc-page="${page}">Teljes dokumentum</a>`);
}

/* ---------- simulated upload ---------- */
function simulateUpload(name) {
  const doc = { id: 'up-' + Date.now(), type: 'lab', sp: 'gp', title: name, date: TODAY.toISOString().slice(0, 10), status: 'processing', progress: 8, stepLabel: 'Feltöltve, sorban áll' };
  S.uploads.unshift(doc); render();
  const steps = [[900, 30, 'Átírás: 1/2 oldal'], [1900, 52, 'Átírás: 2/2 oldal'], [2900, 78, 'Adatok kinyerése'], [3800, 94, 'Indexelés a kereséshez']];
  steps.forEach(([ms, p, l]) => setTimeout(() => { doc.progress = p; doc.stepLabel = l; if (location.hash === '#documents') render(); }, reduceMotion() ? 0 : ms));
  setTimeout(() => { Object.assign(doc, { status: 'ready', type: 'lab', title: 'Feltöltött lelet: ' + name, inst: 'Felismert intézmény nélkül', fresh: true }); if (location.hash === '#documents') render(); toast('A dokumentum feldolgozása kész. Ellenőrizd a kinyert adatokat.'); }, reduceMotion() ? 0 : 4800);
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('button, a'); if (!el) return;
  const ds = el.dataset;
  if (ds.cite) { e.preventDefault(); openCitation(ds.cite, +ds.page, ds.hl); return; }
  if (ds.measure) { e.preventDefault(); closeDrawer(); S.measure.metric = ds.measure; location.hash = 'measurements'; render(); return; }
  if (ds.openDocPage) { S.doc.page = +ds.openDocPage; S.doc.hl = ds.hl; closeDrawer(); return; }
  if (ds.lab && el.closest('.screen')) { S.lab = ds.lab; if (location.hash !== '#labs') return; e.preventDefault(); render(); return; }
  if (ds.labOpen) { S.lab = ds.labOpen; location.hash = 'labs'; return; }
  if (ds.metric) { S.measure.metric = ds.metric; return; }
  if (ds.metricTab) { Object.assign(S.measure, { metric: ds.metricTab, shown: 8 }); render(); return; }
  if (ds.mcite) { openMeasureCitation(ds.mcite); return; }
  if (ds.mform) { openMeasureForm(ds.mform); $(`[data-mform="${ds.mform}"]`)?.focus(); return; }
  if (ds.readingDel) { const [k, at] = ds.readingDel.split(':'); confirmDelete('Törlöd a mérést?', `${fmtWhen(new Date(+at))}, ${METRICS[k].name.toLowerCase()}. A következő szinkron sem hozza vissza. A telefonod többi appjából nem törlődik.`, () => { const list = MEASUREMENTS[k === 'pulse' ? 'bp' : k]; list.splice(list.findIndex(x => +x.at === +at), 1); render(); toast('Mérés törölve.'); }); return; }
  if (ds.importDel) { const x = IMPORTS[+ds.importDel]; confirmDelete('Törlöd az importot?', `${esc(x.name)}: az ebből származó ${x.count} mérés végleg törlődik. A többi mérésed megmarad.`, () => { IMPORTS.splice(+ds.importDel, 1); render(); toast('Import törölve.'); }); return; }
  if (ds.days) { S.measure.days = +ds.days; render(); return; }
  if (ds.hitPage) { S.doc.page = +ds.hitPage; S.doc.hl = ''; return; }
  if (ds.searchType) { S.search.type = ds.searchType; render(); return; }
  if (ds.searchExample) { S.search.q = ds.searchExample; $('#global-q').value = S.search.q; render(); return; }
  if (ds.timelineSp) { S.timelineSp = ds.timelineSp; render(); $(`[data-timeline-sp="${S.timelineSp}"]`)?.focus(); return; }
  if (ds.profileAdd) { openProfileForm(ds.profileAdd); return; }
  if (ds.profileEdit) { const [k, i] = ds.profileEdit.split(':'); openProfileForm({ conditions: 'condition', allergies: 'allergy', meds: 'med' }[k], +i); return; }
  if (ds.profileDel) { const [k, i] = ds.profileDel.split(':'); const [x] = PROFILE[k].splice(+i, 1); render(); toast(`${x.name}: törölve a profilodból.`); return; }
  if (ds.suggest === 'add:0' && PROFILE.suggestions[0].kind === 'med') { openMedForm(null, { ...PROFILE.suggestions[0], kind: 'drug' }); return; }
  if (ds.suggest) { const [k, i] = ds.suggest.split(':'); const [x] = PROFILE.suggestions.splice(+i, 1);
    if (k === 'add') PROFILE.conditions.push({ name: x.name, code: x.code, status: 'active', since: docById(x.doc).date.slice(0, 4) });
    render(); toast(k === 'add' ? 'Felvettük az állapotaid közé.' : 'Rendben, ezt többet nem ajánljuk fel.'); return; }
  if (ds.go) { closeDrawer(); location.hash = ds.go; return; }
  if (ds.docfilter) { S.docFilter = ds.docfilter; render(); return; }
  if (ds.page && el.closest('.viewer')) { S.doc.page += +ds.page; S.doc.hl = ''; render(); return; }
  if (ds.mode) { S.gp.mode = ds.mode; render({ keep: true }); $(`[data-mode="${ds.mode}"]`)?.focus(); return; }
  if (ds.expert) { S.gp.expert = ds.expert; render({ keep: true }); $(`[data-expert="${ds.expert}"]`)?.focus(); return; }
  if (ds.gpOpen) { S.gp.open = S.gp.open === +ds.gpOpen ? null : +ds.gpOpen; render({ keep: true }); $(`[data-gp-open="${ds.gpOpen}"]`)?.focus(); return; }
  if (ds.conv) { closeDrawer(); const c = CONVERSATIONS.find(x => x.id === ds.conv); Object.assign(S.gp, { id: c.id, mode: c.expert ? 'single' : 'consilium', expert: c.expert || 'gp', turns: c.expert === 'gp' ? 2 : 1, run: null, open: null, q: c.expert ? c.title : '' }); render(); return; }
  if (ds.convDel) { const c = CONVERSATIONS.find(x => x.id === ds.convDel);
    confirmDelete('Törlöd a beszélgetést?', `„${esc(c.title)}”: a kérdéseid és a válaszok végleg törlődnek. A leleteid megmaradnak.`, () => { CONVERSATIONS.splice(CONVERSATIONS.indexOf(c), 1); if (S.gp.id === c.id) Object.assign(S.gp, { turns: 0, id: null }); render(); toast('Beszélgetés törölve.'); }); return; }
  if (ds.explain) { S.explain[ds.explain] = 'work'; render({ keep: true }); setTimeout(() => { S.explain[ds.explain] = 'done'; render({ keep: true }); }, reduceMotion() ? 0 : 1800); return; }
  if (ds.ask) { e.preventDefault(); playGp(ds.ask); return; }
  if (ds.askDoc) { const d = docById(ds.askDoc); Object.assign(S.gp, { mode: 'consilium', turns: 0, id: null, run: null, draft: `Mit jelent ez a lelet: ${d.title}, ${fmtDate(d.date)}?` }); location.hash = 'consult'; setTimeout(() => $('#composer-in')?.focus(), 60); return; }
  if (ds.askLab) { Object.assign(S.gp, { mode: 'single', expert: 'lab', turns: 0, id: null, run: null, draft: `Hogyan alakult ez az értékem: ${LAB_SERIES[ds.askLab].name}?` }); location.hash = 'consult'; setTimeout(() => $('#composer-in')?.focus(), 60); return; }
  if (ds.askPharm) { Object.assign(S.gp, { mode: 'single', expert: 'pharm', turns: 0, id: null, run: null, draft: 'Van a gyógyszereim között olyan, amit érdemes együtt átbeszélnem egy gyógyszerésszel?' }); location.hash = 'consult'; setTimeout(() => $('#composer-in')?.focus(), 60); return; }
  if (ds.later) { e.preventDefault(); toast(`${el.textContent.trim()}: ez a képernyő a prototípus következő körében készül el.`); closeDrawer(); return; }
  if (ds.proto) {
    const [k, v] = ds.proto.split(':'); S[k] = v;
    if (k === 'demo' || k === 'share' || k === 'install') { setProto(k, v); return; }
    if (k === 'view') $('#stage').dataset.view = v;
    if (k === 'theme') document.documentElement.dataset.theme = v;
    $$(`[data-proto^="${k}:"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.proto === ds.proto));
    if (ds.proto === 'example:measures') { Object.assign(S.gp, { id: 'c4', mode: 'single', expert: 'cardio', turns: 1, q: 'Hogyan alakult a vérnyomásom az elmúlt hónapban?', run: null, open: null }); if (location.hash !== '#consult') { location.hash = 'consult'; return; } }
    if (k === 'phone' && v === 'first' && location.hash !== '#devices') { location.hash = 'devices'; return; }
    if (['state', 'example', 'phone'].includes(k)) render(); return;
  }
  switch (ds.action) {
    case 'dismiss-insight': S.dismissedInsight = true; render(); toast('Az észrevételt elrejtetted. Az Észrevételek között továbbra is megtalálod.'); break;
    case 'retry': setProto('state', 'loading'); setTimeout(() => setProto('state', 'normal'), reduceMotion() ? 0 : 1200); break;
    case 'state-normal': setProto('state', 'normal'); break;
    case 'retry-doc': { const fake = { status: 'processing' }; S.failedFixed = true; S.uploads.unshift(Object.assign(fake, { id: 'retry', title: 'beutalo_szkennelt.jpg', sp: 'gp', progress: 40, stepLabel: 'Újrafeldolgozás' }));
      S.failedFixed = false; render(); setTimeout(() => { S.uploads = S.uploads.filter(u => u !== fake); S.failedFixed = true; render(); toast('Sikerült kiolvasni. Ellenőrizd a kinyert adatokat.'); }, reduceMotion() ? 0 : 2200); break; }
    case 'clear-doc-filter': S.docFilter = 'all'; S.docQuery = ''; render(); break;
    case 'clear-search-filters': Object.assign(S.search, { type: 'all', sp: '', when: '' }); render(); break;
    case 'toggle-words-only': S.search.wordsOnly = !S.search.wordsOnly; render(); break;
    case 'edit-basics': S.profileEdit = true; render(); $('#pf-birth')?.focus(); break;
    case 'cancel-basics': S.profileEdit = false; render(); break;
    case 'welcome-skip': S.welcomeStep = 2; render(); $('#screen h1')?.focus(); break;
    case 'edit-field': S.doc.editing = true; render(); $('#fld')?.focus(); break;
    case 'reprocess': toast('Újrafeldolgozás elindítva. A kézzel javított mezőid megmaradnak.'); break;
    case 'new-conv': gpTimers.forEach(clearTimeout); Object.assign(S.gp, { turns: 0, id: null, run: null, draft: '' }); render(); $('#composer-in')?.focus(); break;
    case 'history': openDrawer('Korábbi beszélgetések', `<div class="panel">${gpHistory()}</div>`); break;
    case 'sync': S.syncing = true; render(); setTimeout(() => { S.syncing = false; render(); toast('Szinkron kész. Nincs új mérés.'); }, reduceMotion() ? 0 : 1400); break;
    case 'grant': S.syncing = true; setProto('phone', 'app'); setTimeout(() => { S.syncing = false; render(); toast('Szinkron kész: 118 új mérés az elmúlt 30 napból.'); }, reduceMotion() ? 0 : 2000); break;
    case 'more-readings': S.measure.shown += 20; render(); break;
    case 'import': S.importStep = 1; openImport(); break;
    case 'import-next': S.importStep = 2; openImport(); break;
    case 'import-save': IMPORTS.unshift({ name: IMPORT_FILE.name, count: IMPORT_FILE.fresh, date: TODAY.toISOString().slice(0, 10) }); closeDrawer(); render(); toast(`${IMPORT_FILE.fresh} mérés importálva.`); break;
    case 'privacy': openPrivacy(); break;
    case 'disconnect': confirmDelete('Leválasztod a telefonodat?', 'Új mérés nem érkezik róla. Az eddigi méréseid megmaradnak, és bármikor újra összekötheted.', () => { setProto('phone', 'first'); toast('Telefon leválasztva.'); }); $('#confirm-yes').textContent = 'Leválasztás'; break;
    case 'add-measure': openMeasureForm(); break;
    case 'menu': openMenu(); break;
    case 'toast': toast(ds.msg); break;
    case 'close-drawer': closeDrawer(); break;
  }
});
document.addEventListener('submit', e => {
  const f = e.target; e.preventDefault();
  if (f.dataset.action === 'ask') { const v = $('#ask-in').value.trim(); S.gp.mode = 'consilium'; S.gp.turns = 0; playGp(v || CONSULT_RUN.question); }
  if (f.dataset.action === 'send') { const v = $('#composer-in').value.trim(); if (!v) { $('#composer-in').focus(); return; } playGp(v); toast('A prototípus egy előre rögzített választ mutat.'); }
  if (f.dataset.action === 'save-field') { const id = currentRoute().id; S.doc.edited[id] = $('#fld').value; S.doc.editing = false; render(); toast('Mentve. Újrafeldolgozáskor sem írja felül a rendszer.'); }
  if (f.dataset.action === 'save-basics') { Object.assign(PROFILE, { birth: $('#pf-birth').value, sex: f.querySelector('[name=pf-sex]:checked')?.value || '', height: $('#pf-height').value, blood: $('#pf-blood').value }); S.profileEdit = false; render(); toast('Alapadatok mentve.'); }
  if (f.dataset.action === 'welcome-next') { S.welcomeStep = 2; render(); $('#screen h1')?.focus(); }
  if (f.dataset.action === 'save-profile-item') { const c = f.dataset.kind === 'condition'; const list = c ? PROFILE.conditions : PROFILE.allergies;
    const x = c ? { name: $('#pi-name').value, status: f.querySelector('[name=pi-status]:checked').value, since: $('#pi-since').value } : { name: $('#pi-name').value, reaction: $('#pi-reaction').value, severity: $('#pi-sev').value };
    if (f.dataset.i === '') list.push(x); else Object.assign(list[+f.dataset.i], x);
    closeDrawer(); render(); toast('Mentve a profilodba.'); }
  if (f.dataset.action === 'save-med') { const x = { name: $('#md-name').value, kind: f.querySelector('[name=md-kind]:checked').value, substance: $('#md-sub').value, dose: $('#md-dose').value, schedule: $('#md-when').value, start: $('#md-start').value, end: $('#md-end').value };
    if (f.dataset.i === '') PROFILE.meds.push(x); else PROFILE.meds[+f.dataset.i] = x;
    if (f.dataset.from) PROFILE.suggestions.shift();
    closeDrawer(); render(); toast('Mentve a profilodba.'); }
  if (f.dataset.action === 'save-measure') saveMeasure(f);
  if (f.dataset.action === 'search') { Object.assign(S.search, { q: $('#global-q').value.trim(), type: 'all', sp: '', when: '' }); if (location.hash !== '#search') location.hash = 'search'; else render(); }
});
document.addEventListener('input', e => {
  if (e.target.matches('[data-docq]')) { S.docQuery = e.target.value; const pos = e.target.selectionStart; render(); const i = $('#doc-q'); i.focus(); i.setSelectionRange(pos, pos); }
});
document.addEventListener('input', e => {
  if (!e.target.matches('[data-searchq]')) return;
  S.search.q = e.target.value; $('#global-q').value = S.search.q;
  const pos = e.target.selectionStart; render(); const i = $('#page-q'); i.focus(); i.setSelectionRange(pos, pos);
});
document.addEventListener('change', e => {
  if (e.target.matches('[data-search-set]')) { const k = e.target.dataset.searchSet; S.search[k] = e.target.value; render(); $(`[data-search-set="${k}"]`)?.focus(); return; }
  if (e.target.matches('[data-upload]')) { Array.from(e.target.files).forEach(f => simulateUpload(f.name)); e.target.value = ''; }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
$('#scrim').addEventListener('click', closeDrawer);
document.addEventListener('dragover', e => { const z = e.target.closest?.('[data-drop]'); if (z) { e.preventDefault(); z.classList.add('drag'); } });
document.addEventListener('dragleave', e => { const z = e.target.closest?.('[data-drop]'); if (z) z.classList.remove('drag'); });
document.addEventListener('drop', e => { const z = e.target.closest?.('[data-drop]'); if (!z) return; e.preventDefault(); z.classList.remove('drag'); Array.from(e.dataTransfer.files).forEach(f => simulateUpload(f.name)); });

function setProto(k, v) { S[k] = v; if (k === 'demo') Object.assign(S.gp, { turns: v === 'demo' ? 0 : 1, run: null, q: '' }); $$(`[data-proto^="${k}:"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.proto === `${k}:${v}`)); render(); }

function openMenu() {
  const items = [['search', 'Keresés', 'search'], ['info', 'Észrevételek', 'insights'], ['timeline', 'Idővonal', 'timeline'], ['edit', 'Tünetnapló', 'symptoms'], ['clock', 'Emlékeztetők', 'reminders'], ['file', 'Vizit-felkészítő', 'visit'], ['image', 'Fotónapló', 'photos'], ['route', 'Rehabilitáció', 'rehab'], ['phone', 'Eszközök', 'devices'], ['user', 'Profil', 'profile'], ['link', 'Megosztás', 'shares'], ['settings', 'Beállítások', 'settings']];
  openDrawer('Továbbiak', `<nav class="sheet-menu panel" aria-label="További oldalak">${items.map(([i, l, go]) => (go ? `<button class="nav-link" data-go="${go}">${icon(i)}${l}</button>` : `<button class="nav-link" data-later="1">${icon(i)}${l}<span class="later">Később</span></button>`)).join('')}</nav>`);
}
const LIMITS = { sys: [60, 260], dia: [30, 160], pulse: [30, 220], weight: [20, 300], fat: [3, 70], hours: [0, 24], mins: [0, 59], steps: [1, 100000] };
let mform = 'bp';
function openMeasureForm(kind) {
  mform = kind || (S.measure.metric === 'pulse' || S.measure.metric === 'fat' ? 'bp' : S.measure.metric);
  const num = (id, label, unit, opt) => `<div class="pf-field"><label for="mf-${id}">${label}${unit || opt ? ` (${[unit, opt && 'elhagyható'].filter(Boolean).join(', ')})` : ''}</label><input id="mf-${id}" class="ask-input" inputmode="decimal" autocomplete="off" ${opt ? '' : 'required'} aria-describedby="me-${id}"><span class="xs field-error" id="me-${id}" hidden></span></div>`;
  const body = { bp: `<div class="two">${num('sys', 'Szisztolés', 'Hgmm')}${num('dia', 'Diasztolés', 'Hgmm')}</div>${num('pulse', 'Pulzus', '/perc', true)}`, weight: `${num('weight', 'Testsúly', 'kg')}${num('fat', 'Testzsír', '%', true)}`, pulse: num('pulse', 'Pulzus', '/perc'),
    sleep: `<fieldset class="pf-set"><legend>Mennyit aludtál?</legend><div class="two">${num('hours', 'Óra', '')}${num('mins', 'Perc', '', true)}</div></fieldset>`, steps: num('steps', 'Hány lépést tettél meg?', '') }[mform];
  const daily = METRICS[mform].daily;
  openDrawer('Mérés hozzáadása', `<form class="panel panel-pad pf-form" data-action="save-measure" novalidate>
    <div class="chip-row wrap" role="group" aria-label="Mit mértél?">${[['bp', 'Vérnyomás'], ['weight', 'Testsúly'], ['pulse', 'Pulzus'], ['sleep', 'Alvás'], ['steps', 'Lépésszám']].map(([k, l]) => `<button type="button" class="chip" aria-pressed="${mform === k}" data-mform="${k}">${l}</button>`).join('')}</div>
    ${body}
    ${daily ? `<div class="pf-field"><label for="mf-when">${mform === 'sleep' ? 'Melyik napon ébredtél?' : 'Melyik napon?'}</label><input id="mf-when" class="ask-input" type="date" max="2026-11-17" value="2026-11-17"><span class="xs muted">Ha a telefonod is küld adatot erről a napról, azt mutatjuk.</span></div>`
      : '<div class="pf-field"><label for="mf-when">Mikor mérted?</label><input id="mf-when" class="ask-input" type="datetime-local" value="2026-11-17T20:30"></div>'}
    <div id="mf-high"></div>
    <button class="btn btn-primary">Mérés mentése</button></form>`);
}
/* Very high blood pressure is answered by fixed text, never by a model. */
const VERY_HIGH = `<div class="urgent" role="alert"><span class="ico">${icon('alert')}</span><div><strong>Ez nagyon magas érték. Ülj le, pihenj 5 percet, és mérd meg újra.</strong>
  <p class="small" style="margin-top:4px">Ha másodszor is ilyen magas, még ma beszélj orvossal. Ha mellkasi fájdalmat, légszomjat, hátfájást, zsibbadást, gyengeséget, beszéd- vagy látászavart érzel, ne mérj újra, hívd a 112-t.</p></div></div>`;
function saveMeasure(f) {
  const v = {}; let bad = null;
  for (const k of Object.keys(LIMITS)) {
    const el = f.querySelector(`#mf-${k}`); if (!el) continue;
    const err = $(`#me-${k}`), n = parseFloat(el.value.replace(',', '.')), [lo, hi] = LIMITS[k];
    const msg = !el.value.trim() ? (el.required ? 'Írd be a mért értéket.' : '') : !(n >= lo && n <= hi) ? `${lo} és ${hi} közötti számot írj be.` : k === 'dia' && n >= v.sys ? 'A diasztolés a kisebb szám. Nem cserélted fel a kettőt?' : '';
    err.textContent = msg; err.hidden = !msg; el.setAttribute('aria-invalid', String(!!msg));
    if (msg) bad = bad || el; else if (el.value.trim()) v[k] = n;
  }
  if (bad) { bad.focus(); return; }
  const at = D($('#mf-when').value), add = (list, x) => { list.push({ at, src: 'manual', ...x }); list.sort((a, b) => a.at - b.at); };
  if (v.sys) add(MEASUREMENTS.bp, { sys: v.sys, dia: v.dia, pulse: v.pulse });
  if (v.weight) add(MEASUREMENTS.weight, { v: v.weight });
  if (v.fat) add(MEASUREMENTS.fat, { v: v.fat });
  const typed = mform === 'sleep' ? v.hours * 60 + (v.mins || 0) : v.steps;
  if (METRICS[mform].daily && !MEASUREMENTS[mform].some(x => x.src !== 'manual' && daysAgo(x.at) === daysAgo(at))) add(MEASUREMENTS[mform], { v: typed });
  S.measure.metric = mform; render();
  if (v.sys >= 180 || v.dia >= 110) { $('#drawer-body').innerHTML = `${VERY_HIGH}<p class="small muted" style="margin:12px 0">A mérést elmentettük: ${v.sys}/${v.dia} Hgmm.</p><button class="btn btn-secondary" data-action="add-measure">Új mérés beírása</button>`; return; }
  closeDrawer(); toast('Mérés mentve, forrás: kézi bevitel.');
}

/* ---------- init ---------- */
const root = document.documentElement;
S.theme = root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
root.dataset.theme = S.theme;
S.view = window.innerWidth < 700 ? 'mobile' : 'desktop';
if (window.innerWidth < 500) $('#stage').classList.add('bare');
$('#stage').dataset.view = S.view;
$$('[data-proto]').forEach(b => { const [k, v] = b.dataset.proto.split(':'); b.setAttribute('aria-pressed', S[k] === v); });
new MutationObserver(() => { const t = root.dataset.theme; if (t && t !== S.theme) { S.theme = t; $$('[data-proto^="theme:"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.proto === `theme:${t}`)); } })
  .observe(root, { attributes: true, attributeFilter: ['data-theme'] });
render();
})();
