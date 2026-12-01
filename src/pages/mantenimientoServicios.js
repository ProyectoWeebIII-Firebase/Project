import { protegerPagina, mostrarMensaje } from "../guards/authGuard.js";
import {
  actualizarServicio,
  consultarServiciosActivosPorRangoPrecio,
  consultarServiciosPorCategoria,
  crearServicio,
  eliminarServicio,
  obtenerServicios
} from "../services/serviciosService.js";
import { logout } from "../services/authService.js";
import { escaparHtml as escapeHtml, formatearColones } from "../utils/formatters.js";

const alert = document.querySelector("[data-alert]");
const form = document.querySelector("#service-form");
const list = document.querySelector("#services-list");
let servicios = [];

document.querySelector("[data-logout]").addEventListener("click", logout);

function renderizar(items = servicios) {
  if (!items.length) {
    list.innerHTML = servicios.length
      ? '<p class="empty-state">No encontramos servicios para esa consulta.</p>'
      : '<p class="empty-state">El catálogo está vacío. Agregá los servicios y precios propios de tu barbería.</p>';
    return;
  }
  list.innerHTML = `<table><thead><tr><th>Servicio / combo</th><th>Categoría</th><th>Precio</th><th>Duración</th><th>Publicación en caja</th><th>Opciones</th></tr></thead><tbody>
    ${items.map((servicio) => `<tr>
      <td><strong>${escapeHtml(servicio.nombre)}</strong>${servicio.descripcion ? `<br><span class="metric-label">${escapeHtml(servicio.descripcion)}</span>` : ""}</td>
      <td>${escapeHtml(servicio.categoria || "General")}</td>
      <td>${formatearColones(servicio.precio)}</td>
      <td>${escapeHtml(servicio.duracionMin)} min</td>
      <td><span class="badge ${servicio.estado === "activo" ? "" : "badge--warning"}">${servicio.estado === "activo" ? "Publicado" : "Oculto"}</span></td>
      <td><div class="table-actions">
        <button class="button button--secondary button--small" type="button" data-service-action="edit" data-id="${escapeHtml(servicio.id)}">Editar</button>
        <button class="button button--secondary button--small" type="button" data-service-action="toggle" data-id="${escapeHtml(servicio.id)}">${servicio.estado === "activo" ? "Ocultar de caja" : "Publicar en caja"}</button>
        <button class="button button--danger button--small" type="button" data-service-action="delete" data-id="${escapeHtml(servicio.id)}">Eliminar</button>
      </div></td>
    </tr>`).join("")}
  </tbody></table>`;
}

async function cargar() {
  servicios = await obtenerServicios();
  renderizar();
}

function limpiarFormulario() {
  form.reset();
  form.elements.id.value = "";
  document.querySelector("#service-duration").value = "30";
  document.querySelector("#cancel-edit").hidden = true;
}

document.querySelector("#cancel-edit").addEventListener("click", limpiarFormulario);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  const id = values.id;
  delete values.id;
  try {
    if (id) await actualizarServicio(id, values);
    else await crearServicio(values);
    limpiarFormulario();
    mostrarMensaje(alert, id ? "¡Listo! El servicio quedó actualizado." : "¡Listo! El servicio ya aparece en tu catálogo.", "success");
    await cargar();
  } catch (error) {
    mostrarMensaje(alert, error);
  }
});

document.querySelector("#category-filter").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const category = new FormData(event.currentTarget).get("categoria").trim();
    renderizar(await consultarServiciosPorCategoria(category));
  } catch (error) {
    mostrarMensaje(alert, error);
  }
});

document.querySelector("#price-filter").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const values = Object.fromEntries(new FormData(event.currentTarget));
    renderizar(await consultarServiciosActivosPorRangoPrecio(values.precioMin, values.precioMax));
  } catch (error) {
    mostrarMensaje(alert, error);
  }
});

document.querySelector("#clear-filter").addEventListener("click", () => renderizar());

list.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-service-action]");
  if (!button) return;
  const servicio = servicios.find((item) => item.id === button.dataset.id);
  if (!servicio) return;

  try {
    if (button.dataset.serviceAction === "edit") {
      Object.entries(servicio).forEach(([key, value]) => {
        if (form.elements[key]) form.elements[key].value = value ?? "";
      });
      document.querySelector("#cancel-edit").hidden = false;
      form.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (button.dataset.serviceAction === "toggle") {
      const estado = servicio.estado === "activo" ? "inactivo" : "activo";
      await actualizarServicio(servicio.id, { ...servicio, estado });
      mostrarMensaje(alert, estado === "activo" ? "¡Listo! El servicio ya está publicado en caja." : "El servicio quedó oculto de caja.", "success");
      await cargar();
      return;
    }
    if (button.dataset.serviceAction === "delete" && window.confirm(`¿Querés eliminar “${servicio.nombre}” del catálogo?`)) {
      await eliminarServicio(servicio.id);
      mostrarMensaje(alert, "¡Listo! El servicio se eliminó del catálogo.", "success");
      await cargar();
    }
  } catch (error) {
    mostrarMensaje(alert, error);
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
