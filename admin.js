// admin.js - Administración (Accesos, Usuarios, Productos)
// Notas:
// - Usa polling para "tiempo real" (auto-refresh) y refresca después de operaciones CRUD.
// - Maneja autenticación leyendo el token desde localStorage.
// - Endpoints esperados (ajustar si tu backend usa otros):
//   GET/POST/PUT/DELETE /api/admin/roles
//   GET/POST/PUT/DELETE /api/admin/usuarios
//   GET/POST/PUT/DELETE /api/admin/productos

(function(){
  'use strict';

  // Helpers de autenticación y fetch
  function getToken(){
    try {
      // token guardado explícito o dentro de userInfo
      const t = localStorage.getItem('token');
      if (t) return t;
      const u = JSON.parse(localStorage.getItem('userInfo')||'null');
      return u?.token || '';
    } catch(e){ return ''; }
  }

  // ---------------- Configuración de PIN (localStorage) ----------------
  function getConfiguredPin(){
    try { return localStorage.getItem('override_pin') || ''; } catch(_) { return ''; }
  }
  function setConfiguredPin(pin){
    try { if (pin) localStorage.setItem('override_pin', pin); else localStorage.removeItem('override_pin'); } catch(_) {}
  }
  function updateCfgPinUi(){
    if (!cfgPinStatus) return;
    const has = !!getConfiguredPin();
    cfgPinStatus.textContent = has ? 'PIN configurado.' : 'PIN no configurado.';
    cfgPinStatus.classList.toggle('error', !has);
    if (cfgPinInput) cfgPinInput.value = '';
  }
  function bindCfgPinActions(){
    cfgPinSave?.addEventListener('click', ()=>{
      const v = (cfgPinInput?.value||'').trim();
      if (!v) { setStatus('Ingrese un PIN.', true); return; }
      if (!/^\d{4,}$/.test(v)) { setStatus('El PIN debe ser numérico y de al menos 4 dígitos.', true); return; }
      setConfiguredPin(v);
      setStatus('PIN guardado exitosamente.');
      updateCfgPinUi();
    });
    cfgPinClear?.addEventListener('click', ()=>{
      if (!confirm('¿Eliminar PIN configurado?')) return;
      setConfiguredPin('');
      setStatus('PIN eliminado.');
      updateCfgPinUi();
    });
  }
  function getAuthHeaders(){
    const token = getToken();
    const h = { 'Content-Type': 'application/json' };
    if (token) h['Authorization'] = 'Bearer ' + token;
    return h;
  }
  async function api(method, url, body){
    const opts = { method, headers: getAuthHeaders() };
    if (body) opts.body = JSON.stringify(body);
    const resp = await fetch(url, opts);
    if (!resp.ok) {
      let payloadText = '';
      let payloadJson = null;
      try { payloadText = await resp.text(); } catch(_){ payloadText = ''; }
      try { payloadJson = payloadText ? JSON.parse(payloadText) : null; } catch(_){ payloadJson = null; }
      const msg = payloadJson?.mensaje || payloadText || resp.statusText;
      const err = new Error(`HTTP ${resp.status} ${msg}`);
      err.payload = payloadJson || payloadText;
      err.status = resp.status;
      throw err;
    }
    // intentar parsear JSON, si no hay contenido, devolver null
    const ct = resp.headers.get('content-type')||'';
    if (ct.includes('application/json')) return await resp.json();
    return null;
  }

  // Tabs
  const status = document.getElementById('admin-status');
  const tabButtons = Array.from(document.querySelectorAll('.tab-btn'));
  const panels = {
    access: document.getElementById('tab-access'),
    users: document.getElementById('tab-users'),
    products: document.getElementById('tab-products'),
  };
  function setStatus(msg, isError=false){
    if (!status) return;
    status.textContent = msg || '';
    status.classList.toggle('error', !!isError);
  }
  function selectTab(name){
    Object.keys(panels).forEach(k => panels[k]?.classList.add('hidden'));
    panels[name]?.classList.remove('hidden');
    tabButtons.forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    window.location.hash = name;
  }
  function initTabs(){
    tabButtons.forEach(btn => btn.addEventListener('click', ()=> selectTab(btn.dataset.tab)));
    const initial = (location.hash||'').replace('#','') || 'users';
    selectTab(initial);
    // Al cambiar de hash actualizar estado del PIN visible en Accesos
    window.addEventListener('hashchange', updateCfgPinUi);
  }

  // API endpoints (ajustables)
  const API = {
    roles: '/api/admin/roles',
    users: '/api/admin/usuarios',
    products: '/api/admin/productos',
  };

  // Renderizadores
  const rolesTbody = document.getElementById('roles-tbody');
  const usersTbody = document.getElementById('users-tbody');
  const productsTbody = document.getElementById('products-tbody');
  const mTotal = document.getElementById('m-total');
  const mDisponibles = document.getElementById('m-disponibles');
  const mBajo = document.getElementById('m-bajo');
  const mCriticos = document.getElementById('m-criticos');
  const selCategoria = document.getElementById('products-category');
  const selTipo = document.getElementById('products-tipo');
  const searchInput = document.getElementById('products-search');
  const exportBtn = document.getElementById('btn-export');
  // Config PIN (Accesos)
  const cfgPinInput = document.getElementById('cfg-pin');
  const cfgPinSave = document.getElementById('cfg-pin-save');
  const cfgPinClear = document.getElementById('cfg-pin-clear');
  const cfgPinStatus = document.getElementById('cfg-pin-status');

  // Modal refs
  const pm = {
    root: document.getElementById('product-modal'),
    close: document.getElementById('pm-close'),
    cancel: document.getElementById('pm-cancel'),
    save: document.getElementById('pm-save'),
    title: document.getElementById('pm-title'),
    form: document.getElementById('product-form'),
    codigo: document.getElementById('pf-codigo'),
    descripcion: document.getElementById('pf-descripcion'),
    categoria: document.getElementById('pf-categoria'),
    tipo: document.getElementById('pf-tipo'),
    stock: document.getElementById('pf-stock'),
  };

  // Estado en memoria
  let PRODUCTS_CACHE = [];
  let editingId = null; // codigo_barras que se edita o null si es nuevo

  function renderRoles(rows){
    if (!rolesTbody) return;
    rolesTbody.innerHTML = '';
    (rows||[]).forEach(r => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(r.nombre||'')}</td>
        <td>${escapeHtml(r.descripcion||'')}</td>
        <td>
          <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${r.id}">Editar</button>
          <button class="btn btn-ghost btn-sm" data-action="del" data-id="${r.id}">Eliminar</button>
        </td>`;
      rolesTbody.appendChild(tr);
    });
  }
  function renderUsers(rows){
    if (!usersTbody) return;
    usersTbody.innerHTML = '';
    (rows||[]).forEach(u => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(u.username||'')}</td>
        <td>${escapeHtml(u.nombre_completo||'')}</td>
        <td>${escapeHtml(u.rol||'')}</td>
        <td>${u.activo===false? 'Inactivo':'Activo'}</td>
        <td>
          <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${u.id}">Editar</button>
          <button class="btn btn-ghost btn-sm" data-action="reset" data-id="${u.id}">Reset pass</button>
          <button class="btn btn-ghost btn-sm" data-action="del" data-id="${u.id}">Eliminar</button>
        </td>`;
      usersTbody.appendChild(tr);
    });
  }
  function renderProducts(rows){
    if (!productsTbody) return;
    productsTbody.innerHTML = '';
    (rows||[]).forEach(p => {
      const tr = document.createElement('tr');
      const codigo = p.codigo_barras||p.codigo||'';
      const stock = Number(p.stock||p.stock_actual||0);
      const estado = computeEstado(stock);
      tr.innerHTML = `
        <td><span class="sku-badge">${escapeHtml(codigo)}</span></td>
        <td>
          <div class="p-name">${escapeHtml(p.descripcion||'')}</div>
          ${p.detalle? `<div class="p-desc">${escapeHtml(p.detalle)}</div>`:''}
        </td>
        <td>${escapeHtml(p.categoria||'')}</td>
        <td>${escapeHtml(p.tipo||'')}</td>
        <td>${stock}</td>
        <td><span class="badge ${estado.class}">${estado.text}</span></td>
        <td>
          <button class="btn btn-ghost btn-sm icon-btn" data-action="edit" data-id="${codigo}" aria-label="Editar producto ${escapeHtml(codigo)}">✎</button>
          <button class="btn btn-ghost btn-sm icon-btn" data-action="del" data-id="${codigo}" aria-label="Eliminar producto ${escapeHtml(codigo)}">🗑</button>
        </td>`;
      productsTbody.appendChild(tr);
    });
  }
  function computeEstado(stock){
    if (stock <= 0) return { text: 'Crítico', class: 'badge-danger' };
    if (stock <= 5) return { text: 'Stock Bajo', class: 'badge-warn' };
    return { text: 'Disponible', class: 'badge-ok' };
  }
  function updateMetrics(rows){
    const list = rows||[];
    const total = list.length;
    const disponibles = list.filter(p=> Number(p.stock||0) > 0).length;
    const bajo = list.filter(p=> {
      const s = Number(p.stock||0); return s>0 && s<=5;
    }).length;
    const crit = list.filter(p=> Number(p.stock||0) <= 0).length;
    if (mTotal) mTotal.textContent = String(total);
    if (mDisponibles) mDisponibles.textContent = String(disponibles);
    if (mBajo) mBajo.textContent = String(bajo);
    if (mCriticos) mCriticos.textContent = String(crit);
  }
  function populateCategoryFilter(rows){
    if (!selCategoria) return;
    const q = (searchInput?.value||'').trim().toLowerCase();
    const tipo = (selTipo?.value||'').trim().toLowerCase();
    // Filtrar base para calcular categorías relevantes según búsqueda y tipo
    let base = (rows||[]);
    if (q) base = base.filter(p=> `${p.codigo_barras||''} ${p.descripcion||''} ${p.categoria||''}`.toLowerCase().includes(q));
    if (tipo) base = base.filter(p=> (p.tipo||'').toLowerCase() === tipo);
    const trimmed = base.map(p=> (p.categoria||'').trim());
    const hasNone = trimmed.some(c => !c);
    const cats = Array.from(new Set(trimmed.filter(Boolean))).sort();
    const cur = selCategoria.value;
    let options = '<option value="">Todas las categorías</option>';
    if (hasNone) options += '<option value="__none">Sin categoría</option>';
    options += cats.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    selCategoria.innerHTML = options;
    if ([...selCategoria.options].some(o=>o.value===cur)) selCategoria.value = cur;
  }
  function applyFilters(){
    const q = (searchInput?.value||'').trim().toLowerCase();
    const catRaw = (selCategoria?.value||'');
    const cat = catRaw.trim().toLowerCase();
    const tipo = (selTipo?.value||'').trim().toLowerCase();
    let rows = PRODUCTS_CACHE.slice();
    if (q) rows = rows.filter(p=> `${p.codigo_barras||''} ${p.descripcion||''} ${p.categoria||''}`.toLowerCase().includes(q));
    if (catRaw) {
      if (cat === '__none') rows = rows.filter(p=> !p.categoria || !(p.categoria||'').trim());
      else rows = rows.filter(p=> (p.categoria||'').toLowerCase() === cat);
    }
    if (tipo) rows = rows.filter(p=> (p.tipo||'').toLowerCase() === tipo);
    renderProducts(rows);
    updateMetrics(rows);
  }
  function escapeHtml(s){
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
  }

  // Cargas
  async function loadRoles(){
    try{
      const data = await api('GET', API.roles);
      renderRoles(Array.isArray(data)? data : (data?.rows||[]));
    } catch(e){ setStatus('No se pudieron cargar Roles. '+(e.message||''), true); }
  }
  async function loadUsers(){
    try{
      const data = await api('GET', API.users);
      renderUsers(Array.isArray(data)? data : (data?.rows||[]));
    } catch(e){ setStatus('No se pudieron cargar Usuarios. '+(e.message||''), true); }
  }
  async function loadProducts(){
    try{
      const q = (searchInput?.value||'').trim();
      const url = q? `${API.products}?q=${encodeURIComponent(q)}` : API.products;
      const data = await api('GET', url);
      PRODUCTS_CACHE = Array.isArray(data)? data : (data?.rows||[]);
      populateCategoryFilter(PRODUCTS_CACHE);
      applyFilters();
    } catch(e){
      // Fallback: si no eres admin, intenta endpoint general
      if (e && (e.status === 401 || e.status === 403)) {
        try {
          const data2 = await api('GET', '/api/inventario/all');
          PRODUCTS_CACHE = Array.isArray(data2)? data2 : (data2?.rows||[]);
          populateCategoryFilter(PRODUCTS_CACHE);
          applyFilters();
          setStatus('Productos cargados (lectura general).', false);
          return;
        } catch(e2){
          setStatus('No se pudieron cargar Productos (sin permisos). '+(e2.message||''), true);
          return;
        }
      }
      setStatus('No se pudieron cargar Productos. '+(e.message||''), true);
    }
  }

  // Auto-refresh (tiempo real por polling)
  let refreshTimer = null;
  function startAutoRefresh(){
    stopAutoRefresh();
    refreshTimer = setInterval(()=>{
      const tab = (location.hash||'').replace('#','') || 'users';
      if (tab==='access') loadRoles();
      else if (tab==='users') loadUsers();
      else if (tab==='products') loadProducts();
    }, 15000);
  }
  function stopAutoRefresh(){ if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; } }
  document.addEventListener('visibilitychange', ()=>{
    if (document.visibilityState === 'visible') startAutoRefresh();
    else stopAutoRefresh();
  });

  // Eventos CRUD básicos (prompts simples como MVP)
  function bindRoleActions(){
    const addBtn = document.getElementById('role-add');
    addBtn?.addEventListener('click', async ()=>{
      const nombre = prompt('Nombre del rol:');
      if (!nombre) return;
      const descripcion = prompt('Descripción (opcional):') || '';
      try { await api('POST', API.roles, { nombre, descripcion }); await loadRoles(); setStatus('Rol creado.'); }
      catch(e){ setStatus('Error creando rol: '+(e.message||''), true); }
    });
    rolesTbody?.addEventListener('click', async (e)=>{
      const btn = e.target.closest('button[data-action]'); if (!btn) return;
      const id = btn.dataset.id; const action = btn.dataset.action;
      if (action==='del'){
        if (!confirm('¿Eliminar rol?')) return;
        try { await api('DELETE', `${API.roles}/${id}`); await loadRoles(); setStatus('Rol eliminado.'); }
        catch(e){ setStatus('Error eliminando rol: '+(e.message||''), true); }
      } else if (action==='edit'){
        const nombre = prompt('Nuevo nombre del rol:'); if (!nombre) return;
        const descripcion = prompt('Nueva descripción:')||'';
        try { await api('PUT', `${API.roles}/${id}`, { nombre, descripcion }); await loadRoles(); setStatus('Rol actualizado.'); }
        catch(e){ setStatus('Error actualizando rol: '+(e.message||''), true); }
      }
    });
  }
  function bindUserActions(){
    const addBtn = document.getElementById('user-add');
    addBtn?.addEventListener('click', async ()=>{
      const username = prompt('Usuario:'); if (!username) return;
      const nombre_completo = (prompt('Nombre completo:')||'').trim();
      if (!nombre_completo) { setStatus('Nombre completo es obligatorio.', true); return; }
      let rol = (prompt('Rol (admin/supervisor/operario):')||'operario').trim().toLowerCase();
      if (rol === 'operador') rol = 'operario';
      const allowed = new Set(['admin','supervisor','operario']);
      if (!allowed.has(rol)) { setStatus('Rol inválido. Use admin, supervisor u operario.', true); return; }
      const password = (prompt('Contraseña:')||'').trim();
      if (!password) { setStatus('La contraseña es obligatoria.', true); return; }
      try { await api('POST', API.users, { username, nombre_completo, rol, password }); await loadUsers(); setStatus('Usuario creado.'); }
      catch(e){ setStatus('Error creando usuario: '+(e.message||''), true); }
    });
    usersTbody?.addEventListener('click', async (e)=>{
      const btn = e.target.closest('button[data-action]'); if (!btn) return;
      const id = btn.dataset.id; const action = btn.dataset.action;
      if (action==='del'){
        if (!confirm('¿Eliminar usuario?')) return;
        try { await api('DELETE', `${API.users}/${id}`); await loadUsers(); setStatus('Usuario eliminado.'); }
        catch(e){ setStatus('Error eliminando usuario: '+(e.message||''), true); }
      } else if (action==='edit'){
        const nombre_completo = (prompt('Nuevo nombre completo:')||'').trim(); if (!nombre_completo) return;
        let rol = (prompt('Rol (admin/supervisor/operario):')||'operario').trim().toLowerCase();
        if (rol === 'operador') rol = 'operario';
        const allowed = new Set(['admin','supervisor','operario']);
        if (!allowed.has(rol)) { setStatus('Rol inválido. Use admin, supervisor u operario.', true); return; }
        try { await api('PUT', `${API.users}/${id}`, { nombre_completo, rol }); await loadUsers(); setStatus('Usuario actualizado.'); }
        catch(e){ setStatus('Error actualizando usuario: '+(e.message||''), true); }
      } else if (action==='reset'){
        const password = prompt('Nueva contraseña:'); if (!password) return;
        try { await api('PUT', `${API.users}/${id}/password`, { password }); await loadUsers(); setStatus('Contraseña reiniciada.'); }
        catch(e){ setStatus('Error reiniciando contraseña: '+(e.message||''), true); }
      }
    });
  }
  function bindProductActions(){
    const addBtn = document.getElementById('product-add');
    addBtn?.addEventListener('click', ()=> openProductModal());
    searchInput?.addEventListener('input', debounce(loadProducts, 300));
    selCategoria?.addEventListener('change', applyFilters);
    selTipo?.addEventListener('change', ()=>{ populateCategoryFilter(PRODUCTS_CACHE); applyFilters(); });
    exportBtn?.addEventListener('click', exportCSV);

    productsTbody?.addEventListener('click', async (e)=>{
      const btn = e.target.closest('button[data-action]'); if (!btn) return;
      const id = btn.dataset.id; const action = btn.dataset.action;
      if (action==='del'){
        if (!confirm('¿Eliminar producto?')) return;
        try { await api('DELETE', `${API.products}/${id}`); await loadProducts(); setStatus('Producto eliminado.'); }
        catch(e){ setStatus('Error eliminando producto: '+(e.message||''), true); }
      } else if (action==='edit'){
        const prod = PRODUCTS_CACHE.find(p=> String(p.codigo_barras||'')===String(id));
        openProductModal(prod||{ codigo_barras: id });
      }
    });

    // Modal events
    pm.close?.addEventListener('click', closeProductModal);
    pm.cancel?.addEventListener('click', (e)=>{ e.preventDefault(); closeProductModal(); });
    pm.root?.addEventListener('click', (e)=>{ if (e.target===pm.root) closeProductModal(); });
    pm.save?.addEventListener('click', onSaveProduct);
    pm.form?.addEventListener('submit', (e)=>{ e.preventDefault(); onSaveProduct(); });
  }

  function openProductModal(prod){
    editingId = prod && prod.codigo_barras ? String(prod.codigo_barras) : null;
    pm.title.textContent = editingId? 'Editar Producto' : 'Nuevo Producto';
    pm.codigo.value = prod?.codigo_barras || '';
    pm.codigo.disabled = !!editingId; // no permitir cambiar código al editar
    pm.descripcion.value = prod?.descripcion || '';
    pm.categoria.value = prod?.categoria || '';
    pm.tipo.value = (prod?.tipo || 'venta');
    pm.stock.value = String(prod?.stock ?? '');
    pm.root?.classList.remove('hidden');
  }
  function closeProductModal(){
    pm.root?.classList.add('hidden');
    pm.form?.reset();
    pm.codigo.disabled = false;
    editingId = null;
  }
  async function onSaveProduct(){
    const payload = {
      codigo_barras: pm.codigo.value.trim(),
      descripcion: pm.descripcion.value.trim(),
      categoria: pm.categoria.value.trim(),
      tipo: pm.tipo.value,
      stock: Number(pm.stock.value||0)
    };
    if (!payload.codigo_barras || !payload.descripcion){
      setStatus('Código y Descripción son requeridos.', true); return;
    }
    try{
      if (editingId){
        await api('PUT', `${API.products}/${editingId}`, { descripcion: payload.descripcion, categoria: payload.categoria, tipo: payload.tipo, stock: payload.stock });
        setStatus('Producto actualizado.');
      } else {
        await api('POST', API.products, payload);
        setStatus('Producto creado.');
      }
      closeProductModal();
      await loadProducts();
    } catch(e){ setStatus('Error guardando producto: '+(e.message||''), true); }
  }

  function exportCSV(){
    const rows = PRODUCTS_CACHE.slice();
    const headers = ['codigo','descripcion','categoria','tipo','stock'];
    const csv = [headers.join(',')].concat(rows.map(p=> [
      wrapCsv(p.codigo_barras||''), wrapCsv(p.descripcion||''), wrapCsv(p.categoria||''), wrapCsv(p.tipo||''), wrapCsv(p.stock||0)
    ].join(','))).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `productos_${new Date().toISOString().slice(0,10)}.csv`; a.click();
    setTimeout(()=> URL.revokeObjectURL(url), 1000);
  }
  function wrapCsv(v){
    const s = String(v).replace(/"/g,'""');
    return /[",\n]/.test(s)? '"'+s+'"' : s;
  }

  function debounce(fn, ms){ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a), ms); }; }

  // Inicialización
  function init(){
    initTabs();
    bindRoleActions();
    bindUserActions();
    bindProductActions();
    bindCfgPinActions();
    updateCfgPinUi();
    // Primera carga según tab
    const tab = (location.hash||'').replace('#','') || 'users';
    if (tab==='access') loadRoles();
    else if (tab==='users') loadUsers();
    else if (tab==='products') loadProducts();
    // Auto refresh (tiempo real por polling)
    startAutoRefresh();
  }

  window.addEventListener('hashchange', ()=>{
    const t = (location.hash||'').replace('#','') || 'users';
    // Cargar al cambiar de pestaña
    if (t==='access') loadRoles();
    else if (t==='users') loadUsers();
    else if (t==='products') loadProducts();
  });

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
