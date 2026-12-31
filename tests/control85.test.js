// Control 8.5: fijos que bajan la Uala y su reparto por período.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pagosDesdeUala, sumaFijos, ajustarUala } from '../src/control85.js';

const app = { monthly: { '2026-12': { ingresos: { julieta: '1000000' } } }, gastosRecurrentes: {}, ajustes: {}, detalleFijos: {} };

test('pagos desde Uala: solo lo que excede el sueldo del mes, con la fecha de pago', () => {
  const todas = [
    { id: '2026-12|alquiler', fecha: '2026-12-05', monto: 400000, pagado: true, fechaPago: '2026-12-02' },
    { id: '2026-12|nicolas', fecha: '2026-12-10', monto: 700000, pagado: true, fechaPago: '2026-12-06' },
  ];
  assert.deepEqual(pagosDesdeUala(app, todas), [{ id: '2026-12|nicolas', fecha: '2026-12-06', monto: 100000 }]);
});

test('pagos no marcados no bajan la Uala', () => {
  const todas = [{ id: '2026-12|segundo', fecha: '2026-12-10', monto: 2000000, pagado: false, fechaPago: null }];
  assert.deepEqual(pagosDesdeUala(app, todas), []);
});

test('sumaFijos usa el rango (desde, hasta]', () => {
  const p = [{ id: 'x', fecha: '2026-12-06', monto: 100000 }];
  assert.equal(sumaFijos(p, '2026-12-01', '2026-12-06'), 100000);
  assert.equal(sumaFijos(p, '2026-12-06', '2026-12-31'), 0);
});

test('ajustarUala descuenta los fijos del período y recalcula el hormiga', () => {
  const periodos = [{ fechaInicio: '2026-12-01', fechaFin: '2026-12-10', esperado: 500000, saldoReal: 400000 }];
  const [p] = ajustarUala(periodos, [{ id: 'x', fecha: '2026-12-06', monto: 100000 }]);
  assert.equal(p.fijos, 100000);
  assert.equal(p.esperado, 400000);
  assert.equal(p.diferencia, 0);
});
