import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "../config/firebase.js";

const mensajesAmables = {
  "auth/invalid-credential": "El correo o la contraseña no coinciden. Revisalos e intentá de nuevo.",
  "auth/user-not-found": "No encontramos una cuenta con ese correo. Revisalo o creá una cuenta.",
  "auth/wrong-password": "La contraseña no coincide. Revisala e intentá de nuevo.",
  "auth/email-already-in-use": "Ese correo ya tiene una cuenta. Probá iniciar sesión.",
  "auth/weak-password": "Usá una contraseña de al menos 6 caracteres.",
  "auth/operation-not-allowed": "Ese método de ingreso todavía no está habilitado. Consultá con la persona encargada.",
  "auth/too-many-requests": "Hubo varios intentos seguidos. Esperá un momento y probá de nuevo.",
  "auth/popup-closed-by-user": "Se cerró la ventana de Google antes de terminar. Podés intentarlo de nuevo.",
  "auth/popup-blocked": "El navegador bloqueó la ventana de Google. Permití las ventanas emergentes e intentá otra vez.",
  "auth/network-request-failed": "No logramos conectar. Revisá tu conexión e intentá otra vez.",
  "firestore/permission-denied": "No tenés permiso para realizar esta acción. Si lo necesitás, consultá con la persona encargada.",
  "storage/unauthorized": "No tenés permiso para acceder a este archivo.",
  "permission-denied": "No tenés permiso para realizar esta acción. Si lo necesitás, consultá con la persona encargada.",
  "unavailable": "El servicio no está disponible por ahora. Revisá tu conexión e intentá de nuevo."
};

export function mensajeAmigable(error) {
  const texto = typeof error === "string" ? error : error?.message || "";
  const codigoError = error?.code || texto.match(/Error \(([^)]+)\)/)?.[1] || "";
  const codigo = codigoError.split("/").pop();
  if (mensajesAmables[codigoError]) return mensajesAmables[codigoError];
  if (mensajesAmables[codigo]) return mensajesAmables[codigo];
  if (/Firebase:|Missing or insufficient permissions/i.test(texto)) {
    return "Uy, no pudimos completar esto. Revisá tu conexión y probá de nuevo.";
  }
  return texto || "Uy, algo salió mal. Intentá de nuevo.";
}

export function mostrarMensaje(elemento, mensaje, tipo = "error") {
  if (!elemento) return;
  elemento.textContent = tipo === "error" ? mensajeAmigable(mensaje) : mensaje;
  elemento.className = `alert alert--${tipo}`;
  elemento.hidden = false;
}

export function inicializarNavegacionPrivada() {
  const sidebar = document.querySelector("#admin-sidebar");
  const toggle = document.querySelector("#sidebar-toggle");
  const backdrop = document.querySelector("#sidebar-backdrop");
  if (!sidebar || !toggle || !backdrop) return;

  const closeButtons = document.querySelectorAll("[data-sidebar-close]");
  const setOpen = (open) => {
    sidebar.classList.toggle("is-open", open);
    sidebar.setAttribute("aria-hidden", String(!open));
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
    backdrop.hidden = !open;
  };
  const updateActiveLink = () => {
    sidebar.querySelectorAll(".sidebar-link").forEach((link) => {
      const target = new URL(link.href);
      const active = target.pathname === window.location.pathname
        && target.hash === window.location.hash;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  };

  toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
  backdrop.addEventListener("click", () => setOpen(false));
  closeButtons.forEach((button) => button.addEventListener("click", () => setOpen(false)));
  sidebar.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setOpen(false)));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
  window.addEventListener("hashchange", updateActiveLink);
  updateActiveLink();
}

export function protegerPagina() {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      unsubscribe();
      if (!user) {
        window.location.replace("/src/pages/login.html");
        resolve(null);
        return;
      }

      try {
        const perfilRef = doc(db, "usuarios", user.uid);
        const snapshot = await getDoc(perfilRef);
        const perfil = snapshot.exists()
          ? snapshot.data()
          : {
            uid: user.uid,
            nombre: user.displayName || user.email || "Dueño / Jefe",
            email: user.email || "",
            rol: "admin",
            fotoUrl: user.photoURL || "",
            fechaCreacion: serverTimestamp()
          };
        if (!snapshot.exists()) await setDoc(perfilRef, perfil);
        if (perfil.rol !== "admin") {
          await signOut(auth);
          mostrarMensaje(document.querySelector("[data-alert]"), "Este panel es solo para el Dueño / Jefe. Pedile a la persona encargada una cuenta administrativa.");
          window.setTimeout(() => {
            window.location.replace("/src/pages/login.html");
          }, 1200);
          resolve(null);
          return;
        }

        const nombreUsuario = perfil.nombre || user.displayName || user.email || "Dueño / Jefe";
        document.querySelectorAll("[data-user-name]").forEach((element) => {
          element.textContent = nombreUsuario;
        });
        const photo = document.querySelector("[data-user-photo]");
        const avatar = document.querySelector("[data-user-initial]");
        const photoUrl = String(perfil.fotoUrl || user.photoURL || "").trim();
        if (avatar) {
          avatar.textContent = Array.from(nombreUsuario.trim())[0]?.toLocaleUpperCase("es-CR") || "D";
          avatar.hidden = Boolean(photoUrl);
        }
        if (photo) {
          photo.onerror = () => {
            photo.hidden = true;
            if (avatar) avatar.hidden = false;
          };
          photo.hidden = !photoUrl;
          if (photoUrl) photo.src = photoUrl;
          else photo.removeAttribute("src");
        }
        inicializarNavegacionPrivada();
        resolve({ user, perfil });
      } catch (error) {
        mostrarMensaje(document.querySelector("[data-alert]"), error);
        resolve(null);
      }
    });
  });
}