// Saldos declarado vs estimado, y ubicación de los gastos en la semana y el mes correctos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularSaldos, construirSituacion, calcularDisponibilidad } from '../src/motor.js';
import { EMPTY_DATA, itemsDelMes, itemsDeLaSemana, getMonday, weekDates, dateStr } from '../src/utils.js';

// Caso del usuario (no son valores fijos del código): al 22/11, $92.000 de efectivo y $450.000 en Uala.
const decl = (fecha, efectivo) => ({ id:'d'+fecha, fecha, uber:0, didi:0, total:0, transferencia:0, efectivoEnMano:efectivo, efectivoDeclarado:true, efectivoCierreMes:0 });
const gasto = (fecha, quien, que, costo, medio) => ({ id:`${fecha}${que}${costo}`, fecha, hora:'12:00', quien, que, costo, medio });
const appBase = (extra = {}) => ({ ...EMPTY_DATA(), saldoJulieta:{ '2026-11-22': 450000 }, uberDiDi:[ decl('2026-11-22', 92000) ], ...extra });
const zapia = [
  gasto('2026-11-23', 'Germán', 'GNC', 7000, 'efectivo'),
  gasto('2026-11-23', 'Germán', 'GNC', 10000, 'efectivo'),
  gasto('2026-11-24', 'Germán', 'Barrio chino', 50000, 'efectivo'),
  gasto('2026-11-24', 'Julieta', 'Sanguchitos', 9000, 'transferencia'),
];
const saldos = (app, z, hastaFecha) => calcularSaldos({ saldoJulieta: app.saldoJulieta, uberDiDi: app.uberDiDi, zapiaData: z, hastaFecha });

test('saldos: el declarado se conserva y el estimado descuenta cada gasto de su medio (efectivo → efectivo, transferencia → Uala)', () => {
  const s = saldos(appBase(), zapia, '2026-11-24');
  assert.deepEqual(s.efectivo.declarado, { fecha:'2026-11-22', valor:92000 });
  assert.deepEqual(s.uala.declarado, { fecha:'2026-11-22', valor:450000 });
  assert.equal(s.efectivo.estimado.valor, 25000);                 // 92.000 − 7.000 − 10.000 − 50.000
  assert.equal(s.uala.estimado.valor, 441000);                    // 450.000 − 9.000
  assert.equal(s.efectivo.diferencia, -67000); assert.equal(s.uala.diferencia, -9000);
  assert.equal(s.efectivo.estimado.fecha, '2026-11-24'); assert.equal(s.efectivo.estimado.desde, '2026-11-22');
  assert.equal(s.totalDeclarado, 542000); assert.equal(s.totalEstimado, 466000); assert.equal(s.diferencia, -76000);
  // El efectivo NO baja por la transferencia ni la Uala por el efectivo (cada gasto cuenta una sola vez).
  assert.equal(s.efectivo.estimado.gastosEfectivoGerman, 67000); assert.equal(s.efectivo.estimado.gastosEfectivoJulieta, 0);
  assert.equal(s.uala.estimado.gastosJulieta, 9000);
});

test('saldos: el declarado no cambia al cargar gastos posteriores (disponibilidad real intacta)', () => {
  const app = appBase();
  const antes = calcularDisponibilidad({ saldoJulieta: app.saldoJulieta, uberDiDi: app.uberDiDi, hastaFecha:'2026-11-22' });
  const despues = calcularDisponibilidad({ saldoJulieta: app.saldoJulieta, uberDiDi: app.uberDiDi, hastaFecha:'2026-11-24' });
  assert.deepEqual(antes, despues); assert.equal(despues.total, 542000);
});

test('saldos: no se descuentan dos veces los gastos ya incluidos en la declaración (misma fecha o anteriores)', () => {
  const z = [ gasto('2026-11-21', 'Germán', 'previo', 3000, 'efectivo'), gasto('2026-11-22', 'Germán', 'del día de la declaración', 4000, 'efectivo'),
              gasto('2026-11-22', 'Julieta', 'transf del día', 2000, 'transferencia'), ...zapia ];
  const s = saldos(appBase(), z, '2026-11-24');
  assert.equal(s.efectivo.estimado.valor, 25000); assert.equal(s.uala.estimado.valor, 441000);
});

test('saldos: una nueva declaración reinicia el cálculo desde SU fecha', () => {
  const app = appBase({ saldoJulieta:{ '2026-11-22': 450000, '2026-11-24': 445000 }, uberDiDi:[ decl('2026-11-22', 92000), decl('2026-11-24', 30000) ] });
  const z = [ ...zapia, gasto('2026-11-25', 'Germán', 'Nafta', 5000, 'efectivo'), gasto('2026-11-25', 'Julieta', 'Farmacia', 1000, 'transferencia') ];
  const s = saldos(app, z, '2026-11-25');
  assert.deepEqual(s.efectivo.declarado, { fecha:'2026-11-24', valor:30000 });
  assert.equal(s.efectivo.estimado.desde, '2026-11-24'); assert.equal(s.efectivo.estimado.valor, 25000);   // solo el gasto del 25/11
  assert.equal(s.uala.estimado.valor, 444000);
  // el mismo cálculo a la fecha de la declaración no suma nada: estimado = declarado
  const mismo = saldos(app, z, '2026-11-24');
  assert.equal(mismo.efectivo.estimado.valor, 30000); assert.equal(mismo.efectivo.conMovimientos, false);
});

test('saldos: lo fechado en el futuro no se descuenta todavía', () => {
  const s = saldos(appBase(), [ ...zapia, gasto('2026-12-02', 'Germán', 'futuro', 8000, 'efectivo') ], '2026-11-24');
  assert.equal(s.efectivo.estimado.valor, 25000);
});

test('saldos: los gastos de Germán por transferencia NO bajan la Uala (salen del bruto antes de transferir) pero quedan informados', () => {
  const s = saldos(appBase(), [ gasto('2026-11-24', 'Germán', 'Sanguchitos', 9000, 'transferencia') ], '2026-11-24');
  assert.equal(s.uala.estimado.valor, 450000); assert.equal(s.uala.estimado.gastosGermanTransf, 9000);
});

test('saldos: el efectivo ganado en Uber/DiDi no infla el estimado a mitad de semana; el depósito de fin de mes sí lo baja', () => {
  const app = appBase({ uberDiDi:[ decl('2026-11-22', 92000), { id:'u', fecha:'2026-11-23', uber:80000, didi:20000, total:100000, transferencia:0, efectivoCierreMes:0 },
                                   { id:'c', fecha:'2026-11-30', uber:0, didi:0, total:0, transferencia:0, efectivoCierreMes:20000 } ] });
  const s = saldos(app, [], '2026-11-30');
  assert.equal(s.efectivo.estimado.valor, 92000 - 20000);
  assert.equal(s.uala.estimado.valor, 450000 + 20000);            // el depósito entra a la Uala
});

test('saldos: sin declaraciones no hay estimado (no se inventa un saldo)', () => {
  const s = saldos({ ...EMPTY_DATA() }, zapia, '2026-11-24');
  assert.equal(s.uala, null); assert.equal(s.efectivo, null); assert.equal(s.totalEstimado, 0);
});

test('situación: expone declarado y estimado a la fecha de hoy', () => {
  const s = construirSituacion({ appData: appBase(), zapiaData: zapia, tarjetasData: [], mesKey:'2026-11', hoyStr:'2026-11-24' });
  assert.equal(s.saldos.efectivo.estimado.valor, 25000); assert.equal(s.saldos.uala.estimado.valor, 441000);
  assert.equal(s.disponibilidad.total, 542000);
});

test('semana y mes: los gastos del 23/11 y 24/11 caen en la semana 23–29/11 y en noviembre, no en la semana anterior', () => {
  const sem = d => weekDates(getMonday(new Date(d + 'T12:00:00'))).map(dateStr);
  const actual = sem('2026-11-24'), anterior = sem('2026-11-17');
  assert.equal(actual[0], '2026-11-23'); assert.equal(actual[6], '2026-11-29');
  assert.equal(itemsDeLaSemana(zapia, [], {}, actual).length, 4);
  assert.equal(itemsDeLaSemana(zapia, [], {}, anterior).length, 0);
  const mes = itemsDelMes(zapia, [], {}, '2026-11');
  assert.equal(mes.length, 4); assert.equal(mes.reduce((a,i) => a + i.monto, 0), 76000);
});
