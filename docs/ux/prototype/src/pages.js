/* ---------- Photographed pages before the upload: crop, rotate, zoom, retake ---------- */
const FULL = { l: 0, t: 0, r: 0, b: 0 };
S.pages = [{ n: 1, rot: 0, crop: FULL }, { n: 2, rot: 90, crop: FULL }, { n: 3, rot: 0, crop: FULL, plain: true }];
S.edit = null;
/* A drawn photo: the sheet on a table, with somebody else's letter beside it. */
function pagePhoto(p) {
  const lines = Array.from({ length: 13 }, (_, i) => `<rect x="62" y="${120 + i * 17}" width="${[150, 176, 120, 168][i % 4]}" height="5" rx="2" fill="#8c938f"/>`).join('');
  const sheet = `<g transform="rotate(${p.n === 1 ? -2 : 1.5} 150 200)"><rect x="40" y="36" width="220" height="330" fill="#fbfaf5"/><rect x="62" y="58" width="110" height="9" rx="2" fill="#39423e"/><rect x="62" y="76" width="160" height="5" rx="2" fill="#8c938f"/><text x="62" y="106" font-size="13" font-weight="700" fill="#39423e">${p.n}. OLDAL (minta)</text>${lines}</g>`;
  return `<svg viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true"><rect width="300" height="400" fill="#7b6650"/><path d="M0 90h300M0 210h300M0 330h300" stroke="#6b5844" stroke-width="3"/><g transform="rotate(12 290 60)"><rect x="268" y="-20" width="90" height="150" fill="#e8e4d8"/></g>${sheet}</svg>`;
}
/* The picture turned, inside a box of its new shape; then the part that is kept. */
const turned = p => `<span class="pg-turn" data-rot="${p.rot}">${pagePhoto(p)}</span>`;
const sideways = p => p.rot % 180 !== 0;
function pageThumb(p) {
  const c = p.crop, w = 100 - c.l - c.r, h = 100 - c.t - c.b, ratio = (sideways(p) ? 4 / 3 : 3 / 4) * w / h;
  return `<span class="pg-fit" style="aspect-ratio:${ratio};${ratio > 3 / 4 ? 'width:100%' : 'height:100%'}"><span class="pg-cut" style="width:${1e4 / w}%;height:${1e4 / h}%;left:${-c.l * 100 / w}%;top:${-c.t * 100 / h}%">${turned(p)}</span></span>`;
}
function renderPages() {
  const list = S.pages, last = list.length - 1;
  return `<div class="screen"><div class="screen-head"><div><h1 tabindex="-1">Dokumentumok</h1></div></div>
    <section class="panel panel-pad pg-strip" aria-labelledby="pg-t"><div><h2 class="section-title" id="pg-t">Oldalak áttekintése</h2><p class="muted">A fotókból egy dokumentum lesz, ebben a sorrendben. Egy oldalra koppintva kivághatod, elforgathatod vagy újrafotózhatod.</p></div>
    <ol class="pg-list">${list.map((p, i) => `<li><button class="pg-thumb" data-page-edit="${i}" aria-label="${i + 1}. oldal szerkesztése">${p.plain ? `<span class="pg-plain">${icon('image')}<span class="xs">IMG_2041.HEIC</span></span>` : pageThumb(p)}</button><b class="small">${i + 1}. oldal</b>
      <span class="pg-tools"><button class="icon-btn" data-page-move="${i}:-1" ${i ? '' : 'disabled'} aria-label="${i + 1}. oldal feljebb">${icon('arrow-up')}</button><button class="icon-btn" data-page-move="${i}:1" ${i < last ? '' : 'disabled'} aria-label="${i + 1}. oldal lejjebb">${icon('arrow-down')}</button><button class="icon-btn" data-page-del="${i}" aria-label="${i + 1}. oldal törlése">${icon('x')}</button></span></li>`).join('')}</ol>
    <div class="ins-actions"><button class="btn btn-secondary">${icon('camera')}Újabb oldal fotózása</button><button class="btn btn-quiet">${icon('plus')}Oldal hozzáadása fájlból</button></div>
    <div class="pg-foot"><a class="btn btn-secondary" href="#documents">Mégse</a><a class="btn btn-primary" href="#documents">Feltöltés ${list.length} oldalként</a></div></section></div>`;
}
const CORNERS = [['lt', 'Bal felső sarok'], ['rt', 'Jobb felső sarok'], ['lb', 'Bal alsó sarok'], ['rb', 'Jobb alsó sarok']];
function openPage(i) { S.edit = { i, zoom: false, ...structuredClone(S.pages[i]) }; drawPage(true); }
function drawPage(first = false) {
  const e = S.edit, c = e.crop, used = Object.values(c).some(Boolean);
  const retake = `<button class="btn btn-secondary btn-sm" data-page-act="retake">${icon('camera', 'sm')}Újrafotózás</button>`;
  const body = e.plain ? `<div class="pg-none">${icon('image')}<p>Ezt a képformátumot a böngésződ nem tudja megmutatni. A kép egészben töltődik fel, és utána kiolvassuk.</p></div><div class="pg-bar">${retake}</div>`
    : `<div class="pg-bar"><button class="btn btn-secondary btn-sm" data-page-act="rotate">${icon('refresh', 'sm')}Forgatás</button><button class="btn btn-secondary btn-sm" data-page-act="zoom" aria-pressed="${e.zoom}">${icon('search', 'sm')}Nagyítás</button>${retake}</div>
    ${e.zoom ? `<div class="pg-zoom" tabindex="0" role="region" aria-label="Nagyított oldal"><div style="aspect-ratio:${sideways(e) ? '4/3' : '3/4'}">${turned(e)}</div></div>`
      : `<div class="pg-stage ${sideways(e) ? 'wide' : ''}">${turned(e)}<div class="pg-shade"><i style="inset:${c.t}% ${c.r}% ${c.b}% ${c.l}%"></i></div><div class="pg-frame" style="inset:${c.t}% ${c.r}% ${c.b}% ${c.l}%">${CORNERS.map(([k, n]) => `<button class="pg-corner ${k}" data-corner="${k}" aria-label="${n}, nyilakkal mozgatható"></button>`).join('')}</div></div>`}
    <p class="small muted pg-hint">${e.zoom ? 'Görgetve nézd meg, olvasható-e az írás.' : 'Húzd a sarkokat a lap széléhez. Ami kívül esik, nem töltődik fel.'}</p>
    ${used && !e.zoom ? '<button class="btn btn-quiet btn-sm" data-page-act="whole">Mégis a teljes kép kell</button>' : ''}`;
  const foot = e.plain ? '<button class="btn btn-primary" data-action="close-drawer">Bezárás</button>' : '<button class="btn btn-quiet" data-action="close-drawer">Mégse</button><button class="btn btn-primary" data-page-act="done">Kész</button>';
  if (first) openDrawer(`${e.i + 1}. oldal`, body, foot); else $('#drawer-body').innerHTML = body;
}
/* A quarter turn to the right carries the kept part along. */
function turnPage(e) { const c = e.crop; e.rot = (e.rot + 90) % 360; e.crop = { l: c.b, t: c.l, r: c.t, b: c.r }; }
function moveCorner(k, x, y) {
  const c = S.edit.crop, lim = (v, other) => Math.max(0, Math.min(80 - other, v));
  if (k[0] === 'l') c.l = lim(x, c.r); else c.r = lim(100 - x, c.l);
  if (k[1] === 't') c.t = lim(y, c.b); else c.b = lim(100 - y, c.t);
  for (const x of [$('.pg-frame'), $('.pg-shade i')]) x.style.inset = `${c.t}% ${c.r}% ${c.b}% ${c.l}%`;
}
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-page-edit],[data-page-move],[data-page-del],[data-page-act]'); if (!el) return; const ds = el.dataset;
  if (ds.pageEdit) return openPage(+ds.pageEdit);
  if (ds.pageMove) { const [i, d] = ds.pageMove.split(':').map(Number); S.pages.splice(i + d, 0, S.pages.splice(i, 1)[0]); return render(); }
  if (ds.pageDel) { S.pages.splice(+ds.pageDel, 1); return render(); }
  const e = S.edit;
  if (ds.pageAct === 'rotate') turnPage(e);
  if (ds.pageAct === 'zoom') e.zoom = !e.zoom;
  if (ds.pageAct === 'whole') e.crop = { ...FULL };
  if (ds.pageAct === 'retake') { Object.assign(e, { rot: 0, crop: { ...FULL }, zoom: false }); toast('Megnyílik a kamera, és az új fotó ennek az oldalnak a helyére kerül.'); }
  if (ds.pageAct === 'done') { const { i, zoom, ...page } = e; S.pages[i] = page; closeDrawer(); return render(); }
  drawPage(); $(`[data-page-act="${ds.pageAct}"]`)?.focus();
});
document.addEventListener('pointerdown', ev => {
  const k = ev.target.dataset?.corner; if (!k) return; ev.preventDefault(); ev.target.focus(); ev.target.setPointerCapture(ev.pointerId);
  const box = $('.pg-stage').getBoundingClientRect();
  ev.target.onpointermove = m => moveCorner(k, (m.clientX - box.left) / box.width * 100, (m.clientY - box.top) / box.height * 100);
  ev.target.onpointerup = () => { ev.target.onpointermove = null; drawPage(); $(`[data-corner="${k}"]`)?.focus(); };
});
document.addEventListener('keydown', ev => {
  const k = ev.target.dataset?.corner, d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[ev.key]; if (!k || !d) return; ev.preventDefault();
  const c = S.edit.crop; moveCorner(k, (k[0] === 'l' ? c.l : 100 - c.r) + d[0], (k[1] === 't' ? c.t : 100 - c.b) + d[1]);
});
