import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { protegerPagina, mostrarMensaje } from "../guards/authGuard.js";
import { logout } from "../services/authService.js";
import {
  actualizarProveedor,
  consultarProveedoresPorCategoria,
  consultarProveedoresPorEstado,
  crearProveedor,
  eliminarProveedor,
  obtenerProveedores
} from "../services/proveedoresService.js";
import { escaparHtml as escapeHtml, formatearFechaCR } from "../utils/formatters.js";
import { inicializarTilt3d } from "../utils/tilt3d.js";

const alert = document.querySelector("[data-alert]");
const form = document.querySelector("#provider-form");
const list = document.querySelector("#providers-list");
const exportBtn = document.querySelector("#export-providers-pdf");

let proveedores = [];
let vistaActual = [];
let fuentePdfPromise;

document.querySelector("[data-logout]").addEventListener("click", logout);
inicializarTilt3d();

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

function actualizarMetricas() {
  const total = proveedores.length;
  const activos = proveedores.filter((item) => item.estado === "activo").length;
  document.querySelector("#providers-total").textContent = String(total);
  document.querySelector("#providers-active").textContent = String(activos);
  document.querySelector("#providers-inactive").textContent = String(total - activos);
}

function renderizar(items = proveedores) {
  vistaActual = items;
  if (!items.length) {
    list.innerHTML = proveedores.length
      ? '<p class="empty-state">No encontramos proveedores para esa consulta.</p>'
      : '<p class="empty-state">Todavía no hay proveedores registrados. Agregá el primero con el formulario superior.</p>';
    return;
  }

  list.innerHTML = `<table>
    <thead>
      <tr>
        <th>Proveedor</th>
        <th>Contacto</th>
        <th>Teléfono / Correo</th>
        <th>Categoría</th>
        <th>Estado</th>
        <th>Opciones</th>
      </tr>
    </thead>
    <tbody>
      ${items.map((proveedor) => `<tr>
        <td>
          <strong>${escapeHtml(proveedor.nombre)}</strong>
          ${proveedor.direccion ? `<br><span class="metric-label">${escapeHtml(proveedor.direccion)}</span>` : ""}
        </td>
        <td>${escapeHtml(proveedor.contacto || "—")}</td>
        <td>
          ${escapeHtml(proveedor.telefono || "—")}
          ${proveedor.correo ? `<br><span class="metric-label">${escapeHtml(proveedor.correo)}</span>` : ""}
        </td>
        <td>${escapeHtml(proveedor.categoria || "General")}</td>
        <td><span class="badge ${proveedor.estado === "activo" ? "" : "badge--warning"}">${proveedor.estado === "activo" ? "Activo" : "Inactivo"}</span></td>
        <td>
          <div class="table-actions">
            <button class="button button--secondary button--small" type="button" data-provider-action="edit" data-id="${escapeHtml(proveedor.id)}">Editar</button>
            <button class="button button--secondary button--small" type="button" data-provider-action="toggle" data-id="${escapeHtml(proveedor.id)}">${proveedor.estado === "activo" ? "Desactivar" : "Activar"}</button>
            <button class="button button--danger button--small" type="button" data-provider-action="delete" data-id="${escapeHtml(proveedor.id)}">Eliminar</button>
          </div>
        </td>
      </tr>`).join("")}
    </tbody>
  </table>`;
}

async function cargar() {
  proveedores = await obtenerProveedores();
  actualizarMetricas();
  renderizar(proveedores);
}

function limpiarFormulario() {
  form.reset();
  form.elements.id.value = "";
  form.elements.categoria.value = "General";
  form.elements.estado.value = "activo";
  document.querySelector("#cancel-edit").hidden = true;
}

document.querySelector("#cancel-edit").addEventListener("click", limpiarFormulario);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  const id = values.id;
  delete values.id;
  try {
    if (id) await actualizarProveedor(id, values);
    else await crearProveedor(values);
    limpiarFormulario();
    mostrarMensaje(
      alert,
      id ? "¡Listo! El proveedor quedó actualizado." : "¡Listo! El proveedor ya aparece en tu directorio.",
      "success"
    );
    await cargar();
  } catch (error) {
    mostrarMensaje(alert, error);
  }
});

document.querySelector("#category-filter").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const categoria = new FormData(event.currentTarget).get("categoria");
    renderizar(await consultarProveedoresPorCategoria(categoria));
  } catch (error) {
    mostrarMensaje(alert, error);
  }
});

document.querySelector("#state-filter").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const estado = new FormData(event.currentTarget).get("estado");
    renderizar(await consultarProveedoresPorEstado(estado));
  } catch (error) {
    mostrarMensaje(alert, error);
  }
});

document.querySelector("#clear-filter").addEventListener("click", () => renderizar(proveedores));

list.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-provider-action]");
  if (!button) return;
  const proveedor = proveedores.find((item) => item.id === button.dataset.id);
  if (!proveedor) return;

  try {
    if (button.dataset.providerAction === "edit") {
      Object.entries(proveedor).forEach(([key, value]) => {
        if (form.elements[key]) form.elements[key].value = value ?? "";
      });
      document.querySelector("#cancel-edit").hidden = false;
      form.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    if (button.dataset.providerAction === "toggle") {
      const estado = proveedor.estado === "activo" ? "inactivo" : "activo";
      await actualizarProveedor(proveedor.id, { ...proveedor, estado });
      mostrarMensaje(
        alert,
        estado === "activo" ? "El proveedor quedó activo." : "El proveedor quedó marcado como inactivo.",
        "success"
      );
      await cargar();
      return;
    }

    if (
      button.dataset.providerAction === "delete"
      && window.confirm(`¿Querés eliminar al proveedor “${proveedor.nombre}”?`)
    ) {
      await eliminarProveedor(proveedor.id);
      mostrarMensaje(alert, "¡Listo! El proveedor se eliminó del directorio.", "success");
      await cargar();
    }
  } catch (error) {
    mostrarMensaje(alert, error);
  }
});

exportBtn.addEventListener("click", async () => {
  exportBtn.disabled = true;
  exportBtn.textContent = "Generando PDF…";
  try {
    const pdf = new jsPDF({ orientation: "landscape" });
    pdf.addFileToVFS("Roboto-Variable.ttf", await cargarFuentePdf());
    pdf.addFont("Roboto-Variable.ttf", "Roboto", "normal");
    pdf.addFont("Roboto-Variable.ttf", "Roboto", "bold");
    pdf.setFont("Roboto");
    pdf.setFontSize(18);
    pdf.text("Barbería ITI-621 · Costa Rica", 14, 18);
    pdf.setFontSize(11);
    pdf.text("Reporte de Proveedores", 14, 25);
    pdf.text(`Generado: ${formatearFechaCR(new Date(), true)} · Registros: ${vistaActual.length}`, 14, 32);

    autoTable(pdf, {
      startY: 38,
      head: [["Proveedor", "Contacto", "Teléfono", "Correo", "Categoría", "Estado", "Dirección"]],
      body: vistaActual.map((p) => [
        p.nombre || "—",
        p.contacto || "—",
        p.telefono || "—",
        p.correo || "—",
        p.categoria || "General",
        p.estado === "activo" ? "Activo" : "Inactivo",
        p.direccion || "—"
      ]),
      styles: { font: "Roboto", fontSize: 8 },
      headStyles: { fillColor: [34, 45, 54] }
    });

    pdf.save("reporte-proveedores-barberia.pdf");
    mostrarMensaje(alert, "¡Listo! El reporte de proveedores se descargó en PDF.", "success");
  } catch (error) {
    mostrarMensaje(alert, error);
  } finally {
    exportBtn.disabled = false;
    exportBtn.textContent = "Descargar reporte PDF";
  }
});

async function iniciar() {
  const session = await protegerPagina();
  if (!session) return;
  try {
    await cargar();
  } catch (error) {
    mostrarMensaje(alert, error);
  }
}

iniciar().catch((error) => mostrarMensaje(alert, error));
