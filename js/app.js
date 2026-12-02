/* Rumbo · versión web con mapa real (Leaflet) y GPS del navegador */
(() => {
"use strict";
const CFG = window.RUMBO_CONFIG;
const $ = id => document.getElementById(id);

/* ---------- Categorías e iconos ---------- */
const ICONS = {
  historia:   "M4 20h16M5.5 17h13M7 10v7M10.3 10v7M13.7 10v7M17 10v7M3.5 10 12 4l8.5 6z",
  gastronomia:"M7 3v8M5 3v4.5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2.2 1.6-3 4.5-3 8h3",
  curiosos:   "M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.8 10.6c.7.7 1.3 1.6 1.3 2.4h5c0-.8.6-1.7 1.3-2.4A6 6 0 0 0 12 3z",
  fauna:      "M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7.5-7.5",
  geografia:  "M2.5 19.5 9 8.5l4 6.2 2.2-3.2 6.3 8z",
  sociologia: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.3a3 3 0 0 1 0 5.4M18 14.2c1.8.8 3 2.8 3 5.8",
  leyendas:   "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"
};
const CATS = [
  {id:"historia",name:"Historia"},{id:"gastronomia",name:"Gastronomía"},{id:"curiosos",name:"Datos curiosos"},
  {id:"fauna",name:"Fauna y flora"},{id:"geografia",name:"Geografía"},{id:"sociologia",name:"Sociología"},{id:"leyendas",name:"Leyendas urbanas"}
];
const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
const icoSvg = (id, s = 12) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const TOWNS = [
  ["Granada",37.1773,-3.5986],["Albolote",37.2300,-3.6560],["Iznalloz",37.3930,-3.5270],["Campillo de Arenas",37.5560,-3.6340],
  ["Jaén",37.7796,-3.7849],["Mengíbar",37.9690,-3.8090],["Bailén",38.0950,-3.7770],["La Carolina",38.2760,-3.6160],
  ["Santa Elena",38.3420,-3.5380],["Almuradiel",38.5110,-3.4960],["Santa Cruz de Mudela",38.6430,-3.4650],["Valdepeñas",38.7620,-3.3850],
  ["Manzanares",38.9990,-3.3700],["Villarta de San Juan",39.2380,-3.4270],["Puerto Lápice",39.3250,-3.4800],["Madridejos",39.4680,-3.5320],
  ["Tembleque",39.6950,-3.5040],["La Guardia",39.7900,-3.4770],["Ocaña",39.9570,-3.4990],["Aranjuez",40.0330,-3.6020],
  ["Valdemoro",40.1900,-3.6750],["Úbeda",38.0130,-3.3700],["Baeza",37.9930,-3.4700],["Linares",38.0950,-3.6360],["Andújar",38.0390,-4.0510],["Ciudad Real",38.9850,-3.9270],["Daimiel",39.0700,-3.6130],["Consuegra",39.4620,-3.6080],["Alcázar de San Juan",39.3900,-3.2080],["Toledo",39.8628,-4.0273],["Alcalá la Real",37.4600,-3.9230],["Guadix",37.3000,-3.1360],["Martos",37.7200,-3.9700],["Pinto",40.2410,-3.6990],["Getafe",40.3050,-3.7320],["Madrid",40.4168,-3.7038]
];

/* ---------- Proyección local en km (válida para esta zona) ---------- */
const LAT0 = 38.8, LON0 = -3.6, KX = 111.32 * Math.cos(LAT0 * Math.PI / 180), KY = 110.57;
const proj = (la, lo) => [(lo - LON0) * KX, (LAT0 - la) * KY];

function smooth(pts, n = 8) { // Catmull-Rom sobre [lat,lon]
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => .5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/* ---------- Estado ---------- */
const S = {
  mode: "sim", km: 0, playing: false, speed: 60, follow: true, active: null,
  seen: new Set(), on: new Set(CATS.map(c => c.id)), tab: "next", autoPause: false,
  gps: null, onRoute: true, tripStart: Date.now()
};
const store = {
  get(k, d) { try { const v = localStorage.getItem("rumbo-" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("rumbo-" + k, JSON.stringify(v)); } catch (e) {} }
};
{ const f = store.get("filters", null); if (Array.isArray(f) && f.length) S.on = new Set(f.filter(c => CAT[c])); }

let R = null;        // ruta: {ll, xy, cum, F, total, minutes}
let POIS = [];
let map, tiles, lines = {}, carMarker, accCircle, groups = {}, markers = new Map();

/* ---------- Carga de datos y ruta ---------- */
async function loadJSON(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status); return r.json(); }

async function fetchRoute() {
  const o = CFG.origen, d = CFG.destino;
  const url = CFG.routingUrl.replace("{lon1}", o.lon).replace("{lat1}", o.lat).replace("{lon2}", d.lon).replace("{lat2}", d.lat);
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), CFG.routingTimeoutMs);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    const j = await r.json();
    if (j.code !== "Ok" || !j.routes || !j.routes.length) throw new Error("sin ruta");
    const rt = j.routes[0];
    return { ll: rt.geometry.coordinates.map(([lo, la]) => [la, lo]), km: rt.distance / 1000, min: null, src: "osrm" };
  } finally { clearTimeout(t); }
}

function buildRoute({ ll, km, min, src }) {
  const xy = ll.map(([la, lo]) => proj(la, lo));
  const cum = [0];
  for (let i = 1; i < xy.length; i++) cum.push(cum[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]));
  const geo = cum[cum.length - 1];
  const total = km || geo;
  // perfil de velocidad, escalado a la duración real de la ruta
  const raw = k => k < 6 || k > total - 12 ? 50 : (k > total - 30 ? 90 : (k > 118 && k < 142 ? 90 : 110));
  const STEP = 0.5, tt = [0];
  for (let k = STEP; k <= total + STEP; k += STEP) tt.push(tt[tt.length - 1] + STEP / raw(k - STEP / 2) * 60);
  const rawTotal = tt[Math.min(tt.length - 1, Math.round(total / STEP))];
  const scale = min ? min / rawTotal : 1;
  const minutes = k => { const i = Math.min(tt.length - 2, Math.max(0, Math.floor(k / STEP))); const f = (k - i * STEP) / STEP; return (tt[i] + (tt[i + 1] - tt[i]) * f) * scale; };
  return { ll, xy, cum, F: total / geo, total, minutes, speed: k => Math.round(raw(k) / scale), src, totalMin: minutes(total) };
}

function pointAt(km) {
  const g = Math.max(0, Math.min(R.cum[R.cum.length - 1], km / R.F));
  let lo = 0, hi = R.cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R.cum[m] <= g) lo = m; else hi = m; }
  const t = (g - R.cum[lo]) / ((R.cum[hi] - R.cum[lo]) || 1), a = R.ll[lo], b = R.ll[hi], ax = R.xy[lo], bx = R.xy[hi];
  return { ll: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], ang: Math.atan2(bx[1] - ax[1], bx[0] - ax[0]), i: lo };
}

function snap(x, y) { // punto más cercano de la ruta: {km, off (km)}
  let best = 1e9, bk = 0;
  for (let i = 0; i < R.xy.length - 1; i++) {
    const a = R.xy[i], b = R.xy[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    let t = L ? ((x - a[0]) * dx + (y - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
    if (d < best) { best = d; bk = (R.cum[i] + Math.sqrt(L) * t) * R.F; }
  }
  return { km: bk, off: best };
}

/* ---------- Formatos ---------- */
const fmtClock = ms => new Date(ms).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
const fmtDur = m => { m = Math.round(m); const h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, "0")}` : `${m}`; };
const pkLabel = km => km < CFG.a44FinKm ? `A-44 · km ${Math.round(km)}` : `A-4 · PK ${Math.max(0, Math.round(R.total - km))}`;

/* ---------- Colores desde CSS ---------- */
let C = {};
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; };
function readColors() {
  const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim();
  C = { accent: g("--accent"), casing: g("--route-casing"), done: g("--route-done") };
  if (!map) return;
  if (lines.casing) { lines.casing.setStyle({ color: C.casing }); lines.todo.setStyle({ color: C.accent }); lines.done.setStyle({ color: C.done }); }
  if (accCircle) accCircle.setStyle({ color: C.accent, fillColor: C.accent });
}

/* ---------- Mapa ---------- */
function initMap() {
  map = L.map("map", { zoomControl: false, attributionControl: true, zoomSnap: 0.25 });
  tiles = L.tileLayer(CFG.tiles.url, { attribution: CFG.tiles.attribution, maxZoom: CFG.tiles.maxZoom, className: "tiles" }).addTo(map);
  readColors();
  lines.casing = L.polyline(R.ll, { color: C.casing, weight: 11, opacity: 1, interactive: false }).addTo(map);
  lines.todo = L.polyline(R.ll, { color: C.accent, weight: 6, opacity: 1, interactive: false }).addTo(map);
  lines.done = L.polyline([], { color: C.done, weight: 6, opacity: 1, interactive: false }).addTo(map);

  CATS.forEach(c => { groups[c.id] = L.layerGroup(); if (S.on.has(c.id)) groups[c.id].addTo(map); });
  POIS.forEach(p => {
    const m = L.marker([p.lat, p.lon], {
      icon: L.divIcon({ className: "poi-icon", html: `<div class="poi-pin" style="--cc:var(--c-${p.categoria})">${icoSvg(p.categoria, 14)}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] }),
      title: p.titulo, alt: p.titulo, keyboard: true, riseOnHover: true
    });
    m.on("click", () => { openCard(p, false); });
    m.addTo(groups[p.categoria]); markers.set(p.id, m);
  });

  carMarker = L.marker(R.ll[0], {
    icon: L.divIcon({ className: "", html: `<div class="car" id="car"><div class="car-in"><svg id="carArrow" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 4.5 20.3l.7.7L12 18l6.8 3 .7-.7z"/></svg></div></div>`, iconSize: [44, 44], iconAnchor: [22, 22] }),
    interactive: false, keyboard: false, zIndexOffset: 1000
  }).addTo(map);

  map.setView(R.ll[0], 12);
  map.on("dragstart", () => setFollow(false));
  new ResizeObserver(() => map.invalidateSize()).observe($("mapwrap"));
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", readColors);
  new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
}

function overview() {
  setFollow(false);
  const ph = $("player").offsetHeight;
  map.fitBounds(lines.casing.getBounds(), { paddingTopLeft: [30, 30], paddingBottomRight: [70, ph + 40] });
}

let lastSplit = -1, lastSplitT = 0;
function drawCar() {
  let ll, ang, off = false;
  if (S.mode === "gps" && S.gps && !S.onRoute) { ll = S.gps.ll; ang = S.gps.heading != null ? (S.gps.heading - 90) * Math.PI / 180 : null; off = true; }
  else { const p = pointAt(S.km); ll = p.ll; ang = p.ang;
    const tn = performance.now(); if (p.i !== lastSplit && (tn - lastSplitT > 150 || lastSplit === -1)) { lastSplit = p.i; lastSplitT = tn; lines.done.setLatLngs(R.ll.slice(0, p.i + 1).concat([ll])); lines.todo.setLatLngs([ll].concat(R.ll.slice(p.i + 1))); } }
  carMarker.setLatLng(ll);
  const el = $("car"); if (el) { el.classList.toggle("off", off); if (ang != null) $("carArrow").style.transform = `rotate(${ang * 180 / Math.PI + 90}deg)`; }
  if (S.follow) {
    const z = map.getZoom(), shift = S.active ? Math.min(140, map.getSize().y * 0.18) : 0;
    const c = map.unproject(map.project(ll, z).subtract([0, shift]), z);
    const cur = map.getCenter(); if (Math.abs(cur.lat - c.lat) > 1e-6 || Math.abs(cur.lng - c.lng) > 1e-6) map.setView(c, z, { animate: false });
  }
}

/* ---------- Bucle de simulación ---------- */
let last = performance.now(), hudT = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (S.mode === "sim" && S.playing) {
    S.km = Math.min(R.total, S.km + R.speed(S.km) / 3600 * dt * S.speed);
    if (S.km >= R.total) { S.playing = false; setPlayIcon(); wake(); }
    checkTriggers();
  }
  drawCar();
  if (now - hudT > 250) { hudT = now; updateHud(); }
  requestAnimationFrame(frame);
}

/* ---------- Disparadores ---------- */
function checkTriggers() {
  let cand;
  if (S.mode === "gps" && S.gps && !S.onRoute) {
    const [x, y] = proj(S.gps.ll[0], S.gps.ll[1]);
    cand = POIS.filter(p => S.on.has(p.categoria) && !S.seen.has(p.id) && Math.hypot(p.xy[0] - x, p.xy[1] - y) <= CFG.radioFueraRutaKm);
  } else {
    cand = POIS.filter(p => S.on.has(p.categoria) && !S.seen.has(p.id) && S.km >= p.km - CFG.avisoAntesKm && S.km <= p.km + 25);
  }
  if (!cand.length) return;
  cand.forEach(p => { S.seen.add(p.id); markerState(p); });
  const p = cand[cand.length - 1];
  openCard(p, true);
  if ($("narrate").checked) cand.forEach(q => speak(q, true));
  if (S.autoPause && S.mode === "sim") { S.playing = false; setPlayIcon(); }
  renderList();
}

function markerState(p) {
  const el = markers.get(p.id)?.getElement()?.firstElementChild; if (!el) return;
  el.classList.toggle("seen", S.seen.has(p.id)); el.classList.toggle("active", S.active === p);
}

/* ---------- Ficha y voz ---------- */
const card = $("card"), speakBtn = $("speakBtn");
function distText(p) {
  const ahead = p.km - S.km;
  const a = Math.abs(ahead) < 1.5 ? "Aquí" : (ahead > 0 ? `En ${Math.round(ahead)} km` : `Hace ${Math.round(-ahead)} km`);
  return a + (p.off < 3 ? "" : ` · a ${Math.round(p.off * R.F)} km`);
}
function openCard(p, auto) {
  const prev = S.active; S.active = p; if (prev) markerState(prev); markerState(p);
  card.style.setProperty("--cc", `var(--c-${p.categoria})`);
  $("cardCat").innerHTML = `<span class="ico">${icoSvg(p.categoria, 13)}</span>${CAT[p.categoria].name}`;
  $("cardTitle").textContent = p.titulo; $("cardPlace").textContent = p.lugar; $("cardText").textContent = p.texto;
  $("cardMeta").textContent = distText(p);
  card.classList.remove("hide");
  if (!auto) stopSpeech();
}
function closeCard() { const p = S.active; S.active = null; if (p) markerState(p); card.classList.add("hide"); stopSpeech(); }
$("cardX").onclick = closeCard;
$("locBtn").onclick = () => { if (!S.active) return; setFollow(false); map.setView([S.active.lat, S.active.lon], Math.max(map.getZoom(), 13)); };

const hasTTS = "speechSynthesis" in window;
if (!hasTTS) { speakBtn.hidden = true; $("narrate").closest(".opt").hidden = true; }
function spanishVoice() { return speechSynthesis.getVoices().find(v => /^es[-_]ES/i.test(v.lang)) || speechSynthesis.getVoices().find(v => /^es/i.test(v.lang)); }
function speak(p, queue) {
  if (!hasTTS) return;
  if (!queue) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(`${CAT[p.categoria].name}. ${p.titulo}. ${p.texto}`);
  u.lang = "es-ES"; const v = spanishVoice(); if (v) u.voice = v;
  u.onend = () => { if (!speechSynthesis.speaking) speakBtn.lastElementChild.textContent = "Escuchar"; };
  speechSynthesis.speak(u); speakBtn.lastElementChild.textContent = "Detener";
}
function stopSpeech() { if (hasTTS) speechSynthesis.cancel(); speakBtn.lastElementChild.textContent = "Escuchar"; }
speakBtn.onclick = () => { if (!S.active) return; if (speechSynthesis.speaking) stopSpeech(); else speak(S.active, false); };

/* ---------- Panel: filtros y lista ---------- */
const chips = $("chips"), list = $("list");
function renderChips() {
  chips.innerHTML = CATS.map(c => `<button class="chip" type="button" data-c="${c.id}" aria-pressed="${S.on.has(c.id)}" style="--cc:var(--c-${c.id})"><span class="ico">${icoSvg(c.id, 11)}</span>${c.name}<span class="n">${POIS.filter(p => p.categoria === c.id).length}</span></button>`).join("");
}
function applyFilters() {
  CATS.forEach(c => { if (S.on.has(c.id)) groups[c.id].addTo(map); else groups[c.id].remove(); });
  if (S.active && !S.on.has(S.active.categoria)) closeCard();
  store.set("filters", [...S.on]); renderChips(); renderList();
  setTimeout(() => POIS.forEach(markerState), 0);
}
chips.onclick = e => { const b = e.target.closest(".chip"); if (!b) return; const c = b.dataset.c; S.on.has(c) ? S.on.delete(c) : S.on.add(c); applyFilters(); };
$("allBtn").onclick = () => { S.on = new Set(CATS.map(c => c.id)); applyFilters(); };

function renderList() {
  const vis = POIS.filter(p => S.on.has(p.categoria));
  const arr = S.tab === "next" ? vis.filter(p => !S.seen.has(p.id) && p.km > S.km - CFG.avisoAntesKm) : vis.filter(p => S.seen.has(p.id)).reverse();
  $("seenN").textContent = vis.filter(p => S.seen.has(p.id)).length;
  if (!arr.length) { list.innerHTML = `<li class="empty">${S.tab === "next" ? "No quedan puntos por delante con estos filtros." : "Aún no has descubierto ningún punto. Pulsa ▶ o activa «Mi ubicación»."}</li>`; return; }
  list.innerHTML = arr.slice(0, S.tab === "next" ? 15 : 80).map(p => {
    const ahead = p.km - S.km;
    const d = ahead > 1 ? Math.round(ahead) + " km" : (S.tab === "next" ? "ahora" : "km " + Math.round(p.km));
    return `<li><button class="item" type="button" data-id="${p.id}" style="--cc:var(--c-${p.categoria})"><span class="ico">${icoSvg(p.categoria, 14)}</span><span style="min-width:0"><div class="item-t">${esc(p.titulo)}</div><div class="item-s">${CAT[p.categoria].name} · ${esc(p.lugar)}</div></span><span class="item-d">${d}</span></button></li>`;
  }).join("");
}
list.onclick = e => { const b = e.target.closest(".item"); if (!b) return; const p = POIS.find(q => q.id == b.dataset.id); openCard(p, false); setFollow(false); map.setView([p.lat, p.lon], Math.max(map.getZoom(), 12)); };
function setTab(t) { S.tab = t; $("tabNext").setAttribute("aria-selected", t === "next"); $("tabSeen").setAttribute("aria-selected", t === "seen"); renderList(); }
$("tabNext").onclick = () => setTab("next"); $("tabSeen").onclick = () => setTab("seen");

/* ---------- HUD ---------- */
function where() {
  const ll = S.mode === "gps" && S.gps && !S.onRoute ? S.gps.ll : pointAt(S.km).ll;
  const [x, y] = proj(ll[0], ll[1]); let best = null, bd = 1e9;
  TOWNS.forEach(t => { const [tx, ty] = proj(t[1], t[2]); const d = Math.hypot(tx - x, ty - y); if (d < bd) { bd = d; best = t[0]; } });
  if (S.mode === "sim" && S.km >= R.total - 0.5) return "Has llegado a Madrid";
  return bd < 5 ? best : `Cerca de ${best}`;
}
let lastListKm = -99;
function updateHud() {
  $("sDone").textContent = Math.round(S.km) + " km";
  $("sLeft").textContent = Math.round(R.total - S.km) + " km";
  let speed = 0, eta, clock;
  if (S.mode === "sim") {
    speed = S.playing && S.km < R.total ? R.speed(S.km) : 0;
    eta = S.tripStart + R.totalMin * 60000; clock = S.tripStart + R.minutes(S.km) * 60000;
  } else {
    speed = S.gps && S.gps.speed != null ? Math.round(S.gps.speed * 3.6) : 0;
    clock = Date.now(); eta = Date.now() + (R.totalMin - R.minutes(S.km)) * 60000;
  }
  $("sSpeed").textContent = speed + " km/h"; $("sEta").textContent = fmtClock(eta);
  $("where").textContent = where();
  const offRoute = S.mode === "gps" && S.gps && !S.onRoute;
  $("pk").textContent = (offRoute ? "Fuera de ruta" : pkLabel(S.km)) + " · " + fmtClock(clock);
  if (document.activeElement !== $("scrub")) $("scrub").value = Math.round(S.km / R.total * 1000);
  if (Math.abs(S.km - lastListKm) > 1) { lastListKm = S.km; renderList(); }
  if (S.active) $("cardMeta").textContent = distText(S.active);
}

/* ---------- Simulación ---------- */
const playBtn = $("playBtn");
function setPlayIcon() {
  playBtn.innerHTML = S.playing
    ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>'
    : '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
  playBtn.setAttribute("aria-label", S.playing ? "Pausar viaje" : (R && S.km >= R.total ? "Repetir viaje" : "Iniciar viaje"));
}
playBtn.onclick = () => {
  if (S.km >= R.total) resetTrip();
  if (S.km === 0 && !S.playing) S.tripStart = Date.now();
  S.playing = !S.playing; if (S.playing) setFollow(true);
  setPlayIcon(); wake();
};
$("scrub").oninput = e => {
  S.km = e.target.value / 1000 * R.total;
  POIS.forEach(p => { if (p.km - CFG.avisoAntesKm > S.km) { S.seen.delete(p.id); markerState(p); } });
  checkTriggers(); setFollow(true); updateHud(); renderList();
};
$("speed").onchange = e => { S.speed = +e.target.value; };
$("autoPause").onchange = e => { S.autoPause = e.target.checked; };
function resetTrip() { S.km = 0; S.seen.clear(); POIS.forEach(markerState); closeCard(); lastSplit = -1; updateHud(); renderList(); }

/* ---------- GPS real ---------- */
let watchId = null;
function gpsStatus(cls, txt) { $("gpsDot").className = "gps-dot " + cls; $("gpsText").textContent = txt; }
function banner(txt) { const b = $("banner"); b.hidden = !txt; if (txt) b.textContent = txt; }
function setMode(m) {
  if (m === S.mode) return;
  S.mode = m;
  $("modeSim").setAttribute("aria-pressed", m === "sim"); $("modeGps").setAttribute("aria-pressed", m === "gps");
  $("player").classList.toggle("gps", m === "gps");
  if (m === "gps") {
    S.playing = false; setPlayIcon(); S.seen.clear(); POIS.forEach(markerState); closeCard();
    startGps();
  } else {
    stopGps(); banner(""); S.onRoute = true; S.gps = null; if (accCircle) { accCircle.remove(); accCircle = null; }
  }
  setFollow(true); lastSplit = -1; wake(); renderList(); updateHud();
}
$("modeSim").onclick = () => setMode("sim");
$("modeGps").onclick = () => setMode("gps");

function startGps() {
  if (!("geolocation" in navigator)) { gpsStatus("err", "Este navegador no ofrece ubicación."); return; }
  if (!window.isSecureContext) { gpsStatus("err", "La ubicación solo funciona con HTTPS."); return; }
  gpsStatus("wait", "Esperando señal GPS…");
  watchId = navigator.geolocation.watchPosition(onFix, onGpsError, { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 });
}
function stopGps() { if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; }
function onFix(pos) {
  const c = pos.coords, ll = [c.latitude, c.longitude];
  S.gps = { ll, speed: c.speed, heading: Number.isFinite(c.heading) ? c.heading : null, acc: c.accuracy };
  const [x, y] = proj(ll[0], ll[1]); const s = snap(x, y);
  S.onRoute = s.off <= CFG.maxDesvioRutaKm;
  if (S.onRoute) { S.km = s.km; banner(""); }
  else banner(`Estás a ${Math.round(s.off)} km de la ruta. Te muestro los puntos cercanos.`);
  if (!accCircle) accCircle = L.circle(ll, { radius: c.accuracy, color: C.accent, fillColor: C.accent, fillOpacity: .1, weight: 1, interactive: false }).addTo(map);
  else accCircle.setLatLng(ll).setRadius(c.accuracy);
  gpsStatus("ok", `GPS activo · precisión ${Math.round(c.accuracy)} m`);
  checkTriggers(); updateHud();
}
function onGpsError(err) {
  if (err.code === 1) { gpsStatus("err", "Permiso de ubicación denegado. Actívalo en los ajustes del navegador."); }
  else if (err.code === 2) gpsStatus("err", "No se puede obtener la posición ahora mismo.");
  else gpsStatus("wait", "Buscando señal GPS…");
}

/* ---------- Pantalla encendida ---------- */
let wakeLock = null;
async function wake() {
  const want = $("wake").checked && (S.playing || S.mode === "gps") && document.visibilityState === "visible";
  if (want && !wakeLock && "wakeLock" in navigator) {
    try { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); } catch (e) {}
  } else if (!want && wakeLock) { try { await wakeLock.release(); } catch (e) {} wakeLock = null; }
}
document.addEventListener("visibilitychange", wake);
$("wake").checked = store.get("wake", true);
$("wake").onchange = e => { store.set("wake", e.target.checked); wake(); };
$("narrate").checked = store.get("narrate", false);
$("narrate").onchange = e => { store.set("narrate", e.target.checked); if (!e.target.checked) stopSpeech(); };

/* ---------- Controles del mapa ---------- */
const followBtn = $("followBtn");
function setFollow(v) { S.follow = v; followBtn.setAttribute("aria-pressed", v); }
followBtn.onclick = () => { setFollow(!S.follow); if (S.follow && map.getZoom() < 11) map.setZoom(13); };
$("overBtn").onclick = overview;
$("zin").onclick = () => map.zoomIn(); $("zout").onclick = () => map.zoomOut();
window.addEventListener("keydown", e => {
  if (e.target.matches("input,select,textarea")) return;
  if (e.code === "Space" && S.mode === "sim") { e.preventDefault(); playBtn.click(); }
  if (e.key === "Escape") { closeCard(); closeQr(); }
});

/* ---------- Búsqueda ---------- */
$("search").onsubmit = e => {
  e.preventDefault();
  const raw = $("dest").value.trim(), v = raw.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""), msg = $("msg");
  if (v.includes("madrid")) { msg.hidden = true; S.playing = false; setPlayIcon(); resetTrip(); overview(); setTimeout(() => { setFollow(true); map.setZoom(12); }, 1600); }
  else { msg.hidden = false; msg.textContent = raw ? `Por ahora solo está disponible la ruta Granada → Madrid. «${raw}» llegará en una próxima versión.` : "Escribe un destino, por ejemplo Madrid."; }
};

/* ---------- QR y compartir ---------- */
const qrModal = $("qrModal");
function pageUrl() { return location.href.split("#")[0]; }
function closeQr() { qrModal.hidden = true; }
$("qrBtn").onclick = () => {
  const url = pageUrl(); $("qrUrl").value = url;
  if (typeof qrcode === "function") { const q = qrcode(0, "M"); q.addData(url); q.make(); $("qrBox").innerHTML = q.createSvgTag(4, 0); }
  else $("qrBox").innerHTML = '<p style="color:#333">No se ha podido generar el código QR.</p>';
  $("shareBtn").hidden = !navigator.share;
  qrModal.hidden = false; $("qrClose").focus();
};
$("qrClose").onclick = closeQr;
qrModal.onclick = e => { if (e.target === qrModal) closeQr(); };
$("shareBtn").onclick = () => navigator.share({ title: document.title, url: pageUrl() }).catch(() => {});
$("copyBtn").onclick = () => {
  const i = $("qrUrl"), done = () => { $("copyBtn").textContent = "Copiado"; setTimeout(() => $("copyBtn").textContent = "Copiar", 1600); };
  if (navigator.clipboard) navigator.clipboard.writeText(i.value).then(done).catch(() => i.select()); else i.select();
};

/* ---------- Arranque ---------- */
async function boot() {
  setPlayIcon(); renderChips();
  let pois, fallback;
  try { [pois, fallback] = await Promise.all([loadJSON("data/pois.json"), loadJSON("data/ruta-respaldo.json")]); }
  catch (e) { $("loading").textContent = "No se han podido cargar los datos. Abre la web desde un servidor (no con doble clic en el archivo)."; return; }
  let route;
  try { route = await fetchRoute(); }
  catch (e) { route = { ll: smooth(fallback.puntos), km: fallback.distancia_km, min: fallback.duracion_min, src: "respaldo" }; }
  R = buildRoute(route);
  $("routeSrc").textContent = R.src === "osrm" ? "por Jaén, Despeñaperros y La Mancha" : "por Jaén, Despeñaperros y La Mancha (trazado aproximado)";
  $("sumTime").innerHTML = `${fmtDur(R.totalMin)} <small>${R.totalMin >= 60 ? "min · " : "min · "}${Math.round(R.total)} km</small>`;

  POIS = pois.map((p, i) => { const xy = proj(p.lat, p.lon); const s = snap(xy[0], xy[1]); return { ...p, id: i, xy, km: s.km, off: s.off }; })
             .sort((a, b) => a.km - b.km);
  renderChips();
  initMap();
  $("loading").hidden = true;
  updateHud(); renderList();
  checkTriggers();
  requestAnimationFrame(frame);
}
boot();

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
})();
