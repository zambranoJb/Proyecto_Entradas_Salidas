// Helpers de autenticación
const getToken = () => localStorage.getItem('token') || '';
const getAuthHeaders = (extra = {}) => {
  const token = getToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
};

// Inferencia de categoría: consistente con script.js
function inferirCategoria(descripcion = '') {
  const d = (descripcion || '').toLowerCase();
  if (/(marco|cruceta)/.test(d)) return 'Andamio marco y cruceta';
  if (/(roseta|larguero|vertical|multidireccional|rosetas)/.test(d)) return 'Andamio multidireccional';
  if (/(plataforma|tablero|escotilla)/.test(d)) return 'Plataformas';
  if (/(escalera)/.test(d)) return 'Escaleras';
  if (/(rodaja|rueda)/.test(d)) return 'Rodajas';
  if (/(accesorio|abrazadera|cople|candado|grapa|roseta|tornillo|barandal|pasamanos)/.test(d)) return 'Accesorios';
  if (/(templete)/.test(d)) return 'Templetes';
  return 'Otros';
}

async function runSavePdf(){
  const opts = {
    inventory: !!optPrintInventory?.checked,
    movements: !!optPrintMovements?.checked,
    alerts: !!optPrintAlerts?.checked,
    charts: !!optPrintCharts?.checked,
  };
  const restore = await ensureChartsReadyForCapture(opts);
  const html = buildPrintableHtml(opts);
  try {
    const resp = await fetch('/api/dashboard/guardar-pdf', {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ html, nombre: 'dashboard' })
    });
    if (!resp.ok) throw new Error('Error al guardar PDF');
    const data = await resp.json();
    alert('PDF guardado en servidor: ' + (data.ruta || ''));
  } catch (e) {
    alert('No se pudo guardar el PDF en el servidor.');
  } finally {
    try { restore?.(); } catch(_) {}
    cerrarPrintModal();
  }
}

async function ensureChartsReadyForCapture(opts){
  const changed = [];
  if (opts?.charts) {
    // Mostrar temporalmente todos los paneles de gráficas
    document.querySelectorAll('.panel-charts').forEach(el => {
      if (el.classList.contains('hidden')) { el.classList.remove('hidden'); changed.push(el); }
    });
    try { window.dispatchEvent(new Event('resize')); } catch(_) {}
    // Forzar updates de charts conocidos
    try { updateStockByCategoryChart(); } catch(_) {}
    try { updateStockVsMinChart(); } catch(_) {}
    try { updateTipoChart(); } catch(_) {}
    try { updateDailyMovesChart(); } catch(_) {}
    try {
      const code = document.getElementById('chartProductCode')?.value?.trim();
      if (code) updateConsumptionChart(code);
    } catch(_) {}
  }
  // Pequeño delay real para que Chart.js pinte
  await new Promise(r => setTimeout(r, 200));
  return function restore(){ changed.forEach(el => el.classList.add('hidden')); };
}

// =====================
// Impresión del dashboard
// =====================
function abrirPrintModal(){
  // Cerrar drawer si está abierto
  try {
    const drawer = document.getElementById('dash-side-drawer');
    const backdrop = document.getElementById('dash-menu-backdrop');
    if (drawer && drawer.classList.contains('open')) {
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden','true');
      drawer.setAttribute('inert','');
      backdrop?.classList.remove('show');
    }
  } catch(_){}
  // Mostrar modal de impresión
  printModal?.classList.add('show');
}
function cerrarPrintModal(){ printModal?.classList.remove('show'); }

function cloneTableHtml(selector, title){
  const el = document.querySelector(selector);
  if (!el) return '';
  const wrapper = document.createElement('div');
  wrapper.innerHTML = `
    <h3 style="margin:8px 0 6px 0;">${title}</h3>
    <div style="overflow:auto">
      ${el.outerHTML}
    </div>
  `;
  return wrapper.innerHTML;
}

function chartsAsImagesHtml(){
  const canvases = Array.from(document.querySelectorAll('.panel-charts canvas'));
  if (canvases.length === 0) return '';
  const blocks = canvases.map((cv, i)=>{
    let data = '';
    try {
      const inst = (window.Chart && typeof Chart.getChart === 'function') ? Chart.getChart(cv) : null;
      if (inst) {
        // Asegurar tamaño no-cero aunque el panel esté oculto
        let targetW = 900, targetH = 400;
        try {
          const t = (inst.config && inst.config.type) ? String(inst.config.type) : '';
          if (t === 'doughnut' || t === 'pie') { targetW = 520; targetH = 520; }
        } catch(_) {}
        try {
          // Desactivar animaciones y responsive para render determinista
          if (inst.options) {
            inst.options.animation = false;
            inst.options.responsive = false;
            inst.options.maintainAspectRatio = false;
          }
          inst.resize(targetW, targetH);
          inst.update('none');
          if (typeof inst.toBase64Image === 'function') {
            data = inst.toBase64Image('image/png', 1.0);
          }
        } catch(_) {}
        if (!data) {
          // Fallback al canvas si la imagen del chart no se generó
          if ((cv.width||0) === 0 || (cv.height||0) === 0) {
            cv.setAttribute('width', String(targetW));
            cv.setAttribute('height', String(targetH));
          }
          data = cv.toDataURL('image/png');
        }
      } else {
        // Sin instancia Chart: intentar con el canvas directamente
        if ((cv.width||0) === 0 || (cv.height||0) === 0) {
          cv.setAttribute('width', '900');
          cv.setAttribute('height', '400');
        }
        data = cv.toDataURL('image/png');
      }
    } catch(_) {}
    if (!data) return '';
    return `
      <div style="page-break-inside: avoid; margin: 10px 0;">
        <h3 style="margin:0 0 6px 0;">Gráfica ${i+1}</h3>
        <img src="${data}" style="display:block; margin:8px auto 14px; max-width:100%; height:auto; border:1px solid #E5E7EB; border-radius:8px"/>
      </div>
    `;
  }).join('');
  return `<section class="print-charts">${blocks}</section>`;
}

function buildPrintableHtml(opts){
  const { inventory, movements, alerts, charts } = opts||{};
  const dateStr = new Date().toLocaleString();
  // Usar logo absoluto y <base> para evitar rutas rotas
  const baseHref = window.location.origin + '/';
  const logo = '/imagenes/andamios.jpg';
  const styles = `
    <style>
      @page { size: A4; margin: 12mm; }
      * { box-sizing: border-box; }
      body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color:#111827; }
      h1 { font-size: 18px; margin: 0 0 2px 0; }
      h2 { font-size: 16px; margin: 12px 0 6px; }
      h3 { font-size: 14px; margin: 10px 0 4px; }
      .header { display:flex; align-items:center; gap:12px; border-bottom:2px solid #E5E7EB; padding-bottom:8px; margin-bottom:8px; }
      .brand { display:flex; flex-direction:column; }
      .meta { font-size: 12px; color:#6B7280 }
      table { width:100%; border-collapse: collapse; font-size:12px; }
      th, td { border:1px solid #E5E7EB; padding:6px 8px; text-align:left; }
      thead th { background:#F3F4F6; }
      section { margin: 10px 0; }
      .footer { margin-top: 10px; font-size: 11px; color:#6B7280; text-align:center; }
      .grid-2 { display:grid; grid-template-columns: 1fr; gap: 10px; }
      @media print { .page-break { page-break-before: always; } }
    </style>
  `;
  const header = `
    <div class="header">
      <img src="${logo}" alt="Andamios Torres" style="width:60px;height:60px;object-fit:contain"/>
      <div class="brand">
        <h1>Reporte del Dashboard</h1>
        <div class="meta">Generado: ${dateStr}</div>
      </div>
    </div>
  `;
  let content = '';
  if (inventory) content += cloneTableHtml('#realtimeInventoryTable', 'Inventario en tiempo real');
  if (movements) content += cloneTableHtml('#recentMovementsTable', 'Movimientos recientes');
  if (alerts) content += cloneTableHtml('.home-board .section.working .table', 'Alertas de stock');
  if (charts) content += chartsAsImagesHtml();

  const html = `<!DOCTYPE html>
  <html lang="es">
  <head>
    <meta charset="utf-8"/>
    <base href="${baseHref}">
    ${styles}
    <title>Impresión Dashboard</title>
  </head>
  <body>
    ${header}
    ${content || '<div class="meta">No seleccionaste secciones para imprimir.</div>'}
    <div class="footer">Andamios Torres — Dashboard</div>
    <script>window.addEventListener('load', function(){ setTimeout(function(){ window.print(); }, 150); });</script>
  </body>
  </html>`;
  return html;
}

async function runPrint(){
  const opts = {
    inventory: !!optPrintInventory?.checked,
    movements: !!optPrintMovements?.checked,
    alerts: !!optPrintAlerts?.checked,
    charts: !!optPrintCharts?.checked,
  };
  const restore = await ensureChartsReadyForCapture(opts);
  const html = buildPrintableHtml(opts);
  const w = window.open('', '_blank');
  if (!w) { alert('Bloqueado por el navegador. Permite ventanas emergentes para imprimir.'); return; }
  w.document.open();
  w.document.write(html);
  w.document.close();
  // Cerrar modal en el dashboard
  cerrarPrintModal();
  // restaurar visibilidad
  try { restore?.(); } catch(_) {}
}

// Estado
let DASH_INVENTORY = [];
let MOVEMENTS = [];
let ALERTS = [];

// UI refs
const elUser = document.getElementById('dash-user');
const elSearch = document.getElementById('dashboardSearch');
const elCategory = document.getElementById('dashboardCategory');
const elSupplier = document.getElementById('dashboardSupplier');
const elLocation = document.getElementById('dashboardLocation');
const elInvTableBody = document.querySelector('#realtimeInventoryTable tbody');
const elMovTableBody = document.querySelector('#recentMovementsTable tbody');
const elAlertsList = document.getElementById('alertsList');
const elCount = document.getElementById('dashboardCount');

// Print modal refs
const printModal = document.getElementById('dash-print-modal');
const printOpenBtn = document.getElementById('dash-print-open');
const printCloseBtn = document.getElementById('dash-print-close');
const printRunBtn = document.getElementById('dash-print-run');
const printSaveBtn = document.getElementById('dash-save-pdf');
const optPrintInventory = document.getElementById('print-opt-inventory');
const optPrintMovements = document.getElementById('print-opt-movements');
const optPrintAlerts = document.getElementById('print-opt-alerts');
const optPrintCharts = document.getElementById('print-opt-charts');
const printOpenDrawerBtn = document.getElementById('dash-print-open-drawer');

// Board section refs (opcionales)
const elBoardAlertsTbody = document.getElementById('board-alerts-tbody');
const elBoardMovementsTbody = document.getElementById('board-movements-tbody');
const elBoardTopUsedTbody = document.getElementById('board-topused-tbody');

// KPIs
const kpiEntradasHoy = document.getElementById('kpiEntradasHoy');
const kpiSalidasHoy = document.getElementById('kpiSalidasHoy');
const kpiEntradasSemana = document.getElementById('kpiEntradasSemana');
const kpiSalidasSemana = document.getElementById('kpiSalidasSemana');
const kpiEntradasMes = document.getElementById('kpiEntradasMes');
const kpiSalidasMes = document.getElementById('kpiSalidasMes');

// Scanner modal refs
let html5QrCode = null;
const scanBtn = document.getElementById('btnScanDashboard');
const scanModal = document.getElementById('dash-scanner-modal');
const scanClose = document.getElementById('dash-cerrar-scanner');
const scanBox = document.getElementById('dash-scanner');
const scanResult = document.getElementById('dash-scan-result');

// Instancias Chart.js
let chConsumption, chStockByCategory, chStockVsMin, chTopUsed, chTipo, chDailyMoves, chCritical;

function mostrarUsuario() {
  try {
    const u = JSON.parse(localStorage.getItem('userInfo')||'null');
    if (u && elUser) elUser.textContent = `${u.nombre_completo} (${u.rol})`;
  } catch(_){}
}

function stockSeverity(n) {
  if (n == null) return 'badge-stock-low';
  if (n <= 0) return 'badge-stock-critical';
  if (n <= 3) return 'badge-stock-low';
  if (n <= 8) return 'badge-stock-low';
  return 'badge-stock-ok';
}

function getDesc(p){
  return (
    p.descripcion || p.nombre || p.nombre_material || p.descripcion_material ||
    p.descripcion_producto || p.detalle || p.descripcion_larga || p.desc || ''
  );
}

function renderInventory() {
  const q = (elSearch.value || '').toLowerCase();
  const cat = elCategory.value;
  const sup = elSupplier.classList.contains('hidden') ? '__all__' : elSupplier.value;
  const loc = elLocation.classList.contains('hidden') ? '__all__' : elLocation.value;

  const filtered = DASH_INVENTORY.filter(p => {
    const descText = getDesc(p);
    if (cat !== '__all__' && inferirCategoria(descText) !== cat) return false;
    if (sup !== '__all__' && (p.proveedor||'') !== sup) return false;
    if (loc !== '__all__' && (p.ubicacion||'') !== loc) return false;
    if (q) {
      const hay = (p.codigo_barras||'').toLowerCase().includes(q) || (descText||'').toLowerCase().includes(q);
      if (!hay) return false;
    }
    return true;
  });

  elInvTableBody.innerHTML = '';
  filtered.forEach(p => {
    const tr = document.createElement('tr');
    const sev = stockSeverity(Number(p.stock||0));
    const displayDescRaw = getDesc(p);
    const desc = displayDescRaw.replace(/"/g, '&quot;');
    // Añadir clases por severidad a la fila
    if (sev === 'badge-stock-critical') tr.classList.add('row-critical');
    else if (sev === 'badge-stock-low') tr.classList.add('row-low');
    tr.innerHTML = `
      <td>${p.codigo_barras||''}</td>
      <td title="${desc}" style="max-width: 360px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">${displayDescRaw}</td>
      <td>${inferirCategoria(displayDescRaw)}</td>
      <td><span class="badge ${sev}">${Number(p.stock||0)}</span></td>
      <td>${p.tipo||''}</td>
      <td class="col-optional" data-col="proveedor">${p.proveedor||''}</td>
      <td class="col-optional" data-col="ubicacion">${p.ubicacion||''}</td>
    `;
    elInvTableBody.appendChild(tr);
  });
  elCount.textContent = `${filtered.length} resultados`;
}

function populateFiltersFromInventory() {
  const cats = new Set();
  const sups = new Set();
  const locs = new Set();
  DASH_INVENTORY.forEach(p => {
    cats.add(inferirCategoria(p.descripcion));
    if (p.proveedor) sups.add(p.proveedor);
    if (p.ubicacion) locs.add(p.ubicacion);
  });

  // Proveedor
  if (sups.size > 0) {
    elSupplier.classList.remove('hidden');
    elSupplier.innerHTML = '<option value="__all__">Todos los Proveedores</option>' +
      Array.from(sups).sort().map(s => `<option value="${s}">${s}</option>`).join('');
  } else {
    elSupplier.classList.add('hidden');
  }

  // Ubicación
  if (locs.size > 0) {
    elLocation.classList.remove('hidden');
    elLocation.innerHTML = '<option value="__all__">Todas las Ubicaciones</option>' +
      Array.from(locs).sort().map(s => `<option value="${s}">${s}</option>`).join('');
  } else {
    elLocation.classList.add('hidden');
  }
}

async function loadInventory() {
  const resp = await fetch('/api/inventario/all', { headers: getAuthHeaders() });
  if (!resp.ok) throw new Error('Error al cargar inventario');
  const data = await resp.json();
  DASH_INVENTORY = Array.isArray(data) ? data : [];
  populateFiltersFromInventory();
  renderInventory();
  updateStockByCategoryChart();
  updateStockVsMinChart();
  // Nuevas gráficas basadas en inventario
  updateTipoChart();
  updateCriticalChart();
}

function parseDate(d){ return new Date(d); }

function countMovements(rangeDays, tipo) {
  const now = Date.now();
  const from = now - rangeDays * 24 * 60 * 60 * 1000;
  return MOVEMENTS.filter(m => {
    const t = parseDate(m.fecha_transaccion || m.fecha || m.created_at).getTime();
    if (Number.isNaN(t) || t < from) return false;
    return m.operacion === tipo;
  }).reduce((acc, m) => acc + Math.abs(Number(m.cantidad_cambiada||m.cantidad||0)), 0);
}

async function loadRecentMovements() {
  const params = new URLSearchParams();
  const resp = await fetch('/api/historial?' + params.toString(), { headers: getAuthHeaders() });
  if (!resp.ok) throw new Error('Error al cargar historial');
  const rows = await resp.json();
  MOVEMENTS = Array.isArray(rows) ? rows : [];

  // Render tabla
  elMovTableBody.innerHTML = '';
  MOVEMENTS.slice(0, 50).forEach(m => {
    const tr = document.createElement('tr');
    const fecha = m.fecha_transaccion || m.fecha || '';
    const usuario = m.nombre_usuario || m.username || '';
    tr.innerHTML = `
      <td>${fecha ? new Date(fecha).toLocaleString() : ''}</td>
      <td>${usuario}</td>
      <td>${m.operacion}</td>
      <td>${m.codigo_barras}</td>
      <td>${m.tipo_inventario || m.tipo || ''}</td>
      <td>${Number(m.cantidad_cambiada||m.cantidad||0)}</td>
    `;
    elMovTableBody.appendChild(tr);
  });

  // KPIs
  kpiEntradasHoy.textContent = countMovements(1, 'entrada');
  kpiSalidasHoy.textContent = countMovements(1, 'salida');
  kpiEntradasSemana.textContent = countMovements(7, 'entrada');
  kpiSalidasSemana.textContent = countMovements(7, 'salida');
  kpiEntradasMes.textContent = countMovements(30, 'entrada');
  kpiSalidasMes.textContent = countMovements(30, 'salida');

  // Nuevas gráficas basadas en historial de movimientos
  updateTopUsedChart();
  updateDailyMovesChart();

  // Rellenar tablero de "Movimientos recientes" si existe
  if (elBoardMovementsTbody) {
    elBoardMovementsTbody.innerHTML = '';
    MOVEMENTS.slice(0, 20).forEach(m => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${m.fecha_transaccion || m.fecha || ''}</td>
        <td>${m.nombre_usuario || m.username || ''}</td>
        <td>${m.operacion || ''}</td>
        <td>${m.codigo_barras || ''}</td>
        <td>${Math.abs(Number(m.cantidad_cambiada||m.cantidad||0))}</td>
      `;
      elBoardMovementsTbody.appendChild(tr);
    });
  }
}

async function loadAlerts() {
  try {
    const resp = await fetch('/api/alertas-stock', { headers: getAuthHeaders() });
    if (!resp.ok) throw new Error('Error al cargar alertas');
    const rows = await resp.json();
    ALERTS = Array.isArray(rows) ? rows : [];
  } catch (e) {
    ALERTS = [];
  }

  elAlertsList.innerHTML = '';
  if (ALERTS.length === 0) {
    elAlertsList.innerHTML = '<div class="muted">No hay alertas activas.</div>';
    if (elBoardAlertsTbody) elBoardAlertsTbody.innerHTML = '';
    return;
  }

  ALERTS.forEach(a => {
    const div = document.createElement('div');
    const sevClass = (a.stock_actual <= 0) ? 'is-critical' : ((a.stock_actual <= a.stock_minimo) ? 'is-low' : 'is-ok');
    const sev = (a.stock_actual <= 0) ? 'Crítico' : ((a.stock_actual <= a.stock_minimo) ? 'Bajo' : 'OK');
    div.className = `alert-item ${sevClass}`;
    div.innerHTML = `
      <div class="alert-info">
        <div class="alert-title">${a.codigo_barras}</div>
        <div class="alert-meta">Stock: ${a.stock_actual} | Mínimo: ${a.stock_minimo} | Estado: ${a.estado} | ${sev}</div>
      </div>
      <div class="alert-actions">
        <button class="btn btn-secondary" data-id="${a.id}">Resolver</button>
      </div>
    `;
    const btn = div.querySelector('button');
    btn.addEventListener('click', async () => {
      try {
        const resp = await fetch(`/api/alertas-stock/${a.id}/resolver`, {
          method:'PUT',
          headers: getAuthHeaders({ 'Content-Type':'application/json' }),
          body: JSON.stringify({ estado: 'resuelta' })
        });
        if (resp.ok) loadAlerts();
      } catch(_){}}
    );
    elAlertsList.appendChild(div);
  });

  // Rellenar tablero de "Alertas de stock" si existe
  if (elBoardAlertsTbody) {
    elBoardAlertsTbody.innerHTML = '';
    ALERTS.forEach(a => {
      const sev = (a.stock_actual <= 0) ? 'Crítico' : ((a.stock_actual <= a.stock_minimo) ? 'Bajo' : 'OK');
      // Intentar obtener descripción directamente del objeto de alerta
      let aDesc = a.descripcion || a.nombre || a.nombre_material || a.descripcion_material || a.descripcion_producto || a.detalle || a.desc || a.detalle_producto || '';
      // Si no viene en la alerta, buscar el producto en el inventario por código y usar getDesc
      if (!aDesc) {
        const code = a.codigo_barras || a.codigo || a.code || '';
        if (code && Array.isArray(DASH_INVENTORY)) {
          const match = DASH_INVENTORY.find(p => (p.codigo_barras || '') === code);
          if (match) {
            try { aDesc = getDesc(match); } catch(_) {}
          }
        }
      }
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${a.codigo_barras || ''}</td>
        <td title="${(aDesc||'').replace(/"/g,'&quot;')}">${aDesc}</td>
        <td>${Number(a.stock_actual||0)}</td>
        <td>${Number(a.stock_minimo||0)}</td>
        <td>${sev}</td>
      `;
      elBoardAlertsTbody.appendChild(tr);
    });
  }
}

function groupStockByCategory() {
  const map = new Map();
  DASH_INVENTORY.forEach(p => {
    const c = inferirCategoria(p.descripcion);
    const s = Number(p.stock||0);
    map.set(c, (map.get(c)||0) + s);
  });
  const labels = Array.from(map.keys());
  const values = labels.map(l => map.get(l));
  return { labels, values };
}

// =====================
// Gráficas con Chart.js
// =====================
function chartCtx(id) {
  const el = document.getElementById(id);
  if (!el) return null;
  return el.getContext('2d');
}

function updateStockByCategoryChart() {
  const ctx = chartCtx('chartStockByCategory');
  if (!ctx || !window.Chart) return;
  const { labels, values } = groupStockByCategory();
  if (chStockByCategory) { chStockByCategory.destroy(); }
  chStockByCategory = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data: values, backgroundColor: ['#1B3C5E','#4B5563','#059669','#F59E0B','#DC2626','#2563EB','#7C3AED'] }]
    },
    options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
  });
}

function getMinStockMapFromAlerts() {
  const map = new Map();
  ALERTS.forEach(a => { map.set(a.codigo_barras, a.stock_minimo); });
  return map;
}

function updateStockVsMinChart() {
  const ctx = chartCtx('chartStockVsMin');
  if (!ctx || !window.Chart) return;
  const minMap = getMinStockMapFromAlerts();
  const sample = DASH_INVENTORY.slice(0, 10);
  const labels = sample.map(p => p.codigo_barras);
  const current = sample.map(p => Number(p.stock||0));
  const mins = sample.map(p => Number(minMap.get(p.codigo_barras) || 5));
  if (chStockVsMin) { chStockVsMin.destroy(); }
  chStockVsMin = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Stock actual', data: current, backgroundColor: '#1B3C5E' },
        { label: 'Stock mínimo', data: mins, backgroundColor: '#DC2626' }
      ]
    },
    options: { responsive: true, scales: { y: { beginAtZero: true } } }
  });
}

function getDateKey(d) {
  const dt = new Date(d); return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
}

function buildConsumptionSeriesFor(code) {
  const rows = MOVEMENTS.filter(m => m.codigo_barras === code).slice().sort((a,b)=> new Date(a.fecha_transaccion||a.fecha) - new Date(b.fecha_transaccion||b.fecha));
  const map = new Map();
  rows.forEach(r => {
    const k = getDateKey(r.fecha_transaccion||r.fecha);
    const change = r.operacion === 'salida' ? Math.abs(Number(r.cantidad_cambiada||r.cantidad||0)) : -Math.abs(Number(r.cantidad_cambiada||r.cantidad||0));
    map.set(k, (map.get(k)||0) + change);
  });
  const labels = Array.from(map.keys()).sort();
  const values = labels.map(k => map.get(k));
  return { labels, values };
}

function updateConsumptionChart(code) {
  const ctx = chartCtx('chartConsumption');
  if (!ctx || !window.Chart) return;
  const { labels, values } = buildConsumptionSeriesFor(code);
  if (chConsumption) { chConsumption.destroy(); }
  chConsumption = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets: [{ label: `Consumo ${code}`, data: values, borderColor: '#1B3C5E', backgroundColor: 'rgba(27,60,94,0.25)', fill: true, tension: .25 }] },
    options: { responsive: true, scales: { y: { beginAtZero: true } } }
  });
}

function lastNDates(n) {
  const arr = [];
  const d = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i);
    arr.push(`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`);
  }
  return arr;
}

function updateTopUsedChart() {
  const ctx = chartCtx('chartTopUsed');
  if (!ctx || !window.Chart) return;
  const now = Date.now();
  const from = now - 30 * 24 * 60 * 60 * 1000;
  const acc = new Map();
  MOVEMENTS.forEach(m => {
    const t = new Date(m.fecha_transaccion||m.fecha||m.created_at).getTime();
    if (Number.isNaN(t) || t < from) return;
    if (m.operacion !== 'salida') return;
    const code = m.codigo_barras || 'N/D';
    acc.set(code, (acc.get(code)||0) + Math.abs(Number(m.cantidad_cambiada||m.cantidad||0)));
  });
  const entries = Array.from(acc.entries()).sort((a,b)=> b[1]-a[1]).slice(0,10);
  const labels = entries.map(e=>e[0]).reverse();
  const values = entries.map(e=>e[1]).reverse();
  if (chTopUsed) { chTopUsed.destroy(); }
  chTopUsed = new Chart(ctx, {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Cantidad', data: values, backgroundColor: '#1B3C5E' }] },
    options: { responsive: true, indexAxis: 'y', scales: { x: { beginAtZero: true } } }
  });

  // Rellenar tablero de "Top retirados (30 días)" si existe
  if (elBoardTopUsedTbody) {
    elBoardTopUsedTbody.innerHTML = '';
    // entries ya contiene los top 10 con [codigo, cantidad] en orden descendente
    entries.forEach(([code, qty]) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${code}</td><td>${qty}</td>`;
      elBoardTopUsedTbody.appendChild(tr);
    });
  }
}

function updateTipoChart() {
  const ctx = chartCtx('chartTipo');
  if (!ctx || !window.Chart) return;
  const acc = new Map();
  DASH_INVENTORY.forEach(p => acc.set(p.tipo||'desconocido', (acc.get(p.tipo||'desconocido')||0) + Number(p.stock||0)));
  const labels = Array.from(acc.keys());
  const values = labels.map(l=> acc.get(l));
  if (chTipo) { chTipo.destroy(); }
  chTipo = new Chart(ctx, {
    type: 'doughnut',
    data: { labels, datasets: [{ data: values, backgroundColor: ['#2563EB', '#DC2626', '#059669', '#F59E0B'] }] },
    options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
  });
}

function updateDailyMovesChart() {
  const ctx = chartCtx('chartDailyMoves');
  if (!ctx || !window.Chart) return;
  const days = lastNDates(14);
  const mapE = new Map(days.map(d=>[d,0]));
  const mapS = new Map(days.map(d=>[d,0]));
  MOVEMENTS.forEach(m => {
    const k = getDateKey(m.fecha_transaccion||m.fecha||m.created_at);
    if (!mapE.has(k)) return;
    const qty = Math.abs(Number(m.cantidad_cambiada||m.cantidad||0));
    if (m.operacion==='entrada') mapE.set(k, mapE.get(k)+qty);
    if (m.operacion==='salida') mapS.set(k, mapS.get(k)+qty);
  });
  const entradas = days.map(d=>mapE.get(d));
  const salidas = days.map(d=>mapS.get(d));
  if (chDailyMoves) { chDailyMoves.destroy(); }
  chDailyMoves = new Chart(ctx, {
    type: 'bar',
    data: { labels: days, datasets: [
      { label: 'Entradas', data: entradas, backgroundColor: '#059669' },
      { label: 'Salidas', data: salidas, backgroundColor: '#DA3347' }
    ]},
    options: { responsive: true, scales: { y: { beginAtZero: true } } }
  });
}

function updateCriticalChart() {
  const ctx = chartCtx('chartCritical');
  if (!ctx || !window.Chart) return;
  const sorted = DASH_INVENTORY.slice().sort((a,b)=> Number(a.stock||0) - Number(b.stock||0)).slice(0,10);
  const labels = sorted.map(p=> p.codigo_barras).reverse();
  const values = sorted.map(p=> Number(p.stock||0)).reverse();
  if (chCritical) { chCritical.destroy(); }
  chCritical = new Chart(ctx, {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Stock', data: values, backgroundColor: '#F59E0B' }] },
    options: { responsive: true, indexAxis: 'y', scales: { x: { beginAtZero: true } } }
  });
}

// Scanner
function abrirScanner() {
  if (!window.Html5Qrcode) { alert('Biblioteca de escaneo no cargada.'); return; }
  scanModal.classList.add('show');
  html5QrCode = new Html5Qrcode('dash-scanner');
  html5QrCode.start({ facingMode: 'environment' }, { fps:10, qrbox: 250 }, (decodedText) => {
    scanResult.textContent = `Código: ${decodedText}`;
    document.getElementById('chartProductCode').value = decodedText;
    updateConsumptionChart(decodedText);
    cerrarScanner();
  }).catch(err => console.error('No se pudo iniciar la cámara:', err));
}
function cerrarScanner() {
  if (html5QrCode) {
    html5QrCode.stop().then(()=>{ html5QrCode.clear(); html5QrCode = null; }).catch(()=>{});
  }
  scanModal.classList.remove('show');
}

// Polling
let pollTimer = null;
function startPolling() {
  stopPolling();
  pollTimer = setInterval(async () => {
    try {
      await loadInventory();
      await loadRecentMovements();
      await loadAlerts();
    } catch (e) { /* noop */ }
  }, 15000); // 15s
}
function stopPolling() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }

// Init
(function init(){
  const token = getToken();
  if (!token) { window.location.href = 'index.html'; return; }
  mostrarUsuario();

  // eventos
  elSearch.addEventListener('input', () => renderInventory());
  elCategory.addEventListener('change', () => renderInventory());
  elSupplier.addEventListener('change', () => renderInventory());
  elLocation.addEventListener('change', () => renderInventory());
  document.getElementById('btnUpdateConsumptionChart').addEventListener('click', () => {
    const code = document.getElementById('chartProductCode').value.trim();
    if (code) updateConsumptionChart(code);
  });
  scanBtn.addEventListener('click', abrirScanner);
  scanClose.addEventListener('click', cerrarScanner);
  // impresión
  printOpenBtn?.addEventListener('click', abrirPrintModal);
  printOpenDrawerBtn?.addEventListener('click', abrirPrintModal);
  printCloseBtn?.addEventListener('click', cerrarPrintModal);
  printRunBtn?.addEventListener('click', runPrint);
  printSaveBtn?.addEventListener('click', runSavePdf);

  // carga inicial
  Promise.all([
    loadInventory(),
    loadRecentMovements(),
    loadAlerts()
  ]).catch(console.warn).finally(() => startPolling());
})();
