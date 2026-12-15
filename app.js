{
const T = window.TRIP, $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const WD = '日一二三四五六';
const KEY = 'seoul-trip-app';
let S = {}; try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
S.d ??= '2027-01-10'; S.n ??= '7';
let RIDES = {}, LEGS = {}, day = 0;

/* ---------- 日期与顺序 ---------- */
const date = i => { const [y, m, d] = S.d.split('-').map(Number); return new Date(y, m - 1, d + i); };
const fmt = t => `${t.getMonth() + 1}月${t.getDate()}日 周${WD[t.getDay()]}`;
function warns(d, t) {
  const g = t.getDay(), m = t.getMonth(), q = t.getDate(), n = d.n, o = [];
  if (m === 0 && q === 1) o.push('元旦，The Hyundai Seoul 等部分百货休息。');
  if (m === 1 && q >= 6 && q <= 8) o.push('韩国春节前后，很多小店休息。');
  if (n.startsWith('南大门') && g === 0) o.push('周日南大门市场大多不开。');
  if (n.startsWith('圣水') && (g === 0 || g === 6)) o.push('周末圣水洞排队明显更久。');
  if (n.startsWith('岛山') && g === 4 && q > 14 && q < 22) o.push('有来源说 GOTO MALL 每月第三个周四休息，出门前确认。');
  if (n.startsWith('广藏')) {
    if (g === 5 || g === 6) o.push('apM 系列批发商场周五、周六休息。');
    if (g === 0) o.push('广藏市场小吃摊周日是否营业说法不一，布料区休息。');
    if (g === 1) o.push('Migliore 周一休息，其他批发商场不受影响。');
    if (g === 2) o.push('Hello apM 周二休息。');
  }
  return o;
}
const perms = a => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(q => [x, ...q]));
let lk, lv;
function days() {
  const k = S.d + S.n; if (k === lk) return lv;
  const a = T.days.filter(d => S.n === '7' || !d.o), mid = a.slice(1, -1);
  let best = mid, bs = 1e9;
  for (const q of perms(mid)) {
    let c = 0; q.forEach((d, i) => { c += warns(d, date(i + 1)).length * 10 + Math.abs(mid.indexOf(d) - i); });
    if (c < bs) { bs = c; best = q; }
  }
  lk = k; return lv = [a[0], ...best, a[a.length - 1]];
}

/* ---------- 地图 ---------- */
const map = new maplibregl.Map({
  container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty',
  center: [126.98, 37.55], zoom: 11.3, attributionControl: { compact: true }, pitchWithRotate: false
});
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
const geo = new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true, showAccuracyCircle: true });
map.addControl(geo, 'top-right');
let markers = [], ready = false;
map.on('load', () => {
  for (const l of map.getStyle().layers) {
    if (l.type === 'symbol' && l.layout && l.layout['text-field'])
      map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:zh-Hans'], ['get', 'name:zh'], ['get', 'name']]);
  }
  map.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addSource('walk', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'route-case', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 9 } });
  map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 5 } });
  map.addLayer({ id: 'walk-case', type: 'line', source: 'walk', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 9 } });
  map.addLayer({ id: 'walk', type: 'line', source: 'walk', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#d8004c', 'line-width': 5 } });
  ready = true; draw();
});
const LC = { 1: '#0052A4', 2: '#00A23F', 3: '#EF7C1C', 4: '#00A5DE', 5: '#996CAC', 6: '#CD7C2F', 7: '#747F00', 9: '#BDB092', A: '#0090D2' };
const ll = p => [p[1], p[0]];
function clearMarks() { markers.forEach(m => m.remove()); markers = []; }
function pin(p, html, cls, fn) {
  const e = document.createElement('div'); e.className = 'pin ' + (cls || ''); e.innerHTML = html;
  if (fn) e.addEventListener('click', ev => { ev.stopPropagation(); fn(); });
  const m = new maplibregl.Marker({ element: e, anchor: 'left', offset: [-13, 0] }).setLngLat(ll(p)).addTo(map);
  markers.push(m); return m;
}
function fitTo(pts, pad) {
  if (!pts.length) return;
  const b = new maplibregl.LngLatBounds(ll(pts[0]), ll(pts[0]));
  pts.forEach(p => b.extend(ll(p)));
  const sheet = $('sheet').getBoundingClientRect(), wide = innerWidth >= 900;
  map.fitBounds(b, { padding: wide ? { top: 90, bottom: 40, left: 460, right: 60 } : { top: 80, bottom: innerHeight - sheet.top + 30, left: 40, right: 60 }, maxZoom: pad || 15.5, duration: 600 });
}
function draw() {
  if (!ready) return;
  const d = days()[day], feats = [], pts = [];
  d.items.forEach(x => {
    if (x.ride && LEGS[x.ride]) LEGS[x.ride].forEach(([c, line]) => { feats.push({ type: 'Feature', properties: { c: LC[c] }, geometry: { type: 'LineString', coordinates: line.map(ll) } }); line.forEach(p => pts.push(p)); });
  });
  map.getSource('route').setData({ type: 'FeatureCollection', features: feats });
  map.getSource('walk').setData({ type: 'FeatureCollection', features: [] });
  clearMarks();
  let k = 0; const seen = {};
  d.items.forEach(x => {
    if (!x.n) return; k++; pts.push(x.p);
    const id = x.p.join(); if (seen[id]) { seen[id].push(k); return; } seen[id] = [k];
    const nums = seen[id];
    const m = pin(x.p, `<i>${k}</i><span>${esc(x.home ? '住处' : x.n)}</span>`, x.home ? 'home' : '', () => openStop(x));
    m._nums = nums;
  });
  fitTo(pts);
}
function openStop(x) { map.flyTo({ center: ll(x.p), zoom: 16.5, duration: 700 }); }

/* ---------- 列表 ---------- */
const nav = x => `https://map.naver.com/p/search/${encodeURIComponent(x.kr)}`;
const nmap = (p, name) => `nmap://route/walk?dlat=${p[0]}&dlng=${p[1]}&dname=${encodeURIComponent(name)}&appname=seoultrip`;
function tabs() {
  $('tabs').innerHTML = days().map((d, i) => {
    const t = date(i), w = warns(d, t).length;
    return `<button aria-pressed="${i === day}" data-i="${i}">第 ${i + 1} 天 ${esc(d.n)}<span>${fmt(t)}${w ? ' · 有提醒' : ''}</span></button>`;
  }).join('');
  const b = $('tabs').querySelector('[aria-pressed=true]'); if (b) $('tabs').scrollLeft = b.offsetLeft - 40;
  $('when').textContent = `${fmt(date(0))} 到 ${fmt(date(days().length - 1))}`;
}
const total = d => d.items.reduce((a, x) => a + (x.ride || x.bus ? x.m : 0), 0);
function list() {
  const d = days()[day], t = date(day); let k = 0;
  const html = d.items.map((x, i) => {
    if (x.n) {
      k++;
      const who = (x.who || []).map(w => `<i class="who" style="background:${T.people[w] || '#888'}" title="${esc(w)}"></i>`).join('');
      return `<div class="stop"><button class="num" data-fly="${i}" aria-label="在地图上看${esc(x.n)}">${k}</button><div>
        <h3><b>${x.t}</b>${who}${esc(x.n)}</h3>${x.x ? `<p>${esc(x.x)}</p>` : ''}
        <div class="acts"><button class="go" data-go="${i}">带我去</button><a href="${nav(x)}" target="_blank" rel="noopener">Naver 地图</a></div></div></div>`;
    }
    if (x.ride) {
      const r = RIDES[x.ride]; if (!r) return '';
      const s0 = r.segs[0], nst = r.segs.reduce((a, s) => a + s.st.length - 1, 0), last = r.segs[r.segs.length - 1].st.at(-1);
      return `<div class="leg rd" style="--c:${s0.c}"><div class="rcard">
        <div class="top"><span>${r.segs.map(s => `<span class="chip" style="--c:${s.c}">${s.name}</span>`).join('')}</span><b class="min">${x.m} 分钟</b></div>
        <p>${esc(s0.st[0].z)} 上车，坐 ${nst} 站到 <b>${esc(last.z)}</b>${r.segs.length > 1 ? `，在${esc(r.segs[1].st[0].z)}换乘` : ''}${r.exit ? `，从 <b>${esc(r.exit.n)} 号出口</b>出站` : ''}。${esc(x.x || '')}</p>
        <button class="main" data-ride="${i}">开始这段乘车</button></div></div>`;
    }
    return `<div class="leg">${x.bus ? '公交' : '步行'} ${x.m} 分钟 ${esc(x.x || '')}</div>`;
  }).join('');
  $('list').innerHTML = `<div class="dayhead"><h2>${esc(d.n)}</h2><span class="mut">${fmt(t)} · 坐车约 ${total(d)} 分钟</span></div>`
    + `<div id="wx" class="wx">${wxLine(t)}</div>`
    + warns(d, t).map(w => `<div class="warn">${esc(w)}</div>`).join('') + html
    + '<p class="note">地铁时间查自 Google 地图（工作日白天）。营业时间出门前请用 Naver 地图再确认。</p>';
}
function show(i) { day = Math.max(0, Math.min(i, days().length - 1)); tabs(); list(); draw(); }
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { show(+b.dataset.i); } });
$('list').addEventListener('click', e => {
  const f = e.target.closest('[data-fly]'); if (f) { openStop(days()[day].items[+f.dataset.fly]); if (innerWidth < 900) $('sheet').className = 'min'; }
  const r = e.target.closest('[data-ride]'); if (r) startFlow(day, +r.dataset.ride);
  const g = e.target.closest('[data-go]'); if (g) {
    const it = days()[day].items, i = +g.dataset.go, x = it[i], pv = it.slice(0, i).reverse().find(y => y.n && y.p.join() !== x.p.join());
    startWalk({ to: x, from: (pv || T.home).p, fromName: pv ? pv.n : '住处' });
  }
});
/* 行程面板：手指上下拖动，松手后停在收起、一半或全开 */
{
  const sh = $('sheet'), g = $('grip'); let y0 = 0, h0 = 0, drag = false, moved = 0;
  const snaps = () => [118, innerHeight * .52, innerHeight * .86];
  const setSnap = h => { const s = snaps(), i = s.reduce((b, v, k) => Math.abs(v - h) < Math.abs(s[b] - h) ? k : b, 0); sh.style.height = ''; sh.className = ['min', '', 'max'][i]; };
  const start = y => { drag = true; moved = 0; y0 = y; h0 = sh.getBoundingClientRect().height; sh.style.transition = 'none'; };
  const move = y => { if (!drag) return; moved = Math.max(moved, Math.abs(y - y0)); sh.style.height = Math.min(innerHeight * .9, Math.max(100, h0 + y0 - y)) + 'px'; };
  const end = y => {
    if (!drag) return; drag = false; sh.style.transition = '';
    if (moved < 6) { sh.style.height = ''; sh.className = sh.className === 'min' ? '' : sh.className === '' ? 'max' : 'min'; return; }
    const v = h0 + y0 - y; setSnap(v + (y0 - y > 0 ? 40 : -40));
  };
  g.addEventListener('pointerdown', e => { g.setPointerCapture(e.pointerId); start(e.clientY); });
  g.addEventListener('pointermove', e => move(e.clientY));
  g.addEventListener('pointerup', e => end(e.clientY));
  g.addEventListener('pointercancel', e => end(e.clientY));
  g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sh.className = sh.className === 'min' ? '' : sh.className === '' ? 'max' : 'min'; } });
  // 列表滚到最上面时，继续往下拉就收起
  let ly = null; const L = $('list');
  L.addEventListener('touchstart', e => { ly = L.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  L.addEventListener('touchmove', e => { if (ly != null && e.touches[0].clientY - ly > 70 && sh.className !== 'min') { sh.className = sh.className === 'max' ? '' : 'min'; ly = null; } }, { passive: true });
}
$('setBtn').addEventListener('click', () => { $('d0').value = S.d; $('nd').value = S.n; $('settings').showModal(); });
$('settings').addEventListener('close', () => { if ($('d0').value) S.d = $('d0').value; S.n = $('nd').value; save(); show(day); });

/* ---------- 乘车模式 ---------- */
const home = () => ({ ...T.home, ...(S.home || {}) });
const R = () => S.ride;
let tick, watch, wake, actx, alerted = {};
const dist = (a, b) => Math.hypot((a[1] - b[1]) * 88200, (a[0] - b[0]) * 111000);
const dir = (a, b) => ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][Math.round(((Math.atan2((b[1] - a[1]) * .79, b[0] - a[0]) * 180 / Math.PI) + 360) % 360 / 45) % 8];
function ctx() {
  const d = days()[R().day], it = d.items, i = R().item, x = it[i], r = RIDES[x.ride];
  const prev = it.slice(0, i).reverse().find(y => y.n), next = it.slice(i + 1).find(y => y.n);
  return { d, x, r, prev, next };
}
function startFlow(dIdx, item) {
  S.ride = { day: dIdx, item, seg: 0, idx: 0, ph: 'enter', t0: 0 }; alerted = {}; save(); renderRide();
}
function beep(n = 3) {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    for (let k = 0; k < n; k++) for (const [f, o] of [[880, 0], [660, .18]]) {
      const os = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + k * .5 + o;
      os.frequency.value = f; os.connect(g); g.connect(actx.destination);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.4, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .16);
      os.start(t); os.stop(t + .17);
    }
  } catch {}
  navigator.vibrate?.([300, 150, 300, 150, 300]);
}
async function notify(title, body) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) reg.showNotification(title, { body, tag: 'ride', renotify: true }); else new Notification(title, { body });
  } catch {}
}
async function keepAwake() { try { wake = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && R() && R().ph === 'ride') { keepAwake(); step(); } });
function stopTimers() { clearInterval(tick); tick = null; if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; }
function endRide() { stopTimers(); try { wake?.release(); } catch {} S.ride = null; save(); document.body.classList.remove('walking'); $('ride').hidden = true; $('ride').className = ''; $('alert').hidden = true; draw(); }
function seg() { return ctx().r.segs[R().seg]; }
function setIdx(j) {
  const st = seg().st; j = Math.max(0, Math.min(j, st.length - 1));
  R().idx = j; R().t0 = Date.now() - st[j].t * 60000; save(); step(true);
}
function step(manual) {
  const r = R(); if (!r || r.ph !== 'ride') return;
  const st = seg().st, el = (Date.now() - r.t0) / 60000;
  let j = r.idx; while (j < st.length - 1 && st[j + 1].t <= el) j++;
  if (j !== r.idx) { r.idx = j; save(); }
  const last = st.length - 1, key = r.seg + ':' + r.idx;
  if (r.idx === last - 1 && !alerted['n' + key]) { alerted['n' + key] = 1; beep(1); notify('下一站下车', `下一站：${st[last].z}`); }
  if (r.idx === last && !alerted['a' + key]) { alerted['a' + key] = 1; arrive(); }
  renderRide();
}
function arrive() {
  const { r } = ctx(), s = seg(), last = s.st.at(-1), more = R().seg < r.segs.length - 1;
  beep(4); notify(`到${last.z}了，现在下车`, more ? `换乘${r.segs[R().seg + 1].name}` : (r.exit ? `从 ${r.exit.n} 号出口出站` : '准备下车'));
  $('alert').innerHTML = `<p>已到达</p><div class="big">${esc(last.z)}</div><p>${esc(last.k)} · 请现在下车</p>
    <p>${more ? `下车后换乘 ${esc(r.segs[R().seg + 1].name)}` : r.exit ? `下车后找 <b>${esc(r.exit.n)} 号出口</b>` : '下车后跟着出口标识走'}</p>
    <button id="offBtn">我已下车</button><button id="notYet" style="background:transparent;color:#fff;border:2px solid #fff">还没到，再等一站</button>`;
  $('alert').hidden = false;
  $('offBtn').onclick = () => { $('alert').hidden = true; stopTimers(); R().ph = more ? 'xfer' : 'exit'; save(); renderRide(); };
  $('notYet').onclick = () => { $('alert').hidden = true; const st = seg().st; R().idx = st.length - 2; R().t0 = Date.now() - (st.at(-1).t - 1.5) * 60000; delete alerted['a' + R().seg + ':' + (st.length - 1)]; save(); renderRide(); };
}
function startRide() {
  try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); actx.resume?.(); } catch {}
  try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch {}
  keepAwake();
  R().ph = 'ride'; R().idx = 0; R().t0 = Date.now(); save(); runRide();
}
function runRide() {
  stopTimers(); tick = setInterval(step, 5000);
  if (navigator.geolocation) watch = navigator.geolocation.watchPosition(pos => {
    const r = R(); if (!r || r.ph !== 'ride' || pos.coords.accuracy > 150) return;
    const here = [pos.coords.latitude, pos.coords.longitude], st = seg().st;
    for (let j = st.length - 1; j > r.idx; j--) if (dist(here, st[j].p) < 180) { setIdx(j); break; }
  }, () => {}, { enableHighAccuracy: true, maximumAge: 10000 });
  step();
}
function lineList(s, idx) {
  const from = Math.max(0, idx - 1), hid = from;
  return (hid ? `<p class="note">已过 ${hid} 站</p>` : '') + `<ol class="line" style="--c:${s.c}">` + s.st.map((x, j) => {
    if (j < from) return '';
    const cls = j < idx ? 'past' : j === idx ? 'now' : j === s.st.length - 1 ? 'goal' : '';
    const eta = j > idx ? `<small>约 ${Math.max(1, Math.round(x.t - s.st[idx].t))} 分钟</small>` : j === idx ? '<small>当前</small>' : '<small></small>';
    return `<li class="${cls}"><i></i><span>${esc(x.z)}<span class="k">${esc(x.k)}</span></span>${eta}</li>`;
  }).join('') + '</ol>';
}
function renderRide() {
  const r = R(); if (!r) { $('ride').hidden = true; return; }
  const { r: rd, x, prev, next } = ctx(), s = rd.segs[r.seg], dest = next || { ...T.home, home: 1 };
  const box = $('ride'); box.hidden = false; box.className = ''; document.body.classList.remove('walking');
  const bar = `<div class="rbar"><b>${rd.segs.map(g => `<span class="chip" style="--c:${g.c}">${g.name}</span>`).join('')}</b><button id="rClose">退出乘车</button></div>`;
  const nst = s.st.length - 1, goal = s.st.at(-1);
  let h = '';
  if (r.ph === 'enter') {
    const e = rd.enter, first = s.st[0];
    const ent = e?.home ? '从离住处最近的入口进站' : e?.n ? `从 <b>${esc(e.n)} 号口</b>进站（离${esc(prev?.n || '上一站')}最近）` : x.ride === 'in' ? '在 B1 层买 T-money 后去机场铁路站台，认准普通车（일반열차）' : '跟着地铁标识进站';
    h = `<p class="mut">去 ${esc(first.z)} 站</p><div class="big">${esc(first.z)}<br><em>坐 ${esc(s.name)}</em></div>
      <ol class="steps"><li>${ent}</li><li>刷卡进站，跟着<b style="color:${s.c}">${esc(s.name)}</b>的标识走</li>
      <li>坐 <b>${esc(s.toward)}</b> 的车</li><li>坐 ${nst} 站，约 ${Math.round(goal.t)} 分钟，在 <b>${esc(goal.z)}</b> 下车${rd.segs.length > 1 ? '，然后换乘' : ''}</li></ol>
      <p class="note">${esc(x.x || '')}</p>
      <div class="btns"><button class="main" id="go">已上车，开始提醒</button></div>`;
  } else if (r.ph === 'ride') {
    const left = nst - r.idx, nx = s.st[Math.min(r.idx + 1, nst)];
    const mins = Math.max(0, Math.round(goal.t - (Date.now() - r.t0) / 60000));
    h = `<div class="band" style="--c:${s.c}"><small>${esc(s.name)} · ${esc(s.toward)}</small><strong>${left === 0 ? '已到站，请下车' : left === 1 ? `下一站下车：${esc(goal.z)}` : `下一站：${esc(nx.z)}`}</strong><small>${left ? `还有 ${left} 站到${esc(goal.z)} · 约 ${mins} 分钟` : ''}</small></div>
      ${lineList(s, r.idx)}
      <p class="note">地下多数位置没有 GPS，按时间估算到站。听到车内广播后如有偏差，点下面的按钮校正。</p>
      <div class="btns"><div class="row"><button id="back">退一站</button><button class="dark" id="fwd">到站了</button></div></div>`;
  } else if (r.ph === 'xfer') {
    const n2 = rd.segs[r.seg + 1];
    h = `<p class="mut">在 ${esc(goal.z)} 换乘</p><div class="big">换乘<br><em style="color:${n2.c}">${esc(n2.name)}</em></div>
      <ol class="steps"><li>下车后跟着<b style="color:${n2.c}">${esc(n2.name)}</b>的换乘标识（환승）走</li><li>坐 <b>${esc(n2.toward)}</b> 的车</li><li>坐 ${n2.st.length - 1} 站，在 <b>${esc(n2.st.at(-1).z)}</b> 下车</li></ol>
      <div class="btns"><button class="main" id="go2">已上车，继续提醒</button></div>`;
  } else if (r.ph === 'exit') {
    const e = rd.exit;
    h = `<p class="mut">已到 ${esc(goal.z)}</p>` + (e ? `<div class="big">从 <em>${esc(e.n)} 号出口</em><br>出站</div>
      <ol class="steps"><li>跟着站内黄色出口标识找 <b>${esc(e.n)}</b> 号（${esc(e.n)}번 출구）</li><li>出站后往<b>${e.dir}</b>走约 ${e.m} 米</li><li>目的地：<b>${esc(dest.n)}</b></li></ol>
      <p class="note">出口按离目的地最近的直线距离选，站内指示牌上的出口说明更准。</p>`
      : x.ride === 'out' ? `<div class="big">到机场了</div><ol class="steps"><li>跟着“출발 Departures”标识上 3 楼</li><li>先办大件退税的海关确认，再托运</li></ol>`
      : `<div class="big">出站回住处</div><ol class="steps"><li>从离住处最近的出口出站</li><li>按住处的地址步行</li></ol>`) +
      `<div class="btns"><button class="main" id="out">已出站，开始步行导航</button></div>`;
  }
  box.innerHTML = bar + h;
  $('rClose').onclick = () => endRide();
  $('go') && ($('go').onclick = startRide);
  $('go2') && ($('go2').onclick = () => { r.seg++; r.idx = 0; r.t0 = Date.now(); r.ph = 'ride'; save(); runRide(); });
  $('fwd') && ($('fwd').onclick = () => setIdx(r.idx + 1));
  $('back') && ($('back').onclick = () => setIdx(r.idx - 1));
  $('out') && ($('out').onclick = () => {
    const e = rd.exit, from = e ? e.p : goal.p;
    endRide(); startWalk({ to: dest, from, fromName: e ? `${e.n} 号出口` : goal.z, exit: e || null });
  });
}
/* ---------- 步行导航 ---------- */
const W = () => S.walk;
let route = null, rFrom = null, rTime = 0, rPreview = false, wWatch = null;
const turn = { left: '左转', right: '右转', 'slight left': '稍向左', 'slight right': '稍向右', 'sharp left': '向左急转', 'sharp right': '向右急转', straight: '直行', uturn: '掉头' };
function stepText(s) {
  const m = s.maneuver, mod = turn[m.modifier] || '', nm = s.name ? `进入 ${s.name}` : '';
  switch (m.type) {
    case 'depart': return `出发，沿路直走`;
    case 'arrive': return `到达${m.modifier === 'left' ? '，目的地在左边' : m.modifier === 'right' ? '，目的地在右边' : ''}`;
    case 'end of road': return `走到路口${mod} ${nm}`;
    case 'continue': case 'new name': return `继续${mod === '直行' || !mod ? '直走' : mod} ${nm}`;
    case 'fork': return `岔路口${mod.replace('稍', '')} ${nm}`;
    case 'roundabout': case 'rotary': return `进环岛后按出口走 ${nm}`;
    default: return `${mod || '直走'} ${nm}`;
  }
}
const near = (pts, p) => { let bi = 0, bd = 1e12; pts.forEach((q, i) => { const d = dist(p, [q[1], q[0]]); if (d < bd) { bd = d; bi = i; } }); return [bi, bd]; };
function startWalk(w) {
  S.walk = w; save(); route = null; rFrom = null; renderWalk();
  try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); } catch {}
}
function endWalk() {
  if (wWatch != null) navigator.geolocation.clearWatch(wWatch); wWatch = null;
  S.walk = null; save(); route = null; document.body.classList.remove('walking');
  $('ride').hidden = true; $('ride').className = ''; map.getSource('walk')?.setData({ type: 'FeatureCollection', features: [] }); draw();
}
async function getRoute(a, b, preview) {
  rFrom = a; rTime = Date.now(); rPreview = preview;
  try {
    const u = `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson&steps=true`;
    const d = await (await fetch(u)).json();
    if (d.code !== 'Ok') throw 0;
    const rt = d.routes[0], pts = rt.geometry.coordinates;
    route = { pts, dist: rt.distance, steps: rt.legs[0].steps.map(s => ({ s, at: near(pts, [s.maneuver.location[1], s.maneuver.location[0]])[0] })) };
  } catch { route = { pts: [ll(a), ll(b)], dist: dist(a, b), steps: [], straight: 1 }; }
  map.getSource('walk')?.setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: route.pts } });
  const bb = new maplibregl.LngLatBounds(route.pts[0], route.pts[0]); route.pts.forEach(p => bb.extend(p));
  map.fitBounds(bb, { padding: { top: 110, left: 50, right: 70, bottom: innerWidth >= 900 ? 60 : innerHeight * .5 }, maxZoom: 17.5, duration: 600 });
  paintWalk(null);
}
function paintWalk(here) {
  const w = W(), el = $('wkd'), sl = $('wks'); if (!w || !el || !route) return;
  let ui = 0;
  if (here && !rPreview) ui = near(route.pts, here)[0];
  let left = 0; for (let i = ui; i < route.pts.length - 1; i++) left += dist([route.pts[i][1], route.pts[i][0]], [route.pts[i + 1][1], route.pts[i + 1][0]]);
  const nx = route.steps.find(x => x.at > ui && x.s.maneuver.type !== 'depart');
  el.innerHTML = (rPreview ? `<span class="warn" style="display:block">你现在不在附近。下面是从${esc(w.fromName)}走过去的路线预览，到了首尔会按你的位置重新规划。</span>` : '')
    + (route.straight ? '路线服务暂时连不上，先按直线方向走：' : '')
    + `全程还剩约 <b>${Math.round(left / 10) * 10} 米</b>，步行约 <b>${Math.max(1, Math.round(left / 75))} 分钟</b>`
    + (nx && !rPreview && here ? `<br>下一步：<b>${esc(stepText(nx.s))}</b>（${Math.round(dist(here, [route.pts[nx.at][1], route.pts[nx.at][0]]) / 5) * 5} 米后）` : '');
  sl.innerHTML = route.steps.filter(x => x.s.maneuver.type !== 'depart' || route.steps.length < 3).map(x =>
    `<li class="${!rPreview && x.at <= ui ? 'past' : ''}">${esc(stepText(x.s))}${x.s.distance > 0 ? `<small>${Math.round(x.s.distance)} 米</small>` : ''}</li>`).join('');
}
function renderWalk() {
  const w = W(); if (!w) return;
  const to = w.to.home ? { ...w.to, p: home().p, kr: home().addr || w.to.kr } : w.to, name = to.home ? '住处' : to.n, box = $('ride');
  box.hidden = false; box.className = 'walk'; document.body.classList.add('walking');
  box.innerHTML = `<div class="rbar"><b>步行去 ${esc(name)}</b><button id="wEnd">结束</button></div>
    <p id="wkd" class="mut">正在获取你的位置…</p><ol id="wks" class="turns"></ol>
    <div class="btns"><div class="row"><a class="btn small" href="${nmap(to.p, to.kr || to.n)}">用 Naver App 导航<br><small>需已安装</small></a><button class="main" id="wDone">已到达</button></div></div>`;
  $('wEnd').onclick = endWalk; $('wDone').onclick = endWalk;
  clearMarks();
  pin(to.p, `<i>★</i><span>${esc(name)}</span>`, 'goal');
  if (w.exit) { const el = document.createElement('div'); el.className = 'exitpin'; el.textContent = w.exit.n + ' 号出口'; markers.push(new maplibregl.Marker({ element: el }).setLngLat(ll(w.exit.p)).addTo(map)); }
  try { geo.trigger(); } catch {}
  if (wWatch != null) navigator.geolocation.clearWatch(wWatch);
  let got = false; const fallback = setTimeout(() => { if (!got && !route) getRoute(w.from, to.p, true); }, 6000);
  if (dist(w.from, to.p) < 30) w.from = T.home.p.join() === to.p.join() ? [37.5575, 126.9245] : T.home.p;
  if (!navigator.geolocation) { getRoute(w.from, to.p, true); return; }
  wWatch = navigator.geolocation.watchPosition(pos => {
    got = true; clearTimeout(fallback);
    const here = [pos.coords.latitude, pos.coords.longitude], far = dist(here, to.p) > 5000;
    if (!far && dist(here, to.p) < 30) { $('wkd').innerHTML = '<b style="color:var(--hot);font-size:22px">已到达！</b>'; beep(1); if (wWatch != null) navigator.geolocation.clearWatch(wWatch); wWatch = null; return; }
    if (far) { if (!route) getRoute(w.from, to.p, true); return; }
    const off = route && !rPreview ? near(route.pts, here)[1] : 1e9;
    if (!route || rPreview || (off > 40 && Date.now() - rTime > 15000)) getRoute(here, to.p, false);
    else paintWalk(here);
  }, () => { got = true; clearTimeout(fallback); if (!route) getRoute(w.from, to.p, true); }, { enableHighAccuracy: true, maximumAge: 5000 });
}

/* ---------- 回住处 ---------- */
function homeInfo() {
  const h = home();
  $('homeInfo').innerHTML = S.home?.addr
    ? `<b>${esc(h.name || '住处')}</b><br>${esc(h.addr)}`
    : '还没填住处。订好房后，在下面填上名字和韩文地址；到了住处，再点一下“用当前位置定位”，以后“带我走回去”就会导到门口。现在先按弘大入口站算。';
}
$('homeBtn').onclick = () => { homeInfo(); const h = S.home || {}; $('hName').value = h.name || ''; $('hAddr').value = h.addr || ''; $('hMsg').textContent = h.p ? '已保存住处位置。' : ''; $('homeEdit').open = !S.home?.addr; $('home').showModal(); };
$('homeX').onclick = () => $('home').close();
$('homeWalk').onclick = () => { $('home').close(); const pv = days()[day].items.filter(y => y.n && !y.home).at(-1); startWalk({ to: { ...T.home, home: 1, n: '住处' }, from: (pv || { p: T.airport }).p, fromName: pv ? pv.n : '机场' }); };
$('homeTaxi').onclick = () => {
  const h = home();
  showCard(h.addr ? `${h.name ? esc(h.name) + '<br>' : ''}${esc(h.addr)}` : '홍대입구역', '이 주소로 가 주세요.', h.addr ? '请送我到这个地址' : '请送我到弘大入口站（住处地址填好后这里会换成住处地址）');
};
$('hHere').onclick = () => {
  $('hMsg').textContent = '正在定位…';
  navigator.geolocation?.getCurrentPosition(pos => {
    S.home = { ...(S.home || {}), p: [+pos.coords.latitude.toFixed(5), +pos.coords.longitude.toFixed(5)] }; save();
    $('hMsg').textContent = `已用当前位置定位（精度约 ${Math.round(pos.coords.accuracy)} 米）。`;
  }, () => { $('hMsg').textContent = '拿不到定位，请在浏览器设置里允许定位。'; }, { enableHighAccuracy: true, timeout: 15000 });
};
$('hSave').onclick = () => {
  const n = $('hName').value.trim(), a = $('hAddr').value.trim();
  S.home = { ...(S.home || {}), name: n, addr: a }; if (!n && !a && !S.home.p) S.home = null; save(); homeInfo(); $('homeEdit').open = false;
};

/* ---------- 韩语卡片 ---------- */
function showCard(ko, sub, zh) {
  const c = $('card');
  c.innerHTML = `<div class="ko">${ko}</div>${sub ? `<div class="ko2">${esc(sub)}</div>` : ''}<p>${esc(zh || '')}</p><button id="cardX">关闭</button>`;
  const back = ['home', 'ko'].find(id => $(id).open); if (back) $(back).close();
  c.hidden = false; $('cardX').onclick = () => { c.hidden = true; if (back) $(back).showModal(); };
}
$('koList').innerHTML = Object.entries(window.PHRASES || {}).map(([g, list]) => `<h3>${esc(g)}</h3>` +
  list.map(([zh, ko], i) => `<button class="phr" data-g="${esc(g)}" data-i="${i}"><span>${esc(zh)}</span><small>${esc(ko)}</small></button>`).join('')).join('');
$('koList').onclick = e => { const b = e.target.closest('.phr'); if (!b) return; const [zh, ko] = PHRASES[b.dataset.g][+b.dataset.i]; showCard(esc(ko), '', zh); };
$('koBtn').onclick = () => $('ko').showModal();
$('koX').onclick = () => $('ko').close();

/* ---------- 天气 ---------- */
let WX = null;
const WMO = c => c === 0 ? '晴' : c <= 2 ? '晴转多云' : c === 3 ? '阴' : c <= 48 ? '有雾' : c <= 57 ? '毛毛雨' : c <= 67 ? '雨' : c <= 77 ? '雪' : c <= 82 ? '阵雨' : c <= 86 ? '阵雪' : '雷雨';
const ymd = t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
function wxLine(t) {
  const d = WX?.daily, i = d ? d.time.indexOf(ymd(t)) : -1;
  if (i < 0) return '<span class="mut">天气：出发前约 16 天开始有预报。1 月首尔平均最高约 1.5°C，最低约零下 6°C。</span>';
  const hi = Math.round(d.temperature_2m_max[i]), lo = Math.round(d.temperature_2m_min[i]), fl = Math.round(d.apparent_temperature_min[i]);
  const pp = d.precipitation_probability_max[i], sn = d.snowfall_sum[i], tips = [];
  if (hi <= -3 || fl <= -12) tips.push('特别冷，多安排室内，帽子手套都带上');
  if (sn > 0.2) tips.push('可能下雪，穿防滑鞋');
  else if (pp >= 50) tips.push('带伞');
  return `<b>${WMO(d.weather_code[i])} ${lo}° ~ ${hi}°C</b> · 体感最低 ${fl}° · 降水概率 ${pp ?? 0}%${tips.length ? `<br><span class="hot">${tips.join('；')}</span>` : ''}`;
}
async function loadWx() {
  try {
    if (S.wx && Date.now() - S.wx.at < 3 * 3600e3) { WX = S.wx.data; } else {
      const u = 'https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_min,precipitation_probability_max,snowfall_sum&timezone=Asia%2FSeoul&forecast_days=16';
      WX = await (await fetch(u)).json(); S.wx = { at: Date.now(), data: WX }; save();
    }
    const el = $('wx'); if (el) el.innerHTML = wxLine(date(day));
  } catch {}
}

/* ---------- 启动 ---------- */
Promise.all([fetch('data/rides.json').then(r => r.json()), fetch('data/legs.json').then(r => r.json())]).then(([a, b]) => {
  RIDES = a; LEGS = b; loadWx();
  const now = new Date(), t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const i = Math.round((t - date(0)) / 864e5);
  show(S.ride ? S.ride.day : i >= 0 && i < days().length ? i : 0);
  if (S.ride?.ph === 'walk') { S.ride = null; save(); }
  if (S.ride) { renderRide(); if (S.ride.ph === 'ride') runRide(); }
  else if (S.walk) { if (ready) renderWalk(); else map.once('load', () => setTimeout(renderWalk, 0)); }
}).catch(() => { $('list').innerHTML = '<p class="warn">行程数据没加载出来，请检查网络后刷新。</p>'; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
