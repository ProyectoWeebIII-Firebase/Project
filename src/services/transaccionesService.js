import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch
} from "firebase/firestore";
import { auth, db } from "../config/firebase.js";
import { fechaClaveCR, normalizarNombreBarbero } from "../utils/formatters.js";
import { actualizarStock as actualizarStockMaterial } from "./materialesService (2).js";

const transaccionesRef = collection(db, "transacciones");
const estadosValidos = new Set(["completada", "pendiente", "anulada"]);

export { normalizarNombreBarbero };

async function verificarJefe() {
  const user = auth.currentUser;
  if (!user) throw new Error("Iniciá sesión para continuar.");
  const perfil = await getDoc(doc(db, "usuarios", user.uid));
  if (!perfil.exists() || perfil.data().rol !== "admin") {
    throw new Error("Solo el Dueño / Jefe puede operar el panel.");
  }
  return user;
}

function fechaFiltro(valor, finalDelDia = false) {
  if (!valor) return null;
  const soloFecha = /^\d{4}-\d{2}-\d{2}$/.test(valor);
  const fecha = new Date(soloFecha
    ? `${valor}T${finalDelDia ? "23:59:59.999" : "00:00:00"}-06:00`
    : valor);
  if (Number.isNaN(fecha.getTime())) throw new Error("El rango de fechas no es válido.");
  if (finalDelDia && !soloFecha) fecha.setHours(23, 59, 59, 999);
  return Timestamp.fromDate(fecha);
}

function aFecha(valor) {
  return valor?.toDate ? valor.toDate() : new Date(valor);
}

function parsearFechaFormulario(valor) {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) {
    return new Date(`${valor}:00-06:00`);
  }
  return new Date(valor);
}

export function obtenerServiciosRealizados(item) {
  if (Array.isArray(item.serviciosRealizados) && item.serviciosRealizados.length) {
    return item.serviciosRealizados.map((servicio) => ({
      servicioId: servicio.servicioId || "",
      nombre: servicio.nombre || servicio.servicioNombre || "Servicio",
      precio: Number(servicio.precio || 0)
    }));
  }
  if (item.servicioId) {
    return [{
      servicioId: item.servicioId,
      nombre: item.servicioNombre || item.concepto || "Servicio",
      precio: Number(item.montoTotal ?? item.monto ?? 0)
    }];
  }
  return [];
}

export function obtenerDetalleAtencion(item) {
  const servicios = obtenerServiciosRealizados(item);
  return item.detalleCombo || servicios.map((servicio) => servicio.nombre).join(" + ") || item.concepto || "";
}

function esAtencion(item) {
  return item.tipo === "ingreso" && obtenerServiciosRealizados(item).length > 0;
}

export function resumirPlanillaPorBarbero(transacciones) {
  const resumen = new Map();
  transacciones
    .filter((item) => item.estado === "completada" && esAtencion(item))
    .forEach((item) => {
      const nombre = String(item.barberoNombre || "").trim().replace(/\s+/g, " ")
        || "Barbero sin nombre";
      const key = normalizarNombreBarbero(nombre) || "sin-nombre";
      const grupo = resumen.get(key) || {
        nombre,
        cantidadAtenciones: 0,
        cantidadAtencionesPendientes: 0,
        cantidadServicios: 0,
        totalGenerado: 0,
        totalGeneradoPendiente: 0,
        pagoTotal: 0,
        pagoPendiente: 0,
        pagoPagado: 0
      };
      const total = Number(item.montoTotal ?? item.monto ?? 0);
      const pago = Number(item.pagoBarbero || 0);
      const pagado = item.estadoPagoBarbero === "pagado";

      grupo.cantidadAtenciones += 1;
      grupo.cantidadServicios += obtenerServiciosRealizados(item).length;
      grupo.totalGenerado += total;
      grupo.pagoTotal += pago;
      if (pagado) {
        grupo.pagoPagado += pago;
      } else if (pago > 0) {
        grupo.cantidadAtencionesPendientes += 1;
        grupo.totalGeneradoPendiente += total;
        grupo.pagoPendiente += pago;
      }
      resumen.set(key, grupo);
    });

  return [...resumen.entries()]
    .map(([key, grupo]) => ({ key, ...grupo }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

function validarDatos(datos) {
  const tipo = datos.tipo;
  const esCombo = tipo === "ingreso" && Array.isArray(datos.serviciosRealizados);
  const monto = Number(datos.monto);
  const cantidad = Number(datos.cantidad ?? 1);
  if (tipo !== "ingreso" && tipo !== "egreso") throw new Error("El tipo debe ser ingreso o egreso.");
  if (tipo === "egreso" && !datos.concepto?.trim()) throw new Error("El concepto es obligatorio.");
  if (esCombo && datos.serviciosRealizados.length === 0) {
    throw new Error("Marcá al menos un servicio para apuntar la atención.");
  }
  if (esCombo && (!Number.isFinite(monto) || monto <= 0)) {
    throw new Error("El precio cobrado debe ser mayor que cero.");
  }
  if (!esCombo && (!Number.isFinite(monto) || monto <= 0)) throw new Error("El monto debe ser mayor que cero.");
  if (tipo === "egreso" && (!Number.isFinite(cantidad) || cantidad <= 0)) {
    throw new Error("La cantidad debe ser mayor que cero.");
  }
  if (datos.estado && !estadosValidos.has(datos.estado)) throw new Error("El estado de la transacción no es válido.");
  if (tipo === "ingreso" && (datos.materialId || datos.movimientoStock)) {
    throw new Error("Los insumos y sus existencias se registran como egresos.");
  }
  if (datos.materialId && !datos.movimientoStock) {
    throw new Error("Indica si el material entra al inventario o se consume.");
  }
  if (datos.movimientoStock && !["entrada", "salida"].includes(datos.movimientoStock)) {
    throw new Error("El movimiento de inventario no es válido.");
  }
  const fecha = datos.fecha ? parsearFechaFormulario(datos.fecha) : new Date();
  if (Number.isNaN(fecha.getTime())) throw new Error("La fecha de la transacción no es válida.");
  return { tipo, monto, cantidad: esCombo ? 1 : cantidad, fecha, esCombo };
}

export async function registrarTransaccion(datos) {
  const user = await verificarJefe();
  const { tipo, monto, cantidad, fecha, esCombo } = validarDatos(datos);
  const transactionRef = doc(transaccionesRef);
  const materialRef = tipo === "egreso" && datos.materialId
    ? doc(db, "materiales", datos.materialId)
    : null;
  const notificationRef = doc(collection(db, "notificaciones"));

  let serviciosRealizados = [];
  let detalleCombo = "";
  let servicioId = "";
  let barberoId = datos.barberoId || "";
  let barberoNombre = datos.barberoNombre?.trim() || "";
  let montoTotal = monto;
  let precioCatalogoTotal = monto;
  let porcentajeComision = 0;
  let pagoBarbero = 0;
  let gananciaBarberia = tipo === "ingreso" ? monto : 0;

  const idsServicios = esCombo
    ? datos.serviciosRealizados.map((servicio) => typeof servicio === "string" ? servicio : servicio?.servicioId)
    : tipo === "ingreso" && datos.servicioId ? [datos.servicioId] : [];

  if (idsServicios.length) {
    if (!barberoId && !barberoNombre) {
      throw new Error("Elegí un barbero de la lista o escribí su nombre para registrar la atención.");
    }
    if (new Set(idsServicios).size !== idsServicios.length || idsServicios.some((id) => !id)) {
      throw new Error("La lista de servicios tiene una selección repetida o inválida.");
    }

    let barbero = null;
    let snapshots;
    if (barberoId) {
      const [barberoSnapshot, ...serviceSnapshots] = await Promise.all([
        getDoc(doc(db, "barberos", barberoId)),
        ...idsServicios.map((id) => getDoc(doc(db, "servicios", id)))
      ]);
      if (!barberoSnapshot.exists()) {
        throw new Error("El barbero seleccionado ya no está en la lista. Actualizá la página e intentá de nuevo.");
      }
      barbero = barberoSnapshot.data();
      if (barbero.activo === false || barbero.estado === "inactivo") {
        throw new Error("El barbero seleccionado está inactivo. Elegí uno disponible o escribí el nombre.");
      }
      barberoNombre = String(barbero.nombre || barbero.nombreCompleto || barberoNombre).trim();
      snapshots = serviceSnapshots;
    } else {
      barberoNombre = barberoNombre.trim();
      snapshots = await Promise.all(idsServicios.map((id) => getDoc(doc(db, "servicios", id))));
    }
    if (!barberoNombre) throw new Error("El empleado seleccionado no tiene un nombre válido.");

    serviciosRealizados = snapshots.map((snapshot) => {
      if (!snapshot.exists()) throw new Error("No encontramos uno de los servicios. Actualizá la lista e intentá de nuevo.");
      const servicio = snapshot.data();
      const precio = Number(servicio.precio);
      if (servicio.estado !== "activo") throw new Error("Uno de los servicios seleccionados ya no está disponible.");
      if (!Number.isFinite(precio) || precio <= 0) {
        throw new Error("Uno de los servicios no tiene un precio válido. Revisalo antes de apuntar la atención.");
      }
      return { servicioId: snapshot.id, nombre: servicio.nombre || "Servicio", precio };
    });

    detalleCombo = serviciosRealizados.map((servicio) => servicio.nombre).join(" + ");
    servicioId = serviciosRealizados.length === 1 ? serviciosRealizados[0].servicioId : "";
    precioCatalogoTotal = serviciosRealizados.reduce((total, servicio) => total + servicio.precio, 0);
    montoTotal = Number(datos.monto);
    if (!Number.isFinite(montoTotal) || montoTotal <= 0) {
      throw new Error("El precio cobrado debe ser mayor que cero.");
    }
    if (montoTotal > precioCatalogoTotal) {
      throw new Error("El precio cobrado no puede superar el precio publicado. Revisá si se digitó un monto de más.");
    }
    porcentajeComision = Number(barbero
      ? barbero.porcentajeComision ?? barbero.porcentaje ?? 50
      : datos.porcentajeComision ?? 50);
    if (!Number.isFinite(porcentajeComision) || porcentajeComision < 0 || porcentajeComision > 100) {
      throw new Error("La comisión guardada para este empleado no es válida. Revisala en Administración.");
    }
    pagoBarbero = Math.round(montoTotal * porcentajeComision / 100);
    gananciaBarberia = montoTotal - pagoBarbero;
  }

  const transaccion = {
    tipo,
    concepto: detalleCombo || datos.concepto?.trim() || "Ingreso",
    servicioId,
    servicioNombre: detalleCombo,
    serviciosRealizados,
    detalleCombo,
    materialId: datos.materialId || "",
    barberoId,
    barberoNombre: barberoNombre || (tipo === "egreso" ? "" : user.displayName || user.email || ""),
    monto: montoTotal,
    montoTotal,
    precioCatalogoTotal,
    porcentajeComision,
    pagoBarbero,
    gananciaBarberia,
    estadoPagoBarbero: serviciosRealizados.length ? "pendiente" : "no_aplica",
    cantidad,
    fecha: Timestamp.fromDate(fecha),
    estado: datos.estado || "completada",
    registradoPor: user.uid,
    ...(materialRef && datos.movimientoStock
      ? { movimientoStock: datos.movimientoStock }
      : {})
  };

  await runTransaction(db, async (transaction) => {
    let material = null;
    if (materialRef && datos.movimientoStock) {
      const materialSnapshot = await transaction.get(materialRef);
      if (materialSnapshot.exists()) material = materialSnapshot.data();
    }

    transaction.set(transactionRef, { ...transaccion, creadoEn: serverTimestamp() });
    if (!material) return;

    const stockActual = Number(material.stockActual);
    const stockMinimo = Number(material.stockMinimo ?? 0);
    if (!Number.isFinite(stockActual) || !Number.isFinite(stockMinimo)) {
      throw new Error("El material no tiene valores de inventario válidos.");
    }
    const delta = datos.movimientoStock === "entrada" ? cantidad : -cantidad;
    const nuevoStock = stockActual + delta;
    if (nuevoStock < 0) throw new Error("No hay existencias suficientes para este consumo.");

    transaction.update(materialRef, { stockActual: nuevoStock });
    if (nuevoStock <= stockMinimo) {
      transaction.set(notificationRef, {
        tipo: "stock_bajo",
        titulo: "Existencia baja",
        mensaje: `${material.nombre || datos.materialId}: quedan ${nuevoStock} (mínimo ${stockMinimo}).`,
        materialId: datos.materialId,
        stockActual: nuevoStock,
        stockMinimo,
        leida: false,
        fecha: serverTimestamp(),
        registradoPor: user.uid,
        destinatario: "admin"
      });
    }
  });

  return { id: transactionRef.id, ...transaccion };
}

export async function marcarPagosBarberoPendientes(barberoNombre, filtros = {}) {
  const user = await verificarJefe();
  const nombre = barberoNombre?.trim();
  if (!nombre) throw new Error("Elegí el barbero al que vas a pagar.");
  const transacciones = await obtenerTransacciones({
    ...filtros,
    tipo: "ingreso",
    estado: "completada"
  });
  const pendientes = transacciones.filter((item) =>
    esAtencion(item)
    && normalizarNombreBarbero(item.barberoNombre) === normalizarNombreBarbero(nombre)
    && Number(item.pagoBarbero || 0) > 0
    && item.estadoPagoBarbero !== "pagado"
  );

  for (let offset = 0; offset < pendientes.length; offset += 450) {
    const batch = writeBatch(db);
    pendientes.slice(offset, offset + 450).forEach((item) => {
      batch.update(doc(db, "transacciones", item.id), {
        estadoPagoBarbero: "pagado",
        fechaPagoBarbero: serverTimestamp(),
        pagoRegistradoPor: user.uid
      });
    });
    await batch.commit();
  }

  return pendientes.length;
}

export async function actualizarEstadoTransaccion(id, nuevoEstado) {
  if (!id) throw new Error("Se requiere el identificador de la transacción.");
  if (!estadosValidos.has(nuevoEstado)) throw new Error("El estado de la transacción no es válido.");
  await verificarJefe();
  await updateDoc(doc(db, "transacciones", id), {
    estado: nuevoEstado,
    actualizadoEn: serverTimestamp()
  });
}

export async function obtenerResumenDiario(fecha = new Date()) {
  const dia = fechaClaveCR(fecha);
  const transacciones = await obtenerTransacciones({ desde: dia, hasta: dia });
  const completadas = transacciones.filter((item) => item.estado === "completada");
  const ingresos = completadas.filter((item) => item.tipo === "ingreso");
  const egresos = completadas.filter((item) => item.tipo === "egreso");
  const atenciones = ingresos.filter(esAtencion);
  const totalPagaBarberos = atenciones.reduce((sum, item) => sum + Number(item.pagoBarbero || 0), 0);
  const pagaPendiente = atenciones
    .filter((item) => item.estadoPagoBarbero !== "pagado")
    .reduce((sum, item) => sum + Number(item.pagoBarbero || 0), 0);
  const pagaPagada = atenciones
    .filter((item) => item.estadoPagoBarbero === "pagado")
    .reduce((sum, item) => sum + Number(item.pagoBarbero || 0), 0);
  const ingresosBrutos = ingresos.reduce((sum, item) => sum + Number(item.montoTotal ?? item.monto ?? 0), 0);
  const gastosMateriales = egresos.reduce((sum, item) => sum + Number(item.montoTotal ?? item.monto ?? 0), 0);
  const resumenBarberos = new Map();

  atenciones.forEach((item) => {
    const nombre = String(item.barberoNombre || "").trim().replace(/\s+/g, " ")
      || "Barbero sin nombre";
    const id = normalizarNombreBarbero(nombre) || "sin-nombre";
    const grupo = resumenBarberos.get(id) || {
      barberoId: item.barberoId || "",
      nombre,
      cantidadCortes: 0,
      servicios: [],
      atenciones: [],
      pagoTotal: 0,
      pagoPendiente: 0,
      pagoPagado: 0
    };
    grupo.cantidadCortes += 1;
    const detalleCombo = obtenerDetalleAtencion(item);
    grupo.servicios.push(detalleCombo);
    grupo.atenciones.push({
      id: item.id,
      detalleCombo,
      fecha: item.fecha,
      montoTotal: Number(item.montoTotal ?? item.monto ?? 0),
      pagoBarbero: Number(item.pagoBarbero || 0),
      estadoPagoBarbero: item.estadoPagoBarbero || "pendiente"
    });
    const pago = Number(item.pagoBarbero || 0);
    grupo.pagoTotal += pago;
    if (item.estadoPagoBarbero === "pagado") grupo.pagoPagado += pago;
    else grupo.pagoPendiente += pago;
    resumenBarberos.set(id, grupo);
  });

  const user = auth.currentUser;
  const profileSnapshot = user ? await getDoc(doc(db, "usuarios", user.uid)) : null;
  const perfil = profileSnapshot?.exists() ? profileSnapshot.data() : {};

  return {
    dia,
    rol: perfil.rol || "",
    cantidadCortes: atenciones.length,
    servicios: atenciones.map((item) => ({
      nombre: obtenerDetalleAtencion(item),
      barberoNombre: item.barberoNombre || "",
      pagoBarbero: Number(item.pagoBarbero || 0),
      estadoPagoBarbero: item.estadoPagoBarbero || (Number(item.pagoBarbero || 0) > 0 ? "pendiente" : "no_aplica")
    })),
    ingresosBrutos,
    totalPagaBarberos,
    pagaPendiente,
    pagaPagada,
    gastosMateriales,
    gananciaNeta: ingresosBrutos - totalPagaBarberos - gastosMateriales,
    barberos: [...resumenBarberos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
  };
}

export async function obtenerTransacciones({ desde, hasta, tipo, estado } = {}) {
  await verificarJefe();
  const constraints = [];
  const start = fechaFiltro(desde);
  const end = fechaFiltro(hasta, true);
  if (start) constraints.push(where("fecha", ">=", start));
  if (end) constraints.push(where("fecha", "<=", end));
  const snapshot = await getDocs(
    constraints.length ? query(transaccionesRef, ...constraints) : transaccionesRef
  );

  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .filter((item) => !tipo || item.tipo === tipo)
    .filter((item) => !estado || item.estado === estado)
    .filter((item) => {
      if (!desde && !hasta) return true;
      const fecha = aFecha(item.fecha);
      const start = desde ? fechaFiltro(desde).toDate() : null;
      const end = hasta ? fechaFiltro(hasta, true).toDate() : null;
      return (!start || fecha >= start) && (!end || fecha <= end);
    })
    .sort((a, b) => aFecha(b.fecha) - aFecha(a.fecha));
}

export async function calcularResumenFinanciero(filtros = {}) {
  const transacciones = await obtenerTransacciones({ ...filtros, estado: "completada" });
  const totalIngresos = transacciones
    .filter((item) => item.tipo === "ingreso")
    .reduce((total, item) => total + Number(item.montoTotal ?? item.monto ?? 0), 0);
  const totalEgresos = transacciones
    .filter((item) => item.tipo === "egreso")
    .reduce((total, item) => total + Number(item.montoTotal ?? item.monto ?? 0), 0);
  const ingresos = transacciones.filter((item) => item.tipo === "ingreso");
  const totalPagaBarberos = ingresos
    .reduce((total, item) => total + Number(item.pagoBarbero || 0), 0);
  const pagaBarberosPagada = ingresos
    .filter((item) => item.estadoPagoBarbero === "pagado")
    .reduce((total, item) => total + Number(item.pagoBarbero || 0), 0);
  const pagaBarberosPendiente = totalPagaBarberos - pagaBarberosPagada;
  return {
    totalIngresos,
    totalEgresos,
    totalPagaBarberos,
    pagaBarberosPagada,
    pagaBarberosPendiente,
    gananciaNeta: totalIngresos - totalEgresos - totalPagaBarberos
  };
}

/**
 * Actualiza el stock de un material usando el servicio de materiales (Integrante 2).
 * Se puede usar desde la caja (Parte 1) para ajustar existencias fuera de una transacción.
 */
export async function actualizarStockDesdeCaja(idMaterial, nuevoStock) {
  return actualizarStockMaterial(idMaterial, nuevoStock);
}