import {
  loginConCorreo,
  loginConGoogle,
  registrarConCorreo
} from "../services/authService.js";
import { mostrarMensaje } from "../guards/authGuard.js";
import { inicializarTilt3d } from "../utils/tilt3d.js";

const alert = document.querySelector("[data-alert]");
const loginForm = document.querySelector("#login-form");
const registerForm = document.querySelector("#register-form");
const switchButton = document.querySelector("#switch-form");
let registering = false;

inicializarTilt3d();

switchButton.addEventListener("click", () => {
  registering = !registering;
  loginForm.hidden = registering;
  registerForm.hidden = !registering;
  document.querySelector("#form-title").textContent = registering ? "Creá tu cuenta" : "Entrá a tu cuenta";
  document.querySelector("#form-description").textContent = registering
    ? "Esta cuenta tendrá acceso administrativo. Los barberos no necesitan correo ni iniciar sesión."
    : "Entrá con la cuenta administrativa del Dueño / Jefe para operar la barbería.";
  document.querySelector("#switch-copy").textContent = registering ? "¿Ya tenés cuenta?" : "¿Primera vez por acá?";
  switchButton.textContent = registering ? "Entrar a mi cuenta" : "Crear una cuenta";
  alert.hidden = true;
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(loginForm));
  try {
    await loginConCorreo(data);
    window.location.replace("/src/pages/dashboard.html");
  } catch (error) {
    mostrarMensaje(alert, error.message);
  }
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(registerForm));
  const submitButton = registerForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = "Creando cuenta…";
  try {
    await registrarConCorreo(data);
    mostrarMensaje(
      alert,
      "¡Pura vida! Tu cuenta se creó correctamente. Ya te estamos llevando al panel.",
      "success"
    );
    submitButton.textContent = "¡Cuenta creada!";
    window.setTimeout(() => {
      window.location.replace("/src/pages/dashboard.html");
    }, 2000);
  } catch (error) {
    submitButton.disabled = false;
    submitButton.textContent = "Crear mi cuenta";
    mostrarMensaje(alert, error.message);
  }
});

document.querySelector("#google-login").addEventListener("click", async () => {
  try {
    await loginConGoogle();
    window.location.replace("/src/pages/dashboard.html");
  } catch (error) {
    mostrarMensaje(alert, error.message);
  }
});
