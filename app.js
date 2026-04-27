/* ============================================================
   SOLIMCOT – app.js
   Control de Herramientas · Lógica principal
============================================================ */

'use strict';

/* ── ESTADO GLOBAL ──────────────────────────────────────────── */
let state = {
  herramientas: [],   // { id, nombre, categoria, cantidad, desc }
  obras: [],          // { id, nombre, responsable, estado, ubicacion, desc }
  asignaciones: [],   // { id, herrId, obraId, cantidad, fecha, notas }
};

let _confirmResolve = null;

/* ── PERSISTENCIA (localStorage) ───────────────────────────── */
function saveState() {
  localStorage.setItem('solimcot_v1', JSON.stringify(state));
}

function loadState() {
  try {
    const raw = localStorage.getItem('solimcot_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      state = { herramientas: [], obras: [], asignaciones: [], ...parsed };
    }
  } catch (e) {
    console.warn('No se pudo cargar el estado:', e);
  }
}

/* ── UTILIDADES ─────────────────────────────────────────────── */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function getHerr(id) {
  return state.herramientas.find(h => h.id === id);
}

function getObra(id) {
  return state.obras.find(o => o.id === id);
}

/** Total de unidades de una herramienta asignadas a obras activas/pausadas */
function unidadesEnUso(herrId) {
  return state.asignaciones
    .filter(a => a.herrId === herrId)
    .reduce((s, a) => s + a.cantidad, 0);
}

/** Disponibles = total − en uso */
function unidadesDisp(herrId) {
  const h = getHerr(herrId);
  if (!h) return 0;
  return Math.max(0, h.cantidad - unidadesEnUso(herrId));
}

/** Total de herramientas (unidades) asignadas a una obra */
function herrsEnObra(obraId) {
  return state.asignaciones.filter(a => a.obraId === obraId);
}

function totalUnidadesEnObra(obraId) {
  return herrsEnObra(obraId).reduce((s, a) => s + a.cantidad, 0);
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function fmtDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function capFirst(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

/* ── RELOJ ──────────────────────────────────────────────────── */
function startClock() {
  const el = document.getElementById('clock');
  function tick() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    el.textContent = `${hh}:${mm}:${ss}`;
  }
  tick();
  setInterval(tick, 1000);
}

/* ── NAVEGACIÓN ─────────────────────────────────────────────── */
const PAGE_TITLES = {
  dashboard: 'Dashboard',
  herramientas: 'Herramientas',
  obras: 'Obras / Proyectos',
  asignaciones: 'Asignaciones',
};

function navigate(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  document.getElementById('page' + capFirst(page)).classList.add('active');
  document.querySelector(`.nav-item[data-page="${page}"]`).classList.add('active');
  document.getElementById('topbarTitle').textContent = PAGE_TITLES[page] || page;

  closeSidebar();
  renderPage(page);
}

function renderPage(page) {
  if (page === 'dashboard') renderDashboard();
  if (page === 'herramientas') renderHerramientas();
  if (page === 'obras') renderObras();
  if (page === 'asignaciones') renderAsignaciones();
}

/* ── SIDEBAR MÓVIL ──────────────────────────────────────────── */
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('overlay').classList.toggle('show');
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('overlay').classList.remove('show');
}

/* ── MODALES ────────────────────────────────────────────────── */
function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

function closeModalBg(e, id) {
  if (e.target === e.currentTarget) closeModal(id);
}

/* ── TOASTS ─────────────────────────────────────────────────── */
const TOAST_ICONS = {
  ok: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="4 10 8 14 16 6"/></svg>`,
  err: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="5" y1="5" x2="15" y2="15"/><line x1="15" y1="5" x2="5" y2="15"/></svg>`,
  info: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="8"/><line x1="10" y1="9" x2="10" y2="14"/><circle cx="10" cy="6.5" r=".5" fill="currentColor"/></svg>`,
};

function toast(msg, type = 'ok') {
  const wrap = document.getElementById('toasts');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `${TOAST_ICONS[type] || TOAST_ICONS.info}<span>${msg}</span>`;
  wrap.appendChild(t);
  setTimeout(() => {
    t.classList.add('out');
    setTimeout(() => t.remove(), 250);
  }, 3200);
}

/* ── CONFIRM DIALOG ─────────────────────────────────────────── */
function confirm(msg) {
  document.getElementById('confirmMsg').textContent = msg;
  document.getElementById('confirmBg').classList.remove('hidden');
  return new Promise(res => { _confirmResolve = res; });
}

function resolveConfirm(val) {
  document.getElementById('confirmBg').classList.add('hidden');
  if (_confirmResolve) { _confirmResolve(val); _confirmResolve = null; }
}

/* ── ERROR HELPERS ──────────────────────────────────────────── */
function showErr(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.classList.add('show');
}

function clearErr(id) {
  const el = document.getElementById(id);
  el.textContent = '';
  el.classList.remove('show');
}

/* ── SIDEBAR STATS ──────────────────────────────────────────── */
function updateSidebarStats() {
  const total = state.herramientas.reduce((s, h) => s + h.cantidad, 0);
  const enUso = state.herramientas.reduce((s, h) => s + unidadesEnUso(h.id), 0);
  const disp = total - enUso;
  const pct = total > 0 ? Math.round((disp / total) * 100) : 0;

  document.getElementById('sidebarAvailBar').style.width = pct + '%';
  document.getElementById('sidebarAvailPct').textContent = pct + '%';

  document.getElementById('navCountHerr').textContent = state.herramientas.length;
  document.getElementById('navCountObras').textContent = state.obras.filter(o => o.estado === 'activa').length;
  document.getElementById('navCountAsig').textContent = state.asignaciones.length;
}

/* ═══════════════════════════════════════════════════════════
   DASHBOARD
═══════════════════════════════════════════════════════════ */
function renderDashboard() {
  const totalTipos = state.herramientas.length;
  const totalDisp = state.herramientas.reduce((s, h) => s + unidadesDisp(h.id), 0);
  const totalEnUso = state.herramientas.reduce((s, h) => s + unidadesEnUso(h.id), 0);
  const obrasActivas = state.obras.filter(o => o.estado === 'activa').length;

  document.getElementById('kpiTotalItems').textContent = totalTipos;
  document.getElementById('kpiDisponibles').textContent = totalDisp;
  document.getElementById('kpiEnUso').textContent = totalEnUso;
  document.getElementById('kpiObrasActivas').textContent = obrasActivas;

  // Estado del inventario
  const invEl = document.getElementById('dashInventarioList');
  if (!state.herramientas.length) {
    invEl.innerHTML = `<div class="empty-map">No hay herramientas registradas.</div>`;
  } else {
    const sorted = [...state.herramientas].sort((a, b) => {
      const pa = unidadesDisp(a.id) / a.cantidad;
      const pb = unidadesDisp(b.id) / b.cantidad;
      return pa - pb;
    });
    invEl.innerHTML = sorted.map(h => {
      const disp = unidadesDisp(h.id);
      const pct = h.cantidad > 0 ? Math.round((disp / h.cantidad) * 100) : 0;
      const color = pct === 0 ? 'var(--red)' : pct < 40 ? 'var(--amber)' : 'var(--green)';
      return `
        <div class="dl-item">
          <div class="dl-icon" style="background:${color}18">
            <svg viewBox="0 0 16 16" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" width="14" height="14">
              <path d="M10.5 4.5a1 1 0 0 0 0 1l1.2 1.2a1 1 0 0 0 1 0l.6-.6a4 4 0 0 1-5.3 5.3l-5.3 5.3a1.7 1.7 0 0 1-2.4-2.4l5.3-5.3a4 4 0 0 1 5.3-5.3l-.6.6z"/>
            </svg>
          </div>
          <div>
            <div class="dl-name">${h.nombre}</div>
            <div class="dl-sub">${capFirst(h.categoria)}</div>
          </div>
          <div class="dl-right">
            <div class="dl-val" style="color:${color}">${disp}/${h.cantidad}</div>
            <div class="mini-bar"><div class="mini-fill" style="width:${pct}%;background:${color}"></div></div>
          </div>
        </div>`;
    }).join('');
  }

  // Herramientas por obra
  const obrasEl = document.getElementById('dashObrasList');
  const obrasConHerr = state.obras
    .filter(o => herrsEnObra(o.id).length > 0)
    .sort((a, b) => totalUnidadesEnObra(b.id) - totalUnidadesEnObra(a.id));

  if (!obrasConHerr.length) {
    obrasEl.innerHTML = `<div class="empty-map">No hay asignaciones activas.</div>`;
  } else {
    obrasEl.innerHTML = obrasConHerr.map(o => {
      const total = totalUnidadesEnObra(o.id);
      const tipos = herrsEnObra(o.id).length;
      return `
        <div class="dl-item">
          <div class="dl-icon" style="background:var(--yellow-t)">
            <svg viewBox="0 0 16 16" fill="none" stroke="var(--yellow)" stroke-width="1.6" stroke-linecap="round" width="14" height="14">
              <rect x="1" y="5" width="14" height="9" rx="1"/>
              <path d="M5 5V4a3 3 0 0 1 6 0v1"/>
            </svg>
          </div>
          <div>
            <div class="dl-name">${o.nombre}</div>
            <div class="dl-sub">${tipos} tipo${tipos !== 1 ? 's' : ''}</div>
          </div>
          <div class="dl-right">
            <div class="dl-val">${total}</div>
            <div class="dl-pct">unidades</div>
          </div>
        </div>`;
    }).join('');
  }

  // Mapa de asignaciones
  const mapEl = document.getElementById('dashAsigMap');
  if (!state.asignaciones.length) {
    mapEl.innerHTML = `<div class="empty-map">No hay asignaciones registradas. Empieza asignando una herramienta a una obra.</div>`;
  } else {
    const byObra = {};
    state.asignaciones.forEach(a => {
      if (!byObra[a.obraId]) byObra[a.obraId] = [];
      byObra[a.obraId].push(a);
    });
    mapEl.innerHTML = Object.entries(byObra).map(([obraId, asigs]) => {
      const obra = getObra(obraId);
      if (!obra) return '';
      const tags = asigs.map(a => {
        const h = getHerr(a.herrId);
        return `<span class="am-tag"><span class="am-tag-qty">${a.cantidad}×</span>${h ? h.nombre : 'Desconocida'}</span>`;
      }).join('');
      return `
        <div class="am-row">
          <div class="am-obra">${obra.nombre}<br><span style="font-weight:400;color:var(--muted);font-size:.7rem">${obra.responsable || ''}</span></div>
          <div class="am-tags">${tags}</div>
        </div>`;
    }).join('');
  }

  updateSidebarStats();
}

/* ═══════════════════════════════════════════════════════════
   HERRAMIENTAS
═══════════════════════════════════════════════════════════ */
function renderHerramientas() {
  const search = document.getElementById('searchHerr').value.toLowerCase();
  const cat = document.getElementById('filterCat').value;

  let list = state.herramientas.filter(h => {
    const matchSearch = !search || h.nombre.toLowerCase().includes(search) || (h.desc || '').toLowerCase().includes(search);
    const matchCat = !cat || h.categoria === cat;
    return matchSearch && matchCat;
  });

  const tbody = document.getElementById('tbodyHerr');

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-td">No hay herramientas${search || cat ? ' que coincidan con los filtros' : ' registradas'}.</td></tr>`;
  } else {
    tbody.innerHTML = list.map(h => {
      const enUso = unidadesEnUso(h.id);
      const disp = unidadesDisp(h.id);
      const pct = h.cantidad > 0 ? Math.round((disp / h.cantidad) * 100) : 0;
      const fillColor = pct === 0 ? 'var(--red)' : pct < 40 ? 'var(--amber)' : 'var(--green)';
      const availClass = pct === 0 ? 'avail-zero' : pct < 40 ? 'avail-warn' : 'avail-ok';
      return `
        <tr>
          <td>
            <div style="font-weight:600;color:var(--white)">${h.nombre}</div>
            ${h.desc ? `<div style="font-size:.7rem;color:var(--muted)">${h.desc}</div>` : ''}
          </td>
          <td><span class="badge badge-${h.categoria}">${capFirst(h.categoria)}</span></td>
          <td style="font-family:var(--f-mono)">${h.cantidad}</td>
          <td style="font-family:var(--f-mono)">${enUso}</td>
          <td><span class="${availClass}">${disp}</span></td>
          <td>
            <div class="avail-bar-cell">
              <div class="avail-bar-track">
                <div class="avail-bar-fill" style="width:${pct}%;background:${fillColor}"></div>
              </div>
              <span class="avail-pct">${pct}%</span>
            </div>
          </td>
          <td>
            <div class="action-row">
              <button class="btn-icon edit" title="Editar" onclick="editHerramienta('${h.id}')">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                  <path d="M11.5 2.5a1.41 1.41 0 0 1 2 2L5 13l-3 1 1-3z"/>
                </svg>
              </button>
              <button class="btn-icon del" title="Eliminar" onclick="deleteHerramienta('${h.id}')">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                  <polyline points="2 4 4 4 14 4"/>
                  <path d="M5 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M13 4l-.87 9.14A1 1 0 0 1 11.14 14H4.86a1 1 0 0 1-1-0.86L3 4"/>
                </svg>
              </button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  updateSidebarStats();
}

function openModalHerramienta(reset = true) {
  if (reset) {
    document.getElementById('herrId').value = '';
    document.getElementById('herrNombre').value = '';
    document.getElementById('herrCategoria').value = '';
    document.getElementById('herrCantidad').value = '';
    document.getElementById('herrDesc').value = '';
    document.getElementById('titleModalHerr').textContent = 'Nueva herramienta';
  }
  clearErr('errHerr');
  openModal('modalHerramienta');
}

function editHerramienta(id) {
  const h = getHerr(id);
  if (!h) return;
  document.getElementById('herrId').value = h.id;
  document.getElementById('herrNombre').value = h.nombre;
  document.getElementById('herrCategoria').value = h.categoria;
  document.getElementById('herrCantidad').value = h.cantidad;
  document.getElementById('herrDesc').value = h.desc || '';
  document.getElementById('titleModalHerr').textContent = 'Editar herramienta';
  clearErr('errHerr');
  openModal('modalHerramienta');
}

function saveHerramienta() {
  const id = document.getElementById('herrId').value;
  const nombre = document.getElementById('herrNombre').value.trim();
  const categoria = document.getElementById('herrCategoria').value;
  const cantidad = parseInt(document.getElementById('herrCantidad').value, 10);
  const desc = document.getElementById('herrDesc').value.trim();

  if (!nombre) return showErr('errHerr', 'El nombre es obligatorio.');
  if (!categoria) return showErr('errHerr', 'Selecciona una categoría.');
  if (isNaN(cantidad) || cantidad < 0) return showErr('errHerr', 'Cantidad inválida.');

  // Si editamos, verificar que la nueva cantidad no sea menor que las unidades ya asignadas
  if (id) {
    const enUso = unidadesEnUso(id);
    if (cantidad < enUso) return showErr('errHerr', `No puedes reducir la cantidad por debajo de las unidades ya asignadas (${enUso}).`);
    const idx = state.herramientas.findIndex(h => h.id === id);
    state.herramientas[idx] = { id, nombre, categoria, cantidad, desc };
    toast('Herramienta actualizada');
  } else {
    state.herramientas.push({ id: uid(), nombre, categoria, cantidad, desc });
    toast('Herramienta creada');
  }

  saveState();
  closeModal('modalHerramienta');
  renderHerramientas();
  updateSidebarStats();
}

async function deleteHerramienta(id) {
  const h = getHerr(id);
  if (!h) return;
  const asigs = state.asignaciones.filter(a => a.herrId === id);
  const msg = asigs.length
    ? `¿Eliminar "${h.nombre}"? Esto borrará también sus ${asigs.length} asignación(es).`
    : `¿Eliminar "${h.nombre}"?`;

  const ok = await confirm(msg);
  if (!ok) return;

  state.herramientas = state.herramientas.filter(h => h.id !== id);
  state.asignaciones = state.asignaciones.filter(a => a.herrId !== id);
  saveState();
  toast('Herramienta eliminada', 'info');
  renderHerramientas();
  updateSidebarStats();
}

/* ═══════════════════════════════════════════════════════════
   OBRAS
═══════════════════════════════════════════════════════════ */
function renderObras() {
  const grid = document.getElementById('obrasGrid');

  if (!state.obras.length) {
    grid.innerHTML = `<div style="color:var(--muted);font-size:.85rem;padding:2rem;grid-column:1/-1;text-align:center">No hay obras registradas.</div>`;
    return;
  }

  grid.innerHTML = state.obras.map(o => {
    const asigs = herrsEnObra(o.id);
    const totalUnid = asigs.reduce((s, a) => s + a.cantidad, 0);
    const tipos = asigs.length;
    return `
      <div class="obra-card">
        <div class="obra-card-head">
          <div>
            <div class="obra-name">${o.nombre}</div>
            ${o.responsable ? `<div class="obra-resp">👤 ${o.responsable}</div>` : ''}
          </div>
          <span class="badge badge-${o.estado}">${capFirst(o.estado)}</span>
        </div>
        <div class="obra-card-body">
          ${o.ubicacion ? `
          <div class="obra-field">
            <span class="obra-fl">📍 Lugar</span>
            <span class="obra-fv">${o.ubicacion}</span>
          </div>` : ''}
          ${o.desc ? `
          <div class="obra-field">
            <span class="obra-fl">📋 Notas</span>
            <span class="obra-fv">${o.desc}</span>
          </div>` : ''}
          <div class="obra-stats">
            <div class="obra-stat">
              <div class="obra-stat-val">${tipos}</div>
              <div class="obra-stat-lbl">Tipos</div>
            </div>
            <div class="obra-stat">
              <div class="obra-stat-val">${totalUnid}</div>
              <div class="obra-stat-lbl">Unidades</div>
            </div>
          </div>
        </div>
        <div class="obra-card-foot">
          <button class="btn-icon view" title="Ver herramientas" onclick="verDetalleObra('${o.id}')">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
              <path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5z"/>
              <circle cx="8" cy="8" r="2"/>
            </svg>
          </button>
          <button class="btn-icon edit" title="Editar" onclick="editObra('${o.id}')">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
              <path d="M11.5 2.5a1.41 1.41 0 0 1 2 2L5 13l-3 1 1-3z"/>
            </svg>
          </button>
          <button class="btn-icon del" title="Eliminar" onclick="deleteObra('${o.id}')">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
              <polyline points="2 4 4 4 14 4"/>
              <path d="M5 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M13 4l-.87 9.14A1 1 0 0 1 11.14 14H4.86a1 1 0 0 1-1-0.86L3 4"/>
            </svg>
          </button>
        </div>
      </div>`;
  }).join('');

  updateSidebarStats();
}

function editObra(id) {
  const o = getObra(id);
  if (!o) return;
  document.getElementById('obraId').value = o.id;
  document.getElementById('obraNombre').value = o.nombre;
  document.getElementById('obraResponsable').value = o.responsable || '';
  document.getElementById('obraEstado').value = o.estado;
  document.getElementById('obraUbicacion').value = o.ubicacion || '';
  document.getElementById('obraDesc').value = o.desc || '';
  document.getElementById('titleModalObra').textContent = 'Editar obra';
  clearErr('errObra');
  openModal('modalObra');
}

function saveObra() {
  const id = document.getElementById('obraId').value;
  const nombre = document.getElementById('obraNombre').value.trim();
  const responsable = document.getElementById('obraResponsable').value.trim();
  const estado = document.getElementById('obraEstado').value;
  const ubicacion = document.getElementById('obraUbicacion').value.trim();
  const desc = document.getElementById('obraDesc').value.trim();

  if (!nombre) return showErr('errObra', 'El nombre del proyecto es obligatorio.');

  if (id) {
    const idx = state.obras.findIndex(o => o.id === id);
    state.obras[idx] = { id, nombre, responsable, estado, ubicacion, desc };
    toast('Obra actualizada');
  } else {
    state.obras.push({ id: uid(), nombre, responsable, estado, ubicacion, desc });
    toast('Obra creada');
  }

  saveState();
  closeModal('modalObra');
  renderObras();
  updateSidebarStats();
}

async function deleteObra(id) {
  const o = getObra(id);
  if (!o) return;
  const asigs = herrsEnObra(id);
  const msg = asigs.length
    ? `¿Eliminar "${o.nombre}"? Se borrarán también sus ${asigs.length} asignación(es).`
    : `¿Eliminar la obra "${o.nombre}"?`;

  const ok = await confirm(msg);
  if (!ok) return;

  state.obras = state.obras.filter(o => o.id !== id);
  state.asignaciones = state.asignaciones.filter(a => a.obraId !== id);
  saveState();
  toast('Obra eliminada', 'info');
  renderObras();
  updateSidebarStats();
}

function verDetalleObra(obraId) {
  const obra = getObra(obraId);
  if (!obra) return;
  document.getElementById('titleModalDetalleObra').textContent = obra.nombre;
  const asigs = herrsEnObra(obraId);
  const body = document.getElementById('bodyDetalleObra');

  if (!asigs.length) {
    body.innerHTML = `<div class="detail-empty">Esta obra no tiene herramientas asignadas.</div>`;
  } else {
    body.innerHTML = `<div class="detail-tool-list">` + asigs.map(a => {
      const h = getHerr(a.herrId);
      return `
        <div class="dtl-item">
          <span class="badge badge-${h ? h.categoria : 'otro'} dtl-badge">${h ? capFirst(h.categoria) : '?'}</span>
          <span class="dtl-name">${h ? h.nombre : 'Herramienta no encontrada'}</span>
          <span class="dtl-meta">${fmtDate(a.fecha)}</span>
          ${a.notas ? `<span class="dtl-meta">· ${a.notas}</span>` : ''}
          <span class="dtl-qty">${a.cantidad}</span>
        </div>`;
    }).join('') + `</div>`;
  }

  openModal('modalDetalleObra');
}

/* ═══════════════════════════════════════════════════════════
   ASIGNACIONES
═══════════════════════════════════════════════════════════ */
function populateAsigSelects() {
  const selObra = document.getElementById('asigObra');
  const selHerr = document.getElementById('asigHerramienta');
  const fObra = document.getElementById('filterAsigObra');
  const fHerr = document.getElementById('filterAsigHerr');

  const obras = state.obras.filter(o => o.estado !== 'finalizada');

  selObra.innerHTML = `<option value="">Seleccionar obra…</option>` +
    obras.map(o => `<option value="${o.id}">${o.nombre}</option>`).join('');

  selHerr.innerHTML = `<option value="">Seleccionar herramienta…</option>` +
    state.herramientas.map(h => `<option value="${h.id}">${h.nombre}</option>`).join('');

  fObra.innerHTML = `<option value="">Todas las obras</option>` +
    state.obras.map(o => `<option value="${o.id}">${o.nombre}</option>`).join('');

  fHerr.innerHTML = `<option value="">Todas las herramientas</option>` +
    state.herramientas.map(h => `<option value="${h.id}">${h.nombre}</option>`).join('');
}

function updateAsigAvail() {
  const herrId = document.getElementById('asigHerramienta').value;
  const wrap = document.getElementById('asigAvailWrap');
  const pill = document.getElementById('asigAvailPill');

  if (!herrId) { wrap.style.display = 'none'; return; }

  const h = getHerr(herrId);
  if (!h) { wrap.style.display = 'none'; return; }

  const enUso = unidadesEnUso(herrId);
  const disp = unidadesDisp(herrId);
  const cant = parseInt(document.getElementById('asigCantidad').value, 10) || 0;
  const despues = disp - cant;

  wrap.style.display = 'block';
  const colorDisp = disp === 0 ? 'var(--red)' : disp < h.cantidad * 0.4 ? 'var(--amber)' : 'var(--green)';
  const colorDespues = despues < 0 ? 'var(--red)' : despues === 0 ? 'var(--amber)' : 'var(--green)';

  pill.innerHTML = `
    <div class="ap-item">
      <span class="ap-val" style="color:var(--white)">${h.cantidad}</span>
      <span class="ap-lbl">Total</span>
    </div>
    <div class="ap-item">
      <span class="ap-val" style="color:var(--amber)">${enUso}</span>
      <span class="ap-lbl">En obras</span>
    </div>
    <div class="ap-item">
      <span class="ap-val" style="color:${colorDisp}">${disp}</span>
      <span class="ap-lbl">Disponible</span>
    </div>
    ${cant > 0 ? `
    <div class="ap-item">
      <span class="ap-val" style="color:${colorDespues}">${despues}</span>
      <span class="ap-lbl">Quedarán</span>
    </div>` : ''}
  `;
}

function renderAsignaciones() {
  const fObra = document.getElementById('filterAsigObra').value;
  const fHerr = document.getElementById('filterAsigHerr').value;

  let list = state.asignaciones.filter(a => {
    const matchObra = !fObra || a.obraId === fObra;
    const matchHerr = !fHerr || a.herrId === fHerr;
    return matchObra && matchHerr;
  });

  const tbody = document.getElementById('tbodyAsig');

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-td">No hay asignaciones${fObra || fHerr ? ' que coincidan con los filtros' : ' registradas'}.</td></tr>`;
  } else {
    tbody.innerHTML = list.map(a => {
      const h = getHerr(a.herrId);
      const o = getObra(a.obraId);
      return `
        <tr>
          <td>
            ${h ? `<div style="font-weight:600;color:var(--white)">${h.nombre}</div>
            <span class="badge badge-${h.categoria}" style="margin-top:.2rem">${capFirst(h.categoria)}</span>` : '<span style="color:var(--muted)">Herramienta eliminada</span>'}
          </td>
          <td>
            ${o ? `<div style="font-weight:600;color:var(--white)">${o.nombre}</div>
            <span class="badge badge-${o.estado}" style="margin-top:.2rem">${capFirst(o.estado)}</span>` : '<span style="color:var(--muted)">Obra eliminada</span>'}
          </td>
          <td style="font-family:var(--f-mono);font-size:.95rem;font-weight:700;color:var(--yellow)">${a.cantidad}</td>
          <td style="color:var(--silver)">${fmtDate(a.fecha)}</td>
          <td style="color:var(--muted);font-size:.78rem">${a.notas || '—'}</td>
          <td>
            <div class="action-row">
              <button class="btn-icon edit" title="Editar" onclick="editAsignacion('${a.id}')">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                  <path d="M11.5 2.5a1.41 1.41 0 0 1 2 2L5 13l-3 1 1-3z"/>
                </svg>
              </button>
              <button class="btn-icon del" title="Eliminar" onclick="deleteAsignacion('${a.id}')">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                  <polyline points="2 4 4 4 14 4"/>
                  <path d="M5 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M13 4l-.87 9.14A1 1 0 0 1 11.14 14H4.86a1 1 0 0 1-1-0.86L3 4"/>
                </svg>
              </button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  updateSidebarStats();
}

function openModalAsignacion(reset = true) {
  if (reset) {
    document.getElementById('asigId').value = '';
    document.getElementById('asigHerramienta').value = '';
    document.getElementById('asigObra').value = '';
    document.getElementById('asigCantidad').value = '';
    document.getElementById('asigFecha').value = todayISO();
    document.getElementById('asigNotas').value = '';
    document.getElementById('asigAvailWrap').style.display = 'none';
    document.getElementById('titleModalAsig').textContent = 'Asignar herramienta a obra';
  }
  clearErr('errAsig');
  populateAsigSelects();
  openModal('modalAsignacion');
}

function editAsignacion(id) {
  const a = state.asignaciones.find(a => a.id === id);
  if (!a) return;
  populateAsigSelects();

  document.getElementById('asigId').value = a.id;
  document.getElementById('asigHerramienta').value = a.herrId;
  document.getElementById('asigObra').value = a.obraId;
  document.getElementById('asigCantidad').value = a.cantidad;
  document.getElementById('asigFecha').value = a.fecha || '';
  document.getElementById('asigNotas').value = a.notas || '';
  document.getElementById('titleModalAsig').textContent = 'Editar asignación';
  clearErr('errAsig');
  updateAsigAvail();
  openModal('modalAsignacion');
}

function saveAsignacion() {
  const id = document.getElementById('asigId').value;
  const herrId = document.getElementById('asigHerramienta').value;
  const obraId = document.getElementById('asigObra').value;
  const cantidad = parseInt(document.getElementById('asigCantidad').value, 10);
  const fecha = document.getElementById('asigFecha').value;
  const notas = document.getElementById('asigNotas').value.trim();

  if (!herrId) return showErr('errAsig', 'Selecciona una herramienta.');
  if (!obraId) return showErr('errAsig', 'Selecciona una obra.');
  if (isNaN(cantidad) || cantidad < 1) return showErr('errAsig', 'La cantidad debe ser al menos 1.');

  const h = getHerr(herrId);
  if (!h) return showErr('errAsig', 'Herramienta no encontrada.');

  // Disponibles excluyendo la asignación actual (si se edita)
  const dispBase = id
    ? unidadesDisp(herrId) + (state.asignaciones.find(a => a.id === id)?.cantidad || 0)
    : unidadesDisp(herrId);

  if (cantidad > dispBase) {
    return showErr('errAsig', `Solo hay ${dispBase} unidad(es) disponible(s) de "${h.nombre}".`);
  }

  if (id) {
    const idx = state.asignaciones.findIndex(a => a.id === id);
    state.asignaciones[idx] = { id, herrId, obraId, cantidad, fecha, notas };
    toast('Asignación actualizada');
  } else {
    state.asignaciones.push({ id: uid(), herrId, obraId, cantidad, fecha, notas });
    toast('Herramienta asignada correctamente');
  }

  saveState();
  closeModal('modalAsignacion');
  renderAsignaciones();
  updateSidebarStats();
}

async function deleteAsignacion(id) {
  const a = state.asignaciones.find(a => a.id === id);
  if (!a) return;
  const h = getHerr(a.herrId);
  const o = getObra(a.obraId);
  const msg = `¿Retirar ${a.cantidad} unidad(es) de "${h ? h.nombre : 'esta herramienta'}" de "${o ? o.nombre : 'esta obra'}"?`;

  const ok = await confirm(msg);
  if (!ok) return;

  state.asignaciones = state.asignaciones.filter(a => a.id !== id);
  saveState();
  toast('Asignación eliminada', 'info');
  renderAsignaciones();
  updateSidebarStats();
}

/* ── NUEVA OBRA: reset modal antes de abrir ─────────────────── */
function openNuevaObra() {
  document.getElementById('obraId').value = '';
  document.getElementById('obraNombre').value = '';
  document.getElementById('obraResponsable').value = '';
  document.getElementById('obraEstado').value = 'activa';
  document.getElementById('obraUbicacion').value = '';
  document.getElementById('obraDesc').value = '';
  document.getElementById('titleModalObra').textContent = 'Nueva obra';
  clearErr('errObra');
  openModal('modalObra');
}

/* ── INIT ───────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  startClock();

  // Parchear botones "Nueva …" del HTML para que limpien el modal correctamente
  document.querySelector('#pageHerramientas .btn-primary').addEventListener('click', () => {
    openModalHerramienta(true);
  });
  document.querySelector('#pageObras .btn-primary').addEventListener('click', () => {
    openNuevaObra();
  });
  document.querySelector('#pageAsignaciones .btn-primary').addEventListener('click', () => {
    openModalAsignacion(true);
  });

  // Fecha por defecto en asignación
  document.getElementById('asigFecha').value = todayISO();

  // Render inicial
  renderDashboard();
  updateSidebarStats();
});