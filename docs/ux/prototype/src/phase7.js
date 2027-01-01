/* ---------- Phase 7: insights, reminders, symptoms, visit, photos, rehab ---------- */
const empty7 = (ic, h, p, btn) => `<div class="panel state"><div class="ico-wrap">${icon(ic)}</div><h2>${h}</h2><p>${p}</p>${btn}</div>`;
const head7 = (h, p, btn = '') => `<div class="screen-head"><div><h1 tabindex="-1">${h}</h1><p>${p}</p></div>${btn}</div>`;
const askDelete = (title, text, yes, msg) => confirmDelete(title, text, () => { yes(); closeDrawer(); render(); toast(msg); });
const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysTo = x => Math.round((D(x) - D(isoDay(TODAY))) / 864e5);
const dueText = x => { const n = daysTo(x); return n < 0 ? `${-n} napja esedékes` : n === 0 ? 'ma esedékes' : n === 1 ? 'holnap' : n < 60 ? `${n} nap múlva` : `${Math.round(n / 30)} hónap múlva`; };

/* Insights */
function changeRow(r) {
  return `<li><span class="chg-name"><b>${r.name}</b><span class="small muted">${r.note}</span></span>
    <span class="chg-vals tabular"><span class="muted">${fmtNum(r.from, r.dec || 0)}</span>${icon('chevron-right', 'sm')}<span class="sr-only">változott erre:</span><b>${fmtNum(r.to, r.dec || 0)}</b> <span class="small muted">${r.unit}</span></span>${flagTag(r.flag)}</li>`;
}
function insightCard(x) {
  if (x.kind === 'digest') return `<article class="panel panel-pad ins-card" aria-labelledby="in-${x.id}"><div class="ins-head"><span class="ico-wrap">${icon('activity')}</span><div><h3 id="in-${x.id}">${x.title}</h3><p class="small muted">${x.when}</p></div></div>
    <dl class="digest">${x.rows.map(([k, v, d]) => `<div><dt>${k}</dt><dd><b>${v}</b><span class="small muted">${d}</span></dd></div>`).join('')}</dl>
    <div class="ins-actions"><a class="btn btn-secondary btn-sm" href="#measurements">Mérések megnyitása</a><button class="btn btn-quiet btn-sm" data-ins-hide="${x.id}">Elrejtés</button></div></article>`;
  return `<article class="panel panel-pad ins-card" aria-labelledby="in-${x.id}"><div class="ins-head"><span class="ico-wrap ${x.fresh ? 'warn' : ''}">${icon('tube')}</span><div><h3 id="in-${x.id}">${x.title}</h3><p class="small muted">${x.when}${x.fresh ? ' <span class="tag tag-info">Új</span>' : ''}</p></div></div>
    <ul class="changes">${x.rows.map(changeRow).join('')}</ul>
    <p class="small">${x.text}</p><div>${cite(x.doc, 1, x.hl)}</div>
    <div class="ins-actions"><a class="btn btn-secondary btn-sm" href="#labs" data-lab="${x.hl}">Labortrend megnyitása</a><button class="btn btn-secondary btn-sm" data-ask-doc="${x.doc}">Kérdezd a konzíliumot</button><button class="btn btn-quiet btn-sm" data-ins-hide="${x.id}">Elrejtés</button></div></article>`;
}
function renderInsights() {
  const shown = INSIGHTS.filter(x => !x.hidden), hidden = INSIGHTS.filter(x => x.hidden);
  return `<div class="screen">${head7('Észrevételek', 'Új lelet után összevetjük az értékeidet az előzőkkel, hétfőnként pedig összefoglaljuk a méréseidet.')}
    ${shown.length ? `<div class="ins-list">${shown.map(insightCard).join('')}</div>` : empty7('check', 'Nincs új észrevétel', 'Szólunk, ha egy új leletben valami megváltozott.', '')}
    ${hidden.length ? `<details class="panel pf-past"><summary>Elrejtve (${hidden.length})${icon('chevron-down', 'chev')}</summary><ul class="rows pf-list">${hidden.map(x => `<li><span><b>${x.title}</b><span class="small muted">${x.when}</span></span><button class="btn btn-quiet btn-sm" data-ins-show="${x.id}">Visszahozom</button></li>`).join('')}</ul></details>` : ''}
    <p class="small muted pf-privacy">${icon('info', 'sm')}<span>A számokat a program veti össze, nem az AI. A tartomány mindig a saját laborodé. Ez nem orvosi értékelés.</span></p></div>`;
}

/* Reminders */
const REPEAT = { 0: 'Nem ismétlődik', 3: '3 havonta', 6: 'Félévente', 12: 'Évente', 24: '2 évente', 36: '3 évente' };
function reminderRow(r) {
  const d = D(r.date), late = !r.done && daysTo(r.date) < 0;
  return `<li class="rem-row"><span class="date-block"><span>${MONTHS[d.getMonth()]}</span><b>${d.getDate()}</b>${d.getFullYear() !== TODAY.getFullYear() ? `<span>${d.getFullYear()}</span>` : ''}</span>
    <span class="rem-main"><b>${esc(r.title)}</b>${r.sub ? `<span class="small muted">${esc(r.sub)}</span>` : ''}<span class="hit-meta">${r.done ? `<span class="tag tag-ok">${icon('check', 'sm')}Megvolt</span>` : `<span class="tag ${late ? 'tag-warn' : 'tag-neutral'}">${dueText(r.date)}</span>`}${r.repeat ? `<span>${REPEAT[r.repeat]}</span>` : ''}</span></span>
    <span class="rem-side">${r.done ? '' : `<button class="btn btn-secondary btn-sm" data-rem-done="${r.id}" aria-label="${esc(r.title)}: megvolt">${icon('check', 'sm')}Megvolt</button>`}<button class="icon-btn" data-rem-edit="${r.id}" aria-label="${esc(r.title)} szerkesztése">${icon('edit')}</button></span></li>`;
}
function renderReminders() {
  const open = REMINDERS.filter(r => !r.done).sort((a, b) => a.date.localeCompare(b.date)), done = REMINDERS.filter(r => r.done);
  const now = open.filter(r => daysTo(r.date) <= 30), later = open.filter(r => daysTo(r.date) > 30);
  const add = `<button class="btn btn-primary" data-action="add-reminder">${icon('plus')}Emlékeztető</button>`;
  const block = (id, t, list) => list.length ? `<section aria-labelledby="${id}"><h2 class="section-title" id="${id}">${t}</h2><ul class="panel rows rem-list">${list.map(reminderRow).join('')}</ul></section>` : '';
  return `<div class="screen">${head7('Emlékeztetők', 'Kontrollok és szűrések, hogy egyik se maradjon el.', add)}
    ${REMINDER_TIPS.slice(0, 1).map(t => `<section class="pf-suggest" aria-labelledby="rt"><span class="ico">${icon('file')}</span><div><h2 id="rt">Felvegyük a kontrollt?</h2><p><b>${t.title}</b>, ${fmtDate(t.date)} A leleted javasolta.</p><div style="margin-top:8px">${cite(t.doc, 1)}</div></div>
      <div class="actions"><button class="btn btn-secondary btn-sm" data-action="tip-add">${icon('plus', 'sm')}Felveszem</button><button class="btn btn-quiet btn-sm" data-action="tip-skip">Nem kell</button></div></section>`).join('')}
    ${open.length ? block('r1', '30 napon belül', now) + block('r2', 'Később', later) : empty7('clock', 'Nincs közelgő teendőd', 'Vedd fel a következő kontrollt vagy szűrést, és az Áttekintésen is látni fogod.', '')}
    ${done.length ? `<details class="panel pf-past"><summary>Elvégezve (${done.length})${icon('chevron-down', 'chev')}</summary><ul class="rows rem-list">${done.map(reminderRow).join('')}</ul></details>` : ''}
    <p class="small muted pf-privacy">${icon('info', 'sm')}<span>Az emlékeztetők itt és az Áttekintésen jelennek meg, a telefonod nem küld értesítést. Hogy neked milyen szűrés mikor kell, azt az orvosod tudja megmondani.</span></p></div>`;
}
function openReminder(id) {
  const r = REMINDERS.find(x => x.id === id) || { kind: 'checkup', title: '', sub: '', date: '', repeat: 0 };
  openDrawer(id ? 'Emlékeztető szerkesztése' : 'Új emlékeztető', `<form class="panel panel-pad pf-form" data-action="save-reminder" data-id="${id || ''}">
    <fieldset class="pf-field"><legend>Fajta</legend><div class="pf-radios">${[['checkup', 'Kontroll'], ['screening', 'Szűrés'], ['other', 'Egyéb']].map(([v, l]) => `<label><input type="radio" name="rm-kind" value="${v}" ${r.kind === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>
    <div class="pf-field"><label for="rm-title">Mi az?</label><input id="rm-title" class="ask-input" required value="${esc(r.title)}" placeholder="pl. fogászati szűrés"></div>
    <div class="pf-field"><label for="rm-date">Mikor esedékes?</label><input id="rm-date" class="ask-input" type="date" required value="${r.date}"></div>
    <div class="pf-field"><label for="rm-rep">Ismétlődés</label><select id="rm-rep" class="ask-input">${Object.entries(REPEAT).map(([v, l]) => `<option value="${v}" ${+v === r.repeat ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="xs faint">Ha jelzed, hogy megvolt, a következőt magától felvesszük.</span></div>
    <div class="pf-field"><label for="rm-sub">Megjegyzés (elhagyható)</label><input id="rm-sub" class="ask-input" value="${esc(r.sub || '')}"></div>
    <div class="pf-buttons"><button class="btn btn-primary">Mentés</button>${id ? `<button class="btn btn-quiet" type="button" data-rem-del="${id}">Törlés</button>` : ''}</div></form>`);
}

/* Symptoms */
const SEV = { mild: ['Enyhe', 'tag-neutral'], moderate: ['Közepes', 'tag-info'], severe: ['Erős', 'tag-warn'] };
/* The server uses the same word list as for questions: fixed text, no model. */
const DANGER = /mellkasi? (fájdal|szorít)|légszomj|nem kapok levegőt|beszédzavar|lebénul|elájul/i;
const URGENT7 = `<div class="urgent" role="alert"><span class="ico">${icon('alert')}</span><div><strong>Ha ezt most érzed, hívd a 112-t.</strong><p class="small" style="margin-top:4px">A bejegyzést elmentettük, de a napló nem figyeli az állapotodat, és senkinek nem szól.</p></div></div>`;
function symptomFields(x, p) {
  return `<div class="pf-field"><label for="${p}-text">Mit tapasztalsz?</label><textarea id="${p}-text" class="ask-input sy-text" rows="3" required placeholder="pl. délután fáradt voltam, edzés után szédültem">${esc(x.text)}</textarea></div>
    <fieldset class="pf-field"><legend>Mennyire erős?</legend><div class="pf-radios">${Object.entries(SEV).map(([v, [l]]) => `<label><input type="radio" name="${p}-sev" value="${v}" ${x.sev === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>
    <div class="pf-field"><label for="${p}-tags">Címkék (elhagyható)</label><input id="${p}-tags" class="ask-input" value="${esc(x.tags.join(', '))}" placeholder="pl. fáradtság, fejfájás"><span class="xs faint">Vesszővel válaszd el. Később ezek szerint szűrhetsz.</span></div>
    <div class="pf-field"><label for="${p}-date">Mikor?</label><input id="${p}-date" class="ask-input" type="date" max="${isoDay(TODAY)}" value="${x.date}"></div>`;
}
function renderSymptoms() {
  const tags = [...new Set(SYMPTOMS.flatMap(s => s.tags))].map(t => [t, SYMPTOMS.filter(s => s.tags.includes(t)).length]).sort((a, b) => b[1] - a[1]);
  const list = SYMPTOMS.filter(s => S.symTag === 'all' || s.tags.includes(S.symTag)).sort((a, b) => b.date.localeCompare(a.date));
  const days = [...new Set(list.map(s => s.date))];
  return `<div class="screen">${head7('Tünetnapló', 'Pár szó naponta. A vizitre is kiviheted, és a szakértők is látják, ha kérdezel.')}
    <div class="two-col"><section class="panel panel-pad" aria-labelledby="sy-n"><h2 class="section-title" id="sy-n">Új bejegyzés</h2>
      <form class="pf-form" data-action="save-symptom" style="margin-top:12px">${symptomFields({ text: '', sev: 'mild', tags: [], date: isoDay(TODAY) }, 'sy')}<div id="sy-urgent">${S.symUrgent ? URGENT7 : ''}</div><button class="btn btn-primary">Mentés</button></form></section>
    <section aria-labelledby="sy-l" class="stack"><h2 class="section-title" id="sy-l">Korábbi napok</h2>
      ${tags.length ? `<div class="chip-row" role="group" aria-label="Szűrés címke szerint">${[['all', SYMPTOMS.length], ...tags].map(([t, n]) => `<button class="chip" aria-pressed="${S.symTag === t}" data-symtag="${esc(t)}">${t === 'all' ? 'Mind' : esc(t)} <span class="count">${n}</span></button>`).join('')}</div>` : ''}
      ${days.length ? `<div class="panel rows">${days.map(d => `<div class="sy-day"><h3 class="small">${daysTo(d) === 0 ? 'Ma' : daysTo(d) === -1 ? 'Tegnap' : fmtDate(d)}</h3><ul>${list.filter(s => s.date === d).map(s => `<li><span class="sy-main"><span>${esc(s.text)}</span><span class="hit-meta"><span class="tag ${SEV[s.sev][1]}">${SEV[s.sev][0]}</span>${s.tags.map(t => `<span>${esc(t)}</span>`).join('')}</span></span>
        <span class="pf-actions"><button class="icon-btn" data-sym-edit="${s.id}" aria-label="Bejegyzés szerkesztése: ${esc(s.text)}">${icon('edit')}</button><button class="icon-btn" data-sym-del="${s.id}" aria-label="Bejegyzés törlése: ${esc(s.text)}">${icon('x')}</button></span></li>`).join('')}</ul></div>`).join('')}</div>`
      : empty7('edit', 'Még üres a naplód', 'Írd le pár szóban, mit tapasztalsz ma.', '')}</section></div></div>`;
}

/* Visit summary */
const VISIT_PARTS = [['basics', 'Alapadatok és allergiák'], ['conditions', 'Betegségek, műtétek'], ['meds', 'Gyógyszerek, vitaminok'], ['labs', 'Eltérő laborértékek'], ['readings', 'Mérések 30 napos átlaga'], ['symptoms', 'Tünetek az elmúlt 30 napból'], ['questions', 'Kérdéseim']];
function visitPaper() {
  const on = k => S.visit[k], sec = (k, t, html) => on(k) ? `<h4>${t}</h4>${html}` : '', li = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
  const p = PROFILE, bp = last30();
  return `<div class="paper visit-paper" role="img" aria-label="A PDF előnézete"><div class="p-head"><h3>Összefoglaló orvosi vizitre</h3><p class="p-meta">${on('basics') ? `${PATIENT.name}, ${ageOf(p.birth)} éves, ` : ''}${fmtDateLong(TODAY)}</p></div>
    ${VISIT_QS.length && sec('questions', 'Kérdéseim', `<ol>${VISIT_QS.map(q => `<li>${esc(q.text)}</li>`).join('')}</ol>`) || ''}
    ${sec('basics', 'Allergiák', li(p.allergies.map(a => `${esc(a.name)} (${esc(a.reaction)}, ${a.severity})`)))}
    ${sec('conditions', 'Betegségek, műtétek', li([...p.conditions.map(c => `${esc(c.name)}, ${c.since} óta`), 'Kéztőalagút-műtét, jobb kéz, 2026. jún. 3.']))}
    ${sec('meds', 'Amit most szedek', li(p.meds.filter(m => !m.end).map(m => esc([m.name, m.dose, m.schedule].filter(Boolean).join(', ')))))}
    ${sec('labs', 'Eltérő laborértékek', li(['D-vitamin (25-OH): 38 nmol/l (75–250), 2026. okt. 14., Belvárosi Labor Kft.']))}
    ${sec('readings', 'Otthoni mérések, 30 nap', li([`Vérnyomás átlaga: ${mean(bp.map(x => x.sys))}/${mean(bp.map(x => x.dia))} Hgmm (${bp.length} mérés)`]))}
    ${sec('symptoms', 'Tünetek, 30 nap', li(SYMPTOMS.map(s => `${fmtShort(s.date)} ${esc(s.text)} (${SEV[s.sev][0].toLowerCase()})`)))}
    <p class="sig">A páciens saját feljegyzéseiből készült a Consilium appban. Nem orvosi dokumentum.</p></div>`;
}
function renderVisit() {
  return `<div class="screen">${head7('Vizit-felkészítő', 'Egyoldalas összefoglaló, amit kinyomtathatsz vagy megmutathatsz az orvosodnak.')}
    <div class="two-col"><div class="stack">
      <section class="panel" aria-labelledby="vq"><div class="panel-pad"><h2 class="section-title" id="vq">Mit szeretnél megkérdezni?</h2>
        <form class="add-line" data-action="add-question"><label class="sr-only" for="vq-in">Új kérdés</label><input id="vq-in" class="ask-input" placeholder="Írj be egy kérdést" autocomplete="off"><button class="btn btn-secondary">${icon('plus')}Hozzáadás</button></form></div>
        ${VISIT_QS.length ? `<ol class="rows pf-list q-list">${VISIT_QS.map((q, i) => `<li><span>${esc(q.text)}${q.from ? `<span class="small muted">Egy konzílium javasolta</span>` : ''}</span><button class="icon-btn" data-q-del="${i}" aria-label="Kérdés törlése: ${esc(q.text)}">${icon('x')}</button></li>`).join('')}</ol>` : '<p class="muted small pf-empty">Még nincs kérdésed. A konzílium válaszaiból is felvehetsz.</p>'}</section>
      <fieldset class="panel panel-pad pick"><legend class="section-title">Mi kerüljön a lapra?</legend>${VISIT_PARTS.map(([k, l]) => `<label><input type="checkbox" data-visit="${k}" ${S.visit[k] ? 'checked' : ''}><span>${l}</span></label>`).join('')}</fieldset>
      <p class="small muted pf-privacy">${icon('shield', 'sm')}<span>A PDF AI nélkül készül, és nem tároljuk. Egészségügyi adat van rajta: figyelj, kinek adod oda.</span></p></div>
    <section class="stack" aria-labelledby="vp"><div class="pf-head"><h2 class="section-title" id="vp">Előnézet</h2><button class="btn btn-primary" data-action="toast" data-msg="A prototípus nem készít valódi PDF-et.">PDF letöltése</button></div>${visitPaper()}</section></div></div>`;
}

/* Photo diary: drawn stand-ins, never a real photo */
const shot = (p, cls = '') => `<svg class="shot ${cls}" viewBox="0 0 300 300" role="img" aria-label="Rajzolt mintakép, ${fmtDate(p.date)}"><rect width="300" height="300" fill="#e7c3a6"/><path d="M0 232q80-26 150-8t150-12v88H0z" fill="#dcb395"/><path d="M${150 - p.size} 150q${p.size * 0.2}-${p.size * 1.1} ${p.size}-${p.size}t${p.size} ${p.size * 0.9}q-${p.size * 0.1} ${p.size * 1.1}-${p.size * 1.1} ${p.size}t-${p.size * 0.9}-${p.size * 0.9}z" fill="#8a5a3c"/><g stroke="#4a3a30" stroke-width="2">${Array.from({ length: 11 }, (_, i) => `<path d="M${50 + i * 20} 268v${i % 5 ? 8 : 15}"/>`).join('')}<path d="M50 268h200"/></g></svg>`;
function renderPhotos() {
  const add = `<button class="btn btn-primary" data-action="add-photo">${icon('camera')}Új fotó</button>`;
  return `<div class="screen">${head7('Fotónapló', 'Kövesd képeken egy anyajegy, seb vagy bőrelváltozás változását.', PHOTO_SERIES.length ? add : '')}
    ${PHOTO_SERIES.length ? `<ul class="series">${PHOTO_SERIES.map(s => { const l = s.photos[s.photos.length - 1]; return `<li><a class="panel" href="#photos-${s.id}">${shot(l)}<span class="series-t"><b>${esc(s.title)}</b><span class="small muted">${s.area}</span><span class="small muted">${s.photos.length} fotó, utoljára ${fmtDate(l.date)}</span></span></a></li>`; }).join('')}</ul>`
      : empty7('image', 'Még nincs fotód', 'Az első kép lesz a kiindulópont. Később ugyanonnan, ugyanolyan fényben készíts újat.', add)}
    ${photoNotes()}</div>`;
}
const photoNotes = () => `<div class="alert-box warn">${icon('info')}<div><b>Az app nem értékeli a képeket.</b><p class="small">Ha egy anyajegy megváltozik, vérzik vagy viszket, vagy egy seb gyulladtnak látszik, mutasd meg orvosnak. Ne várj a következő fotóig.</p></div></div>
  <p class="small muted pf-privacy">${icon('shield', 'sm')}<span>A fotóidat titkosítva tároljuk, a helyadatokat levesszük róluk, és AI-szolgáltatóhoz nem kerülnek. A szakértők csak a dátumot, a testtájat és a jegyzetedet látják.</span></p>`;
function renderSeries(id) {
  const s = PHOTO_SERIES.find(x => x.id === id); if (!s) return renderPhotos();
  const n = s.photos.length, b = s.photos[Math.min(S.cmp.b ?? n - 1, n - 1)], a = s.photos[Math.min(S.cmp.a, n - 1)];
  const pick = (k, cur, l) => `<div class="pf-field"><label for="cmp-${k}">${l}</label><select id="cmp-${k}" class="ask-input" data-cmp="${k}">${s.photos.map((p, i) => `<option value="${i}" ${p === cur ? 'selected' : ''}>${fmtDate(p.date)}</option>`).join('')}</select></div>`;
  return `<div class="screen"><a class="link back7" href="#photos">${icon('chevron-left', 'sm')}Fotónapló</a>${head7(esc(s.title), s.area, `<button class="btn btn-primary" data-action="add-photo" data-series="${id}">${icon('camera')}Új fotó ide</button>`)}
    <div class="two-col">${n > 1 ? `<section class="panel panel-pad stack" aria-labelledby="cm"><h2 class="section-title" id="cm">Összehasonlítás</h2><div class="two cmp-pick">${pick('a', a, 'Bal oldalon')}${pick('b', b, 'Jobb oldalon')}</div>
      <div class="compare" style="--cut:${S.cmp.cut}%">${shot(b)}<div class="cmp-top">${shot(a)}</div><span class="cmp-line" aria-hidden="true"></span><span class="cmp-tag l">${fmtShort(a.date)}</span><span class="cmp-tag r">${fmtShort(b.date)}</span></div>
      <div class="pf-field"><label for="cmp-cut">Húzd a határvonalat</label><input id="cmp-cut" type="range" min="0" max="100" value="${S.cmp.cut}" data-cut></div></section>` : `<div class="panel panel-pad stack">${shot(b)}<p class="muted small">Ez az első kép. A következő után itt összehasonlíthatod őket.</p></div>`}
    <section class="panel" aria-labelledby="ph-l"><h2 class="section-title panel-pad" id="ph-l">Fotók</h2><ul class="rows pf-list ph-list">${s.photos.map((p, i) => [p, i]).reverse().map(([p, i]) => `<li><span class="ph-row">${shot(p)}<span><b>${fmtDate(p.date)}</b><span class="small muted">${esc(p.note || 'Nincs jegyzet')}</span></span></span><button class="icon-btn" data-ph-del="${id}:${i}" aria-label="${fmtDate(p.date)} fotó törlése">${icon('x')}</button></li>`).join('')}</ul></section></div>${photoNotes()}</div>`;
}
function openPhoto(series) {
  openDrawer('Új fotó', `<form class="panel panel-pad pf-form" data-action="save-photo">
    <div class="dropzone"><span class="ico-wrap">${icon('camera')}</span><b>Készíts vagy válassz képet</b><span class="hint">Jó fényben, ugyanabból a távolságból. Egy vonalzó a kép szélén segít a méretet követni.</span><span class="btns"><button type="button" class="btn btn-secondary" data-action="toast" data-msg="A prototípus rajzolt mintaképet használ.">${icon('camera')}Kép kiválasztása</button></span></div>
    <div class="pf-field"><label for="ph-s">Melyik sorozatba?</label><select id="ph-s" class="ask-input">${PHOTO_SERIES.map(s => `<option value="${s.id}" ${s.id === series ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}<option value="new" ${PHOTO_SERIES.length ? '' : 'selected'}>Új sorozat</option></select></div>
    <div class="two" id="ph-new" ${PHOTO_SERIES.length ? 'hidden' : ''}><div class="pf-field"><label for="ph-t">Sorozat neve</label><input id="ph-t" class="ask-input" placeholder="pl. anyajegy"></div><div class="pf-field"><label for="ph-a">Testtáj</label><input id="ph-a" class="ask-input" placeholder="pl. bal vállamon"></div></div>
    <div class="pf-field"><label for="ph-d">Mikor készült?</label><input id="ph-d" class="ask-input" type="date" value="${isoDay(TODAY)}"></div>
    <div class="pf-field"><label for="ph-n">Jegyzet (elhagyható)</label><input id="ph-n" class="ask-input" placeholder="pl. nem viszket, nem fáj"></div>
    <button class="btn btn-primary">Mentés</button></form>`);
}

/* Rehabilitation */
function renderRehab() {
  if (!REHAB) return `<div class="screen">${head7('Rehabilitáció', 'Az orvosodtól vagy gyógytornászodtól kapott gyakorlatok követése.')}${empty7('route', 'Még nincs terved', 'Írd be azokat a gyakorlatokat, amelyeket az orvosodtól vagy a gyógytornászodtól kaptál.', `<button class="btn btn-primary" data-action="toast" data-msg="A terv űrlapja: név, kezdés, forrás.">${icon('plus')}Terv felvétele</button>`)}</div>`;
  const all = REHAB.exercises.reduce((n, x) => n + x.per, 0), done = REHAB.exercises.reduce((n, x) => n + x.done, 0);
  const week = Math.floor((TODAY - D(REHAB.start)) / 864e5 / 7) + 1;
  return `<div class="screen">${head7('Rehabilitáció', `${REHAB.title}, ${week}. hét`, `<button class="btn btn-secondary" data-action="add-ex">${icon('plus')}Gyakorlat</button>`)}
    <div class="two-col"><section class="panel" aria-labelledby="rh-t"><div class="panel-pad"><div class="pf-head"><h2 class="section-title" id="rh-t">Mai gyakorlatok</h2><b class="tabular">${done} / ${all}</b></div>
        <div class="progress" role="progressbar" aria-label="Mai teljesítés" aria-valuemin="0" aria-valuemax="${all}" aria-valuenow="${done}"><i style="width:${(done / all) * 100}%"></i></div></div>
      <ul class="rows pf-list">${REHAB.exercises.map((x, i) => `<li class="ex"><span><b>${esc(x.name)}</b><span class="small">${esc(x.amount)}, naponta ${x.per}×</span>${x.how ? `<span class="small muted">${esc(x.how)}</span>` : ''}</span>
        <span class="ex-side"><span class="ticks" role="group" aria-label="${esc(x.name)}: ${x.done} / ${x.per} ma">${Array.from({ length: x.per }, (_, k) => `<button class="tick" aria-pressed="${k < x.done}" data-tick="${i}:${k}" aria-label="${k + 1}. alkalom">${icon('check')}</button>`).join('')}</span><button class="icon-btn" data-ex-edit="${i}" aria-label="${esc(x.name)} szerkesztése">${icon('edit')}</button></span></li>`).join('')}</ul></section>
    <div class="stack"><section class="panel panel-pad" aria-labelledby="rh-w"><h2 class="section-title" id="rh-w">Az elmúlt 7 nap</h2>
        <ul class="week">${REHAB.week.map(([d, n]) => { const v = d === 'Ma' ? done : n; return `<li><span class="bar" aria-hidden="true"><i style="height:${(v / all) * 100}%"></i></span><b class="tabular">${v}<span class="sr-only"> a ${all} alkalomból</span></b><span class="xs muted">${d}</span></li>`; }).join('')}</ul><p class="small muted">Naponta ${all} alkalom a terved.</p></section>
      <section class="panel panel-pad stack" aria-labelledby="rh-s"><h2 class="section-title" id="rh-s">A terv forrása</h2><div>${cite(REHAB.doc, 1)}</div><p class="small muted">A gyakorlatokat te írtad be. Az app nem ajánl és nem módosít gyakorlatot.</p>
        <a class="link small" href="#reminders">Kézsebészeti kontroll: dec. 3.</a></section></div></div>
    <div class="alert-box warn">${icon('info')}<div><b>Erősödő fájdalom, duzzanat vagy új zsibbadás esetén</b><p class="small">hagyd abba a gyakorlatot, és beszélj a gyógytornászoddal vagy az orvosoddal.</p></div></div></div>`;
}
function openExercise(i) {
  const x = i == null ? { name: '', amount: '', per: 1, how: '' } : REHAB.exercises[i];
  openDrawer(i == null ? 'Új gyakorlat' : 'Gyakorlat szerkesztése', `<form class="panel panel-pad pf-form" data-action="save-ex" data-i="${i ?? ''}"><p class="small muted">Írd be úgy, ahogy az orvosodtól vagy a gyógytornászodtól kaptad.</p>
    <div class="pf-field"><label for="ex-n">Gyakorlat neve</label><input id="ex-n" class="ask-input" required value="${esc(x.name)}"></div>
    <div class="pf-field"><label for="ex-a">Mennyit egyszerre?</label><input id="ex-a" class="ask-input" required value="${esc(x.amount)}" placeholder="pl. 3 × 10"></div>
    <div class="pf-field"><label for="ex-p">Naponta hányszor?</label><select id="ex-p" class="ask-input">${[1, 2, 3, 4, 5].map(n => `<option ${n === x.per ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="pf-field"><label for="ex-h">Hogyan? (elhagyható)</label><textarea id="ex-h" class="ask-input sy-text" rows="3">${esc(x.how || '')}</textarea></div>
    <div class="pf-buttons"><button class="btn btn-primary">Mentés</button>${i == null ? '' : `<button class="btn btn-quiet" type="button" data-ex-del="${i}">Törlés</button>`}</div></form>`);
}

/* Empty state of the new screens: the same screen without data */
function emptyOf(key) {
  if (key === 'visit') { const q = VISIT_QS.splice(0); const h = renderVisit(); VISIT_QS.push(...q); return h; }
  if (key === 'rehab') { const r = REHAB; REHAB = null; const h = renderRehab(); REHAB = r; return h; }
  const list = { insights: INSIGHTS, reminders: REMINDERS, symptoms: SYMPTOMS, photos: PHOTO_SERIES }[key];
  const keep = list.splice(0), tips = key === 'reminders' ? REMINDER_TIPS.splice(0) : [];
  const h = { insights: renderInsights, reminders: renderReminders, symptoms: renderSymptoms, photos: renderPhotos }[key]();
  list.push(...keep); REMINDER_TIPS.push(...tips); return h;
}
const PHASE7 = ['insights', 'reminders', 'symptoms', 'visit', 'photos', 'rehab'];

document.addEventListener('click', e => {
  const el = e.target.closest('button'); if (!el) return; const ds = el.dataset;
  const ins = id => INSIGHTS.find(x => x.id === id), rem = id => REMINDERS.find(x => x.id === id);
  if (ds.insHide) { ins(ds.insHide).hidden = true; render(); toast('Elrejtve. Lent bármikor visszahozhatod.'); }
  else if (ds.insShow) { ins(ds.insShow).hidden = false; render(); }
  else if (ds.remDone) { const r = rem(ds.remDone); r.done = true; if (r.repeat) { const d = new Date(TODAY); d.setMonth(d.getMonth() + r.repeat); REMINDERS.push({ ...r, id: `r${Date.now()}`, done: false, date: isoDay(d) }); } render(); toast(r.repeat ? 'Megvolt. A következőt is felvettük.' : 'Megvolt.'); }
  else if (ds.remEdit) openReminder(ds.remEdit);
  else if (ds.remDel) askDelete('Törlöd az emlékeztetőt?', 'A leleteid megmaradnak.', () => REMINDERS.splice(REMINDERS.indexOf(rem(ds.remDel)), 1), 'Emlékeztető törölve.');
  else if (ds.symtag) { S.symTag = ds.symtag; render(); $(`[data-symtag="${ds.symtag}"]`)?.focus(); }
  else if (ds.symEdit) { const s = SYMPTOMS.find(x => x.id === ds.symEdit); openDrawer('Bejegyzés szerkesztése', `<form class="panel panel-pad pf-form" data-action="save-symptom" data-id="${s.id}">${symptomFields(s, 'se')}<button class="btn btn-primary">Mentés</button></form>`); }
  else if (ds.symDel) askDelete('Törlöd a bejegyzést?', 'Végleg törlődik a naplódból.', () => { SYMPTOMS.splice(SYMPTOMS.findIndex(x => x.id === ds.symDel), 1); S.symTag = 'all'; }, 'Bejegyzés törölve.');
  else if (ds.qDel) { VISIT_QS.splice(+ds.qDel, 1); render(); }
  else if (ds.phDel) { const [id, i] = ds.phDel.split(':'); const s = PHOTO_SERIES.find(x => x.id === id); askDelete('Törlöd a fotót?', s.photos.length === 1 ? 'Ez az utolsó kép, a sorozat is törlődik.' : 'A kép fájlja is végleg törlődik.', () => { s.photos.splice(+i, 1); Object.assign(S.cmp, { a: 0, b: null }); if (!s.photos.length) { PHOTO_SERIES.splice(PHOTO_SERIES.indexOf(s), 1); location.hash = 'photos'; } }, 'Fotó törölve.'); }
  else if (ds.tick) { const [i, k] = ds.tick.split(':').map(Number); const x = REHAB.exercises[i]; x.done = k < x.done ? k : k + 1; render(); $(`[data-tick="${ds.tick}"]`)?.focus(); }
  else if (ds.exEdit) openExercise(+ds.exEdit);
  else if (ds.exDel) askDelete('Törlöd a gyakorlatot?', 'Az eddigi pipáid is törlődnek.', () => REHAB.exercises.splice(+ds.exDel, 1), 'Gyakorlat törölve.');
  else if (ds.action === 'add-reminder') openReminder();
  else if (ds.action === 'tip-add') { const t = REMINDER_TIPS.shift(); REMINDERS.push({ id: `r${Date.now()}`, kind: 'checkup', title: t.title, sub: t.sub, date: t.date, repeat: 0 }); render(); toast('Felvettük az emlékeztetőid közé.'); }
  else if (ds.action === 'tip-skip') { REMINDER_TIPS.shift(); render(); toast('Rendben, ezt többet nem ajánljuk fel.'); }
  else if (ds.action === 'add-photo') openPhoto(ds.series);
  else if (ds.action === 'add-ex') openExercise();
});
document.addEventListener('submit', e => {
  const f = e.target, a = f.dataset.action;
  if (a === 'save-reminder') { const x = { kind: f.querySelector('[name=rm-kind]:checked').value, title: $('#rm-title').value, date: $('#rm-date').value, repeat: +$('#rm-rep').value, sub: $('#rm-sub').value };
    const r = REMINDERS.find(y => y.id === f.dataset.id); if (r) Object.assign(r, x); else REMINDERS.push({ id: `r${Date.now()}`, ...x }); closeDrawer(); render(); toast('Emlékeztető mentve.'); }
  if (a === 'save-symptom') { const p = f.dataset.id ? 'se' : 'sy'; const x = { text: $(`#${p}-text`).value.trim(), sev: f.querySelector(`[name=${p}-sev]:checked`).value, tags: $(`#${p}-tags`).value.split(',').map(t => t.trim().toLowerCase()).filter(Boolean), date: $(`#${p}-date`).value };
    if (!x.text) return; const s = SYMPTOMS.find(y => y.id === f.dataset.id); if (s) Object.assign(s, x); else SYMPTOMS.push({ id: `s${Date.now()}`, ...x });
    S.symUrgent = DANGER.test(x.text); closeDrawer(); render(); if (!S.symUrgent) toast('Bejegyzés mentve.'); }
  if (a === 'add-question') { const v = $('#vq-in').value.trim(); if (v) { VISIT_QS.push({ text: v }); render(); } $('#vq-in').focus(); }
  if (a === 'save-photo') { const id = $('#ph-s').value, p = { date: $('#ph-d').value, note: $('#ph-n').value, size: 42 }; let s = PHOTO_SERIES.find(x => x.id === id);
    if (!s) { s = { id: `p${Date.now()}`, title: $('#ph-t').value || 'Új sorozat', area: $('#ph-a').value, photos: [] }; PHOTO_SERIES.push(s); }
    s.photos.push(p); s.photos.sort((x, y) => x.date.localeCompare(y.date)); closeDrawer(); render(); toast('Fotó mentve.'); }
  if (a === 'save-ex') { const x = { name: $('#ex-n').value, amount: $('#ex-a').value, per: +$('#ex-p').value, how: $('#ex-h').value }; if (f.dataset.i === '') REHAB.exercises.push({ ...x, done: 0 }); else { const y = REHAB.exercises[+f.dataset.i]; Object.assign(y, x, { done: Math.min(y.done, x.per) }); } closeDrawer(); render(); toast('Gyakorlat mentve.'); }
});
document.addEventListener('input', e => { if (e.target.matches('[data-cut]')) { S.cmp.cut = +e.target.value; $('.compare').style.setProperty('--cut', `${S.cmp.cut}%`); } });
document.addEventListener('change', e => { const t = e.target;
  if (t.matches('[data-visit]')) { S.visit[t.dataset.visit] = t.checked; render(); $(`[data-visit="${t.dataset.visit}"]`)?.focus(); }
  if (t.matches('[data-cmp]')) { S.cmp[t.dataset.cmp] = +t.value; render(); $(`#cmp-${t.dataset.cmp}`)?.focus(); }
  if (t.id === 'ph-s') $('#ph-new').hidden = t.value !== 'new';
});
