// ========================================================
// TABLA DETALLE EN EXCEL: TOTAL DE CATEGORÍA EN SU MISMO RENGLÓN
// (CATEGORÍA -> SUBCATEGORÍA -> MOVIMIENTOS ORDENADOS POR FECHA Y DETALLE)
// ========================================================
function llenarTablaDetalle(ws, datos, filaLle) {
    ws.views = [{ showGridLines: false }];
    const head = ws.getRow(filaLle);
    head.values = ['FECHA', 'LUGAR', 'EVENTO', 'SUBCATEGORÍA', 'DETALLE', 'MONTO'];

    head.eachCell(c => {
        c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7E705B' } };
        c.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    head.commit();
    filaLle++;

    const constructorEstructura = typeof window.construirEstructuraAgrupadaCategoriaSubcategoria === 'function'
        ? window.construirEstructuraAgrupadaCategoriaSubcategoria
        : window.construirEstructuraAgrupadaDetalle;

    const { categorias, granTotal } = typeof constructorEstructura === 'function'
        ? constructorEstructura(datos)
        : { categorias: [], granTotal: 0 };

    categorias.forEach(catObj => {
        const filaCat = ws.getRow(filaLle);
        filaCat.values = [
            catObj.categoria,
            '',
            '',
            '',
            `TOTAL ${catObj.categoria}:`,
            catObj.totalCategoria
        ];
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
                '',
                '',
                '',
                subObj.subcategoria,
                `SUBTOTAL ${subObj.subcategoria}:`,
                subObj.subtotalSubcategoria
            ];
            filaSub.eachCell({ includeEmpty: true }, (cell, colNumber) => {
                cell.font = { bold: true, size: 11, color: { argb: 'FF45423E' } };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6DDD0' } };
                cell.border = {
                    top: { style: 'thin', color: { argb: 'FFC4B6A3' } },
                    bottom: { style: 'thin', color: { argb: 'FFFFFFFF' } }
                };
                if (colNumber === 4) cell.alignment = { horizontal: 'left', vertical: 'middle' };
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

                r.eachCell({ includeEmpty: true }, (cell, colNumber) => {
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2ECE5' } };
                    cell.font = { size: 12, color: { argb: 'FF45423E' } };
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

    const filaTotal = ws.getRow(filaLle);
    filaTotal.values = ['', '', '', '', 'TOTAL:', granTotal];

    filaTotal.eachCell({ includeEmpty: true }, (cell, colNumber) => {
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

    filaTotal.commit();
    filaLle++;

    ws.getColumn(1).width = 18;
    ws.getColumn(2).width = 22;
    ws.getColumn(3).width = 24;
    ws.getColumn(4).width = 24;
    ws.getColumn(5).width = 38;
    ws.getColumn(6).width = 20;
}

window.llenarTablaDetalle = llenarTablaDetalle;