import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categorizarMovimientoTarjeta, categorizarItem, categoriaEditable } from '../src/categorias.js';

test('tarjeta: cuota sin categoría guardada cae en Cuotas', () => {
  assert.equal(categorizarMovimientoTarjeta({ comercio:'TIENDA', cuotas:'03/06', tipoMovimiento:'compra' }, {}).categoria, 'Cuotas');
});
test('tarjeta: cuota reclasificada gana sobre Cuotas', () => {
  const cats = { TIENDA: { categoria:'Hogar', emoji:'🏠' } };
  assert.equal(categorizarMovimientoTarjeta({ comercio:'TIENDA', cuotas:'03/06', tipoMovimiento:'compra' }, cats).categoria, 'Hogar');
});
test('tarjeta: financieros no se reclasifican aunque haya categoría guardada', () => {
  const cats = { INTERES: { categoria:'Hogar', emoji:'🏠' } };
  assert.equal(categorizarMovimientoTarjeta({ comercio:'INTERES', cuotas:'', tipoMovimiento:'interes' }, cats).categoria, 'Pagos/Impuestos/Intereses');
  assert.equal(categoriaEditable({ origen:'tarjeta', tipoMovimiento:'pago', cuotas:'' }), false);
  assert.equal(categoriaEditable({ origen:'tarjeta', tipoMovimiento:'compra', cuotas:'03/06' }), true);
});
test('fijo: la categoría se guarda por concepto, como Zapia', () => {
  const item = { origen:'fijo', key:'Seguro auto', categoria:'Otros', emoji:'📦' };
  assert.equal(categorizarItem(item, {}).categoria, 'Otros');
  assert.equal(categorizarItem(item, { 'Seguro auto': { categoria:'Mantenimiento', emoji:'🔧' } }).categoria, 'Mantenimiento');
});
