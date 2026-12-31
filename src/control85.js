// Control 8.5: cálculos propios de la pantalla Control. No modifica el motor: suma a la conciliación de Julieta los fijos
// que salieron de la Uala (los que excedieron el sueldo de ese mes) y arma los totales del mes para Julieta y Germán.
import { n } from './utils.js';
import { resolverMes, brutoUberDiDiMes, esTransferencia, esEfectivo } from './motor.js';

// Pagos de fijos que bajaron la Uala, por fecha de pago. Misma regla que la bolsa del sueldo en calcularCiclo:
// cada mes, el sueldo paga los fijos en orden de pago; lo que excede el sueldo sale de la Uala.
export const pagosDesdeUala = (appData, todas) => {
  const meses = [...new Set((todas || []).map(o => o.fecha.slice(0, 7)))].sort();
  const salida = [];
  meses.forEach(mes => {
    const m = resolverMes(appData.monthly, appData.gastosRecurrentes, {}, mes, appData.ajustes || {}, appData.detalleFijos);
    let bolsa = n(m.ingresos.julieta);
    todas.filter(o => o.pagado && o.fecha.slice(0, 7) === mes)
      .sort((a, b) => String(a.fechaPago || a.fecha).localeCompare(String(b.fechaPago || b.fecha)) || a.fecha.localeCompare(b.fecha))
      .forEach(o => {
        const toma = Math.min(bolsa, o.monto);
        bolsa -= toma;
        const resto = o.monto - toma;
        if (resto > 0) salida.push({ id: o.id, fecha: String(o.fechaPago || o.fecha), monto: resto });
      });
  });
  return salida;
};

// Suma de fijos pagados desde la Uala en (desde, hasta]. Mismo criterio de rango que las conciliaciones.
export const sumaFijos = (pagos, desde, hasta) =>
  (pagos || []).filter(p => p.fecha > desde && p.fecha <= hasta).reduce((s, p) => s + p.monto, 0);
const sumaFijosMes = (pagos, mes) =>
  (pagos || []).filter(p => p.fecha.slice(0, 7) === mes).reduce((s, p) => s + p.monto, 0);

// Julieta: el saldo esperado de cada período descuenta los fijos que salieron de la Uala dentro del período.
export const ajustarUala = (periodos, pagos) => (periodos || []).map(p => {
  const fijos = sumaFijos(pagos, p.fechaInicio, p.fechaFin);
  const esperado = p.esperado - fijos;
  return { ...p, fijos, esperado, diferencia: p.saldoReal - esperado };
});
export const ajustarAbierto = (abierto, pagos, hoyStr) => {
  if (!abierto) return null;
  const fijos = sumaFijos(pagos, abierto.fechaInicio, hoyStr);
  return { ...abierto, fijos, esperado: abierto.esperado - fijos };
};

// Resultado del mes de Julieta. El hormiga acumulado suma las conciliaciones cerradas que terminan en ese mes.
export const resumenMesUala = ({ appData, zapiaData, periodos, pagos, mes }) => {
  const enM = f => !!f && f.slice(0, 7) === mes;
  const ud = (appData.uberDiDi || []).filter(r => enM(r.fecha));
  const cerr = (periodos || []).filter(p => enM(p.fechaFin));
  return {
    transferido: ud.reduce((s, r) => s + n(r.transferencia), 0),
    deposito: ud.reduce((s, r) => s + n(r.efectivoCierreMes), 0),
    gastosJulieta: (zapiaData || []).filter(r => enM(r.fecha) && r.quien === 'Julieta' && esTransferencia(r.medio))
      .reduce((s, r) => s + n(r.costo), 0),
    fijos: sumaFijosMes(pagos, mes),
    hormiga: cerr.reduce((s, p) => s + p.diferencia, 0),
    cerradas: cerr.length,
  };
};

// Resultado del mes de Germán (efectivo y transferencia). El hormiga acumulado suma las conciliaciones cerradas del mes.
export const resumenMesEfectivo = ({ appData, zapiaData, periodos, mes }) => {
  const enM = f => !!f && f.slice(0, 7) === mes;
  const ud = (appData.uberDiDi || []).filter(r => enM(r.fecha));
  const z = (zapiaData || []).filter(r => enM(r.fecha));
  const sumZ = pred => z.filter(pred).reduce((s, r) => s + n(r.costo), 0);
  const cerr = (periodos || []).filter(p => enM(p.fechaFin));
  return {
    bruto: brutoUberDiDiMes(appData.uberDiDi, mes),
    transferido: ud.reduce((s, r) => s + n(r.transferencia), 0),
    deposito: ud.reduce((s, r) => s + n(r.efectivoCierreMes), 0),
    gastosGermanTransf: sumZ(r => r.quien === 'Germán' && esTransferencia(r.medio)),
    gastosGermanEf: sumZ(r => r.quien === 'Germán' && esEfectivo(r.medio)),
    gastosJulietaEf: sumZ(r => r.quien === 'Julieta' && esEfectivo(r.medio)),
    hormiga: cerr.reduce((s, p) => s + p.diferencia, 0),
    cerradas: cerr.length,
  };
};
