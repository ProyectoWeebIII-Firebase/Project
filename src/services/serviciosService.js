import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  updateDoc,
  where
} from "firebase/firestore";
import { db } from "../config/firebase.js";

const serviciosRef = collection(db, "servicios");

function normalizarServicio(servicio) {
  const nombre = servicio.nombre?.trim();
  const precio = Number(servicio.precio);
  const duracionMin = Number(servicio.duracionMin);
  if (!nombre) throw new Error("El nombre del servicio es obligatorio.");
  if (!Number.isFinite(precio) || precio < 0) throw new Error("El precio debe ser un número válido.");
  if (!Number.isInteger(duracionMin) || duracionMin <= 0) {
    throw new Error("La duración debe ser un número entero mayor que cero.");
  }
  return {
    nombre,
    descripcion: servicio.descripcion?.trim() || "",
    precio,
    duracionMin,
    categoria: servicio.categoria?.trim() || "General",
    estado: servicio.estado === "inactivo" ? "inactivo" : "activo"
  };
}

function convertirDocumentos(snapshot) {
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function crearServicio(servicio) {
  return addDoc(serviciosRef, normalizarServicio(servicio));
}

export async function obtenerServicios() {
  const snapshot = await getDocs(serviciosRef);
  return convertirDocumentos(snapshot).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

export async function actualizarServicio(id, cambios) {
  if (!id) throw new Error("Se requiere el identificador del servicio.");
  await updateDoc(doc(db, "servicios", id), normalizarServicio(cambios));
}

export async function eliminarServicio(id) {
  if (!id) throw new Error("Se requiere el identificador del servicio.");
  await deleteDoc(doc(db, "servicios", id));
}

export async function consultarServiciosPorCategoria(categoria) {
  const snapshot = await getDocs(query(serviciosRef, where("categoria", "==", categoria)));
  return convertirDocumentos(snapshot);
}

export async function consultarServiciosActivosPorRangoPrecio(precioMin, precioMax) {
  const minimo = Number(precioMin);
  const maximo = Number(precioMax);
  if (!Number.isFinite(minimo) || !Number.isFinite(maximo) || minimo > maximo) {
    throw new Error("El rango de precios no es válido.");
  }
  const snapshot = await getDocs(query(
    serviciosRef,
    where("estado", "==", "activo"),
    where("precio", ">=", minimo),
    where("precio", "<=", maximo)
  ));
  return convertirDocumentos(snapshot);
}