import { jsPDF } from "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
import "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.27/jspdf.plugin.autotable.min.js";

/**
 * Motor de generación de PDFs para el panel de barbería
 * Usa jsPDF + jsPDF-AutoTable
 */

export class PdfGenerator {
  constructor() {
    this.doc = null;
  }

  /**
   * Inicializa un nuevo documento PDF
   */
  iniciarPDF(orientacion = "p", unidad = "mm", formato = "a4") {
    this.doc = new jsPDF(orientacion, unidad, formato);
    return this.doc;
  }

  /**
   * Agrega un título al documento
   */
  agregarTitulo(texto, x = 15, y = 20, tamaño = 16) {
    this.doc.setFontSize(tamaño);
    this.doc.setFont(undefined, "bold");
    this.doc.text(texto, x, y);
    this.doc.setFont(undefined, "normal");
  }

  /**
   * Agrega un subtítulo
   */
  agregarSubtitulo(texto, x = 15, y, tamaño = 12) {
    this.doc.setFontSize(tamaño);
    this.doc.setFont(undefined, "bold");
    this.doc.text(texto, x, y);
    this.doc.setFont(undefined, "normal");
  }

  /**
   * Agrega una tabla con datos
   */
  agregarTabla(cabecera, datos, opciones = {}) {
    const config = {
      head: [cabecera],
      body: datos,
      startY: opciones.startY || 30,
      margin: { left: 15, right: 15 },
      theme: "striped",
      headStyles: { fillColor: [41, 128, 185] },
      alternateRowStyles: { fillColor: [240, 240, 240] },
      ...opciones
    };
    this.doc.autoTable(config);
  }

  /**
   * Agrega texto simple
   */
  agregarTexto(texto, x, y, tamaño = 10, color = [0, 0, 0]) {
    this.doc.setFontSize(tamaño);
    this.doc.setTextColor(...color);
    this.doc.text(texto, x, y);
    this.doc.setTextColor(0, 0, 0);
  }

  /**
   * Agrega una alerta/mensaje destacado
   */
  agregarAlerta(texto, x = 15, y, color = [231, 76, 60]) {
    this.doc.setFillColor(...color);
    this.doc.setTextColor(255, 255, 255);
    this.doc.rect(x, y - 6, this.doc.internal.pageSize.getWidth() - 30, 8, "F");
    this.doc.setFontSize(10);
    this.doc.text(texto, x + 5, y);
    this.doc.setTextColor(0, 0, 0);
  }

  /**
   * Guarda el PDF con un nombre de archivo
   */
  guardar(nombreArchivo) {
    if (!this.doc) throw new Error("No se ha inicializado el PDF");
    this.doc.save(nombreArchivo);
  }

  /**
   * Devuelve el PDF como blob (para descarga o vista previa)
   */
  obtenerBlob() {
    if (!this.doc) throw new Error("No se ha inicializado el PDF");
    return this.doc.output("blob");
  }

  /**
   * Devuelve el PDF como data URL (para mostrar en iframe o ventana nueva)
   */
  obtenerDataUrl() {
    if (!this.doc) throw new Error("No se ha inicializado el PDF");
    return this.doc.output("dataurlstring");
  }
}

/**
 * Crea una instancia lista para usar
 */
export function crearPdf() {
  const pdf = new PdfGenerator();
  pdf.iniciarPDF();
  return pdf;
}
