import { protegerPagina, mostrarMensaje } from "../guards/authGuard.js";
import { logout } from "../services/authService.js";
import { inicializarTilt3d } from "../utils/tilt3d.js";

const alert = document.querySelector("[data-alert]");

document.querySelector("[data-logout]").addEventListener("click", logout);
inicializarTilt3d();

protegerPagina().catch((error) => mostrarMensaje(alert, error));
