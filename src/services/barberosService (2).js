import { db } from "../config/firebase.js";
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot
} from "firebase/firestore";

const COLECCION = "barberos";

// --- CRUD ---

export async function crearBarbero(barbero) {
  const ahora = new Date().toISOString();
  const data = {
    nombre: barbero.nombre,
    apellido: barbero.apellido,
    telefono: barbero.telefono || "",
    correo: barbero.correo || "",
    comision: parseFloat(barbero.comision) || 0,
    estado: barbero.estado || "Activo",
    fotoURL: barbero.fotoURL || "",
    fechaCreacion: ahora,
    fechaActualizacion: ahora
  };
  const docRef = await addDoc(collection(db, COLECCION), data);
  return { id: docRef.id, ...data };
}

export async function obtenerBarbero(id) {
  const docRef = doc(db, COLECCION, id);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

export async function actualizarBarbero(id, barbero) {
  const data = {
    nombre: barbero.nombre,
    apellido: barbero.apellido,
    telefono: barbero.telefono || "",
    correo: barbero.correo || "",
    comision: parseFloat(barbero.comision) || 0,
    estado: barbero.estado || "Activo",
    fotoURL: barbero.fotoURL || "",
    fechaActualizacion: new Date().toISOString()
  };
  await updateDoc(doc(db, COLECCION, id), data);
  return { id, ...data };
}

export async function eliminarBarbero(id) {
  await deleteDoc(doc(db, COLECCION, id));
  return id;
}

export async function listarBarberos() {
  const q = query(collection(db, COLECCION), orderBy("nombre", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// --- Consultas adicionales ---

export function suscribirBarberosActivos(callback) {
  const q = query(
    collection(db, COLECCION),
    where("estado", "==", "Activo"),
    orderBy("nombre", "asc")
  );
  return onSnapshot(q, snap => {
    const barberos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    callback(barberos);
  });
}

export async function obtenerBarberosPorComision(minComision, maxComision) {
  const q = query(
    collection(db, COLECCION),
    where("comision", ">=", parseFloat(minComision) || 0),
    where("comision", "<=", parseFloat(maxComision) || 100),
    where("estado", "==", "Activo"),
    orderBy("comision", "asc")
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function actualizarComision(id, nuevaComision) {
  await updateDoc(doc(db, COLECCION, id), {
    comision: parseFloat(nuevaComision),
    fechaActualizacion: new Date().toISOString()
  });
}
