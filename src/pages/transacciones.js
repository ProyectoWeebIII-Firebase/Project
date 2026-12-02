import { getDocs, collection } from "firebase/firestore";
import { db } from "../config/firebase.js";
import { protegerPagina, mostrarMensaje } from "../guards/authGuard.js";
import { logout } from "../services/authService.js";
import {
  obtenerDetalleAtencion,
  obtenerServiciosRealizados,
  obtenerTransacciones,
  registrarTransaccion
} from "../services/transaccionesService.js";
import { listarMateriales } from "../services/materialesService (2).js";
import { listarBarberos } from "../services/barberosService (2).js";
import {
  escaparHtml as escapeHtml,
  fechaClaveCR,
  fechaHoraInputCR,
  formatearColones,
  formatearFechaCR,
  normalizarNombreBarbero,
  rangoPeriodoCR
} from "../utils/formatters.js";

const alert = document.querySelector("[data-alert]");
const attendanceForm = document.querySelector("#transaction-form");
const expenseForm = document.querySelector("#expense-form");
let services = [];
let barberos = [];
let allTransactions = [];
let previousMatchedBarber = "";

document.querySelector("[data-logout]").addEventListener("click", logout);

function fechaValor(value) {
  return value?.toDate ? value.toDate() : new Date(value);
}

function esAtencion(item) {
  return item.tipo === "ingreso" && obtenerServiciosRealizados(item).length > 0;
}

function etiquetaLiquidacion(item) {
  if (item.estado === "anulada") return "Anulada";
  if (item.estado !== "completada") return "Pendiente";
  if (Number(item.pagoBarbero || 0) <= 0) return "Sin comisión";
  return item.estadoPagoBarbero === "pagado" ? "Pagado" : "Pendiente de pago";
}

function barberoActivo(barbero) {
  return barbero.activo !== false && barbero.estado !== "inactivo";
}

function renderBarberos() {
  const datalist = document.querySelector("#barber-suggestions");
  datalist.replaceChildren();
  barberos.forEach((barbero) => {
    const option = document.createElement("option");
    option.value = barbero.nombre;
    datalist.append(option);
  });
  document.querySelector("#barber-empty").hidden = barberos.length > 0;
}

function renderServicios() {
  const select = document.querySelector("#primary-service");
  select.replaceChildren(new Option("Elegí un servicio", ""));
  services.forEach((service) => {
    select.add(new Option(`${service.nombre} · ${formatearColones(service.precio)}`, service.id));
  });
  document.querySelector("#service-empty").hidden = services.length > 0;
  renderServiciosAdicionales();
}

function renderServiciosAdicionales() {
  const primaryId = document.querySelector("#primary-service").value;
  const container = document.querySelector("#additional-services");
  const selectedIds = new Set(
    [...container.querySelectorAll('input[name="serviciosAdicionales"]:checked')]
      .map((input) => input.value)
  );
  container.replaceChildren();
  services.filter((service) => service.id !== primaryId).forEach((service) => {
    const label = document.createElement("label");
    label.className = "service-option";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.name = "serviciosAdicionales";
    checkbox.value = service.id;
    checkbox.checked = selectedIds.has(service.id);
    const details = document.createElement("span");
    details.className = "service-option__details";
    const name = document.createElement("strong");
    name.textContent = service.nombre;
    const price = document.createElement("span");
    price.textContent = formatearColones(service.precio);
    details.append(name, price);
    label.append(checkbox, details);
    container.append(label);
  });
}

function getSelectedServices() {
  const primaryId = document.querySelector("#primary-service").value;
  const additionalIds = [...document.querySelectorAll('#additional-services input[name="serviciosAdicionales"]:checked')]
    .map((input) => input.value);
  return [primaryId, ...additionalIds]
    .filter(Boolean)
    .map((id) => services.find((service) => service.id === id))
    .filter(Boolean);
}

function updatePriceFromCatalog() {
  const selected = getSelectedServices();
  const priceInput = document.querySelector("#attendance-price");
  priceInput.value = selected.length
    ? String(selected.reduce((total, service) => total + Number(service.precio), 0))
    : "";
  updatePreview();
}

function updatePreview() {
  const selected = getSelectedServices();
  const summary = document.querySelector("#combo-summary");
  const rate = Number(document.querySelector("#commission-rate").value || 0);
  const charged = Number(document.querySelector("#attendance-price").value || 0);
  const validAmount = Number.isFinite(charged) && charged > 0;
  const payout = validAmount && Number.isFinite(rate) ? Math.round(charged * rate / 100) : 0;
  summary.hidden = selected.length === 0;
  document.querySelector("#combo-details").textContent =
    selected.map((service) => service.nombre).join(" + ") || "—";
  document.querySelector("#combo-total").textContent = formatearColones(validAmount ? charged : 0);
  document.querySelector("#combo-pay").textContent = formatearColones(payout);
  document.querySelector("#combo-gain").textContent = formatearColones(validAmount ? charged - payout : 0);
}

function actualizarBarberoSeleccionado() {
  const nameInput = document.querySelector("#barber-name");
  const idInput = document.querySelector("#barber-id");
  const commissionInput = document.querySelector("#commission-rate");
  const commissionHint = document.querySelector("#commission-hint");
  const selected = barberos.find((barbero) =>
    normalizarNombreBarbero(barbero.nombre) === normalizarNombreBarbero(nameInput.value)
  );
  idInput.value = selected?.id || "";

  if (selected) {
    const rate = selected.porcentajeComision;
    commissionInput.value = String(rate);
    commissionInput.readOnly = true;
    commissionHint.textContent = "Porcentaje tomado de la ficha del barbero.";
    previousMatchedBarber = selected.id;
  } else {
    if (previousMatchedBarber) commissionInput.value = "50";
    commissionInput.readOnly = false;
    commissionHint.textContent = "Nombre manual: confirmá el porcentaje; se guardará como parte de esta atención.";
    previousMatchedBarber = "";
  }
  updatePreview();
}

function renderMaterials(snapshot) {
  const select = document.querySelector("#expense-material");
  select.replaceChildren(new Option("No actualizar inventario", ""));
  snapshot.docs.forEach((item) => {
    const material = item.data();
    select.add(new Option(
      `${material.nombre || item.id} · existencias ${material.stockActual ?? "—"}`,
      item.id
    ));
  });
}

function populateHistoryBarbers() {
  const select = document.querySelector("#history-barber-filter");
  const selectedName = select.value;
  const names = new Map();
  barberos.forEach((barbero) => names.set(normalizarNombreBarbero(barbero.nombre), barbero.nombre));
  allTransactions.filter(esAtencion).forEach((item) => {
    const name = String(item.barberoNombre || "").trim().replace(/\s+/g, " ");
    const key = normalizarNombreBarbero(name);
    if (name && !names.has(key)) names.set(key, name);
  });
  select.replaceChildren(new Option("Todos los barberos", ""));
  [...names.values()].sort((a, b) => a.localeCompare(b, "es"))
    .forEach((name) => select.add(new Option(name, name)));
  const selectedKey = normalizarNombreBarbero(selectedName);
  const matchingName = [...names.values()].find((name) => normalizarNombreBarbero(name) === selectedKey);
  if (matchingName) select.value = matchingName;
}

function renderHistoryTotals(transactions) {
  const completed = transactions.filter((item) => item.estado === "completada");
  const servicesCount = completed.reduce(
    (total, item) => total + obtenerServiciosRealizados(item).length,
    0
  );
  const generated = completed.reduce(
    (total, item) => total + Number(item.montoTotal ?? item.monto ?? 0),
    0
  );
  const totalPay = completed.reduce((total, item) => total + Number(item.pagoBarbero || 0), 0);
  const paid = completed
    .filter((item) => item.estadoPagoBarbero === "pagado")
    .reduce((total, item) => total + Number(item.pagoBarbero || 0), 0);
  const pending = totalPay - paid;
  document.querySelector("#history-totals").innerHTML = `
    <article><span class="metric-label">Servicios realizados</span><strong>${servicesCount} ${servicesCount === 1 ? "servicio" : "servicios"}</strong></article>
    <article><span class="metric-label">Total generado</span><strong>${formatearColones(generated)}</strong></article>
    <article><span class="metric-label">Paga total a barberos</span><strong>${formatearColones(totalPay)}</strong></article>
    <article><span class="metric-label">Pendiente de pago</span><strong>${formatearColones(pending)}</strong></article>
    <article><span class="metric-label">Ya pagado</span><strong>${formatearColones(paid)}</strong></article>
  `;
}

function renderHistory() {
  const container = document.querySelector("#today-history");
  const selectedBarber = normalizarNombreBarbero(document.querySelector("#history-barber-filter").value);
  const period = rangoPeriodoCR(document.querySelector("#history-period-filter").value);
  const selectedDate = document.querySelector("#history-date-filter").value;
  const attentions = allTransactions
    .filter(esAtencion)
    .filter((item) => !selectedBarber || normalizarNombreBarbero(item.barberoNombre) === selectedBarber);
  const filtered = attentions.filter((item) => {
    const date = fechaClaveCR(fechaValor(item.fecha));
    if (period && (date < period.desde || date > period.hasta)) return false;
    return !selectedDate || date === selectedDate;
  });
  renderHistoryTotals(filtered);
  if (!filtered.length) {
    container.innerHTML = '<p class="empty-state">No hay servicios registrados con esos filtros.</p>';
    return;
  }
  container.innerHTML = `<table><thead><tr><th>Fecha y hora</th><th>Barbero</th><th>Servicio / combo</th><th>Precio histórico (₡)</th><th>Paga Barbero (₡)</th><th>Ganancia Dueño (₡)</th><th>Estado</th></tr></thead><tbody>
    ${filtered.map((item) => {
      const date = fechaValor(item.fecha);
      const total = Number(item.montoTotal ?? item.monto ?? 0);
      const payout = Number(item.pagoBarbero || 0);
      return `<tr>
        <td>${escapeHtml(formatearFechaCR(date, true))}</td>
        <td>${escapeHtml(item.barberoNombre || "—")}</td>
        <td>${escapeHtml(obtenerDetalleAtencion(item))}</td>
        <td>${formatearColones(total)}</td>
        <td>${formatearColones(payout)}</td>
        <td>${formatearColones(item.gananciaBarberia ?? total - payout)}</td>
        <td>${escapeHtml(etiquetaLiquidacion(item))}</td>
      </tr>`;
    }).join("")}
  </tbody></table>`;
}

function setDefaultDate() {
  document.querySelector("#transaction-date").value = fechaHoraInputCR();
}

function renderCashView() {
  const isHistory = window.location.hash === "#historial";
  document.querySelector("#register-view").hidden = isHistory;
  document.querySelector("#history-view").hidden = !isHistory;
  document.querySelector("[data-page-title]").textContent = isHistory ? "Historial de Servicios" : "Registrar Servicio";
  document.querySelector("[data-page-description]").textContent = isHistory
    ? "Consultá los servicios por barbero, fecha y precio histórico."
    : "Apuntá en segundos el trabajo que te dicta cada barbero.";
}

function activarPestana(nombre) {
  document.querySelectorAll(".tab-button").forEach((button) => {
    const active = button.dataset.tab === nombre;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });
  document.querySelector("#attendance-panel").hidden = nombre !== "attendance";
  document.querySelector("#expense-panel").hidden = nombre !== "expense";
}

async function cargarDatos() {
  const [serviceSnapshot, transactions] = await Promise.all([
    getDocs(collection(db, "servicios")),
    obtenerTransacciones()
  ]);
  const barberos = await listarBarberos();
  const materiales = await listarMateriales();
  const materialSnapshot = { docs: materiales.map((m) => ({ id: m.id, data: () => m })) };
  services = serviceSnapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .filter((service) => service.estado === "activo")
    .sort((a, b) => String(a.nombre || "").localeCompare(String(b.nombre || ""), "es"));
  barberos = employeeSnapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .filter(barberoActivo)
    .filter((barbero) => String(barbero.nombre || barbero.nombreCompleto || "").trim())
    .map((barbero) => ({
      ...barbero,
      nombre: String(barbero.nombre || barbero.nombreCompleto).trim(),
      porcentajeComision: Number(barbero.porcentajeComision ?? barbero.porcentaje ?? 50)
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  allTransactions = transactions;
  renderBarberos();
  renderServicios();
  renderMaterials(materialSnapshot);
  populateHistoryBarbers();
  renderHistory();
}

document.querySelectorAll(".tab-button").forEach((button) => {
  button.addEventListener("click", () => activarPestana(button.dataset.tab));
});

document.querySelector("#barber-name").addEventListener("input", actualizarBarberoSeleccionado);
document.querySelector("#barber-name").addEventListener("change", actualizarBarberoSeleccionado);
document.querySelector("#commission-rate").addEventListener("input", updatePreview);
document.querySelector("#primary-service").addEventListener("change", () => {
  renderServiciosAdicionales();
  updatePriceFromCatalog();
});
document.querySelector("#additional-services").addEventListener("change", updatePriceFromCatalog);
document.querySelector("#attendance-price").addEventListener("input", updatePreview);

document.querySelector("#history-barber-filter").addEventListener("change", renderHistory);
document.querySelector("#history-period-filter").addEventListener("change", renderHistory);
document.querySelector("#history-date-filter").addEventListener("change", renderHistory);
document.querySelector("#clear-history-filters").addEventListener("click", () => {
  document.querySelector("#history-barber-filter").value = "";
  document.querySelector("#history-period-filter").value = "all";
  document.querySelector("#history-date-filter").value = "";
  renderHistory();
});

attendanceForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = attendanceForm.querySelector('button[type="submit"]');
  const selectedServices = getSelectedServices();
  const formData = new FormData(attendanceForm);
  if (!selectedServices.length) {
    mostrarMensaje(alert, "Elegí al menos un servicio o combo para registrar la atención.");
    return;
  }
  const catalogTotal = selectedServices.reduce((total, service) => total + Number(service.precio), 0);
  if (Number(formData.get("monto")) > catalogTotal) {
    mostrarMensaje(alert, "El precio cobrado no puede superar el precio del catálogo.");
    return;
  }
  const data = {
    tipo: "ingreso",
    barberoId: formData.get("barberoId"),
    barberoNombre: String(formData.get("barberoNombre") || "").trim(),
    porcentajeComision: formData.get("porcentajeComision"),
    monto: formData.get("monto"),
    fecha: formData.get("fecha"),
    serviciosRealizados: selectedServices.map((service) => ({ servicioId: service.id }))
  };
  submitButton.disabled = true;
  submitButton.textContent = "Guardando servicio…";
  try {
    const result = await registrarTransaccion(data);
    attendanceForm.reset();
    document.querySelector("#barber-id").value = "";
    document.querySelector("#commission-rate").readOnly = false;
    document.querySelector("#commission-rate").value = "50";
    document.querySelector("#commission-hint").textContent = "Se carga desde su ficha; si el nombre es manual, confirmá el porcentaje.";
    previousMatchedBarber = "";
    renderServiciosAdicionales();
    setDefaultDate();
    updatePreview();
    mostrarMensaje(alert, `¡Pura vida! ${result.detalleCombo} quedó apuntado para ${result.barberoNombre}.`, "success");
    await cargarDatos();
  } catch (error) {
    mostrarMensaje(alert, error);
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Registrar Servicio";
  }
});

expenseForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = expenseForm.querySelector('button[type="submit"]');
  const data = Object.fromEntries(new FormData(expenseForm));
  submitButton.disabled = true;
  submitButton.textContent = "Guardando compra…";
  try {
    await registrarTransaccion({ ...data, tipo: "egreso" });
    expenseForm.reset();
    document.querySelector("#expense-quantity").value = "1";
    mostrarMensaje(alert, "¡Listo! La compra de insumos quedó anotada en caja.", "success");
    await cargarDatos();
  } catch (error) {
    mostrarMensaje(alert, error);
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Registrar compra de insumos";
  }
});

window.addEventListener("hashchange", renderCashView);
renderCashView();

async function iniciar() {
  const session = await protegerPagina();
  if (!session) return;
  setDefaultDate();
  document.querySelector("#history-period-filter").value = "today";
  try {
    await cargarDatos();
  } catch (error) {
    mostrarMensaje(alert, error);
  }
}

iniciar().catch((error) => mostrarMensaje(alert, error));
