// Ciclo de sueldo: el sueldo de Julieta paga primero los fijos; después baja la Uala. El sueldo siguiente entra al pagar el último fijo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { construirSituacion, calcularCiclo, generarObligaciones } from '../src/motor.js';
import { EMPTY_DATA } from '../src/utils.js';

const base = (o = {}) => ({ ...EMPTY_DATA(),
  ajustes: { sueldoJulieta: 1000000 },
  vencimientos: { alquiler: { dia: 5, mesSiguiente: false }, nicolas: { dia: 10, mesSiguiente: false }, segundo: { dia: 10, mesSiguiente: false } },
  monthly: { '2026-12': { ingresos: { julieta: '1000000' }, gastos: { alquiler: '400000', nicolas: '700000', segundo: '300000' } } },
  saldoJulieta: { '2026-12-03': 500000 },
  ...o });
const ciclo = (app, hoyStr, zap = []) => construirSituacion({ appData: app, zapiaData: zap, tarjetasData: [], mesKey: hoyStr.slice(0, 7), hoyStr }).ciclo;

test('ciclo: el sueldo absorbe los fijos pagados y solo el excedente posterior a la declaración baja la Uala', () => {
  const app = base({ pagosFijos: { '2026-12|alquiler': { fecha: '2026-12-02' }, '2026-12|nicolas': { fecha: '2026-12-06' } } });
  const c = ciclo(app, '2026-12-07');
  assert.equal(c.mes, '2026-12');
  assert.equal(c.sueldo.fechaCobro, '2026-12-01'); assert.equal(c.sueldo.restante, 0);
  // bolsa 1.000.000: alquiler 400k (antes de declarar) + nicolas 700k → 100k salen de la Uala (pago del 6, posterior a la declaración del 3)
  assert.equal(c.uala.fijos, 100000); assert.equal(c.uala.valor, 400000);
  assert.equal(c.pendientes, 300000);
  assert.equal(c.balance, 0 + 400000 + 0 - 300000); assert.equal(c.superavit, true);
});

test('ciclo: ejemplo del déficit (declara 500 mil, quedan vencimientos por 1 millón → déficit de 500 mil)', () => {
  const app = base({
    monthly: { '2026-12': { ingresos: { julieta: '400000' }, gastos: { alquiler: '400000', nicolas: '600000', segundo: '400000' } } },
    ajustes: { sueldoJulieta: 400000 },
    pagosFijos: { '2026-12|alquiler': { fecha: '2026-12-02' } } });
  const c = ciclo(app, '2026-12-04');
  assert.equal(c.sueldo.restante, 0); assert.equal(c.uala.valor, 500000);
  assert.equal(c.pendientes, 1000000); assert.equal(c.balance, -500000); assert.equal(c.superavit, false);
});

test('ciclo: la Uala puede quedar negativa (faltante real) y el efectivo suma', () => {
  const app = base({ saldoJulieta: { '2026-12-03': 100000 },
    uberDiDi: [{ id: 'e', fecha: '2026-12-03', total: 0, transferencia: 0, efectivoEnMano: 50000, efectivoDeclarado: true }],
    pagosFijos: { '2026-12|alquiler': { fecha: '2026-12-04' }, '2026-12|nicolas': { fecha: '2026-12-05' } } });
  const zap = [{ id: 'z1', fecha: '2026-12-05', quien: 'Julieta', costo: 20000, medio: 'transferencia' }, { id: 'z2', fecha: '2026-12-06', quien: 'Germán', costo: 10000, medio: 'efectivo' }];
  const c = ciclo(app, '2026-12-07', zap);
  // bolsa 1.000.000 − 400k − 600k(de 700k) → 100k a la Uala; Uala = 100k − 20k − 100k = −20k; efectivo = 50k − 10k
  assert.equal(c.uala.valor, -20000); assert.equal(c.efectivo.valor, 40000);
  assert.equal(c.disponibilidad, 20000);
});

test('ciclo: el sueldo siguiente NO entra mientras quede un fijo impago, aunque cambie el mes', () => {
  const app = base({ monthly: { '2026-12': { ingresos: { julieta: '1000000' }, gastos: { alquiler: '400000', nicolas: '700000', segundo: '300000' } },
                                 '2027-01': { ingresos: {}, gastos: { alquiler: '400000' } } },
    pagosFijos: { '2026-12|alquiler': { fecha: '2026-12-02' }, '2026-12|nicolas': { fecha: '2026-12-09' } } });
  const c = ciclo(app, '2027-01-02');       // ya es enero pero 'segundo' de diciembre sigue impago
  assert.equal(c.mes, '2026-12'); assert.equal(c.cerrado, false);
  assert.equal(c.pendientes, 300000);
});

test('ciclo: al pagarse el último fijo se pasa al mes siguiente con el sueldo recurrente', () => {
  const app = base({ pagosFijos: { '2026-12|alquiler': { fecha: '2026-12-02' }, '2026-12|nicolas': { fecha: '2026-12-09' }, '2026-12|segundo': { fecha: '2026-12-10' } } });
  const c = ciclo(app, '2026-12-20');
  assert.equal(c.cerrado, true); assert.equal(c.mes, '2027-01');
  assert.equal(c.sueldo.monto, 1000000); assert.equal(c.sueldo.estado, 'pendiente'); assert.equal(c.sueldo.fechaCobro, '2027-01-01');
});

test('ciclo: pagos anteriores a la declaración no bajan la Uala dos veces; sin declaración no hay Uala', () => {
  const app = base({ saldoJulieta: { '2026-12-10': 800000 }, pagosFijos: { '2026-12|alquiler': { fecha: '2026-12-02' }, '2026-12|nicolas': { fecha: '2026-12-04' }, '2026-12|segundo': { fecha: '2026-12-05' } } });
  assert.equal(ciclo(app, '2026-12-11').uala.valor, 800000);       // 1.400.000 de fijos: 400.000 al excedente, pero fue antes de declarar
  assert.equal(ciclo(base({ saldoJulieta: {} }), '2026-12-11').uala, null);
});
