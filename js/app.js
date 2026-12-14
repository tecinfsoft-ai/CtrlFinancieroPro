// --- CONFIGURACIÓN Y ESTADO GLOBAL ---
const API_URL = "https://script.google.com/macros/s/AKfycbwRDYP0H0vHWFS5ifehCVAIxoeNV28OgnV8BbzCozgSmuOOZCCU5qn9nut9538k7V4g/exec";
let editandoId = null;
let chartH, chartR;

window.AppState = {
    movimientos: [],
    categorias: [],
    subcategorias: [],
    filtrosActuales: {
        busqueda: '',
        categoria: 'todos',
        mes: new Date().getMonth(),
        año: new Date().getFullYear()
    },
    cargado: false
};

// --- 1. INICIALIZACIÓN (Punto de entrada único) ---
document.addEventListener('DOMContentLoaded', async () => {
    if (window.location.pathname.includes('login.html')) {
        return;
    }

    const sesionActiva = localStorage.getItem('usuarioLogueado') || localStorage.getItem('isLoggedIn');
    if (!sesionActiva) {
        window.location.replace("login.html");
        return;
    }

    const usuarioActual = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase();
    const ahora = new Date();
    const hoyStr = ahora.toISOString().split('T')[0];

    window.AppState = window.AppState || {};
    window.AppState.filtrosActuales = window.AppState.filtrosActuales || {};

    const savedState = localStorage.getItem(`financiero_state_${usuarioActual}`);
    if (savedState) {
        try {
            const parsed = JSON.parse(savedState);
            if (parsed.movimientos) window.AppState.movimientos = parsed.movimientos;
            if (parsed.categorias) window.AppState.categorias = parsed.categorias;
            if (parsed.subcategorias) window.AppState.subcategorias = parsed.subcategorias;
            if (parsed.filtrosActuales) window.AppState.filtrosActuales = parsed.filtrosActuales;
        } catch (_err) {
            // Estado local no válido; se continuará con valores por defecto
        }
    }

    const primerDiaMesStr = new Date(ahora.getFullYear(), ahora.getMonth(), 1).toISOString().split('T')[0];

    if (!window.AppState.filtrosActuales.inicio) {
        window.AppState.filtrosActuales.inicio = sessionStorage.getItem(`${usuarioActual}_filtro_analisis_inicio`) || primerDiaMesStr;
    }
    if (!window.AppState.filtrosActuales.fin) {
        window.AppState.filtrosActuales.fin = sessionStorage.getItem(`${usuarioActual}_filtro_analisis_fin`) || hoyStr;
    }

    if (window.AppState.filtrosActuales.mes === undefined) {
        window.AppState.filtrosActuales.mes = ahora.getMonth();
    }
    if (window.AppState.filtrosActuales.año === undefined) {
        window.AppState.filtrosActuales.año = ahora.getFullYear();
    }

    const headerDate = document.getElementById('fecha-header');
    if (headerDate) {
        const opciones = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
        headerDate.innerText = ahora.toLocaleDateString('es-MX', opciones).toUpperCase();
    }

    const ultimaSeccion = localStorage.getItem(`${usuarioActual}_ultima_seccion`) || 'home';
    await showSection(ultimaSeccion);

    const btn = document.getElementById(`nav-${ultimaSeccion}`);
    if (btn) {
        document.querySelectorAll('nav button').forEach(b => b.classList.remove('nav-active'));
        btn.classList.add('nav-active');
    }

    const state = window.AppState;

    const inputAnInicio = document.getElementById('an-fecha-inicio');
    const inputAnFin = document.getElementById('an-fecha-fin');
    if (inputAnInicio) inputAnInicio.value = state.filtrosActuales.inicio;
    if (inputAnFin) inputAnFin.value = state.filtrosActuales.fin;

    const inputIngresoFecha = document.getElementById('in-fecha-inicio');
    const savedInInicio = sessionStorage.getItem(`${usuarioActual}_filtro_ingresos_inicio`);
    if (inputIngresoFecha && savedInInicio) {
        inputIngresoFecha.value = savedInInicio;
        window.AppState.filtrosActuales.inicio = savedInInicio;
    }

    const inputGastoFecha = document.getElementById('ex-fecha-inicio');
    const savedExInicio = sessionStorage.getItem(`${usuarioActual}_filtro_gastos_inicio`);
    if (inputGastoFecha && savedExInicio) {
        inputGastoFecha.value = savedExInicio;
        window.AppState.filtrosActuales.inicio = savedExInicio;
    }

    const selectoresMes = ['in-mes', 'ex-mes', 'res-mes'];
    const selectoresAnio = ['in-año', 'ex-año', 'res-año'];

    selectoresMes.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = state.filtrosActuales.mes;
    });

    selectoresAnio.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = state.filtrosActuales.año;
    });

    const inputFecha = document.getElementById('in-fecha');
    if (inputFecha && !inputFecha.value) {
        inputFecha.value = hoyStr;
    }

    refrescarVistaActual();

    if (typeof inicializarSincronizacion === 'function') {
        inicializarSincronizacion().then(() => {
            refrescarVistaActual();
        });
    }
});

// Variable global fuera de la función
let currentLoadId = 0;
async function showSection(sectionId) {
    const usuarioActual = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase();
    localStorage.setItem(`${usuarioActual}_ultima_seccion`, sectionId);

    const container = document.getElementById('app-container');
    if (!container) return;

    const loadId = ++currentLoadId;

    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('nav-active'));
    const activeBtn = document.getElementById(`nav-${sectionId}`);
    if (activeBtn) activeBtn.classList.add('nav-active');

    try {
        const response = await fetch(`${sectionId}.html`);
        if (!response.ok) throw new Error("Error de carga");
        const html = await response.text();

        if (loadId !== currentLoadId) return;

        container.innerHTML = html;

        requestAnimationFrame(() => {
            const userDisplayEl = document.getElementById('user-display');
            if (userDisplayEl) userDisplayEl.innerText = (localStorage.getItem('usuarioLogueado') || localStorage.getItem('session_user') || 'Soporte').toUpperCase();

            if (typeof inicializarFiltros === 'function') inicializarFiltros();
            if (typeof configurarEventosFiltros === 'function') configurarEventosFiltros();

            if (sectionId === 'home') {
                const mesGuardado = sessionStorage.getItem(`${usuarioActual}_filtro_home_mes`);
                const anioGuardado = sessionStorage.getItem(`${usuarioActual}_filtro_home_anio`);

                const mesHomeEl = document.getElementById('ex-mes') || document.getElementById('res-mes');
                const anioHomeEl = document.getElementById('ex-año') || document.getElementById('res-año');

                if (mesHomeEl && mesGuardado !== null) {
                    mesHomeEl.value = mesGuardado;
                    window.AppState.filtrosActuales.mes = parseInt(mesGuardado, 10);
                }
                if (anioHomeEl && anioGuardado !== null) {
                    anioHomeEl.value = anioGuardado;
                    window.AppState.filtrosActuales.año = parseInt(anioGuardado, 10);
                }

                inicializarFuncionesPorSeccion(sectionId);
                window.ultimaCarga = { i: -1, g: -1 };

                setTimeout(() => {
                    if (typeof actualizarGraficoDistribucion === 'function') {
                        actualizarGraficoDistribucion();
                    }
                    if (typeof window.renderizarCronologiaHome === 'function') {
                        window.renderizarCronologiaHome();
                    }
                }, 200);
            }
            else if (sectionId === 'ingresos') {
                const inicioGuardado = sessionStorage.getItem(`${usuarioActual}_filtro_ingresos_inicio`);
                const finGuardado = sessionStorage.getItem(`${usuarioActual}_filtro_ingresos_fin`);
                if (inicioGuardado && document.getElementById('in-fecha-inicio')) {
                    document.getElementById('in-fecha-inicio').value = inicioGuardado;
                    window.AppState.filtrosActuales.inicio = inicioGuardado;
                }
                if (finGuardado && document.getElementById('in-fecha-fin')) {
                    document.getElementById('in-fecha-fin').value = finGuardado;
                    window.AppState.filtrosActuales.fin = finGuardado;
                }

                inicializarFuncionesPorSeccion(sectionId);
            }
            else if (sectionId === 'gastos') {
                const inicioGuardado = sessionStorage.getItem(`${usuarioActual}_filtro_gastos_inicio`);
                const finGuardado = sessionStorage.getItem(`${usuarioActual}_filtro_gastos_fin`);
                if (inicioGuardado && document.getElementById('ex-fecha-inicio')) {
                    document.getElementById('ex-fecha-inicio').value = inicioGuardado;
                    window.AppState.filtrosActuales.inicio = inicioGuardado;
                }
                if (finGuardado && document.getElementById('ex-fecha-fin')) {
                    document.getElementById('ex-fecha-fin').value = finGuardado;
                    window.AppState.filtrosActuales.fin = finGuardado;
                }

                inicializarFuncionesPorSeccion(sectionId);
            }
            else if (sectionId === 'resumen' || sectionId === 'analisis') {
                const inicioGuardado = sessionStorage.getItem(`${usuarioActual}_filtro_analisis_inicio`);
                const finGuardado = sessionStorage.getItem(`${usuarioActual}_filtro_analisis_fin`);
                if (inicioGuardado && document.getElementById('an-fecha-inicio')) {
                    document.getElementById('an-fecha-inicio').value = inicioGuardado;
                    window.AppState.filtrosActuales.inicio = inicioGuardado;
                }
                if (finGuardado && document.getElementById('an-fecha-fin')) {
                    document.getElementById('an-fecha-fin').value = finGuardado;
                    window.AppState.filtrosActuales.fin = finGuardado;
                }

                inicializarFuncionesPorSeccion(sectionId);
            }
            else if (sectionId === 'config') {
                inicializarFuncionesPorSeccion(sectionId);
            }

            const movs = AppState.movimientos || [];
            const cats = AppState.categorias || [];

            const faltanMovimientos = (movs.length === 0);
            const faltanCategorias = (cats.length === 0);

            setTimeout(() => {
                if ((faltanMovimientos || faltanCategorias) && !AppState.cargado && typeof inicializarSincronizacion === 'function') {
                    if (typeof toggleLoading === 'function') toggleLoading(true);
                    inicializarSincronizacion().then(() => {
                        AppState.cargado = true;
                        inicializarFuncionesPorSeccion(sectionId);
                        refrescarVistaActual();
                        if (typeof toggleLoading === 'function') toggleLoading(false);
                    });
                } else {
                    inicializarFuncionesPorSeccion(sectionId);
                    refrescarVistaActual();
                }
            }, 150);
        });

    } catch (_err) {
        if (loadId === currentLoadId && typeof toggleLoading === 'function') {
            toggleLoading(false);
        }
    }
}

window.showSection = showSection;

// --- COMBOS DE LUGAR Y EVENTO EN GASTOS DESDE INGRESOS ---
window.poblarCombosLugarEventoGastosDesdeIngresos = function (lugarPreferido = '', eventoPreferido = '') {
    const selLugar = document.getElementById('ex-lugar');
    const selEvento = document.getElementById('ex-evento');
    if (!selLugar || !selEvento) return;

    const ingresos = (window.AppState?.movimientos || []).filter(
        m => m && String(m.tipo || '').trim().toLowerCase() === 'ingreso'
    );

    const lugares = Array.from(
        new Set(
            ingresos
                .map(m => String(m.lugar || '').trim().toUpperCase())
                .filter(Boolean)
        )
    ).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

    const valorActualLugar = String(lugarPreferido || selLugar.value || '').trim().toUpperCase();
    selLugar.innerHTML = '<option value="">SELECCIONAR LUGAR</option>' +
        lugares.map(lug => `<option value="${lug}">${lug}</option>`).join('');

    if (valorActualLugar && lugares.includes(valorActualLugar)) {
        selLugar.value = valorActualLugar;
    } else {
        selLugar.value = '';
    }

    window.poblarEventosGastosPorLugar(selLugar.value, eventoPreferido);
};

window.poblarEventosGastosPorLugar = function (lugarElegido = '', eventoPreferido = '') {
    const selEvento = document.getElementById('ex-evento');
    if (!selEvento) return;

    const lugarNorm = String(lugarElegido ?? document.getElementById('ex-lugar')?.value ?? '').trim().toUpperCase();
    const prevEvento = String(eventoPreferido || selEvento.value || '').trim().toUpperCase();

    if (!lugarNorm) {
        selEvento.innerHTML = '<option value="">SELECCIONAR EVENTO</option>';
        selEvento.value = '';
        selEvento.disabled = true;
        return;
    }

    const ingresosDelLugar = (window.AppState?.movimientos || []).filter(m => {
        if (!m || String(m.tipo || '').trim().toLowerCase() !== 'ingreso') return false;
        return String(m.lugar || '').trim().toUpperCase() === lugarNorm;
    });

    const eventos = Array.from(
        new Set(
            ingresosDelLugar
                .map(m => String(m.evento || '').trim().toUpperCase())
                .filter(Boolean)
        )
    ).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

    if (eventos.length === 0) {
        selEvento.innerHTML = '<option value="">SIN EVENTOS EN INGRESOS</option>';
        selEvento.value = '';
        selEvento.disabled = true;
    } else {
        selEvento.innerHTML = '<option value="">SELECCIONAR EVENTO</option>' +
            eventos.map(ev => `<option value="${ev}">${ev}</option>`).join('');
        selEvento.disabled = false;
        if (prevEvento && eventos.includes(prevEvento)) {
            selEvento.value = prevEvento;
        } else {
            selEvento.value = '';
        }
    }
};

// --- 3. LÓGICA DE VISTAS (EN APP.JS) ---
function inicializarFuncionesPorSeccion(sectionId) {
    const idLimpio = sectionId.replace('nav-', '');

    if (idLimpio === 'home') {
        if (typeof actualizarHome === 'function') actualizarHome();
        if (typeof actualizarFechaHeader === 'function') actualizarFechaHeader();
        window.ultimaCarga = { i: -1, g: -1 };
        if (typeof actualizarGraficoDistribucion === 'function') actualizarGraficoDistribucion();
        if (typeof window.renderizarCronologiaHome === 'function') window.renderizarCronologiaHome();
    }
    else if (idLimpio === 'ingresos') {
        if (typeof actualizarSelectsCategorias === 'function') actualizarSelectsCategorias();
        if (typeof poblarSubcategoriasSelect === 'function') poblarSubcategoriasSelect('in-categoria', 'in-subcategoria', 'INGRESO');
        if (typeof window.vincularEventosCookieCaptura === 'function') window.vincularEventosCookieCaptura('ingreso');
        if (typeof actualizarListadoIndividual === 'function') actualizarListadoIndividual('ingreso', 'lista-ingresos', 'count-in');
    }
    else if (idLimpio === 'gastos') {
        if (typeof actualizarSelectsCategorias === 'function') actualizarSelectsCategorias();
        if (typeof poblarSubcategoriasSelect === 'function') poblarSubcategoriasSelect('ex-categoria', 'ex-subcategoria', 'GASTO');
        if (typeof window.poblarCombosLugarEventoGastosDesdeIngresos === 'function') window.poblarCombosLugarEventoGastosDesdeIngresos();
        if (typeof window.vincularEventosCookieCaptura === 'function') window.vincularEventosCookieCaptura('gasto');
        if (typeof actualizarListadoIndividual === 'function') actualizarListadoIndividual('gasto', 'lista-gastos', 'count-ex');
    }
    else if (idLimpio === 'analisis') {
        if (typeof actualizarResumen === 'function') actualizarResumen();
        if (typeof window.renderizarPestanasAnalisis === 'function') window.renderizarPestanasAnalisis();
    }
    else if (idLimpio === 'config') {
        if (typeof abrirVistaAjustesInteligente === 'function') abrirVistaAjustesInteligente();
        if (typeof poblarSelectCategoriasParaSub === 'function') poblarSelectCategoriasParaSub();
        if (typeof renderizarSubcategoriasConfig === 'function') renderizarSubcategoriasConfig();
    }
}

function refrescarVistaActual() {
    const ahora = new Date();
    const mesActual = window.AppState?.filtrosActuales?.mes ?? ahora.getMonth();
    const anioActual = window.AppState?.filtrosActuales?.año ?? ahora.getFullYear();

    ['res', 'ex', 'in', 'an'].forEach(pref => {
        const m = document.getElementById(`${pref}-mes`);
        const a = document.getElementById(`${pref}-año`);

        if (m && m.value === '') m.value = mesActual;
        if (a && a.value === '') a.value = anioActual;
    });

    try {
        let contenedorFecha = document.getElementById('header-fecha') ||
            document.getElementById('fecha-actual') ||
            document.getElementById('txt-fecha') ||
            document.getElementById('fecha-sistema');

        if (!contenedorFecha) {
            const todosLosElementos = document.querySelectorAll('p, span, div, small, h4');
            const saludoUser = Array.from(todosLosElementos).find(el => el.innerText && el.innerText.toUpperCase().includes('HOLA,'));

            if (saludoUser) {
                contenedorFecha = saludoUser.nextElementSibling || saludoUser.querySelector('span');
            }
        }

        if (contenedorFecha) {
            const opciones = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
            contenedorFecha.innerText = new Date()
                .toLocaleDateString('es-MX', opciones)
                .replace(',', '')
                .toUpperCase();
        }
    } catch (_err) {
        // Contenedor de fecha opcional
    }

    if (typeof actualizarHome === 'function') {
        actualizarHome();
    }

    if (typeof window.renderizarCronologiaHome === 'function' && document.getElementById('home-cronologia-periodo')) {
        window.renderizarCronologiaHome();
    }

    const activeBtn = document.querySelector('.nav-active');
    const seccionId = activeBtn ? activeBtn.id : '';

    const inputInicioAnálisis = document.getElementById('an-fecha-inicio');
    const inputFinAnálisis = document.getElementById('an-fecha-fin');

    if (inputInicioAnálisis && inputInicioAnálisis.value && inputFinAnálisis && inputFinAnálisis.value) {
        if (window.AppState?.filtrosActuales) {
            window.AppState.filtrosActuales.inicio = inputInicioAnálisis.value;
            window.AppState.filtrosActuales.fin = inputFinAnálisis.value;
        }

        if (typeof actualizarAnalisisFinanciero === 'function') {
            actualizarAnalisisFinanciero();
        } else if (typeof actualizarResumen === 'function') {
            actualizarResumen();
        }
    }
    else if (seccionId === 'nav-ingresos') {
        if (typeof window.refrescarVistaIngresos === 'function') {
            window.refrescarVistaIngresos();
        } else if (typeof actualizarListadoIndividual === 'function') {
            actualizarListadoIndividual('ingreso', 'lista-ingresos', 'count-in');
        }
    }
    else if (seccionId === 'nav-gastos') {
        if (typeof window.poblarCombosLugarEventoGastosDesdeIngresos === 'function') {
            window.poblarCombosLugarEventoGastosDesdeIngresos();
        }
        const m = document.getElementById('ex-mes');
        const a = document.getElementById('ex-año');
        if (m && window.AppState?.filtrosActuales && m.value !== '') window.AppState.filtrosActuales.mes = parseInt(m.value, 10);
        if (a && window.AppState?.filtrosActuales && a.value !== '') window.AppState.filtrosActuales.año = parseInt(a.value, 10);

        if (typeof actualizarListadoIndividual === 'function') {
            actualizarListadoIndividual('gasto', 'lista-gastos', 'count-ex');
        }
    }
    else if (seccionId === 'nav-resumen') {
        const m = document.getElementById('res-mes');
        const a = document.getElementById('res-año');
        if (m && window.AppState?.filtrosActuales && m.value !== '') window.AppState.filtrosActuales.mes = parseInt(m.value, 10);
        if (a && window.AppState?.filtrosActuales && a.value !== '') window.AppState.filtrosActuales.año = parseInt(a.value, 10);

        if (typeof actualizarResumen === 'function') {
            actualizarResumen();
        }
    }

    requestAnimationFrame(() => {
        if (typeof window.actualizarGraficoDistribucion === 'function') {
            window.actualizarGraficoDistribucion();
        }

        if (seccionId === 'resumen' || seccionId === 'analisis' || seccionId === 'nav-resumen') {
            if (typeof window.actualizarResumen === 'function') {
                window.actualizarResumen();
            }
        }
    });
}

window.obtenerMovimientosFiltrados = function () {
    const movimientos = window.AppState?.movimientos || [];
    const { inicio, fin } = window.AppState?.filtrosActuales || {};

    if (inicio && fin) {
        const inicioTime = new Date(inicio + 'T00:00:00').getTime();
        const finTime = new Date(fin + 'T23:59:59').getTime();

        return movimientos.filter(m => {
            if (!m.fecha) return false;

            let movTime = NaN;
            const fechaStr = String(m.fecha).trim();

            if (fechaStr.includes('-')) {
                const soloFecha = fechaStr.split('T')[0];
                movTime = new Date(soloFecha + 'T00:00:00').getTime();
            } else if (fechaStr.includes('/')) {
                const partes = fechaStr.split('/');
                if (partes.length === 3) {
                    movTime = new Date(`${partes[2]}-${partes[1]}-${partes[0]}T00:00:00`).getTime();
                }
            } else {
                movTime = new Date(m.fecha).getTime();
            }

            if (isNaN(movTime)) return false;

            return movTime >= inicioTime && movTime <= finTime;
        });
    }

    return movimientos;
};

function fMXN(monto) {
    const valor = parseFloat(monto);
    if (isNaN(valor)) return "$0.00";
    return valor.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
}

window.formatearFechaMX = function (fechaString) {
    if (!fechaString) return "";
    const fecha = new Date(fechaString.includes('T') ? fechaString : `${fechaString}T00:00:00`);
    return fecha.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

window.guardarFiltrosHome = function () {
    const usuarioActual = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase();
    const mes = document.getElementById('ex-mes')?.value;
    const anio = document.getElementById('ex-año')?.value;

    if (mes !== undefined && mes !== '') sessionStorage.setItem(`${usuarioActual}_filtro_home_mes`, mes);
    if (anio !== undefined && anio !== '') sessionStorage.setItem(`${usuarioActual}_filtro_home_anio`, anio);
};

window.guardarFiltrosIngresos = function () {
    const usuarioActual = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase();
    const inicio = document.getElementById('in-fecha-inicio')?.value;
    const fin = document.getElementById('in-fecha-fin')?.value;
    if (inicio) sessionStorage.setItem(`${usuarioActual}_filtro_ingresos_inicio`, inicio);
    if (fin) sessionStorage.setItem(`${usuarioActual}_filtro_ingresos_fin`, fin);
};

window.guardarFiltrosGastos = function () {
    const usuarioActual = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase();
    const inicio = document.getElementById('ex-fecha-inicio')?.value;
    const fin = document.getElementById('ex-fecha-fin')?.value;
    if (inicio) sessionStorage.setItem(`${usuarioActual}_filtro_gastos_inicio`, inicio);
    if (fin) sessionStorage.setItem(`${usuarioActual}_filtro_gastos_fin`, fin);
};

window.guardarFiltrosAnalisis = function () {
    const usuarioActual = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase();
    const inicio = document.getElementById('an-fecha-inicio')?.value;
    const fin = document.getElementById('an-fecha-fin')?.value;
    if (inicio) sessionStorage.setItem(`${usuarioActual}_filtro_analisis_inicio`, inicio);
    if (fin) sessionStorage.setItem(`${usuarioActual}_filtro_analisis_fin`, fin);
};

// ==========================================
// COOKIE DE CONTEXTO EN CAPTURA (GASTOS / INGRESOS)
// ==========================================
window.setCookieContexto = function (nombre, valor, dias = 30) {
    const d = new Date();
    d.setTime(d.getTime() + (dias * 24 * 60 * 60 * 1000));
    const expira = "expires=" + d.toUTCString();
    document.cookie = `${encodeURIComponent(nombre)}=${encodeURIComponent(valor)};${expira};path=/;SameSite=Lax`;
};

window.getCookieContexto = function (nombre) {
    const buscado = encodeURIComponent(nombre) + "=";
    const partes = document.cookie.split(";");
    for (let i = 0; i < partes.length; i++) {
        const c = partes[i].trim();
        if (c.indexOf(buscado) === 0) {
            return decodeURIComponent(c.substring(buscado.length));
        }
    }
    return "";
};

function getClaveCookieCaptura(tipo) {
    const usuario = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase().trim();
    const pref = tipo === 'ingreso' ? 'in' : 'ex';
    return `ctrlfin_${usuario}_${pref}_contexto`;
}

window.guardarCookieCaptura = function (tipo) {
    const pref = tipo === 'ingreso' ? 'in' : 'ex';
    const lugar = String(document.getElementById(`${pref}-lugar`)?.value || '').trim().toUpperCase();
    const evento = String(document.getElementById(`${pref}-evento`)?.value || '').trim().toUpperCase();
    const fecha = String(document.getElementById(`${pref}-fecha`)?.value || '').trim();
    const categoria = String(document.getElementById(`${pref}-categoria`)?.value || '').trim().toUpperCase();
    const subcategoria = String(document.getElementById(`${pref}-subcategoria`)?.value || '').trim().toUpperCase();

    const payload = { lugar, evento, fecha, categoria, subcategoria };
    window.setCookieContexto(getClaveCookieCaptura(tipo), JSON.stringify(payload), 30);
};

window.aplicarCookieCaptura = function (tipo) {
    const pref = tipo === 'ingreso' ? 'in' : 'ex';
    const raw = window.getCookieContexto(getClaveCookieCaptura(tipo));
    if (!raw) return;

    try {
        const ctx = JSON.parse(raw);
        const elLugar = document.getElementById(`${pref}-lugar`);
        const elEvento = document.getElementById(`${pref}-evento`);
        const elFecha = document.getElementById(`${pref}-fecha`);
        const elCat = document.getElementById(`${pref}-categoria`);
        const elSub = document.getElementById(`${pref}-subcategoria`);

        if (tipo === 'gasto' && typeof window.poblarCombosLugarEventoGastosDesdeIngresos === 'function') {
            window.poblarCombosLugarEventoGastosDesdeIngresos(ctx.lugar || '', ctx.evento || '');
        } else {
            if (elLugar && ctx.lugar) elLugar.value = String(ctx.lugar).toUpperCase();
            if (elEvento && ctx.evento) elEvento.value = String(ctx.evento).toUpperCase();
        }

        if (elFecha && ctx.fecha) elFecha.value = ctx.fecha;

        if (elCat && ctx.categoria) {
            elCat.value = ctx.categoria;
            if (typeof window.poblarSubcategoriasSelect === 'function') {
                const tipoCat = tipo === 'ingreso' ? 'INGRESO' : 'GASTO';
                window.poblarSubcategoriasSelect(`${pref}-categoria`, `${pref}-subcategoria`, tipoCat);
            }
        }
        if (elSub && ctx.subcategoria) {
            elSub.value = ctx.subcategoria;
        }
    } catch (_err) {
        // Cookie no válida
    }
};

window.vincularEventosCookieCaptura = function (tipo) {
    const pref = tipo === 'ingreso' ? 'in' : 'ex';
    const ids = [`${pref}-lugar`, `${pref}-evento`, `${pref}-fecha`, `${pref}-categoria`, `${pref}-subcategoria`];

    ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el || el.dataset.cookieBound === '1') return;
        el.dataset.cookieBound = '1';
        el.addEventListener('change', () => window.guardarCookieCaptura(tipo));
        if (el.tagName === 'INPUT' && el.type === 'text') {
            el.addEventListener('input', () => window.guardarCookieCaptura(tipo));
        }
    });

    window.aplicarCookieCaptura(tipo);
};

// Limpia SOLO monto y detalle (conservando lugar, evento y fecha desde la cookie)
window.limpiarSoloMontoYDetalle = function (tipo) {
    const pref = tipo === 'ingreso' ? 'in' : 'ex';
    window.guardarCookieCaptura(tipo);

    const mask = document.getElementById(`${pref}-monto-mask`);
    const hidden = document.getElementById(`${pref}-monto-hidden`);
    const desc = document.getElementById(`${pref}-desc`);

    if (mask) mask.value = '';
    if (hidden) hidden.value = '0';
    if (desc) desc.value = '';

    window.aplicarCookieCaptura(tipo);

    if (desc) desc.focus();
};

// ==========================================
// SUBCATEGORÍAS, PESTAÑAS DE CONFIG Y EVENTOS
// ==========================================
window.partidasEventoTemp = window.partidasEventoTemp || [];

window.cambiarTabConfig = function (tab) {
    const esCat = tab === 'categorias';
    const panelCat = document.getElementById('panel-tab-categorias');
    const panelSub = document.getElementById('panel-tab-subcategorias');
    const btnCat = document.getElementById('tab-btn-categorias');
    const btnSub = document.getElementById('tab-btn-subcategorias');
    const titulo = document.getElementById('titulo-tab-config');

    if (!panelCat || !panelSub) return;

    panelCat.classList.toggle('hidden', !esCat);
    panelSub.classList.toggle('hidden', esCat);

    const claseActiva = ['bg-white', 'text-stone-800', 'shadow-sm'];
    const claseInactiva = ['text-stone-500', 'hover:text-stone-800'];

    if (btnCat && btnSub) {
        if (esCat) {
            btnCat.classList.add(...claseActiva);
            btnCat.classList.remove(...claseInactiva);
            btnSub.classList.remove(...claseActiva);
            btnSub.classList.add(...claseInactiva);
            if (titulo) titulo.textContent = 'NUEVAS CATEGORÍAS';
        } else {
            btnSub.classList.add(...claseActiva);
            btnSub.classList.remove(...claseInactiva);
            btnCat.classList.remove(...claseActiva);
            btnCat.classList.add(...claseInactiva);
            if (titulo) titulo.textContent = 'NUEVAS SUBCATEGORÍAS';
            window.poblarSelectCategoriasParaSub();
            window.renderizarSubcategoriasConfig();
        }
    }
};

window.poblarSelectCategoriasParaSub = function () {
    const select = document.getElementById('nueva-subcat-categoria');
    if (!select) return;

    const cats = window.AppState?.categorias || [];
    const valorPrevio = select.value;

    select.innerHTML = '<option value="">CATEGORÍA</option>';
    cats.forEach(c => {
        const nombreUpper = String(c.nombre || '').toUpperCase();
        const tipoUpper = String(c.tipo || '').toUpperCase();
        const opt = document.createElement('option');
        opt.value = nombreUpper;
        opt.dataset.tipo = tipoUpper;
        opt.textContent = `${nombreUpper} (${tipoUpper})`;
        select.appendChild(opt);
    });

    if (valorPrevio) select.value = valorPrevio.toUpperCase();
    window.actualizarBadgeTipoSubcategoria();
};

window.actualizarBadgeTipoSubcategoria = function () {
    const select = document.getElementById('nueva-subcat-categoria');
    const badge = document.getElementById('badge-subcat-tipo');
    if (!select || !badge) return;

    const opcion = select.options[select.selectedIndex];
    const tipo = String(opcion?.dataset?.tipo || '').toUpperCase();

    if (!tipo) {
        badge.textContent = 'TIPO: —';
        badge.className = 'px-3 py-1 rounded-full text-[11px] font-bold uppercase bg-stone-100 text-stone-500 border border-stone-200';
        return;
    }

    badge.textContent = `TIPO: ${tipo}`;
    badge.className = 'px-3 py-1 rounded-full text-[11px] font-bold uppercase bg-amber-50 text-amber-800 border border-amber-200';
};

window.agregarSubCategoria = async function (event) {
    if (event) event.preventDefault();

    const selectCat = document.getElementById('nueva-subcat-categoria');
    const inputNombre = document.getElementById('nueva-subcat-nombre');

    const categoria = String(selectCat?.value || '').trim().toUpperCase();
    const subcategoria = String(inputNombre?.value || '').trim().toUpperCase();
    const tipo = String(selectCat?.options[selectCat.selectedIndex]?.dataset?.tipo || '').trim().toUpperCase();

    if (!categoria || !subcategoria) {
        alert('SELECCIONA UNA CATEGORÍA Y ESCRIBE EL NOMBRE DE LA SUBCATEGORÍA.');
        return;
    }

    const nuevoItem = {
        id: Date.now(),
        categoria,
        subcategoria,
        tipo
    };

    try {
        if (typeof toggleLoading === 'function') toggleLoading(true);

        const resp = await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'agregarSubCategoria',
                id: nuevoItem.id,
                categoria: nuevoItem.categoria,
                subcategoria: nuevoItem.subcategoria,
                tipo: nuevoItem.tipo
            })
        });
        const data = await resp.json();
        if (data && data.subcategoria) {
            nuevoItem.tipo = String(data.subcategoria.tipo || nuevoItem.tipo).toUpperCase();
        }

        window.AppState.subcategorias = window.AppState.subcategorias || [];
        window.AppState.subcategorias.push(nuevoItem);

        const usuarioActual = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase();
        localStorage.setItem(`financiero_state_${usuarioActual}`, JSON.stringify(window.AppState));

        if (inputNombre) inputNombre.value = '';
        window.renderizarSubcategoriasConfig();
    } catch (_err) {
        alert('NO SE PUDO GUARDAR LA SUBCATEGORÍA.');
    } finally {
        if (typeof toggleLoading === 'function') toggleLoading(false);
    }
};

window.editarSubCategoria = async function (id) {
    const subs = window.AppState?.subcategorias || [];
    const actual = subs.find(s => Number(s.id) === Number(id));
    if (!actual) return;

    const nuevoNombre = prompt(
        'EDITAR NOMBRE DE SUBCATEGORÍA:',
        String(actual.subcategoria || '').toUpperCase()
    );
    if (nuevoNombre === null) return;

    const subcatLimpia = String(nuevoNombre).trim().toUpperCase();
    if (!subcatLimpia) {
        alert('EL NOMBRE DE LA SUBCATEGORÍA NO PUEDE ESTAR VACÍO.');
        return;
    }

    try {
        if (typeof toggleLoading === 'function') toggleLoading(true);

        const resp = await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'actualizarSubCategoria',
                id: actual.id,
                categoria: String(actual.categoria || '').toUpperCase(),
                subcategoria: subcatLimpia,
                tipo: String(actual.tipo || '').toUpperCase()
            })
        });
        const data = await resp.json();

        actual.subcategoria = subcatLimpia;
        if (data && data.tipo) {
            actual.tipo = String(data.tipo).toUpperCase();
        }

        const usuarioActual = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase();
        localStorage.setItem(`financiero_state_${usuarioActual}`, JSON.stringify(window.AppState));

        window.renderizarSubcategoriasConfig();
    } catch (_err) {
        alert('NO SE PUDO ACTUALIZAR LA SUBCATEGORÍA.');
    } finally {
        if (typeof toggleLoading === 'function') toggleLoading(false);
    }
};

window.renderizarSubcategoriasConfig = function () {
    const contIngreso = document.getElementById('lista-subcats-ingreso');
    const contGasto = document.getElementById('lista-subcats-gasto');
    if (!contIngreso || !contGasto) return;

    const subs = window.AppState?.subcategorias || [];
    const ingresos = subs.filter(s => String(s.tipo || '').toUpperCase() === 'INGRESO');
    const gastos = subs.filter(s => String(s.tipo || '').toUpperCase() === 'GASTO');

    const pintar = (lista, contenedor) => {
        if (lista.length === 0) {
            contenedor.innerHTML = '<p class="text-xs text-stone-400 uppercase">SIN SUBCATEGORÍAS</p>';
            return;
        }
        contenedor.innerHTML = lista.map(s => {
            const subUpper = String(s.subcategoria || '').toUpperCase();
            const catUpper = String(s.categoria || '').toUpperCase();
            return `
                <div class="group flex items-center justify-between bg-stone-50/70 hover:bg-stone-100/90 border border-stone-200/80 px-4 py-3 rounded-xl text-xs font-bold uppercase text-stone-700 transition-all">
                    <div class="truncate pr-2">
                        <span>${subUpper}</span>
                        <span class="text-[10px] font-semibold text-stone-400 ml-1.5">[${catUpper}]</span>
                    </div>
                    <div class="flex items-center gap-3 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button type="button" onclick="editarSubCategoria(${s.id})"
                            class="text-[11px] font-bold uppercase tracking-wider text-stone-400 hover:text-stone-700 transition-colors">
                            EDITAR
                        </button>
                        <button type="button" onclick="eliminarSubCategoria(${s.id})"
                            class="text-xs font-bold uppercase text-rose-400 hover:text-rose-600 transition-colors" title="ELIMINAR">
                            X
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    };

    pintar(ingresos, contIngreso);
    pintar(gastos, contGasto);
};

window.eliminarSubCategoria = async function (id) {
    try {
        if (typeof toggleLoading === 'function') toggleLoading(true);
        await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'eliminarSubCategoria', id })
        });
        window.AppState.subcategorias = (window.AppState.subcategorias || []).filter(s => Number(s.id) !== Number(id));
        const usuarioActual = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase();
        localStorage.setItem(`financiero_state_${usuarioActual}`, JSON.stringify(window.AppState));
        window.renderizarSubcategoriasConfig();
    } catch (_err) {
        // Error al eliminar subcategoría
    } finally {
        if (typeof toggleLoading === 'function') toggleLoading(false);
    }
};

window.poblarSubcategoriasSelect = function (idSelectCat, idSelectSub, tipoEsperado) {
    const selCat = document.getElementById(idSelectCat);
    const selSub = document.getElementById(idSelectSub);
    if (!selSub) return;

    const catElegida = selCat ? String(selCat.value || '').trim().toUpperCase() : '';
    const tipoNorm = String(tipoEsperado || '').trim().toUpperCase();

    if (!catElegida || catElegida === 'SELECCIONAR CATEGORIA' || catElegida === 'SELECCIONAR CATEGORÍA') {
        selSub.innerHTML = '<option value="">SELECCIONAR SUBCATEGORÍA</option>';
        selSub.value = '';
        selSub.disabled = true;
        return;
    }

    const subs = (window.AppState?.subcategorias || []).filter(s => {
        if (!s) return false;
        const coincideCat = String(s.categoria || '').trim().toUpperCase() === catElegida;
        if (!coincideCat) return false;

        if (tipoNorm && s.tipo) {
            const tipoItem = String(s.tipo || '').trim().toUpperCase();
            if (tipoItem && tipoItem !== tipoNorm) return false;
        }
        return true;
    });

    const unicas = Array.from(
        new Set(subs.map(s => String(s.subcategoria || '').trim().toUpperCase()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

    if (unicas.length === 0) {
        selSub.innerHTML = '<option value="">SIN SUBCATEGORÍAS</option>';
        selSub.value = '';
        selSub.disabled = true;
    } else {
        selSub.innerHTML = '<option value="">SELECCIONAR SUBCATEGORÍA</option>' +
            unicas.map(sub => `<option value="${sub}">${sub}</option>`).join('');
        selSub.disabled = false;
    }
};

window.sincronizarLugarEvento = function (val) {
    const exLugar = document.getElementById('ex-lugar');
    if (exLugar) exLugar.value = String(val || '').toUpperCase();
};

window.sincronizarFechaEvento = function (val) {
    const exFecha = document.getElementById('ex-fecha');
    if (exFecha) exFecha.value = val;
};

window.limpiarEncabezadoEvento = function () {
    ['ex-evento-lugar', 'ex-evento-fecha', 'ex-evento', 'ex-lugar', 'ex-fecha'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    window.partidasEventoTemp = [];
    window.renderizarPartidasEvento();
};

window.agregarPartidaEvento = function () {
    const lugar = (document.getElementById('ex-evento-lugar')?.value || document.getElementById('ex-lugar')?.value || '').trim().toUpperCase();
    const evento = (document.getElementById('ex-evento')?.value || '').trim().toUpperCase();
    const fecha = document.getElementById('ex-evento-fecha')?.value || document.getElementById('ex-fecha')?.value || '';
    const cat = String(document.getElementById('ex-categoria')?.value || '').toUpperCase();
    const subcat = String(document.getElementById('ex-subcategoria')?.value || '').toUpperCase();
    const desc = (document.getElementById('ex-desc')?.value || '').trim().toUpperCase();
    const monto = parseFloat(document.getElementById('ex-monto-hidden')?.value || '0') || 0;

    if (!lugar || !fecha) {
        alert('CAPTURA PRIMERO EL LUGAR Y LA FECHA DEL EVENTO.');
        return;
    }
    if (!cat || monto <= 0) {
        alert('SELECCIONA UNA CATEGORÍA Y UN MONTO MAYOR A 0 PARA AGREGAR LA PARTIDA.');
        return;
    }

    window.partidasEventoTemp.push({
        id: Date.now() + window.partidasEventoTemp.length,
        tipo: 'GASTO',
        fecha,
        lugar,
        evento,
        cat,
        subcat,
        desc,
        monto
    });

    if (document.getElementById('ex-subcategoria')) document.getElementById('ex-subcategoria').value = '';
    if (document.getElementById('ex-desc')) document.getElementById('ex-desc').value = '';
    if (document.getElementById('ex-monto-mask')) document.getElementById('ex-monto-mask').value = '';
    if (document.getElementById('ex-monto-hidden')) document.getElementById('ex-monto-hidden').value = '0';

    window.renderizarPartidasEvento();
};

window.quitarPartidaEvento = function (id) {
    window.partidasEventoTemp = (window.partidasEventoTemp || []).filter(p => p.id !== id);
    window.renderizarPartidasEvento();
};

window.renderizarPartidasEvento = function () {
    const cont = document.getElementById('contenedor-partidas-evento');
    const lista = document.getElementById('lista-partidas-evento');
    const totalEl = document.getElementById('total-partidas-evento');
    const btnEvento = document.getElementById('btn-guardar-evento-gastos');
    if (!cont || !lista) return;

    const partidas = window.partidasEventoTemp || [];
    if (partidas.length === 0) {
        cont.style.display = 'none';
        if (btnEvento) btnEvento.style.display = 'none';
        return;
    }

    cont.style.display = 'block';
    if (btnEvento) btnEvento.style.display = 'inline-block';

    const suma = partidas.reduce((acc, p) => acc + (Number(p.monto) || 0), 0);
    if (totalEl) totalEl.textContent = typeof fMXN === 'function' ? fMXN(suma) : `$${suma.toFixed(2)}`;

    lista.innerHTML = partidas.map(p => `
        <div class="py-2 flex items-center justify-between gap-2 uppercase">
            <div>
                <span class="font-bold text-stone-800">${p.cat}</span>
                ${p.subcat ? `<span class="text-stone-500"> · ${p.subcat}</span>` : ''}
                ${p.desc ? `<span class="text-stone-400"> — ${p.desc}</span>` : ''}
            </div>
            <div class="flex items-center gap-3">
                <span class="font-bold text-stone-800">${typeof fMXN === 'function' ? fMXN(p.monto) : p.monto}</span>
                <button type="button" onclick="quitarPartidaEvento(${p.id})" class="text-red-500 font-bold">✕</button>
            </div>
        </div>
    `).join('');
};

window.guardarEventoGastos = async function () {
    const partidas = window.partidasEventoTemp || [];
    const lugar = (document.getElementById('ex-evento-lugar')?.value || document.getElementById('ex-lugar')?.value || '').trim().toUpperCase();
    const evento = (document.getElementById('ex-evento')?.value || '').trim().toUpperCase();
    const fecha = document.getElementById('ex-evento-fecha')?.value || document.getElementById('ex-fecha')?.value || '';

    if (!lugar || !fecha || partidas.length === 0) {
        alert('AGREGA AL MENOS UNA PARTIDA AL EVENTO ANTES DE GUARDAR.');
        return;
    }

    try {
        if (typeof toggleLoading === 'function') toggleLoading(true);
        const resp = await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'guardarMovimientosEvento',
                data: { lugar, evento, fecha, partidas }
            })
        });
        const res = await resp.json();
        if (!res.success) throw new Error(res.message || 'Error al guardar evento');

        window.AppState.movimientos = [...(window.AppState.movimientos || []), ...partidas];
        const usuarioActual = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase();
        localStorage.setItem(`financiero_state_${usuarioActual}`, JSON.stringify(window.AppState));

        window.limpiarSoloMontoYDetalle('gasto');
        window.partidasEventoTemp = [];
        window.renderizarPartidasEvento();
        if (typeof refrescarVistaActual === 'function') refrescarVistaActual();
        alert(`SE GUARDARON ${partidas.length} GASTOS DEL EVENTO EN ${lugar}.`);
    } catch (_err) {
        alert('ERROR AL GUARDAR LOS GASTOS DEL EVENTO.');
    } finally {
        if (typeof toggleLoading === 'function') toggleLoading(false);
    }
};