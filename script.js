// Elementos de la interfaz de login
const loginScreen = document.getElementById('login-screen');
const loginForm = document.getElementById('login-form');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const loginError = document.getElementById('login-error');

// Elementos de la interfaz de inventario
const inventoryScreen = document.getElementById('inventory-screen');
const mensajeEstado = document.getElementById('mensaje_estado');
// Flujo single
const inputCodigoSingle = document.getElementById('codigo_barras');
const infoProductoDiv = document.getElementById('info_producto');
const inputCantidadSingle = document.getElementById('cantidad');
const btnEntrada = document.getElementById('btn_entrada');
const btnSalida = document.getElementById('btn_salida');
const btnScanSingle = document.getElementById('btn_scan_single');
let inlineCardSingle = null; // tarjeta compacta bajo el input en modo simple
// Multi
const agregarMaterialBtn = document.getElementById('agregar-material');
const materialesLista = document.getElementById('materiales-lista');
const movimientosForm = document.getElementById('movimientos-form');
// Toggle de modos
const btnModoSimple = document.getElementById('btn_modo_simple');
const btnModoMultiple = document.getElementById('btn_modo_multiple');
const singleSection = document.getElementById('single-section');
const multiSection = document.getElementById('multi-section');
// Scanner
const scannerModal = document.getElementById('scanner-modal');
const cerrarScannerBtn = document.getElementById('cerrar-scanner');
// Etiquetas
const btnLabels = document.getElementById('btn-labels');
const labelsModal = document.getElementById('labels-modal');
const labelsCloseBtn = document.getElementById('labels-close');
const labelsSearch = document.getElementById('labels-search');
const labelsMode = document.getElementById('labels-mode');
const labelsSize = document.getElementById('labels-size');
const labelsQty = document.getElementById('labels-qty');
const labelsContainer = document.getElementById('labels-container');
const labelsPrintBtn = document.getElementById('labels-print');
let html5QrCode = null;
let inputCodigoActivo = null; // input que recibirá el valor escaneado

// Alertas de stock (campana)
const btnAlerts = document.getElementById('btn-alerts');
const alertsBadge = document.getElementById('alerts-badge');
const alertsModal = document.getElementById('alerts-modal');
const alertsCloseBtn = document.getElementById('alerts-close');
const alertsRefreshBtn = document.getElementById('alerts-refresh');
const alertsList = document.getElementById('alerts-list');
const alertsEmpty = document.getElementById('alerts-empty');
let ALERTS_CACHE = [];

// Autoincrement para datalists de búsqueda en filas dinámicas
let AUTOCOMPLETE_SEQ = 0;

// Imagen del lobo
const wolfImage = document.getElementById('wolf-image');

// ----- Modal de movimientos (entrada/salida/múltiple) -----
const movementModal = document.getElementById('movement-modal');
const movModalTitle = document.getElementById('mov-modal-title');
const movCancelBtn = document.getElementById('mov-cancel');
const movConfirmBtn = document.getElementById('mov-confirm');
const movDestino = document.getElementById('mov-destino');
const movMotivo = document.getElementById('mov-motivo');
const movConductor = document.getElementById('mov-conductor');
const movPlacas = document.getElementById('mov-placas');
const movFecha = document.getElementById('mov-fecha');
const movFechaHelp = document.getElementById('mov-fecha-help');
const movTbody = document.getElementById('mov-tbody');
let MOV_CTX = { contexto: null, items: [] };

// Mini modal de confirmación de impresión
const printConfirmModal = document.getElementById('print-confirm-modal');
const btnPrintYes = document.getElementById('btn-print-yes');
const btnPrintNo = document.getElementById('btn-print-no');
const btnPrintCancel = document.getElementById('print-cancel');

function abrirMiniModal(modal) {
    if (!modal) return;
    modal.classList.add('show');
    modal.setAttribute('aria-hidden', 'false');
}

// Modal de PIN (segunda verificación)
function showPinModal() {
    return new Promise((resolve, reject) => {
        const modal = document.getElementById('pin-modal');
        const btnSubmit = document.getElementById('pin-submit');
        const btnCancel = document.getElementById('pin-cancel');
        const input = document.getElementById('pin-input');
        const err = document.getElementById('pin-error');
        if (!modal || !btnSubmit || !btnCancel || !input) {
            // Si no existe modal, resolver para no bloquear el flujo
            resolve(true);
            return;
        }
        err.textContent = '';
        modal.classList.add('show');
        modal.setAttribute('aria-hidden', 'false');
        modal.removeAttribute('inert');
        setTimeout(() => { try { input.focus(); } catch(_){} }, 0);

        const onCancel = () => { cleanup(); reject(new Error('cancelado')); };
        const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); onCancel(); } };
        const onSubmit = async () => {
            const pin = (input.value || '').trim();
            if (!pin) { err.textContent = 'PIN requerido'; return; }
            const configured = (localStorage.getItem('override_pin') || '').trim();
            if (configured && pin !== configured) {
                err.textContent = 'PIN incorrecto';
                return;
            }
            cleanup();
            resolve(true);
        };
        function cleanup() {
            modal.classList.remove('show');
            modal.setAttribute('aria-hidden', 'true');
            modal.setAttribute('inert', '');
            try { inputUser.value = ''; inputPass.value = ''; } catch(_){}
            btnSubmit.removeEventListener('click', onSubmit);
            btnCancel.removeEventListener('click', onCancel);
            document.removeEventListener('keydown', onKey);
        }
        btnSubmit.addEventListener('click', onSubmit);
        btnCancel.addEventListener('click', onCancel);
        document.addEventListener('keydown', onKey);
    });
}

// Crear dataset por tipo de operacion ('entrada'|'salida')
function datosPorTipoOperacion(baseData, tipoOp) {
    const filtrados = (baseData.items || []).filter(it => it.operacion === tipoOp);
    return { ...baseData, items: filtrados };
}

async function guardarComprobantePDFServidor(html, movTipo, fechaIso, folio) {
    try {
        const resp = await fetch('/api/comprobantes/guardar-pdf', {
            method: 'POST',
            headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ html, tipo: movTipo, fechaIso, folio })
        });
        if (!resp.ok) return { ok: false };
        const data = await resp.json().catch(() => ({}));
        return { ok: true, publicUrl: data && data.publicUrl };
    } catch (_) { return { ok: false }; }
}
function cerrarMiniModal(modal) {
    if (!modal) return;
    modal.classList.remove('show');
    modal.setAttribute('aria-hidden', 'true');
}

function confirmarImpresionModal() {
    return new Promise((resolve) => {
        if (!printConfirmModal) { resolve(false); return; }
        const onYes = () => { cleanup(); resolve(true); };
        const onNo = () => { cleanup(); resolve(false); };
        const onCancel = () => { cleanup(); resolve(false); };
        function cleanup(){
            try { btnPrintYes?.removeEventListener('click', onYes); } catch(_){}
            try { btnPrintNo?.removeEventListener('click', onNo); } catch(_){}
            try { btnPrintCancel?.removeEventListener('click', onCancel); } catch(_){}
            cerrarMiniModal(printConfirmModal);
        }
        btnPrintYes?.addEventListener('click', onYes);
        btnPrintNo?.addEventListener('click', onNo);
        btnPrintCancel?.addEventListener('click', onCancel);
        abrirMiniModal(printConfirmModal);
    });
}

// Helpers de autenticación
const getToken = () => localStorage.getItem('token') || '';

// Helpers de usuario/rol
function getUserInfo() {
    try { return JSON.parse(localStorage.getItem('userInfo') || 'null'); } catch(_) { return null; }
}
function getCurrentUserRole() {
    const u = getUserInfo();
    return (u && u.rol) || '';
}

// Override de movimientos (autorización temporal)
let __overrideToken = '';
let __overrideExpAt = 0; // timestamp ms

// Autodetección de base del API para entornos dev/NAS
let __apiBaseDetecting = null;
async function detectApiBase() {
    // Respetar si ya está definida externamente
    if (window.__API_BASE_URL && typeof window.__API_BASE_URL === 'string') return window.__API_BASE_URL;
    if (__apiBaseDetecting) return __apiBaseDetecting;
    __apiBaseDetecting = (async () => {
        const candidates = [];
        try {
            if (window.location && /^https?:/i.test(window.location.origin)) candidates.push(window.location.origin);
        } catch(_) {}
        candidates.push('http://localhost:3000');
        for (const base of candidates) {
            try {
                const resp = await fetch(base + '/api/auth/override-movimiento', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: '__ping__', password: '__ping__' })
                });
                // Considerar válido cualquier estado que no sea 404 (ruta inexistente)
                if (resp && resp.status !== 404) {
                    window.__API_BASE_URL = base;
                    return base;
                }
            } catch(_) { /* probar siguiente */ }
        }
        // Fallback final
        const fb = 'http://localhost:3000';
        window.__API_BASE_URL = fb;
        return fb;
    })();
    return __apiBaseDetecting;
}

function isOverrideValid() {
    if (!__overrideToken) return false;
    if (!__overrideExpAt) return false;
    return Date.now() < __overrideExpAt - 5_000; // colchón 5s
}

function showOverrideModal() {
    return new Promise((resolve, reject) => {
        const modal = document.getElementById('override-modal');
        const btnSubmit = document.getElementById('override-submit');
        const btnCancel = document.getElementById('override-cancel');
        const inputUser = document.getElementById('override-username');
        const inputPass = document.getElementById('override-password');
        const err = document.getElementById('override-error');
        if (!modal || !btnSubmit || !btnCancel || !inputUser || !inputPass) {
            reject(new Error('No se encontró el modal de autorización'));
            return;
        }
        // Endurecer contra autocompletado: limpiar y bloquear autofill
        try {
            inputUser.value = '';
            inputPass.value = '';
            inputUser.setAttribute('autocomplete', 'off');
            inputPass.setAttribute('autocomplete', 'new-password');
            // Patrón anti-autofill: readonly hasta focus explícito del usuario
            inputUser.readOnly = true;
            inputPass.readOnly = true;
            const unlock = (el)=>{
                // pequeño delay permite evitar sugerencias de autofill
                setTimeout(() => { el.readOnly = false; }, 50);
            };
            const onIUFocus = ()=> unlock(inputUser);
            const onIPFocus = ()=> unlock(inputPass);
            inputUser.addEventListener('focus', onIUFocus, { once: true });
            inputPass.addEventListener('focus', onIPFocus, { once: true });
        } catch(_) { /* noop */ }
        err.textContent = '';
        modal.classList.add('show');
        modal.setAttribute('aria-hidden', 'false');
        modal.removeAttribute('inert');
        setTimeout(() => { try { inputUser.focus(); } catch(_){} }, 0);

        const onCancel = () => { cleanup(); reject(new Error('cancelado')); };
        const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); onCancel(); } };
        const onSubmit = async () => {
            const username = inputUser.value.trim();
            const password = inputPass.value;
            if (!username || !password) {
                err.textContent = 'Usuario y contraseña requeridos';
                return;
            }
            btnSubmit.disabled = true;
            try {
                const otk = await requestOverrideToken(username, password);
                cleanup();
                resolve(otk);
            } catch (e) {
                err.textContent = e?.message || 'Autorización rechazada';
            } finally {
                btnSubmit.disabled = false;
            }
        };
        function cleanup() {
            modal.classList.remove('show');
            modal.setAttribute('aria-hidden', 'true');
            modal.setAttribute('inert', '');
            btnSubmit.removeEventListener('click', onSubmit);
            btnCancel.removeEventListener('click', onCancel);
            document.removeEventListener('keydown', onKey);
        }
        btnSubmit.addEventListener('click', onSubmit);
        btnCancel.addEventListener('click', onCancel);
        document.addEventListener('keydown', onKey);
    });
}

async function requestOverrideToken(username, password) {
    // Asegurar base del API (autodetección si es necesario)
    const base = (window.__API_BASE_URL && typeof window.__API_BASE_URL === 'string')
        ? window.__API_BASE_URL
        : await detectApiBase();
    const resp = await fetch(base + '/api/auth/override-movimiento', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    });
    if (!resp.ok) {
        const data = await resp.json().catch(()=>({}));
        throw new Error(data?.mensaje || `HTTP ${resp.status}`);
    }
    const data = await resp.json();
    const token = data?.override_token || '';
    if (!token) throw new Error('Token no recibido');
    __overrideToken = token;
    // Estimar expiración: el backend lo pone a 5m, guardamos ahora+4m50s
    __overrideExpAt = Date.now() + 4.83 * 60 * 1000;
    return token;
}

async function ensureOverrideToken(force = false) {
    if (!force && isOverrideValid()) return __overrideToken;
    // 1) Credenciales de override
    const otk = await showOverrideModal();
    // 2) Si hay PIN configurado, solicitarlo
    try {
        const configured = (localStorage.getItem('override_pin') || '').trim();
        if (configured) {
            await showPinModal();
        }
    } catch (_) { /* no-op */ }
    return otk;
}
const getAuthHeaders = (extra = {}) => {
    const token = getToken();
    return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
};

// ---------------- Select personalizado (UI de opciones estilizada y responsiva) ----------------
let __cselect_outside_handler_installed = false;

function closeAllCustomSelects(exceptWrapper) {
    document.querySelectorAll('.cselect-wrapper[data-open="1"]').forEach(w => {
        if (w !== exceptWrapper) {
            w.dataset.open = '0';
            const panel = w.__cPanel || w.querySelector('.cselect-panel');
            if (panel) {
                panel.style.display = 'none';
                // Si estaba porteado al body, devolverlo a su wrapper
                if (panel.parentElement === document.body) {
                    try { w.appendChild(panel); } catch (_) {}
                }
            }
        }
    });
}

function enhanceSelect(sel) {
    if (!sel || sel.dataset.enhanced === '1') return;

    // Contenedor para el select custom
    const wrapper = document.createElement('div');
    wrapper.className = 'cselect-wrapper';
    wrapper.style.cssText = [
        'position: relative;',
        'display: block;',
        'width: 100%;',
        'max-width: 100%;'
    ].join('');

    // Insertar wrapper y mover select dentro
    const parent = sel.parentNode;
    parent.insertBefore(wrapper, sel);
    wrapper.appendChild(sel);

    // Ocultar select nativo manteniendo comportamiento
    sel.style.position = 'absolute';
    sel.style.opacity = '0';
    sel.style.pointerEvents = 'none';
    sel.style.width = '0';
    sel.style.height = '0';
    sel.tabIndex = -1;

    // Área visible (display)
    const display = document.createElement('div');
    display.className = 'cselect-display';
    display.setAttribute('role', 'button');
    display.setAttribute('tabindex', '0');
    display.style.cssText = [
        'width:100%;',
        'min-height:40px;',
        'background:#fff;',
        'border:1px solid #cfd6df;',
        'border-radius:14px;',
        'padding:8px 40px 8px 12px;',
        'box-shadow:0 1px 2px rgba(16,24,40,0.06), inset 0 1px 0 rgba(255,255,255,0.6);',
        'display:flex;',
        'align-items:center;',
        'justify-content:space-between;',
        'cursor:pointer;',
        'color:#1f2937;',
        'font-weight:500;',
        'user-select:none;',
        'transition:box-shadow .2s ease, border-color .2s ease, transform .12s ease;'
    ].join('');

    const labelSpan = document.createElement('span');
    labelSpan.className = 'cselect-label';
    labelSpan.textContent = sel.options[sel.selectedIndex]?.textContent || '';
    // Estado placeholder (si la opción seleccionada es deshabilitada o sin valor)
    function updatePlaceholderState() {
        const opt = sel.options[sel.selectedIndex];
        const isPlaceholder = !sel.value || !opt || opt.disabled || opt.value === '';
        display.dataset.placeholder = isPlaceholder ? '1' : '0';
    }
    updatePlaceholderState();

    const caret = document.createElement('span');
    caret.setAttribute('aria-hidden', 'true');
    caret.style.cssText = [
        'position:absolute;',
        'right:12px;',
        'width:18px;',
        'height:18px;',
        'pointer-events:none;',
        `background:url("data:image/svg+xml,%3Csvg fill='none' stroke='%237c86a2' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' viewBox='0 0 24 24'%3E%3Cpath d='M19 9l-7 7-7-7'/%3E%3C/svg%3E") no-repeat center / 18px 18px;`
    ].join('');

    display.appendChild(labelSpan);
    display.appendChild(caret);

    // Panel de opciones
    const panel = document.createElement('div');
    panel.className = 'cselect-panel';
    // Referencia para manejo global
    wrapper.__cPanel = panel;
    panel.setAttribute('role', 'listbox');
    panel.style.cssText = [
        'position:absolute;',
        'left:0; right:0;',
        'top:calc(100% + 6px);',
        'background:#fff;',
        'border:1px solid #cfd6df;',
        'border-radius:12px;',
        'box-shadow:0 8px 24px rgba(16,24,40,0.16);',
        'max-height:240px;',
        'overflow:auto;',
        'display:none;',
        'z-index:2000;'
    ].join('');

    function buildOptions() {
        panel.innerHTML = '';
        Array.from(sel.options).forEach((opt) => {
            const item = document.createElement('div');
            item.className = 'cselect-option';
            item.setAttribute('role', 'option');
            item.dataset.value = opt.value;
            item.textContent = opt.textContent;
            item.style.cssText = [
                'padding:10px 12px;',
                'font-size:15px;',
                'line-height:1.4;',
                'cursor:pointer;',
                'color:#1f2937;',
                'background:#fff;'
            ].join('');
            if (opt.disabled) {
                item.style.color = '#9ca3af';
                item.style.cursor = 'not-allowed';
            }
            if (opt.selected) {
                item.style.background = '#e5f0ff';
                item.style.color = '#1B3C5E';
                item.dataset.active = '1';
            }
            item.addEventListener('click', () => {
                if (opt.disabled) return;
                sel.value = opt.value;
                sel.dispatchEvent(new Event('change', { bubbles: true }));
                labelSpan.textContent = opt.textContent;
                panel.querySelectorAll('.cselect-option[data-active="1"]').forEach(n => {
                    n.dataset.active = '0';
                    n.style.background = '#fff';
                    n.style.color = '#1f2937';
                });
                item.dataset.active = '1';
                item.style.background = '#e5f0ff';
                item.style.color = '#1B3C5E';
                wrapper.dataset.open = '0';
                panel.style.display = 'none';
            });
            item.addEventListener('mouseenter', () => { if (!opt.disabled) item.style.background = '#f3f4f6'; });
            item.addEventListener('mouseleave', () => {
                if (item.dataset.active === '1') { item.style.background = '#e5f0ff'; return; }
                item.style.background = '#fff';
            });
            panel.appendChild(item);
        });
    }

    buildOptions();

    function openPanel() {
        if (sel.disabled) return;
        closeAllCustomSelects(wrapper);
        wrapper.dataset.open = '1';
        // Posicionar como portal fijo al body para evitar overflow/clipping
        const rect = display.getBoundingClientRect();
        panel.style.position = 'fixed';
        panel.style.left = rect.left + 'px';
        panel.style.top = Math.round(rect.bottom + 6) + 'px';
        panel.style.width = rect.width + 'px';
        // Altura máxima visible en viewport
        const espacioAbajo = window.innerHeight - rect.bottom - 16;
        const maxAltura = Math.max(140, Math.min(240, espacioAbajo));
        panel.style.maxHeight = maxAltura + 'px';
        panel.style.zIndex = '9999';
        panel.style.display = 'block';
        if (panel.parentElement !== document.body) document.body.appendChild(panel);
        // Cerrar en scroll/resize para evitar desalineación
        window.addEventListener('scroll', closePanel, true);
        window.addEventListener('resize', closePanel, { once: true });
    }
    function closePanel() {
        wrapper.dataset.open = '0';
        panel.style.display = 'none';
        // Devolver panel al wrapper para mantener estructura
        try { if (panel.parentElement === document.body) wrapper.appendChild(panel); } catch (_) {}
        window.removeEventListener('scroll', closePanel, true);
    }

    display.addEventListener('click', () => {
        if (wrapper.dataset.open === '1') closePanel(); else openPanel();
    });
    display.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); openPanel(); }
        if (e.key === 'Escape') { e.preventDefault(); closePanel(); }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const opts = Array.from(sel.options).filter(o => !o.disabled);
            const idx = opts.findIndex(o => o.value === sel.value);
            const next = e.key === 'ArrowDown' ? Math.min(idx + 1, opts.length - 1) : Math.max(idx - 1, 0);
            if (next >= 0) {
                sel.value = opts[next].value;
                sel.dispatchEvent(new Event('change', { bubbles: true }));
                labelSpan.textContent = opts[next].textContent;
                buildOptions();
            }
        }
    });

    sel.addEventListener('change', () => {
        labelSpan.textContent = sel.options[sel.selectedIndex]?.textContent || '';
        updatePlaceholderState();
        buildOptions();
    });

    function applyDisabledState() {
        if (sel.disabled) {
            display.style.opacity = '0.6';
            display.style.cursor = 'not-allowed';
        } else {
            display.style.opacity = '1';
            display.style.cursor = 'pointer';
        }
    }
    applyDisabledState();

    wrapper.appendChild(display);
    wrapper.appendChild(panel);

    sel.dataset.enhanced = '1';

    if (!__cselect_outside_handler_installed) {
        document.addEventListener('click', (ev) => {
            const w = ev.target.closest('.cselect-wrapper');
            const inPanel = ev.target.closest('.cselect-panel');
            if (!w && !inPanel) closeAllCustomSelects(null);
        });
        __cselect_outside_handler_installed = true;
    }
}

function initCustomSelects() {
    const nodes = document.querySelectorAll('#inventoryCategory, #inventoryStock, #tipo_material, .tipo-operacion, .tipo-inventario');
    nodes.forEach(enhanceSelect);
}

// Función para detectar si es dispositivo móvil
function isMobileDevice() {
    return window.innerWidth <= 768 || 
           /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

// Función para mostrar/ocultar la imagen del lobo según el dispositivo
function toggleWolfImage() {
    // Solo ejecutar si estamos en la pantalla de inventario
    if (inventoryScreen.classList.contains('hidden')) {
        return; // No hacer nada si estamos en el login
    }
    
    if (isMobileDevice()) {
        wolfImage.style.display = 'none';
    } else {
        wolfImage.style.display = 'block';
    }
}

// ----- Scroll hint para tabla (fade a la derecha en móvil) -----
function updateTableScrollHint() {
    try {
        const container = document.querySelector('.table-container');
        if (!container) return;
        const hasOverflow = container.scrollWidth > container.clientWidth + 1;
        if (!hasOverflow) {
            container.classList.remove('scroll-hint', 'hide-hint');
            return;
        }
        container.classList.add('scroll-hint');
        const atEnd = Math.ceil(container.scrollLeft + container.clientWidth) >= container.scrollWidth - 1;
        container.classList.toggle('hide-hint', atEnd);
    } catch (_) {}
}

function bindTableScrollHint() {
    const container = document.querySelector('.table-container');
    if (!container) return;
    if (container.__hintBound) return;
    container.addEventListener('scroll', updateTableScrollHint, { passive: true });
    window.addEventListener('resize', updateTableScrollHint);
    container.__hintBound = true;
}

// Ejecutar al cargar la página
document.addEventListener('DOMContentLoaded', () => {
    toggleWolfImage();
    // Inicializar selects personalizados al cargar el DOM
    try { initCustomSelects(); } catch (e) { console.warn('Init custom selects falló', e); }
    try { initSingleSearchUI(); } catch (e) { console.warn('Init single search falló', e); }
    // Forzar enteros en input de cantidad del modo simple
    try { if (inputCantidadSingle) enforceIntegerInput(inputCantidadSingle); } catch (_) {}
    // Delegación global para inputs de cantidad en filas dinámicas
    try { initIntegerDelegation(); } catch (e) { console.warn('initIntegerDelegation falló', e); }
    // Bind de pista de scroll (si ya existe el contenedor)
    try { bindTableScrollHint(); updateTableScrollHint(); } catch(_){}

    // Cargar alertas solo si el rol lo permite (admin/supervisor)
    try {
        const rol = (typeof getCurrentUserRole === 'function') ? getCurrentUserRole() : null;
        if (btnAlerts && rol && rol !== 'operario') {
            loadAlertsStock().then(updateAlertsBadge).catch(()=>{});
            // Actualización periódica
            setInterval(() => {
                if (!inventoryScreen?.classList?.contains('hidden')) {
                    loadAlertsStock().then(updateAlertsBadge).catch(()=>{});
                }
            }, 60000);
        }
    } catch(_) {}
});

// Ejecutar cuando cambie el tamaño de la ventana
window.addEventListener('resize', toggleWolfImage);

// --------- Alertas de stock: funciones ---------
async function loadAlertsStock() {
    try {
        const resp = await fetch('/api/alertas-stock', { headers: getAuthHeaders() });
        if (!resp.ok) throw new Error('Error al cargar alertas');
        const rows = await resp.json();
        ALERTS_CACHE = Array.isArray(rows) ? rows : [];
        renderAlertsList(ALERTS_CACHE);
        return ALERTS_CACHE;
    } catch (e) {
        console.warn('No se pudieron cargar alertas', e);
        ALERTS_CACHE = [];
        renderAlertsList(ALERTS_CACHE);
        return [];
    }
}

function updateAlertsBadge() {
    if (!alertsBadge) return;
    const n = (ALERTS_CACHE || []).length;
    const prev = parseInt(alertsBadge.textContent || '0', 10) || 0;
    alertsBadge.textContent = String(n);
    alertsBadge.style.display = n > 0 ? 'flex' : 'none';
    if (n > prev) {
        // Reiniciar animación si estaba corriendo
        alertsBadge.classList.remove('badge-pulse');
        void alertsBadge.offsetWidth; // reflow para reiniciar animación
        alertsBadge.classList.add('badge-pulse');
        const remove = () => alertsBadge.classList.remove('badge-pulse');
        alertsBadge.addEventListener('animationend', remove, { once: true });
        setTimeout(remove, 800);
    }
}

function abrirModalAlertas() {
    if (!alertsModal) return;
    alertsModal.classList.add('show');
    alertsModal.setAttribute('aria-hidden', 'false');
}

function cerrarModalAlertas() {
    if (!alertsModal) return;
    alertsModal.classList.remove('show');
    alertsModal.setAttribute('aria-hidden', 'true');
}

// ===== Acciones de Administración (CRUD) - Navegación a admin.html =====
(function initAdminActions(){
  try {
    const btnAccess = document.getElementById('btn-admin-access');
    const btnUsers = document.getElementById('btn-admin-users');
    const btnProducts = document.getElementById('btn-admin-products');
    const go = (hash)=>{ window.location.href = `admin.html${hash ? '#' + hash : ''}`; };
    btnAccess?.addEventListener('click', ()=> go('access'));
    btnUsers?.addEventListener('click', ()=> go('users'));
    btnProducts?.addEventListener('click', ()=> go('products'));
  } catch(e) {
    console.warn('No se pudo inicializar acciones de Administración', e);
  }
})();

function renderAlertsList(items) {
    if (!alertsList || !alertsEmpty) return;
    alertsList.innerHTML = '';
    const list = Array.isArray(items) ? items : [];
    if (list.length === 0) {
        alertsEmpty.style.display = 'block';
        return;
    }
    alertsEmpty.style.display = 'none';
    list.forEach((a) => {
        const sevClass = (a.stock_actual <= 0) ? 'pill-red' : ((a.stock_actual <= (a.stock_minimo ?? 5)) ? 'pill-yellow' : 'pill-green');
        const code = a.codigo_barras || a.codigo || '';
        const desc = a.descripcion || a.nombre || a.nombre_material || a.descripcion_material || a.descripcion_producto || a.detalle || code;

        const card = document.createElement('div');
        card.className = 'alert-card';

        const info = document.createElement('div');
        info.className = 'alert-info';
        const title = document.createElement('div');
        title.className = 'alert-title';
        title.textContent = desc;
        const codeEl = document.createElement('div');
        codeEl.className = 'alert-code';
        codeEl.textContent = `Código: ${code}`;
        info.appendChild(title);
        info.appendChild(codeEl);

        const right = document.createElement('div');
        right.className = 'alert-right';
        const pill = document.createElement('span');
        pill.className = `pill ${sevClass}`;
        pill.textContent = String(a.stock_actual ?? 0);
        right.appendChild(pill);

        card.appendChild(info);
        card.appendChild(right);
        alertsList.appendChild(card);
    });
}

// Eventos del botón de campana y modal
btnAlerts?.addEventListener('click', async () => {
    await loadAlertsStock();
    updateAlertsBadge();
    abrirModalAlertas();
});
alertsRefreshBtn?.addEventListener('click', async () => {
    alertsRefreshBtn.disabled = true;
    try { await loadAlertsStock(); updateAlertsBadge(); } finally { alertsRefreshBtn.disabled = false; }
});
alertsCloseBtn?.addEventListener('click', cerrarModalAlertas);

// Cerrar al hacer clic fuera del contenido
alertsModal?.addEventListener('click', (e) => {
    if (e.target === alertsModal) cerrarModalAlertas();
});

// Cerrar con tecla ESC cuando modal está visible
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && alertsModal?.classList?.contains('show')) {
        cerrarModalAlertas();
    }
});

// Lógica para el inicio de sesión
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault(); // Evita que el formulario se envíe

    const username = usernameInput.value;
    const password = passwordInput.value;

    if (username && password) {
        await handleLogin(username, password);
    } else {
        alert('Por favor, completa todos los campos');
    }
});

// Cambiar de modo

// Tooltips breves para botones de modo (sin cambiar HTML)
(() => {
  try {
    if (btnModoSimple && !btnModoSimple.dataset.tip) {
      btnModoSimple.classList.add('has-tip');
      btnModoSimple.setAttribute('data-tip', 'Un solo material por operación');
      btnModoSimple.setAttribute('aria-label', 'Modo simple: un material');
    }
    if (btnModoMultiple && !btnModoMultiple.dataset.tip) {
      btnModoMultiple.classList.add('has-tip');
      btnModoMultiple.setAttribute('data-tip', 'Varios materiales en una sola operación');
      btnModoMultiple.setAttribute('aria-label', 'Modo múltiple: varios materiales');
    }
  } catch (_) { /* noop */ }
})();

btnModoSimple?.addEventListener('click', () => mostrarModo('simple'));
btnModoMultiple?.addEventListener('click', () => mostrarModo('multiple'));

// Resaltar botón activo
function marcarBotonActivo(modo) {
    if (!btnModoSimple || !btnModoMultiple) return;
    btnModoSimple.classList.toggle('active', modo === 'simple');
    btnModoMultiple.classList.toggle('active', modo === 'multiple');
}

// ===== Tooltips suaves para inputs/selects =====
function applySoftTip(el, text) {
  try {
    if (!el) return;
    // Si es un select mejor usar su display del select custom si existe
    const display = el.closest?.('.cselect-wrapper')?.querySelector?.('.cselect-display');
    let target = display || el;
    // En inputs/select/textarea nativos, los pseudo-elementos pueden no mostrarse.
    // En ese caso, usar el contenedor padre como ancla del tooltip.
    if (!display && (/^(INPUT|SELECT|TEXTAREA)$/).test(el.tagName)) {
      const parent = el.parentElement;
      if (parent) target = parent;
    }
    if (!target) return;
    if (!target.classList.contains('has-tip')) target.classList.add('has-tip');
    if (!target.classList.contains('tip-soft')) target.classList.add('tip-soft');
    if (!target.dataset.tip) target.setAttribute('data-tip', text);
    if (!target.getAttribute('aria-label')) target.setAttribute('aria-label', text);
  } catch(_) {}
}

// Asignar a filtros principales
applySoftTip(document.getElementById('inventorySearch'), 'Buscar por código o descripción');
applySoftTip(document.getElementById('inventoryCategory'), 'Filtra por categoría');
applySoftTip(document.getElementById('inventoryStock'), 'Filtra por stock/estado');

// Asignar en controles del modo simple
applySoftTip(typeof inputCodigoSingle !== 'undefined' ? inputCodigoSingle : document.getElementById('codigo_barras'), 'Código o descripción del material');
applySoftTip(document.getElementById('tipo_material'), 'Selecciona el tipo de material');

function mostrarModo(modo) {
    if (modo === 'simple') {
        singleSection.classList.remove('hidden');
        multiSection.classList.add('hidden');
    } else {
        singleSection.classList.add('hidden');
        multiSection.classList.remove('hidden');
        if (materialesLista.children.length === 0) agregarFilaMaterial();
    }
    marcarBotonActivo(modo);
}

// Modo por defecto
marcarBotonActivo('simple');

// ---------- Flujo original (single) ----------
inputCodigoSingle?.addEventListener('change', async () => {
    const codigoBarras = inputCodigoSingle.value.trim();
    if (!codigoBarras) return;
    const tipoSelEl = document.getElementById('tipo_material');
    // Completar tipo automáticamente si existe en cache
    const prodCache = (INVENTORY_CACHE || []).find(p => String(p.codigo_barras) === codigoBarras);
    if (prodCache && tipoSelEl) {
        tipoSelEl.value = prodCache.tipo;
        tipoSelEl.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const tipoSelect = tipoSelEl?.value;
    const tipo = tipoSelect || (prodCache && prodCache.tipo) || inferirTipoDesdeCodigo(codigoBarras);
    if (!tipo) {
        infoProductoDiv.innerHTML = '<p class="placeholder">Selecciona el tipo de material</p>';
        if (inlineCardSingle) { inlineCardSingle.style.display = 'none'; inlineCardSingle.innerHTML = ''; }
        return;
    }
    try {
        const response = await fetch(`/api/inventario/${tipo}/${encodeURIComponent(codigoBarras)}`, { headers: getAuthHeaders() });
        if (response.ok) {
            const data = await response.json();
            // Solo mostrar tarjeta compacta bajo el input
            if (inlineCardSingle) {
                renderInlineCard(inlineCardSingle, data);
            }
            // Ocultar/limpiar tarjeta grande
            infoProductoDiv.innerHTML = '';
            infoProductoDiv.style.display = 'none';
        } else {
            infoProductoDiv.innerHTML = '';
            infoProductoDiv.style.display = 'none';
            if (inlineCardSingle) { inlineCardSingle.style.display = 'none'; inlineCardSingle.innerHTML = ''; }
        }
    } catch (err) {
        console.error(err);
        infoProductoDiv.innerHTML = '';
        infoProductoDiv.style.display = 'none';
        if (inlineCardSingle) { inlineCardSingle.style.display = 'none'; inlineCardSingle.innerHTML = ''; }
    }
});

// Al cambiar el tipo en modo simple, refrescar tarjetas si hay código
document.getElementById('tipo_material')?.addEventListener('change', async () => {
    const codigo = inputCodigoSingle?.value?.trim();
    if (!codigo) return;
    const tipo = document.getElementById('tipo_material').value;
    if (!tipo) return;
    const data = await cargarInfoProducto(tipo, codigo, null, null);
    // Mostrar solo tarjeta compacta bajo el input
    if (inlineCardSingle) renderInlineCard(inlineCardSingle, data);
    // Ocultar/limpiar tarjeta grande
    infoProductoDiv.innerHTML = '';
    infoProductoDiv.style.display = 'none';
});

async function actualizarStockSingle(operacion) {
    const codigoBarras = inputCodigoSingle.value.trim();
    const rawCantidad = parseFloat(inputCantidadSingle.value);
    const cantidad = Math.trunc(rawCantidad);
    const tipoMaterial = document.getElementById('tipo_material').value; // Obtener el tipo seleccionado
    
    if (!codigoBarras || !Number.isFinite(cantidad) || cantidad <= 0) {
        mensajeEstado.textContent = 'Por favor, ingresa un código y una cantidad válida.';
        return;
    }
    if (cantidad < 1) {
        mensajeEstado.textContent = 'La cantidad debe ser un entero mayor a 0.';
        return;
    }
    if (!tipoMaterial) {
        mensajeEstado.textContent = 'Selecciona el tipo de material.';
        return;
    }
    
    try {
        const response = await fetch('/api/actualizar-stock', {
            method: 'POST',
            headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ tipo: tipoMaterial, codigoBarras, cantidad, operacion })
        });
        const data = await response.json();
        if (response.ok) {
            // La API ahora devuelve un mensaje claro y el nuevo stock.
            mensajeEstado.textContent = data.mensaje || 'Operación exitosa.';
            
            // Actualizar la UI con la información que ya tenemos, sin hacer otra llamada.
            const descripcionHTML = infoProductoDiv.querySelector('p:first-child')?.innerHTML || `<strong>Código:</strong> ${codigoBarras}`;
            infoProductoDiv.innerHTML = `
                <p>${descripcionHTML}</p>
                <p><strong>Stock Actual:</strong> ${data.nuevoStock}</p>
            `;
            mostrarToastCheck('Movimiento registrado');
            // recargar inventario en segundo plano
            try { loadInventory(); } catch(_){}
        } else {
            mensajeEstado.textContent = data.mensaje || 'Error en la operación';
        }
    } catch (error) {
        console.error('Error:', error);
        mensajeEstado.textContent = 'Error al conectar con el servidor';
    }
}

btnEntrada?.addEventListener('click', () => abrirMovimientoSimple('entrada'));
btnSalida?.addEventListener('click', () => abrirMovimientoSimple('salida'));
btnScanSingle?.addEventListener('click', () => {
    inputCodigoActivo = inputCodigoSingle;
    abrirScanner();
});

// Utilidad: detectar tipo por patrón conocido; si contiene "-REN-" será renta
function inferirTipoDesdeCodigo(codigo) {
    if (!codigo) return 'venta';
    return codigo.includes('-REN-') ? 'renta' : 'venta';
}

// Crear una fila de material
function crearElementoFila() {
    const fila = document.createElement('div');
    fila.className = 'material-fila';

    const dlId = `dl-mat-${++AUTOCOMPLETE_SEQ}`;

    fila.innerHTML = `
        
        <div class="hstack">
            <input type="text" class="codigo-barras" placeholder="Código o descripción" list="${dlId}" />
            <button type="button" class="escanear-codigo btn btn-secondary" aria-label="Escanear">
                <img src="imagenes/Qr.png" alt="Escanear" class="icon-qr" />
            </button>
            <button type="button" class="buscar-material btn btn-secondary" aria-label="Buscar" title="Buscar materiales">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/>
                    <path d="M20 20L17 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
            </button>
        </div>
        <datalist id="${dlId}"></datalist>

        <select class="tipo-operacion">
            <option value="" selected disabled hidden>Selecciona operación</option>
            <option value="entrada">Entrada</option>
            <option value="salida">Salida</option>
        </select>
        
        <select class="tipo-inventario">
            <option value="" selected disabled hidden>Tipo de material</option>
            <option value="venta">Venta</option>
            <option value="renta">Renta</option>
        </select>
        
        <input type="number" min="0.01" step="0.01" class="cantidad" placeholder="Cantidad" />
        <div class="product-info-card mini inline-card" style="display:none;"></div>
        <button type="button" class="eliminar-fila">Eliminar</button>
        <span class="info-stock" style="font-size:12px; color:#555;"></span>
    `;

    const inputCodigo = fila.querySelector('.codigo-barras');
    const datalist = fila.querySelector(`#${CSS.escape(dlId)}`);
    const selectTipoInv = fila.querySelector('.tipo-inventario');
    const selectOperacion = fila.querySelector('.tipo-operacion');
    const inputCantidad = fila.querySelector('.cantidad');
    const infoStock = fila.querySelector('.info-stock');
    const cardInline = fila.querySelector('.inline-card');

    // Mejorar UI de selects (custom) en filas dinámicas
    enhanceSelect(selectOperacion);
    enhanceSelect(selectTipoInv);

    // Tooltips suaves para controles de la fila
    try {
        applySoftTip(inputCodigo, 'Código o descripción');
        applySoftTip(selectOperacion, 'Elige si es entrada o salida');
        applySoftTip(selectTipoInv, 'Selecciona el tipo de material');
        applySoftTip(inputCantidad, 'Cantidad (entero)');
    } catch(_) {}

    // Marcar wrappers para layout (operación y tipo) en la misma fila
    try {
        const opWrap = selectOperacion?.closest('.cselect-wrapper');
        if (opWrap) opWrap.classList.add('fg-operacion');
        const tipoWrap = selectTipoInv?.closest('.cselect-wrapper');
        if (tipoWrap) tipoWrap.classList.add('fg-tipo');
    } catch(_) {}

    // Construir datalist según lo que se escriba
    function buildOptions(query) {
        if (!datalist) return;
        const q = (query || '').toLowerCase();
        const items = (Array.isArray(INVENTORY_CACHE) ? INVENTORY_CACHE : [])
            .filter(p => {
                if (!q) return true;
                const cod = (p.codigo_barras || '').toLowerCase();
                const desc = (p.descripcion || '').toLowerCase();
                return cod.includes(q) || desc.includes(q);
            })
            .slice(0, 50);
        datalist.innerHTML = items.map(p => {
            const val = (p.codigo_barras || '').replace(/"/g, '&quot;');
            const lab = (p.descripcion || '').replace(/"/g, '&quot;');
            return `<option value="${val}" label="${lab} (${p.tipo})"></option>`;
        }).join('');
    }
    buildOptions('');

    inputCodigo.addEventListener('input', () => buildOptions(inputCodigo.value));

    // Al cambiar código, cargar info y completar tipo si hay match exacto
    inputCodigo.addEventListener('change', async () => {
        const codigo = inputCodigo.value.trim();
        if (!codigo) return;
        // Si coincide con un producto del cache, completar tipo automáticamente
        const prod = (INVENTORY_CACHE || []).find(p => String(p.codigo_barras) === codigo);
        if (prod && prod.tipo && selectTipoInv) {
            selectTipoInv.value = prod.tipo;
            selectTipoInv.dispatchEvent(new Event('change', { bubbles: true }));
        }
        // Ya no usamos info-desc textual (mostramos tarjeta compacta debajo de Cantidad)
        const tipo = selectTipoInv.value || (prod && prod.tipo) || '';
        if (!tipo) { infoStock.textContent = ' | Selecciona tipo de material'; return; }
        const data = await cargarInfoProducto(tipo, codigo, infoStock, null);
        if (cardInline) renderInlineCard(cardInline, data);
    });

    // También al cambiar tipo
    selectTipoInv.addEventListener('change', async () => {
        const codigo = inputCodigo.value.trim();
        if (!codigo) return;
        const tipo = selectTipoInv.value;
        if (!tipo) { infoStock.textContent = ' | Selecciona tipo de material'; return; }
        const data = await cargarInfoProducto(tipo, codigo, infoStock, null);
        if (cardInline) renderInlineCard(cardInline, data);
    });

    // Botón escanear
    fila.querySelector('.escanear-codigo').addEventListener('click', () => {
        inputCodigoActivo = inputCodigo;
        abrirScanner();
    });

    // Botón buscar (lupa): enfoca el input y llena lista con las primeras opciones
    fila.querySelector('.buscar-material').addEventListener('click', () => {
        buildOptions('');
        inputCodigo.focus();
        // Tip: algunos navegadores abren el datalist con ArrowDown
        try {
            const ev = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true });
            inputCodigo.dispatchEvent(ev);
        } catch (_) {}
    });

    // Eliminar fila
    fila.querySelector('.eliminar-fila').addEventListener('click', () => {
        fila.remove();
    });

    return fila;
}

function agregarFilaMaterial() {
    const nuevaFila = crearElementoFila();
    // Marcar los form-group de Operación y Tipo para layout responsivo
    try {
        const opFG = nuevaFila.querySelector('.tipo-operacion')?.closest('.cselect-wrapper');
        if (opFG) opFG.classList.add('fg-operacion');
        const tipoFG = nuevaFila.querySelector('.tipo-inventario')?.closest('.cselect-wrapper');
        if (tipoFG) tipoFG.classList.add('fg-tipo');
    } catch(_) {}
    // Aplicar selección global si existe
    try {
        const go = document.getElementById('global-operacion')?.value || '';
        const gt = document.getElementById('global-tipo')?.value || '';
        if (go) {
            const selOp = nuevaFila.querySelector('.tipo-operacion');
            if (selOp) {
                selOp.value = go;
                selOp.dispatchEvent(new Event('change', { bubbles: true }));
                setSelectDisabled(selOp, true);
                try {
                    const wrap = selOp.closest('.cselect-wrapper');
                    if (wrap) wrap.classList.add('row-global');
                } catch(_) {}
            }
        }
        if (gt) {
            const selTipo = nuevaFila.querySelector('.tipo-inventario');
            if (selTipo) {
                selTipo.value = gt;
                selTipo.dispatchEvent(new Event('change', { bubbles: true }));
                setSelectDisabled(selTipo, true);
                try {
                    const wrap = selTipo.closest('.cselect-wrapper');
                    if (wrap) wrap.classList.add('row-global');
                } catch(_) {}
            }
        }
        // Marcar estilo visual si hay globales aplicados
        if (go || gt) {
            try { nuevaFila.classList.add('global-applied'); } catch(_){}
        } else {
            try { nuevaFila.classList.remove('global-applied'); } catch(_){}
        }
    } catch(_) {}
    materialesLista.appendChild(nuevaFila);
}

agregarMaterialBtn.addEventListener('click', agregarFilaMaterial);

// Selectores globales (modo múltiple): propagan valores a todas las filas
(function initGlobalSelectors(){
    const gOp = document.getElementById('global-operacion');
    const gTipo = document.getElementById('global-tipo');
    try { if (typeof enhanceSelect === 'function') { if (gOp) enhanceSelect(gOp); if (gTipo) enhanceSelect(gTipo); } } catch(_){}
    // Helper: resaltar select global cuando hay valor
    const toggleGlobalHighlight = (el) => {
        if (!el) return;
        const has = !!el.value;
        try {
            el.classList.toggle('global-selected', has);
            const wrap = el.closest('.cselect-wrapper');
            if (wrap) wrap.classList.toggle('global-selected', has);
        } catch(_){}
    };
    // Helper: habilitar/deshabilitar selects por fila según estado global actual
    const applyDisabledState = () => {
        const opSet = !!(gOp && gOp.value);
        const tipoSet = !!(gTipo && gTipo.value);
        document.querySelectorAll('#materiales-lista .material-fila').forEach(fila => {
            const selOp = fila.querySelector('.tipo-operacion');
            const selTipo = fila.querySelector('.tipo-inventario');
            if (selOp) setSelectDisabled(selOp, opSet);
            if (selTipo) setSelectDisabled(selTipo, tipoSet);
            // Marcar envoltorios visuales por select
            try {
                const wOp = selOp ? selOp.closest('.cselect-wrapper') : null;
                if (wOp) wOp.classList.toggle('row-global', opSet);
                const wTipo = selTipo ? selTipo.closest('.cselect-wrapper') : null;
                if (wTipo) wTipo.classList.toggle('row-global', tipoSet);
            } catch(_) {}
            // Visual: fondo azul claro cuando hay global activo
            try {
                if (opSet || tipoSet) fila.classList.add('global-applied');
                else fila.classList.remove('global-applied');
            } catch(_){}
        });
        toggleGlobalHighlight(gOp);
        toggleGlobalHighlight(gTipo);
    };
    if (gOp) {
        gOp.addEventListener('change', () => {
            const val = gOp.value;
            document.querySelectorAll('#materiales-lista .material-fila .tipo-operacion').forEach(sel => {
                try {
                    if (val) {
                        sel.value = val;
                        sel.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    setSelectDisabled(sel, !!val);
                } catch(_){}
            });
            toggleGlobalHighlight(gOp);
            applyDisabledState();
        });
    }
    if (gTipo) {
        gTipo.addEventListener('change', () => {
            const val = gTipo.value;
            document.querySelectorAll('#materiales-lista .material-fila .tipo-inventario').forEach(sel => {
                try {
                    if (val) {
                        sel.value = val;
                        sel.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    setSelectDisabled(sel, !!val);
                } catch(_){}
            });
            toggleGlobalHighlight(gTipo);
            applyDisabledState();
        });
    }
    // Aplicar estado inicial de bloqueo si ya hay valores cargados
    applyDisabledState();
})();

// Marcar form-groups en filas existentes al cargar (por compatibilidad CSS sin :has)
(function tagExistingRowGroups(){
    try {
        document.querySelectorAll('#materiales-lista .material-fila').forEach(fila => {
            const opFG = fila.querySelector('.tipo-operacion')?.closest('.form-group');
            if (opFG) opFG.classList.add('fg-operacion');
            const tipoFG = fila.querySelector('.tipo-inventario')?.closest('.form-group');
            if (tipoFG) tipoFG.classList.add('fg-tipo');
        });
    } catch(_) {}
})();

// Utilidad: deshabilitar select y su wrapper estilizado si existe
function setSelectDisabled(selectEl, disabled) {
    try {
        selectEl.disabled = !!disabled;
        const wrap = selectEl.closest('.cselect-wrapper');
        if (wrap) {
            wrap.style.pointerEvents = disabled ? 'none' : '';
            wrap.style.opacity = disabled ? '0.6' : '';
        }
    } catch(_) {}
}

// Cargar info de un producto y mostrar stock y/o descripción pequeña
async function cargarInfoProducto(tipo, codigo, infoElement, infoDescElement) {
    try {
        const response = await fetch(`/api/inventario/${tipo}/${encodeURIComponent(codigo)}`, { headers: getAuthHeaders() });
        if (response.ok) {
            const data = await response.json();
            if (infoElement) infoElement.textContent = ` | Stock: ${data.stock ?? 0}`;
            if (infoDescElement) infoDescElement.textContent = data.descripcion ?? '';
            return data;
        } else {
            if (infoElement) infoElement.textContent = ' | Producto no encontrado';
            if (infoDescElement) infoDescElement.textContent = '';
            return null;
        }
    } catch (err) {
        console.error(err);
        if (infoElement) infoElement.textContent = ' | Error de conexión';
        return null;
    }
}

function renderInlineCard(container, data) {
    if (!container) return;
    if (!data) { container.style.display = 'none'; container.innerHTML = ''; return; }
    const foto = data.foto || 'imagenes/User.png';
    const estado = calcularEstadoStock(Number(data.stock || 0));
    container.innerHTML = `
        <img src="${foto}" alt="Producto" onerror="this.src='imagenes/User.png'"/>
        <div class="product-info-content">
            <div class="product-title">${escapeHtml(data.descripcion || '')}</div>
            <div class="product-meta">
                <span class="pill-state ${estado.clase}">${estado.icono} ${estado.texto}</span>
                <span class="product-stock"><strong>Stock:</strong> ${data.stock ?? 0}</span>
            </div>
        </div>
    `;
    container.style.display = '';
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Utilidades de validación para modo múltiple
function limpiarErroresFila(fila) {
    fila.querySelectorAll('.codigo-barras, .cantidad').forEach(el => {
        try { el.style.borderColor = ''; el.removeAttribute('title'); } catch(_) {}
    });
    fila.querySelectorAll('.cselect-wrapper').forEach(w => { try { w.style.borderColor = ''; w.removeAttribute('title'); } catch(_) {} });
}

function marcarError(el, msg) {
    try { el.style.borderColor = '#e02424'; el.setAttribute('title', msg || 'Campo requerido'); } catch(_) {}
}

// Validar campos obligatorios del comprobante (modal de movimiento)
function validarCamposComprobante() {
    const ids = ['mov-destino', 'mov-motivo', 'mov-conductor', 'mov-placas', 'mov-fecha'];
    let firstInvalid = null;
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const raw = (el.value ?? '').toString();
        const val = el.type === 'datetime-local' ? raw : raw.trim();
        if (!val) {
            try { el.classList.add('input-error'); } catch(_){}
            if (!firstInvalid) firstInvalid = el;
        } else {
            try { el.classList.remove('input-error'); } catch(_){}
        }
    });
    if (firstInvalid) {
        try { firstInvalid.focus(); } catch(_){}
        return false;
    }
    return true;
}

function validarFilasMulti() {
    const filas = Array.from(document.querySelectorAll('#materiales-lista .material-fila'));
    let ok = true;
    let errores = 0;
    for (const fila of filas) {
        limpiarErroresFila(fila);
        const selOperacion = fila.querySelector('.tipo-operacion');
        const selTipo = fila.querySelector('.tipo-inventario');
        const inpCodigo = fila.querySelector('.codigo-barras');
        const inpCantidad = fila.querySelector('.cantidad');
        const op = selOperacion?.value || '';
        const tipo = selTipo?.value || '';
        const codigo = inpCodigo?.value?.trim() || '';
        const n = Math.trunc(parseFloat(inpCantidad?.value || '0'));
        if (!op) { ok = false; errores++; if (selOperacion) marcarError(selOperacion.closest('.cselect-wrapper') || selOperacion, 'Selecciona operación'); }
        if (!tipo) { ok = false; errores++; if (selTipo) marcarError(selTipo.closest('.cselect-wrapper') || selTipo, 'Selecciona tipo'); }
        if (!codigo) { ok = false; errores++; if (inpCodigo) marcarError(inpCodigo, 'Ingresa código'); }
        if (!Number.isFinite(n) || n < 1) { ok = false; errores++; if (inpCantidad) marcarError(inpCantidad, 'Cantidad entera >= 1'); }
    }
    return { ok, errores, filas: filas.length };
}

// Enviar múltiples movimientos en serie
movimientosForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    mensajeEstado.textContent = '';
    const v = validarFilasMulti();
    if (!v.ok) {
        mensajeEstado.textContent = 'Completa todos los campos requeridos (operación, tipo, código y cantidad entera).';
        return;
    }
    const items = construirItemsDesdeMulti();
    if (items.length === 0) {
        mensajeEstado.textContent = 'Agrega al menos un material válido.';
        return;
    }
    console.log('[Modal] Envío múltiple: items construidos =', items.length, items);
    abrirModalMovimientos({ contexto: 'multiple', items });
});

// Construir ítems desde las filas del modo múltiple
function construirItemsDesdeMulti() {
    const filas = Array.from(document.querySelectorAll('#materiales-lista .material-fila'));
    const items = [];
    for (const fila of filas) {
        const operacion = fila.querySelector('.tipo-operacion')?.value || '';
        const tipo = fila.querySelector('.tipo-inventario')?.value || '';
        const codigoBarras = fila.querySelector('.codigo-barras')?.value?.trim() || '';
        const rawCantidad = parseFloat(fila.querySelector('.cantidad')?.value || '0');
        const cantidad = Math.trunc(rawCantidad);
        if (!operacion || !tipo || !codigoBarras || !Number.isFinite(cantidad) || cantidad <= 0) continue;
        if (cantidad < 1) continue;
        // Añadir descripcion solo para visualización en modal (no afecta backend)
        let descripcion = '';
        try {
            const prod = (INVENTORY_CACHE || []).find(p => String(p.codigo_barras) === String(codigoBarras));
            descripcion = prod?.descripcion || '';
        } catch(_){ descripcion = ''; }
        items.push({ operacion, tipo, codigoBarras, cantidad, descripcion });
    }
    return items;
}

// Abrir modal para flujo simple
async function abrirMovimientoSimple(operacion) {
    const codigoBarras = inputCodigoSingle?.value?.trim();
    const rawCantidad = parseFloat(inputCantidadSingle?.value || '0');
    const cantidad = Math.trunc(rawCantidad);
    const tipo = document.getElementById('tipo_material')?.value || '';
    if (!codigoBarras || !Number.isFinite(cantidad) || cantidad <= 0) {
        mensajeEstado.textContent = 'Por favor, ingresa un código y una cantidad válida.';
        return;
    }
    if (cantidad < 1) {
        mensajeEstado.textContent = 'La cantidad debe ser un entero mayor a 0.';
        return;
    }
    if (!tipo) {
        mensajeEstado.textContent = 'Selecciona el tipo de material.';
        return;
    }
    // intentar obtener descripción desde cache
    const prod = (INVENTORY_CACHE || []).find(p => String(p.codigo_barras) === codigoBarras);
    const descripcion = prod?.descripcion || '';
    abrirModalMovimientos({ contexto: 'simple', items: [{ operacion, tipo, codigoBarras, cantidad, descripcion }] });
}

function abrirModalMovimientos({ contexto, items }) {
    MOV_CTX = { contexto, items: Array.isArray(items) ? items : [] };
    // Título
    const haySalida = MOV_CTX.items.some(it => it.operacion === 'salida');
    const hayEntrada = MOV_CTX.items.some(it => it.operacion === 'entrada');
    let titulo = 'Registrar movimiento';
    if (contexto === 'simple') titulo = `Registrar ${MOV_CTX.items[0]?.operacion === 'salida' ? 'Salida' : 'Entrada'}`;
    else if (haySalida && hayEntrada) titulo = 'Registrar movimientos';
    else if (haySalida) titulo = 'Registrar Salidas';
    else if (hayEntrada) titulo = 'Registrar Entradas';
    if (movModalTitle) movModalTitle.textContent = titulo;

    // Ajustar labels y visibilidad segun tipo de operación
    const lblDestino = document.querySelector('label[for="mov-destino"]');
    const lblMotivo = document.querySelector('label[for="mov-motivo"]');
    const grpPlacas = movPlacas ? movPlacas.closest('.form-group') : null;
    const grpMotivo = movMotivo ? movMotivo.closest('.form-group') : null;
    if (haySalida && !hayEntrada) {
        if (lblDestino) lblDestino.textContent = 'Destino del material';
        if (lblMotivo) lblMotivo.textContent = 'Motivo de salida';
        if (grpPlacas) grpPlacas.style.display = '';
        if (grpMotivo) grpMotivo.style.display = '';
        if (movDestino) movDestino.placeholder = 'Ej. Obra Parque Centro';
        if (movMotivo) movMotivo.placeholder = 'Ej. Envío a obra / Ajuste / Cliente';
        if (movConductor) movConductor.placeholder = 'Nombre del chofer';
        if (movPlacas) movPlacas.placeholder = 'ABC-123';
    } else if (hayEntrada && !haySalida) {
        if (lblDestino) lblDestino.textContent = 'Origen del material';
        if (lblMotivo) lblMotivo.textContent = 'Motivo de entrada';
        if (grpPlacas) grpPlacas.style.display = 'none';
        if (grpMotivo) grpMotivo.style.display = '';
        if (movDestino) movDestino.placeholder = 'Ej. Proveedor / Obra (de retorno)';
        if (movMotivo) movMotivo.placeholder = 'Ej. Recepción de proveedor / Devolución / Ajuste';
        if (movConductor) movConductor.placeholder = 'Nombre del chofer';
    } else {
        // Mixto (múltiples con entrada y salida): usar etiquetas neutras y mostrar placas
        if (lblDestino) lblDestino.textContent = 'Destino/Origen del material';
        if (lblMotivo) lblMotivo.textContent = 'Motivo';
        if (grpPlacas) grpPlacas.style.display = '';
        if (grpMotivo) grpMotivo.style.display = '';
        if (movDestino) movDestino.placeholder = 'Ej. Obra o Proveedor';
        if (movMotivo) movMotivo.placeholder = 'Ej. Envío/Recepción/Devolución/Ajuste';
        if (movConductor) movConductor.placeholder = 'Nombre del chofer';
        if (movPlacas) movPlacas.placeholder = 'ABC-123';
    }

    // Tabla
    movTbody.innerHTML = '';
    MOV_CTX.items.forEach(({ cantidad, descripcion, codigoBarras, tipo }) => {
        const tr = document.createElement('tr');
        const qty = Number(cantidad) || 0;
        // Fallback: si no viene descripcion (modo múltiple), obtener de cache
        let descTxt = descripcion || '';
        if (!descTxt && window.INVENTORY_CACHE && Array.isArray(INVENTORY_CACHE)) {
            const prod = INVENTORY_CACHE.find(p => String(p.codigo_barras) === String(codigoBarras));
            descTxt = prod?.descripcion || '';
        }
        const desc = escapeHtml(descTxt);
        const code = escapeHtml(String(codigoBarras || ''));
        tr.innerHTML = `
            <td class="col-cant">${qty}</td>
            <td class="col-desc"><span class="info-desc"></span></td>
            <td class="col-code"><code>${code}</code></td>
        `;
        const spanDesc = tr.querySelector('.info-desc');
        const PROVISIONAL = 'Buscando…';
        spanDesc.textContent = desc || PROVISIONAL;
        // Si sigue vacío, intenta resolverlo consultando al backend
        (async () => {
            // Solo omitir si ya tenemos una descripción real (no provisional)
            if (spanDesc.textContent && spanDesc.textContent !== PROVISIONAL) return;
            try {
                if (tipo && codigoBarras) {
                    console.debug('[Modal] Buscando descripción por tipo', { tipo, codigoBarras });
                    await cargarInfoProducto(tipo, codigoBarras, null, spanDesc);
                    if (spanDesc.textContent && spanDesc.textContent !== PROVISIONAL) return;
                }
                // Fallback sin tipo: probar venta y luego renta
                if (codigoBarras) {
                    console.debug('[Modal] Fallback venta', { codigoBarras });
                    await cargarInfoProducto('venta', codigoBarras, null, spanDesc);
                    if (spanDesc.textContent && spanDesc.textContent !== PROVISIONAL) return;
                    console.debug('[Modal] Fallback renta', { codigoBarras });
                    await cargarInfoProducto('renta', codigoBarras, null, spanDesc);
                }
            } catch(_) {}
            // Si aún vacío o quedó en provisional, mostrar un texto claro (usar código como último recurso)
            if (!spanDesc.textContent || spanDesc.textContent === PROVISIONAL) {
                spanDesc.textContent = code ? `(${code})` : 'Sin descripción';
            }
        })();
        movTbody.appendChild(tr);
    });
    // Autocompletar SIEMPRE fecha/hora (editable por el usuario)
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    if (movFecha) {
        movFecha.value = `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
        try { movFecha.setAttribute('readonly', ''); } catch(_) {}
        try { movFecha.disabled = true; } catch(_) {}
    }
    if (movFechaHelp) movFechaHelp.textContent = 'Fecha y hora autocompletadas.';

    // Mostrar modal
    if (!movementModal) { console.error('[Modal] movementModal no encontrado'); return; }
    console.log('[Modal] Abrir modal. Contexto =', contexto, 'Items =', MOV_CTX.items.length);
    movementModal.classList.add('show');
    movementModal.setAttribute('aria-hidden', 'false');
    try { movementModal.focus(); } catch(_) {}
    try { movementModal.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch(_) {}
    // Verificación diferida de visibilidad
    setTimeout(() => {
        const cs = window.getComputedStyle(movementModal);
        console.log('[Modal] Estado tras abrir -> display:', cs.display, 'z-index:', cs.zIndex, 'clases:', movementModal.className);
    }, 50);
}

function cerrarModalMovimientos() {
    if (!movementModal) return;
    movementModal.classList.remove('show');
    movementModal.setAttribute('aria-hidden', 'true');
    console.log('[Modal] Cerrar modal');
}

movCancelBtn?.addEventListener('click', cerrarModalMovimientos);

movConfirmBtn?.addEventListener('click', async () => {
    console.debug('[MovConfirm] Click iniciado. MOV_CTX =', MOV_CTX);
    if (!MOV_CTX || !Array.isArray(MOV_CTX.items) || MOV_CTX.items.length === 0) {
        console.warn('[MovConfirm] Contexto vacío, se cierra el modal.');
        cerrarModalMovimientos();
        return;
    }
    // 0) Solicitar autorización previa (override) SIEMPRE, antes de validar, para visualizar el flujo
    try {
        const rolActual = getCurrentUserRole();
        console.debug('[MovConfirm] Rol actual =', rolActual);
        console.debug('[MovConfirm] Solicitando autorización override (forzado)…');
        await ensureOverrideToken(true);
        console.debug('[MovConfirm] Autorización override concedida');
    } catch (authErr) {
        mensajeEstado.textContent = authErr?.message || 'Autorización necesaria para continuar';
        console.warn('[MovConfirm] Autorización override rechazada/cancelada', authErr);
        return; // abortar flujo
    }

    // 1) Validar datos obligatorios del comprobante DESPUÉS de autorizar, para permitir ver la modal de override
    if (!validarCamposComprobante()) {
        console.warn('[MovConfirm] Validación de campos del comprobante falló');
        try { (document.getElementById('mov-modal-title')||{}).textContent = (document.getElementById('mov-modal-title')?.textContent || 'Registrar movimiento'); } catch(_){ }
        try { if (mensajeEstado) mensajeEstado.textContent = 'Completa los campos obligatorios del comprobante.'; } catch(_){ }
        return;
    }

    // 2) Deshabilitar botón y continuar con el proceso
    movConfirmBtn.disabled = true;
    movConfirmBtn.setAttribute('aria-busy', 'true');
    movConfirmBtn.textContent = 'Procesando…';
    try {
        // 3) Enviar movimientos al backend en grupos transaccionales
        console.debug('[MovConfirm] Enviando movimientos transaccional. Items =', MOV_CTX.items);
        const resultResumen = await registrarMovimientosTransaccional(MOV_CTX.items);
        console.debug('[MovConfirm] Resumen de registro =', resultResumen);

        // 4) Confirmar si desea imprimir
        const deseaImprimir = await confirmarImpresionModal();
        console.debug('[MovConfirm] ¿Desea imprimir? =>', deseaImprimir);
        if (deseaImprimir) {
            // Abrir placeholders inmediatamente (gesto del usuario) para evitar bloqueos en iOS/Android
            const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
            const placeholderWins = [];
            if (isMobile) {
                try {
                    // Hasta 2 comprobantes (E y S). Abrimos 2 placeholders y usaremos los necesarios
                    placeholderWins.push(window.open('about:blank', '_blank'));
                    placeholderWins.push(window.open('about:blank', '_blank'));
                } catch(_) {}
            }
            try {
                // 3) Construir datos y HTML de comprobante
                const base = construirDatosComprobante();
                const htmlFull = construirHTMLComprobante(base);
                const movTipo = determinarTipoMovimiento(base.items);

                // 3.1) Guardar PDF(s) y recolectar URLs públicas para móviles
                const pdfUrls = [];
                if (movTipo === 'movimiento') {
                    const dataEntrada = datosPorTipoOperacion(base, 'entrada');
                    const dataSalida = datosPorTipoOperacion(base, 'salida');
                    if ((dataEntrada.items || []).length > 0) {
                        const htmlE = construirHTMLComprobante(dataEntrada);
                        const rE = await guardarComprobantePDFServidor(htmlE, 'entrada', base.fechaIso, base.folio + '-E');
                        if (rE && rE.ok && rE.publicUrl) pdfUrls.push(rE.publicUrl);
                    }
                    if ((dataSalida.items || []).length > 0) {
                        const htmlS = construirHTMLComprobante(dataSalida);
                        const rS = await guardarComprobantePDFServidor(htmlS, 'salida', base.fechaIso, base.folio + '-S');
                        if (rS && rS.ok && rS.publicUrl) pdfUrls.push(rS.publicUrl);
                    }
                } else {
                    const r = await guardarComprobantePDFServidor(htmlFull, movTipo, base.fechaIso, base.folio);
                    if (r && r.ok && r.publicUrl) pdfUrls.push(r.publicUrl);
                }

                // 3.2) En móviles, cargar PDFs en placeholders; si no hay, fallback a impresión HTML
                if (isMobile && pdfUrls.length > 0) {
                    const origin = window.location.origin.replace(/\/$/, '');
                    pdfUrls.forEach((u, i) => {
                        const abs = /^https?:\/\//i.test(u) ? u : `${origin}${u.startsWith('/') ? '' : '/'}${u}`;
                        const w = placeholderWins[i];
                        if (w && !w.closed) {
                            try { w.location.href = abs; w.focus(); } catch(_) {}
                        } else {
                            // Si el placeholder falló, intento abrir directo como último recurso
                            try { window.open(abs, '_blank', 'noopener'); } catch(_) {}
                        }
                    });
                    // Cerrar placeholders sobrantes si se abrieron 2 y solo hay 1 URL
                    if (placeholderWins.length > pdfUrls.length) {
                        for (let j = pdfUrls.length; j < placeholderWins.length; j++) {
                            try { if (placeholderWins[j] && !placeholderWins[j].closed) placeholderWins[j].close(); } catch(_) {}
                        }
                    }
                } else {
                    imprimirComprobanteDesdeHTML(htmlFull);
                }
            } catch (e) {
                console.warn('Fallo preparando impresión, uso HTML como respaldo:', e);
                try {
                    const base = construirDatosComprobante();
                    const htmlFull = construirHTMLComprobante(base);
                    imprimirComprobanteDesdeHTML(htmlFull);
                } catch(_) {}
            }
        }

        // 4) Mensaje final y refrescar inventario
        const resumen = resultResumen || 'Movimiento registrado';
        mensajeEstado.textContent = resumen;
        mostrarToastCheck(resumen);
        try { loadInventory(); } catch(_){}
    } catch(_) {
        // ya se informó mediante mensajes arriba cuando corresponde
    } finally {
        console.debug('[MovConfirm] Finalizando flujo. Cerrando modal y re-habilitando botón.');
        cerrarModalMovimientos();
        movConfirmBtn.disabled = false;
        movConfirmBtn.removeAttribute('aria-busy');
        try { movConfirmBtn.textContent = 'Confirmar'; } catch(_){}
    }
});

// Enviar movimientos agrupados al endpoint transaccional /api/movimientos/registrar
async function registrarMovimientosTransaccional(items) {
    // ...
    if (!Array.isArray(items) || items.length === 0) return '';
    // Agrupar por (tipo_inventario, tipo_movimiento)
    const grupos = new Map(); // key: `${tipo}|${op}` => items
    for (const it of items) {
        const tipo = it.tipo;
        const op = it.operacion;
        if (!tipo || !op) continue;
        const key = `${tipo}|${op}`;
        if (!grupos.has(key)) grupos.set(key, []);
        grupos.get(key).push(it);
    }

    // Metadatos desde el modal
    const destinoVal = movDestino?.value || '';
    const motivoVal = movMotivo?.value || '';
    const conductorVal = movConductor?.value || '';
    const placasVal = movPlacas?.value || '';
    const base = construirDatosComprobante();
    const folio = base.folio; // Reutilizamos folio local

    let okTotal = 0, errTotal = 0;
    for (const [key, lista] of grupos.entries()) {
        const [tipo_inventario, tipo_movimiento] = key.split('|');
        const payload = construirPayloadMovimiento(folio, tipo_inventario, tipo_movimiento, destinoVal, motivoVal, conductorVal, placasVal, lista);
        try {
            // Preparar headers con override si aplica
            const extraHeaders = { 'Content-Type': 'application/json' };
            const rolActual = getCurrentUserRole();
            if (rolActual === 'operario' && isOverrideValid()) {
                extraHeaders['X-Override-Token'] = __overrideToken;
            }
            const resp = await fetch('/api/movimientos/registrar', {
                method: 'POST',
                headers: getAuthHeaders(extraHeaders),
                body: JSON.stringify(payload)
            });
            if (resp.ok) {
                okTotal++;
            } else {
                errTotal++;
                const data = await safeJson(resp);
                console.warn('Error grupo', key, data);
            }
        } catch (e) {
            console.error('Fallo grupo', key, e);
            errTotal++;
        }
    }
    if (grupos.size <= 1) return okTotal === 1 && errTotal === 0 ? 'Movimiento registrado' : 'Error al registrar movimiento';
    return `Movimientos: ${okTotal} grupo(s) OK, ${errTotal} con error`;
}

function construirPayloadMovimiento(folio, tipo_inventario, tipo_movimiento, destinoInput, motivo, conductor, placas, items) {
    // Mapear destino/origen según operación
    let origen = null, destino = null;
    if (tipo_movimiento === 'salida') destino = destinoInput || null; else origen = destinoInput || null;
    const obsParts = [];
    if (motivo) obsParts.push(`Motivo: ${motivo}`);
    if (conductor) obsParts.push(`Conductor: ${conductor}`);
    if (placas) obsParts.push(`Placas: ${placas}`);
    const observaciones = obsParts.join(' | ') || null;
    const itemsMapped = (items || []).map(it => ({
        codigo_barras: it.codigoBarras,
        cantidad: Math.trunc(Number(it.cantidad) || 0)
    })).filter(x => x.codigo_barras && x.cantidad > 0);
    return {
        folio,
        tipo_inventario,
        tipo_movimiento,
        origen,
        destino,
        cliente_proyecto: null,
        observaciones,
        items: itemsMapped
    };
}

async function safeJson(resp) {
    try { return await resp.json(); } catch(_) { return null; }
}

function construirDatosComprobante() {
    // Usuario
    let usuario = '';
    try {
        const u = JSON.parse(localStorage.getItem('userInfo') || 'null');
        usuario = u?.nombre_completo || u?.username || '';
    } catch(_) {}
    // Fecha/hora del movimiento
    const fechaIso = movFecha?.value || new Date().toISOString().slice(0,16);
    // Folio local provisional
    const folio = 'AT-' + new Date().toISOString().replace(/[-:T.Z]/g,'').slice(0,14);
    // Items
    const items = (MOV_CTX?.items || []).map(it => ({
        operacion: it.operacion,
        tipo: it.tipo,
        codigoBarras: it.codigoBarras,
        descripcion: it.descripcion,
        cantidad: it.cantidad
    }));
    return {
        empresa: 'Andamios Torres',
        // Usar ruta relativa para que el servidor pueda inlinar y el navegador resuelva vía <base href>
        logo: 'imagenes/andamios.jpg',
        usuario,
        fechaIso,
        destino: movDestino?.value || '',
        motivo: movMotivo?.value || '',
        conductor: movConductor?.value || '',
        placas: movPlacas?.value || '',
        folio,
        items
    };
}

function determinarTipoMovimiento(items = []) {
    const allSalida = (items||[]).every(it => it.operacion === 'salida');
    const allEntrada = (items||[]).every(it => it.operacion === 'entrada');
    if (allSalida) return 'salida';
    if (allEntrada) return 'entrada';
    return 'movimiento';
}

function construirHTMLComprobante(data) {
    const esc = (s)=> escapeHtml(String(s||''));
    const f = new Date(data.fechaIso);
    const fechaStr = isNaN(f.getTime()) ? esc(data.fechaIso) : (
        `${f.getFullYear()}-${String(f.getMonth()+1).padStart(2,'0')}-${String(f.getDate()).padStart(2,'0')} ${String(f.getHours()).padStart(2,'0')}:${String(f.getMinutes()).padStart(2,'0')}`
    );
    const movTipo = determinarTipoMovimiento(data.items);
    const tituloMovimiento = movTipo === 'salida' ? 'SALIDA DE MATERIAL' : (movTipo === 'entrada' ? 'ENTRADA DE MATERIAL' : 'MOVIMIENTO DE MATERIAL');
    const rows = data.items.map(it => `
        <tr>
            <td style="text-align:right;">${esc(it.cantidad)}</td>
            <td>${esc(it.descripcion)}</td>
            <td><code>${esc(it.codigoBarras)}</code></td>
            <td>${esc(it.tipo)}</td>
            <td>${esc(it.operacion)}</td>
        </tr>
    `).join('');
    return `<!DOCTYPE html>
    <html lang="es"><head>
        <meta charset="utf-8" />
        <title>Comprobante - ${esc(data.folio)}</title>
        <style>
            body{ font-family: Inter, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif; color:#111827; margin:24px; }
            .muted{ color:#6b7280; font-size:12px; }
            h1{ font-size:18px; margin:0; }
            /* Encabezado ISO */
            .iso-header{ width:100%; border-collapse:collapse; margin-bottom:12px; border-top:2px solid #111827; border-bottom:2px solid #111827; }
            .iso-header td{ vertical-align:middle; padding:6px 8px; }
            .iso-header .col-logo{ width:88px; }
            .iso-header img{ width:72px; height:72px; object-fit:contain; }
            .iso-header .col-center{ text-align:center; font-weight:700; font-size:14px; }
            .iso-header .col-right{ text-align:right; font-weight:600; font-size:12px; white-space:nowrap; }
            .iso-header tr:first-child td{ border-bottom:1px solid #d1d5db; }
            .iso-header .title-row td{ text-align:center; font-size:16px; font-weight:800; padding-top:6px; padding-bottom:10px; }
            /* Panel de metadatos */
            .meta{ display:grid; grid-template-columns: 1fr 1fr; gap:8px 24px; margin:12px 0 16px; }
            .panel{ border:1px solid #e5e7eb; border-radius:8px; padding:12px; }
            /* Tabla de ítems con bordes de columnas */
            table{ width:100%; border-collapse:collapse; }
            thead th{ text-align:left; font-size:12px; color:#374151; background:#f9fafb; padding:6px 8px; border:1px solid #d1d5db; }
            tbody td{ padding:8px; vertical-align:top; border:1px solid #d1d5db; }
            code{ background:#f3f4f6; padding:1px 4px; border-radius:4px; border:1px solid #e5e7eb; }
            .footer{ margin-top:16px; font-size:12px; color:#6b7280; }

            /* Utilidades de salto de página opcionales */
            .page-break { page-break-after: always; break-after: page; }
            .avoid-break { page-break-inside: avoid; break-inside: avoid; }

            @media print {
                @page { margin: 12mm; }
                body{ margin:0; }
                /* Repetir encabezado de tabla en cada página */
                thead { display: table-header-group; }
                tfoot { display: table-footer-group; }
                /* Evitar cortes feos en filas */
                tr, td, th { page-break-inside: avoid; break-inside: avoid; }
                table { page-break-inside: auto; break-inside: auto; }
            }
        </style>
    </head><body>
        <table class="iso-header">
            <tr>
                <td class="col-logo"><img src="${esc(data.logo)}" alt="${esc(data.empresa)}" /></td>
                <td class="col-center">SISTEMA DE GESTION DE CALIDAD ISO 9001:2015</td>
                <td class="col-right">APT-SMA-001</td>
            </tr>
            <tr class="title-row">
                <td colspan="3">${tituloMovimiento}</td>
            </tr>
        </table>
        <div class="panel">
            <div class="meta">
                <div><strong>Destino/Origen:</strong> ${esc(data.destino)}</div>
                <div><strong>Motivo:</strong> ${esc(data.motivo)}</div>
                <div><strong>Conductor:</strong> ${esc(data.conductor)}</div>
                <div><strong>Placas:</strong> ${esc(data.placas)}</div>
                <div><strong>Usuario:</strong> ${esc(data.usuario)}</div>
                <div><strong>Folio:</strong> ${esc(data.folio)}</div>
                <div><strong>Fecha/Hora:</strong> ${fechaStr}</div>
            </div>
            <div class="table-container">
                <table>
                    <thead>
                        <tr>
                            <th style="width:80px; text-align:right;">Cantidad</th>
                            <th>Descripción</th>
                            <th style="width:160px;">Código</th>
                            <th style="width:80px;">Tipo</th>
                            <th style="width:90px;">Operación</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>
        <div class="footer">Documento generado por el sistema de inventario. ${new Date().toLocaleString()}</div>
    </body></html>`;
}

async function guardarComprobanteServidor(html, movTipo, fechaIso, folio) {
    try {
        await fetch('/api/comprobantes/guardar', {
            method: 'POST',
            headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ html, tipo: movTipo, fechaIso, folio })
        });
        return true;
    } catch (_) { return false; }
}

function imprimirComprobanteDesdeHTML(html) {
    // Crear iframe para impresión. En móviles iOS/Android, debe tener tamaño para renderizar layout correctamente.
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.top = '0';
    iframe.style.left = '0';
    iframe.style.border = '0';
    iframe.style.zIndex = '-1';
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
    // Mantenerlo fuera de la vista pero con tamaño real en móviles
    if (isMobile) {
        iframe.style.width = '100vw';
        iframe.style.height = '100vh';
        iframe.style.opacity = '0';
        iframe.style.pointerEvents = 'none';
    } else {
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.visibility = 'hidden';
    }
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!doc) { alert('No se pudo preparar el documento para imprimir.'); try { iframe.remove(); } catch(_){} return; }
    doc.open();
    // Asegurar documento completo con <base> y estilos de impresión robustos
    const baseHref = window.location.origin + '/';
    const hasHtmlTag = /<html[\s\S]*?>/i.test(html);
    const hasHeadTag = /<head[\s\S]*?>/i.test(html);
    const hasBodyTag = /<body[\s\S]*?>/i.test(html);
    const baseTag = `<base href="${baseHref}">`;
    const printStyles = `
      <style>
        @page { size: A4 portrait; margin: 10mm; }
        html, body { height: auto !important; }
        body { font-family: Inter, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; color: #111827; background: #ffffff; }
        .table-container { overflow: visible !important; }
        table { width: 100%; border-collapse: collapse; }
        thead { display: table-header-group; }
        tfoot { display: table-footer-group; }
        th, td { border: 1px solid #e5e7eb; padding: 6px 8px; font-size: 12px; }
        tr, td, th { break-inside: avoid; page-break-inside: avoid; }
        img { max-width: 100%; height: auto; page-break-inside: avoid; }
        .print-root { width: 100%; }
        @media print {
          body { margin: 0; }
        }
      </style>`;
    let htmlDoc = html;
    if (!hasHtmlTag) {
        const head = `${baseTag}${printStyles}`;
        const body = hasBodyTag ? html : `<div class=\"print-root\">${html}</div>`;
        htmlDoc = `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;
    } else {
        let ensured = html;
        // Inyectar <head> si falta
        if (!hasHeadTag) {
            ensured = ensured.replace(/<html(.*?)>/i, (m) => `${m}<head>${baseTag}${printStyles}</head>`);
        } else {
            ensured = ensured.replace(/<head(.*?)>/i, (m) => `${m}${baseTag}${printStyles}`);
        }
        htmlDoc = ensured;
    }
    // Garantizar <base href>
    let htmlWithBase = htmlDoc;
    try {
        if (!/\<base\s+href\=/i.test(htmlDoc)) {
            htmlWithBase = htmlDoc.replace(/<head(.*?)>/i, (m) => `${m}${baseTag}`);
        }
    } catch(_) {}
    // Esperar imágenes/recursos y lanzar impresión
    const printScript = `
      <script>
        (function(){
          function waitImages(){
            var imgs = Array.prototype.slice.call(document.images||[]);
            if (imgs.length === 0) return Promise.resolve();
            return Promise.all(imgs.map(function(img){
              return img.complete ? Promise.resolve() : new Promise(function(res){ img.onload = res; img.onerror = res; });
            }));
          }
          function go(){
            setTimeout(function(){ try { window.focus(); } catch(e){} try { window.print(); } catch(e){} }, 200);
          }
          if (document.readyState === 'complete' || document.readyState === 'interactive') {
            waitImages().then(go);
          } else {
            window.addEventListener('load', function(){ waitImages().then(go); });
          }
        })();
      <\/script>`;
    const withPrint = htmlWithBase.replace('</body>', printScript + '</body>');
    doc.write(withPrint);
    try { doc.close(); } catch(_) {}
    const iw = iframe.contentWindow;
    const removeIframe = ()=> { try { iframe.remove(); } catch(_){} };
    if (iw) {
        iw.onafterprint = removeIframe;
        // Fallback por si onafterprint no dispara en iOS
        setTimeout(removeIframe, 5000);
    } else {
        setTimeout(removeIframe, 2000);
    }
}

async function procesarMovimientosBatch(items) {
    let ok = 0, fail = 0;
    for (const it of items) {
        try {
            const resp = await fetch('/api/actualizar-stock', {
                method: 'POST',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ tipo: it.tipo, codigoBarras: it.codigoBarras, cantidad: it.cantidad, operacion: it.operacion })
            });
            if (resp.ok) ok++; else fail++;
        } catch (_) { fail++; }
    }
    const resumen = `Movimientos: ${ok} OK, ${fail} errores`;
    mensajeEstado.textContent = resumen;
    mostrarToastCheck(resumen);
    try { loadInventory(); } catch(_){}
}

// Función para mostrar productos en una tabla
function displayProducts(products) {
    const tableBody = document.querySelector("#inventoryTable tbody");
    tableBody.innerHTML = ""; // Limpiar las filas existentes

    products.forEach(product => {
        const row = document.createElement("tr");
        const categoria = inferirCategoria(product.descripcion);
        const stock = Number(product.stock || 0);
        // Usar badges coherentes con CSS (Monday-like)
        const stockBadge = stock > 0
            ? `<span class="badge badge-success">${stock}</span>`
            : `<span class="badge badge-error">0</span>`;
        const estado = calcularEstadoStock(stock);
        const pill = `<span class="pill-state ${estado.clase}">${estado.icono} ${estado.texto}</span>`;
        const desc = (product.descripcion || '').replace(/"/g, '&quot;');
        row.innerHTML = `
            <td data-label="Código">${product.codigo_barras}</td>
            <td data-label="Descripción" title="${desc}" style="max-width: 420px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${product.descripcion}</td>
            <td data-label="Categoría">${categoria}</td>
            <td data-label="Estado">${pill}</td>
            <td data-label="Stock">${stockBadge}</td>
            <td data-label="Tipo">${product.tipo}</td>
        `;
        // Marcar fila crítica cuando no hay stock
        if (stock === 0) {
            row.classList.add('row-critical');
        }
        tableBody.appendChild(row);
    });

    const count = document.getElementById('inventoryCount');
    count.textContent = `${products.length} resultados`;
    // actualizar donut
    try { updateInventoryDonut(products); } catch(_){ }
}

// Ejemplo de uso (reemplaza con tu obtención de datos real)
let INVENTORY_CACHE = [];

function inferirCategoria(descripcion = '') {
    const d = (descripcion || '').toLowerCase();
    if (/(marco|cruceta)/.test(d)) return 'Andamio marco y cruceta';
    if (/(roseta|larguero|vertical|multidireccional|rosetas)/.test(d)) return 'Andamio multidireccional';
    if (/(plataforma|tablero|escotilla)/.test(d)) return 'Plataformas';
    if (/(escalera)/.test(d)) return 'Escaleras';
    if (/(rodaja|rueda)/.test(d)) return 'Rodajas';
    if (/(accesorio|abrazadera|cople|candado|grapa|roseta|tornillo|barandal|pasamanos)/.test(d)) return 'Accesorios';
    if (/(templete)/.test(d)) return 'Templete';
    return 'Otros';
}

function poblarCategorias(products) {
    const select = document.getElementById('inventoryCategory');
    const categorias = Array.from(new Set(products.map(p => inferirCategoria(p.descripcion)))).sort();
    categorias.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat;
        select.appendChild(opt);
    });
}

let SORT_STATE = { key: 'categoria', dir: 'asc' };

function filtrarYMostrar() {
    const q = document.getElementById('inventorySearch').value.trim().toLowerCase();
    const cat = document.getElementById('inventoryCategory').value;
    const stockFilter = document.getElementById('inventoryStock').value; // __all__ | con | sin
    const showRenta = document.getElementById('chipRenta').classList.contains('active');
    const showVenta = document.getElementById('chipVenta').classList.contains('active');

    let filtrados = INVENTORY_CACHE.filter(p => {
        if (!showRenta && p.tipo === 'renta') return false;
        if (!showVenta && p.tipo === 'venta') return false;
        if (cat !== '__all__' && inferirCategoria(p.descripcion) !== cat) return false;
        if (stockFilter === 'con' && (!p.stock || Number(p.stock) <= 0)) return false;
        if (stockFilter === 'sin' && (p.stock && Number(p.stock) > 0)) return false;
        if (q) {
            const hay = (p.codigo_barras || '').toLowerCase().includes(q) || (p.descripcion || '').toLowerCase().includes(q);
            if (!hay) return false;
        }
        return true;
    });

    filtrados = sortProducts(filtrados);

    displayProducts(filtrados);
}

function toggleSort(key) {
    if (!key) return;
    if (SORT_STATE.key === key) {
        SORT_STATE.dir = SORT_STATE.dir === 'asc' ? 'desc' : 'asc';
    } else {
        SORT_STATE.key = key;
        SORT_STATE.dir = 'asc';
    }
    updateSortIndicators();
    filtrarYMostrar();
}

function updateSortIndicators() {
    document.querySelectorAll('#inventoryTable thead th').forEach(th => {
        const span = th.querySelector('.sort-indicator');
        const isActive = th.dataset.sort === SORT_STATE.key;
        if (span) span.textContent = isActive ? (SORT_STATE.dir === 'asc' ? '▲' : '▼') : '';
    });
}

function sortProducts(arr) {
    const key = SORT_STATE.key;
    const dir = SORT_STATE.dir === 'asc' ? 1 : -1;
    const getCat = (p) => inferirCategoria(p.descripcion);
    const getVal = (p) => {
        if (key === 'categoria') return getCat(p);
        if (key === 'descripcion') return p.descripcion || '';
        if (key === 'codigo') return p.codigo_barras || '';
        if (key === 'tipo') return p.tipo || '';
        if (key === 'estado') {
            // Con stock (2) > Bajo stock (1) > Sin stock (0)
            const s = Number(p.stock || 0);
            return s <= 0 ? 0 : (s <= 5 ? 1 : 2);
        }
        if (key === 'stock') return Number(p.stock || 0);
        return '';
    };
    return arr.slice().sort((a,b) => {
        const va = getVal(a);
        const vb = getVal(b);
        if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
        return String(va).localeCompare(String(vb)) * dir;
    });
}

function initInventoryUI() {
    const search = document.getElementById('inventorySearch');
    const category = document.getElementById('inventoryCategory');
    const stock = document.getElementById('inventoryStock');
    const chipRenta = document.getElementById('chipRenta');
    const chipVenta = document.getElementById('chipVenta');
    const btnClear = document.getElementById('inventoryClear');

    // debounce en el buscador
    let t = null;
    search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(filtrarYMostrar, 200); });
    category.addEventListener('change', filtrarYMostrar);
    stock.addEventListener('change', filtrarYMostrar);
    chipRenta.addEventListener('click', () => { chipRenta.classList.toggle('active'); filtrarYMostrar(); });
    chipVenta.addEventListener('click', () => { chipVenta.classList.toggle('active'); filtrarYMostrar(); });

    btnClear?.addEventListener('click', () => {
        search.value = '';
        category.value = '__all__';
        stock.value = '__all__';
        chipRenta.classList.add('active');
        chipVenta.classList.add('active');
        SORT_STATE = { key: 'categoria', dir: 'asc' };
        updateSortIndicators();
        filtrarYMostrar();
    });

    // ordenar al hacer clic en encabezados
    document.querySelectorAll('#inventoryTable thead th').forEach(th => {
        const span = document.createElement('span');
        span.className = 'sort-indicator';
        th.appendChild(span);
        th.addEventListener('click', () => toggleSort(th.dataset.sort));
    });
    updateSortIndicators();
}

async function loadInventory() {
    try {
        const response = await fetch('/api/inventario/all', {
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.error || `HTTP ${response.status}`);
        }
        const data = await response.json();
        const arr = Array.isArray(data) ? data : [];
        INVENTORY_CACHE = arr;
        poblarCategorias(INVENTORY_CACHE);
        // Mejorar UI de selects después de poblar categorías/filtros
        initCustomSelects();
        initInventoryUI();
        filtrarYMostrar();
    } catch (error) {
        console.error('Error al obtener los productos:', error);
    }
}

// ===== Estado de stock
function calcularEstadoStock(stock) {
    if (stock <= 0) return { clase: 'pill-red', texto: 'Sin stock', icono: '🔴' };
    if (stock <= 5) return { clase: 'pill-yellow', texto: 'Bajo stock', icono: '🟡' };
    return { clase: 'pill-green', texto: 'Con stock', icono: '🟢' };
}

// ===== Enforzar inputs enteros (sin punto ni coma)
let __int_input_delegated = false;
function enforceIntegerInput(el) {
    if (!el) return;
    el.setAttribute('inputmode', 'numeric');
    el.setAttribute('step', '1');
    el.setAttribute('min', '1');
    // Bloquear teclas de decimales y exponenciales en este input
    el.addEventListener('keydown', (e) => {
        const k = e.key;
        if (k === '.' || k === ',' || k === 'e' || k === 'E' || k === '+') {
            e.preventDefault();
        }
        // Permitir dígitos y teclas de edición
    });
    // Sanitizar en tiempo real
    el.addEventListener('input', () => {
        const onlyDigits = (el.value || '').replace(/[^0-9]/g, '');
        el.value = onlyDigits;
    });
    // Garantizar mínimo 1 al salir del campo
    el.addEventListener('blur', () => {
        const n = parseInt(el.value || '0', 10);
        if (!Number.isFinite(n) || n < 1) el.value = '1';
    });
}

function initIntegerDelegation() {
    if (__int_input_delegated) return;
    // Delegación para inputs con clase .cantidad (filas dinámicas)
    document.addEventListener('keydown', (e) => {
        const t = e.target;
        if (!(t instanceof HTMLElement)) return;
        if (!t.classList || !t.classList.contains('cantidad')) return;
        const k = e.key;
        if (k === '.' || k === ',' || k === 'e' || k === 'E' || k === '+') {
            e.preventDefault();
        }
    }, true);
    document.addEventListener('input', (e) => {
        const t = e.target;
        if (!(t instanceof HTMLInputElement)) return;
        if (!t.classList.contains('cantidad')) return;
        const v = t.value || '';
        const onlyDigits = v.replace(/[^0-9]/g, '');
        if (v !== onlyDigits) t.value = onlyDigits;
    }, true);
    document.addEventListener('blur', (e) => {
        const t = e.target;
        if (!(t instanceof HTMLInputElement)) return;
        if (!t.classList.contains('cantidad')) return;
        const n = parseInt(t.value || '0', 10);
        if (!Number.isFinite(n) || n < 1) t.value = '1';
    }, true);
    __int_input_delegated = true;
}

// ===== Autocompletado y botón de búsqueda en modo simple =====
function initSingleSearchUI() {
    if (!inputCodigoSingle) return;
    // Crear/ligar datalist
    const DL_ID = 'dl-single-materials';
    let dl = document.getElementById(DL_ID);
    if (!dl) {
        dl = document.createElement('datalist');
        dl.id = DL_ID;
        // insertarlo al final del body para evitar problemas
        document.body.appendChild(dl);
    }
    inputCodigoSingle.setAttribute('list', DL_ID);

    function buildSingleOptions(query) {
        const q = (query || '').toLowerCase();
        const items = (Array.isArray(INVENTORY_CACHE) ? INVENTORY_CACHE : [])
            .filter(p => {
                if (!q) return true;
                const cod = (p.codigo_barras || '').toLowerCase();
                const desc = (p.descripcion || '').toLowerCase();
                return cod.includes(q) || desc.includes(q);
            })
            .slice(0, 50);
        dl.innerHTML = items.map(p => {
            const val = (p.codigo_barras || '').replace(/"/g, '&quot;');
            const lab = (p.descripcion || '').replace(/"/g, '&quot;');
            return `<option value="${val}" label="${lab} (${p.tipo})"></option>`;
        }).join('');
    }
    buildSingleOptions('');

    inputCodigoSingle.addEventListener('input', () => buildSingleOptions(inputCodigoSingle.value));

    // Insertar botón de lupa junto al botón QR
    if (btnScanSingle && btnScanSingle.parentElement) {
        const btnSearch = document.createElement('button');
        btnSearch.type = 'button';
        btnSearch.id = 'btn_search_single';
        btnSearch.className = 'btn btn-secondary';
        btnSearch.setAttribute('aria-label', 'Buscar');
        btnSearch.title = 'Buscar materiales';
        btnSearch.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/>
                <path d="M20 20L17 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>`;
        btnScanSingle.parentElement.insertBefore(btnSearch, btnScanSingle.nextSibling);

        btnSearch.addEventListener('click', () => {
            buildSingleOptions('');
            inputCodigoSingle.focus();
            try {
                const ev = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true });
                inputCodigoSingle.dispatchEvent(ev);
            } catch (_) {}
        });
    }

    // Crear tarjeta compacta debajo del hstack
    try {
        const hstack = inputCodigoSingle.closest('.hstack');
        if (hstack && hstack.parentElement) {
            inlineCardSingle = document.createElement('div');
            inlineCardSingle.className = 'product-info-card mini inline-card-single';
            inlineCardSingle.style.display = 'none';
            hstack.parentElement.insertBefore(inlineCardSingle, hstack.nextSibling);
        }
    } catch (_) {}
}

// ===== Donut Chart (Chart.js)
let INVENTORY_DONUT = null;
function updateInventoryDonut(products) {
    const el = document.getElementById('inventoryDonut');
    if (!el || !window.Chart) return;
    const venta = products.filter(p => p.tipo === 'venta').length;
    const renta = products.filter(p => p.tipo === 'renta').length;
    const data = {
        labels: ['Venta', 'Renta'],
        datasets: [{
            data: [venta, renta],
            backgroundColor: ['#60a5fa', '#34d399'],
            borderWidth: 0,
        }]
    };
    if (!INVENTORY_DONUT) {
        INVENTORY_DONUT = new Chart(el, { type: 'doughnut', data, options: { plugins:{legend:{position:'bottom'}}, cutout: '68%'} });
    } else {
        INVENTORY_DONUT.data = data;
        INVENTORY_DONUT.update();
    }
}

// ===== Toast de check
function mostrarToastCheck(texto='Operación exitosa') {
    const d = document.createElement('div');
    d.className = 'check-toast';
    d.textContent = `✅ ${texto}`;
    document.body.appendChild(d);
    setTimeout(() => {
        d.style.animation = 'toast-out 400ms ease forwards';
        setTimeout(() => d.remove(), 380);
    }, 1400);
}

// Inicializar aplicación - siempre mostrar login primero
(function initApp() {
    // Forzar estado inicial: solo login visible
    loginScreen.classList.remove('hidden');
    inventoryScreen.classList.add('hidden');
    wolfImage.classList.add('hidden');
    
    // Solo restaurar sesión si hay token válido
    const token = getToken();
    const userInfoStr = localStorage.getItem('userInfo');
    if (token && userInfoStr) {
        try {
            const userInfo = JSON.parse(userInfoStr);
            // Cambiar a pantalla de inventario
            loginScreen.style.display = 'none';
            loginScreen.classList.add('hidden');
            inventoryScreen.style.display = 'block';
            inventoryScreen.classList.remove('hidden');
            wolfImage.classList.remove('hidden');
            toggleWolfImage();
            mostrarInfoUsuario(userInfo);
            loadInventory();
        } catch (_) {
            localStorage.removeItem('token');
            localStorage.removeItem('userInfo');
            // Mantener en login si hay error
            loginScreen.classList.remove('hidden');
            inventoryScreen.classList.add('hidden');
            wolfImage.classList.add('hidden');
        }
    }
})();

// ---------- Escáner de cámara (html5-qrcode) ----------
function abrirScanner() {
    if (!window.Html5Qrcode) {
        alert('Biblioteca de escaneo no cargada. Verifica tu conexión.');
        return;
    }
    try {
        scannerModal.classList.add('show');
        const scannerBox = document.getElementById('scanner');
        if (scannerBox) {
            scannerBox.innerHTML = '<div style="padding:12px;color:#555">Inicializando cámara…</div>';
        }

        const config = { fps: 10, qrbox: 250 };

        Html5Qrcode.getCameras().then((devices) => {
            if (!devices || devices.length === 0) {
                if (scannerBox) {
                    scannerBox.innerHTML = '<div style="padding:12px;color:#a00">No se detectó ninguna cámara en este dispositivo.</div>';
                }
                return;
            }

            const cameraId = selectBestCamera(devices);
            html5QrCode = new Html5Qrcode('scanner');
            html5QrCode.start(cameraId, config, (decodedText) => {
                if (inputCodigoActivo) {
                    inputCodigoActivo.value = decodedText;
                    inputCodigoActivo.dispatchEvent(new Event('change'));
                }
                cerrarScanner();
            }).catch((err) => {
                console.error('No se pudo iniciar la cámara:', err);
                if (scannerBox) {
                    const msg = typeof err === 'string' ? err : (err && err.message) || 'Error desconocido';
                    scannerBox.innerHTML = '<div style="padding:12px;color:#a00">No se pudo iniciar la cámara.\n\
Posibles causas: permiso bloqueado, cámara en uso u origen no seguro.\n\
Sugerencias: habilita el permiso en el candado del navegador, cierra otras apps que usen la cámara, o usa HTTPS para móviles.</div>';
                }
            });
        }).catch((err) => {
            console.error('Error al obtener cámaras:', err);
            if (scannerBox) {
                scannerBox.innerHTML = '<div style="padding:12px;color:#a00">No fue posible enumerar las cámaras. Revisa permisos del navegador.</div>';
            }
        });
    } catch (e) {
        console.error('Fallo inesperado al abrir el escáner:', e);
    }
}

function selectBestCamera(devices) {
    // Preferir cámara trasera/externa si se puede inferir por la etiqueta
    const LOWER = (s) => (s || '').toLowerCase();
    const isBack = (label) => {
        const l = LOWER(label);
        return l.includes('back') || l.includes('rear') || l.includes('environment') || l.includes('trase') || l.includes('extern');
    };
    let chosen = devices.find(d => isBack(d.label));
    if (!chosen) chosen = devices[0];
    return chosen.id || chosen.deviceId || chosen.cameraId;
}

function cerrarScanner() {
    const scannerBox = document.getElementById('scanner');
    if (html5QrCode) {
        html5QrCode.stop().then(() => {
            html5QrCode.clear();
            html5QrCode = null;
        }).catch((err) => console.warn('Error al detener cámara', err));
    }
    if (scannerBox) { scannerBox.innerHTML = ''; }
    scannerModal.classList.remove('show');
}

cerrarScannerBtn.addEventListener('click', cerrarScanner);

// ---------- Interfaz de Etiquetas (QR / Code128) ----------
// Helpers para carga diferida de librerías externas
function loadScriptOnce(id, src, timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
        if (document.getElementById(id)) {
            // Ya insertado; esperar a que esté disponible en el próximo tick
            setTimeout(resolve, 0);
            return;
        }
        const s = document.createElement('script');
        s.id = id;
        s.src = src;
        s.async = true;
        let done = false;
        const t = setTimeout(() => {
            if (done) return;
            done = true;
            s.remove();
            reject(new Error('Timeout cargando ' + src));
        }, timeoutMs);
        s.onload = () => { if (!done) { done = true; clearTimeout(t); resolve(); } };
        s.onerror = () => { if (!done) { done = true; clearTimeout(t); reject(new Error('No se pudo cargar ' + src)); } };
        document.head.appendChild(s);
    });
}

let QRCodeEnsurePromise = null;
function ensureQRCodeLoaded() {
    if (window.QRCode) {
        return Promise.resolve();
    }
    if (!QRCodeEnsurePromise) {
        const sources = [
            // Prioridad: archivos locales del proyecto (sin depender de internet)
            { id: 'lib-qrcode-local',        src: './vendor/qrcode.min.js' },
            { id: 'lib-qrcode-node-mod',     src: './node_modules/qrcode/build/qrcode.min.js' },
            // CDNs como respaldo
            { id: 'lib-qrcode-jsdelivr',     src: 'https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js' },
            { id: 'lib-qrcode-unpkg',        src: 'https://unpkg.com/qrcode@1.5.3/build/qrcode.min.js' },
            { id: 'lib-qrcode-cdnjs',        src: 'https://cdnjs.cloudflare.com/ajax/libs/qrcode/1.5.0/qrcode.min.js' }
        ];
        const tryNext = (idx) => {
            if (window.QRCode) return Promise.resolve();
            if (idx >= sources.length) return Promise.reject(new Error('No se pudo cargar QRCode desde los CDNs disponibles'));
            const { id, src } = sources[idx];
            return loadScriptOnce(id, src).then(() => {
                if (window.QRCode) return;
                return tryNext(idx + 1);
            }).catch(() => tryNext(idx + 1));
        };
        QRCodeEnsurePromise = tryNext(0).catch((e) => {
            console.warn('Fallo al cargar QRCode desde todos los CDNs:', e);
            throw e;
        });
    }
    return QRCodeEnsurePromise;
}
btnLabels?.addEventListener('click', async () => {
    if (!labelsModal) return;
    // Accesibilidad: asegurar que no esté aria-hidden ni inert antes de enfocar
    labelsModal.classList.add('show');
    labelsModal.setAttribute('aria-hidden', 'false');
    labelsModal.removeAttribute('inert');
    // Asegurar inventario en memoria antes de renderizar
    try {
        if (!Array.isArray(INVENTORY_CACHE) || INVENTORY_CACHE.length === 0) {
            await loadInventory();
        }
    } catch(_){}
    // Intentar precargar QRCode en segundo plano para evitar errores al cambiar a modo QR
    ensureQRCodeLoaded().catch(()=>{});
    // precargar listado completo en preview (limitado) si no hay búsqueda
    renderLabelsPreview(buildLabelDataset(labelsSearch?.value || ''));
    // Mover foco a la búsqueda para evitar warning de foco en elemento oculto
    setTimeout(() => { try { labelsSearch?.focus(); } catch(_){} }, 0);
});

labelsCloseBtn?.addEventListener('click', () => {
    if (!labelsModal) return;
    labelsModal.classList.remove('show');
    labelsModal.setAttribute('aria-hidden', 'true');
    labelsModal.setAttribute('inert', '');
    if (labelsContainer) labelsContainer.innerHTML = '';
    // Devolver foco al botón que abrió la modal
    try { btnLabels?.focus(); } catch(_){}
});

labelsSearch?.addEventListener('input', debounce(() => {
    renderLabelsPreview(buildLabelDataset(labelsSearch.value));
}, 250));

labelsMode?.addEventListener('change', () => renderLabelsPreview(buildLabelDataset(labelsSearch?.value || '')));
labelsSize?.addEventListener('change', () => renderLabelsPreview(buildLabelDataset(labelsSearch?.value || '')));
labelsQty?.addEventListener('change', () => renderLabelsPreview(buildLabelDataset(labelsSearch?.value || '')));

labelsPrintBtn?.addEventListener('click', () => {
    if (!labelsContainer) return;
    const win = window.open('', 'print_labels');
    if (!win) return;
    const baseHref = window.location.origin + '/';
    const styles = `
      <style>
      @page { margin: 10mm; }
      body { font-family: Inter, Arial, sans-serif; }
      .labels-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px,1fr)); gap: 8px; }
      .label-card { border: 1px solid #e5e7eb; padding: 8px; border-radius: 6px; text-align:center; }
      .lbl-title { font-weight:600; font-size:12px; margin:4px 0 6px 0; }
      .lbl-code { font-size:10px; color:#374151; margin-top:6px; }
      svg, canvas, img { max-width: 100%; height: auto; }
      </style>`;
    win.document.write(`<!doctype html><html><head><base href="${baseHref}">${styles}</head><body>${labelsContainer.outerHTML}</body></html>`);
    win.document.close();
    setTimeout(() => { win.focus(); win.print(); }, 300);
});

function buildLabelDataset(query) {
    const q = (query || '').toLowerCase();
    let items = (INVENTORY_CACHE || []).filter(p => {
        if (!q) return true;
        return String(p.codigo_barras||'').toLowerCase().includes(q) || String(p.descripcion||'').toLowerCase().includes(q);
    });
    // limitar para no saturar
    if (items.length > 48) items = items.slice(0, 48);
    return items;
}

function renderLabelsPreview(items) {
    if (!labelsContainer) return;
    labelsContainer.innerHTML = '';
    const mode = labelsMode?.value || 'barcode';
    const size = labelsSize?.value || 'medium';
    const qty = Math.max(1, parseInt(labelsQty?.value || '1', 10));
    const dim = size === 'small' ? 120 : (size === 'large' ? 240 : 180);
    const barcodeOptions = { format: 'CODE128', displayValue: true, width: 2, height: Math.round(dim * 0.6), margin: 6, fontSize: 12 };

    // Si el modo es QR y la librería aún no está lista, intentar cargarla y reintentar
    if (mode === 'qr' && !window.QRCode) {
        const note = document.createElement('div');
        note.style.cssText = 'padding:12px;color:#a00';
        note.textContent = 'Cargando librería de QR…';
        labelsContainer.appendChild(note);
        ensureQRCodeLoaded()
            .then(() => {
                // Reintentar render tras carga
                try { renderLabelsPreview(items); } catch(_){}
            })
            .catch(() => {
                note.textContent = 'No se pudo cargar la librería de QR. Verifica tu conexión.';
            });
        return;
    }

    items.forEach(item => {
        for (let i = 0; i < qty; i++) {
            const card = document.createElement('div');
            card.className = 'label-card';
            const title = document.createElement('div');
            title.className = 'lbl-title';
            title.textContent = (item.descripcion || '').slice(0, 60);
            const codeTxt = String(item.codigo_barras || '');
            let codeEl;
            if (mode === 'qr') {
                codeEl = document.createElement('canvas');
                codeEl.setAttribute('aria-label', `QR de ${codeTxt}`);
            } else {
                codeEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                codeEl.setAttribute('role', 'img');
                codeEl.setAttribute('aria-label', `Código de barras de ${codeTxt}`);
            }
            codeEl.className = 'label-code-graphic';
            const codeStr = document.createElement('div');
            codeStr.className = 'lbl-code';
            codeStr.textContent = codeTxt;

            card.appendChild(title);
            card.appendChild(codeEl);
            card.appendChild(codeStr);
            labelsContainer.appendChild(card);

            if (mode === 'qr') {
                // Generar QR y convertir a imagen para que imprima y se copie bien a nuevas ventanas
                try {
                    if (!window.QRCode) throw new Error('QRCode no disponible');
                    if (typeof QRCode.toCanvas === 'function') {
                        // API moderna (qrcode npm)
                        QRCode.toCanvas(codeEl, codeTxt, { width: dim, margin: 1 }, (err) => {
                            if (err) {
                                console.warn('QR: fallo toCanvas', err);
                                codeEl.replaceWith(document.createTextNode('Error QR'));
                                return;
                            }
                            try {
                                const img = new Image();
                                img.alt = `QR de ${codeTxt}`;
                                img.width = dim;
                                img.height = dim;
                                img.src = codeEl.toDataURL('image/png');
                                codeEl.replaceWith(img);
                            } catch (convErr) {
                                console.warn('QR: no se pudo convertir a IMG, se deja canvas', convErr);
                            }
                        });
                    } else if (typeof QRCode === 'function') {
                        // API clásica (qrcodejs): instancia y luego leer canvas/img generado dentro
                        const wrap = document.createElement('div');
                        // Configura qrcodejs (usa tamaño mediante width/height y correctLevel)
                        // Nota: correctLevel puede no existir en todas las variantes; se ignora si no está
                        new QRCode(wrap, { text: codeTxt, width: dim, height: dim, correctLevel: QRCode.CorrectLevel ? QRCode.CorrectLevel.M : undefined });
                        // Buscar canvas o img generado
                        const canv = wrap.querySelector('canvas');
                        const genImg = wrap.querySelector('img');
                        if (canv) {
                            try {
                                const img = new Image();
                                img.alt = `QR de ${codeTxt}`;
                                img.width = dim;
                                img.height = dim;
                                img.src = canv.toDataURL('image/png');
                                codeEl.replaceWith(img);
                            } catch (convErr) {
                                console.warn('QR(qrcodejs): no se pudo convertir canvas a IMG', convErr);
                                codeEl.replaceWith(canv);
                            }
                        } else if (genImg) {
                            genImg.alt = `QR de ${codeTxt}`;
                            genImg.width = dim;
                            genImg.height = dim;
                            codeEl.replaceWith(genImg);
                        } else {
                            codeEl.replaceWith(document.createTextNode('Error QR'));
                        }
                    } else {
                        throw new Error('QR API no disponible');
                    }
                } catch (e) {
                    console.error('QR: librería no disponible o error general', e);
                    codeEl.replaceWith(document.createTextNode('Librería QR no disponible'));
                }
            } else {
                // Generar CODE128
                try {
                    if (typeof JsBarcode !== 'function') throw new Error('JsBarcode no disponible');
                    JsBarcode(codeEl, codeTxt, barcodeOptions);
                } catch (e) {
                    console.error('Barcode: error al generar', e);
                    codeEl.replaceWith(document.createTextNode('Error Barcode'));
                }
            }
        }
    });
}

function debounce(fn, ms) {
    let t = null;
    return function(...args){
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), ms);
    };
}

// Función para manejar el inicio de sesión
async function handleLogin(username, password) {
    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });

        if (response.ok) {
            const data = await response.json();
            
            // Guardar token y datos del usuario
            localStorage.setItem('token', data.token);
            localStorage.setItem('userInfo', JSON.stringify({
                username: data.usuario.username,
                nombre_completo: data.usuario.nombre_completo,
                rol: data.usuario.rol
            }));

            // Mostrar pantalla de inventario
            loginScreen.style.display = 'none';
            loginScreen.classList.add('hidden');
            inventoryScreen.style.display = 'block';
            inventoryScreen.classList.remove('hidden');
            wolfImage.classList.remove('hidden');
            toggleWolfImage();

            // Mostrar información del usuario logueado y cargar inventario
            mostrarInfoUsuario(data.usuario);
            await loadInventory();
        } else {
            const errorData = await response.json();
            alert(`Error de inicio de sesión: ${errorData.error}`); // CAMBIO AQUÍ: de errorData.mensaje a errorData.error
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error de conexión. Intenta de nuevo.');
    }
}

// Función para mostrar información del usuario (siempre en el drawer)
function mostrarInfoUsuario(user) {
    // Rellenar campos dedicados del drawer
    const nameEl = document.getElementById('drawer-username');
    const roleEl = document.getElementById('drawer-role');
    if (nameEl) nameEl.textContent = user.nombre_completo || user.username || '';
    if (roleEl) roleEl.textContent = `(${user.rol || ''})`;

    // Asegurar handler del botón logout del drawer
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn && !logoutBtn.__bound_logout) {
        logoutBtn.addEventListener('click', cerrarSesion);
        logoutBtn.__bound_logout = true;
    }

    // Ocultar acciones de administración a operarios
    try {
        const rol = (user && user.rol) || '';
        const isOperario = rol === 'operario';
        const btnAccess = document.getElementById('btn-admin-access');
        const btnUsers = document.getElementById('btn-admin-users');
        const btnProducts = document.getElementById('btn-admin-products');
        const dashLink = document.querySelector('a[href="dashboard.html"]');
        const alertsBtn = document.getElementById('btnAlerts') || (typeof btnAlerts !== 'undefined' ? btnAlerts : null);
        if (isOperario) {
            if (btnAccess) btnAccess.style.display = 'none';
            if (btnUsers) btnUsers.style.display = 'none';
            if (btnProducts) btnProducts.style.display = 'none';
            if (dashLink) dashLink.style.display = 'none';
            if (alertsBtn) alertsBtn.style.display = 'none';
        } else {
            if (btnAccess) btnAccess.style.display = '';
            if (btnUsers) btnUsers.style.display = '';
            if (btnProducts) btnProducts.style.display = '';
            if (dashLink) dashLink.style.display = '';
            if (alertsBtn) alertsBtn.style.display = '';
        }
    } catch(_) {}
}

// Función para cerrar sesión
function cerrarSesion() {
    localStorage.removeItem('token');
    localStorage.removeItem('userInfo');
    
    // Volver a la pantalla de login
    inventoryScreen.style.display = 'none';
    inventoryScreen.classList.add('hidden');
    loginScreen.style.display = 'block';
    loginScreen.classList.remove('hidden');
    wolfImage.classList.add('hidden');

    // Limpiar formularios
    loginForm.reset();

    // Resetear info mostrada en el drawer (sin remover estructura)
    const nameEl = document.getElementById('drawer-username');
    const roleEl = document.getElementById('drawer-role');
    if (nameEl) nameEl.textContent = '';
    if (roleEl) roleEl.textContent = '';
}

// --- UX: placeholder del buscador según tamaño de pantalla ---
(() => {
  const input = document.getElementById('inventorySearch');
  if (!input) return;
  const LONG = 'Buscar equipos...';
  const SHORT = 'Buscar…';
  function applyPlaceholder() {
    const w = window.innerWidth || document.documentElement.clientWidth || screen.width;
    // Umbrales alineados con CSS: <=480 usar corto, si muy chico (<=360) también
    input.placeholder = (w <= 480) ? SHORT : LONG;
  }
  // Aplicar en carga
  applyPlaceholder();
  // Reaplicar en resize y cambio de orientación
  window.addEventListener('resize', debounce(applyPlaceholder, 150));
  window.addEventListener('orientationchange', applyPlaceholder);
})();