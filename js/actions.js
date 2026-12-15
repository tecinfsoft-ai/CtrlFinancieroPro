// 🔥 INYECTORES GLOBALES DE EMERGENCIA (Deben ir en la línea 1 de actions.js)
Object.defineProperty(window, 'seccionActual', {
    get: function () {
        return localStorage.getItem('ultima_seccion') || 'home';
    },
    configurable: true
});

Object.defineProperty(window, 'movimientos', {
    get: function () {
        return window.AppState?.movimientos || [];
    },
    configurable: true
});

window.EstadoFinanciero = {
    ingresos: 0,
    gastos: 0,
    ultimaCarga: { i: -1, g: -1 }
};

// ==========================================
// FUNCIÓN AUXILIAR PARA COMPROBANTES
// ==========================================
function archivoABase64(file) {
    return new Promise((resolve, reject) => {
        if (!file) {
            resolve(null);
            return;
        }
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve({
            nombre: file.name,
            tipo: file.type,
            datos: reader.result.split(',')[1]
        });
        reader.onerror = error => reject(error);
    });
}

// ==========================================
// FUNCIÓN DE GUARDADO PRINCIPAL (DELEGADA POR ORIGEN)
// ==========================================
async function guardarRegistro(tipo) {
    if (typeof window.guardarRegistroPorOrigen === 'function') {
        return await window.guardarRegistroPorOrigen(tipo);
    }

    const btn = document.querySelector(`#sec-${tipo}s button[onclick^="guardarRegistro"]`);
    if (!btn) return;

    const pref = tipo === 'ingreso' ? 'in' : 'ex';
    const monto = parseFloat(document.getElementById(`${pref}-monto-hidden`).value);

    if (!monto || monto <= 0) {
        alert("Por favor ingresa un monto válido.");
        return;
    }

    const selectCat = document.getElementById(`${pref}-categoria`);
    const valorCategoria = selectCat ? selectCat.value.trim().toLowerCase() : "";

    if (!valorCategoria || valorCategoria === "" || valorCategoria === "seleccionar categoria" || valorCategoria === "seleccionarcategoria") {
        alert("Por favor, selecciona una categoría válida.");
        return;
    }

    const selectSubCat = document.getElementById(`${pref}-subcategoria`);
    const textoSubCat = selectSubCat ? selectSubCat.value.trim().toUpperCase() : "";

    const inputDesc = document.getElementById(`${pref}-desc`);
    const textoDesc = inputDesc ? inputDesc.value.trim().toUpperCase() : "";

    if (tipo === 'gasto' && !textoDesc) {
        alert("El campo de detalle es obligatorio para los registros de gastos.");
        if (inputDesc) inputDesc.focus();
        return;
    }

    const inputLugar = document.getElementById(`${pref}-lugar`);
    const textoLugar = inputLugar ? inputLugar.value.trim().toUpperCase() : "";

    const inputEvento = document.getElementById(`${pref}-evento`);
    const textoEvento = inputEvento ? inputEvento.value.trim().toUpperCase() : "";

    const fileTicket = document.getElementById('file-ticket') ? document.getElementById('file-ticket').files[0] : null;
    const filePdf = document.getElementById('file-pdf') ? document.getElementById('file-pdf').files[0] : null;
    const fileXml = document.getElementById('file-xml') ? document.getElementById('file-xml').files[0] : null;

    const comprobanteTicket = await archivoABase64(fileTicket);
    const comprobantePdf = await archivoABase64(filePdf);
    const comprobanteXml = await archivoABase64(fileXml);
    const usuarioActual = (localStorage.getItem('session_userName') || localStorage.getItem('session_user') || '').toLowerCase();

    const idMovi = window.editandoId || Date.now();
    const montoCrudo = monto !== undefined && monto !== null ? monto.toString() : "0";
    const montoPuro = parseFloat(montoCrudo.replace(/[^0-9.]/g, '')) || 0;

    const nuevaData = {
        id: idMovi,
        tipo,
        userName: usuarioActual,
        fecha: document.getElementById(`${pref}-fecha`).value,
        cat: selectCat.value.trim().toUpperCase(),
        lugar: textoLugar,
        evento: textoEvento,
        desc: textoDesc || 'SIN DETALLE',
        monto: montoPuro,
        subcat: textoSubCat,
        ticket: comprobanteTicket,
        facturaPdf: comprobantePdf,
        facturaXml: comprobanteXml
    };

    const esEdicion = !!window.editandoId;
    const estadoAnterior = JSON.stringify(AppState.movimientos);

    if (esEdicion) {
        const idx = AppState.movimientos.findIndex(m => m.id == idMovi);
        if (idx !== -1) AppState.movimientos[idx] = nuevaData;
    } else {
        AppState.movimientos.push(nuevaData);
    }

    localStorage.setItem("financiero_state", JSON.stringify(AppState));
    if (typeof refrescarVistaActual === 'function') refrescarVistaActual();

    const textoOriginal = btn.innerText;
    btn.disabled = true;
    btn.innerText = "PROCESANDO...";
    btn.classList.add('opacity-70');

    try {
        const res = await FetchAPI("guardarMovimiento", { data: nuevaData });
        if (!res.success) throw new Error(res.message);

        await inicializarSincronizacion();
        if (typeof refrescarVistaActual === 'function') refrescarVistaActual();

        if (typeof window.limpiarSoloMontoYDetalle === 'function') {
            window.limpiarSoloMontoYDetalle(tipo);
            window.editandoId = null;
        } else {
            limpiarFormulario(tipo);
        }

        if (document.getElementById('file-ticket')) document.getElementById('file-ticket').value = '';
        if (document.getElementById('file-pdf')) document.getElementById('file-pdf').value = '';
        if (document.getElementById('file-xml')) document.getElementById('file-xml').value = '';

    } catch (error) {
        console.error("Error:", error);
        AppState.movimientos = JSON.parse(estadoAnterior);
        localStorage.setItem("financiero_state", JSON.stringify(AppState));
        if (typeof refrescarVistaActual === 'function') refrescarVistaActual();
        alert("No se pudo guardar: " + error.message);
        btn.innerText = textoOriginal;
    } finally {
        btn.disabled = false;
        btn.classList.remove('opacity-70');
    }
}

function limpiarFormulario(tipo) {
    if (typeof window.limpiarFormularioPorOrigen === 'function') {
        return window.limpiarFormularioPorOrigen(tipo);
    }

    const pref = tipo === 'ingreso' ? 'in' : 'ex';
    const campos = [`${pref}-categoria`, `${pref}-subcategoria`, `${pref}-lugar`, `${pref}-evento`, `${pref}-desc`, `${pref}-monto-mask`, `${pref}-monto-hidden`];

    campos.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            if (id.includes('hidden')) {
                el.value = 0;
            } else if (id.includes('categoria') || id.includes('subcategoria')) {
                el.selectedIndex = 0;
            } else {
                el.value = "";
            }
        }
    });

    window.editandoId = null;

    const textoTicket = document.getElementById('textoTicketActual');
    const textoPdf = document.getElementById('textoPdfActual');
    const textoXml = document.getElementById('textoXmlActual');

    if (textoTicket) textoTicket.innerHTML = `<span style="color: #6b7280; font-style: italic;">NO HAY ARCHIVO</span>`;
    if (textoPdf) textoPdf.innerHTML = `<span style="color: #6b7280; font-style: italic;">NO HAY ARCHIVO</span>`;
    if (textoXml) textoXml.innerHTML = `<span style="color: #6b7280; font-style: italic;">NO HAY ARCHIVO</span>`;

    if (document.getElementById('file-ticket')) document.getElementById('file-ticket').value = '';
    if (document.getElementById('file-pdf')) document.getElementById('file-pdf').value = '';
    if (document.getElementById('file-xml')) document.getElementById('file-xml').value = '';

    const btn = document.querySelector(`#sec-${tipo}s button[onclick^="guardarRegistro"]`);
    if (btn) {
        btn.innerText = "GUARDAR REGISTRO";
        btn.classList.remove('ring-4', 'ring-amber-100', 'bg-amber-600', 'opacity-70');
        btn.disabled = false;
    }
}

async function eliminarMovimiento(id) {
    if (!confirm("¿Deseas eliminar este registro de forma permanente?")) return;

    const estadoAnterior = JSON.stringify(AppState.movimientos);
    AppState.movimientos = AppState.movimientos.filter(m => String(m.id) !== String(id));
    localStorage.setItem("financiero_state", JSON.stringify(AppState));
    if (typeof refrescarVistaActual === 'function') refrescarVistaActual();

    try {
        const res = await FetchAPI("eliminarMovimiento", { id });
        if (!res || !res.success) {
            throw new Error(res?.message || "Error al conectar con el servidor");
        }
    } catch (error) {
        console.error("Error al eliminar:", error);
        AppState.movimientos = JSON.parse(estadoAnterior);
        localStorage.setItem("financiero_state", JSON.stringify(AppState));
        if (typeof refrescarVistaActual === 'function') refrescarVistaActual();
        alert("No se pudo eliminar el registro: " + error.message);
    }
}

async function agregarCategoria() {
    const inputCat = document.getElementById('nueva-cat-nombre');
    const selectTipo = document.getElementById('nueva-cat-tipo');
    if (!inputCat || !selectTipo) return;

    const nom = inputCat.value.trim().toUpperCase();
    const tipo = selectTipo.value;

    if (!nom || !window.AppState) return;

    const existe = window.AppState.categorias.some(c => c.nombre.toUpperCase() === nom && c.tipo === tipo);
    if (existe) {
        alert("Esta categoría ya existe.");
        return;
    }

    mostrarSpinnerGlobal();

    try {
        const nuevaCat = {
            id: Date.now(),
            nombre: nom,
            tipo: tipo
        };

        window.AppState.categorias.push(nuevaCat);

        localStorage.setItem('cats_mxn', JSON.stringify(window.AppState.categorias));
        if (typeof guardarEstadoGlobal === 'function') {
            guardarEstadoGlobal();
        } else {
            localStorage.setItem('financiero_state', JSON.stringify(window.AppState));
        }

        inputCat.value = '';

        await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: "agregarCategoria",
                id: nuevaCat.id,
                nombre: nuevaCat.nombre,
                tipo: nuevaCat.tipo
            })
        });

        await new Promise(resolve => setTimeout(resolve, 500));

        if (typeof actualizarSelectsCategorias === 'function') {
            actualizarSelectsCategorias();
        }
        if (typeof abrirVistaAjustesInteligente === 'function') {
            abrirVistaAjustesInteligente();
        }
        if (typeof refrescarVistaActual === 'function') {
            refrescarVistaActual();
        }

    } catch (error) {
        console.error("Error al sincronizar categoría:", error);
    } finally {
        ocultarSpinnerGlobal();
    }
}

async function eliminarCategoria(id) {
    if (!window.AppState) return;

    const categoriaAEliminar = window.AppState.categorias.find(c => String(c.id) === String(id));
    if (!categoriaAEliminar) return;

    const nombreCat = categoriaAEliminar.nombre;

    const tieneMovimientos = window.AppState.movimientos && window.AppState.movimientos.some(m => {
        if (!m) return false;
        const catMov = (m.cat || m.categoria || "").trim().toUpperCase();
        return catMov === nombreCat.trim().toUpperCase();
    });

    if (tieneMovimientos) {
        alert(`No se puede eliminar la categoría "${nombreCat}" porque tiene movimientos asociados.`);
        return;
    }

    if (!confirm(`¿Estás segura de que deseas eliminar la categoría "${nombreCat}"?`)) {
        return;
    }

    mostrarSpinnerGlobal();

    try {
        window.AppState.categorias = window.AppState.categorias.filter(c => String(c.id) !== String(id));
        localStorage.setItem('cats_mxn', JSON.stringify(window.AppState.categorias));
        localStorage.setItem('financiero_state', JSON.stringify(window.AppState));

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);

        const response = await fetch(API_URL, {
            method: 'POST',
            signal: controller.signal,
            body: JSON.stringify({
                action: "eliminarCategoria",
                id: id
            })
        });
        clearTimeout(timeoutId);

        await response.json();
        await new Promise(resolve => setTimeout(resolve, 400));

    } catch (error) {
        console.warn("⚠️ Aviso de red al eliminar categoría (se aplicó localmente):", error);
    } finally {
        ocultarSpinnerGlobal();
    }

    if (typeof abrirVistaAjustesInteligente === 'function') abrirVistaAjustesInteligente();
    if (typeof actualizarSelectsCategorias === 'function') actualizarSelectsCategorias();
    if (typeof refrescarVistaActual === 'function') refrescarVistaActual();
}

function borrarTodo() {
    if (confirm("⚠️ ¿Estás completamente seguro de borrar TODO el historial y las configuraciones del sistema? Esta acción no se puede deshacer.")) {
        localStorage.clear();
        location.reload();
    }
}

function prepararEdicion(id, tipo) {
    if (typeof window.prepararEdicionPorOrigen === 'function') {
        return window.prepararEdicionPorOrigen(id, tipo);
    }

    const mov = AppState.movimientos.find(m => String(m.id) === String(id));
    if (!mov) return;

    window.editandoId = id;
    const pref = tipo === 'ingreso' ? 'in' : 'ex';

    const fechaObj = new Date(mov.fecha);
    if (!isNaN(fechaObj.getTime())) {
        document.getElementById(`${pref}-fecha`).value = fechaObj.toISOString().split('T')[0];
    }

    const selectCat = document.getElementById(`${pref}-categoria`);
    setTimeout(() => {
        if (selectCat) {
            selectCat.value = mov.cat;
            if (typeof window.poblarSubcategoriasSelect === 'function') {
                window.poblarSubcategoriasSelect(`${pref}-categoria`, `${pref}-subcategoria`, tipo.toUpperCase());
            }
            const selectSub = document.getElementById(`${pref}-subcategoria`);
            if (selectSub && mov.subcat) selectSub.value = String(mov.subcat).toUpperCase();
        }
    }, 200);

    if (document.getElementById(`${pref}-lugar`)) {
        document.getElementById(`${pref}-lugar`).value = String(mov.lugar || '').toUpperCase();
    }
    if (document.getElementById(`${pref}-evento`)) {
        document.getElementById(`${pref}-evento`).value = String(mov.evento || '').toUpperCase();
    }
    if (document.getElementById(`${pref}-desc`)) {
        document.getElementById(`${pref}-desc`).value = String(mov.desc || '').toUpperCase();
    }

    const mask = document.getElementById(`${pref}-monto-mask`);
    const hidden = document.getElementById(`${pref}-monto-hidden`);

    if (mask && hidden) {
        let montoLimpio = 0;
        if (mov.monto !== undefined && mov.monto !== null) {
            const limpioStr = mov.monto.toString().replace(/[^0-9.]/g, '');
            montoLimpio = parseFloat(limpioStr) || 0;
        }

        hidden.value = montoLimpio;
        mask.value = montoLimpio.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
    }

    const btn1 = document.querySelector(`#sec-${tipo}s button[onclick^="guardarRegistro"]`) || document.getElementById(`btn-guardar-${tipo}`);
    if (btn1) {
        btn1.innerText = "ACTUALIZAR REGISTRO";
        btn1.classList.add('ring-4', 'ring-amber-100', 'bg-amber-600');
    }

    const btnCancelar = document.getElementById(`btn-cancelar-${tipo}`);
    if (btnCancelar) {
        btnCancelar.style.display = 'block';
        btnCancelar.classList.remove('hidden');
    }

    const camposArchivos = [
        { url: mov.ticket, textoId: 'textoTicketActual' },
        { url: mov.facturaPdf, textoId: 'textoPdfActual' },
        { url: mov.facturaXml, textoId: 'textoXmlActual' }
    ];

    camposArchivos.forEach(item => {
        const span = document.getElementById(item.textoId);
        if (span) {
            const urlArchivo = typeof item.url === 'object' ? item.url?.url : item.url;
            const nombreArchivo = typeof item.url === 'object' ? item.url?.nombre : '';

            if (urlArchivo && urlArchivo.trim() !== "") {
                span.innerHTML = `
                    <a href="${urlArchivo}" target="_blank" style="color: #0284c7; text-decoration: underline; font-weight: 500;">
                        ${nombreArchivo ? nombreArchivo : 'Ver archivo cargado'}
                    </a>
                `;
            } else {
                span.innerHTML = `<span style="color: #6b7280; font-style: italic;">NO HAY ARCHIVO</span>`;
            }
        }
    });
}

function cancelarEdicion(tipo) {
    window.editandoId = null;
    limpiarFormulario(tipo);

    const btn1 = document.querySelector(`#sec-${tipo}s button[onclick^="guardarRegistro"]`) || document.getElementById(`btn-guardar-${tipo}`);
    if (btn1) {
        btn1.innerText = "GUARDAR REGISTRO";
        btn1.classList.remove('ring-4', 'ring-amber-100', 'bg-amber-600');
    }

    const btnCancelar = document.getElementById(`btn-cancelar-${tipo}`);
    if (btnCancelar) {
        btnCancelar.style.display = 'none';
    }
}

// ==========================================
// CONTROL DE GRÁFICOS GLOBALES
// ==========================================
window.chartH = window.chartH || null;
window.miChartResumenInstance = window.miChartResumenInstance || null;
window.ultimaCarga = { i: -1, g: -1 };

window.actualizarGraficoDistribucion = function () {
    const canvas = document.getElementById('chartHome');
    if (!canvas) return;

    const ingresos = window.EstadoFinanciero?.ingresos || 0;
    const gastos = window.EstadoFinanciero?.gastos || 0;

    if (window.chartH && window.ultimaCarga?.i === ingresos && window.ultimaCarga?.g === gastos) {
        return;
    }

    if (window.chartH) {
        window.chartH.destroy();
    }

    const ctx = canvas.getContext('2d');
    window.chartH = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Ingresos', 'Gastos'],
            datasets: [{
                data: [ingresos, gastos],
                backgroundColor: ['#D6C7B3', '#E5E7EB']
            }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });

    window.ultimaCarga = { i: ingresos, g: gastos };
};

window.addEventListener('load', () => {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) {
        overlay.style.display = 'none';
    }
});

function mostrarSpinnerGlobal() {
    const spinner = document.getElementById('spinner-global');
    if (spinner) {
        spinner.classList.remove('hidden');
        spinner.style.display = 'flex';
    }
}

function ocultarSpinnerGlobal() {
    const spinner = document.getElementById('spinner-global');
    if (spinner) {
        spinner.classList.add('hidden');
        spinner.style.display = 'none';
    }
}

function cerrarSesion() {
    const usuarioActual = (localStorage.getItem('usuarioLogueado') || localStorage.getItem('session_user') || '').toLowerCase();

    if (usuarioActual) {
        localStorage.removeItem(`financiero_state_${usuarioActual}`);
        localStorage.removeItem(`${usuarioActual}_ultima_seccion`);
    }

    localStorage.removeItem('usuarioLogueado');
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('session_user');
    localStorage.removeItem('session_userName');
    localStorage.removeItem('ultima_seccion');
    localStorage.removeItem('financiero_state');
    localStorage.removeItem('ctrl_filtros_ingreso');
    localStorage.removeItem('ctrl_filtros_gasto');
    localStorage.removeItem('ctrl_filtros_analisis');

    sessionStorage.clear();

    if (window.AppState) {
        window.AppState = {};
    }

    window.location.replace("./login.html");
}

function obtenerPeriodoActual() {
    const seccion = window.AppState?.seccionActual || 'home';
    const pref = seccion === 'ingresos' ? 'in' : (seccion === 'gastos' ? 'ex' : 'an');

    const inputInicio = document.getElementById(`${pref}-fecha-inicio`);
    const inputFin = document.getElementById(`${pref}-fecha-fin`);

    if (inputInicio && inputFin && inputInicio.value && inputFin.value) {
        return {
            tipo: 'rango',
            inicio: inputInicio.value,
            fin: inputFin.value,
            mes: new Date(inputInicio.value + 'T00:00:00').getMonth(),
            año: new Date(inputInicio.value + 'T00:00:00').getFullYear()
        };
    }

    const mesEl = document.getElementById(`${pref}-mes`);
    const anioEl = document.getElementById(`${pref}-año`);

    const ahora = new Date();
    return {
        tipo: 'mes',
        mes: mesEl ? parseInt(mesEl.value) : ahora.getMonth(),
        año: anioEl ? parseInt(anioEl.value) : ahora.getFullYear()
    };
}

function obtenerMovimientosFiltrados() {
    const { mes, año } = obtenerPeriodoActual();
    const listaMovs = window.movimientos || [];

    return listaMovs.filter(m => {
        if (!m.fecha) return false;
        const fechaStr = String(m.fecha).split('T')[0];
        const partes = fechaStr.split('-');
        if (partes.length < 3) return false;

        const anioMov = parseInt(partes[0], 10);
        const mesMov = parseInt(partes[1], 10) - 1;
        return mesMov === mes && anioMov === año;
    });
}

const ETIQUETAS_MODO_EXCEL = {
    GENERAL: 'GENERAL',
    CATEGORIA: 'POR CATEGORÍA',
    LUGAR: 'POR LUGAR',
    EVENTO: 'POR EVENTO'
};

function obtenerEtiquetaModoExcel(modo) {
    const clave = String(modo || 'GENERAL').trim().toUpperCase();
    return ETIQUETAS_MODO_EXCEL[clave] || clave;
}

// ========================================================
// FUNCIÓN DE REPORTE FINANCIERO INTEGRADO (RESPETA MODO, LUGAR, EVENTO Y FECHAS)
// ========================================================
async function exportarFiltradoXLSX(tipo) {
    mostrarSpinnerGlobal();

    try {
        const pref = tipo === 'gasto' ? 'ex' : 'in';
        const fechaInicioStr = document.getElementById(`${pref}-fecha-inicio`)?.value || window.AppState?.filtrosActuales?.inicio;
        const fechaFinStr = document.getElementById(`${pref}-fecha-fin`)?.value || window.AppState?.filtrosActuales?.fin;
        const lugarSeleccionado = String(document.getElementById(`${pref}-filtro-lugar`)?.value || '').trim().toUpperCase();
        const eventoSeleccionado = String(document.getElementById(`${pref}-filtro-evento`)?.value || '').trim().toUpperCase();
        const modoReporte = String(document.getElementById(`${pref}-modo-reporte`)?.value || window.ESTADO_MODO_REPORTE?.[tipo] || 'GENERAL').trim().toUpperCase();

        const listaGeneral = window.AppState?.movimientos || window.movimientos || [];

        const filtrados = listaGeneral.filter(m => {
            if (!m) return false;
            if (String(m.tipo || '').trim().toLowerCase() !== tipo.toLowerCase()) return false;

            if (lugarSeleccionado) {
                const lugarMov = String(m.lugar || '').trim().toUpperCase();
                if (lugarMov !== lugarSeleccionado) return false;
            }

            if (eventoSeleccionado) {
                const eventoMov = String(m.evento || '').trim().toUpperCase();
                if (eventoMov !== eventoSeleccionado) return false;
            }

            if (fechaInicioStr || fechaFinStr) {
                const fechaMovISO = String(m.fecha || '').split('T')[0];
                if (!fechaMovISO) return false;
                if (fechaInicioStr && fechaMovISO < fechaInicioStr) return false;
                if (fechaFinStr && fechaMovISO > fechaFinStr) return false;
            }

            return true;
        });

        if (!filtrados.length) {
            alert(`Sin movimientos de ${tipo} para el periodo/filtro seleccionado.`);
            return;
        }

        const fechaInicio = new Date((fechaInicioStr || filtrados[0].fecha.split('T')[0]) + 'T00:00:00');
        const fechaFin = new Date((fechaFinStr || filtrados[filtrados.length - 1].fecha.split('T')[0]) + 'T23:59:59');

        const ahora = new Date();
        const workbook = new ExcelJS.Workbook();
        const ws = workbook.addWorksheet('Detalle');
        let filaFil = 1;

        const textoModoTitulo = obtenerEtiquetaModoExcel(modoReporte);
        const subtituloLugar = lugarSeleccionado ? ` | LUGAR: ${lugarSeleccionado}` : '';
        const subtituloEvento = eventoSeleccionado ? ` | EVENTO: ${eventoSeleccionado}` : '';
        const periodoTexto = `DEL ${fechaInicio.toLocaleDateString('es-MX', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        }).toUpperCase()} AL ${fechaFin.toLocaleDateString('es-MX', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        }).toUpperCase()}${subtituloLugar}${subtituloEvento}`;

        filaFil = Encabezado(ws, `DETALLE DE ${tipo.toUpperCase()} - ${textoModoTitulo}`, filaFil, 6);
        filaFil = Encabezado(ws, periodoTexto, filaFil, 6);
        filaFil = Encabezado(ws, "GENERADO EL " + ahora.toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }), filaFil, 6);
        filaFil++;

        if (typeof llenarTablaDetalle === 'function') {
            llenarTablaDetalle(ws, filtrados, filaFil, modoReporte);
        }

        if (typeof descargarArchivo === 'function') {
            await descargarArchivo(workbook, "Detalle_" + tipo + "_" + modoReporte.toLowerCase() + "_" + (fechaInicioStr || 'reporte') + "_al_" + (fechaFinStr || 'fecha'));
        }

    } catch (error) {
        console.error("❌ Error en el proceso:", error);
    } finally {
        ocultarSpinnerGlobal();
    }
}

window.generarLibroContable = async function () {
    const fechaInicioStr = document.getElementById('an-fecha-inicio')?.value || window.AppState?.filtrosActuales?.inicio;
    const fechaFinStr = document.getElementById('an-fecha-fin')?.value || window.AppState?.filtrosActuales?.fin;

    if (!fechaInicioStr || !fechaFinStr) {
        alert("Por favor selecciona un rango de fechas válido (Del / Al) antes de generar el reporte.");
        return;
    }

    const fechaInicio = new Date(fechaInicioStr + 'T00:00:00');
    const fechaFin = new Date(fechaFinStr + 'T23:59:59');

    const todosLosMovimientos = window.AppState?.movimientos || [];

    const filtrados = todosLosMovimientos.filter(m => {
        if (!m.fecha) return false;

        const fechaMov = new Date(m.fecha);
        if (isNaN(fechaMov.getTime())) return false;

        fechaMov.setHours(0, 0, 0, 0);
        const inicioLimpieza = new Date(fechaInicio);
        inicioLimpieza.setHours(0, 0, 0, 0);
        const finLimpieza = new Date(fechaFin);
        finLimpieza.setHours(23, 59, 59, 999);

        return fechaMov >= inicioLimpieza && fechaMov <= finLimpieza;
    });

    if (!filtrados.length) {
        alert("No hay transacciones registradas en este período para generar el reporte.");
        return;
    }

    const workbook = new ExcelJS.Workbook();
    const ahora = new Date();
    const formatearFechaLarga = (fecha) =>
        fecha
            .toLocaleDateString('es-MX', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            })
            .replace(',', '')
            .toUpperCase();

    const fechaReporteFormateada = formatearFechaLarga(ahora);
    const periodoTexto = `DEL ${formatearFechaLarga(fechaInicio)} AL ${formatearFechaLarga(fechaFin)}`;

    // --- PESTAÑA 1: ESTADO DE RESULTADOS (ORDEN CONTABLE) ---
    const sheetER = workbook.addWorksheet('Estado de Resultados');
    let filaER = 1;
    filaER = Encabezado(sheetER, "ESTADO DE RESULTADOS", filaER, 2);
    filaER = Encabezado(sheetER, "PERIODO " + periodoTexto, filaER, 2);
    filaER = Encabezado(sheetER, "GENERADO EL " + fechaReporteFormateada + " | EXPRESADO EN MXN", filaER, 2);
    filaER++;

    const resumirPorCategoria = (lista) => {
        const mapa = new Map();
        lista.forEach(m => {
            const cat = String(m.cat || m.categoria || 'SIN CATEGORÍA').trim().toUpperCase();
            const monto = Number(m.monto) || 0;
            mapa.set(cat, (mapa.get(cat) || 0) + monto);
        });
        return Array.from(mapa.entries()).sort((a, b) =>
            a[0].localeCompare(b[0], 'es', { sensitivity: 'base' })
        );
    };

    const resumenIngresos = resumirPorCategoria(filtrados.filter(m => m.tipo === 'ingreso'));
    const resumenGastos = resumirPorCategoria(filtrados.filter(m => m.tipo === 'gasto'));

    let totalIngresos = 0;
    filaER = TitRepCont(sheetER, "INGRESOS DE OPERACIÓN", null, filaER);
    if (resumenIngresos.length > 0) {
        resumenIngresos.forEach(([categoria, subtotal]) => {
            filaER = DatoRepCont(sheetER, categoria, subtotal, filaER);
            totalIngresos += subtotal;
        });
    } else {
        filaER = DatoRepCont(sheetER, "Sin ingresos registrados en el periodo", 0, filaER);
    }
    filaER = TitRepCont(sheetER, "(+) TOTAL INGRESOS NETOS", totalIngresos, filaER);
    filaER++;

    let totalGastos = 0;
    filaER = TitRepCont(sheetER, "GASTOS DE OPERACIÓN", null, filaER);
    if (resumenGastos.length > 0) {
        resumenGastos.forEach(([categoria, subtotal]) => {
            filaER = DatoRepCont(sheetER, categoria, subtotal, filaER);
            totalGastos += subtotal;
        });
    } else {
        filaER = DatoRepCont(sheetER, "Sin gastos registrados en el periodo", 0, filaER);
    }
    filaER = TitRepCont(sheetER, "(-) TOTAL GASTOS DE OPERACIÓN", totalGastos, filaER);
    filaER++;

    const utilidadOperacion = totalIngresos - totalGastos;
    filaER = TitRepCont(
        sheetER,
        utilidadOperacion >= 0 ? "UTILIDAD DE OPERACIÓN" : "PÉRDIDA DE OPERACIÓN",
        utilidadOperacion,
        filaER
    );
    filaER++;

    const utilidadNeta = utilidadOperacion;
    filaER = UtiNeta(
        sheetER,
        utilidadNeta >= 0 ? "UTILIDAD NETA DEL PERIODO" : "PÉRDIDA NETA DEL PERIODO",
        totalGastos,
        utilidadNeta,
        filaER
    );

    sheetER.getColumn('A').width = 50;
    sheetER.getColumn('B').width = 28;
    sheetER.views = [{ showGridLines: false }];

    // --- PESTAÑA 2: BALANCE GENERAL (ORDEN CONTABLE) ---
    const sheetBG = workbook.addWorksheet('Balance General');
    let filaBG = 1;
    filaBG = Encabezado(sheetBG, "BALANCE GENERAL", filaBG, 2);
    filaBG = Encabezado(sheetBG, "CORTE AL " + formatearFechaLarga(fechaFin), filaBG, 2);
    filaBG = Encabezado(sheetBG, "GENERADO EL " + fechaReporteFormateada + " | EXPRESADO EN MXN", filaBG, 2);
    filaBG++;

    let ingHist = 0, gasHist = 0;
    todosLosMovimientos.forEach(m => {
        const montoNum = Number(m.monto) || 0;
        if (m.tipo === 'ingreso') ingHist += montoNum;
        else if (m.tipo === 'gasto') gasHist += montoNum;
    });

    const resultadoAcumulado = ingHist - gasHist;

    const efectivoDisponible = resultadoAcumulado >= 0 ? resultadoAcumulado : 0;
    const totalActivo = efectivoDisponible;

    filaBG = TitRepCont(sheetBG, "ACTIVO", null, filaBG);
    filaBG = DatoRepCont(sheetBG, "Efectivo y Equivalentes de Efectivo", efectivoDisponible, filaBG);
    filaBG = TitRepCont(sheetBG, "TOTAL ACTIVO", totalActivo, filaBG);
    filaBG++;

    const pasivoCortoPlazo = resultadoAcumulado < 0 ? Math.abs(resultadoAcumulado) : 0;
    const totalPasivo = pasivoCortoPlazo;

    filaBG = TitRepCont(sheetBG, "PASIVO", null, filaBG);
    filaBG = DatoRepCont(sheetBG, "Cuentas y Obligaciones por Pagar", pasivoCortoPlazo, filaBG);
    filaBG = TitRepCont(sheetBG, "TOTAL PASIVO", totalPasivo, filaBG);
    filaBG++;

    const totalCapitalContable = resultadoAcumulado;

    filaBG = TitRepCont(sheetBG, "CAPITAL CONTABLE", null, filaBG);
    filaBG = DatoRepCont(sheetBG, "Ingresos Acumulados", ingHist, filaBG);
    filaBG = DatoRepCont(sheetBG, "(-) Gastos Acumulados", -1 * gasHist, filaBG);
    filaBG = TitRepCont(
        sheetBG,
        resultadoAcumulado >= 0 ? "UTILIDAD NETA ACUMULADA" : "PÉRDIDA NETA ACUMULADA",
        resultadoAcumulado,
        filaBG
    );
    filaBG = TitRepCont(sheetBG, "TOTAL CAPITAL CONTABLE", totalCapitalContable, filaBG);
    filaBG++;

    const totalPasivoYCapital = totalPasivo + totalCapitalContable;
    filaBG = UtiNeta(
        sheetBG,
        "TOTAL PASIVO Y CAPITAL CONTABLE",
        totalPasivo,
        totalPasivoYCapital,
        filaBG
    );

    sheetBG.getColumn('A').width = 50;
    sheetBG.getColumn('B').width = 28;
    sheetBG.views = [{ showGridLines: false }];

    const modoAn = String(document.getElementById('an-modo-reporte')?.value || 'GENERAL').trim().toUpperCase();
    const textoModoAn = obtenerEtiquetaModoExcel(modoAn);

    // --- PESTAÑA 3: INGRESOS ---
    const wsIng = workbook.addWorksheet('Ingresos');
    let filaIng = 1;
    filaIng = Encabezado(wsIng, `DETALLE DE INGRESOS - ${textoModoAn}`, filaIng, 6);
    filaIng = Encabezado(wsIng, "PERIODO " + periodoTexto, filaIng, 6);
    filaIng = Encabezado(wsIng, "GENERADO EL " + fechaReporteFormateada, filaIng, 6);
    filaIng++;
    if (typeof llenarTablaDetalle === 'function') {
        llenarTablaDetalle(wsIng, filtrados.filter(m => m.tipo === 'ingreso'), filaIng, modoAn);
    }

    // --- PESTAÑA 4: GASTOS ---
    const wsGas = workbook.addWorksheet('Gastos');
    let filaGas = 1;
    filaGas = Encabezado(wsGas, `DETALLE DE GASTOS - ${textoModoAn}`, filaGas, 6);
    filaGas = Encabezado(wsGas, "PERIODO " + periodoTexto, filaGas, 6);
    filaGas = Encabezado(wsGas, "GENERADO EL " + fechaReporteFormateada, filaGas, 6);
    filaGas++;
    if (typeof llenarTablaDetalle === 'function') {
        llenarTablaDetalle(wsGas, filtrados.filter(m => m.tipo === 'gasto'), filaGas, modoAn);
    }

    if (typeof descargarArchivo === 'function') {
        descargarArchivo(workbook, `RepCont_${fechaInicioStr}_al_${fechaFinStr}`);
    } else {
        console.error("❌ Error: La función 'descargarArchivo' no está definida.");
    }
};

window.exportarFiltradoXLSX = exportarFiltradoXLSX;

// ========================================================
// TABLA DETALLE EN EXCEL (GLOBAL PARA INGRESOS Y GASTOS):
// - Subcategorías alineadas a la izquierda (Col A) con sangría (indent: 2)
// - Esquema (outlineLevel) para expandir y contraer grupos (+ / -)
// ========================================================
function llenarTablaDetalle(ws, datos, filaLle, modoReporte = 'GENERAL') {
    ws.views = [{ state: 'normal', showGridLines: true, showOutlineSymbols: true }];
    ws.properties.outlineProperties = { summaryBelow: false };

    const estructura = typeof window.construirEstructuraReporte === 'function'
        ? window.construirEstructuraReporte(datos, modoReporte)
        : {
            modo: 'GENERAL',
            granTotal: 0,
            secciones: [{
                clave: 'GENERAL',
                titulo: '',
                totalSeccion: 0,
                categorias: typeof window.construirEstructuraAgrupadaCategoriaSubcategoria === 'function'
                    ? window.construirEstructuraAgrupadaCategoriaSubcategoria(datos).categorias
                    : []
            }]
        };

    const { modo, secciones, granTotal } = estructura;

    const escribirTablaNormalExcel = (categorias, totalTabla, etiquetaTotalTabla) => {
        const head = ws.getRow(filaLle);
        head.values = ['FECHA', 'LUGAR', 'EVENTO', 'SUBCATEGORÍA', 'DETALLE', 'MONTO'];
        head.height = 24;

        head.eachCell(c => {
            c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7E705B' } };
            c.alignment = { horizontal: 'center', vertical: 'middle' };
        });

        head.commit();
        filaLle++;

        (categorias || []).forEach(catObj => {
            const filaCat = ws.getRow(filaLle);
            filaCat.values = [
                catObj.categoria,
                '',
                '',
                '',
                `TOTAL ${catObj.categoria}:`,
                catObj.totalCategoria
            ];
            filaCat.height = 22;
            filaCat.outlineLevel = 0;

            filaCat.eachCell({ includeEmpty: true }, (cell, colNumber) => {
                cell.font = { bold: true, size: 11, color: { argb: 'FF45423E' } };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9CFC1' } };
                cell.border = {
                    top: { style: 'thin', color: { argb: 'FFC4B6A3' } },
                    bottom: { style: 'thin', color: { argb: 'FFFFFFFF' } }
                };

                if (colNumber === 1) cell.alignment = { horizontal: 'left', vertical: 'middle' };
                if (colNumber === 5) cell.alignment = { horizontal: 'right', vertical: 'middle' };
                if (colNumber === 6) {
                    cell.numFmt = '"$"#,##0.00';
                    cell.alignment = { horizontal: 'right', vertical: 'middle' };
                }
            });
            filaCat.commit();
            filaLle++;

            (catObj.subcategorias || []).forEach(subObj => {
                const filaSub = ws.getRow(filaLle);
                filaSub.values = [
                    subObj.subcategoria,
                    '',
                    '',
                    '',
                    `SUBTOTAL ${subObj.subcategoria}:`,
                    subObj.subtotalSubcategoria
                ];
                filaSub.height = 21;
                filaSub.outlineLevel = 1;

                filaSub.eachCell({ includeEmpty: true }, (cell, colNumber) => {
                    cell.font = { bold: true, size: 11, color: { argb: 'FF45423E' } };
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6DDD0' } };
                    cell.border = {
                        top: { style: 'thin', color: { argb: 'FFC4B6A3' } },
                        bottom: { style: 'thin', color: { argb: 'FFFFFFFF' } }
                    };

                    if (colNumber === 1) {
                        cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 2 };
                    }
                    if (colNumber === 5) cell.alignment = { horizontal: 'right', vertical: 'middle' };
                    if (colNumber === 6) {
                        cell.numFmt = '"$"#,##0.00';
                        cell.alignment = { horizontal: 'right', vertical: 'middle' };
                    }
                });
                filaSub.commit();
                filaLle++;

                (subObj.movimientos || []).forEach(mov => {
                    const r = ws.getRow(filaLle);
                    const montoNum = Number(mov.montoNum ?? mov.monto) || 0;
                    const fechaTexto = mov.fechaFormateada || String(mov.fecha || '').split('T')[0];
                    const lugarTexto = String(mov.lugar || '').trim().toUpperCase() || '-';
                    const eventoTexto = String(mov.evento || '').trim().toUpperCase() || '-';
                    const subcatTexto = String(mov.subcat || subObj.subcategoria || '').trim().toUpperCase() || '-';
                    const detalleTexto = String(mov.detalleTexto || mov.desc || 'SIN DETALLE').trim().toUpperCase();

                    r.values = [fechaTexto, lugarTexto, eventoTexto, subcatTexto, detalleTexto, montoNum];
                    r.height = 20;
                    r.outlineLevel = 2;

                    r.eachCell({ includeEmpty: true }, (cell, colNumber) => {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2ECE5' } };
                        cell.font = { size: 11, color: { argb: 'FF45423E' } };
                        cell.border = { bottom: { style: 'thin', color: { argb: 'FFFFFFFF' } } };

                        if (colNumber === 1) cell.alignment = { horizontal: 'center', vertical: 'middle' };
                        if (colNumber >= 2 && colNumber <= 5) cell.alignment = { horizontal: 'left', vertical: 'middle' };
                        if (colNumber === 6) {
                            cell.numFmt = '"$"#,##0.00';
                            cell.alignment = { horizontal: 'right', vertical: 'middle' };
                        }
                    });

                    r.commit();
                    filaLle++;
                });
            });
        });

        const filaSubtotalTabla = ws.getRow(filaLle);
        filaSubtotalTabla.values = ['', '', '', '', etiquetaTotalTabla, totalTabla];
        filaSubtotalTabla.height = 23;
        filaSubtotalTabla.outlineLevel = 0;

        filaSubtotalTabla.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            cell.font = { bold: true, size: 12, color: { argb: 'FF45423E' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6DFD5' } };
            cell.border = {
                top: { style: 'thin', color: { argb: 'FF7E705B' } },
                bottom: { style: 'double', color: { argb: 'FF7E705B' } }
            };
            if (colNumber === 5) cell.alignment = { horizontal: 'right', vertical: 'middle' };
            if (colNumber === 6) {
                cell.numFmt = '"$"#,##0.00';
                cell.alignment = { horizontal: 'right', vertical: 'middle' };
            }
        });
        filaSubtotalTabla.commit();
        filaLle++;
    };

    if (modo === 'GENERAL') {
        const secGeneral = secciones[0] || { categorias: [] };
        escribirTablaNormalExcel(secGeneral.categorias, granTotal, 'TOTAL:');
    } else {
        secciones.forEach(secObj => {
            ws.mergeCells(`A${filaLle}:F${filaLle}`);
            const cellTit = ws.getCell(`A${filaLle}`);
            cellTit.value = secObj.clave;
            cellTit.font = { bold: true, size: 12, color: { argb: 'FF45423E' } };
            cellTit.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFE8DE' } };
            cellTit.alignment = { horizontal: 'left', vertical: 'middle' };
            ws.getRow(filaLle).height = 24;
            filaLle++;

            escribirTablaNormalExcel(secObj.categorias, secObj.totalSeccion, `TOTAL ${secObj.clave}:`);
            filaLle++;
        });

        const filaGranTotal = ws.getRow(filaLle);
        filaGranTotal.values = ['', '', '', '', 'TOTAL GENERAL:', granTotal];
        filaGranTotal.height = 24;
        filaGranTotal.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            cell.font = { bold: true, size: 12, color: { argb: 'FF45423E' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD2C6B6' } };
            cell.border = {
                top: { style: 'thin', color: { argb: 'FF7E705B' } },
                bottom: { style: 'double', color: { argb: 'FF7E705B' } }
            };
            if (colNumber === 5) cell.alignment = { horizontal: 'right', vertical: 'middle' };
            if (colNumber === 6) {
                cell.numFmt = '"$"#,##0.00';
                cell.alignment = { horizontal: 'right', vertical: 'middle' };
            }
        });
        filaGranTotal.commit();
        filaLle++;
    }

    ws.getColumn(1).width = 24;
    ws.getColumn(2).width = 22;
    ws.getColumn(3).width = 24;
    ws.getColumn(4).width = 24;
    ws.getColumn(5).width = 38;
    ws.getColumn(6).width = 20;
}

window.llenarTablaDetalle = llenarTablaDetalle;

// ==========================================
// --- FUNCIONES AUXILIARES PARA EXCEL ---
// ==========================================
function Encabezado(ws, texto, fila, numCols = 6) {
    const colFin = String.fromCharCode(64 + Math.max(2, numCols));
    ws.mergeCells(`A${fila}:${colFin}${fila}`);
    const cell = ws.getCell(`A${fila}`);
    const textoUpper = String(texto || '').toUpperCase();
    cell.value = textoUpper;
    cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FF45423E' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
    cell.alignment = {
        horizontal: 'center',
        vertical: 'middle',
        wrapText: true
    };

    ws.views = [{ state: 'normal', showGridLines: true, showOutlineSymbols: true }];
    ws.getRow(fila).height = textoUpper.length > 45 ? 32 : 26;

    return fila + 1;
}

function TitRepCont(ws, tit, monto, fila) {
    ws.getRow(fila).height = 22;

    const cellA = ws.getCell(`A${fila}`);
    cellA.value = tit.toUpperCase();
    cellA.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cellA.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7E705B' } };
    cellA.alignment = { vertical: 'middle', horizontal: 'left' };

    const cellB = ws.getCell(`B${fila}`);
    cellB.value = monto !== null && monto !== undefined ? monto : "";
    cellB.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cellB.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7E705B' } };
    cellB.alignment = { vertical: 'middle', horizontal: 'right' };
    if (monto !== null && monto !== undefined) {
        cellB.numFmt = '"$"#,##0.00';
    }

    return fila + 1;
}

function DatoRepCont(ws, cat, monto, fila) {
    ws.getRow(fila).height = 20;
    const colorFondo = 'FFF2ECE5';
    const bordeGrisFino = { style: 'thin', color: { argb: 'FFEAE6DF' } };

    const cellA = ws.getCell(`A${fila}`);
    cellA.value = cat.toUpperCase();
    cellA.font = { name: 'Arial', size: 10, color: { argb: 'FF45423E' } };
    cellA.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorFondo } };
    cellA.alignment = { vertical: 'middle', horizontal: 'left' };
    cellA.border = { bottom: bordeGrisFino, right: bordeGrisFino };

    const cellB = ws.getCell(`B${fila}`);
    cellB.value = monto;
    cellB.font = { name: 'Arial', size: 10, color: { argb: 'FF45423E' } };
    cellB.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colorFondo } };
    cellB.alignment = { vertical: 'middle', horizontal: 'right' };
    cellB.numFmt = '"$"#,##0.00';
    cellB.border = { bottom: bordeGrisFino };

    return fila + 1;
}

function UtiNeta(ws, tit, monto, utilidad, fila) {
    ws.getRow(fila).height = 24;

    const cellA = ws.getCell(`A${fila}`);
    cellA.value = tit.toUpperCase();
    cellA.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cellA.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF45423E' } };
    cellA.alignment = { vertical: 'middle', horizontal: 'left' };

    const cellB = ws.getCell(`B${fila}`);
    cellB.value = utilidad;
    cellB.font = {
        name: 'Arial',
        size: 10,
        bold: true,
        color: { argb: utilidad >= 0 ? 'FFFFFFFF' : 'FFFF8A8A' }
    };
    cellB.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF45423E' } };
    cellB.alignment = { vertical: 'middle', horizontal: 'right' };
    cellB.numFmt = '"$"#,##0.00';

    return fila + 1;
}

async function descargarArchivo(workbook, nombre) {
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${nombre}.xlsx`;
    link.click();
}