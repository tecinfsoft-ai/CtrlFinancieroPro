// ========================================================
// MOTOR UNIFICADO PARA INGRESOS Y GASTOS (POR ORIGEN)
// ========================================================
(function () {
    const CONFIG_ORIGEN = {
        ingreso: {
            tipo: 'ingreso',
            prefijo: 'in',
            contenedorId: 'lista-ingresos',
            contadorId: 'count-in',
            btnGuardarId: 'btn-guardar-ingreso',
            btnCancelarId: 'btn-cancelar-ingreso',
            textoGuardar: 'REGISTRAR INGRESO',
            requiereDetalle: false
        },
        gasto: {
            tipo: 'gasto',
            prefijo: 'ex',
            contenedorId: 'lista-gastos',
            contadorId: 'count-ex',
            btnGuardarId: 'btn-guardar-gasto',
            btnCancelarId: 'btn-cancelar-gasto',
            textoGuardar: 'REGISTRAR EGRESO',
            requiereDetalle: true
        }
    };

    function normalizarOrigen(origen) {
        const clave = String(origen || '').trim().toLowerCase();
        if (clave === 'gasto' || clave === 'gastos' || clave === 'ex' || clave === 'egreso') {
            return CONFIG_ORIGEN.gasto;
        }
        return CONFIG_ORIGEN.ingreso;
    }

    function normalizarAFechaISO(valor) {
        if (!valor) return '';
        if (valor instanceof Date && !isNaN(valor.getTime())) {
            const y = valor.getFullYear();
            const m = String(valor.getMonth() + 1).padStart(2, '0');
            const d = String(valor.getDate()).padStart(2, '0');
            return `${y}-${m}-${d}`;
        }

        const str = String(valor).trim();
        const matchISO = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (matchISO) return `${matchISO[1]}-${matchISO[2]}-${matchISO[3]}`;

        const matchLatam = str.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
        if (matchLatam) {
            return `${matchLatam[3]}-${matchLatam[2].padStart(2, '0')}-${matchLatam[1].padStart(2, '0')}`;
        }

        const f = new Date(str);
        if (!isNaN(f.getTime())) {
            const y = f.getFullYear();
            const m = String(f.getMonth() + 1).padStart(2, '0');
            const d = String(f.getDate()).padStart(2, '0');
            return `${y}-${m}-${d}`;
        }

        return '';
    }

    window.refrescarVistaPorOrigen = function (origen) {
        const cfg = normalizarOrigen(origen);
        const p = cfg.prefijo;

        const todosLosMovimientos = window.AppState?.movimientos || window.movimientos || [];
        const movimientosTipo = todosLosMovimientos.filter(
            m => m && String(m.tipo || '').trim().toLowerCase() === cfg.tipo
        );

        const selectLugar = document.getElementById(`${p}-filtro-lugar`);
        if (selectLugar) {
            const seleccionPrevia = selectLugar.value;
            const lugaresUnicos = Array.from(
                new Set(
                    movimientosTipo
                        .map(m => String(m.lugar || '').trim().toUpperCase())
                        .filter(Boolean)
                )
            ).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

            selectLugar.innerHTML = `<option value="">TODOS</option>` +
                lugaresUnicos.map(lug => `<option value="${lug}">${lug}</option>`).join('');

            if (seleccionPrevia && lugaresUnicos.includes(seleccionPrevia)) {
                selectLugar.value = seleccionPrevia;
            }
        }

        const lugarSeleccionado = String(selectLugar?.value || '').trim().toUpperCase();
        const fechaInicioISO = normalizarAFechaISO(document.getElementById(`${p}-fecha-inicio`)?.value);
        const fechaFinISO = normalizarAFechaISO(document.getElementById(`${p}-fecha-fin`)?.value);

        const filtrados = movimientosTipo.filter(m => {
            if (lugarSeleccionado) {
                const lugarMov = String(m.lugar || '').trim().toUpperCase();
                if (lugarMov !== lugarSeleccionado) return false;
            }

            const fechaMovISO = normalizarAFechaISO(m.fecha);
            if (!fechaMovISO) return false;

            if (fechaInicioISO && fechaMovISO < fechaInicioISO) return false;
            if (fechaFinISO && fechaMovISO > fechaFinISO) return false;

            return true;
        });

        if (typeof window.renderizarHistorialAgrupado === 'function') {
            window.renderizarHistorialAgrupado(cfg.tipo, filtrados, cfg.contenedorId, cfg.contadorId);
        }
    };

    window.guardarRegistroPorOrigen = async function (origen) {
        const cfg = normalizarOrigen(origen);
        const p = cfg.prefijo;

        const btn = document.getElementById(cfg.btnGuardarId) ||
            document.querySelector(`button[onclick*="guardarRegistro"][onclick*="${cfg.tipo}"]`);
        if (!btn) return;

        const monto = parseFloat(document.getElementById(`${p}-monto-hidden`)?.value);
        if (!monto || monto <= 0) {
            alert("Por favor ingresa un monto válido.");
            return;
        }

        const selectCat = document.getElementById(`${p}-categoria`);
        const valorCategoria = selectCat ? selectCat.value.trim().toLowerCase() : "";
        if (!valorCategoria || valorCategoria === "" || valorCategoria === "seleccionar categoria" || valorCategoria === "seleccionarcategoria") {
            alert("Por favor, selecciona una categoría válida.");
            return;
        }

        const inputDesc = document.getElementById(`${p}-desc`);
        const textoDescLimpio = inputDesc ? inputDesc.value.trim().toUpperCase() : "";

        if (cfg.requiereDetalle && !textoDescLimpio) {
            alert("El campo de detalle es obligatorio para los registros de gastos.");
            if (inputDesc) inputDesc.focus();
            return;
        }

        const esEdicion = !!window.editandoId;
        const idMovi = window.editandoId || Date.now();
        const registroPrevio = esEdicion
            ? (window.AppState?.movimientos || []).find(m => String(m.id) === String(idMovi))
            : null;

        const inputLugar = document.getElementById(`${p}-lugar`);
        const textoLugar = inputLugar
            ? inputLugar.value.trim().toUpperCase()
            : String(registroPrevio?.lugar || '').trim().toUpperCase();

        const fileTicket = document.getElementById('file-ticket')?.files[0] || null;
        const filePdf = document.getElementById('file-pdf')?.files[0] || null;
        const fileXml = document.getElementById('file-xml')?.files[0] || null;

        const comprobanteTicket = typeof archivoABase64 === 'function' ? await archivoABase64(fileTicket) : null;
        const comprobantePdf = typeof archivoABase64 === 'function' ? await archivoABase64(filePdf) : null;
        const comprobanteXml = typeof archivoABase64 === 'function' ? await archivoABase64(fileXml) : null;

        const usuarioActual = (localStorage.getItem('session_userName') || localStorage.getItem('session_user') || '').toLowerCase();
        const montoPuro = parseFloat(monto.toString().replace(/[^0-9.]/g, '')) || 0;

        const nuevaData = {
            id: idMovi,
            tipo: cfg.tipo,
            userName: usuarioActual,
            fecha: document.getElementById(`${p}-fecha`)?.value,
            cat: selectCat.value.trim().toUpperCase(),
            lugar: textoLugar,
            desc: textoDescLimpio || (cfg.tipo === 'ingreso' ? 'SIN DETALLE' : ''),
            monto: montoPuro,
            ticket: comprobanteTicket || registroPrevio?.ticket || null,
            facturaPdf: comprobantePdf || registroPrevio?.facturaPdf || null,
            facturaXml: comprobanteXml || registroPrevio?.facturaXml || null
        };

        const estadoAnterior = JSON.stringify(AppState.movimientos);

        if (esEdicion) {
            const idx = AppState.movimientos.findIndex(m => String(m.id) === String(idMovi));
            if (idx !== -1) AppState.movimientos[idx] = nuevaData;
        } else {
            AppState.movimientos.push(nuevaData);
        }

        localStorage.setItem("financiero_state", JSON.stringify(AppState));
        window.refrescarVistaPorOrigen(cfg.tipo);

        const textoOriginal = btn.innerText;
        btn.disabled = true;
        btn.innerText = "PROCESANDO...";
        btn.classList.add('opacity-70');

        try {
            const res = await FetchAPI("guardarMovimiento", { data: nuevaData });
            if (!res.success) throw new Error(res.message);

            if (typeof inicializarSincronizacion === 'function') await inicializarSincronizacion();
            window.refrescarVistaPorOrigen(cfg.tipo);
            window.limpiarFormularioPorOrigen(cfg.tipo);
        } catch (error) {
            console.error(`Error al guardar ${cfg.tipo}:`, error);
            AppState.movimientos = JSON.parse(estadoAnterior);
            localStorage.setItem("financiero_state", JSON.stringify(AppState));
            window.refrescarVistaPorOrigen(cfg.tipo);
            alert(`No se pudo guardar el ${cfg.tipo}: ` + error.message);
            btn.innerText = textoOriginal;
        } finally {
            btn.disabled = false;
            btn.classList.remove('opacity-70');
        }
    };

    window.limpiarFormularioPorOrigen = function (origen) {
        const cfg = normalizarOrigen(origen);
        const p = cfg.prefijo;

        const campos = [`${p}-categoria`, `${p}-lugar`, `${p}-desc`, `${p}-monto-mask`, `${p}-monto-hidden`];
        campos.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                if (id.endsWith('-hidden')) el.value = 0;
                else if (id.endsWith('-categoria')) el.selectedIndex = 0;
                else el.value = "";
            }
        });

        window.editandoId = null;

        ['textoTicketActual', 'textoPdfActual', 'textoXmlActual'].forEach(id => {
            const span = document.getElementById(id);
            if (span) span.innerHTML = `<span style="color: #6b7280; font-style: italic;">No hay archivo</span>`;
        });

        ['file-ticket', 'file-pdf', 'file-xml'].forEach(id => {
            const input = document.getElementById(id);
            if (input) input.value = '';
        });

        const btn = document.getElementById(cfg.btnGuardarId) ||
            document.querySelector(`button[onclick*="guardarRegistro"][onclick*="${cfg.tipo}"]`);
        if (btn) {
            btn.innerText = cfg.textoGuardar;
            btn.classList.remove('ring-4', 'ring-amber-100', 'bg-amber-600', 'opacity-70');
            btn.disabled = false;
        }

        const btnCancelar = document.getElementById(cfg.btnCancelarId);
        if (btnCancelar) btnCancelar.style.display = 'none';
    };

    window.prepararEdicionPorOrigen = function (id, origen) {
        const mov = (window.AppState?.movimientos || []).find(m => String(m.id) === String(id));
        if (!mov) return;

        const cfg = normalizarOrigen(origen || mov.tipo);
        const p = cfg.prefijo;

        window.editandoId = mov.id;

        const fechaISO = normalizarAFechaISO(mov.fecha);
        const inputFecha = document.getElementById(`${p}-fecha`);
        if (fechaISO && inputFecha) inputFecha.value = fechaISO;

        const selectCat = document.getElementById(`${p}-categoria`);
        setTimeout(() => {
            if (selectCat) selectCat.value = mov.cat;
        }, 150);

        const inputLugar = document.getElementById(`${p}-lugar`);
        if (inputLugar) inputLugar.value = mov.lugar || '';

        const inputDesc = document.getElementById(`${p}-desc`);
        if (inputDesc) inputDesc.value = mov.desc || '';

        const mask = document.getElementById(`${p}-monto-mask`);
        const hidden = document.getElementById(`${p}-monto-hidden`);
        if (mask && hidden) {
            const montoLimpio = parseFloat(String(mov.monto || 0).replace(/[^0-9.]/g, '')) || 0;
            hidden.value = montoLimpio;
            mask.value = montoLimpio.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
        }

        const btnGuardar = document.getElementById(cfg.btnGuardarId) ||
            document.querySelector(`button[onclick*="guardarRegistro"][onclick*="${cfg.tipo}"]`);
        if (btnGuardar) {
            btnGuardar.innerText = "ACTUALIZAR REGISTRO";
            btnGuardar.classList.add('ring-4', 'ring-amber-100', 'bg-amber-600');
        }

        const btnCancelar = document.getElementById(cfg.btnCancelarId);
        if (btnCancelar) {
            btnCancelar.style.display = 'block';
            btnCancelar.classList.remove('hidden');
        }

        const archivos = [
            { url: mov.ticket, textoId: 'textoTicketActual' },
            { url: mov.facturaPdf, textoId: 'textoPdfActual' },
            { url: mov.facturaXml, textoId: 'textoXmlActual' }
        ];

        archivos.forEach(item => {
            const span = document.getElementById(item.textoId);
            if (span) {
                const urlArchivo = typeof item.url === 'object' ? item.url?.url : item.url;
                const nombreArchivo = typeof item.url === 'object' ? item.url?.nombre : '';
                span.innerHTML = (urlArchivo && urlArchivo.trim() !== "")
                    ? `<a href="${urlArchivo}" target="_blank" style="color: #0284c7; text-decoration: underline; font-weight: 500;">${nombreArchivo || 'Ver archivo cargado'}</a>`
                    : `<span style="color: #6b7280; font-style: italic;">No hay archivo</span>`;
            }
        });
    };

    // Aliases por compatibilidad si en algún lado se llama directo con el origen
    window.refrescarVistaIngresos = () => window.refrescarVistaPorOrigen('ingreso');
    window.guardarRegistroIngreso = () => window.guardarRegistroPorOrigen('ingreso');
    window.limpiarFormularioIngreso = () => window.limpiarFormularioPorOrigen('ingreso');
    window.prepararEdicionIngreso = (id) => window.prepararEdicionPorOrigen(id, 'ingreso');

    window.refrescarVistaGastos = () => window.refrescarVistaPorOrigen('gasto');
    window.guardarRegistroGasto = () => window.guardarRegistroPorOrigen('gasto');
    window.limpiarFormularioGasto = () => window.limpiarFormularioPorOrigen('gasto');
    window.prepararEdicionGasto = (id) => window.prepararEdicionPorOrigen(id, 'gasto');
})();