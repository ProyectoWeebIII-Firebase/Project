import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { auth, db, googleProvider, storage } from "../config/firebase.js";

async function crearPerfil(user, { nombre, rol }) {
  const perfil = {
    uid: user.uid,
    nombre: nombre || user.displayName || user.email || "Usuario",
    email: user.email,
    rol,
    fotoUrl: user.photoURL || "",
    fechaCreacion: serverTimestamp()
  };
  await setDoc(doc(db, "usuarios", user.uid), perfil);
  return perfil;
}

export async function registrarConCorreo({ nombre, email, password }) {
  const nombreLimpio = nombre?.trim();
  if (!nombreLimpio) throw new Error("El nombre es obligatorio.");

  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await crearPerfil(credential.user, { nombre: nombreLimpio, rol: "admin" });
  return credential.user;
}

export async function loginConCorreo({ email, password }) {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function loginConGoogle() {
  const credential = await signInWithPopup(auth, googleProvider);
  const userRef = doc(db, "usuarios", credential.user.uid);
  const userSnapshot = await getDoc(userRef);

  if (!userSnapshot.exists()) {
    await crearPerfil(credential.user, { rol: "admin" });
  }
  return credential.user;
}

export async function logout() {
  await signOut(auth);
  window.location.replace("/src/pages/login.html");
}

export async function obtenerPerfilUsuario(uid) {
  if (!uid) throw new Error("Se requiere el identificador del usuario.");
  const snapshot = await getDoc(doc(db, "usuarios", uid));
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() };
}

export async function subirFotoPerfil(uid, archivo) {
  if (!uid) throw new Error("Iniciá sesión para subir tu foto de perfil.");
  if (!archivo) throw new Error("Seleccioná una imagen primero.");
  if (!archivo.type?.startsWith("image/")) {
    throw new Error("El archivo debe ser una imagen (JPG, PNG, WebP, etc.).");
  }
  if (archivo.size >= 5 * 1024 * 1024) {
    throw new Error("La imagen debe pesar menos de 5 MB.");
  }

  const nombreSeguro = String(archivo.name || "avatar.png").replace(/[^a-zA-Z0-9._-]/g, "_");
  const storageRef = ref(storage, `usuarios/${uid}/avatar-${Date.now()}-${nombreSeguro}`);
  await uploadBytes(storageRef, archivo, { contentType: archivo.type });
  return getDownloadURL(storageRef);
}

export async function actualizarPerfilUsuario(uid, { nombre, telefono, sucursal, notas, fotoUrl }) {
  if (!uid) throw new Error("Iniciá sesión para actualizar tu perfil.");
  const nombreLimpio = nombre?.trim();
  if (!nombreLimpio) throw new Error("El nombre es obligatorio.");

  const cambios = {
    nombre: nombreLimpio,
    telefono: telefono?.trim() || "",
    sucursal: sucursal?.trim() || "",
    notas: notas?.trim() || "",
    fechaActualizacion: serverTimestamp()
  };
  if (typeof fotoUrl === "string") {
    cambios.fotoUrl = fotoUrl.trim();
  }

  await updateDoc(doc(db, "usuarios", uid), cambios);
  if (auth.currentUser && auth.currentUser.uid === uid) {
    await updateProfile(auth.currentUser, {
      displayName: nombreLimpio,
      ...(typeof fotoUrl === "string" && fotoUrl.trim() ? { photoURL: fotoUrl.trim() } : {})
    });
  }
  return cambios;
}