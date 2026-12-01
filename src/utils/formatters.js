import { formatearColones } from "./moneda.js";

const zonaCostaRica = "America/Costa_Rica";

export { formatearColones };

function convertirAFecha(valor) {
  const fecha = valor?.toDate
    ? valor.toDate()
    : valor instanceof Date
      ? valor
      : new Date(valor);
  if (Number.isNaN(fecha.getTime())) throw new Error("La fecha no es válida.");
  return fecha;
}

function obtenerPartesFecha(valor, locale, options) {
  return Object.fromEntries(
    new Intl.DateTimeFormat(locale, { ...options, timeZone: zonaCostaRica })
      .formatToParts(convertirAFecha(valor))
      .map(({ type, value }) => [type, value])
  );
}

export function formatearCRC(valor) {
  return formatearColones(valor).replace("₡", "CRC ");
}

export function formatearFechaCR(valor, incluirHora = false) {
  const options = incluirHora ? { dateStyle: "medium", timeStyle: "short" } : {};
  return new Intl.DateTimeFormat("es-CR", { ...options, timeZone: zonaCostaRica })
    .format(convertirAFecha(valor));
}

export function fechaClaveCR(valor) {
  const partes = obtenerPartesFecha(valor, "en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  return `${partes.year}-${partes.month}-${partes.day}`;
}

export function fechaClaveUTC(valor) {
  const fecha = convertirAFecha(valor);
  return `${fecha.getUTCFullYear()}-${String(fecha.getUTCMonth() + 1).padStart(2, "0")}-${String(fecha.getUTCDate()).padStart(2, "0")}`;
}

export function rangoPeriodoCR(periodo, fecha = new Date()) {
  if (periodo === "all") return null;
  const hoy = fechaClaveCR(fecha);
  const [year, month, day] = hoy.split("-").map(Number);
  if (periodo === "month") {
    return { desde: `${year}-${String(month).padStart(2, "0")}-01`, hasta: hoy };
  }
  if (periodo === "week") {
    const lunes = new Date(Date.UTC(year, month - 1, day));
    lunes.setUTCDate(lunes.getUTCDate() - ((lunes.getUTCDay() + 6) % 7));
    return { desde: fechaClaveUTC(lunes), hasta: hoy };
  }
  return { desde: hoy, hasta: hoy };
}

export function fechaHoraInputCR(valor = new Date()) {
  const partes = obtenerPartesFecha(valor, "en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}`;
}

export function normalizarNombreBarbero(nombre = "") {
  return String(nombre || "").trim().replace(/\s+/g, " ").toLocaleLowerCase("es-CR");
}

export function escaparHtml(valor = "") {
  return String(valor ?? "").replace(/[&<>"']/g, (caracter) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[caracter]);
}
