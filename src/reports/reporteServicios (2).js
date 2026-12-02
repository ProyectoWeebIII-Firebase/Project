import {
  listarMateriales
} from "../services/materialesService (2).js";
import {
  listarBarberos
} from "../services/barberosService (2).js";
import { obtenerServicios } from "../../services/serviciosService.js";
import { crearPdf } from "./pdfGenerator (2).js";

/**
 * Reporte de catálogo de servicios y desempeño por barbero
 * Exportación a PDF
 * Integra servicios del Integrante 1 con barberos del Integrante 2
 */

export class ReporteServicios {
  constructor() {
    this.servicios = [];
    this.barberos = [];
  }

  /**
   * Carga servicios (Integrante 1) y barberos (Integrante 2) desde Firestore
   */
  async cargarDatos() {
    this.servicios = await obtenerServicios();
    this.barberos = await listarBarberos();
    return { servicios: this.servicios, barberos: this.barberos };
  }

  /**
   * Renderiza el catálogo de servicios en el DOM
   */
  renderizarCatalogo(containerId, servicios) {
    const container = document.getElementById(containerId);
    if (!container) return;

    let html = `
      <div class="reporte-header">
        <h2>Catálogo de Servicios y Cortes</h2>
      </div>
      <table>
        <thead>
          <tr>
            <th>Servicio</th>
            <th>Categoría</th>
            <th>Precio</th>
            <th>Duración</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
    `;

    servicios.forEach(s => {
      html += `
        <tr>
          <td>${s.nombre || "Sin nombre"}</td>
          <td>${s.categoria || "General"}</td>
          <td>$${parseFloat(s.precio || 0).toFixed(2)}</td>
          <td>${s.duracion || "N/A"} min</td>
          <td><span class="badge ${s.estado === "Activo" ? "normal" : "inactivo"}">${s.estado || "Inactivo"}</span></td>
        </tr>
      `;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;
  }

  /**
   * Renderiza desempeño por barbero en el DOM
   */
  renderizarDesempeñoBarberos(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    let html = `
      <div class="reporte-header">
        <h2>Desempeño por Barbero</h2>
      </div>
      <table>
        <thead>
          <tr>
            <th>Barbero</th>
            <th>Comisión</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
    `;

    this.barberos.forEach(b => {
      html += `
        <tr>
          <td>${b.nombre} ${b.apellido}</td>
          <td>${parseFloat(b.comision || 0).toFixed(2)}%</td>
          <td><span class="badge ${b.estado === "Activo" ? "normal" : "inactivo"}">${b.estado}</span></td>
        </tr>
      `;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;
  }

  /**
   * Exporta reporte de catálogo y desempeño a PDF
   */
  async exportarPDF(servicios) {
    const pdf = crearPdf();
    pdf.agregarTitulo("CATÁLOGO DE SERVICIOS Y DESEMPEÑO POR BARBERO", 15, 20);
    pdf.agregarTexto(`Generado: ${new Date().toLocaleDateString()}`, 15, 30);

    // Catálogo de servicios
    pdf.agregarSubtitulo("Catálogo de Servicios", 15, 45);
    const datosServicios = servicios.map(s => [
      s.nombre || "Sin nombre",
      s.categoria || "General",
      `$${parseFloat(s.precio || 0).toFixed(2)}`,
      `${s.duracion || "N/A"}`,
      s.estado || "Inactivo"
    ]);
    pdf.agregarTabla(
      ["Servicio", "Categoría", "Precio", "Duración (min)", "Estado"],
      datosServicios,
      { startY: 50 }
    );

    // Desempeño por barbero
    const yBarberos = servicios.length > 0 ? 90 + servicios.length * 10 : 90;
    pdf.agregarSubtitulo("Desempeño por Barbero", 15, yBarberos);
    const datosBarberos = this.barberos.map(b => [
      `${b.nombre} ${b.apellido}`,
      `${parseFloat(b.comision || 0).toFixed(2)}%`,
      b.estado || "Inactivo"
    ]);
    pdf.agregarTabla(
      ["Barbero", "Comisión", "Estado"],
      datosBarberos,
      { startY: yBarberos + 5 }
    );

    pdf.guardar("Catalogo_Servicios_Barberos.pdf");
  }
}

export default ReporteServicios;
