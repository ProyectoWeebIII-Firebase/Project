import { collection, getDocs } from "firebase/firestore";
import { db } from "../config/firebase.js";
import { protegerPagina, mostrarMensaje } from "../guards/authGuard.js";
import {
  marcarPagosBarberoPendientes,
  obtenerDetalleAtencion,
  obtenerServiciosRealizados,
  obtenerTransacciones,
  resumirPlanillaPorBarbero
} from "../services/transaccionesService.js";
import {
  escaparHtml as escapeHtml,
  fechaClaveCR,
  formatearColones,
  formatearFechaCR,
  normalizarNombreBarbero,
  rangoPeriodoCR
} from "../utils/formatters.js";
import { logout } from "../services/authService.js";
import {
  cargarReporteFinanciero,
  generarPDFFinanciero,
  renderizarReporteFinanciero
} from "../reports/reporteFinanciero.js";
import { inicializarTilt3d } from "../utils/tilt3d.js";

const alert = document.querySelector("[data-alert]");
let lastReport = null;
let employeeSnapshot;
let sessionReady = false;
let lastReportPeriod = "";
let allTransactions = [];

document.querySelector("[data-logout]").addEventListener("click", logout);
inicializarTilt3d();

function isAttendance(item) {
  return item.tipo === "ingreso" && obtenerServiciosRealizados(item).length > 0;
}

function paymentLabel(item) {
  if (item.estado === "anulada") return "Atención anulada";
  if (item.estado !== "completada") return "Atención pendiente";
  if (Number(item.pagoBarbero || 0) <= 0) return "Sin comisión";
  return item.estadoPagoBarbero === "pagado" ? "Pagado" : "Pendiente de pago";
}

function summarize(transactions) {
  const completed = transactions.filter((item) => item.estado === "completada");
  const incomes = completed.filter((item) => item.tipo === "ingreso");
  const expenses = completed.filter((item) => item.tipo === "egreso");
  const attendances = incomes.filter(isAttendance);
  const totalIngresos = incomes.reduce((sum, item) => sum + Number(item.montoTotal ?? item.monto ?? 0), 0);
  const totalEgresos = expenses.reduce((sum, item) => sum + Number(item.montoTotal ?? item.monto ?? 0), 0);
  const totalPaga = attendances.reduce((sum, item) => sum + Number(item.pagoBarbero || 0), 0);
  const pagaPagada = attendances
    .filter((item) => item.estadoPagoBarbero === "pagado")
    .reduce((sum, item) => sum + Number(item.pagoBarbero || 0), 0);
  return {
    cortes: attendances.length,
    totalIngresos,
    totalEgresos,
    pagaPendiente: totalPaga - pagaPagada,
    pagaPagada,
    gananciaNeta: totalIngresos - totalEgresos - totalPaga
  };
}

function renderBarberCards(snapshot, transactions) {
  const container = document.querySelector("#dashboard-barber-cards");
  const employees = new Map();
  snapshot.docs.forEach((document) => {
    const data = document.data();
    const name = String(data.nombre || data.nombreCompleto || "").trim().replace(/\s+/g, " ");
    const active = data.estado !== "inactivo" && data.activo !== false;
    const key = normalizarNombreBarbero(name);
    if (name && (active || transactions.some((item) => normalizarNombreBarbero(item.barberoNombre) === key))) {
      const previous = employees.get(key);
      employees.set(key, {
        nombre: previous?.activo ? previous.nombre : name,
        activo: active || Boolean(previous?.activo)
      });
    }
  });
  transactions.filter(isAttendance).forEach((item) => {
    const name = String(item.barberoNombre || "").trim().replace(/\s+/g, " ");
    const key = normalizarNombreBarbero(name);
    if (name && !employees.has(key)) {
      employees.set(key, { nombre: name, activo: false });
    }
  });

  if (!employees.size) {
    container.innerHTML = '<p class="empty-state">No hay barberos ni servicios registrados en este período.</p>';
    return;
  }

  const byName = new Map();
  transactions.filter(isAttendance).forEach((item) => {
    const key = normalizarNombreBarbero(item.barberoNombre || "");
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(item);
  });
  const payrollByName = new Map(
    resumirPlanillaPorBarbero(transactions).map((summary) => [summary.key, summary])
  );

  container.innerHTML = [...employees.entries()]
    .sort((a, b) => a[1].nombre.localeCompare(b[1].nombre, "es"))
    .map(([key, employee]) => {
      const history = byName.get(key) || [];
      const payroll = payrollByName.get(key) || {
        cantidadAtenciones: 0,
        cantidadAtencionesPendientes: 0,
        cantidadServicios: 0,
        totalGenerado: 0,
        pagoTotal: 0,
        pagoPendiente: 0,
        pagoPagado: 0
      };
      const totalGenerated = payroll.totalGenerado;
      const totalPay = payroll.pagoTotal;
      const serviceCount = payroll.cantidadServicios;
      const paid = payroll.pagoPagado;
      const pending = payroll.pagoPendiente;
      const ownerShare = totalGenerated - totalPay;
      const details = history.length
        ? `<div class="table-wrap"><table><thead><tr><th>Fecha y hora</th><th>Servicio / combo</th><th>Precio histórico (₡)</th><th>Paga Barbero (₡)</th><th>Ganancia Dueño (₡)</th><th>Liquidación</th><th>Fecha de pago</th></tr></thead><tbody>
          ${history.map((item) => {
            const date = item.fecha?.toDate ? item.fecha.toDate() : new Date(item.fecha);
            const paidDate = item.fechaPagoBarbero
              ? item.fechaPagoBarbero.toDate ? item.fechaPagoBarbero.toDate() : new Date(item.fechaPagoBarbero)
              : null;
            const total = Number(item.montoTotal ?? item.monto ?? 0);
            const payout = Number(item.pagoBarbero || 0);
            return `<tr>
              <td>${escapeHtml(formatearFechaCR(date, true))}</td>
              <td>${escapeHtml(obtenerDetalleAtencion(item))}</td>
              <td>${formatearColones(total)}</td>
              <td>${formatearColones(payout)}</td>
              <td>${formatearColones(item.gananciaBarberia ?? total - payout)}</td>
              <td>${escapeHtml(paymentLabel(item))}</td>
              <td>${paidDate ? escapeHtml(formatearFechaCR(paidDate, true)) : "—"}</td>
            </tr>`;
          }).join("")}
        </tbody></table></div>`
        : '<p class="empty-state">No hay servicios registrados en este período.</p>';

      return `<article class="barber-card">
        <div class="barber-card__heading">
          <div><p class="eyebrow">${employee.activo ? "Barbero activo" : "Historial de empleado"}</p><h3>${escapeHtml(employee.nombre)}</h3></div>
          <div class="barber-card__badges">
            <span class="badge">${serviceCount} servicios acumulados</span>
            <span class="badge badge--warning">${payroll.cantidadAtencionesPendientes} ${payroll.cantidadAtencionesPendientes === 1 ? "atención pendiente" : "atenciones pendientes"}</span>
          </div>
        </div>
        <div class="barber-card__summary barber-card__summary--three">
          <div><p class="metric-label">Atenciones completadas</p><strong>${payroll.cantidadAtenciones}</strong></div>
          <div><p class="metric-label">Total generado</p><strong>${formatearColones(totalGenerated)}</strong></div>
          <div><p class="metric-label">Paga generada</p><strong>${formatearColones(totalPay)}</strong></div>
          <div><p class="metric-label">Parte del Dueño</p><strong>${formatearColones(ownerShare)}</strong></div>
          <div><p class="metric-label">Pendiente por pagar</p><strong>${formatearColones(pending)}</strong></div>
          <div><p class="metric-label">Ya liquidado</p><strong>${formatearColones(paid)}</strong></div>
        </div>
        <button class="button button--success button--small" type="button" data-pay-barber="${escapeHtml(employee.nombre)}" ${pending <= 0 ? "disabled" : ""}>Pagar todo lo pendiente</button>
        <details class="barber-card__history">
          <summary>Ver historial de servicios (${history.length})</summary>
          ${details}
        </details>
      </article>`;
    }).join("");
}

async function refreshPeriod() {
  const range = rangoPeriodoCR(document.querySelector("#period-filter").value);
  const transactions = allTransactions.filter((item) => {
    const date = item.fecha?.toDate ? item.fecha.toDate() : new Date(item.fecha);
    if (Number.isNaN(date.getTime())) return false;
    const key = fechaClaveCR(date);
    return key >= range.desde && key <= range.hasta;
  });
  const summary = summarize(transactions);
  document.querySelector("#today-cuts").textContent = String(summary.cortes);
  document.querySelector("#income-total").textContent = formatearColones(summary.totalIngresos);
  document.querySelector("#pay-pending-total").textContent = formatearColones(summary.pagaPendiente);
  document.querySelector("#pay-paid-total").textContent = formatearColones(summary.pagaPagada);
  document.querySelector("#net-total").textContent = formatearColones(summary.gananciaNeta);
  document.querySelector("#period-range").textContent = `${range.desde} — ${range.hasta}`;
  return range;
}

async function refreshReport() {
  const range = rangoPeriodoCR(document.querySelector("#period-filter").value);
  const periodKey = `${range.desde}/${range.hasta}`;
  lastReport = await cargarReporteFinanciero(range);
  lastReportPeriod = periodKey;
  renderizarReporteFinanciero(
    document.querySelector("#report-results"),
    lastReport.transacciones,
    lastReport.resumen
  );
  document.querySelector("#download-report").disabled = false;
}

function renderDashboardView() {
  const view = ["finanzas", "pagos"].includes(window.location.hash.slice(1))
    ? window.location.hash.slice(1)
    : "dashboard";
  document.querySelector(".period-control").hidden = view === "pagos";
  document.querySelectorAll("[data-dashboard-view]").forEach((section) => {
    section.hidden = section.dataset.dashboardView !== view;
  });
  const titles = {
    dashboard: ["Dashboard", "Revisá el movimiento de la barbería y el estado de la caja."],
    finanzas: ["Finanzas y Ganancias", "Consultá ingresos, egresos y el cierre en CRC."],
    pagos: ["Pagos a Barberos", "Revisá comisiones pendientes y el historial de liquidaciones."]
  };
  document.querySelector("[data-page-title]").textContent = titles[view][0];
  document.querySelector("[data-page-description]").textContent = titles[view][1];
  if (view === "finanzas" && sessionReady) {
    refreshReport().catch((error) => mostrarMensaje(alert, error));
  }
  if (view === "pagos" && sessionReady) {
    renderBarberCards(employeeSnapshot, allTransactions);
  }
}

async function cargarPanel() {
  const session = await protegerPagina();
  if (!session) return;
  try {
    [employeeSnapshot, allTransactions] = await Promise.all([
      getDocs(collection(db, "barberos")),
      obtenerTransacciones()
    ]);
    sessionReady = true;
    await refreshPeriod();
    renderDashboardView();
  } catch (error) {
    mostrarMensaje(alert, error);
  }
}

document.querySelector("#period-filter").addEventListener("change", async () => {
  try {
    await refreshPeriod();
    if (window.location.hash === "#finanzas") await refreshReport();
  } catch (error) {
    mostrarMensaje(alert, error);
  }
});

document.querySelector("#generate-report").addEventListener("click", async () => {
  const button = document.querySelector("#generate-report");
  button.disabled = true;
  try {
    await refreshReport();
  } catch (error) {
    mostrarMensaje(alert, error);
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#download-report").addEventListener("click", async (event) => {
  if (!lastReport) return;
  const button = event.currentTarget;
  button.disabled = true;
  button.textContent = "Preparando el reporte…";
  try {
    const range = rangoPeriodoCR(document.querySelector("#period-filter").value);
    if (lastReportPeriod !== `${range.desde}/${range.hasta}`) await refreshReport();
    await generarPDFFinanciero(lastReport.transacciones, lastReport.resumen, range);
    mostrarMensaje(alert, "¡Listo! El reporte financiero se descargó en CRC.", "success");
  } catch (error) {
    mostrarMensaje(alert, error);
  } finally {
    button.disabled = false;
    button.textContent = "Descargar PDF en CRC";
  }
});

document.querySelector("#dashboard-barber-cards").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-pay-barber]");
  if (!button) return;
  const name = button.dataset.payBarber;
  if (!window.confirm(`¿Querés pagar ahora todas las comisiones pendientes de ${name}, de cualquier fecha?`)) return;
  button.disabled = true;
  button.textContent = "Liquidando pagos…";
  try {
    const count = await marcarPagosBarberoPendientes(name);
    allTransactions = await obtenerTransacciones();
    mostrarMensaje(
      alert,
      count ? `¡Listo! Se liquidaron ${count} atenciones pendientes de ${name}.` : `${name} no tiene pagos pendientes.`,
      "success"
    );
    await refreshPeriod();
    renderBarberCards(employeeSnapshot, allTransactions);
    if (window.location.hash === "#finanzas") await refreshReport();
  } catch (error) {
    mostrarMensaje(alert, error);
  } finally {
    if (button.isConnected) {
      button.disabled = false;
      button.textContent = "Pagar todo lo pendiente";
    }
  }
});

window.addEventListener("hashchange", renderDashboardView);
renderDashboardView();
cargarPanel().catch((error) => mostrarMensaje(alert, error));
