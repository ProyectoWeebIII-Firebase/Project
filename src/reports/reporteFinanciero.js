import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  calcularResumenFinanciero,
  obtenerDetalleAtencion,
  obtenerServiciosRealizados,
  obtenerTransacciones,
  resumirPlanillaPorBarbero
} from "../services/transaccionesService.js";
import {
  escaparHtml,
  formatearCRC,
  formatearColones,
  formatearFechaCR
} from "../utils/formatters.js";

let fuentePdfPromise;

function cargarFuentePdf() {
  if (!fuentePdfPromise) {
    fuentePdfPromise = fetch("/fonts/Roboto-Variable.ttf")
      .then((response) => {
        if (!response.ok) throw new Error("No pudimos cargar la letra del PDF.");
        return response.arrayBuffer();
      })
      .then((buffer) => {
        const bytes = new Uint8Array(buffer);
        let binary = "";
        for (let offset = 0; offset < bytes.length; offset += 0x8000) {
          binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
        }
        return btoa(binary);
      })
      .catch((error) => {
        fuentePdfPromise = null;
        throw error;
      });
  }
  return fuentePdfPromise;
}

export async function cargarReporteFinanciero({ desde, hasta, tipo } = {}) {
  const filtros = { desde: desde || undefined, hasta: hasta || undefined, tipo: tipo || undefined };
  const [transacciones, resumen] = await Promise.all([
    obtenerTransacciones(filtros),
    calcularResumenFinanciero(filtros)
  ]);
  return { transacciones, resumen };
}

function totalDe(item) {
  return Number(item.montoTotal ?? item.monto ?? 0);
}

function pagaDe(item) {
  return Number(item.pagoBarbero ?? 0);
}

function gananciaDe(item) {
  return Number(item.gananciaBarberia ?? (item.tipo === "ingreso" ? totalDe(item) - pagaDe(item) : 0));
}

function estadoDePago(item) {
  if (!obtenerServiciosRealizados(item).length) return "No aplica";
  if (item.estado === "anulada") return "Atención anulada";
  if (item.estado !== "completada") return "Atención pendiente";
  if (pagaDe(item) <= 0) return "Sin comisión";
  return item.estadoPagoBarbero === "pagado" ? "Pagado" : "Pendiente de pago";
}

export function renderizarReporteFinanciero(contenedor, transacciones, resumen = {}) {
  if (!contenedor) return;
  const rows = transacciones.map((item) => `
    <tr>
      <td>${formatearFechaCR(item.fecha)}</td>
      <td>${item.tipo === "ingreso" ? "Ingreso" : "Egreso"}</td>
      <td>${escaparHtml(obtenerDetalleAtencion(item))}</td>
      <td>${escaparHtml(item.barberoNombre || "—")}</td>
      <td>${item.estado === "completada" ? "Completada" : item.estado === "pendiente" ? "Pendiente" : "Anulada"} · ${estadoDePago(item)}</td>
      <td>${formatearColones(totalDe(item))}</td>
      <td>${formatearColones(pagaDe(item))}</td>
      <td>${formatearColones(gananciaDe(item))}</td>
    </tr>
  `).join("");
  const detalle = rows
    ? `<div class="table-wrap"><table>
        <thead><tr><th>Día</th><th>Tipo</th><th>Detalle</th><th>Barbero</th><th>Estado</th><th>Monto total (₡)</th><th>Paga barbero (₡)</th><th>Ganancia local (₡)</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>`
    : '<p class="empty-state">No hay movimientos en ese período. Probá con otras fechas.</p>';
  contenedor.innerHTML = `
    ${detalle}
    <div class="grid grid--three report-totals">
      <div><p class="metric-label">Total ingresos (Monto ingresado)</p><strong>${formatearColones(resumen.totalIngresos)}</strong></div>
      <div><p class="metric-label">Total paga a barberos (Comisiones)</p><strong>${formatearColones(resumen.totalPagaBarberos)}</strong></div>
      <div><p class="metric-label">Paga ya liquidada</p><strong>${formatearColones(resumen.pagaBarberosPagada)}</strong></div>
      <div><p class="metric-label">Paga pendiente</p><strong>${formatearColones(resumen.pagaBarberosPendiente)}</strong></div>
      <div><p class="metric-label">Total egresos (Insumos)</p><strong>${formatearColones(resumen.totalEgresos)}</strong></div>
      <div><p class="metric-label">Ganancia neta del negocio</p><strong>${formatearColones(resumen.gananciaNeta)}</strong></div>
    </div>
  `;
}

export async function generarPDFFinanciero(transacciones, resumen, { desde, hasta } = {}) {
  const pdf = new jsPDF({ orientation: "landscape" });
  pdf.addFileToVFS("Roboto-Variable.ttf", await cargarFuentePdf());
  pdf.addFont("Roboto-Variable.ttf", "Roboto", "normal");
  pdf.addFont("Roboto-Variable.ttf", "Roboto", "bold");
  pdf.setFont("Roboto");
  const periodo = (fecha) => fecha ? formatearFechaCR(`${fecha}T00:00:00-06:00`) : null;
  pdf.setFontSize(18);
  pdf.text("Barbería ITI-621 · Costa Rica", 14, 18);
  pdf.setFontSize(11);
  pdf.text("Reporte financiero y planilla", 14, 26);
  pdf.text(`Período: ${periodo(desde) || "Desde el inicio"} — ${periodo(hasta) || "Hoy"}`, 14, 33);
  autoTable(pdf, {
    startY: 40,
    head: [["Día", "Tipo", "Detalle", "Barbero", "Estado", "Monto Total (CRC)", "Paga Barbero (CRC)", "Ganancia Local (CRC)"]],
    body: transacciones.map((item) => [
      formatearFechaCR(item.fecha),
      item.tipo === "ingreso" ? "Ingreso" : "Egreso",
      obtenerDetalleAtencion(item),
      item.barberoNombre || "—",
      `${item.estado === "completada" ? "Completada" : item.estado === "pendiente" ? "Pendiente" : "Anulada"} · ${estadoDePago(item)}`,
      formatearCRC(totalDe(item)),
      formatearCRC(pagaDe(item)),
      formatearCRC(gananciaDe(item))
    ]),
    styles: { font: "Roboto", fontSize: 8 },
    headStyles: { fillColor: [34, 45, 54] }
  });

  let payrollTitleY = (pdf.lastAutoTable?.finalY || 45) + 8;
  if (payrollTitleY + 18 > pdf.internal.pageSize.getHeight() - 12) {
    pdf.addPage();
    payrollTitleY = 20;
  }
  pdf.setFontSize(11);
  pdf.text("Resumen de Planilla por Barbero", 14, payrollTitleY);
  autoTable(pdf, {
    startY: payrollTitleY + 3,
    head: [["Barbero", "Cant. Servicios", "Total Generado (CRC)", "Paga Pendiente (CRC)", "Paga Liquidada (CRC)"]],
    body: resumirPlanillaPorBarbero(transacciones).map((barbero) => [
      barbero.nombre,
      String(barbero.cantidadServicios),
      formatearCRC(barbero.totalGenerado),
      formatearCRC(barbero.pagoPendiente),
      formatearCRC(barbero.pagoPagado)
    ]),
    styles: { font: "Roboto", fontSize: 8 },
    headStyles: { fillColor: [34, 45, 54] }
  });

  let summaryY = (pdf.lastAutoTable?.finalY || payrollTitleY + 8) + 10;
  if (summaryY + 32 > pdf.internal.pageSize.getHeight() - 12) {
    pdf.addPage();
    summaryY = 20;
  }
  pdf.setFontSize(11);
  pdf.text(`Total ingresos (Monto ingresado): ${formatearCRC(resumen.totalIngresos)}`, 14, summaryY);
  pdf.text(`Total paga a barberos (Comisiones): ${formatearCRC(resumen.totalPagaBarberos)}`, 14, summaryY + 7);
  pdf.text(`Paga liquidada: ${formatearCRC(resumen.pagaBarberosPagada)}  ·  Paga pendiente: ${formatearCRC(resumen.pagaBarberosPendiente)}`, 14, summaryY + 14);
  pdf.text(`Total egresos (Insumos): ${formatearCRC(resumen.totalEgresos)}`, 14, summaryY + 21);
  pdf.text(`Ganancia neta del negocio: ${formatearCRC(resumen.gananciaNeta)}`, 14, summaryY + 28);
  pdf.save("reporte-financiero-barberia.pdf");
}