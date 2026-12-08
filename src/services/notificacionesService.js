import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch
} from "firebase/firestore";
import { auth, db } from "../config/firebase.js";

const notificacionesRef = collection(db, "notificaciones");

function marcaTiempo(valor) {
  if (!valor) return 0;
  const fecha = valor?.toDate ? valor.toDate() : new Date(valor);
  return Number.isNaN(fecha.getTime()) ? 0 : fecha.getTime();
}

function ordenarNotificaciones(items) {
  return [...items].sort((a, b) => marcaTiempo(b.fecha) - marcaTiempo(a.fecha));
}

export async function crearNotificacion({
  tipo = "sistema",
  titulo,
  mensaje,
  materialId = "",
  stockActual = null,
  stockMinimo = null
}) {
  const tituloLimpio = titulo?.trim();
  const mensajeLimpio = mensaje?.trim();
  if (!tituloLimpio || !mensajeLimpio) {
    throw new Error("El título y el mensaje de la notificación son obligatorios.");
  }

  const payload = {
    tipo,
    titulo: tituloLimpio,
    mensaje: mensajeLimpio,
    materialId,
    ...(stockActual !== null ? { stockActual: Number(stockActual) } : {}),
    ...(stockMinimo !== null ? { stockMinimo: Number(stockMinimo) } : {}),
    leida: false,
    fecha: serverTimestamp(),
    registradoPor: auth.currentUser?.uid || "",
    destinatario: "admin"
  };

  const docRef = await addDoc(notificacionesRef, payload);
  return { id: docRef.id, ...payload };
}

export async function obtenerNotificaciones({ soloNoLeidas = false } = {}) {
  const q = soloNoLeidas
    ? query(notificacionesRef, where("leida", "==", false))
    : notificacionesRef;
  const snapshot = await getDocs(q);
  return ordenarNotificaciones(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
}

export function suscribirNotificaciones(callback, { soloNoLeidas = false, onError } = {}) {
  const q = soloNoLeidas
    ? query(notificacionesRef, where("leida", "==", false))
    : notificacionesRef;
  return onSnapshot(
    q,
    (snapshot) => {
      const lista = ordenarNotificaciones(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
      callback(lista);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function marcarNotificacionLeida(id, leida = true) {
  if (!id) throw new Error("Se requiere el identificador de la notificación.");
  await updateDoc(doc(db, "notificaciones", id), {
    leida: Boolean(leida),
    actualizadoEn: serverTimestamp()
  });
}

export async function marcarTodasNotificacionesLeidas() {
  const snapshot = await getDocs(query(notificacionesRef, where("leida", "==", false)));
  const pendientes = snapshot.docs;
  for (let offset = 0; offset < pendientes.length; offset += 450) {
    const batch = writeBatch(db);
    pendientes.slice(offset, offset + 450).forEach((item) => {
      batch.update(doc(db, "notificaciones", item.id), {
        leida: true,
        actualizadoEn: serverTimestamp()
      });
    });
    await batch.commit();
  }
  return pendientes.length;
}

export async function eliminarNotificacion(id) {
  if (!id) throw new Error("Se requiere el identificador de la notificación.");
  await deleteDoc(doc(db, "notificaciones", id));
  return id;
}
