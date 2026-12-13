// Carga semanal de Auto y Uala con transferencias posteriores a la declaración.
import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularSemanaAuto, construirSituacion, calcularPeriodoAbierto } from '../src/motor.js';
import { EMPTY_DATA } from '../src/utils.js';

const reg = (fecha, o = {}) => ({ id: fecha, fecha, uber: 0, didi: 0, total: 0, transferencia: 0, efectivoEnMano: 0, efectivoDeclarado: false, efectivoCierreMes: 0, ...o });

test('semana: efectivo que sumó, ganancia neta y referencia de transferencia', () => {
  // domingo 06/12 declaró 100.000 de efectivo; en la semana se gastaron 60.000 en efectivo; hoy declara 120.000
  const registros = [reg('2026-12-06', { efectivoEnMano: 100000, efectivoDeclarado: true })];
  const zapia = [{ id: 'z1', fecha: '2026-12-08', quien: 'Germán', costo: 40000, medio: 'efectivo' }, { id: 'z2', fecha: '2026-12-09', quien: 'Julieta', costo: 20000, medio: 'efectivo' },
                 { id: 'z3', fecha: '2026-12-10', quien: 'Germán', costo: 10000, medio: 'transferencia' }];
  const s = calcularSemanaAuto({ uberDiDi: registros, zapiaData: zapia, fecha: '2026-12-13', uber: 300000, didi: 100000, horas: 40, transferencia: 250000, efectivo: '120000' });
  assert.equal(s.prevFecha, '2026-12-06'); assert.equal(s.bruto, 400000);
  assert.equal(s.efectivoSumado, 120000 - 100000 + 60000);          // 80.000
  assert.equal(s.neta, 250000 + 80000); assert.equal(s.porHora, 330000 / 40);
  assert.equal(s.referenciaTransferencia, 400000 - 10000 - 80000);   // bruto neto − efectivo que sumó
});

test('semana: sin declaración previa de efectivo es punto de partida; recargar el mismo domingo no se cuenta contra sí mismo', () => {
  const s = calcularSemanaAuto({ uberDiDi: [], zapiaData: [], fecha: '2026-12-13', uber: 100, didi: 0, transferencia: 70, efectivo: '30' });
  assert.equal(s.efectivoSumado, null); assert.equal(s.neta, 70); assert.equal(s.referenciaTransferencia, null);
  const mismo = [reg('2026-12-13', { efectivoEnMano: 999, efectivoDeclarado: true })];
  assert.equal(calcularSemanaAuto({ uberDiDi: mismo, zapiaData: [], fecha: '2026-12-13', efectivo: '5' }).prevFecha, null);
});

test('Principal: la Uala estimada suma lo que Germán transfirió después de la declaración y coincide con el período abierto de Control', () => {
  const app = { ...EMPTY_DATA(), saldoJulieta: { '2026-12-06': 800000 }, uberDiDi: [reg('2026-12-13', { transferencia: 100000 })] };
  const zapia = [{ id: 'z', fecha: '2026-12-08', quien: 'Julieta', costo: 60000, medio: 'transferencia' }];
  const situ = construirSituacion({ appData: app, zapiaData: zapia, tarjetasData: [], mesKey: '2026-12', hoyStr: '2026-12-14' });
  assert.equal(situ.ciclo.uala.valor, 800000 + 100000 - 60000);
  assert.equal(situ.ciclo.uala.valor, calcularPeriodoAbierto(app.saldoJulieta, app.uberDiDi, zapia, '2026-12-14').esperado);
});
