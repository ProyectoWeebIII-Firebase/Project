import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db, googleProvider } from "../config/firebase.js";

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