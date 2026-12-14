// ==========================================
// SUBCATEGORÍAS, PESTAÑAS DE CONFIG Y EVENTOS
// ==========================================
window.AppState = window.AppState || {};
window.AppState.subcategorias = window.AppState.subcategorias || [];
window.partidasEventoTemp = window.partidasEventoTemp || [];

// Sincroniza subcategorias si vienen desde el backend o localStorage
(function syncSubcategoriasIniciales() {
  const usuarioActual = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase();
  const savedState = localStorage.getItem(`financiero_state_${usuarioActual}`);
  if (savedState) {
    try {
      const parsed = JSON.parse(savedState);
      if (Array.isArray(parsed.subcategorias)) {
        window.AppState.subcategorias = parsed.subcategorias;
      }
    } catch (e) {}
  }
})();

// Cambio entre pestañas Categorías / Subcategorías en config.html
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

// Llena el <select> de Categoría en la pestaña Subcategorías
window.poblarSelectCategoriasParaSub = function () {
  const select = document.getElementById('nueva-subcat-categoria');
  if (!select) return;

  const cats = window.AppState?.categorias || [];
  const valorPrevio = select.value;

  select.innerHTML = '<option value="">CATEGORÍA</option>';
  cats.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.nombre;
    opt.dataset.tipo = c.tipo || '';
    opt.textContent = `${c.nombre} (${(c.tipo || '').toUpperCase()})`;
    select.appendChild(opt);
  });

  if (valorPrevio) select.value = valorPrevio;
  window.actualizarBadgeTipoSubcategoria();
};

// Muestra el 'tipo' heredado automáticamente de la categoría seleccionada
window.actualizarBadgeTipoSubcategoria = function () {
  const select = document.getElementById('nueva-subcat-categoria');
  const badge = document.getElementById('badge-subcat-tipo');
  if (!select || !badge) return;

  const opcion = select.options[select.selectedIndex];
  const tipo = opcion?.dataset?.tipo || '';

  if (!tipo) {
    badge.textContent = 'Tipo: —';
    badge.className = 'px-3 py-1 rounded-full text-[11px] font-bold uppercase bg-stone-100 text-stone-500 border border-stone-200';
    return;
  }

  badge.textContent = `Tipo: ${tipo.toUpperCase()}`;
  badge.className = 'px-3 py-1 rounded-full text-[11px] font-bold uppercase bg-amber-50 text-amber-800 border border-amber-200';
};

// Guarda nueva subcategoría jalando el 'tipo' de la categoría padre
window.agregarSubCategoria = async function (event) {
  if (event) event.preventDefault();

  const selectCat = document.getElementById('nueva-subcat-categoria');
  const inputNombre = document.getElementById('nueva-subcat-nombre');

  const categoria = selectCat?.value?.trim() || '';
  const subcategoria = inputNombre?.value?.trim() || '';
  const tipo = selectCat?.options[selectCat.selectedIndex]?.dataset?.tipo || '';

  if (!categoria || !subcategoria) {
    alert('Selecciona una categoría y escribe el nombre de la subcategoría.');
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
      nuevoItem.tipo = data.subcategoria.tipo || nuevoItem.tipo;
    }

    window.AppState.subcategorias = window.AppState.subcategorias || [];
    window.AppState.subcategorias.push(nuevoItem);

    const usuarioActual = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase();
    localStorage.setItem(`financiero_state_${usuarioActual}`, JSON.stringify(window.AppState));

    if (inputNombre) inputNombre.value = '';
    window.renderizarSubcategoriasConfig();
  } catch (err) {
    console.error('Error al guardar subcategoría:', err);
    alert('No se pudo guardar la subcategoría.');
  } finally {
    if (typeof toggleLoading === 'function') toggleLoading(false);
  }
};

// Renderiza listas de subcategorías en Ingresos y Gastos dentro de config.html
window.renderizarSubcategoriasConfig = function () {
  const contIngreso = document.getElementById('lista-subcats-ingreso');
  const contGasto = document.getElementById('lista-subcats-gasto');
  if (!contIngreso || !contGasto) return;

  const subs = window.AppState?.subcategorias || [];
  const ingresos = subs.filter(s => (s.tipo || '').toLowerCase() === 'ingreso');
  const gastos = subs.filter(s => (s.tipo || '').toLowerCase() === 'gasto');

  const pintar = (lista, contenedor) => {
    if (lista.length === 0) {
      contenedor.innerHTML = '<p class="text-xs text-stone-400 italic">Sin subcategorías</p>';
      return;
    }
    contenedor.innerHTML = lista.map(s => `
      <div class="flex items-center justify-between bg-stone-50 border border-stone-200 px-3 py-2 rounded-lg text-xs">
        <div>
          <span class="font-bold text-stone-800">${s.subcategoria}</span>
          <span class="text-[10px] text-stone-400 uppercase ml-1.5">(${s.categoria})</span>
        </div>
        <button type="button" onclick="eliminarSubCategoria(${s.id})"
          class="text-stone-400 hover:text-red-600 font-bold px-1.5" title="Eliminar">✕</button>
      </div>
    `).join('');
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
  } catch (err) {
    console.error('Error al eliminar subcategoría:', err);
  } finally {
    if (typeof toggleLoading === 'function') toggleLoading(false);
  }
};

// Filtra las subcategorías en gastos.html / ingresos.html según la Categoría elegida
window.poblarSubcategoriasSelect = function (idSelectCat, idSelectSub, tipoEsperado) {
  const selCat = document.getElementById(idSelectCat);
  const selSub = document.getElementById(idSelectSub);
  if (!selCat || !selSub) return;

  const catElegida = (selCat.value || '').trim().toLowerCase();
  const subs = (window.AppState?.subcategorias || []).filter(s => {
    const coincideCat = (s.categoria || '').trim().toLowerCase() === catElegida;
    const coincideTipo = !tipoEsperado || !(s.tipo) || (s.tipo || '').toLowerCase() === tipoEsperado.toLowerCase();
    return coincideCat && coincideTipo;
  });

  selSub.innerHTML = '<option value="">SELECCIONAR SUBCATEGORÍA</option>';
  subs.forEach(s => {
    const opt = document.createElement('option');
    opt.value = s.subcategoria;
    opt.textContent = s.subcategoria;
    selSub.appendChild(opt);
  });
};

// Encabezado de Evento en Gastos (Lugar + Fecha compartidos)
window.sincronizarLugarEvento = function (val) {
  const exLugar = document.getElementById('ex-lugar');
  if (exLugar) exLugar.value = val;
};

window.sincronizarFechaEvento = function (val) {
  const exFecha = document.getElementById('ex-fecha');
  if (exFecha) exFecha.value = val;
};

window.limpiarEncabezadoEvento = function () {
  ['ex-evento-lugar', 'ex-evento-fecha', 'ex-lugar', 'ex-fecha'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  window.partidasEventoTemp = [];
  window.renderizarPartidasEvento();
};

window.agregarPartidaEvento = function () {
  const lugar = (document.getElementById('ex-evento-lugar')?.value || document.getElementById('ex-lugar')?.value || '').trim().toUpperCase();
  const fecha = document.getElementById('ex-evento-fecha')?.value || document.getElementById('ex-fecha')?.value || '';
  const cat = document.getElementById('ex-categoria')?.value || '';
  const subcat = document.getElementById('ex-subcategoria')?.value || '';
  const desc = (document.getElementById('ex-desc')?.value || '').trim().toUpperCase();
  const monto = parseFloat(document.getElementById('ex-monto-hidden')?.value || '0') || 0;

  if (!lugar || !fecha) {
    alert('Captura primero el Lugar y la Fecha del evento.');
    return;
  }
  if (!cat || monto <= 0) {
    alert('Selecciona una categoría y un monto mayor a 0 para agregar la partida.');
    return;
  }

  window.partidasEventoTemp.push({
    id: Date.now() + window.partidasEventoTemp.length,
    tipo: 'Gasto',
    fecha,
    lugar,
    cat,
    subcat,
    desc,
    monto
  });

  // Limpia solo los campos de partida, conservando Lugar y Fecha del evento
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
    <div class="py-2 flex items-center justify-between gap-2">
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
  const fecha = document.getElementById('ex-evento-fecha')?.value || document.getElementById('ex-fecha')?.value || '';

  if (!lugar || !fecha || partidas.length === 0) {
    alert('Agrega al menos una partida al evento antes de guardar.');
    return;
  }

  try {
    if (typeof toggleLoading === 'function') toggleLoading(true);
    const resp = await fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'guardarMovimientosEvento',
        data: { lugar, fecha, partidas }
      })
    });
    const res = await resp.json();
    if (!res.success) throw new Error(res.message || 'Error al guardar evento');

    window.AppState.movimientos = [...(window.AppState.movimientos || []), ...partidas];
    const usuarioActual = (localStorage.getItem('usuarioLogueado') || 'default').toLowerCase();
    localStorage.setItem(`financiero_state_${usuarioActual}`, JSON.stringify(window.AppState));

    window.limpiarEncabezadoEvento();
    if (typeof refrescarVistaActual === 'function') refrescarVistaActual();
    alert(`Se guardaron ${partidas.length} gastos del evento en ${lugar}.`);
  } catch (err) {
    console.error('Error al guardar evento:', err);
    alert('Error al guardar los gastos del evento.');
  } finally {
    if (typeof toggleLoading === 'function') toggleLoading(false);
  }
};