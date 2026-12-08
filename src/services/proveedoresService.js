import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where
} from "firebase/firestore";
import { db } from "../config/firebase.js";

const proveedoresRef = collection(db, "proveedores");

function normalizarProveedor(proveedor) {
  const nombre = proveedor.nombre?.trim();
  const telefono = proveedor.telefono?.trim() || "";
  const correo = proveedor.correo?.trim() || "";
  if (!nombre) throw new Error("El nombre del proveedor es obligatorio.");
  if (!telefono) throw new Error("El teléfono de contacto es obligatorio.");
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    throw new Error("El correo electrónico del proveedor no tiene un formato válido.");
  }

  return {
    nombre,
    contacto: proveedor.contacto?.trim() || "",
    telefono,
    correo,
    categoria: proveedor.categoria?.trim() || "General",
    direccion: proveedor.direccion?.trim() || "",
    notas: proveedor.notas?.trim() || "",
    estado: proveedor.estado === "inactivo" ? "inactivo" : "activo"
  };
}

function convertirDocumentos(snapshot) {
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .sort((a, b) => String(a.nombre || "").localeCompare(String(b.nombre || ""), "es"));
}

export async function crearProveedor(proveedor) {
  const datos = normalizarProveedor(proveedor);
  const docRef = await addDoc(proveedoresRef, {
    ...datos,
    fechaCreacion: serverTimestamp(),
    fechaActualizacion: serverTimestamp()
  });
  return { id: docRef.id, ...datos };
}

export async function obtenerProveedores() {
  const snapshot = await getDocs(proveedoresRef);
  return convertirDocumentos(snapshot);
}

export async function obtenerProveedor(id) {
  if (!id) throw new Error("Se requiere el identificador del proveedor.");
  const snapshot = await getDoc(doc(db, "proveedores", id));
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() };
}

export async function actualizarProveedor(id, cambios) {
  if (!id) throw new Error("Se requiere el identificador del proveedor.");
  const datos = normalizarProveedor(cambios);
  await updateDoc(doc(db, "proveedores", id), {
    ...datos,
    fechaActualizacion: serverTimestamp()
  });
  return { id, ...datos };
}

export async function eliminarProveedor(id) {
  if (!id) throw new Error("Se requiere el identificador del proveedor.");
  await deleteDoc(doc(db, "proveedores", id));
  return id;
}

export async function consultarProveedoresPorCategoria(categoria) {
  const categoriaLimpia = categoria?.trim();
  if (!categoriaLimpia) throw new Error("Elegí o escribí una categoría para consultar.");
  const snapshot = await getDocs(query(proveedoresRef, where("categoria", "==", categoriaLimpia)));
  return convertirDocumentos(snapshot);
}

export async function consultarProveedoresPorEstado(estado) {
  const estadoNormalizado = estado === "inactivo" ? "inactivo" : "activo";
  const snapshot = await getDocs(query(proveedoresRef, where("estado", "==", estadoNormalizado)));
  return convertirDocumentos(snapshot);
}
