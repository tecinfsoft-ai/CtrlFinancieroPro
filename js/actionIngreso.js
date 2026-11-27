// ========================================================
// MÓDULO DEDICADO DE INGRESOS (actionsIngresos.js)
// ========================================================

// 1. RENDERIZADO Y REFRESCO DE LA VISTA DE INGRESOS
window.refrescarVistaIngresos = function () {
    const fechaInicioStr = document.getElementById('in-fecha-inicio')?.value;
    const fechaFinStr = document.getElementById('in-fecha-fin')?.value;

    const todosLosMovimientos = window.AppState?.movimientos || [];

    // Filtrar solo ingresos dentro del rango de fechas seleccionado
    const ingresosFiltrados = todosLosMovimientos.filter(m => {
        if (!m || String(m.tipo || '').toLowerCase() !== 'ingreso') return false;
        if (!m.fecha) return false;

        if (fechaInicioStr && fechaFinStr) {
            const fechaMovStr = String(m.fecha).split('T')[0];
            return fechaMovStr >= fechaInicioStr && fechaMovStr <= fechaFinStr;
        }
        return true;
    });

    // Renderizar utilizando la estructura agrupada estilo Excel
    if (typeof window.renderizarHistorialAgrupado === 'function') {
        window.renderizarHistorialAgrupado('ingreso', ingresosFiltrados, 'lista-ingresos', 'count-in');
    }
};

// 2. GUARDAR O ACTUALIZAR REGISTRO DE INGRESO (Incluye LUGAR y DETALLE)
window.guardarRegistroIngreso = async function () {
    const btn = document.getElementById('btn-guardar-ingreso') || document.querySelector('#sec-ingresos button[onclick^="guardarRegistro"]');
    if (!btn) return;

    const monto = parseFloat(document.getElementById('in-monto-hidden')?.value);
    if (!monto || monto <= 0) {
        alert("Por favor ingresa un monto válido.");
        return;
    }

    const selectCat = document.getElementById('in-categoria');
    const valorCategoria = selectCat ? selectCat.value.trim().toLowerCase() : "";
    if (!valorCategoria || valorCategoria === "" || valorCategoria === "seleccionar categoria" || valorCategoria === "seleccionarcategoria") {
        alert("Por favor, selecciona una categoría válida.");
        return;
    }

    const inputLugar = document.getElementById('in-lugar');
    const textoLugar = inputLugar ? inputLugar.value.trim().toUpperCase() : "";

    const inputDesc = document.getElementById('in-desc');
    const textoDesc = inputDesc ? inputDesc.value.trim().toUpperCase() : "";

    // Captura de comprobantes
    const fileTicket = document.getElementById('file-ticket')?.files[0] || null;
    const filePdf = document.getElementById('file-pdf')?.files[0] || null;
    const fileXml = document.getElementById('file-xml')?.files[0] || null;

    const comprobanteTicket = typeof archivoABase64 === 'function' ? await archivoABase64(fileTicket) : null;
    const comprobantePdf = typeof archivoABase64 === 'function' ? await archivoABase64(filePdf) : null;
    const comprobanteXml = typeof archivoABase64 === 'function' ? await archivoABase64(fileXml) : null;

    const usuarioActual = (localStorage.getItem('session_userName') || localStorage.getItem('session_user') || '').toLowerCase();
    const idMovi = window.editandoId || Date.now();
    const montoPuro = parseFloat(monto.toString().replace(/[^0-9.]/g, '')) || 0;

    const nuevaData = {
        id: idMovi,
        tipo: 'ingreso',
        userName: usuarioActual,
        fecha: document.getElementById('in-fecha')?.value,
        cat: selectCat.value.trim().toUpperCase(),
        lugar: textoLugar, // Nuevo campo global
        desc: textoDesc || 'SIN DETALLE',
        monto: montoPuro,
        ticket: comprobanteTicket,
        facturaPdf: comprobantePdf,
        facturaXml: comprobanteXml
    };

    const esEdicion = !!window.editandoId;
    const estadoAnterior = JSON.stringify(AppState.movimientos);

    if (esEdicion) {
        const idx = AppState.movimientos.findIndex(m => String(m.id) === String(idMovi));
        if (idx !== -1) AppState.movimientos[idx] = nuevaData;
    } else {
        AppState.movimientos.push(nuevaData);
    }

    localStorage.setItem("financiero_state", JSON.stringify(AppState));
    window.refrescarVistaIngresos();

    const textoOriginal = btn.innerText;
    btn.disabled = true;
    btn.innerText = "PROCESANDO...";
    btn.classList.add('opacity-70');

    try {
        const res = await FetchAPI("guardarMovimiento", { data: nuevaData });
        if (!res.success) throw new Error(res.message);

        if (typeof inicializarSincronizacion === 'function') await inicializarSincronizacion();
        window.refrescarVistaIngresos();
        window.limpiarFormularioIngreso();

    } catch (error) {
        console.error("Error al guardar ingreso:", error);
        AppState.movimientos = JSON.parse(estadoAnterior);
        localStorage.setItem("financiero_state", JSON.stringify(AppState));
        window.refrescarVistaIngresos();
        alert("No se pudo guardar el ingreso: " + error.message);
        btn.innerText = textoOriginal;
    } finally {
        btn.disabled = false;
        btn.classList.remove('opacity-70');
    }
};

// 3. LIMPIAR FORMULARIO DE INGRESOS
window.limpiarFormularioIngreso = function () {
    const campos = ['in-categoria', 'in-lugar', 'in-desc', 'in-monto-mask', 'in-monto-hidden'];
    campos.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            if (id.includes('hidden')) el.value = 0;
            else if (id.includes('categoria')) el.selectedIndex = 0;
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

    const btn = document.getElementById('btn-guardar-ingreso');
    if (btn) {
        btn.innerText = "GUARDAR REGISTRO";
        btn.classList.remove('ring-4', 'ring-amber-100', 'bg-amber-600', 'opacity-70');
        btn.disabled = false;
    }

    const btnCancelar = document.getElementById('btn-cancelar-ingreso');
    if (btnCancelar) btnCancelar.style.display = 'none';
};

// 4. PREPARAR EDICIÓN DE INGRESO
window.prepararEdicionIngreso = function (id) {
    const mov = AppState.movimientos.find(m => String(m.id) === String(id));
    if (!mov) return;

    window.editandoId = mov.id;

    const fechaObj = new Date(mov.fecha);
    if (!isNaN(fechaObj.getTime())) {
        document.getElementById('in-fecha').value = fechaObj.toISOString().split('T')[0];
    }

    const selectCat = document.getElementById('in-categoria');
    setTimeout(() => {
        if (selectCat) selectCat.value = mov.cat;
    }, 150);

    if (document.getElementById('in-lugar')) {
        document.getElementById('in-lugar').value = mov.lugar || '';
    }
    if (document.getElementById('in-desc')) {
        document.getElementById('in-desc').value = mov.desc || '';
    }

    const mask = document.getElementById('in-monto-mask');
    const hidden = document.getElementById('in-monto-hidden');
    if (mask && hidden) {
        const montoLimpio = parseFloat(String(mov.monto || 0).replace(/[^0-9.]/g, '')) || 0;
        hidden.value = montoLimpio;
        mask.value = montoLimpio.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
    }

    const btnGuardar = document.getElementById('btn-guardar-ingreso');
    if (btnGuardar) {
        btnGuardar.innerText = "ACTUALIZAR REGISTRO";
        btnGuardar.classList.add('ring-4', 'ring-amber-100', 'bg-amber-600');
    }

    const btnCancelar = document.getElementById('btn-cancelar-ingreso');
    if (btnCancelar) {
        btnCancelar.style.display = 'block';
        btnCancelar.classList.remove('hidden');
    }

    // Mostrar enlaces de archivos cargados previamente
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

// 5. ESTRUCTURA AGRUPADA Y RENDERIZADO EN PANTALLA (ESTILO EXCEL)
window.construirEstructuraAgrupadaDetalle = function (datos = []) {
    const parseFecha = (valorFecha) => {
        if (!valorFecha) return null;
        const soloFecha = String(valorFecha).trim().split('T')[0];
        if (/^\d{4}-\d{2}-\d{2}$/.test(soloFecha)) {
            const [y, m, d] = soloFecha.split('-').map(Number);
            const fLocal = new Date(y, m - 1, d);
            return isNaN(fLocal.getTime()) ? null : fLocal;
        }
        const f = new Date(valorFecha);
        return isNaN(f.getTime()) ? null : f;
    };

    const formatearFechaCorta = (valorFecha) => {
        const f = parseFecha(valorFecha);
        if (!f) return valorFecha || '';
        return `${String(f.getDate()).padStart(2, '0')}/${String(f.getMonth() + 1).padStart(2, '0')}/${f.getFullYear()}`;
    };

    const grupos = new Map();
    datos.forEach(d => {
        const cat = String(d.cat || d.categoria || 'SIN CATEGORÍA').trim().toUpperCase();
        if (!grupos.has(cat)) grupos.set(cat, []);
        grupos.get(cat).push(d);
    });

    const categoriasOrdenadas = Array.from(grupos.keys()).sort((a, b) =>
        a.localeCompare(b, 'es', { sensitivity: 'base' })
    );

    let granTotal = 0;

    const categorias = categoriasOrdenadas.map(categoria => {
        const items = grupos.get(categoria);
        const subgruposDesc = new Map();

        items.forEach(d => {
            const descKey = String(d.desc || d.detalle || 'SIN DETALLE').trim().toUpperCase();
            if (!subgruposDesc.has(descKey)) subgruposDesc.set(descKey, []);
            subgruposDesc.get(descKey).push(d);
        });

        const bloquesConcepto = Array.from(subgruposDesc.entries()).map(([desc, movs]) => {
            movs.sort((a, b) => {
                const fa = parseFecha(a.fecha)?.getTime() || 0;
                const fb = parseFecha(b.fecha)?.getTime() || 0;
                if (fa !== fb) return fa - fb;
                return String(a.desc || '').localeCompare(String(b.desc || ''), 'es', { sensitivity: 'base' });
            });

            const primeraFecha = parseFecha(movs[0]?.fecha)?.getTime() || 0;
            const subtotalConcepto = movs.reduce((acc, m) => acc + (Number(m.monto) || 0), 0);

            return {
                desc,
                subtotalConcepto,
                esRepetido: movs.length > 1,
                primeraFecha,
                movimientos: movs.map(m => ({
                    ...m,
                    fechaFormateada: formatearFechaCorta(m.fecha),
                    montoNum: Number(m.monto) || 0
                }))
            };
        });

        bloquesConcepto.sort((a, b) => {
            if (a.primeraFecha !== b.primeraFecha) return a.primeraFecha - b.primeraFecha;
            return a.desc.localeCompare(b.desc, 'es', { sensitivity: 'base' });
        });

        const totalCategoria = bloquesConcepto.reduce((acc, b) => acc + b.subtotalConcepto, 0);
        granTotal += totalCategoria;

        return { categoria, totalCategoria, bloquesConcepto };
    });

    return { categorias, granTotal };
};

window.renderizarHistorialAgrupado = function (tipo, datos, contenedorId, contadorId) {
    const contenedor = document.getElementById(contenedorId);
    const contador = document.getElementById(contadorId);

    if (contador) {
        const totalMovs = Array.isArray(datos) ? datos.length : 0;
        contador.textContent = `${totalMovs} ${totalMovs === 1 ? 'Movimiento' : 'Movimientos'}`;
    }

    if (!contenedor) return;

    if (!Array.isArray(datos) || datos.length === 0) {
        contenedor.innerHTML = `<div class="text-center py-10 text-stone-400 text-sm italic">Sin registros en el periodo seleccionado.</div>`;
        return;
    }

    const fmtMXN = (val) => (Number(val) || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
    const { categorias, granTotal } = window.construirEstructuraAgrupadaDetalle(datos);

    let html = `<div class="overflow-x-auto rounded-xl border border-stone-200/80">`;
    html += `
        <div class="grid grid-cols-12 bg-[#7E705B] text-white text-[11px] font-bold uppercase tracking-wider py-2.5 px-4">
            <div class="col-span-3 sm:col-span-2 text-center">Fecha</div>
            <div class="col-span-5 sm:col-span-6 text-left">Detalle / Lugar</div>
            <div class="col-span-2 text-right">Monto</div>
            <div class="col-span-2 text-center">Acciones</div>
        </div>
    `;

    categorias.forEach(catObj => {
        html += `
            <div class="bg-[#D9CFC1] text-[#45423E] font-bold text-xs uppercase tracking-wider px-4 py-2 border-t border-white">
                ${catObj.categoria}
            </div>
        `;

        let filaVisual = 0;

        catObj.bloquesConcepto.forEach(bloque => {
            if (bloque.esRepetido) {
                html += `
                    <div class="grid grid-cols-12 items-center bg-[#E2D9CC] text-[#45423E] font-bold text-xs px-4 py-2 border-t border-white/70">
                        <div class="col-span-3 sm:col-span-2"></div>
                        <div class="col-span-5 sm:col-span-6 truncate">${bloque.desc}</div>
                        <div class="col-span-2 text-right font-mono text-xs">${fmtMXN(bloque.subtotalConcepto)}</div>
                        <div class="col-span-2 text-center text-[10px] uppercase text-stone-600">Acumulado</div>
                    </div>
                `;
            }

            bloque.movimientos.forEach(mov => {
                const bgClase = filaVisual % 2 === 0 ? 'bg-[#F2ECE5]' : 'bg-[#E6DDD0]';
                filaVisual++;

                const lugarTexto = mov.lugar ? ` · <span class="text-stone-500 font-normal">${mov.lugar}</span>` : '';
                const linksComprobantes = [
                    mov.ticket?.url ? `<a href="${mov.ticket.url}" target="_blank" title="Ticket" class="hover:opacity-75">🎫</a>` : '',
                    mov.facturaPdf?.url ? `<a href="${mov.facturaPdf.url}" target="_blank" title="PDF" class="hover:opacity-75">📄</a>` : '',
                    mov.facturaXml?.url ? `<a href="${mov.facturaXml.url}" target="_blank" title="XML" class="hover:opacity-75">📦</a>` : ''
                ].filter(Boolean).join('');

                html += `
                    <div class="grid grid-cols-12 items-center ${bgClase} text-[#45423E] text-xs px-4 py-2.5 border-t border-white">
                        <div class="col-span-3 sm:col-span-2 text-center font-medium text-stone-700">${mov.fechaFormateada}</div>
                        <div class="col-span-5 sm:col-span-6 pr-2 truncate" title="${bloque.desc}${mov.lugar ? ' - ' + mov.lugar : ''}">
                            <span class="font-medium">${bloque.desc}</span>${lugarTexto}
                            ${linksComprobantes ? `<span class="ml-2 inline-flex gap-1">${linksComprobantes}</span>` : ''}
                        </div>
                        <div class="col-span-2 text-right font-semibold">${fmtMXN(mov.montoNum)}</div>
                        <div class="col-span-2 flex items-center justify-center gap-2">
                            <button onclick="prepararEdicion('${mov.id}', '${tipo}')" title="Editar"
                                class="text-stone-600 hover:text-amber-700 font-bold text-xs px-1.5 py-0.5 rounded transition-colors">✏️</button>
                            <button onclick="eliminarMovimiento('${mov.id}')" title="Eliminar"
                                class="text-stone-600 hover:text-red-700 font-bold text-xs px-1.5 py-0.5 rounded transition-colors">🗑️</button>
                        </div>
                    </div>
                `;
            });
        });

        html += `
            <div class="grid grid-cols-12 items-center bg-[#D2C6B6] text-[#45423E] font-bold text-xs px-4 py-2 border-t border-[#7E705B]/40">
                <div class="col-span-8 text-right uppercase pr-2">TOTAL ${catObj.categoria}:</div>
                <div class="col-span-2 text-right">${fmtMXN(catObj.totalCategoria)}</div>
                <div class="col-span-2"></div>
            </div>
        `;
    });

    html += `
        <div class="grid grid-cols-12 items-center bg-[#C4B6A3] text-[#45423E] font-extrabold text-sm px-4 py-3 border-t-2 border-[#7E705B]">
            <div class="col-span-8 text-right uppercase pr-2">TOTAL:</div>
            <div class="col-span-2 text-right">${fmtMXN(granTotal)}</div>
            <div class="col-span-2"></div>
        </div>
    </div>`;

    contenedor.innerHTML = html;
};