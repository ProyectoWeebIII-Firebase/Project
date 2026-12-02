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

const COLECCION = "materiales";

// --- CRUD ---

export async function crearMaterial(material) {
  const ahora = new Date().toISOString();
  const data = {
    nombre: material.nombre,
    unidad: material.unidad,
    stockActual: parseFloat(material.stockActual) || 0,
    stockMinimo: parseFloat(material.stockMinimo) || 0,
    costoUnitario: parseFloat(material.costoUnitario) || 0,
    categoria: material.categoria || "General",
    estado: material.estado || "Activo",
    fechaCreacion: ahora,
    fechaActualizacion: ahora
  };
  const docRef = await addDoc(collection(db, COLECCION), data);
  return { id: docRef.id, ...data };
}

export async function obtenerMaterial(id) {
  const docRef = doc(db, COLECCION, id);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

export async function actualizarMaterial(id, material) {
  const data = {
    nombre: material.nombre,
    unidad: material.unidad,
    stockActual: parseFloat(material.stockActual) || 0,
    stockMinimo: parseFloat(material.stockMinimo) || 0,
    costoUnitario: parseFloat(material.costoUnitario) || 0,
    categoria: material.categoria || "General",
    estado: material.estado || "Activo",
    fechaActualizacion: new Date().toISOString()
  };
  await updateDoc(doc(db, COLECCION, id), data);
  return { id, ...data };
}

export async function eliminarMaterial(id) {
  await deleteDoc(doc(db, COLECCION, id));
  return id;
}

export async function listarMateriales() {
  const q = query(collection(db, COLECCION), orderBy("nombre", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// --- Consultas adicionales ---

export function suscribirStockBajo(callback) {
  const q = query(
    collection(db, COLECCION),
    where("estado", "==", "Activo")
  );
  return onSnapshot(q, snap => {
    const materiales = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const stockBajo = materiales.filter(m => m.stockActual <= m.stockMinimo);
    callback(stockBajo);
  });
}

export async function obtenerMaterialesPorCategoria(categoria) {
  const q = query(
    collection(db, COLECCION),
    where("categoria", "==", categoria),
    where("estado", "==", "Activo"),
    orderBy("nombre", "asc")
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function actualizarStock(id, nuevoStock) {
  await updateDoc(doc(db, COLECCION, id), {
    stockActual: parseFloat(nuevoStock),
    fechaActualizacion: new Date().toISOString()
  });
}
