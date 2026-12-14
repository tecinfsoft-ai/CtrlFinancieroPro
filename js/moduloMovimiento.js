// ========================================================
// MÓDULO UNIFICADO DE MOVIMIENTOS (moduloMovimiento.js)
// Soporta 'ingreso', 'gasto', 'home' y 'analisis'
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
            textoGuardar: 'Guardar Registro',
            requiereDetalle: false
        },
        gasto: {
            tipo: 'gasto',
            prefijo: 'ex',
            contenedorId: 'lista-gastos',
            contadorId: 'count-ex',
            btnGuardarId: 'btn-guardar-gasto',
            btnCancelarId: 'btn-cancelar-gasto',
            textoGuardar: 'Guardar Registro',
            requiereDetalle: true
        }
    };

    const ESTADO_FILTROS = {
        ingreso: { lugar: '', evento: '', inicio: '', fin: '' },
        gasto: { lugar: '', evento: '', inicio: '', fin: '' }
    };

    window.ESTADO_MODO_REPORTE = window.ESTADO_MODO_REPORTE || {
        ingreso: 'GENERAL',
        gasto: 'GENERAL'
    };

    const ESTADO_COLAPSADO = new Map();

    function normalizarOrigen(origen) {
        const clave = String(origen || '').trim().toLowerCase();
        if (clave === 'gasto' || clave === 'gastos' || clave === 'ex' || clave === 'egreso') {
            return CONFIG_ORIGEN.gasto;
        }
        return CONFIG_ORIGEN.ingreso;
    }

    function parseFecha(valorFecha) {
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
    }

    function normalizarAFechaISO(valor) {
        const f = parseFecha(valor);
        if (!f) return '';
        const y = f.getFullYear();
        const m = String(f.getMonth() + 1).padStart(2, '0');
        const d = String(f.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function formatearFechaCorta(valorFecha) {
        const f = parseFecha(valorFecha);
        if (!f) return valorFecha || '';
        const dia = String(f.getDate()).padStart(2, '0');
        const mes = String(f.getMonth() + 1).padStart(2, '0');
        const anio = f.getFullYear();
        return `${dia}/${mes}/${anio}`;
    }

    function obtenerDetalle(m) {
        const val = m?.desc ?? m?.detalle ?? m?.concepto ?? m?.descripcion ?? m?.nombre ?? '';
        const txt = String(val).trim().toUpperCase();
        return txt || 'SIN DETALLE';
    }

    function obtenerSubcategoria(m) {
        const val = m?.subcat ?? m?.subCat ?? m?.subcategoria ?? m?.subCategoria ?? '';
        const txt = String(val).trim().toUpperCase();
        return txt || 'SIN SUBCATEGORÍA';
    }

    function obtenerMonto(m) {
        const raw = m?.monto ?? m?.importe ?? m?.total ?? m?.valor ?? 0;
        if (typeof raw === 'number') return isNaN(raw) ? 0 : raw;
        const limpio = String(raw).trim().replace(/[^0-9.-]/g, '');
        const num = parseFloat(limpio);
        return isNaN(num) ? 0 : num;
    }

    if (typeof window.poblarSubcategoriasSelect !== 'function') {
        window.poblarSubcategoriasSelect = function (idSelectCat, idSelectSub, tipoEsperado) {
            const selCat = document.getElementById(idSelectCat);
            const selSub = document.getElementById(idSelectSub);
            if (!selSub) return;

            const catSeleccionada = selCat ? String(selCat.value || '').trim().toUpperCase() : '';
            const tipoNorm = String(tipoEsperado || '').trim().toUpperCase();

            if (!catSeleccionada || catSeleccionada === 'SELECCIONAR CATEGORIA' || catSeleccionada === 'SELECCIONAR CATEGORÍA') {
                selSub.innerHTML = `<option value="">SELECCIONAR SUBCATEGORÍA</option>`;
                selSub.value = '';
                selSub.disabled = true;
                return;
            }

            const listaSubcats = Array.isArray(window.AppState?.subcategorias)
                ? window.AppState.subcategorias
                : [];

            const coincidencias = listaSubcats
                .filter(s => {
                    if (!s) return false;
                    const catItem = String(s.categoria || '').trim().toUpperCase();
                    if (catItem !== catSeleccionada) return false;

                    if (tipoNorm && s.tipo) {
                        const tipoItem = String(s.tipo || '').trim().toUpperCase();
                        if (tipoItem && tipoItem !== tipoNorm) return false;
                    }
                    return true;
                })
                .map(s => String(s.subcategoria || '').trim().toUpperCase())
                .filter(Boolean);

            const unicas = Array.from(new Set(coincidencias)).sort((a, b) =>
                a.localeCompare(b, 'es', { sensitivity: 'base' })
            );

            if (unicas.length === 0) {
                selSub.innerHTML = `<option value="">SIN SUBCATEGORÍAS</option>`;
                selSub.value = '';
                selSub.disabled = true;
            } else {
                selSub.innerHTML = `<option value="">SELECCIONAR SUBCATEGORÍA</option>` +
                    unicas.map(sub => `<option value="${sub}">${sub}</option>`).join('');
                selSub.disabled = false;
            }
        };
    }

    window.cambiarModoReporte = function (origen, modo) {
        const cfg = normalizarOrigen(origen);
        const modoNorm = ['GENERAL', 'CATEGORIA', 'LUGAR', 'EVENTO'].includes(String(modo || '').toUpperCase())
            ? String(modo || '').toUpperCase()
            : 'GENERAL';

        window.ESTADO_MODO_REPORTE[cfg.tipo] = modoNorm;
        const selModo = document.getElementById(`${cfg.prefijo}-modo-reporte`);
        if (selModo && selModo.value !== modoNorm) selModo.value = modoNorm;

        if (document.getElementById(cfg.contenedorId)) {
            window.refrescarVistaPorOrigen(cfg.tipo);
        }
    };

    window.toggleColapsoGrupo = function (tipo, claveGrupo) {
        const key = `${String(tipo || 'mov')}::${String(claveGrupo || '')}`;
        const actual = !!ESTADO_COLAPSADO.get(key);
        ESTADO_COLAPSADO.set(key, !actual);

        const cfg = normalizarOrigen(tipo);
        if (tipo === 'analisis' && typeof window.renderizarPestanasAnalisis === 'function') {
            window.renderizarPestanasAnalisis();
        } else if (tipo === 'home' && typeof window.renderizarCronologiaHome === 'function') {
            window.renderizarCronologiaHome();
        } else if (cfg && document.getElementById(cfg.contenedorId)) {
            window.refrescarVistaPorOrigen(cfg.tipo);
        }
    };

    // PERSISTENCIA Y RESTAURACIÓN DE FILTROS POR ORIGEN
    function guardarFiltrosPorOrigen(origen) {
        const cfg = normalizarOrigen(origen);
        const p = cfg.prefijo;

        const lugarEl = document.getElementById(`${p}-filtro-lugar`);
        const eventoEl = document.getElementById(`${p}-filtro-evento`);
        const inicioEl = document.getElementById(`${p}-fecha-inicio`);
        const finEl = document.getElementById(`${p}-fecha-fin`);

        const previo = ESTADO_FILTROS[cfg.tipo] || { lugar: '', evento: '', inicio: '', fin: '' };
        const actual = {
            lugar: lugarEl ? lugarEl.value : previo.lugar,
            evento: eventoEl ? eventoEl.value : previo.evento,
            inicio: inicioEl ? inicioEl.value : previo.inicio,
            fin: finEl ? finEl.value : previo.fin
        };

        ESTADO_FILTROS[cfg.tipo] = actual;
        try {
            localStorage.setItem(`ctrl_filtros_${cfg.tipo}`, JSON.stringify(actual));
        } catch (e) {}

        if (window.AppState) {
            window.AppState.filtrosActuales = {
                ...(window.AppState.filtrosActuales || {}),
                inicio: actual.inicio,
                fin: actual.fin,
                lugar: actual.lugar,
                evento: actual.evento
            };
        }
    }

    function restaurarFiltrosPorOrigen(origen) {
        const cfg = normalizarOrigen(origen);
        const p = cfg.prefijo;

        let guardado = ESTADO_FILTROS[cfg.tipo];
        if (!guardado || (!guardado.lugar && !guardado.evento && !guardado.inicio && !guardado.fin)) {
            try {
                const raw = localStorage.getItem(`ctrl_filtros_${cfg.tipo}`);
                if (raw) guardado = JSON.parse(raw);
            } catch (e) {}
        }

        if (!guardado) return;
        ESTADO_FILTROS[cfg.tipo] = guardado;

        const inicioEl = document.getElementById(`${p}-fecha-inicio`);
        const finEl = document.getElementById(`${p}-fecha-fin`);

        if (inicioEl && guardado.inicio) inicioEl.value = guardado.inicio;
        if (finEl && guardado.fin) finEl.value = guardado.fin;
    }

    window.guardarFiltrosPorOrigen = guardarFiltrosPorOrigen;
    window.restaurarFiltrosPorOrigen = restaurarFiltrosPorOrigen;

    // 1. ESTRUCTURA BASE: CATEGORÍA (A-Z) -> SUBCATEGORÍA (A-Z) -> MOVIMIENTOS (FECHA + ALFABÉTICO)
    window.construirEstructuraAgrupadaCategoriaSubcategoria = function (datos = []) {
        const gruposCat = new Map();

        datos.forEach(d => {
            const cat = String(d?.cat || d?.categoria || 'SIN CATEGORÍA').trim().toUpperCase();
            if (!gruposCat.has(cat)) gruposCat.set(cat, []);
            gruposCat.get(cat).push(d);
        });

        const categoriasOrdenadas = Array.from(gruposCat.keys()).sort((a, b) =>
            a.localeCompare(b, 'es', { sensitivity: 'base' })
        );

        let granTotal = 0;

        const categorias = categoriasOrdenadas.map(categoria => {
            const itemsCat = gruposCat.get(categoria);
            const gruposSub = new Map();

            itemsCat.forEach(d => {
                const sub = obtenerSubcategoria(d);
                if (!gruposSub.has(sub)) gruposSub.set(sub, []);
                gruposSub.get(sub).push(d);
            });

            const subcategoriasOrdenadas = Array.from(gruposSub.keys()).sort((a, b) =>
                a.localeCompare(b, 'es', { sensitivity: 'base' })
            );

            let totalCategoria = 0;

            const subcategorias = subcategoriasOrdenadas.map(subcategoria => {
                const movs = gruposSub.get(subcategoria).slice();

                movs.sort((a, b) => {
                    const fa = parseFecha(a?.fecha)?.getTime() || 0;
                    const fb = parseFecha(b?.fecha)?.getTime() || 0;
                    if (fa !== fb) return fa - fb;

                    const cmpDetalle = obtenerDetalle(a).localeCompare(obtenerDetalle(b), 'es', { sensitivity: 'base' });
                    if (cmpDetalle !== 0) return cmpDetalle;

                    const cmpLugar = String(a?.lugar || '').localeCompare(String(b?.lugar || ''), 'es', { sensitivity: 'base' });
                    if (cmpLugar !== 0) return cmpLugar;

                    return String(a?.evento || '').localeCompare(String(b?.evento || ''), 'es', { sensitivity: 'base' });
                });

                const subtotalSubcategoria = movs.reduce((acc, m) => acc + obtenerMonto(m), 0);
                totalCategoria += subtotalSubcategoria;

                return {
                    subcategoria,
                    subtotalSubcategoria,
                    movimientos: movs.map(m => ({
                        ...m,
                        lugar: String(m?.lugar ?? '').trim().toUpperCase(),
                        evento: String(m?.evento ?? '').trim().toUpperCase(),
                        subcat: obtenerSubcategoria(m),
                        detalleTexto: obtenerDetalle(m),
                        fechaFormateada: formatearFechaCorta(m?.fecha),
                        montoNum: obtenerMonto(m)
                    }))
                };
            });

            granTotal += totalCategoria;

            return {
                categoria,
                totalCategoria,
                subcategorias
            };
        });

        return { categorias, granTotal };
    };

    window.construirEstructuraAgrupadaDetalle = window.construirEstructuraAgrupadaCategoriaSubcategoria;

    // 2. ESTRUCTURA UNIFICADA POR MODO DE REPORTE (GENERAL | CATEGORIA | LUGAR | EVENTO)
    window.construirEstructuraReporte = function (datos = [], modo = 'GENERAL') {
        const modoNorm = ['GENERAL', 'CATEGORIA', 'LUGAR', 'EVENTO'].includes(String(modo || '').toUpperCase())
            ? String(modo || '').toUpperCase()
            : 'GENERAL';

        if (modoNorm === 'GENERAL') {
            const res = window.construirEstructuraAgrupadaCategoriaSubcategoria(datos);
            return {
                modo: 'GENERAL',
                granTotal: res.granTotal,
                secciones: [
                    {
                        clave: 'GENERAL',
                        titulo: '',
                        totalSeccion: res.granTotal,
                        categorias: res.categorias
                    }
                ]
            };
        }

        if (modoNorm === 'CATEGORIA') {
            const res = window.construirEstructuraAgrupadaCategoriaSubcategoria(datos);
            return {
                modo: 'CATEGORIA',
                granTotal: res.granTotal,
                secciones: res.categorias.map(catObj => ({
                    clave: catObj.categoria,
                    titulo: `CATEGORÍA: ${catObj.categoria}`,
                    totalSeccion: catObj.totalCategoria,
                    categorias: [catObj]
                }))
            };
        }

        const campoAgrupar = modoNorm === 'LUGAR' ? 'lugar' : 'evento';
        const gruposPrincipales = new Map();

        (Array.isArray(datos) ? datos : []).forEach(mov => {
            const valorRaw = mov?.[campoAgrupar];
            const clave = String(valorRaw || '').trim().toUpperCase() || (modoNorm === 'LUGAR' ? 'SIN LUGAR' : 'SIN EVENTO');
            if (!gruposPrincipales.has(clave)) gruposPrincipales.set(clave, []);
            gruposPrincipales.get(clave).push(mov);
        });

        const clavesOrdenadas = Array.from(gruposPrincipales.keys()).sort((a, b) =>
            a.localeCompare(b, 'es', { sensitivity: 'base' })
        );

        let granTotal = 0;

        const secciones = clavesOrdenadas.map(clave => {
            const items = gruposPrincipales.get(clave);
            const subEstructura = window.construirEstructuraAgrupadaCategoriaSubcategoria(items);
            granTotal += subEstructura.granTotal;

            return {
                clave,
                titulo: `${modoNorm}: ${clave}`,
                totalSeccion: subEstructura.granTotal,
                categorias: subEstructura.categorias
            };
        });

        return {
            modo: modoNorm,
            granTotal,
            secciones
        };
    };

    // 3. RENDERIZADO TABULAR AGRUPADO:
    // GENERAL -> TABLA NORMAL (CATEGORÍA -> SUBCATEGORÍA -> DETALLE)
    // POR CATEGORÍA / POR LUGAR / POR EVENTO -> ENCABEZADO DEL CORTE (A-Z) + TABLA NORMAL CON SU DETALLE
    window.renderizarHistorialAgrupado = function (tipo, datos, contenedorId, contadorId) {
        const contenedor = document.getElementById(contenedorId);
        const contador = document.getElementById(contadorId);
        const listaSegura = Array.isArray(datos) ? datos : [];

        if (contador) {
            contador.textContent = `${listaSegura.length} ${listaSegura.length === 1 ? 'MOVIMIENTO' : 'MOVIMIENTOS'}`;
        }

        if (!contenedor) return;

        if (listaSegura.length === 0) {
            contenedor.innerHTML = `
                <div class="text-center py-8 text-stone-400 text-sm italic uppercase">
                    SIN REGISTROS EN EL PERIODO SELECCIONADO.
                </div>
            `;
            return;
        }

        const cfg = normalizarOrigen(tipo);
        const selModoEl = document.getElementById(`${cfg.prefijo}-modo-reporte`);
        const modoActual = (tipo === 'analisis' || tipo === 'home')
            ? 'GENERAL'
            : String(selModoEl?.value || window.ESTADO_MODO_REPORTE[cfg.tipo] || 'GENERAL').toUpperCase();

        const fmtMXN = (val) =>
            (Number(val) || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

        const { modo, secciones, granTotal } = window.construirEstructuraReporte(listaSegura, modoActual);

        const renderizarTablaNormal = (categorias, claveSeccion, totalPie, textoTotalPie) => {
            let tablaHtml = `
                <div class="w-full overflow-x-auto rounded-lg border border-stone-200 uppercase">
                    <table data-tabla-agrupada="${tipo}" class="w-full min-w-[700px] border-collapse text-xs">
                        <thead class="sticky top-0 z-10 shadow-sm">
                            <tr class="bg-[#7E705B] text-white uppercase tracking-wider">
                                <th class="py-2.5 px-2.5 text-center font-bold whitespace-nowrap">FECHA</th>
                                <th class="py-2.5 px-2.5 text-left font-bold whitespace-nowrap">LUGAR</th>
                                <th class="py-2.5 px-2.5 text-left font-bold whitespace-nowrap">EVENTO</th>
                                <th class="py-2.5 px-2.5 text-left font-bold whitespace-nowrap">SUBCATEGORÍA</th>
                                <th class="py-2.5 px-3 text-left font-bold min-w-[210px]">DETALLE</th>
                                <th class="py-2.5 px-2.5 text-right font-bold whitespace-nowrap">MONTO</th>
                                <th class="py-2.5 px-2.5 text-center font-bold whitespace-nowrap">ACCIONES</th>
                            </tr>
                        </thead>
                        <tbody>
            `;

            categorias.forEach(catObj => {
                const claveCat = `CAT::${modo}::${claveSeccion}::${catObj.categoria}`;
                const catContraida = !!ESTADO_COLAPSADO.get(`${tipo}::${claveCat}`);
                const iconoCat = catContraida ? '▸' : '▾';

                tablaHtml += `
                    <tr class="bg-[#D9CFC1] text-[#45423E] font-extrabold uppercase">
                        <td colspan="4" class="py-2 px-3 text-left font-extrabold border-t border-white">
                            <button type="button" onclick="toggleColapsoGrupo('${tipo}', '${claveCat}')"
                                class="inline-flex items-center gap-2 font-extrabold uppercase text-[#45423E] hover:opacity-80 cursor-pointer">
                                <span class="text-sm leading-none">${iconoCat}</span>
                                <strong>${catObj.categoria}</strong>
                            </button>
                        </td>
                        <td class="py-2 px-3 text-right font-bold uppercase text-[10px] text-stone-600 border-t border-white">
                            <strong>TOTAL ${catObj.categoria}:</strong>
                        </td>
                        <td class="py-2 px-2.5 text-right font-extrabold whitespace-nowrap border-t border-white">
                            <strong>${fmtMXN(catObj.totalCategoria)}</strong>
                        </td>
                        <td class="py-2 px-2.5 border-t border-white"></td>
                    </tr>
                `;

                if (!catContraida) {
                    catObj.subcategorias.forEach(subObj => {
                        const claveSub = `SUB::${modo}::${claveSeccion}::${catObj.categoria}::${subObj.subcategoria}`;
                        const subContraida = !!ESTADO_COLAPSADO.get(`${tipo}::${claveSub}`);
                        const iconoSub = subContraida ? '▸' : '▾';

                        tablaHtml += `
                            <tr class="bg-[#E6DDD0] text-[#45423E] font-bold uppercase">
                                <td colspan="4" class="py-2 px-5 text-left font-bold border-t border-white/80">
                                    <button type="button" onclick="toggleColapsoGrupo('${tipo}', '${claveSub}')"
                                        class="inline-flex items-center gap-2 font-bold uppercase text-[#45423E] hover:opacity-80 cursor-pointer">
                                        <span class="text-xs leading-none">${iconoSub}</span>
                                        <strong>${subObj.subcategoria}</strong>
                                    </button>
                                </td>
                                <td class="py-2 px-3 text-right font-bold uppercase text-[10px] text-stone-600 border-t border-white/80">
                                    SUBTOTAL ${subObj.subcategoria}:
                                </td>
                                <td class="py-2 px-2.5 text-right font-bold whitespace-nowrap border-t border-white/80">
                                    <strong>${fmtMXN(subObj.subtotalSubcategoria)}</strong>
                                </td>
                                <td class="py-2 px-2.5 border-t border-white/80"></td>
                            </tr>
                        `;

                        if (!subContraida) {
                            subObj.movimientos.forEach(mov => {
                                const bgClase = 'bg-[#F2ECE5]';
                                const lugarMostrar = String(mov.lugar || '').trim().toUpperCase() || '-';
                                const eventoMostrar = String(mov.evento || '').trim().toUpperCase() || '-';
                                const subcatMostrar = obtenerSubcategoria(mov);

                                const linksComprobantes = [
                                    mov.ticket?.url ? `<a href="${mov.ticket.url}" target="_blank" title="TICKET">🎫</a>` : '',
                                    mov.facturaPdf?.url ? `<a href="${mov.facturaPdf.url}" target="_blank" title="PDF">📄</a>` : '',
                                    mov.facturaXml?.url ? `<a href="${mov.facturaXml.url}" target="_blank" title="XML">📦</a>` : ''
                                ].filter(Boolean).join(' ');

                                tablaHtml += `
                                    <tr class="${bgClase} text-[#45423E] hover:brightness-95 transition-all">
                                        <td class="py-2.5 px-2.5 text-center font-medium whitespace-nowrap border-t border-white">${mov.fechaFormateada}</td>
                                        <td class="py-2.5 px-2.5 text-left font-medium uppercase whitespace-nowrap border-t border-white">${lugarMostrar}</td>
                                        <td class="py-2.5 px-2.5 text-left font-medium uppercase whitespace-nowrap border-t border-white">${eventoMostrar}</td>
                                        <td class="py-2.5 px-2.5 text-left font-medium uppercase whitespace-nowrap border-t border-white">${subcatMostrar}</td>
                                        <td class="py-2.5 px-3 text-left font-medium uppercase whitespace-normal border-t border-white">
                                            ${mov.detalleTexto} ${linksComprobantes ? `<span class="ml-2 whitespace-nowrap">${linksComprobantes}</span>` : ''}
                                        </td>
                                        <td class="py-2.5 px-2.5 text-right font-semibold whitespace-nowrap border-t border-white">${fmtMXN(mov.montoNum)}</td>
                                        <td class="py-2.5 px-2.5 text-center whitespace-nowrap border-t border-white">
                                            <button type="button" onclick="prepararEdicion('${mov.id}', '${tipo}')" title="EDITAR"
                                                class="hover:scale-110 transition-transform mx-1">✏️</button>
                                            <button type="button" onclick="eliminarMovimiento('${mov.id}')" title="ELIMINAR"
                                                class="hover:scale-110 transition-transform mx-1">🗑️</button>
                                        </td>
                                    </tr>
                                `;
                            });
                        }
                    });
                }
            });

            tablaHtml += `
                        </tbody>
                        <tfoot class="sticky bottom-0 z-10">
                            <tr class="bg-[#C4B6A3] text-[#45423E] font-extrabold text-sm">
                                <td colspan="5" class="py-3 px-3 text-right font-extrabold uppercase border-t-2 border-[#7E705B]">
                                    <strong>${textoTotalPie}</strong>
                                </td>
                                <td class="py-3 px-2.5 text-right font-extrabold whitespace-nowrap border-t-2 border-[#7E705B]"><strong>${fmtMXN(totalPie)}</strong></td>
                                <td class="py-3 px-2.5 border-t-2 border-[#7E705B]"></td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            `;
            return tablaHtml;
        };

        // MODO GENERAL: UNA SOLA TABLA NORMAL
        if (modo === 'GENERAL') {
            const secGeneral = secciones[0] || { categorias: [], totalSeccion: granTotal };
            contenedor.innerHTML = renderizarTablaNormal(secGeneral.categorias, 'GENERAL', granTotal, 'TOTAL:');
            return;
        }

        // MODO POR CATEGORÍA, POR LUGAR O POR EVENTO: BLOQUE POR CADA CORTE (A-Z) + SU TABLA NORMAL DEBAJO
        let bloquesHtml = `<div class="w-full space-y-6 uppercase">`;

        secciones.forEach(secObj => {
            const claveSec = `SEC::${modo}::${secObj.clave}`;
            const secContraida = !!ESTADO_COLAPSADO.get(`${tipo}::${claveSec}`);
            const iconoSec = secContraida ? '▸' : '▾';

            bloquesHtml += `
                <div class="w-full space-y-2">
                    <div class="w-full flex items-center justify-between bg-[#EFE8DE] border border-[#D6C7B3] rounded-lg px-4 py-2.5 text-[#45423E]">
                        <button type="button" onclick="toggleColapsoGrupo('${tipo}', '${claveSec}')"
                            class="inline-flex items-center gap-2 text-sm font-extrabold uppercase text-[#45423E] hover:opacity-80 cursor-pointer">
                            <span>${iconoSec}</span>
                            <strong>${secObj.clave}</strong>
                        </button>
                        <div class="text-xs font-extrabold uppercase">
                            <strong>TOTAL ${secObj.clave}: ${fmtMXN(secObj.totalSeccion)}</strong>
                        </div>
                    </div>
                    ${secContraida ? '' : renderizarTablaNormal(secObj.categorias, secObj.clave, secObj.totalSeccion, `TOTAL ${secObj.clave}:`)}
                </div>
            `;
        });

        bloquesHtml += `
            <div class="w-full flex items-center justify-end bg-[#C4B6A3] border-t-2 border-[#7E705B] rounded-lg px-4 py-3 text-sm font-extrabold text-[#45423E]">
                <strong>TOTAL GENERAL: ${fmtMXN(granTotal)}</strong>
            </div>
        </div>`;

        contenedor.innerHTML = bloquesHtml;
    };

    // 4. REFRESCO CON FILTRO POR FECHAS PRIMERO, LUEGO LUGAR Y EVENTO DEL PERIODO
    window.refrescarVistaPorOrigen = function (origen) {
        const cfg = normalizarOrigen(origen);
        const p = cfg.prefijo;

        restaurarFiltrosPorOrigen(cfg.tipo);

        const selModo = document.getElementById(`${p}-modo-reporte`);
        if (selModo && window.ESTADO_MODO_REPORTE[cfg.tipo]) {
            selModo.value = window.ESTADO_MODO_REPORTE[cfg.tipo];
        }

        const todosLosMovimientos = window.AppState?.movimientos || window.movimientos || [];
        const movimientosTipo = todosLosMovimientos.filter(
            m => m && String(m.tipo || '').trim().toLowerCase() === cfg.tipo
        );

        const fechaInicioISO = normalizarAFechaISO(document.getElementById(`${p}-fecha-inicio`)?.value);
        const fechaFinISO = normalizarAFechaISO(document.getElementById(`${p}-fecha-fin`)?.value);

        const movimientosEnPeriodo = movimientosTipo.filter(m => {
            const fechaMovISO = normalizarAFechaISO(m.fecha);
            if (!fechaMovISO) return false;
            if (fechaInicioISO && fechaMovISO < fechaInicioISO) return false;
            if (fechaFinISO && fechaMovISO > fechaFinISO) return false;
            return true;
        });

        const lugarGuardado = String(ESTADO_FILTROS[cfg.tipo]?.lugar || '').trim().toUpperCase();
        const selectLugar = document.getElementById(`${p}-filtro-lugar`);
        let lugarSeleccionado = '';
        if (selectLugar) {
            const prevLugar = String(selectLugar.value || lugarGuardado || '').trim().toUpperCase();
            const lugaresDelPeriodo = Array.from(
                new Set(
                    movimientosEnPeriodo
                        .map(m => String(m.lugar || '').trim().toUpperCase())
                        .filter(Boolean)
                )
            ).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

            selectLugar.innerHTML = `<option value="">TODOS</option>` +
                lugaresDelPeriodo.map(lug => `<option value="${lug}">${lug}</option>`).join('');

            if (prevLugar && lugaresDelPeriodo.includes(prevLugar)) {
                selectLugar.value = prevLugar;
                lugarSeleccionado = prevLugar;
            } else {
                selectLugar.value = '';
                lugarSeleccionado = '';
            }
        }

        const eventoGuardado = String(ESTADO_FILTROS[cfg.tipo]?.evento || '').trim().toUpperCase();
        const selectEvento = document.getElementById(`${p}-filtro-evento`);
        let eventoSeleccionado = '';
        if (selectEvento) {
            const prevEvento = String(selectEvento.value || eventoGuardado || '').trim().toUpperCase();
            const baseEventos = lugarSeleccionado
                ? movimientosEnPeriodo.filter(m => String(m.lugar || '').trim().toUpperCase() === lugarSeleccionado)
                : movimientosEnPeriodo;

            const eventosDelPeriodo = Array.from(
                new Set(
                    baseEventos
                        .map(m => String(m.evento || '').trim().toUpperCase())
                        .filter(Boolean)
                )
            ).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

            selectEvento.innerHTML = `<option value="">TODOS</option>` +
                eventosDelPeriodo.map(ev => `<option value="${ev}">${ev}</option>`).join('');

            if (prevEvento && eventosDelPeriodo.includes(prevEvento)) {
                selectEvento.value = prevEvento;
                eventoSeleccionado = prevEvento;
            } else {
                selectEvento.value = '';
                eventoSeleccionado = '';
            }
        }

        guardarFiltrosPorOrigen(cfg.tipo);

        const filtrados = movimientosEnPeriodo.filter(m => {
            if (lugarSeleccionado) {
                const lugarMov = String(m.lugar || '').trim().toUpperCase();
                if (lugarMov !== lugarSeleccionado) return false;
            }

            if (eventoSeleccionado) {
                const eventoMov = String(m.evento || '').trim().toUpperCase();
                if (eventoMov !== eventoSeleccionado) return false;
            }

            return true;
        });

        window.renderizarHistorialAgrupado(cfg.tipo, filtrados, cfg.contenedorId, cfg.contadorId);
    };

    // 5. GUARDAR O ACTUALIZAR MOVIMIENTO POR ORIGEN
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

        const selectSubCat = document.getElementById(`${p}-subcategoria`);
        const textoSubCat = selectSubCat ? selectSubCat.value.trim().toUpperCase() : "";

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

        const inputEvento = document.getElementById(`${p}-evento`);
        const textoEvento = inputEvento
            ? inputEvento.value.trim().toUpperCase()
            : String(registroPrevio?.evento || '').trim().toUpperCase();

        const fileTicket = document.getElementById('file-ticket')?.files[0] || null;
        const filePdf = document.getElementById('file-pdf')?.files[0] || null;
        const fileXml = document.getElementById('file-xml')?.files[0] || null;

        const comprobanteTicket = typeof archivoABase64 === 'function' ? await archivoABase64(fileTicket) : null;
        const comprobantePdf = typeof archivoABase64 === 'function' ? await archivoABase64(filePdf) : null;
        const comprobanteXml = typeof archivoABase64 === 'function' ? await archivoABase64(fileXml) : null;

        const usuarioActual = (localStorage.getItem('session_userName') || localStorage.getItem('session_user') || '').toLowerCase();
        const montoPuro = parseFloat(monto.toString().replace(/[^0-9.]/g, '')) || 0;

        const subcatPrev = registroPrevio ? obtenerSubcategoria(registroPrevio) : '';
        const nuevaData = {
            id: idMovi,
            tipo: cfg.tipo,
            userName: usuarioActual,
            fecha: document.getElementById(`${p}-fecha`)?.value,
            cat: selectCat.value.trim().toUpperCase(),
            lugar: textoLugar,
            evento: textoEvento,
            desc: textoDescLimpio || (cfg.tipo === 'ingreso' ? 'SIN DETALLE' : ''),
            monto: montoPuro,
            subcat: textoSubCat || (subcatPrev !== 'SIN SUBCATEGORÍA' ? subcatPrev : ''),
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

            if (typeof window.limpiarSoloMontoYDetalle === 'function') {
                window.limpiarSoloMontoYDetalle(cfg.tipo);
                window.editandoId = null;
                ['file-ticket', 'file-pdf', 'file-xml'].forEach(id => {
                    const input = document.getElementById(id);
                    if (input) input.value = '';
                });
                const btnCancelar = document.getElementById(cfg.btnCancelarId);
                if (btnCancelar) btnCancelar.style.display = 'none';
                btn.innerText = cfg.textoGuardar;
                btn.classList.remove('ring-4', 'ring-amber-100', 'bg-amber-600');
            } else {
                window.limpiarFormularioPorOrigen(cfg.tipo);
            }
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

    // 6. LIMPIAR FORMULARIO POR ORIGEN (COMO AL INICIO DE CARGA)
    window.limpiarFormularioPorOrigen = function (origen) {
        const cfg = normalizarOrigen(origen);
        const p = cfg.prefijo;

        const usuario = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase().trim();
        const claveCookie = `ctrlfin_${usuario}_${p}_contexto`;
        document.cookie = `${encodeURIComponent(claveCookie)}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;SameSite=Lax`;

        const campos = [`${p}-categoria`, `${p}-subcategoria`, `${p}-lugar`, `${p}-evento`, `${p}-desc`, `${p}-monto-mask`, `${p}-monto-hidden`];
        campos.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                if (id.endsWith('-hidden')) el.value = 0;
                else if (id.endsWith('-categoria') || id.endsWith('-subcategoria')) el.selectedIndex = 0;
                else el.value = "";
            }
        });

        if (cfg.tipo === 'gasto' && typeof window.poblarCombosLugarEventoGastosDesdeIngresos === 'function') {
            window.poblarCombosLugarEventoGastosDesdeIngresos('', '');
        }

        const elFecha = document.getElementById(`${p}-fecha`);
        if (elFecha) {
            elFecha.value = cfg.tipo === 'ingreso' ? new Date().toISOString().split('T')[0] : '';
        }

        if (typeof window.poblarSubcategoriasSelect === 'function') {
            window.poblarSubcategoriasSelect(`${p}-categoria`, `${p}-subcategoria`, cfg.tipo.toUpperCase());
        }

        window.editandoId = null;

        ['textoTicketActual', 'textoPdfActual', 'textoXmlActual'].forEach(id => {
            const span = document.getElementById(id);
            if (span) span.innerHTML = `<span style="color: #6b7280; font-style: italic;">NO HAY ARCHIVO</span>`;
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

    window.reiniciarCaptura = function (origen) {
        window.limpiarFormularioPorOrigen(origen);
    };

    // 7. PREPARAR EDICIÓN POR ORIGEN
    window.prepararEdicionPorOrigen = function (id, origen) {
        const mov = (window.AppState?.movimientos || []).find(m => String(m.id) === String(id));
        if (!mov) return;

        const cfg = normalizarOrigen(origen || mov.tipo);
        const p = cfg.prefijo;

        window.editandoId = mov.id;

        const fechaISO = normalizarAFechaISO(mov.fecha);
        const inputFecha = document.getElementById(`${p}-fecha`);
        if (fechaISO && inputFecha) inputFecha.value = fechaISO;

        const subcatVal = obtenerSubcategoria(mov);
        const selectCat = document.getElementById(`${p}-categoria`);
        setTimeout(() => {
            if (selectCat) {
                selectCat.value = mov.cat;
                if (typeof window.poblarSubcategoriasSelect === 'function') {
                    window.poblarSubcategoriasSelect(`${p}-categoria`, `${p}-subcategoria`, cfg.tipo.toUpperCase());
                }
                const selectSub = document.getElementById(`${p}-subcategoria`);
                if (selectSub && subcatVal && subcatVal !== 'SIN SUBCATEGORÍA') selectSub.value = subcatVal;
            }
        }, 150);

        const lugarUpper = String(mov.lugar || '').toUpperCase();
        const eventoUpper = String(mov.evento || '').toUpperCase();

        if (cfg.tipo === 'gasto' && typeof window.poblarCombosLugarEventoGastosDesdeIngresos === 'function') {
            window.poblarCombosLugarEventoGastosDesdeIngresos(lugarUpper, eventoUpper);
        } else {
            const inputLugar = document.getElementById(`${p}-lugar`);
            if (inputLugar) inputLugar.value = lugarUpper;

            const inputEvento = document.getElementById(`${p}-evento`);
            if (inputEvento) inputEvento.value = eventoUpper;
        }

        const inputDesc = document.getElementById(`${p}-desc`);
        if (inputDesc) inputDesc.value = String(mov.desc || '').toUpperCase();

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
                    : `<span style="color: #6b7280; font-style: italic;">NO HAY ARCHIVO</span>`;
            }
        });
    };

    window.refrescarVistaIngresos = () => window.refrescarVistaPorOrigen('ingreso');
    window.guardarRegistroIngreso = () => window.guardarRegistroPorOrigen('ingreso');
    window.limpiarFormularioIngreso = () => window.limpiarFormularioPorOrigen('ingreso');
    window.prepararEdicionIngreso = (id) => window.prepararEdicionPorOrigen(id, 'ingreso');

    window.refrescarVistaGastos = () => window.refrescarVistaPorOrigen('gasto');
    window.guardarRegistroGasto = () => window.guardarRegistroPorOrigen('gasto');
    window.limpiarFormularioGasto = () => window.limpiarFormularioPorOrigen('gasto');
    window.prepararEdicionGasto = (id) => window.prepararEdicionPorOrigen(id, 'gasto');

    const originalActualizarListado = window.actualizarListadoIndividual;
    window.actualizarListadoIndividual = function (tipo, contenedorId, contadorId) {
        const t = String(tipo || '').toLowerCase();
        if (t === 'ingreso' || contenedorId === 'lista-ingresos') {
            return window.refrescarVistaPorOrigen('ingreso');
        }
        if (t === 'gasto' || contenedorId === 'lista-gastos') {
            return window.refrescarVistaPorOrigen('gasto');
        }
        if (typeof originalActualizarListado === 'function') {
            return originalActualizarListado.apply(this, arguments);
        }
    };

    const vigilarContenedor = (contenedorId, origen) => {
        const cont = document.getElementById(contenedorId);
        if (!cont || cont.dataset.vigilando === '1') return;
        cont.dataset.vigilando = '1';

        let pausado = false;
        const observer = new MutationObserver(() => {
            if (pausado) return;
            if (!cont.querySelector(`table[data-tabla-agrupada="${origen}"]`)) {
                pausado = true;
                requestAnimationFrame(() => {
                    window.refrescarVistaPorOrigen(origen);
                    setTimeout(() => { pausado = false; }, 50);
                });
            }
        });

        observer.observe(cont, { childList: true, subtree: true });
    };

    const vigilarSeccion = (secId, origen) => {
        const sec = document.getElementById(secId);
        if (!sec || sec.dataset.vigilandoSec === '1') return;
        sec.dataset.vigilandoSec = '1';

        const obs = new MutationObserver(() => {
            const visible = !sec.classList.contains('hidden') && sec.style.display !== 'none';
            if (visible) {
                restaurarFiltrosPorOrigen(origen);
                window.refrescarVistaPorOrigen(origen);
            }
        });

        obs.observe(sec, { attributes: true, attributeFilter: ['class', 'style'] });
    };

    const iniciar = () => {
        vigilarContenedor('lista-ingresos', 'ingreso');
        vigilarContenedor('lista-gastos', 'gasto');
        vigilarSeccion('sec-ingresos', 'ingreso');
        vigilarSeccion('sec-gastos', 'gasto');
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar);
    } else {
        iniciar();
    }
})();

// ========================================================
// INICIO (CRONOLOGÍA DEL PERIODO) Y PESTAÑAS DE ANÁLISIS
// ========================================================
(function () {
    let tabActual = 'crono';
    let enEjecucion = false;
    const STORAGE_KEY_AN = 'ctrl_filtros_analisis';

    let filtroAnEstado = { lugar: '', evento: '', inicio: '', fin: '' };
    try {
        const raw = localStorage.getItem(STORAGE_KEY_AN);
        if (raw) filtroAnEstado = { ...filtroAnEstado, ...JSON.parse(raw) };
    } catch (e) {}

    const aFecha = (val, fin = false) => {
        if (!val) return null;
        const m = String(val).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) {
            return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), fin ? 23 : 0, fin ? 59 : 0, fin ? 59 : 0, fin ? 999 : 0);
        }
        const d = new Date(val);
        return isNaN(d.getTime()) ? null : d;
    };

    const fmtMXN = (n) => (Number(n) || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

    const fmtFecha = (val) => {
        const d = aFecha(val, false);
        if (!d) return val || '';
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    };

    const badgeTipo = (esGasto) => esGasto
        ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-rose-100 text-rose-800 border border-rose-200">▼ GASTO</span>`
        : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-100 text-emerald-800 border border-emerald-200">▲ INGRESO</span>`;

    const insertarIndicadorAntesDeFecha = (contenedor, filtrados) => {
        if (!contenedor) return;
        const tabla = contenedor.querySelector('table[data-tabla-agrupada]');
        if (!tabla) return;

        const thYaExiste = Array.from(tabla.querySelectorAll('thead th'))
            .some(th => th.textContent.trim().toUpperCase() === 'TIPO');
        if (thYaExiste) return;

        const mapaTipos = new Map();
        (filtrados || []).forEach(m => {
            if (m?.id !== undefined && m?.id !== null) {
                mapaTipos.set(String(m.id), String(m?.tipo || '').trim().toLowerCase() === 'gasto');
            }
        });

        const theadTr = tabla.querySelector('thead tr');
        if (theadTr && theadTr.children.length === 7) {
            const thTipo = document.createElement('th');
            thTipo.className = 'py-2.5 px-2.5 text-center font-bold whitespace-nowrap';
            thTipo.textContent = 'TIPO';
            theadTr.insertBefore(thTipo, theadTr.children[0]);
            theadTr.children[theadTr.children.length - 1].style.display = 'none';
        }

        tabla.querySelectorAll('tbody tr').forEach(tr => {
            const celdas = Array.from(tr.children);
            if (!celdas.length) return;

            if (celdas.length === 1 && celdas[0].hasAttribute('colspan')) {
                celdas[0].setAttribute('colspan', '7');
                return;
            }

            const tdLabelSubtotal = tr.querySelector('td[colspan="4"]');
            if (tdLabelSubtotal && celdas.length >= 3) {
                const tdTipoVac = document.createElement('td');
                tdTipoVac.className = tdLabelSubtotal.className;
                tdTipoVac.innerHTML = '&nbsp;';
                tr.insertBefore(tdTipoVac, celdas[0]);
                celdas[celdas.length - 1].style.display = 'none';
                return;
            }

            if (celdas.length === 7) {
                let esGasto = false;
                const btnEditar = celdas[6].querySelector('button[onclick*="prepararEdicion"]');
                if (btnEditar) {
                    const matchId = String(btnEditar.getAttribute('onclick') || '').match(/prepararEdicion\(['"]?([^'"),]+)['"]?/);
                    if (matchId && mapaTipos.has(matchId[1])) {
                        esGasto = mapaTipos.get(matchId[1]);
                    }
                }

                const tdTipo = document.createElement('td');
                tdTipo.className = `${celdas[0].className} text-center whitespace-nowrap`;
                tdTipo.innerHTML = badgeTipo(esGasto);
                tr.insertBefore(tdTipo, celdas[0]);

                celdas[6].style.display = 'none';
                celdas[5].classList.add('font-bold', esGasto ? 'text-rose-800' : 'text-emerald-900');
            }
        });

        const tfootTr = tabla.querySelector('tfoot tr');
        if (tfootTr && tfootTr.children.length === 3) {
            const tdTipoFoot = document.createElement('td');
            tdTipoFoot.className = tfootTr.children[0].className;
            tdTipoFoot.innerHTML = '&nbsp;';
            tfootTr.insertBefore(tdTipoFoot, tfootTr.children[0]);
            tfootTr.children[tfootTr.children.length - 1].style.display = 'none';
        }
    };

    window.renderizarCronologiaHome = function () {
        const contHome = document.getElementById('home-cronologia-periodo');
        if (!contHome || typeof window.renderizarHistorialAgrupado !== 'function') return;

        const todos = Array.isArray(window.AppState?.movimientos)
            ? window.AppState.movimientos
            : (Array.isArray(window.movimientos) ? window.movimientos : []);

        const ahora = new Date();
        const mesSel = document.getElementById('ex-mes')
            ? parseInt(document.getElementById('ex-mes').value, 10)
            : (window.AppState?.filtrosActuales?.mes ?? ahora.getMonth());
        const anioSel = document.getElementById('ex-año')
            ? parseInt(document.getElementById('ex-año').value, 10)
            : (window.AppState?.filtrosActuales?.año ?? ahora.getFullYear());

        const lblHome = document.getElementById('home-crono-periodo');
        if (lblHome) {
            const fechaRef = new Date(anioSel, mesSel, 1);
            lblHome.textContent = fechaRef.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }).toUpperCase();
        }

        const delMes = todos.filter(m => {
            if (!m || !m.fecha) return false;
            const fm = aFecha(m.fecha, false);
            if (!fm) return false;
            return fm.getMonth() === mesSel && fm.getFullYear() === anioSel;
        });

        window.renderizarHistorialAgrupado('home', delMes, contHome.id, null);
        insertarIndicadorAntesDeFecha(contHome, delMes);
    };

    window.guardarFiltrosAnalisis = function () {
        const lugarEl = document.getElementById('an-filtro-lugar');
        const eventoEl = document.getElementById('an-filtro-evento');
        const iniEl = document.getElementById('an-fecha-inicio');
        const finEl = document.getElementById('an-fecha-fin');

        filtroAnEstado = {
            lugar: lugarEl ? lugarEl.value : filtroAnEstado.lugar,
            evento: eventoEl ? eventoEl.value : filtroAnEstado.evento,
            inicio: iniEl ? iniEl.value : filtroAnEstado.inicio,
            fin: finEl ? finEl.value : filtroAnEstado.fin
        };

        try {
            localStorage.setItem(STORAGE_KEY_AN, JSON.stringify(filtroAnEstado));
        } catch (e) {}

        if (window.AppState) {
            window.AppState.filtrosActuales = {
                ...(window.AppState.filtrosActuales || {}),
                lugar: filtroAnEstado.lugar,
                evento: filtroAnEstado.evento,
                inicio: filtroAnEstado.inicio,
                fin: filtroAnEstado.fin
            };
        }
    };

    const poblarLugaresYEventosAnalisis = (movimientosPeriodo) => {
        const selLugar = document.getElementById('an-filtro-lugar');
        let lugarActivo = '';

        if (selLugar) {
            const prev = String(selLugar.value || filtroAnEstado.lugar || '').trim().toUpperCase();
            const lugares = Array.from(
                new Set(
                    (movimientosPeriodo || [])
                        .map(m => String(m?.lugar || '').trim().toUpperCase())
                        .filter(Boolean)
                )
            ).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

            selLugar.innerHTML = `<option value="">TODOS</option>` +
                lugares.map(lug => `<option value="${lug}">${lug}</option>`).join('');

            if (prev && lugares.includes(prev)) {
                selLugar.value = prev;
                lugarActivo = prev;
            } else {
                selLugar.value = '';
                lugarActivo = '';
            }
            filtroAnEstado.lugar = lugarActivo;
        }

        const selEvento = document.getElementById('an-filtro-evento');
        if (selEvento) {
            const prevEv = String(selEvento.value || filtroAnEstado.evento || '').trim().toUpperCase();
            const baseEv = lugarActivo
                ? (movimientosPeriodo || []).filter(m => String(m?.lugar || '').trim().toUpperCase() === lugarActivo)
                : (movimientosPeriodo || []);

            const eventos = Array.from(
                new Set(
                    baseEv
                        .map(m => String(m?.evento || '').trim().toUpperCase())
                        .filter(Boolean)
                )
            ).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

            selEvento.innerHTML = `<option value="">TODOS</option>` +
                eventos.map(ev => `<option value="${ev}">${ev}</option>`).join('');

            if (prevEv && eventos.includes(prevEv)) {
                selEvento.value = prevEv;
                filtroAnEstado.evento = prevEv;
            } else {
                selEvento.value = '';
                filtroAnEstado.evento = '';
            }
        }
    };

    window.cambiarTabAnalisis = function (tab) {
        tabActual = tab || 'crono';
        const mapa = {
            crono: 'panel-an-crono',
            ingresos: 'panel-an-ingresos',
            gastos: 'panel-an-gastos',
            er: 'panel-an-er',
            bg: 'panel-an-bg'
        };
        const botones = {
            crono: 'tab-an-crono',
            ingresos: 'tab-an-ingresos',
            gastos: 'tab-an-gastos',
            er: 'tab-an-er',
            bg: 'tab-an-bg'
        };

        Object.keys(mapa).forEach(k => {
            const panel = document.getElementById(mapa[k]);
            const btn = document.getElementById(botones[k]);
            const activa = k === tabActual;

            if (panel) {
                panel.classList.toggle('hidden', !activa);
                panel.style.display = activa ? '' : 'none';
            }
            if (btn) {
                btn.className = activa
                    ? 'px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-[#7E705B] text-white transition-all'
                    : 'px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-stone-100 text-stone-600 hover:bg-stone-200 transition-all';
            }
        });

        ejecutarSeguro();
    };

    window.renderizarPestanasAnalisis = function () {
        if (document.getElementById('home-cronologia-periodo')) {
            window.renderizarCronologiaHome();
        }

        const contCrono = document.getElementById('tabla-cronologia-periodo') || document.getElementById('lista-resumen-periodo');
        if (!contCrono) return;

        const todos = Array.isArray(window.AppState?.movimientos)
            ? window.AppState.movimientos
            : (Array.isArray(window.movimientos) ? window.movimientos : []);

        const iniEl = document.getElementById('an-fecha-inicio');
        const finEl = document.getElementById('an-fecha-fin');
        if (iniEl && !iniEl.value && filtroAnEstado.inicio) iniEl.value = filtroAnEstado.inicio;
        if (finEl && !finEl.value && filtroAnEstado.fin) finEl.value = filtroAnEstado.fin;

        const iniStr = iniEl?.value || window.AppState?.filtrosActuales?.inicio || '';
        const finStr = finEl?.value || window.AppState?.filtrosActuales?.fin || '';
        const fIni = aFecha(iniStr, false);
        const fFin = aFecha(finStr, true);

        const enPeriodo = todos.filter(m => {
            if (!m || !m.fecha) return false;
            const fm = aFecha(m.fecha, false);
            if (!fm) return false;
            if (fIni && fm < fIni) return false;
            if (fFin && fm > fFin) return false;
            return true;
        });

        poblarLugaresYEventosAnalisis(enPeriodo);
        window.guardarFiltrosAnalisis();

        const lugarSel = String(document.getElementById('an-filtro-lugar')?.value || filtroAnEstado.lugar || '').trim().toUpperCase();
        const eventoSel = String(document.getElementById('an-filtro-evento')?.value || filtroAnEstado.evento || '').trim().toUpperCase();

        const lblPeriodo = document.getElementById('an-tab-periodo');
        if (lblPeriodo) {
            const textoRango = (iniStr && finStr) ? `DEL ${fmtFecha(iniStr)} AL ${fmtFecha(finStr)}` : 'TODOS LOS MOVIMIENTOS';
            const extras = [lugarSel, eventoSel].filter(Boolean).join(' · ');
            lblPeriodo.textContent = extras ? `${textoRango} · ${extras}` : textoRango;
        }

        const filtrados = enPeriodo.filter(m => {
            if (lugarSel && String(m.lugar || '').trim().toUpperCase() !== lugarSel) return false;
            if (eventoSel && String(m.evento || '').trim().toUpperCase() !== eventoSel) return false;
            return true;
        });

        const ingFil = filtrados.filter(m => String(m.tipo || '').toLowerCase() === 'ingreso');
        const gasFil = filtrados.filter(m => String(m.tipo || '').toLowerCase() === 'gasto');
        const totalIng = ingFil.reduce((s, m) => s + (Number(m.monto) || 0), 0);
        const totalGas = gasFil.reduce((s, m) => s + (Number(m.monto) || 0), 0);
        const utilidad = totalIng - totalGas;

        const elUtilidad = document.getElementById('resumen-balance-total');
        if (elUtilidad) elUtilidad.textContent = fmtMXN(utilidad);

        // 1. CRONOLOGÍA DEL PERIODO
        if (typeof window.renderizarHistorialAgrupado === 'function') {
            window.renderizarHistorialAgrupado('analisis', filtrados, contCrono.id, null);
            insertarIndicadorAntesDeFecha(contCrono, filtrados);
        }

        // 2. INGRESOS DEL PERIODO
        if (document.getElementById('tabla-an-ingresos') && typeof window.renderizarHistorialAgrupado === 'function') {
            const modoAnIn = document.getElementById('an-in-modo-reporte')?.value || 'GENERAL';
            const prevModoIn = window.ESTADO_MODO_REPORTE.ingreso;
            window.ESTADO_MODO_REPORTE.ingreso = modoAnIn;
            window.renderizarHistorialAgrupado('ingreso', ingFil, 'tabla-an-ingresos', 'count-an-in');
            window.ESTADO_MODO_REPORTE.ingreso = prevModoIn;
        }

        // 3. GASTOS DEL PERIODO
        if (document.getElementById('tabla-an-gastos') && typeof window.renderizarHistorialAgrupado === 'function') {
            const modoAnEx = document.getElementById('an-ex-modo-reporte')?.value || 'GENERAL';
            const prevModoEx = window.ESTADO_MODO_REPORTE.gasto;
            window.ESTADO_MODO_REPORTE.gasto = modoAnEx;
            window.renderizarHistorialAgrupado('gasto', gasFil, 'tabla-an-gastos', 'count-an-ex');
            window.ESTADO_MODO_REPORTE.gasto = prevModoEx;
        }

        // 4. ESTADO DE RESULTADOS
        const panelER = document.getElementById('panel-an-er');
        if (panelER) {
            const resumir = (lista) => {
                const map = new Map();
                lista.forEach(m => {
                    const cat = String(m.cat || m.categoria || 'SIN CATEGORÍA').trim().toUpperCase();
                    map.set(cat, (map.get(cat) || 0) + (Number(m.monto) || 0));
                });
                return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'es', { sensitivity: 'base' }));
            };

            const rIng = resumir(ingFil);
            const rGas = resumir(gasFil);

            let rows = `
                <tr class="bg-[#D9CFC1] text-[#45423E] font-extrabold uppercase">
                    <td colspan="2" class="py-2 px-4 text-left font-extrabold border-t border-white"><strong>INGRESOS DE OPERACIÓN</strong></td>
                </tr>
            `;
            if (rIng.length) {
                rIng.forEach(([cat, val]) => {
                    rows += `
                        <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all border-t border-white">
                            <td class="py-2.5 px-4 text-left font-medium uppercase">${cat}</td>
                            <td class="py-2.5 px-4 text-right font-semibold">${fmtMXN(val)}</td>
                        </tr>
                    `;
                });
            } else {
                rows += `
                    <tr class="bg-[#F2ECE5] text-stone-400 italic border-t border-white">
                        <td colspan="2" class="py-3 px-4 text-center">SIN INGRESOS REGISTRADOS EN EL PERIODO</td>
                    </tr>
                `;
            }

            rows += `
                <tr class="bg-[#D2C6B6] text-[#45423E] font-extrabold uppercase border-t border-[#7E705B]/40">
                    <td class="py-2 px-4 text-right font-extrabold"><strong>(+) TOTAL INGRESOS NETOS:</strong></td>
                    <td class="py-2 px-4 text-right font-extrabold"><strong>${fmtMXN(totalIng)}</strong></td>
                </tr>
                <tr class="bg-[#D9CFC1] text-[#45423E] font-extrabold uppercase border-t border-white">
                    <td colspan="2" class="py-2 px-4 text-left font-extrabold"><strong>GASTOS DE OPERACIÓN</strong></td>
                </tr>
            `;
            if (rGas.length) {
                rGas.forEach(([cat, val]) => {
                    rows += `
                        <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all border-t border-white">
                            <td class="py-2.5 px-4 text-left font-medium uppercase">${cat}</td>
                            <td class="py-2.5 px-4 text-right font-semibold">${fmtMXN(val)}</td>
                        </tr>
                    `;
                });
            } else {
                rows += `
                    <tr class="bg-[#F2ECE5] text-stone-400 italic border-t border-white">
                        <td colspan="2" class="py-3 px-4 text-center">SIN GASTOS REGISTRADOS EN EL PERIODO</td>
                    </tr>
                `;
            }

            rows += `
                <tr class="bg-[#D2C6B6] text-[#45423E] font-extrabold uppercase border-t border-[#7E705B]/40">
                    <td class="py-2 px-4 text-right font-extrabold"><strong>(-) TOTAL GASTOS DE OPERACIÓN:</strong></td>
                    <td class="py-2 px-4 text-right font-extrabold"><strong>${fmtMXN(totalGas)}</strong></td>
                </tr>
                <tr class="bg-[#C4B6A3] text-[#45423E] font-extrabold text-sm uppercase border-t-2 border-[#7E705B]">
                    <td class="py-3 px-4 text-right font-extrabold"><strong>${utilidad >= 0 ? 'UTILIDAD NETA DEL PERIODO:' : 'PÉRDIDA NETA DEL PERIODO:'}</strong></td>
                    <td class="py-3 px-4 text-right font-extrabold"><strong>${fmtMXN(utilidad)}</strong></td>
                </tr>
            `;

            panelER.innerHTML = `
                <div class="w-full overflow-x-auto rounded-lg border border-stone-200">
                    <table class="w-full border-collapse text-xs">
                        <thead>
                            <tr class="bg-[#7E705B] text-white uppercase tracking-wider">
                                <th class="py-2.5 px-4 text-left font-bold">RUBRO / CATEGORÍA</th>
                                <th class="py-2.5 px-4 text-right font-bold w-44">MONTO</th>
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            `;
        }

        // 5. BALANCE GENERAL
        const panelBG = document.getElementById('panel-an-bg');
        if (panelBG) {
            const ingHist = todos.filter(m => String(m.tipo || '').toLowerCase() === 'ingreso').reduce((s, m) => s + (Number(m.monto) || 0), 0);
            const gasHist = todos.filter(m => String(m.tipo || '').toLowerCase() === 'gasto').reduce((s, m) => s + (Number(m.monto) || 0), 0);
            const resAcum = ingHist - gasHist;
            const activo = resAcum >= 0 ? resAcum : 0;
            const pasivo = resAcum < 0 ? Math.abs(resAcum) : 0;

            panelBG.innerHTML = `
                <div class="w-full overflow-x-auto rounded-lg border border-stone-200">
                    <table class="w-full border-collapse text-xs">
                        <thead>
                            <tr class="bg-[#7E705B] text-white uppercase tracking-wider">
                                <th class="py-2.5 px-4 text-left font-bold">CUENTA CONTABLE</th>
                                <th class="py-2.5 px-4 text-right font-bold w-44">SALDO</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr class="bg-[#D9CFC1] text-[#45423E] font-extrabold uppercase"><td colspan="2" class="py-2 px-4 text-left font-extrabold border-t border-white"><strong>ACTIVO</strong></td></tr>
                            <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all border-t border-white"><td class="py-2.5 px-4 text-left font-medium">EFECTIVO Y EQUIVALENTES DE EFECTIVO</td><td class="py-2.5 px-4 text-right font-semibold">${fmtMXN(activo)}</td></tr>
                            <tr class="bg-[#D2C6B6] text-[#45423E] font-extrabold uppercase border-t border-[#7E705B]/40"><td class="py-2 px-4 text-right font-extrabold"><strong>TOTAL ACTIVO:</strong></td><td class="py-2 px-4 text-right font-extrabold"><strong>${fmtMXN(activo)}</strong></td></tr>

                            <tr class="bg-[#D9CFC1] text-[#45423E] font-extrabold uppercase border-t border-white"><td colspan="2" class="py-2 px-4 text-left font-extrabold"><strong>PASIVO</strong></td></tr>
                            <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all border-t border-white"><td class="py-2.5 px-4 text-left font-medium">CUENTAS Y OBLIGACIONES POR PAGAR</td><td class="py-2.5 px-4 text-right font-semibold">${fmtMXN(pasivo)}</td></tr>
                            <tr class="bg-[#D2C6B6] text-[#45423E] font-extrabold uppercase border-t border-[#7E705B]/40"><td class="py-2 px-4 text-right font-extrabold"><strong>TOTAL PASIVO:</strong></td><td class="py-2 px-4 text-right font-extrabold"><strong>${fmtMXN(pasivo)}</strong></td></tr>

                            <tr class="bg-[#D9CFC1] text-[#45423E] font-extrabold uppercase border-t border-white"><td colspan="2" class="py-2 px-4 text-left font-extrabold"><strong>CAPITAL CONTABLE</strong></td></tr>
                            <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all border-t border-white"><td class="py-2.5 px-4 text-left font-medium">INGRESOS ACUMULADOS</td><td class="py-2.5 px-4 text-right font-semibold">${fmtMXN(ingHist)}</td></tr>
                            <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all border-t border-white"><td class="py-2.5 px-4 text-left font-medium">(-) GASTOS ACUMULADOS</td><td class="py-2.5 px-4 text-right font-semibold">${fmtMXN(-1 * gasHist)}</td></tr>
                            <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all font-bold border-t border-white"><td class="py-2.5 px-4 text-left font-bold uppercase">${resAcum >= 0 ? 'UTILIDAD NETA ACUMULADA' : 'PÉRDIDA NETA ACUMULADA'}</td><td class="py-2.5 px-4 text-right font-bold">${fmtMXN(resAcum)}</td></tr>
                            <tr class="bg-[#D2C6B6] text-[#45423E] font-extrabold uppercase border-t border-[#7E705B]/40"><td class="py-2 px-4 text-right font-extrabold"><strong>TOTAL CAPITAL CONTABLE:</strong></td><td class="py-2 px-4 text-right font-extrabold"><strong>${fmtMXN(resAcum)}</strong></td></tr>

                            <tr class="bg-[#C4B6A3] text-[#45423E] font-extrabold text-sm uppercase border-t-2 border-[#7E705B]">
                                <td class="py-3 px-4 text-right font-extrabold"><strong>TOTAL PASIVO Y CAPITAL CONTABLE:</strong></td>
                                <td class="py-3 px-4 text-right font-extrabold"><strong>${fmtMXN(pasivo + resAcum)}</strong></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            `;
        }
    };

    const ejecutarSeguro = () => {
        if (enEjecucion) return;
        enEjecucion = true;
        try {
            window.renderizarPestanasAnalisis();
        } finally {
            setTimeout(() => { enEjecucion = false; }, 80);
        }
    };

    const conectarVistaAnalisis = () => {
        if (typeof window.refrescarVistaActual === 'function' && !window.refrescarVistaActual._analisisHook) {
            const origRefrescar = window.refrescarVistaActual;
            const wrapped = function () {
                const res = origRefrescar.apply(this, arguments);
                ejecutarSeguro();
                return res;
            };
            wrapped._analisisHook = true;
            window.refrescarVistaActual = wrapped;
        }

        ['sec-analisis', 'sec-home'].forEach(idSec => {
            const sec = document.getElementById(idSec);
            if (sec && sec.dataset.analisisListo !== '1') {
                sec.dataset.analisisListo = '1';
                const obsSec = new MutationObserver(() => {
                    const visible = !sec.classList.contains('hidden') && sec.style.display !== 'none';
                    if (visible) ejecutarSeguro();
                });
                obsSec.observe(sec, { attributes: true, attributeFilter: ['class', 'style'] });
            }
        });

        ['lista-resumen-periodo', 'lista-recientes'].forEach(idBuzon => {
            const buzon = document.getElementById(idBuzon);
            if (buzon && buzon.dataset.buzonSync !== '1') {
                buzon.dataset.buzonSync = '1';
                const obsBuzon = new MutationObserver(() => {
                    ejecutarSeguro();
                });
                obsBuzon.observe(buzon, { childList: true });
            }
        });

        if (document.getElementById('tabla-cronologia-periodo') || document.getElementById('home-cronologia-periodo')) {
            ejecutarSeguro();
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            conectarVistaAnalisis();
            setTimeout(conectarVistaAnalisis, 400);
        });
    } else {
        conectarVistaAnalisis();
        setTimeout(conectarVistaAnalisis, 400);
    }
})();

// ========================================================
// PESTAÑAS CONTABLES EN ANÁLISIS (INGRESOS, GASTOS, ER, BG)
// ========================================================
(function () {
    let tabActual = 'ingresos';
    let enEjecucion = false;
    const STORAGE_KEY_AN = 'ctrl_filtros_analisis';

    let filtroAnEstado = { lugar: '', evento: '', inicio: '', fin: '' };
    try {
        const raw = localStorage.getItem(STORAGE_KEY_AN);
        if (raw) filtroAnEstado = { ...filtroAnEstado, ...JSON.parse(raw) };
    } catch (e) {}

    const aFecha = (val, fin = false) => {
        if (!val) return null;
        const m = String(val).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) {
            return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), fin ? 23 : 0, fin ? 59 : 0, fin ? 59 : 0, fin ? 999 : 0);
        }
        const d = new Date(val);
        return isNaN(d.getTime()) ? null : d;
    };

    const fmtMXN = (n) => (Number(n) || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

    const fmtFecha = (val) => {
        const d = aFecha(val, false);
        if (!d) return val || '';
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    };

    window.guardarFiltrosAnalisis = function () {
        const lugarEl = document.getElementById('an-filtro-lugar');
        const eventoEl = document.getElementById('an-filtro-evento');
        const iniEl = document.getElementById('an-fecha-inicio');
        const finEl = document.getElementById('an-fecha-fin');

        filtroAnEstado = {
            lugar: lugarEl ? lugarEl.value : filtroAnEstado.lugar,
            evento: eventoEl ? eventoEl.value : filtroAnEstado.evento,
            inicio: iniEl ? iniEl.value : filtroAnEstado.inicio,
            fin: finEl ? finEl.value : filtroAnEstado.fin
        };

        try {
            localStorage.setItem(STORAGE_KEY_AN, JSON.stringify(filtroAnEstado));
        } catch (e) {}

        if (window.AppState) {
            window.AppState.filtrosActuales = {
                ...(window.AppState.filtrosActuales || {}),
                lugar: filtroAnEstado.lugar,
                evento: filtroAnEstado.evento,
                inicio: filtroAnEstado.inicio,
                fin: filtroAnEstado.fin
            };
        }
    };

    const poblarLugaresYEventosAnalisis = (movimientosPeriodo) => {
        const selLugar = document.getElementById('an-filtro-lugar');
        let lugarActivo = '';

        if (selLugar) {
            const prev = String(selLugar.value || filtroAnEstado.lugar || '').trim().toUpperCase();
            const lugares = Array.from(
                new Set(
                    (movimientosPeriodo || [])
                        .map(m => String(m?.lugar || '').trim().toUpperCase())
                        .filter(Boolean)
                )
            ).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

            selLugar.innerHTML = `<option value="">TODOS</option>` +
                lugares.map(lug => `<option value="${lug}">${lug}</option>`).join('');

            if (prev && lugares.includes(prev)) {
                selLugar.value = prev;
                lugarActivo = prev;
            } else {
                selLugar.value = '';
                lugarActivo = '';
            }
            filtroAnEstado.lugar = lugarActivo;
        }

        const selEvento = document.getElementById('an-filtro-evento');
        if (selEvento) {
            const prevEv = String(selEvento.value || filtroAnEstado.evento || '').trim().toUpperCase();
            const baseEv = lugarActivo
                ? (movimientosPeriodo || []).filter(m => String(m?.lugar || '').trim().toUpperCase() === lugarActivo)
                : (movimientosPeriodo || []);

            const eventos = Array.from(
                new Set(
                    baseEv
                        .map(m => String(m?.evento || '').trim().toUpperCase())
                        .filter(Boolean)
                )
            ).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

            selEvento.innerHTML = `<option value="">TODOS</option>` +
                eventos.map(ev => `<option value="${ev}">${ev}</option>`).join('');

            if (prevEv && eventos.includes(prevEv)) {
                selEvento.value = prevEv;
                filtroAnEstado.evento = prevEv;
            } else {
                selEvento.value = '';
                filtroAnEstado.evento = '';
            }
        }
    };

    const actualizarTituloPestana = (ingCount, gasCount) => {
        const elTit = document.getElementById('an-titulo-pestana');
        const elCnt = document.getElementById('count-an-pestana');
        const titulos = {
            ingresos: 'INGRESOS DEL PERIODO',
            gastos: 'GASTOS DEL PERIODO',
            er: 'ESTADO DE RESULTADOS',
            bg: 'BALANCE GENERAL'
        };
        if (elTit) elTit.textContent = titulos[tabActual] || 'DETALLE CONTABLE';
        if (elCnt) {
            if (tabActual === 'ingresos') {
                elCnt.textContent = `${ingCount} ${ingCount === 1 ? 'MOVIMIENTO' : 'MOVIMIENTOS'}`;
            } else if (tabActual === 'gastos') {
                elCnt.textContent = `${gasCount} ${gasCount === 1 ? 'MOVIMIENTO' : 'MOVIMIENTOS'}`;
            } else {
                elCnt.textContent = '';
            }
        }
    };

    window.cambiarTabAnalisis = function (tab) {
        tabActual = ['ingresos', 'gastos', 'er', 'bg'].includes(tab) ? tab : 'ingresos';
        const mapa = {
            ingresos: 'panel-an-ingresos',
            gastos: 'panel-an-gastos',
            er: 'panel-an-er',
            bg: 'panel-an-bg'
        };
        const botones = {
            ingresos: 'tab-an-ingresos',
            gastos: 'tab-an-gastos',
            er: 'tab-an-er',
            bg: 'tab-an-bg'
        };

        Object.keys(mapa).forEach(k => {
            const panel = document.getElementById(mapa[k]);
            const btn = document.getElementById(botones[k]);
            const activa = k === tabActual;

            if (panel) {
                panel.classList.toggle('hidden', !activa);
                panel.style.display = activa ? '' : 'none';
            }
            if (btn) {
                btn.className = activa
                    ? 'px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-[#7E705B] text-white transition-all'
                    : 'px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-stone-100 text-stone-600 hover:bg-stone-200 transition-all';
            }
        });

        ejecutarSeguro();
    };

    window.renderizarPestanasAnalisis = function () {
        const panelER = document.getElementById('panel-an-er');
        if (!panelER) return;

        const todos = Array.isArray(window.AppState?.movimientos)
            ? window.AppState.movimientos
            : (Array.isArray(window.movimientos) ? window.movimientos : []);

        const iniEl = document.getElementById('an-fecha-inicio');
        const finEl = document.getElementById('an-fecha-fin');
        if (iniEl && !iniEl.value && filtroAnEstado.inicio) iniEl.value = filtroAnEstado.inicio;
        if (finEl && !finEl.value && filtroAnEstado.fin) finEl.value = filtroAnEstado.fin;

        const iniStr = iniEl?.value || window.AppState?.filtrosActuales?.inicio || '';
        const finStr = finEl?.value || window.AppState?.filtrosActuales?.fin || '';
        const fIni = aFecha(iniStr, false);
        const fFin = aFecha(finStr, true);

        const enPeriodo = todos.filter(m => {
            if (!m || !m.fecha) return false;
            const fm = aFecha(m.fecha, false);
            if (!fm) return false;
            if (fIni && fm < fIni) return false;
            if (fFin && fm > fFin) return false;
            return true;
        });

        poblarLugaresYEventosAnalisis(enPeriodo);
        window.guardarFiltrosAnalisis();

        const lugarSel = String(document.getElementById('an-filtro-lugar')?.value || filtroAnEstado.lugar || '').trim().toUpperCase();
        const eventoSel = String(document.getElementById('an-filtro-evento')?.value || filtroAnEstado.evento || '').trim().toUpperCase();
        const modoSel = String(document.getElementById('an-modo-reporte')?.value || 'GENERAL').trim().toUpperCase();

        const lblPeriodo = document.getElementById('an-tab-periodo');
        if (lblPeriodo) {
            const textoRango = (iniStr && finStr) ? `DEL ${fmtFecha(iniStr)} AL ${fmtFecha(finStr)}` : 'TODOS LOS MOVIMIENTOS';
            const extras = [lugarSel, eventoSel].filter(Boolean).join(' · ');
            lblPeriodo.textContent = extras ? `${textoRango} · ${extras}` : textoRango;
        }

        const filtrados = enPeriodo.filter(m => {
            if (lugarSel && String(m.lugar || '').trim().toUpperCase() !== lugarSel) return false;
            if (eventoSel && String(m.evento || '').trim().toUpperCase() !== eventoSel) return false;
            return true;
        });

        const ingFil = filtrados.filter(m => String(m.tipo || '').toLowerCase() === 'ingreso');
        const gasFil = filtrados.filter(m => String(m.tipo || '').toLowerCase() === 'gasto');
        const totalIng = ingFil.reduce((s, m) => s + (Number(m.monto) || 0), 0);
        const totalGas = gasFil.reduce((s, m) => s + (Number(m.monto) || 0), 0);
        const utilidad = totalIng - totalGas;

        const elUtilidad = document.getElementById('resumen-balance-total');
        if (elUtilidad) elUtilidad.textContent = fmtMXN(utilidad);

        actualizarTituloPestana(ingFil.length, gasFil.length);

        // 1. INGRESOS DEL PERIODO
        if (document.getElementById('tabla-an-ingresos') && typeof window.renderizarHistorialAgrupado === 'function') {
            const prevModoIn = window.ESTADO_MODO_REPORTE.ingreso;
            window.ESTADO_MODO_REPORTE.ingreso = modoSel;
            window.renderizarHistorialAgrupado('ingreso', ingFil, 'tabla-an-ingresos', null);
            window.ESTADO_MODO_REPORTE.ingreso = prevModoIn;
        }

        // 2. GASTOS DEL PERIODO
        if (document.getElementById('tabla-an-gastos') && typeof window.renderizarHistorialAgrupado === 'function') {
            const prevModoEx = window.ESTADO_MODO_REPORTE.gasto;
            window.ESTADO_MODO_REPORTE.gasto = modoSel;
            window.renderizarHistorialAgrupado('gasto', gasFil, 'tabla-an-gastos', null);
            window.ESTADO_MODO_REPORTE.gasto = prevModoEx;
        }

        // 3. ESTADO DE RESULTADOS
        const resumir = (lista) => {
            const map = new Map();
            lista.forEach(m => {
                const cat = String(m.cat || m.categoria || 'SIN CATEGORÍA').trim().toUpperCase();
                map.set(cat, (map.get(cat) || 0) + (Number(m.monto) || 0));
            });
            return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'es', { sensitivity: 'base' }));
        };

        const rIng = resumir(ingFil);
        const rGas = resumir(gasFil);

        let rows = `
            <tr class="bg-[#D9CFC1] text-[#45423E] font-extrabold uppercase">
                <td colspan="2" class="py-2 px-4 text-left font-extrabold border-t border-white"><strong>INGRESOS DE OPERACIÓN</strong></td>
            </tr>
        `;
        if (rIng.length) {
            rIng.forEach(([cat, val]) => {
                rows += `
                    <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all border-t border-white">
                        <td class="py-2.5 px-4 text-left font-medium uppercase">${cat}</td>
                        <td class="py-2.5 px-4 text-right font-semibold">${fmtMXN(val)}</td>
                    </tr>
                `;
            });
        } else {
            rows += `
                <tr class="bg-[#F2ECE5] text-stone-400 italic border-t border-white">
                    <td colspan="2" class="py-3 px-4 text-center">SIN INGRESOS REGISTRADOS EN EL PERIODO</td>
                </tr>
            `;
        }

        rows += `
            <tr class="bg-[#D2C6B6] text-[#45423E] font-extrabold uppercase border-t border-[#7E705B]/40">
                <td class="py-2 px-4 text-right font-extrabold"><strong>(+) TOTAL INGRESOS NETOS:</strong></td>
                <td class="py-2 px-4 text-right font-extrabold"><strong>${fmtMXN(totalIng)}</strong></td>
            </tr>
            <tr class="bg-[#D9CFC1] text-[#45423E] font-extrabold uppercase border-t border-white">
                <td colspan="2" class="py-2 px-4 text-left font-extrabold"><strong>GASTOS DE OPERACIÓN</strong></td>
            </tr>
        `;
        if (rGas.length) {
            rGas.forEach(([cat, val]) => {
                rows += `
                    <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all border-t border-white">
                        <td class="py-2.5 px-4 text-left font-medium uppercase">${cat}</td>
                        <td class="py-2.5 px-4 text-right font-semibold">${fmtMXN(val)}</td>
                    </tr>
                `;
            });
        } else {
            rows += `
                <tr class="bg-[#F2ECE5] text-stone-400 italic border-t border-white">
                    <td colspan="2" class="py-3 px-4 text-center">SIN GASTOS REGISTRADOS EN EL PERIODO</td>
                </tr>
            `;
        }

        rows += `
            <tr class="bg-[#D2C6B6] text-[#45423E] font-extrabold uppercase border-t border-[#7E705B]/40">
                <td class="py-2 px-4 text-right font-extrabold"><strong>(-) TOTAL GASTOS DE OPERACIÓN:</strong></td>
                <td class="py-2 px-4 text-right font-extrabold"><strong>${fmtMXN(totalGas)}</strong></td>
            </tr>
            <tr class="bg-[#C4B6A3] text-[#45423E] font-extrabold text-sm uppercase border-t-2 border-[#7E705B]">
                <td class="py-3 px-4 text-right font-extrabold"><strong>${utilidad >= 0 ? 'UTILIDAD NETA DEL PERIODO:' : 'PÉRDIDA NETA DEL PERIODO:'}</strong></td>
                <td class="py-3 px-4 text-right font-extrabold"><strong>${fmtMXN(utilidad)}</strong></td>
            </tr>
        `;

        panelER.innerHTML = `
            <div class="w-full overflow-x-auto rounded-lg border border-stone-200">
                <table class="w-full border-collapse text-xs">
                    <thead>
                        <tr class="bg-[#7E705B] text-white uppercase tracking-wider">
                            <th class="py-2.5 px-4 text-left font-bold">RUBRO / CATEGORÍA</th>
                            <th class="py-2.5 px-4 text-right font-bold w-44">MONTO</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `;

        // 4. BALANCE GENERAL
        const panelBG = document.getElementById('panel-an-bg');
        if (panelBG) {
            const ingHist = todos.filter(m => String(m.tipo || '').toLowerCase() === 'ingreso').reduce((s, m) => s + (Number(m.monto) || 0), 0);
            const gasHist = todos.filter(m => String(m.tipo || '').toLowerCase() === 'gasto').reduce((s, m) => s + (Number(m.monto) || 0), 0);
            const resAcum = ingHist - gasHist;
            const activo = resAcum >= 0 ? resAcum : 0;
            const pasivo = resAcum < 0 ? Math.abs(resAcum) : 0;

            panelBG.innerHTML = `
                <div class="w-full overflow-x-auto rounded-lg border border-stone-200">
                    <table class="w-full border-collapse text-xs">
                        <thead>
                            <tr class="bg-[#7E705B] text-white uppercase tracking-wider">
                                <th class="py-2.5 px-4 text-left font-bold">CUENTA CONTABLE</th>
                                <th class="py-2.5 px-4 text-right font-bold w-44">SALDO</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr class="bg-[#D9CFC1] text-[#45423E] font-extrabold uppercase"><td colspan="2" class="py-2 px-4 text-left font-extrabold border-t border-white"><strong>ACTIVO</strong></td></tr>
                            <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all border-t border-white"><td class="py-2.5 px-4 text-left font-medium">EFECTIVO Y EQUIVALENTES DE EFECTIVO</td><td class="py-2.5 px-4 text-right font-semibold">${fmtMXN(activo)}</td></tr>
                            <tr class="bg-[#D2C6B6] text-[#45423E] font-extrabold uppercase border-t border-[#7E705B]/40"><td class="py-2 px-4 text-right font-extrabold"><strong>TOTAL ACTIVO:</strong></td><td class="py-2 px-4 text-right font-extrabold"><strong>${fmtMXN(activo)}</strong></td></tr>

                            <tr class="bg-[#D9CFC1] text-[#45423E] font-extrabold uppercase border-t border-white"><td colspan="2" class="py-2 px-4 text-left font-extrabold"><strong>PASIVO</strong></td></tr>
                            <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all border-t border-white"><td class="py-2.5 px-4 text-left font-medium">CUENTAS Y OBLIGACIONES POR PAGAR</td><td class="py-2.5 px-4 text-right font-semibold">${fmtMXN(pasivo)}</td></tr>
                            <tr class="bg-[#D2C6B6] text-[#45423E] font-extrabold uppercase border-t border-[#7E705B]/40"><td class="py-2 px-4 text-right font-extrabold"><strong>TOTAL PASIVO:</strong></td><td class="py-2 px-4 text-right font-extrabold"><strong>${fmtMXN(pasivo)}</strong></td></tr>

                            <tr class="bg-[#D9CFC1] text-[#45423E] font-extrabold uppercase border-t border-white"><td colspan="2" class="py-2 px-4 text-left font-extrabold"><strong>CAPITAL CONTABLE</strong></td></tr>
                            <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all border-t border-white"><td class="py-2.5 px-4 text-left font-medium">INGRESOS ACUMULADOS</td><td class="py-2.5 px-4 text-right font-semibold">${fmtMXN(ingHist)}</td></tr>
                            <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all border-t border-white"><td class="py-2.5 px-4 text-left font-medium">(-) GASTOS ACUMULADOS</td><td class="py-2.5 px-4 text-right font-semibold">${fmtMXN(-1 * gasHist)}</td></tr>
                            <tr class="bg-[#F2ECE5] text-[#45423E] hover:brightness-95 transition-all font-bold border-t border-white"><td class="py-2.5 px-4 text-left font-bold uppercase">${resAcum >= 0 ? 'UTILIDAD NETA ACUMULADA' : 'PÉRDIDA NETA ACUMULADA'}</td><td class="py-2.5 px-4 text-right font-bold">${fmtMXN(resAcum)}</td></tr>
                            <tr class="bg-[#D2C6B6] text-[#45423E] font-extrabold uppercase border-t border-[#7E705B]/40"><td class="py-2 px-4 text-right font-extrabold"><strong>TOTAL CAPITAL CONTABLE:</strong></td><td class="py-2 px-4 text-right font-extrabold"><strong>${fmtMXN(resAcum)}</strong></td></tr>

                            <tr class="bg-[#C4B6A3] text-[#45423E] font-extrabold text-sm uppercase border-t-2 border-[#7E705B]">
                                <td class="py-3 px-4 text-right font-extrabold"><strong>TOTAL PASIVO Y CAPITAL CONTABLE:</strong></td>
                                <td class="py-3 px-4 text-right font-extrabold"><strong>${fmtMXN(pasivo + resAcum)}</strong></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            `;
        }
    };

    const ejecutarSeguro = () => {
        if (enEjecucion) return;
        enEjecucion = true;
        try {
            window.renderizarPestanasAnalisis();
        } finally {
            setTimeout(() => { enEjecucion = false; }, 80);
        }
    };

    const conectarVistaAnalisis = () => {
        if (typeof window.refrescarVistaActual === 'function' && !window.refrescarVistaActual._analisisHook) {
            const origRefrescar = window.refrescarVistaActual;
            const wrapped = function () {
                const res = origRefrescar.apply(this, arguments);
                ejecutarSeguro();
                return res;
            };
            wrapped._analisisHook = true;
            window.refrescarVistaActual = wrapped;
        }

        const sec = document.getElementById('sec-analisis');
        if (sec && sec.dataset.analisisListo !== '1') {
            sec.dataset.analisisListo = '1';
            const obsSec = new MutationObserver(() => {
                const visible = !sec.classList.contains('hidden') && sec.style.display !== 'none';
                if (visible) ejecutarSeguro();
            });
            obsSec.observe(sec, { attributes: true, attributeFilter: ['class', 'style'] });
        }

        const buzonViejo = document.getElementById('lista-resumen-periodo');
        if (buzonViejo && buzonViejo.dataset.buzonSync !== '1') {
            buzonViejo.dataset.buzonSync = '1';
            const obsBuzon = new MutationObserver(() => {
                ejecutarSeguro();
            });
            obsBuzon.observe(buzonViejo, { childList: true });
        }

        if (document.getElementById('panel-an-er')) {
            ejecutarSeguro();
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            conectarVistaAnalisis();
            setTimeout(conectarVistaAnalisis, 400);
        });
    } else {
        conectarVistaAnalisis();
        setTimeout(conectarVistaAnalisis, 400);
    }
})();