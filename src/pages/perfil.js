import { protegerPagina, mostrarMensaje } from "../guards/authGuard.js";
import {
  actualizarPerfilUsuario,
  logout,
  obtenerPerfilUsuario,
  subirFotoPerfil
} from "../services/authService.js";
import {
  crearNotificacion,
  eliminarNotificacion,
  marcarNotificacionLeida,
  marcarTodasNotificacionesLeidas,
  suscribirNotificaciones
} from "../services/notificacionesService.js";
import { escaparHtml as escapeHtml, formatearFechaCR } from "../utils/formatters.js";

const alert = document.querySelector("[data-alert]");
const profileForm = document.querySelector("#profile-form");
const photoInput = document.querySelector("#profile-photo-file");
const previewPhoto = document.querySelector("#profile-preview-photo");
const previewInitial = document.querySelector("#profile-preview-initial");
const saveProfileBtn = document.querySelector("#save-profile-btn");

const notificationsList = document.querySelector("#notifications-list");
const notificationsFilter = document.querySelector("#notifications-filter");
const unreadBadge = document.querySelector("#notifications-unread-badge");
const noticeForm = document.querySelector("#notice-form");

let currentUser = null;
let currentProfile = null;
let allNotifications = [];
let unsubscribeNotifications = null;

document.querySelector("[data-logout]").addEventListener("click", logout);

function actualizarAvatarVisual(nombre, fotoUrl) {
  const inicial = Array.from(String(nombre || "D").trim())[0]?.toLocaleUpperCase("es-CR") || "D";
  previewInitial.textContent = inicial;
  if (fotoUrl) {
    previewPhoto.onerror = () => {
      previewPhoto.hidden = true;
      previewInitial.hidden = false;
    };
    previewPhoto.src = fotoUrl;
    previewPhoto.hidden = false;
    previewInitial.hidden = true;
  } else {
    previewPhoto.removeAttribute("src");
    previewPhoto.hidden = true;
    previewInitial.hidden = false;
  }

  document.querySelectorAll("[data-user-name]").forEach((element) => {
    element.textContent = nombre;
  });
  const sidebarPhoto = document.querySelector("[data-user-photo]");
  const sidebarInitial = document.querySelector("[data-user-initial]");
  if (sidebarInitial) {
    sidebarInitial.textContent = inicial;
    sidebarInitial.hidden = Boolean(fotoUrl);
  }
  if (sidebarPhoto) {
    sidebarPhoto.hidden = !fotoUrl;
    if (fotoUrl) sidebarPhoto.src = fotoUrl;
    else sidebarPhoto.removeAttribute("src");
  }
}

function cargarFormularioPerfil(user, perfil) {
  const nombre = perfil?.nombre || user.displayName || user.email || "Dueño / Jefe";
  const fotoUrl = String(perfil?.fotoUrl || user.photoURL || "").trim();
  document.querySelector("#profile-summary-name").textContent = nombre;
  document.querySelector("#profile-summary-email").textContent = perfil?.email || user.email || "—";
  document.querySelector("#profile-summary-role").textContent = perfil?.rol || "admin";

  profileForm.elements.nombre.value = nombre;
  profileForm.elements.telefono.value = perfil?.telefono || "";
  profileForm.elements.sucursal.value = perfil?.sucursal || "";
  profileForm.elements.notas.value = perfil?.notas || "";
  actualizarAvatarVisual(nombre, fotoUrl);
}

function renderizarNotificaciones() {
  const soloNoLeidas = notificationsFilter.value === "unread";
  const sinLeer = allNotifications.filter((item) => !item.leida).length;
  unreadBadge.textContent = `${sinLeer} sin leer`;
  unreadBadge.className = `badge ${sinLeer > 0 ? "badge--warning" : ""}`;

  const visibles = soloNoLeidas
    ? allNotifications.filter((item) => !item.leida)
    : allNotifications;

  if (!visibles.length) {
    notificationsList.innerHTML = soloNoLeidas
      ? '<p class="empty-state">No tenés notificaciones pendientes por leer.</p>'
      : '<p class="empty-state">Todavía no hay notificaciones registradas.</p>';
    return;
  }

  notificationsList.innerHTML = visibles.map((item) => {
    const fechaTexto = item.fecha ? formatearFechaCR(item.fecha, true) : "Recién creada";
    const esStockBajo = item.tipo === "stock_bajo";
    return `<article class="notification-item ${item.leida ? "" : "notification-item--unread"}">
      <div class="notification-item__header">
        <div>
          <span class="badge ${esStockBajo ? "badge--warning" : ""}">${esStockBajo ? "Stock bajo" : "Sistema"}</span>
          <strong>${escapeHtml(item.titulo || "Aviso")}</strong>
        </div>
        <small class="metric-label">${escapeHtml(fechaTexto)}</small>
      </div>
      <p class="notification-item__body">${escapeHtml(item.mensaje || "")}</p>
      <div class="table-actions">
        <button class="button button--secondary button--small" type="button" data-notification-action="toggle" data-id="${escapeHtml(item.id)}" data-read="${item.leida ? "true" : "false"}">
          ${item.leida ? "Marcar no leída" : "Marcar leída"}
        </button>
        <button class="button button--danger button--small" type="button" data-notification-action="delete" data-id="${escapeHtml(item.id)}">
          Eliminar
        </button>
      </div>
    </article>`;
  }).join("");
}

photoInput.addEventListener("change", () => {
  const file = photoInput.files?.[0];
  if (!file) return;
  const objectUrl = URL.createObjectURL(file);
  previewPhoto.src = objectUrl;
  previewPhoto.hidden = false;
  previewInitial.hidden = true;
});

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser) return;
  saveProfileBtn.disabled = true;
  saveProfileBtn.textContent = "Guardando…";

  try {
    const formData = new FormData(profileForm);
    const file = photoInput.files?.[0];
    let fotoUrl = String(currentProfile?.fotoUrl || currentUser.photoURL || "").trim();
    if (file) {
      fotoUrl = await subirFotoPerfil(currentUser.uid, file);
    }

    await actualizarPerfilUsuario(currentUser.uid, {
      nombre: formData.get("nombre"),
      telefono: formData.get("telefono"),
      sucursal: formData.get("sucursal"),
      notas: formData.get("notas"),
      fotoUrl
    });

    currentProfile = await obtenerPerfilUsuario(currentUser.uid);
    photoInput.value = "";
    cargarFormularioPerfil(currentUser, currentProfile);
    mostrarMensaje(alert, "¡Pura vida! Tu perfil y foto quedaron actualizados.", "success");
  } catch (error) {
    mostrarMensaje(alert, error);
  } finally {
    saveProfileBtn.disabled = false;
    saveProfileBtn.textContent = "Guardar cambios";
  }
});

notificationsFilter.addEventListener("change", renderizarNotificaciones);

document.querySelector("#mark-all-read").addEventListener("click", async () => {
  try {
    const actualizadas = await marcarTodasNotificacionesLeidas();
    mostrarMensaje(
      alert,
      actualizadas ? `Se marcaron ${actualizadas} notificaciones como leídas.` : "No había notificaciones pendientes.",
      "success"
    );
  } catch (error) {
    mostrarMensaje(alert, error);
  }
});

noticeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(noticeForm));
  try {
    await crearNotificacion({
      tipo: "sistema",
      titulo: data.titulo,
      mensaje: data.mensaje
    });
    noticeForm.reset();
    mostrarMensaje(alert, "Notificación creada en Firestore.", "success");
  } catch (error) {
    mostrarMensaje(alert, error);
  }
});

notificationsList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-notification-action]");
  if (!button) return;
  const { id, notificationAction, read } = button.dataset;
  try {
    if (notificationAction === "toggle") {
      await marcarNotificacionLeida(id, read !== "true");
    } else if (notificationAction === "delete") {
      await eliminarNotificacion(id);
    }
  } catch (error) {
    mostrarMensaje(alert, error);
  }
});

async function iniciar() {
  const session = await protegerPagina();
  if (!session) return;
  currentUser = session.user;
  currentProfile = session.perfil;
  cargarFormularioPerfil(currentUser, currentProfile);

  unsubscribeNotifications = suscribirNotificaciones(
    (lista) => {
      allNotifications = lista;
      renderizarNotificaciones();
    },
    { onError: (error) => mostrarMensaje(alert, error) }
  );
}

window.addEventListener("beforeunload", () => {
  if (unsubscribeNotifications) unsubscribeNotifications();
});

iniciar().catch((error) => mostrarMensaje(alert, error));
