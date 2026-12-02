import {
  listarMateriales,
  suscribirStockBajo
} from "../services/materialesService (2).js";
import { crearPdf } from "./pdfGenerator (2).js";

/**
 * Reporte de inventario de materiales con alertas de stock crítico
 * Exportación a PDF
 */

export class ReporteMateriales {
  constructor() {
    this.materiales = [];
    this.stockBajo = [];
  }

  /**
   * Carga todos los materiales desde Firestore
   */
  async cargarMateriales() {
    this.materiales = await listarMateriales();
    return this.materiales;
  }

  /**
   * Obtiene materiales con stock bajo o crítico
   */
  obtenerStockCritico() {
    return this.materiales.filter(m => m.stockActual <= m.stockMinimo);
  }

  /**
   * Obtiene materiales con stock normal
   */
  obtenerStockNormal() {
    return this.materiales.filter(m => m.stockActual > m.stockMinimo);
  }

  /**
   * Renderiza la tabla de materiales en el DOM
   */
  renderizarTabla(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const stockCritico = this.obtenerStockCritico();
    const stockNormal = this.obtenerStockNormal();

    let html = `
      <div class="reporte-header">
        <h2>Inventario de Materiales e Insumos</h2>
        <div class="resumen">
          <div class="tarjeta total">
            <span class="numero">${this.materiales.length}</span>
            <span class="label">Total Materiales</span>
          </div>
          <div class="tarjeta crítico">
            <span class="numero">${stockCritico.length}</span>
            <span class="label">Stock Crítico</span>
          </div>
          <div class="tarjeta normal">
            <span class="numero">${stockNormal.length}</span>
            <span class="label">Stock Normal</span>
          </div>
        </div>
      </div>
    `;

    // Sección stock crítico
    if (stockCritico.length > 0) {
      html += `
        <div class="seccion-alerta">
          <h3>⚠️ Insumos en Stock Crítico</h3>
          <table>
            <thead>
              <tr>
                <th>Material</th>
                <th>Categoría</th>
                <th>Stock Actual</th>
                <th>Stock Mínimo</th>
                <th>Unidad</th>
                <th>Costo Unit.</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
      `;
      stockCritico.forEach(m => {
        html += `
          <tr class="fila-critica">
            <td>${m.nombre}</td>
            <td>${m.categoria}</td>
            <td><strong>${m.stockActual}</strong></td>
            <td>${m.stockMinimo}</td>
            <td>${m.unidad}</td>
            <td>$${m.costoUnitario.toFixed(2)}</td>
            <td><span class="badge crítico">Crítico</span></td>
          </tr>
        `;
      });
      html += `</tbody></table></div>`;
    }

    // Sección stock normal
    html += `
      <div class="seccion-normal">
        <h3>📦 Materiales con Stock Normal</h3>
        <table>
          <thead>
            <tr>
              <th>Material</th>
              <th>Categoría</th>
              <th>Stock Actual</th>
              <th>Stock Mínimo</th>
              <th>Unidad</th>
              <th>Costo Unit.</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
    `;
    stockNormal.forEach(m => {
      html += `
        <tr>
          <td>${m.nombre}</td>
          <td>${m.categoria}</td>
          <td>${m.stockActual}</td>
          <td>${m.stockMinimo}</td>
          <td>${m.unidad}</td>
          <td>$${m.costoUnitario.toFixed(2)}</td>
          <td><span class="badge normal">OK</span></td>
        </tr>
      `;
    });
    html += `</tbody></table></div>`;

    container.innerHTML = html;
  }

  /**
   * Exporta el reporte a PDF
   */
  async exportarPDF() {
    const pdf = crearPdf();
    pdf.agregarTitulo("REPORTE DE INVENTARIO - MATERIALES E INSUMOS", 15, 20);
    pdf.agregarTexto(`Generado: ${new Date().toLocaleDateString()}`, 15, 30);

    const stockCritico = this.obtenerStockCritico();
    const stockNormal = this.obtenerStockNormal();

    // Resumen
    pdf.agregarSubtitulo("Resumen", 15, 45);
    pdf.agregarTabla(
      ["Concepto", "Cantidad"],
      [
        ["Total Materiales", this.materiales.length.toString()],
        ["Stock Crítico", stockCritico.length.toString()],
        ["Stock Normal", stockNormal.length.toString()]
      ],
      { startY: 50 }
    );

    // Stock crítico
    if (stockCritico.length > 0) {
      pdf.agregarSubtitulo("Insumos en Stock Crítico", 15, 100);
      const datosCriticos = stockCritico.map(m => [
        m.nombre,
        m.categoria,
        m.stockActual.toString(),
        m.stockMinimo.toString(),
        m.unidad,
        `$${m.costoUnitario.toFixed(2)}`
      ]);
      pdf.agregarTabla(
        ["Material", "Categoría", "Stock Act.", "Stock Mín.", "Unidad", "Costo"],
        datosCriticos,
        { startY: 105 }
      );
    }

    // Stock normal
    const inicioNormal = stockCritico.length > 0 ? 160 : 105;
    pdf.agregarSubtitulo("Materiales con Stock Normal", 15, inicioNormal);
    const datosNormales = stockNormal.map(m => [
      m.nombre,
      m.categoria,
      m.stockActual.toString(),
      m.stockMinimo.toString(),
      m.unidad,
      `$${m.costoUnitario.toFixed(2)}`
    ]);
    pdf.agregarTabla(
      ["Material", "Categoría", "Stock Act.", "Stock Mín.", "Unidad", "Costo"],
      datosNormales,
      { startY: inicioNormal + 5 }
    );

    pdf.guardar("Inventario_Materiales.pdf");
  }

  /**
   * Suscribe alertas automáticas de stock bajo
   */
  suscribirAlertas(callback) {
    return suscribirStockBajo(stockBajo => {
      this.stockBajo = stockBajo;
      callback(stockBajo);
    });
  }
}

export default ReporteMateriales;
