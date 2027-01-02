/* ---------- Phase 8: demo, settings, sharing, emergency card ---------- */
const inDemo = () => S.demo === 'demo';
const DEMO_QS = [
  ['consilium', 'Mit mutat a legutóbbi laborom?'], ['consilium', 'Miért lehetek fáradt az utóbbi hetekben?'],
  ['consilium', 'Mit kérdezzek az orvosomtól a következő vizsgálaton?'], ['cardio', 'Hogyan alakult a vérnyomásom az elmúlt hónapban?'],
  ['pharm', 'Mire figyeljek a most szedett szereimnél?'], ['hand', 'Mit írtak a csuklóm műtétjéről?'], ['derm', 'Mit írt a bőrgyógyász az anyajegyemről?'], ['gp', 'Melyik vizsgálatot mikor érdemes megismételni?']];
const SHARES = [
  { id: 'sh1', label: 'Dr. Varga, bőrgyógyászat', docs: ['derm-2026-08', 'lab-2026-10'], until: '2026-11-22', opened: 2 },
  { id: 'sh2', label: 'Háziorvos', docs: ['lab-2026-10'], until: '2026-10-30', opened: 1, over: 'Lejárt' }];
const DEMO_NOTE = () => `<p class="demo-note small">${icon('info', 'sm')}<span>A demóban nem lehet menteni. Saját fiókban itt egy gomb lenne.</span></p>`;
const segUi = (label, key, opts) => `<div class="seg-ui wide" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button type="button" aria-pressed="${S[key] === v}" data-set8="${key}:${v}">${l}</button>`).join('')}</div>`;

/* Demo entrance: the only entrance of the public site */
function renderStart() {
  return `<div class="welcome start"><div class="wl-brand"><span class="brand-mark">${icon('tube', 'sm')}</span>Consilium</div>
    <div class="panel wl-card"><h1 tabindex="-1">A leleteid egy helyen, érthetően</h1>
      <p>Nézz körül egy kitalált páciens, Szabó Eszter fiókjában. Regisztráció nem kell.</p>
      <ul class="start-list"><li>${icon('file')}<span>Nyiss meg egy leletet, és nézd meg, mit olvasott ki belőle az app.</span></li><li>${icon('chat')}<span>Játssz le egy konzíliumot, ahol AI-szakértők forrásokkal válaszolnak.</span></li><li>${icon('activity')}<span>Kövesd fél év vérnyomás- és súlymérését.</span></li></ul>
      <button class="btn btn-primary" data-action="demo-in">Demó megnyitása</button>
      <p class="small muted">Minden adat kitalált. Az app tájékoztat, nem ad orvosi tanácsot.</p></div>
    <div class="start-foot"><div class="seg-ui" role="group" aria-label="Nyelv"><button aria-pressed="true">Magyar</button><button aria-pressed="false" data-action="toast" data-msg="A prototípus csak magyarul készült.">English</button></div><a class="link" href="#start" data-action="toast" data-msg="Itt a GitHub-oldal nyílna meg.">Forráskód a GitHubon</a></div></div>`;
}
function demoBand() {
  return `<div class="demo-band" role="note">${icon('info', 'sm')}<span><b>Demó.</b> Szabó Eszter kitalált páciens, itt semmi nem menthető.</span></div>`;
}
function renderDemoConsult() {
  const on = S.gp.turns > 0;
  if (on) {
    const html = renderConsult(false).replace(/<form class="composer"[\s\S]*?<\/form>/, '').replace(/<div class="consult-actions">[\s\S]*?<\/div>/, `<button class="btn btn-secondary" data-action="demo-qs">${icon('chat')}Másik kérdés</button>`).replace(/<aside class="consult-side[\s\S]*?<\/aside>/, '');
    return html.replace('<div class="thread">', `<div class="thread"><p class="demo-note small">${icon('clock', 'sm')}<span><b>Felvett válasz.</b> Az AI előre válaszolt, Eszter kitalált leletei alapján. Most nem fut AI.</span></p>`);
  }
  return `<div class="screen">${head7('Konzultáció', 'Válassz egy kérdést, és nézd végig, hogyan dolgoznak rajta az AI-szakértők.')}
    <div class="demo-qs"><p class="demo-note small">${icon('clock', 'sm')}<span><b>Ezek felvett válaszok.</b> Saját fiókban bármit kérdezhetsz, a demóban ebből a listából választhatsz.</span></p>
    <ul class="panel rows">${DEMO_QS.map(([who, q], i) => `<li><button class="demo-q" data-demo-q="${i}">${who === 'consilium' ? `<span class="cap" style="--c:var(--hh-ink-3)" aria-hidden="true">${icon('route', 'sm')}</span>` : cap(who)}<span><b>${q}</b><span class="small muted">${who === 'consilium' ? 'Konzílium, több szakértő' : sp(who).name}</span></span>${icon('chevron-right')}</button></li>`).join('')}</ul></div>${DISCLAIMER()}</div>`;
}

/* Settings */
const USAGE = [['Kérdések', 34, '612 ezer'], ['Leletek feldolgozása', 9, '148 ezer'], ['Magyarázatok', 6, '21 ezer'], ['Keresés', 41, '3 ezer']];
/* Installing the web app. Not shown in the Android app, nor when it is installed. */
const APP_ICON = `<svg class="app-icon" viewBox="0 0 108 108" aria-hidden="true"><rect width="108" height="108" rx="24" fill="#2b6a5c"/><g transform="translate(25.2 25.2) scale(2.4)" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2v17.5c0 1.4-1.1 2.5-2.5 2.5s-2.5-1.1-2.5-2.5V2M8.5 2h7M14.5 16h-5"/></g></svg>`;
function installCard() {
  if (S.install === 'done' || inApp()) return '';
  const how = S.install === 'iphone'
    ? '<ol class="steps"><li>Nyisd meg ezt az oldalt a Safariban.</li><li>Koppints a Megosztás gombra.</li><li>Válaszd a „Főképernyőhöz adás” lehetőséget.</li></ol>'
    : S.install === 'menu' ? '<p class="small">Ha már telepítetted, nyisd meg az ikonjáról. Ha még nem, a böngésző menüjében keresd a telepítést.</p>'
    : S.install === 'other' ? '<p class="small">Ez a böngésző nem ajánl fel telepítést. Chrome-ban vagy Edge-ben megnyitva itt egy gombot találsz hozzá.</p>'
    : '<div><button class="btn btn-secondary btn-sm" data-action="install">Telepítés</button></div>';
  return `<section class="panel panel-pad set8" aria-labelledby="s-i"><div class="inst-head">${APP_ICON}<div><h2 class="section-title" id="s-i">Consilium a készülékeden</h2><p>Saját ikont kap, és böngészősáv nélkül nyílik meg.</p></div></div>${how}
    <p class="small muted pf-privacy">${icon('shield', 'sm')}<span>Az adataid nem kerülnek a készülékre, ezért internet nélkül nem látszanak.</span></p></section>`;
}
/* Shown instead of the browser's own error page. */
function renderOffline() {
  return `<div class="welcome"><div class="wl-brand"><span class="brand-mark">${icon('tube', 'sm')}</span>Consilium</div><section class="panel wl-card"><h1 tabindex="-1">Nincs kapcsolat</h1><p>Az adataid biztonságban vannak a fiókodban. Nézd meg, van-e internetkapcsolatod, aztán próbáld újra.</p><div><button class="btn btn-primary" data-go="dashboard">Újra</button></div></section></div>`;
}
function renderSettings() {
  const d = inDemo();
  return `<div class="screen">${head7('Beállítások', 'Megjelenés, adatvédelem és az adataid.')}<div class="two-col"><div class="stack">
    <section class="panel panel-pad set8" aria-labelledby="s-a"><h2 class="section-title" id="s-a">Megjelenés</h2><div><h3 class="small">Nyelv</h3>${segUi('Nyelv', 'lang', [['hu', 'Magyar'], ['en', 'English']])}</div><div><h3 class="small">Téma</h3>${segUi('Téma', 'themePick', [['system', 'Rendszer'], ['light', 'Világos'], ['dark', 'Sötét']])}</div></section>
    ${installCard()}
    <section class="panel panel-pad set8" aria-labelledby="s-ai"><h2 class="section-title" id="s-ai">AI-hozzájárulás</h2>
      ${d ? '<p>A demóban nem fut AI, ezért hozzájárulás sem kell. A válaszok előre készültek, kitalált adatokból.</p>' : S.consent ? `<p><span class="status done">${icon('check', 'sm')}Megadva</span> 2026. nov. 3-án, a Google Gemini szolgáltatásához.</p><p class="small muted">Enélkül nem tudunk leletet fogadni és kérdésre válaszolni. A méréseid és a naplóid mennek tovább.</p><div class="ins-actions"><a class="btn btn-quiet btn-sm" href="#consent">Mihez járultam hozzá?</a><button class="btn btn-secondary btn-sm" data-action="consent-off">Visszavonás</button></div>` : '<p>Nincs megadva. Az AI most semmit nem kap az adataidból.</p><div><a class="btn btn-secondary btn-sm" href="#consent">Elolvasom és megadom</a></div>'}</section>
    <section class="panel panel-pad set8" aria-labelledby="s-u"><h2 class="section-title" id="s-u">AI-használat ebben a hónapban</h2>
      <div class="tbl-wrap"><table class="use-tbl"><thead><tr><th scope="col">Mire</th><th scope="col">Alkalom</th><th scope="col">Token</th></tr></thead><tbody>${USAGE.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`).join('')}</tbody></table></div><p class="small muted">${d ? 'Eszter kitalált fiókjának használata.' : 'Ma 3 kérdést tettél fel a 20-ból.'} A token a feldolgozott szöveg mértékegysége.</p></section></div>
    <div class="stack"><section class="panel panel-pad set8" aria-labelledby="s-s"><h2 class="section-title" id="s-s">Megosztás</h2><p>Lejáró linket adhatsz egy orvosnak a kiválasztott leleteidhez.</p><div><a class="btn btn-secondary btn-sm" href="#shares">Megosztások kezelése</a></div></section>
    <section class="panel panel-pad set8" aria-labelledby="s-d"><h2 class="section-title" id="s-d">Az adataid letöltése</h2><p>Egy ZIP-fájlban megkapod a leleteidet, a fotóidat, a méréseidet, a naplóidat és a beszélgetéseidet.</p>
      ${d ? DEMO_NOTE() : S.zip ? `<p class="small" role="status"><span class="spinner"></span> Készül a ZIP. Nagyobb gyűjteménynél ez egy-két perc.</p>` : '<div><button class="btn btn-secondary btn-sm" data-action="zip">ZIP letöltése</button></div>'}<p class="small muted pf-privacy">${icon('shield', 'sm')}<span>A letöltött fájl már nincs titkosítva. Olyan helyre mentsd, amihez csak te férsz hozzá.</span></p></section>
    <section class="panel panel-pad set8" aria-labelledby="s-f"><h2 class="section-title" id="s-f">Fiók</h2><p>${d ? 'Demó páciens' : 'eszter@example.com'}</p><div class="ins-actions"><button class="btn btn-secondary btn-sm" data-go="start">${d ? 'Kilépés a demóból' : 'Kijelentkezés'}</button>${d ? '' : '<button class="btn btn-quiet btn-sm danger-text" data-action="acc-del">Fiók törlése</button>'}</div></section></div></div></div>`;
}
function openAccountDelete() {
  openDrawer('Törlöd a fiókodat?', `<form class="pf-form" id="acc-f" data-action="acc-gone"><p>Végleg törlődik minden leleted, fotód, mérésed, naplód és beszélgetésed. A megosztott linkjeid azonnal megszűnnek. Ezt nem lehet visszavonni.</p><p>Ha meg szeretnéd tartani az adataidat, előbb töltsd le őket a Beállításokban.</p>
    <div class="pf-field"><label for="acc-p">A jelszavad</label><input id="acc-p" type="password" class="ask-input" required autocomplete="current-password"></div></form>`, '<button class="btn btn-quiet" data-action="close-drawer">Mégsem</button><button class="btn btn-danger" form="acc-f">Fiók végleges törlése</button>');
}

/* Sharing */
function renderShares(all = SHARES) {
  const live = all.filter(s => !s.over), old = all.filter(s => s.over), names = s => s.docs.map(x => docById(x)?.title).join(', ');
  return `<div class="screen">${head7('Megosztás', 'Lejáró link a kiválasztott leleteidhez. Aki megkapja, regisztráció nélkül megnyithatja.', inDemo() ? '' : `<button class="btn btn-primary" data-action="share-new">${icon('plus')}Új link</button>`)}<div class="stack share8">${inDemo() ? DEMO_NOTE() : ''}
    ${live.length ? `<section class="panel" aria-labelledby="sh-l"><h2 class="section-title panel-pad" id="sh-l">Élő linkek</h2><ul class="rows pf-list">${live.map(s => `<li><span><b>${esc(s.label)}</b><span class="small">${esc(names(s))}</span><span class="hit-meta"><span>Lejár: ${fmtDate(s.until)}</span><span>${s.opened ? `${s.opened} megnyitás` : 'Még nem nyitották meg'}</span></span></span><button class="btn btn-secondary btn-sm" data-share-off="${s.id}">Visszavonás<span class="sr-only">: ${esc(s.label)}</span></button></li>`).join('')}</ul></section>` : empty7('link', 'Nincs élő linked', 'Válaszd ki, melyik leletet mutatnád meg, és meddig.', '')}
    ${old.length ? `<details class="panel pf-past"><summary>Korábbi linkek (${old.length})${icon('chevron-down', 'chev')}</summary><ul class="rows pf-list">${old.map(s => `<li><span><b>${esc(s.label)}</b><span class="small muted">${esc(names(s))}</span></span><span class="tag tag-neutral">${s.over}</span></li>`).join('')}</ul></details>` : ''}
    <p class="small muted pf-privacy">${icon('shield', 'sm')}<span>A link csak a kiválasztott leleteket mutatja. A profilod, a méréseid és a beszélgetéseid nem látszanak. Bárki megnyithatja, akihez eljut, ezért csak annak küldd el, akinek szánod.</span></p></div></div>`;
}
function openShare() {
  openDrawer('Új link', `<form class="pf-form share-form" id="sh-f" data-action="share-save"><fieldset class="pick"><legend>Melyik leleteket mutatja?</legend>${DOCUMENTS.map(d => `<label><input type="checkbox" name="sh-doc" value="${d.id}"><span>${esc(d.title)}<span class="small muted" style="display:block">${fmtDate(d.date)}</span></span></label>`).join('')}</fieldset>
    <fieldset class="pf-field"><legend>Meddig éljen?</legend><div class="pf-radios">${[[1, '1 nap'], [7, '7 nap'], [30, '30 nap']].map(([v, l]) => `<label><input type="radio" name="sh-d" value="${v}" ${v === 7 ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>
    <div class="pf-field"><label for="sh-n">Kinek adod? (elhagyható)</label><input id="sh-n" class="ask-input" maxlength="80" placeholder="pl. dr. Varga, bőrgyógyászat"><span class="xs faint">Csak te látod, hogy később felismerd a linket.</span></div><p class="small danger-text" id="sh-e" role="alert"></p></form>`, '<button class="btn btn-quiet" data-action="close-drawer">Mégsem</button><button class="btn btn-primary" form="sh-f">Link készítése</button>');
}
function openShareDone(s) {
  openDrawer('Elkészült a link', `<div class="stack"><p>Másold ki most. Biztonsági okból később nem tudjuk újra megmutatni, csak visszavonni.</p><div class="pf-field"><label for="sh-u">Link</label><input id="sh-u" class="ask-input" readonly value="https://consilium.example/s/9fK2-minta"></div><p class="small muted">Lejár: ${fmtDateLong(s.until)} Bárki megnyithatja, akihez eljut.</p></div>`, '<a class="btn btn-quiet" href="#shared">Megnézem, mit lát</a><button class="btn btn-primary" data-action="toast" data-msg="Link kimásolva.">Másolás</button>');
}
function renderShared() {
  const over = S.share === 'over', s = SHARES[0];
  return `<div class="welcome shared"><div class="wl-brand"><span class="brand-mark">${icon('tube', 'sm')}</span>Consilium</div>${over
    ? `<div class="panel state"><div class="ico-wrap">${icon('clock')}</div><h1 tabindex="-1">Ez a link már nem él</h1><p>Lejárt, vagy a tulajdonosa visszavonta. Kérj tőle újat.</p></div>`
    : `<div class="panel"><div class="panel-pad"><h1 tabindex="-1">Megosztott leletek</h1><p class="muted">A leleteket a tulajdonosuk osztotta meg veled. A link lejár: ${fmtDateLong(s.until)}</p></div><ul class="rows pf-list">${s.docs.map(docById).map(d => `<li><span><b>${esc(d.title)}</b><span class="small muted">${DOC_TYPES[d.type]}, ${fmtDate(d.date)}, ${esc(d.inst)}</span></span><span class="ins-actions"><button class="btn btn-secondary btn-sm" data-shared-open="${d.id}">Megnyitás</button><button class="btn btn-quiet btn-sm" data-action="toast" data-msg="Letöltés indul.">Letöltés</button></span></li>`).join('')}</ul></div>
    <p class="small muted">Az eredeti fájlokat látod. A Consilium által kiolvasott adatok és AI-válaszok nincsenek köztük.</p>`}</div>`;
}

/* Emergency card */
function renderEmergency() {
  const p = PROFILE, row = (hu, en, v) => `<div><dt>${hu} <i>${en}</i></dt><dd>${v || '<span class="line" aria-label="Kézzel kitöltendő"></span>'}</dd></div>`, li = a => (a.length ? `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>` : 'Nincs megadva');
  return `<div class="screen"><a class="back7 link" href="#profile">${icon('chevron-left', 'sm')}Profil</a>${head7('Sürgősségi kártya', 'A legfontosabb adataid egy lapon, magyarul és angolul. Nyomtasd ki, és tedd a tárcádba.')}
    <div class="two-col"><div class="stack"><form class="panel panel-pad pf-form"><h2 class="section-title">Ami csak a lapra kerül</h2>${[['name', 'Neved', 'text'], ['kin', 'Kit értesítsenek?', 'text'], ['tel', 'A telefonszáma', 'tel']].map(([k, l, t]) => `<div class="pf-field"><label for="em-${k}">${l} (elhagyható)</label><input id="em-${k}" class="ask-input" type="${t}" data-em="${k}" value="${esc(S.em[k])}" autocomplete="off"></div>`).join('')}<p class="small muted">Ezeket nem tároljuk. Ha üresen hagyod, kézzel is ráírhatod.</p></form>
      <p class="small muted pf-privacy">${icon('info', 'sm')}<span>A többi adat a profilodból jön. Nézd át, és nyomtass újat, ha változik. Mentéskor az orvosok a saját vizsgálatukra támaszkodnak, a beírt vércsoportra sem hagyatkoznak.</span></p></div>
    <section class="stack" aria-labelledby="em-p"><div class="pf-head"><h2 class="section-title" id="em-p">Előnézet</h2><button class="btn btn-primary" data-action="toast" data-msg="A prototípus nem készít valódi PDF-et.">PDF letöltése</button></div>
      <div class="paper em-card"><h3>Sürgősségi adatok <i>Emergency information</i></h3><dl>${row('Név', 'Name', esc(S.em.name))}${row('Született', 'Born', `${fmtDateLong(p.birth)}`)}${row('Allergia', 'Allergies', li(p.allergies.map(a => `<b>${esc(a.name)}</b> (${esc(a.reaction)})`)))}${row('Gyógyszerek', 'Medication', li(p.meds.filter(m => !m.end).map(m => esc([m.name, m.dose].filter(Boolean).join(', ')))))}${row('Betegségek', 'Conditions', li(p.conditions.map(c => esc(c.name))))}${row('Vércsoport', 'Blood type', p.blood ? `${p.blood}, saját közlés <i>self-reported</i>` : '')}${row('Értesítendő', 'Contact', esc([S.em.kin, S.em.tel].filter(Boolean).join(', ')))}</dl><p class="sig">${fmtDateLong(TODAY)} A páciens saját adataiból. <i>From the patient's own records.</i></p></div></section></div></div>`;
}

/* In the demo nothing is saved: a form shows a note instead of its button, small row actions answer with a toast. */
const WRITES = '[data-ins-hide],[data-rem-done],[data-rem-del],[data-sym-del],[data-q-del],[data-ph-del],[data-ex-del],[data-tick],[data-suggest],[data-action="tip-add"],[data-action="tip-skip"],[data-action="retry-doc"],[data-explain],[data-share-off]';
function afterRender() {
  const off = inDemo();
  $('#demo-slot').innerHTML = off ? demoBand() : ''; $('#demo-slot').hidden = !off;
  if (off) demoForms($('#screen'));
}
function demoForms(root) { root.querySelectorAll('form[data-action="ask"]').forEach(f => { f.outerHTML = `<a class="btn btn-primary" href="#consult">${icon('chat')}Felvett konzíliumok</a>`; }); root.querySelectorAll('.suggestions').forEach(x => x.remove()); root.querySelectorAll('.dropzone').forEach(z => { z.outerHTML = DEMO_NOTE(); }); root.querySelectorAll('form[data-action^="save-"] .btn-primary,form[data-action="add-question"] .btn').forEach(b => { b.outerHTML = DEMO_NOTE(); }); }
document.addEventListener('click', e => {
  if (!inDemo() || !e.target.closest('[data-ask-doc],[data-ask-pharm]')) return;
  e.stopImmediatePropagation(); S.gp.turns = 0; closeDrawer(); location.hash = 'consult';
}, true);
document.addEventListener('click', e => {
  if (!inDemo() || !e.target.closest(WRITES)) return;
  e.stopImmediatePropagation(); e.preventDefault(); toast('A demóban nem lehet menteni.');
}, true);
document.addEventListener('submit', e => { if (inDemo() && /^(save-|add-question)/.test(e.target.dataset.action || '')) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
document.addEventListener('click', e => {
  const el = e.target.closest('button'); if (!el) return; const ds = el.dataset;
  if (ds.set8) { const [k, v] = ds.set8.split(':'); S[k] = v; if (k === 'themePick') setProto('theme', v === 'dark' ? 'dark' : 'light'); else render(); if (v === 'en') toast('A prototípus csak magyarul készült.'); $(`[data-set8="${ds.set8}"]`)?.focus(); }
  else if (ds.demoQ) { const [who, q] = DEMO_QS[+ds.demoQ]; if (+ds.demoQ) return toast('A prototípusban csak az első felvétel nézhető meg.'); Object.assign(S.gp, { mode: who, turns: 0 }); playGp(q); }
  else if (ds.shareOff) confirmOff('Visszavonod a linket?', 'Azonnal megszűnik. Aki megkapta, többet nem tudja megnyitni.', 'Visszavonás', () => { SHARES.find(s => s.id === ds.shareOff).over = 'Visszavonva'; render(); toast('A link megszűnt.'); });
  else if (ds.sharedOpen) { const d = docById(ds.sharedOpen); openDrawer(d.title, paper(d.id, 1)); }
  else if (ds.action === 'demo-in') { S.gp.turns = 0; setProto('demo', 'demo'); location.hash = 'dashboard'; }
  else if (ds.action === 'demo-qs') { S.gp.run = null; gpTimers.forEach(clearTimeout); S.gp.turns = 0; render(); $('#main').scrollTop = 0; }
  else if (ds.action === 'consent-off') confirmOff('Visszavonod a hozzájárulásodat?', 'Az AI ezután semmit nem kap az adataidból: nem tudsz leletet feltölteni és kérdezni. Ami eddig elkészült, megmarad, és bármikor újra engedélyezheted.', 'Visszavonás', () => { S.consent = false; render(); toast('Hozzájárulás visszavonva.'); });
  else if (ds.action === 'zip') { S.zip = true; render(); setTimeout(() => { S.zip = false; if (location.hash === '#settings') render(); toast('Elkészült a ZIP, indul a letöltés.'); }, 1800); }
  else if (ds.action === 'install') { setProto('install', 'done'); toast('A Consilium telepítve. Az ikonjáról is megnyithatod.'); }
  else if (ds.action === 'acc-del') openAccountDelete();
  else if (ds.action === 'share-new') openShare();
});
function confirmOff(title, text, label, yes) { openDrawer(title, `<p>${text}</p>`, `<button class="btn btn-quiet" data-action="close-drawer">Mégsem</button><button class="btn btn-danger" id="off-yes">${label}</button>`); $('#off-yes').onclick = () => { closeDrawer(); yes(); }; }
document.addEventListener('submit', e => {
  const a = e.target.dataset.action;
  if (a === 'acc-gone') { closeDrawer(); location.hash = 'start'; toast('A fiókodat és minden adatodat töröltük.'); }
  if (a === 'share-save') { const docs = [...e.target.querySelectorAll('[name=sh-doc]:checked')].map(x => x.value); if (!docs.length) { $('#sh-e').textContent = 'Válassz legalább egy leletet.'; return; }
    const d = new Date(TODAY); d.setDate(d.getDate() + +e.target.querySelector('[name=sh-d]:checked').value);
    const s = { id: `sh${Date.now()}`, label: $('#sh-n').value.trim() || 'Névtelen link', docs, until: isoDay(d), opened: 0 }; SHARES.unshift(s); render(); openShareDone(s); }
});
document.addEventListener('change', e => { if (e.target.name === 'sh-doc') $('#sh-e').textContent = ''; });
document.addEventListener('input', e => { const k = e.target.dataset?.em; if (!k) return; S.em[k] = e.target.value; const at = e.target.selectionStart; render(); const i = $(`#em-${k}`); i.focus(); i.setSelectionRange(at, at); });
