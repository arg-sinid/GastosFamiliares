import { useState } from 'react';
import { $$, n, hoy, fmtDate } from '../utils.js';
import { construirSituacion, declaracionesEfectivo } from '../motor.js';
import { DiferenciaBox } from '../components/conciliacion.jsx';
import { pagosDesdeUala, ajustarUala, ajustarAbierto, resumenMesUala, resumenMesEfectivo } from '../control85.js';

const fd = f => fmtDate(new Date(f + 'T12:00:00'));
const fdl = f => f.split('-').reverse().join('/');
const neg = v => v < 0 ? `-${$$(Math.abs(v))}` : $$(v);
const nombreMes = m => { const [y, mm] = m.split('-').map(Number); return new Date(y, mm - 1, 1).toLocaleString('es-AR', { month: 'long', year: 'numeric' }); };
const corteDe = (m, hoyStr) => m === hoyStr.slice(0, 7) ? hoyStr : `${m}-${String(new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0).getDate()).padStart(2, '0')}`;

const Bloque = ({ titulo, color, detalle }) => (
  <div className={`${color} text-white rounded-2xl px-4 py-3 mb-3 flex justify-between items-center`}>
    <span className="font-extrabold text-[15px]">{titulo}</span>
    <span className="text-[11px] opacity-80 text-right">{detalle}</span>
  </div>
);
const Tarjeta = ({ children }) => <div className="bg-white rounded-2xl overflow-hidden mb-3.5 shadow-sm">{children}</div>;
const Cabecera = ({ children, color }) => <div className={`${color} text-white px-4 py-2.5 font-bold text-[13px]`}>{children}</div>;
const Encabezado = ({ children, abierto }) => (
  <div className={`px-4 py-2 text-[11px] font-bold uppercase tracking-wide ${abierto ? 'bg-[#FFFBF5] text-accent-strong' : 'bg-paper text-muted'}`}>{children}</div>
);
const Fila = ({ label, valor, color, bold, onClick }) => (
  <div onClick={onClick} className={`flex justify-between items-center px-4 py-2 border-t border-border-soft bg-white ${onClick ? 'cursor-pointer touch-manipulation' : ''}`}>
    <span className={`text-[13px] ${bold ? 'font-bold text-ink' : 'text-muted'}`}>{label}{onClick ? ' ›' : ''}</span>
    <span className={`text-[13px] tabular-nums ${bold ? 'font-extrabold' : 'font-bold'}`} style={{ color: color || 'var(--color-ink)' }}>{$$(n(valor))}</span>
  </div>
);
const Vacio = ({ children }) => <div className="px-4 py-3 text-[12px] text-muted-light border-t border-border-soft">{children}</div>;
const Nav = ({ idx, total, onCambiar, texto, color }) => (
  <div className={`${color} text-white px-2 py-2.5 font-bold text-[13px] flex justify-between items-center`}>
    <button onClick={() => onCambiar(Math.min(idx + 1, total - 1))} disabled={idx >= total - 1}
      className="border-none bg-white/15 rounded-md text-white px-3 py-1 cursor-pointer text-base font-bold disabled:opacity-30 touch-manipulation">‹</button>
    <span className="text-center">{texto}<div className="text-[10px] opacity-75 font-normal">{idx + 1} de {total}</div></span>
    <button onClick={() => onCambiar(Math.max(idx - 1, 0))} disabled={idx <= 0}
      className="border-none bg-white/15 rounded-md text-white px-3 py-1 cursor-pointer text-base font-bold disabled:opacity-30 touch-manipulation">›</button>
  </div>
);
const Tabla = ({ filas, cols }) => (
  <table className="w-full border-collapse text-xs">
    <thead><tr className="bg-border-soft">{cols.map(h => <th key={h} className={`px-2.5 py-2 ${h === 'Período' ? 'text-left' : 'text-right'} text-muted font-bold border-b border-border text-[10px] uppercase`}>{h}</th>)}</tr></thead>
    <tbody>{filas.map((p, i) => (
      <tr key={p.fechaFin} className={i % 2 === 0 ? 'bg-white' : 'bg-paper'}>
        <td className="px-2.5 py-2 font-semibold text-ink">{fd(p.fechaInicio)}→{fd(p.fechaFin)}</td>
        <td className="px-2.5 py-2 text-right tabular-nums text-muted">{$$(p.esperado)}</td>
        <td className="px-2.5 py-2 text-right tabular-nums text-ink">{$$(p.saldoReal)}</td>
        <td className={`px-2.5 py-2 text-right font-bold tabular-nums ${p.diferencia < 0 ? 'text-negative' : p.diferencia > 0 ? 'text-accent-strong' : 'text-positive'}`}>{neg(p.diferencia)}</td>
      </tr>))}</tbody>
  </table>
);

export default function Control({ appData, saveData, zapiaData, tarjetasData, tarjetasProv, onRefresh, mesKey, embebido }) {
  const hoyStr = hoy();
  const mes = mesKey || hoyStr.slice(0, 7);
  const situ = construirSituacion({ appData, zapiaData, tarjetasData, tarjetasProvisorias: tarjetasProv || [], mesKey: mes, hoyStr });
  const pagos = pagosDesdeUala(appData, situ.obligaciones.todas);

  // Julieta
  const saldoJulieta = appData.saldoJulieta || {};
  const todasU = Object.keys(saldoJulieta).sort().reverse();
  const periodosU = ajustarUala(situ.conciliacionUala.periodos, pagos);
  const abiertoU = ajustarAbierto(situ.conciliacionUala.abierto, pagos, hoyStr);
  const cerradasU = [...periodosU].reverse();

  // Germán
  const periodosE = situ.conciliacionEfectivo.periodos;
  const abiertoE = situ.conciliacionEfectivo.abierto;
  const cerradasE = [...periodosE].reverse();
  const decl = declaracionesEfectivo(appData.uberDiDi);
  const fechasDecl = Object.keys(decl).sort().reverse();

  const [saldoInput, setSaldoInput] = useState('');
  const [fechaCarga, setFechaCarga] = useState(hoyStr);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [edit, setEdit] = useState(null);
  const [iU, setIU] = useState(0);
  const [iE, setIE] = useState(0);
  const [vistaU, setVistaU] = useState(null);   // 'saldos' | 'real' | null
  const [vistaE, setVistaE] = useState(null);   // 'saldos' | 'real' | null
  const handleRefresh = async () => { setRefreshing(true); await onRefresh?.(); setRefreshing(false); };

  const guardar = async () => {
    if (!saldoInput || !fechaCarga) return;
    setSaving(true);
    await saveData({ ...appData, saldoJulieta: { ...saldoJulieta, [fechaCarga]: n(saldoInput) } });
    setSaldoInput(''); setSaving(false);
  };
  const guardarEdicion = async () => {
    if (!edit || !edit.nuevaFecha || edit.monto === '') return;
    const nx = { ...saldoJulieta };
    if (edit.nuevaFecha !== edit.fecha && nx[edit.nuevaFecha] !== undefined && !window.confirm(`Ya hay un saldo cargado el ${fdl(edit.nuevaFecha)}. ¿Reemplazarlo?`)) return;
    delete nx[edit.fecha]; nx[edit.nuevaFecha] = n(edit.monto);
    await saveData({ ...appData, saldoJulieta: nx });
    setEdit(null);
  };
  const borrar = async (fecha) => {
    if (!window.confirm(`¿Borrar el saldo declarado del ${fdl(fecha)} (${$$(saldoJulieta[fecha])})?`)) return;
    const nx = { ...saldoJulieta }; delete nx[fecha];
    await saveData({ ...appData, saldoJulieta: nx });
  };

  const idxU = Math.min(iU, Math.max(cerradasU.length - 1, 0));
  const idxE = Math.min(iE, Math.max(cerradasE.length - 1, 0));
  const pcU = cerradasU[idxU];
  const pcE = cerradasE[idxE];
  const rmU = resumenMesUala({ appData, zapiaData, periodos: periodosU, pagos, mes });
  const rmE = resumenMesEfectivo({ appData, zapiaData, periodos: periodosE, mes });
  const corte = corteDe(mes, hoyStr);

  return (
    <div className={embebido ? '' : 'max-w-[640px] mx-auto p-4 bg-paper min-h-[calc(100vh-70px)]'}>
      {!embebido && (
        <div className="rounded-2xl px-5 py-4.5 mb-4.5 text-white shadow-md flex justify-between items-center bg-tab-control">
          <div><div className="text-xl font-extrabold tracking-tight">📊 Control</div><div className="text-xs opacity-75 mt-0.5">Julieta y Germán · {nombreMes(mes)}</div></div>
          <button onClick={handleRefresh} disabled={refreshing} className="bg-white/15 border border-white/30 rounded-lg text-white px-2.5 py-1.5 cursor-pointer text-xs font-bold touch-manipulation">{refreshing ? '...' : '↻'}</button>
        </div>
      )}

      {/* ══ CONTROL JULIETA ══ */}
      <Bloque titulo="👩 Control Julieta" color="bg-julieta" detalle={`Uala · hasta hoy ${fdl(hoyStr)}`}/>

      <Tarjeta>
        {abiertoU ? (<>
          <Encabezado abierto>⏳ Período abierto desde {fd(abiertoU.fechaInicio)}</Encabezado>
          <Fila label="Saldo declarado" valor={abiertoU.saldoIni} onClick={() => setVistaU(v => v === 'saldos' ? null : 'saldos')}/>
          {abiertoU.transferido > 0 && <Fila label="+ Transferencias de Germán" valor={abiertoU.transferido} color="var(--color-tab-tarjetas)"/>}
          {abiertoU.deposito > 0 && <Fila label="+ Depósito de efectivo" valor={abiertoU.deposito} color="var(--color-tab-tarjetas)"/>}
          <Fila label="− Gastos de Julieta por transferencia" valor={abiertoU.gastosJulieta} color="var(--color-tab-gastos)"/>
          {abiertoU.fijos > 0 && <Fila label="− Fijos pagados desde la Uala" valor={abiertoU.fijos} color="var(--color-tab-gastos)"/>}
        </>) : <Vacio>Julieta todavía no declaró ningún saldo: la primera declaración es el punto de partida.</Vacio>}

        {vistaU === 'saldos' && (
          <div className="border-t-2 border-border-soft">
            <Encabezado>Saldos declarados por Julieta · {todasU.length} cargas</Encabezado>
            {todasU.map(f => (
              <div key={f} className="px-4 py-2.5 border-t border-border-soft">
                {edit && edit.fecha === f ? (
                  <div>
                    <div className="flex gap-2 mb-2">
                      <input type="date" value={edit.nuevaFecha} max={hoyStr} onChange={e => setEdit({ ...edit, nuevaFecha: e.target.value })} className="flex-1 px-2 py-1.5 rounded-lg border-[1.5px] border-border text-sm outline-none bg-white"/>
                      <input type="number" inputMode="numeric" min="0" value={edit.monto} onChange={e => setEdit({ ...edit, monto: e.target.value })} className="flex-1 px-2 py-1.5 rounded-lg border-[1.5px] border-julieta text-sm outline-none text-right tabular-nums"/>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setEdit(null)} className="flex-1 py-1.5 border-[1.5px] border-border rounded-lg bg-white text-muted font-semibold text-xs touch-manipulation">Cancelar</button>
                      <button onClick={guardarEdicion} className="flex-[2] py-1.5 border-none rounded-lg bg-julieta text-white font-bold text-xs touch-manipulation">Guardar cambios</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="flex-1 text-[13px] font-semibold text-ink">{fdl(f)}</span>
                    <span className="text-[14px] font-extrabold text-ink tabular-nums">{$$(saldoJulieta[f])}</span>
                    <button onClick={() => setEdit({ fecha: f, nuevaFecha: f, monto: String(saldoJulieta[f]) })} className="border-none bg-border-soft rounded-md cursor-pointer text-[12px] px-2 py-1 touch-manipulation">✏️</button>
                    <button onClick={() => borrar(f)} className="border-none bg-border-soft rounded-md cursor-pointer text-[12px] px-2 py-1 touch-manipulation">🗑️</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Tarjeta>

      <Tarjeta>
        <div className="px-4 py-3">
          <div className="text-xs text-muted mb-2 font-semibold">💳 Declarar saldo real de Julieta (cualquier día)</div>
          <input type="date" value={fechaCarga} max={hoyStr} onChange={e => setFechaCarga(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border-[1.5px] border-border text-sm outline-none text-ink bg-white mb-2"/>
          <div className="flex gap-2">
            <div className={`flex-1 flex items-center bg-[#FAFAFA] rounded-lg border-[1.5px] px-3 py-1.5 gap-1 ${saldoInput ? 'border-julieta' : 'border-border'}`}>
              <span className="text-muted-light font-semibold">$</span>
              <input type="number" inputMode="numeric" min="0" value={saldoInput} onChange={e => setSaldoInput(e.target.value)} placeholder="0"
                className="flex-1 border-none outline-none text-lg font-bold text-ink bg-transparent tabular-nums"/>
            </div>
            <button onClick={guardar} disabled={!saldoInput || !fechaCarga || saving}
              className={`px-4 py-2 border-none rounded-lg cursor-pointer font-bold text-[13px] text-white touch-manipulation ${saving ? 'bg-muted-light' : 'bg-julieta'}`}>{saving ? '...' : 'Guardar'}</button>
          </div>
        </div>
      </Tarjeta>

      {cerradasU.length > 0 && pcU && (
        <Tarjeta>
          <Nav idx={idxU} total={cerradasU.length} onCambiar={setIU} color="bg-ink" texto={`Conciliación ${fd(pcU.fechaInicio)} → ${fd(pcU.fechaFin)}`}/>
          <Fila label="Saldo declarado anterior" valor={pcU.saldoIni}/>
          <Fila label="+ Transferencias de Germán" valor={pcU.transferido} color="var(--color-tab-tarjetas)"/>
          {pcU.deposito > 0 && <Fila label="+ Depósito de efectivo" valor={pcU.deposito} color="var(--color-tab-tarjetas)"/>}
          <Fila label="− Gastos de Julieta por transferencia" valor={pcU.gastosJulieta} color="var(--color-tab-gastos)"/>
          {pcU.fijos > 0 && <Fila label="− Fijos pagados desde la Uala" valor={pcU.fijos} color="var(--color-tab-gastos)"/>}
          <Fila label="= Saldo estimado" valor={pcU.esperado} bold/>
          <Fila label="Saldo real declarado" valor={pcU.saldoReal} bold onClick={() => setVistaU(v => v === 'real' ? null : 'real')}/>
          <DiferenciaBox diferencia={pcU.diferencia}/>
          {vistaU === 'real' && (
            <div className="border-t-2 border-border-soft">
              <Encabezado>Historial de la Uala</Encabezado>
              <Tabla filas={cerradasU.slice(0, 12)} cols={['Período', 'Esperado', 'Real', 'Hormiga']}/>
            </div>
          )}
        </Tarjeta>
      )}

      <Tarjeta>
        <Cabecera color="bg-ink">Resultado de {nombreMes(mes)} · del 1/{mes.slice(5, 7)} al {fdl(corte)}</Cabecera>
        <Fila label="+ Transferencias de Germán" valor={rmU.transferido} color="var(--color-tab-tarjetas)"/>
        {rmU.deposito > 0 && <Fila label="+ Depósito de efectivo" valor={rmU.deposito} color="var(--color-tab-tarjetas)"/>}
        <Fila label="− Gastos de Julieta por transferencia" valor={rmU.gastosJulieta} color="var(--color-tab-gastos)"/>
        {rmU.fijos > 0 && <Fila label="− Fijos pagados desde la Uala" valor={rmU.fijos} color="var(--color-tab-gastos)"/>}
        {rmU.cerradas > 0
          ? <DiferenciaBox diferencia={rmU.hormiga} etiqueta="Gasto hormiga acumulado del mes"/>
          : <Vacio>Todavía no hay conciliaciones cerradas en este mes.</Vacio>}
        {rmU.cerradas > 0 && <div className="px-4 py-2 text-[11px] text-muted-light border-t border-border-soft">{rmU.cerradas} {rmU.cerradas === 1 ? 'conciliación cerrada' : 'conciliaciones cerradas'} en el mes</div>}
      </Tarjeta>

      {/* ══ CONTROL GERMÁN ══ */}
      <Bloque titulo="🧑 Control Germán" color="bg-german" detalle={`Efectivo y transferencia · hasta hoy ${fdl(hoyStr)}`}/>

      <Tarjeta>
        {abiertoE ? (<>
          <Encabezado abierto>⏳ Período abierto desde el último domingo ({fd(abiertoE.fechaInicio)})</Encabezado>
          <Fila label="Efectivo declarado" valor={abiertoE.saldoIni} onClick={() => setVistaE(v => v === 'saldos' ? null : 'saldos')}/>
          <Fila label="− Gastos de Germán en efectivo" valor={abiertoE.gastosEfectivoGerman} color="var(--color-tab-gastos)"/>
          <Fila label="− Gastos de Julieta en efectivo" valor={abiertoE.gastosEfectivoJulieta} color="var(--color-tab-gastos)"/>
          {abiertoE.deposito > 0 && <Fila label="− Depositado en la Uala" valor={abiertoE.deposito} color="var(--color-tab-tarjetas)"/>}
          <Fila label="Gastos de Germán por transferencia (esta semana)" valor={abiertoE.gastosGermanTransf} color="var(--color-tab-gastos)"/>
        </>) : <Vacio>Todavía no declaraste efectivo (Auto → carga del domingo). El primer domingo es el punto de partida.</Vacio>}

        {vistaE === 'saldos' && (
          <div className="border-t-2 border-border-soft">
            <Encabezado>Declaraciones de efectivo · se editan en Auto</Encabezado>
            {fechasDecl.map(f => <Fila key={f} label={fdl(f)} valor={decl[f]}/>)}
          </div>
        )}
      </Tarjeta>

      {cerradasE.length > 0 && pcE && (
        <Tarjeta>
          <Nav idx={idxE} total={cerradasE.length} onCambiar={setIE} color="bg-ink" texto={`Semana ${fd(pcE.fechaInicio)} → ${fd(pcE.fechaFin)}`}/>
          <Fila label="Efectivo declarado anterior" valor={pcE.saldoIni}/>
          <Fila label="+ Bruto Uber/DiDi de la semana" valor={pcE.bruto} color="var(--color-tab-tarjetas)"/>
          <Fila label="− Gastos de Germán por transferencia" valor={pcE.gastosGermanTransf} color="var(--color-tab-gastos)"/>
          <Fila label="− Transferido a Julieta" valor={pcE.transferido} color="var(--color-tab-gastos)"/>
          {pcE.deposito > 0 && <Fila label="− Depositado en la Uala" valor={pcE.deposito} color="var(--color-tab-gastos)"/>}
          <Fila label="− Gastos en efectivo de Germán" valor={pcE.gastosEfectivoGerman} color="var(--color-tab-gastos)"/>
          <Fila label="− Gastos en efectivo de Julieta" valor={pcE.gastosEfectivoJulieta} color="var(--color-tab-gastos)"/>
          <Fila label="= Efectivo esperado" valor={pcE.esperado} bold/>
          <Fila label="Efectivo declarado" valor={pcE.saldoReal} bold onClick={() => setVistaE(v => v === 'real' ? null : 'real')}/>
          <DiferenciaBox diferencia={pcE.diferencia} etiqueta="Gasto hormiga en efectivo"/>
          {vistaE === 'real' && (
            <div className="border-t-2 border-border-soft">
              <Encabezado>Historial del efectivo</Encabezado>
              <Tabla filas={cerradasE.slice(0, 12)} cols={['Período', 'Esperado', 'Real', 'Hormiga']}/>
            </div>
          )}
        </Tarjeta>
      )}

      <Tarjeta>
        <Cabecera color="bg-ink">Resultado de {nombreMes(mes)} · del 1/{mes.slice(5, 7)} al {fdl(corte)}</Cabecera>
        <Fila label="Bruto Uber/DiDi del mes" valor={rmE.bruto} color="var(--color-tab-tarjetas)"/>
        <Fila label="− Gastos de Germán por transferencia" valor={rmE.gastosGermanTransf} color="var(--color-tab-gastos)"/>
        <Fila label="− Gastos de Germán en efectivo" valor={rmE.gastosGermanEf} color="var(--color-tab-gastos)"/>
        <Fila label="− Gastos de Julieta en efectivo" valor={rmE.gastosJulietaEf} color="var(--color-tab-gastos)"/>
        <Fila label="− Transferido a Julieta" valor={rmE.transferido} color="var(--color-tab-gastos)"/>
        {rmE.deposito > 0 && <Fila label="− Depositado en la Uala" valor={rmE.deposito} color="var(--color-tab-gastos)"/>}
        {rmE.cerradas > 0
          ? <DiferenciaBox diferencia={rmE.hormiga} etiqueta="Gasto hormiga en efectivo acumulado del mes"/>
          : <Vacio>Todavía no hay semanas cerradas en este mes.</Vacio>}
      </Tarjeta>
    </div>
  );
}
