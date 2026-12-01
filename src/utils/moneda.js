const formatoColones = new Intl.NumberFormat("es-CR", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
});

export function formatearColones(valor) {
  const monto = Number(valor);
  if (!Number.isFinite(monto)) return "₡0";
  const numero = formatoColones.format(monto).replace(/[\s\u00a0\u202f]/g, ".");
  return `₡${numero}`;
}
