// ========================================================
// MÓDULO DEDICADO DE INGRESOS (actionsIngresos.js)
// ========================================================

// 1. RENDERIZADO Y REFRESCO DE LA VISTA DE INGRESOS
window.refrescarVistaIngresos = function () {
    const normalizarAFechaISO = (valor) => {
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
    };

    const todosLosMovimientos = window.AppState?.movimientos || window.movimientos || [];
    const todosLosIngresos = todosLosMovimientos.filter(
        m => m && String(m.tipo || '').trim().toLowerCase() === 'ingreso'
    );

    // Poblar selector de LUGAR con los lugares únicos existentes en ingresos
    const selectLugar = document.getElementById('in-filtro-lugar');
    if (selectLugar) {
        const seleccionPrevia = selectLugar.value;
        const lugaresUnicos = Array.from(
            new Set(
                todosLosIngresos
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
    const fechaInicioISO = normalizarAFechaISO(document.getElementById('in-fecha-inicio')?.value);
    const fechaFinISO = normalizarAFechaISO(document.getElementById('in-fecha-fin')?.value);

    const ingresosFiltrados = todosLosIngresos.filter(m => {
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

window.construirEstructuraAgrupadaDetalle = function (datos = []) {
    const parseFecha = (valorFecha) => {
        if (!valorFecha) return null;
        if (valorFecha instanceof Date && !isNaN(valorFecha.getTime())) return valorFecha;

        const str = String(valorFecha).trim();
        const matchISO = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (matchISO) {
            const fLocal = new Date(Number(matchISO[1]), Number(matchISO[2]) - 1, Number(matchISO[3]));
            return isNaN(fLocal.getTime()) ? null : fLocal;
        }

        const matchLatam = str.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
        if (matchLatam) {
            const fLocal = new Date(Number(matchLatam[3]), Number(matchLatam[2]) - 1, Number(matchLatam[1]));
            return isNaN(fLocal.getTime()) ? null : fLocal;
        }

        const f = new Date(str);
        return isNaN(f.getTime()) ? null : f;
    };

    const formatearFechaCorta = (valorFecha) => {
        const f = parseFecha(valorFecha);
        if (!f) return valorFecha || '';
        const dia = String(f.getDate()).padStart(2, '0');
        const mes = String(f.getMonth() + 1).padStart(2, '0');
        const anio = f.getFullYear();
        return `${dia}/${mes}/${anio}`;
    };

    const obtenerDetalle = (m) => {
        const val = m?.desc ?? m?.detalle ?? m?.concepto ?? m?.descripcion ?? m?.nombre ?? '';
        const txt = String(val).trim().toUpperCase();
        return txt || 'SIN DETALLE';
    };

    const obtenerMonto = (m) => {
        const raw = m?.monto ?? m?.importe ?? m?.total ?? m?.valor ?? 0;
        if (typeof raw === 'number') return isNaN(raw) ? 0 : raw;
        const limpio = String(raw).trim().replace(/[^0-9.-]/g, '');
        const num = parseFloat(limpio);
        return isNaN(num) ? 0 : num;
    };

    const grupos = new Map();
    datos.forEach(d => {
        const cat = String(d?.cat || d?.categoria || 'SIN CATEGORÍA').trim().toUpperCase();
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
            const descKey = obtenerDetalle(d);
            if (!subgruposDesc.has(descKey)) subgruposDesc.set(descKey, []);
            subgruposDesc.get(descKey).push(d);
        });

        const bloquesConcepto = Array.from(subgruposDesc.entries()).map(([desc, movs]) => {
            movs.sort((a, b) => {
                const fa = parseFecha(a?.fecha)?.getTime() || 0;
                const fb = parseFecha(b?.fecha)?.getTime() || 0;
                if (fa !== fb) return fa - fb;
                return obtenerDetalle(a).localeCompare(obtenerDetalle(b), 'es', { sensitivity: 'base' });
            });

            const primeraFecha = parseFecha(movs[0]?.fecha)?.getTime() || 0;
            const subtotalConcepto = movs.reduce((acc, m) => acc + obtenerMonto(m), 0);

            return {
                desc,
                subtotalConcepto,
                esRepetido: movs.length > 1,
                primeraFecha,
                movimientos: movs.map(m => ({
                    ...m,
                    lugar: String(m?.lugar ?? '').trim().toUpperCase(),
                    fechaFormateada: formatearFechaCorta(m?.fecha),
                    montoNum: obtenerMonto(m)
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

    const listaSegura = Array.isArray(datos) ? datos : [];

    if (contador) {
        contador.textContent = `${listaSegura.length} ${listaSegura.length === 1 ? 'Movimiento' : 'Movimientos'}`;
    }

    if (!contenedor) return;

    if (listaSegura.length === 0) {
        contenedor.innerHTML = `
            <div class="text-center py-8 text-stone-400 text-sm italic">
                Sin registros en el periodo seleccionado.
            </div>
        `;
        return;
    }

    const fmtMXN = (val) =>
        (Number(val) || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

    const { categorias, granTotal } = window.construirEstructuraAgrupadaDetalle(listaSegura);

    let html = `
        <div class="w-full overflow-x-auto rounded-lg border border-stone-200">
            <table data-tabla-agrupada="${tipo}" class="w-full border-collapse text-xs">
                <thead>
                    <tr class="bg-[#7E705B] text-white uppercase tracking-wider">
                        <th class="py-2.5 px-4 text-center font-bold w-32">FECHA</th>
                        <th class="py-2.5 px-4 text-left font-bold w-40">LUGAR</th>
                        <th class="py-2.5 px-4 text-left font-bold">DETALLE</th>
                        <th class="py-2.5 px-4 text-right font-bold w-36">MONTO</th>
                        <th class="py-2.5 px-4 text-center font-bold w-24">ACCIONES</th>
                    </tr>
                </thead>
                <tbody>
    `;

    categorias.forEach(catObj => {
        html += `
            <tr class="bg-[#D9CFC1] text-[#45423E] font-bold uppercase">
                <td colspan="5" class="py-2 px-4 text-left border-t border-white">
                    ${catObj.categoria}
                </td>
            </tr>
        `;

        let filaVisual = 0;

        catObj.bloquesConcepto.forEach(bloque => {
            if (bloque.esRepetido) {
                html += `
                    <tr class="bg-[#E2D9CC] text-[#45423E] font-bold">
                        <td class="py-2 px-4 border-t border-white/70"></td>
                        <td class="py-2 px-4 border-t border-white/70"></td>
                        <td class="py-2 px-4 text-left uppercase border-t border-white/70">${bloque.desc}</td>
                        <td class="py-2 px-4 text-right font-mono border-t border-white/70">${fmtMXN(bloque.subtotalConcepto)}</td>
                        <td class="py-2 px-4 text-center text-[10px] uppercase text-stone-600 border-t border-white/70">ACUMULADO</td>
                    </tr>
                `;
            }

            bloque.movimientos.forEach(mov => {
                const bgClase = filaVisual % 2 === 0 ? 'bg-[#F2ECE5]' : 'bg-[#E6DDD0]';
                filaVisual++;

                const lugarMostrar = mov.lugar || '-';

                const linksComprobantes = [
                    mov.ticket?.url ? `<a href="${mov.ticket.url}" target="_blank" title="Ticket">🎫</a>` : '',
                    mov.facturaPdf?.url ? `<a href="${mov.facturaPdf.url}" target="_blank" title="PDF">📄</a>` : '',
                    mov.facturaXml?.url ? `<a href="${mov.facturaXml.url}" target="_blank" title="XML">📦</a>` : ''
                ].filter(Boolean).join(' ');

                html += `
                    <tr class="${bgClase} text-[#45423E]">
                        <td class="py-2.5 px-4 text-center font-medium border-t border-white">${mov.fechaFormateada}</td>
                        <td class="py-2.5 px-4 text-left font-medium uppercase border-t border-white">${lugarMostrar}</td>
                        <td class="py-2.5 px-4 text-left font-medium uppercase border-t border-white">
                            ${bloque.desc} ${linksComprobantes ? `<span class="ml-2">${linksComprobantes}</span>` : ''}
                        </td>
                        <td class="py-2.5 px-4 text-right font-semibold border-t border-white">${fmtMXN(mov.montoNum)}</td>
                        <td class="py-2.5 px-4 text-center border-t border-white">
                            <button type="button" onclick="prepararEdicion('${mov.id}', '${tipo}')" title="Editar"
                                class="hover:scale-110 transition-transform mx-1">✏️</button>
                            <button type="button" onclick="eliminarMovimiento('${mov.id}')" title="Eliminar"
                                class="hover:scale-110 transition-transform mx-1">🗑️</button>
                        </td>
                    </tr>
                `;
            });
        });

        html += `
            <tr class="bg-[#D2C6B6] text-[#45423E] font-bold">
                <td colspan="3" class="py-2 px-4 text-right uppercase border-t border-[#7E705B]/40">
                    TOTAL ${catObj.categoria}:
                </td>
                <td class="py-2 px-4 text-right border-t border-[#7E705B]/40">${fmtMXN(catObj.totalCategoria)}</td>
                <td class="py-2 px-4 border-t border-[#7E705B]/40"></td>
            </tr>
        `;
    });

    html += `
        <tr class="bg-[#C4B6A3] text-[#45423E] font-extrabold text-sm">
            <td colspan="3" class="py-3 px-4 text-right uppercase border-t-2 border-[#7E705B]">
                TOTAL:
            </td>
            <td class="py-3 px-4 text-right border-t-2 border-[#7E705B]">${fmtMXN(granTotal)}</td>
            <td class="py-3 px-4 border-t-2 border-[#7E705B]"></td>
        </tr>
    `;

    html += `
                </tbody>
            </table>
        </div>
    `;

    contenedor.innerHTML = html;
};


