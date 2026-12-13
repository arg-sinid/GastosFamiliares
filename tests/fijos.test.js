// Gastos fijos con detalle (Segundo, Nicolás…): la suma de los items es el importe, se trae del mes anterior y suma en Gastos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolverMes, generarObligaciones, construirSituacion, calcularResultadoMensual } from '../src/motor.js';
import { EMPTY_DATA, itemsFijoDetalle, itemsDeFijos, itemsDelMes, agruparItems, totalDetalle } from '../src/utils.js';

const it = (id, concepto, monto, categoria = 'Otros', emoji = '📦') => ({ id, concepto, monto, categoria, emoji });
const det = { '2026-11|segundo': [it('a', 'Cuota auto', 200000), it('b', 'Seguro auto', 130000, 'Mantenimiento', '🔧')] };

test('detalle: un mes sin detalle trae el del último mes anterior que lo tenga; un detalle vacío guardado corta la herencia', () => {
  const r = itemsFijoDetalle(det, '2026-12', 'segundo');
  assert.equal(r.heredado, true); assert.equal(r.desde, '2026-11'); assert.equal(totalDetalle(r.items), 330000);
  assert.equal(itemsFijoDetalle(det, '2027-02', 'segundo').desde, '2026-11');          // salta meses sin detalle
  assert.equal(itemsFijoDetalle(det, '2026-10', 'segundo').items.length, 0);           // hacia atrás no hereda
  const propio = itemsFijoDetalle({ ...det, '2026-12|segundo': [it('c', 'Solo cuota', 100000)] }, '2026-12', 'segundo');
  assert.equal(propio.heredado, false); assert.equal(totalDetalle(propio.items), 100000);
  const vacio = itemsFijoDetalle({ ...det, '2026-12|segundo': [] }, '2027-01', 'segundo');
  assert.equal(vacio.items.length, 0);                                                  // [] explícito: sin detalle, no sigue buscando atrás
});

test('detalle: la suma de los items pisa el importe manual y alimenta el resultado y las obligaciones', () => {
  const app = { ...EMPTY_DATA(), detalleFijos: det, monthly: { '2026-12': { ingresos: {}, gastos: { segundo: '999', alquiler: '500000' } } },
    vencimientos: { segundo: { dia: 4, mesSiguiente: true } } };
  const mes = resolverMes(app.monthly, {}, {}, '2026-12', {}, app.detalleFijos);
  assert.equal(mes.gastos.segundo, '330000'); assert.equal(mes.gastos.alquiler, '500000');
  assert.equal(calcularResultadoMensual({ appData: app, zapiaData: [], tarjetasData: [], mesKey: '2026-12' }).gastos.fijos, 830000);
  const ob = generarObligaciones({ appData: app, tarjetasData: [], hoyStr: '2026-12-13' }).todas.find(o => o.key === 'segundo' && o.periodo === '2026-12');
  assert.equal(ob.monto, 330000); assert.equal(ob.fuente, 'detalle'); assert.equal(ob.tipo, 'definitivo');
  const fut = generarObligaciones({ appData: app, tarjetasData: [], hoyStr: '2026-12-13' }).todas.find(o => o.key === 'segundo' && o.periodo === '2027-01');
  assert.equal(fut.tipo, 'provisorio');                                                  // enero se trae de noviembre: estimado hasta que se edite
});

test('detalle: los items suman al total del mes en Gastos, con su categoría (Seguro auto → Mantenimiento)', () => {
  const fijos = itemsDeFijos(det, '2026-12', ['nicolas', 'segundo'], { segundo: 'Segundo' });
  assert.equal(fijos.length, 2); assert.equal(fijos[0].origen, 'fijo'); assert.equal(fijos[0].fijoLabel, 'Segundo');
  const zapia = [{ id: 'z', fecha: '2026-12-02', que: 'Super', costo: 1000, quien: 'Germán', medio: 'transferencia' }];
  const items = itemsDelMes(zapia, [], {}, '2026-12', fijos);
  assert.equal(items.reduce((s, i) => s + i.monto, 0), 331000);
  const g = agruparItems(items, {});
  assert.equal(g['Mantenimiento'].total, 130000); assert.equal(g['Otros'].total, 200000);
  assert.equal(itemsDelMes(zapia, [], {}, '2026-12').length, 1);                         // sin fijos, igual que antes
});

test('detalle: el sueldo y el ciclo siguen funcionando con fijos con detalle', () => {
  const app = { ...EMPTY_DATA(), detalleFijos: det, ajustes: { sueldoJulieta: 500000 }, vencimientos: { segundo: { dia: 10, mesSiguiente: false } } };
  const c = construirSituacion({ appData: app, zapiaData: [], tarjetasData: [], mesKey: '2026-12', hoyStr: '2026-12-05' }).ciclo;
  assert.equal(c.pendientes, 330000); assert.equal(c.sueldo.monto, 500000);
});
