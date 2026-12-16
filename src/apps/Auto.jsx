import { useState, useEffect } from 'react';
import { storage } from '../storage.js';
import { n, $$, hoy, getMonday, weekDates, dateStr, fmtDate, uid, getKey, fmtKey, monthOpts, mesesAtras, agruparGastosPorCategoria, resumenAuto, resumenAutoMeses, vehiculoDeGasto, normPatente, itemsDeFijos, itemsDeLaSemana, itemsDelMes, agruparItems } from '../utils.js';
import { brutoUberDiDiMes, calcularSemanaAuto, clavesFijos, esTarjetaClave } from '../motor.js';

const SK_VEH = 'vehiculo_activo_v1';

const DIAS = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
const TIPOS_TRABAJO = ['Cambio de aceite y filtros','Cubiertas','Reparación','Mantenimiento preventivo','Otro'];

// ── Ganancias (Uber / DiDi): una carga por semana, los domingos.
function BigField({ label, colorVar, value, onChange }) {
  return (
    <div className="mb-4.5">
      <div className="text-[13px] font-extrabold uppercase tracking-wide mb-2" style={{color:`var(${colorVar})`}}>{label}</div>
      <div className="flex items-center bg-white rounded-2xl border-2 px-4 py-2 transition-colors" style={{ borderColor: value ? `var(${colorVar})` : 'var(--color-border)' }}>
        <span className="text-[22px] font-bold text-muted-light mr-2">$</span>
        <input type="number" inputMode="numeric" min="0" value={value} onChange={e=>onChange(e.target.value)} placeholder="0"
          className="flex-1 border-none outline-none text-[28px] font-extrabold text-ink bg-transparent py-1 w-full tabular-nums"/>
      </div>
    </div>
  );
}
function SmallField({ label, emoji, value, onChange, colorVar='--color-tab-tarjetas' }) {
  return (
    <div className="mb-3.5">
      <div className="text-xs font-bold text-muted mb-1.5">{emoji} {label}</div>
      <div className="flex items-center bg-white rounded-lg border-[1.5px] px-3.5 py-1.5 gap-1.5" style={{ borderColor: value ? `var(${colorVar})` : 'var(--color-border)' }}>
        <span className="text-base text-muted-light font-semibold">$</span>
        <input type="number" inputMode="numeric" min="0" value={value} onChange={e=>onChange(e.target.value)} placeholder="0"
          className="flex-1 border-none outline-none text-xl font-extrabold text-ink bg-transparent py-1 tabular-nums"/>
      </div>
    </div>
  );
}

function HorasField({ value, onChange }) {
  return (
    <div className="mb-3.5">
      <div className="text-xs font-bold text-muted mb-1.5">⏱️ Horas trabajadas en la semana</div>
      <div className={`flex items-center bg-white rounded-lg border-[1.5px] px-3.5 py-1.5 gap-1.5 ${value?'border-tab-ganancias':'border-border'}`}>
        <input type="number" inputMode="decimal" min="0" step="0.5" value={value} onChange={e=>onChange(e.target.value)} placeholder="0"
          className="flex-1 border-none outline-none text-xl font-extrabold text-ink bg-transparent py-1 tabular-nums"/>
        <span className="text-sm text-muted font-semibold">hs</span>
      </div>
    </div>
  );
}

// Domingo de la semana en curso (hoy, si es domingo): fecha de la carga semanal.
// Domingo a cargar: hoy si es domingo; desde el lunes, el próximo domingo.
const domingoACargar = () => { const t = new Date(hoy() + 'T12:00:00'); const d = t.getDay(); t.setDate(t.getDate() + (d === 0 ? 0 : 7 - d)); return dateStr(t); };

function agruparPorSemana(registros) {
  const semanas = {};
  registros.forEach(r => {
    const key = dateStr(getMonday(new Date(r.fecha + 'T12:00:00')));
    (semanas[key] = semanas[key] || []).push(r);
  });
  return Object.entries(semanas).map(([mondayKey, regs]) => ({
    mondayKey, registros: regs.sort((a,b)=>a.fecha.localeCompare(b.fecha)),
    totalBruto: regs.reduce((s,r)=>s+n(r.total),0),
    totalHoras: regs.reduce((s,r)=>s+n(r.horas),0),
    totalTransferencia: regs.reduce((s,r)=>s+n(r.transferencia),0),
    totalCierreMes: regs.reduce((s,r)=>s+n(r.efectivoCierreMes),0),
  })).sort((a,b)=>b.mondayKey.localeCompare(a.mondayKey));
}

function DetalleSemana({ semana, onBack, onBorrar, onEditar }) {
  const monday = new Date(semana.mondayKey + 'T12:00:00');
  const dias = weekDates(monday);
  const isCurrentWeek = dateStr(monday) === dateStr(getMonday(new Date()));
  return (
    <div className="max-w-[480px] mx-auto p-4 bg-positive-soft min-h-[calc(100vh-70px)]">
      <button onClick={onBack} className="border-none bg-border-soft rounded-lg cursor-pointer px-4 py-2 font-bold text-muted mb-4 touch-manipulation">‹ Volver</button>
      <div className="bg-tab-ganancias rounded-2xl px-5 py-4.5 mb-4.5 text-white shadow-md">
        <div className="text-[13px] opacity-80">{fmtDate(dias[0])} – {fmtDate(dias[6])}{isCurrentWeek?' · esta semana':''}</div>
        <div className="text-[32px] font-extrabold mt-1.5 tracking-tight tabular-nums">{$$(semana.totalBruto)}</div>
        <div className="text-[11px] opacity-80 mt-1.5 flex gap-3 flex-wrap">
          {semana.totalHoras>0 && <span>⏱️ {semana.totalHoras} hs</span>}
          {semana.totalTransferencia>0 && <span>💸 {$$(semana.totalTransferencia)} a Julieta</span>}
          {semana.totalCierreMes>0 && <span>💰 {$$(semana.totalCierreMes)} cierre de mes</span>}
        </div>
      </div>
      <div className="bg-white rounded-2xl overflow-hidden shadow-sm">
        <div className="bg-tab-ganancias text-white px-4 py-2.5 font-bold text-[13px]">Detalle por día</div>
        {dias.map((d,i) => {
          const ds = dateStr(d), reg = semana.registros.find(r => r.fecha === ds);
          if (!reg) return (
            <div key={ds} className={`flex items-center px-3.5 py-2.5 opacity-40 ${i<6?'border-b border-positive-soft':''}`}>
              <div className="flex-1 text-[13px] text-muted-light">{DIAS[d.getDay()]} {fmtDate(d)}</div><span className="text-xs text-border">sin registro</span>
            </div>
          );
          return (
            <div key={ds} className={`flex items-center px-3.5 py-2.5 bg-white ${i<6?'border-b border-positive-soft':''}`}>
              <div className="flex-1">
                <div className="text-[13px] font-bold text-ink">
                  {DIAS[d.getDay()]} {fmtDate(d)}
                  {reg.transferencia>0 && <span className="ml-1.5 text-[10px] bg-[#EBF8FF] text-tab-tarjetas rounded px-1.5 py-0.5">💸</span>}
                  {reg.efectivoCierreMes>0 && <span className="ml-1 text-[10px] bg-accent-soft text-accent-strong rounded px-1.5 py-0.5">💰 cierre</span>}
                </div>
                <div className="text-[11px] text-muted-light mt-0.5 flex gap-2.5 flex-wrap">
                  {reg.horas>0 && <span>⏱️ {reg.horas} hs</span>}
                  {reg.efectivoDeclarado && <span className="text-german">💵 efectivo {$$(reg.efectivoEnMano)}</span>}
                  {reg.uber>0 && <span className="text-tab-ganancias">Uber {$$(reg.uber)}</span>}
                  {reg.didi>0 && <span className="text-negative">DiDi {$$(reg.didi)}</span>}
                  {reg.transferencia>0 && <span className="text-tab-tarjetas">→Juliet {$$(reg.transferencia)}</span>}
                  {reg.efectivoCierreMes>0 && <span className="text-accent-strong">Depósito {$$(reg.efectivoCierreMes)}</span>}
                </div>
              </div>
              <div className="font-extrabold text-[15px] text-tab-ganancias mr-2.5 tabular-nums">{reg.total>0?$$(reg.total):'—'}</div>
              <button onClick={()=>onEditar(reg.fecha)} className="border-none bg-border-soft rounded-md cursor-pointer text-[12px] px-2 py-1 mr-1.5 touch-manipulation">✏️</button>
              <button onClick={()=>onBorrar(reg.id)} className="border-none bg-none cursor-pointer text-border text-xl touch-manipulation">×</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Carga({ appData, saveData, zapiaData }) {
  const registros = appData.uberDiDi || [];
  const [fecha, setFecha] = useState(domingoACargar());
  const [uber, setUber] = useState(''); const [didi, setDidi] = useState('');
  const [horas, setHoras] = useState('');
  const [transferencia, setTransferencia] = useState('');
  const [efectivo, setEfectivo] = useState('');
  const [deposito, setDeposito] = useState('');
  const [status, setStatus] = useState('idle');
  const [selSemana, setSelSemana] = useState(null);

  // Una carga por domingo: si ya existe, se muestra para editarla (guardar la reemplaza, no suma otra).
  useEffect(() => {
    const r = (appData.uberDiDi || []).find(x => x.fecha === fecha);
    const v = x => x ? String(x) : '';
    setUber(v(r?.uber)); setDidi(v(r?.didi)); setHoras(v(r?.horas)); setTransferencia(v(r?.transferencia));
    setEfectivo(r?.efectivoDeclarado ? String(n(r.efectivoEnMano)) : ''); setDeposito(v(r?.efectivoCierreMes));
  }, [fecha]);

  const existente = registros.find(r => r.fecha === fecha);
  const esDomingo = new Date(fecha + 'T12:00:00').getDay() === 0;
  const total = n(uber) + n(didi);
  const sem = calcularSemanaAuto({ uberDiDi: registros, zapiaData, fecha, uber, didi, horas, transferencia, efectivo: efectivo === '' ? null : efectivo, deposito });
  const mostrarResumen = total > 0 || efectivo !== '' || n(transferencia) > 0;

  const registrar = async () => {
    if (total === 0 && n(transferencia) === 0 && n(deposito) === 0 && efectivo === '') { setStatus('error'); setTimeout(() => setStatus('idle'), 2000); return; }
    setStatus('saving');
    const nuevo = {
      id: existente?.id || uid(), fecha, uber:n(uber), didi:n(didi), total, horas:n(horas) || 0,
      transferencia: n(transferencia) || 0,
      efectivoEnMano: n(efectivo) || 0,
      efectivoDeclarado: efectivo !== '',          // una declaración en 0 también cuenta (reemplaza al efectivo anterior)
      efectivoCierreMes: n(deposito) || 0,
    };
    const updated = [nuevo, ...registros.filter(r => r.fecha !== fecha)].sort((a,b)=>b.fecha.localeCompare(a.fecha));
    const ok = await saveData({ ...appData, uberDiDi: updated });
    setStatus(ok ? 'saved' : 'pending'); setTimeout(() => setStatus('idle'), 2000);
  };
  const borrar = (id) => saveData({ ...appData, uberDiDi: registros.filter(r=>r.id!==id) });

  const semanas = agruparPorSemana(registros);
  const semanaActualKey = dateStr(getMonday(new Date()));
  if (selSemana) {
    const semana = semanas.find(s => s.mondayKey === selSemana);
    return semana ? <DetalleSemana semana={semana} onBack={()=>setSelSemana(null)} onBorrar={borrar} onEditar={f => { setFecha(f); setSelSemana(null); window.scrollTo?.(0, 0); }}/> : null;
  }

  const saveBg = { idle:'bg-tab-ganancias', saving:'bg-muted-light', saved:'bg-tab-tarjetas', pending:'bg-accent', error:'bg-negative' }[status];
  const saveTx = { idle: existente ? '✓  Actualizar la semana' : '✓  Registrar la semana', saving:'Guardando...', saved:'✓  Guardado y sincronizado', pending:'⏳ Guardado en el celular · pendiente de sincronizar', error:'⚠️  Ingresá al menos un monto' }[status];
  const fila = (label, valor, color) => (
    <div className="flex justify-between py-1.5 text-[13px]"><span className="text-muted">{label}</span><span className="font-bold tabular-nums" style={{ color: color || 'var(--color-ink)' }}>{valor}</span></div>
  );

  return (
    <div>
      <div className="bg-paper rounded-2xl px-4 py-4.5 mb-4 shadow-sm">
        <div className="mb-4">
          <div className="text-xs text-muted mb-1.5 font-semibold">📅 Domingo de cierre de la semana</div>
          <input type="date" value={fecha} onChange={e=>setFecha(e.target.value)} max={hoy()}
            className="w-full px-3.5 py-2.5 rounded-lg border-[1.5px] border-border text-[15px] outline-none text-ink bg-white"/>
          {!esDomingo && <div className="text-[11px] text-accent-strong mt-1 font-semibold">⚠️ La carga semanal va el domingo: esa fecha no es domingo.</div>}
          {existente && <div className="text-[11px] text-tab-tarjetas mt-1 font-semibold">Ya hay una carga de este domingo: lo que guardes la reemplaza.</div>}
        </div>
        <BigField label="Uber (semana)" colorVar="--color-tab-ganancias" value={uber} onChange={setUber}/>
        <BigField label="DiDi (semana)" colorVar="--color-negative" value={didi} onChange={setDidi}/>
        <div className={`rounded-xl px-4 py-3 mb-4 flex justify-between items-center border-[1.5px] ${total>0?'bg-positive-soft border-[#9AE6B4]':'bg-border-soft border-border'}`}>
          <span className="text-sm font-bold text-muted">Total de la semana (bruto)</span>
          <span className={`text-2xl font-extrabold tabular-nums ${total>0?'text-tab-ganancias':'text-muted-light'}`}>{total>0?$$(total):'—'}</span>
        </div>
        <HorasField value={horas} onChange={setHoras}/>
        <div className="bg-[#EBF8FF] rounded-xl p-3.5 mb-4 border-[1.5px] border-[#90CDF4]">
          <div className="text-[13px] font-extrabold text-tab-tarjetas mb-3">🗓️ Cierre dominical — {fecha.split('-').reverse().slice(0,2).join('/')}</div>
          <SmallField label="Efectivo que me queda" emoji="💵" value={efectivo} onChange={setEfectivo}/>
          <SmallField label="Transferencia a la Uala de Julieta" emoji="💸" value={transferencia} onChange={setTransferencia}/>
          {sem.referenciaTransferencia !== null && (
            <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-3 py-2 mb-3.5 text-[12px]">
              <span className="text-muted">Para que el efectivo cierre justo, la transferencia sería ≈ <strong className="text-ink">{$$(sem.referenciaTransferencia)}</strong></span>
              <button onClick={()=>setTransferencia(String(Math.round(sem.referenciaTransferencia)))} className="border-none bg-tab-tarjetas text-white rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer touch-manipulation">Usar</button>
            </div>
          )}
          <SmallField label="Efectivo depositado en la Uala (solo si depositaste)" emoji="💰" value={deposito} onChange={setDeposito} colorVar="--color-accent-strong"/>
        </div>

        {mostrarResumen && (
          <div className="bg-white rounded-xl px-4 py-3 mb-4 border-[1.5px] border-border">
            <div className="text-[11px] font-extrabold text-muted uppercase tracking-wide mb-1.5">Resumen de la semana</div>
            {sem.efectivoSumado !== null
              ? fila('Efectivo que sumó (declarado − anterior + gastos en efectivo)', $$(sem.efectivoSumado), 'var(--color-german)')
              : <div className="text-[11px] text-muted-light py-1">{efectivo === '' ? 'Cargá el efectivo que te queda para ver cuánto sumó.' : 'Es tu primera declaración de efectivo: queda como punto de partida.'}</div>}
            {fila('Transferido a Julieta', $$(n(transferencia)), 'var(--color-tab-tarjetas)')}
            <div className="flex justify-between items-center pt-2 mt-1 border-t-2 border-border-soft">
              <span className="text-[13px] font-bold text-ink">Ganancia neta de la semana</span>
              <span className="text-lg font-extrabold text-positive tabular-nums">{$$(sem.neta)}</span>
            </div>
            {sem.porHora !== null && fila(`Por hora (${sem.horas} hs)`, $$(Math.round(sem.porHora)))}
          </div>
        )}
        <button onClick={registrar} className={`w-full py-4 border-none rounded-2xl cursor-pointer text-base font-extrabold text-white shadow-md transition-colors touch-manipulation ${saveBg}`}>{saveTx}</button>
      </div>

      {semanas.length > 0 ? (
        <div className="bg-white rounded-2xl overflow-hidden shadow-sm">
          <div className="bg-tab-ganancias text-white px-4 py-2.5 font-bold text-[13px]">Semanas</div>
          {semanas.map((s,i) => {
            const monday = new Date(s.mondayKey + 'T12:00:00'); const sunday = new Date(monday); sunday.setDate(monday.getDate()+6);
            const isCurrent = s.mondayKey === semanaActualKey;
            return (
              <div key={s.mondayKey} onClick={()=>setSelSemana(s.mondayKey)}
                className={`flex items-center px-3.5 py-3 cursor-pointer touch-manipulation ${i<semanas.length-1?'border-b border-positive-soft':''} ${isCurrent ? 'bg-[#EBF8FF]' : i%2===0 ? 'bg-white' : 'bg-[#F9FFFC]'}`}>
                <div className="flex-1">
                  <div className="text-[13px] font-bold text-ink">{fmtDate(monday)} – {fmtDate(sunday)}{isCurrent && <span className="ml-1.5 text-[9px] bg-tab-tarjetas text-white rounded px-1.5 py-0.5">esta semana</span>}</div>
                  <div className="text-[11px] text-muted-light mt-0.5 flex gap-2 flex-wrap">{s.totalHoras>0 && <span>⏱️ {s.totalHoras} hs</span>}{s.totalTransferencia>0 && <span>💸 {$$(s.totalTransferencia)}</span>}</div>
                </div>
                <span className="font-extrabold text-base text-tab-ganancias mr-2 tabular-nums">{$$(s.totalBruto)}</span><span className="text-muted-light text-sm">›</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-7.5 px-5 text-muted-light"><div className="text-4xl mb-2">📋</div><div className="text-[13px]">Todavía no hay registros</div></div>
      )}
    </div>
  );
}

// ── Detalle de un gasto del vehículo. Se guarda aparte, ligado por el id del gasto original
// (no crea otro gasto, no toca importes): appData.autoDetalle[idGasto].
function DetalleGastoAuto({ item, detalle, onSave, onClear }) {
  const [f, setF] = useState({ tipo:'', km:'', descripcion:'', proximoKm:'', proximaFecha:'', ...(detalle||{}) });
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));
  const inp = 'w-full px-3 py-2 rounded-lg border-[1.5px] border-border text-sm outline-none bg-white';
  return (
    <div className="bg-[#F9FFFC] px-4 py-3 border-b border-border-soft">
      <div className="text-[11px] font-bold text-muted mb-2 uppercase">Detalle del trabajo</div>
      <select value={f.tipo} onChange={e=>set('tipo', e.target.value)} className={inp + ' mb-2'}>
        <option value="">Tipo de trabajo…</option>{TIPOS_TRABAJO.map(t => <option key={t} value={t}>{t}</option>)}
      </select>
      <div className="flex gap-2 mb-2">
        <input type="number" inputMode="numeric" placeholder="Km actual" value={f.km} onChange={e=>set('km', e.target.value)} className={inp}/>
        <input type="number" inputMode="numeric" placeholder="Próximo a los km" value={f.proximoKm} onChange={e=>set('proximoKm', e.target.value)} className={inp}/>
      </div>
      <input type="date" value={f.proximaFecha} onChange={e=>set('proximaFecha', e.target.value)} className={inp + ' mb-2'}/>
      <textarea rows={2} placeholder="Descripción (repuestos, taller, notas)" value={f.descripcion} onChange={e=>set('descripcion', e.target.value)} className={inp + ' mb-2'}/>
      <div className="flex gap-2">
        {detalle && <button onClick={onClear} className="flex-1 py-2 border-[1.5px] border-border rounded-lg bg-white text-negative font-semibold text-xs touch-manipulation">Quitar detalle</button>}
        <button onClick={()=>onSave({ ...f, km: f.km===''?'':n(f.km), proximoKm: f.proximoKm===''?'':n(f.proximoKm) })}
          className="flex-[2] py-2 border-none rounded-lg bg-tab-ganancias text-white font-bold text-xs touch-manipulation">Guardar detalle</button>
      </div>
      <div className="text-[10px] text-muted-light mt-1.5">El importe y la categoría se editan en Gastos: {$$(item.monto)} · {item.key}</div>
    </div>
  );
}

// Alta / edición de un vehículo: marca, modelo, patente y año.
function FormVehiculo({ inicial, existentes, onSave, onCancel }) {
  const [f, setF] = useState({ marca:'', modelo:'', patente:'', anio:'', ...(inicial || {}) });
  const [err, setErr] = useState('');
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));
  const inp = 'w-full px-3 py-2 rounded-lg border-[1.5px] border-border text-sm outline-none bg-white';
  const guardar = () => {
    if (!f.marca.trim() || !f.modelo.trim() || !normPatente(f.patente)) { setErr('Completá marca, modelo y patente.'); return; }
    const anio = f.anio === '' ? '' : Math.floor(n(f.anio));
    if (anio !== '' && (anio < 1950 || anio > 2100)) { setErr('El año no es válido.'); return; }
    if (existentes.some(v => v.id !== inicial?.id && normPatente(v.patente) === normPatente(f.patente))) { setErr('Ya hay un vehículo con esa patente.'); return; }
    onSave({ id: inicial?.id || uid(), marca: f.marca.trim(), modelo: f.modelo.trim(), patente: normPatente(f.patente), anio });
  };
  return (
    <div className="bg-white rounded-2xl p-4 mb-3.5 shadow-sm border-[1.5px] border-tab-ganancias">
      <div className="text-[13px] font-extrabold text-tab-ganancias mb-3">{inicial ? '✏️ Editar vehículo' : '➕ Nuevo vehículo'}</div>
      <div className="flex gap-2 mb-2">
        <input placeholder="Marca" value={f.marca} onChange={e=>set('marca', e.target.value)} className={inp}/>
        <input placeholder="Modelo" value={f.modelo} onChange={e=>set('modelo', e.target.value)} className={inp}/>
      </div>
      <div className="flex gap-2 mb-2">
        <input placeholder="Patente" value={f.patente} onChange={e=>set('patente', e.target.value.toUpperCase())} className={inp + ' font-mono'}/>
        <input placeholder="Año" type="number" inputMode="numeric" value={f.anio} onChange={e=>set('anio', e.target.value)} className={inp}/>
      </div>
      {err && <div className="text-[11px] text-negative font-semibold mb-2">{err}</div>}
      <div className="flex gap-2">
        {onCancel && <button onClick={onCancel} className="flex-1 py-2 border-[1.5px] border-border rounded-lg bg-white text-muted font-semibold text-xs touch-manipulation">Cancelar</button>}
        <button onClick={guardar} className="flex-[2] py-2 border-none rounded-lg bg-tab-ganancias text-white font-bold text-xs touch-manipulation">Guardar vehículo</button>
      </div>
    </div>
  );
}

// ── Ganancias: sub-pestañas Cargar (formulario del domingo) y Detalle (por semana con flechas, y por mes).
function Ganancias({ appData, saveData, zapiaData, tarjetasData }) {
  const [sub, setSub] = useState('cargar');
  return (
    <div>
      <div className="flex bg-white rounded-lg p-1 gap-0.5 mb-3.5 shadow-sm">
        {[['cargar','✏️ Cargar'],['detalle','📋 Detalle']].map(([k,l]) => (
          <button key={k} onClick={() => setSub(k)}
            className={`flex-1 py-2 border-none rounded-lg cursor-pointer font-bold text-xs touch-manipulation ${sub===k ? 'bg-tab-ganancias text-white shadow-sm' : 'bg-transparent text-muted'}`}>{l}</button>
        ))}
      </div>
      {sub === 'cargar'
        ? <Carga appData={appData} saveData={saveData} zapiaData={zapiaData}/>
        : <DetalleGanancias appData={appData} zapiaData={zapiaData} tarjetasData={tarjetasData}/>}
    </div>
  );
}

// Detalle de un mes: Uber, DiDi y gastos del auto, dividido por semana. Los totales coinciden con la lista de meses.
// Cada gasto se ubica en la semana de su fecha (compras de tarjeta: fecha de compra). Las semanas cubren todo el mes.
function DetalleMesGanancias({ mes, registros, zapiaData, tarjetasData, categories, dolarMap, fijosFn, onBack }) {
  const keyDe = f => {
    const d = f ? new Date(String(f).slice(0, 10) + 'T12:00:00') : null;
    return d && !isNaN(d) ? dateStr(getMonday(d)) : 'sin-fecha';
  };
  const itemsMes = itemsDelMes(zapiaData, tarjetasData, dolarMap, mes, fijosFn(mes));
  const regsMes = registros.filter(r => r.fecha && r.fecha.slice(0, 7) === mes);
  const semanas = {};
  const bucket = k => (semanas[k] = semanas[k] || { items: [], uber: 0, didi: 0 });
  itemsMes.forEach(it => bucket(keyDe(it.fecha)).items.push(it));
  regsMes.forEach(r => { const b = bucket(keyDe(r.fecha)); b.uber += n(r.uber); b.didi += n(r.didi); });

  const gastosDe = items => Object.values(resumenAuto(agruparItems(items, categories))).reduce((s, g) => s + g.total, 0);
  const filas = Object.keys(semanas).sort().map(k => {
    const s = semanas[k], bruto = s.uber + s.didi, gastos = gastosDe(s.items);
    return { k, uber: s.uber, didi: s.didi, bruto, gastos, neta: bruto - gastos };
  });
  const tot = filas.reduce((a, f) => ({ uber: a.uber + f.uber, didi: a.didi + f.didi, bruto: a.bruto + f.bruto, gastos: a.gastos + f.gastos, neta: a.neta + f.neta }),
    { uber: 0, didi: 0, bruto: 0, gastos: 0, neta: 0 });
  const desglose = Object.values(resumenAuto(agruparItems(itemsMes, categories))).filter(g => g.total > 0);

  const etiqSemana = k => {
    if (k === 'sin-fecha') return 'Sin fecha';
    const d = weekDates(new Date(k + 'T12:00:00'));
    return `${fmtDate(d[0])} – ${fmtDate(d[6])}`;
  };
  const colorNeta = v => (v < 0 ? 'var(--color-negative)' : 'var(--color-positive)');

  return (
    <div>
      <button onClick={onBack} className="border-none bg-border-soft rounded-lg cursor-pointer px-4 py-2 font-bold text-muted mb-3.5 touch-manipulation">‹ Volver</button>
      <div className="bg-tab-ganancias rounded-2xl px-5 py-4 mb-3.5 text-white shadow-md">
        <div className="text-[13px] opacity-80">{fmtKey(mes)}</div>
        <div className="text-[30px] font-extrabold mt-1 tracking-tight tabular-nums">{$$(tot.neta)}</div>
        <div className="text-[11px] opacity-80 mt-0.5">ganancia neta del mes</div>
      </div>

      <div className="bg-white rounded-2xl px-4 py-3.5 mb-3.5 shadow-sm">
        <div className="text-[11px] font-bold uppercase tracking-wide text-muted mb-1">Resumen del mes</div>
        <div className="flex justify-between py-1.5 text-[13px]"><span className="text-muted">🚕 Uber</span><span className="font-bold tabular-nums text-ink">{$$(tot.uber)}</span></div>
        <div className="flex justify-between py-1.5 text-[13px]"><span className="text-muted">🚗 DiDi</span><span className="font-bold tabular-nums text-ink">{$$(tot.didi)}</span></div>
        <div className="flex justify-between py-1.5 text-[13px] border-t border-border-soft mt-1"><span className="font-bold text-ink">Bruto Uber + DiDi</span><span className="font-bold tabular-nums text-ink">{$$(tot.bruto)}</span></div>
        <div className="flex justify-between py-1.5 text-[13px]"><span className="text-muted">− Gastos del auto</span><span className="font-bold tabular-nums text-negative">{$$(-tot.gastos)}</span></div>
        {desglose.map(g => (
          <div key={g.label} className="flex justify-between py-0.5 pl-4 text-[12px]"><span className="text-muted-light">{g.emoji} {g.label}</span><span className="tabular-nums text-muted">{$$(g.total)}</span></div>
        ))}
      </div>

      <div className="bg-white rounded-2xl overflow-hidden mb-3.5 shadow-sm">
        <div className="bg-tab-ganancias text-white px-4 py-2.5 font-bold text-[13px]">Por semana</div>
        {filas.length === 0 && <div className="px-4 py-4 text-[12px] text-muted-light">Sin movimientos este mes.</div>}
        {filas.map((f, i) => (
          <div key={f.k} className={`px-4 py-2.5 ${i < filas.length - 1 ? 'border-b border-border-soft' : ''}`}>
            <div className="flex justify-between items-center">
              <span className="font-bold text-[13px] text-ink">{etiqSemana(f.k)}</span>
              <span className="font-extrabold tabular-nums text-[14px]" style={{ color: colorNeta(f.neta) }}>{$$(f.neta)}</span>
            </div>
            <div className="text-[11px] text-muted-light mt-0.5 flex gap-2.5 flex-wrap">
              <span>🚕 Uber {$$(f.uber)}</span>
              <span>🚗 DiDi {$$(f.didi)}</span>
              <span>Gastos {$$(f.gastos)}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="text-[11px] text-muted-light">Las semanas se cuentan de lunes a domingo. Si una semana cruza dos meses, aparecen solo los importes de este mes en Uber y DiDi; las compras de tarjeta se ubican por fecha de compra.</div>
    </div>
  );
}

// Ganancia = bruto Uber + DiDi − todo lo imputado al auto (combustible, peajes, mantenimiento y sin clasificar).
function DetalleGanancias({ appData, zapiaData, tarjetasData }) {
  const [monday, setMonday] = useState(() => getMonday(new Date()));
  const [mesSel, setMesSel] = useState(null);      // mes tocado en 'Ganancia por mes' → detalle por semana
  const categories = appData.categories || {};
  const dolarMap = appData.dolarTarjeta || {};
  const registros = appData.uberDiDi || [];
  const etiquetasFijos = { prestamos:'Préstamos', nicolas:'Nicolás', segundo:'Segundo', alquiler:'Alquiler', ...Object.fromEntries(((appData.ajustes?.fijosExtra) || []).map(e => [e.id, e.label])) };
  const clavesDetalle = clavesFijos(appData.ajustes).filter(k => !esTarjetaClave(k));
  const fijosFn = mes => itemsDeFijos(appData.detalleFijos, mes, clavesDetalle, etiquetasFijos);
  const gastosAutoDe = grupos => Object.values(resumenAuto(grupos)).reduce((s, g) => s + g.total, 0);

  const wDates = weekDates(monday);
  const wStr = wDates.map(d => dateStr(d));
  const esActual = dateStr(monday) === dateStr(getMonday(new Date()));
  const brutoSem = registros.filter(r => wStr.includes(r.fecha)).reduce((s, r) => s + n(r.total), 0);
  const gastosSem = gastosAutoDe(agruparItems(itemsDeLaSemana(zapiaData, tarjetasData, dolarMap, wStr), categories));
  const netaSem = brutoSem - gastosSem;

  const meses = mesesAtras(getKey(new Date()), 12).reverse();
  const filasMes = meses.map(mes => {
    const { grupos } = agruparGastosPorCategoria(zapiaData, tarjetasData, categories, dolarMap, mes, fijosFn(mes));
    const bruto = brutoUberDiDiMes(registros, mes), gastos = gastosAutoDe(grupos);
    return { mes, bruto, gastos, neta: bruto - gastos };
  });

  if (mesSel) return <DetalleMesGanancias mes={mesSel} registros={registros} zapiaData={zapiaData} tarjetasData={tarjetasData} categories={categories} dolarMap={dolarMap} fijosFn={fijosFn} onBack={() => setMesSel(null)}/>;

  const Fila = ({ label, valor, color, bold }) => (
    <div className="flex justify-between py-1.5 text-[13px]">
      <span className={bold ? 'font-bold text-ink' : 'text-muted'}>{label}</span>
      <span className={`tabular-nums ${bold ? 'font-extrabold' : 'font-bold'}`} style={{ color: color || 'var(--color-ink)' }}>{$$(valor)}</span>
    </div>
  );
  const mover = dias => { const d = new Date(monday); d.setDate(d.getDate() + dias); setMonday(d); };

  return (
    <div>
      <div className="flex items-center justify-between bg-white rounded-lg px-3 py-2 shadow-sm mb-3.5">
        <button onClick={() => mover(-7)} className="border-none bg-none cursor-pointer text-2xl text-tab-ganancias px-2 touch-manipulation">‹</button>
        <div className="text-center">
          <div className="font-bold text-ink text-[13px]">{fmtDate(wDates[0])} – {fmtDate(wDates[6])}</div>
          {esActual && <div className="text-[11px] text-muted-light">Semana actual</div>}
        </div>
        <button onClick={() => mover(7)} className="border-none bg-none cursor-pointer text-2xl text-tab-ganancias px-2 touch-manipulation">›</button>
      </div>
      <div className="bg-white rounded-2xl px-4 py-3.5 mb-3.5 shadow-sm">
        <div className="text-[11px] font-bold uppercase tracking-wide text-muted mb-1">Semana</div>
        <Fila label="Bruto Uber + DiDi" valor={brutoSem}/>
        <Fila label="− Gastos del auto" valor={-gastosSem} color="var(--color-negative)"/>
        <div className="border-t border-border-soft mt-1.5 pt-1">
          <Fila label="Ganancia neta" valor={netaSem} bold color={netaSem < 0 ? 'var(--color-negative)' : 'var(--color-positive)'}/>
        </div>
      </div>

      <div className="bg-white rounded-2xl overflow-hidden mb-3.5 shadow-sm">
        <div className="bg-tab-ganancias text-white px-4 py-2.5 font-bold text-[13px]">Ganancia por mes</div>
        {filasMes.map((f, i) => (
          <div key={f.mes} onClick={() => setMesSel(f.mes)} className={`px-4 py-2.5 cursor-pointer touch-manipulation active:bg-positive-soft ${i < filasMes.length-1 ? 'border-b border-border-soft' : ''}`}>
            <div className="flex justify-between items-center">
              <span className="font-bold text-[13px] text-ink">{fmtKey(f.mes)} <span className="text-muted-light font-normal">›</span></span>
              <span className={`font-extrabold tabular-nums text-[14px] ${f.neta < 0 ? 'text-negative' : 'text-positive'}`}>{$$(f.neta)}</span>
            </div>
            <div className="text-[11px] text-muted-light mt-0.5">Bruto {$$(f.bruto)} − gastos del auto {$$(f.gastos)}</div>
          </div>
        ))}
      </div>
      <div className="text-[11px] text-muted-light">Tocá un mes para ver su detalle por semana (Uber, DiDi y gastos). Por mes también cuentan los fijos con detalle (Seguro auto de Segundo, por ejemplo).</div>
    </div>
  );
}

function GastosAuto({ appData, saveData, zapiaData, tarjetasData, brutoMes, selMes, setSelMes }) {
  const [periodo, setPeriodo] = useState(1);        // meses hacia atrás: 1, 3, 6, 12
  const [abierto, setAbierto] = useState({});
  const [detalleAbierto, setDetalleAbierto] = useState(null);
  const [selVeh, setSelVeh] = useState(() => storage.get(SK_VEH)?.value || '');
  const [formVeh, setFormVeh] = useState(null);     // null | 'nuevo' | 'editar'
  const categories = appData.categories || {};
  const dolarMap = appData.dolarTarjeta || {};
  const autoDetalle = appData.autoDetalle || {};
  const vehiculos = appData.vehiculos || [];
  const gv = appData.gastoVehiculo || {};
  const meses = mesesAtras(selMes, periodo);
  // Los items de gastos fijos (ej. Seguro auto de Segundo → Mantenimiento) también cuentan en el auto.
  const etiquetasFijos = { prestamos:'Préstamos', nicolas:'Nicolás', segundo:'Segundo', alquiler:'Alquiler', ...Object.fromEntries(((appData.ajustes?.fijosExtra) || []).map(e => [e.id, e.label])) };
  const clavesDetalle = clavesFijos(appData.ajustes).filter(k => !esTarjetaClave(k));
  const fijosFn = mes => itemsDeFijos(appData.detalleFijos, mes, clavesDetalle, etiquetasFijos);

  // Vehículo activo: el elegido, o el primero (a él van los gastos sin asignar).
  const vehActivo = vehiculos.find(v => v.id === selVeh) || vehiculos[0] || null;
  const elegir = (id) => { setSelVeh(id); storage.set(SK_VEH, id); };
  const filtro = vehActivo ? (i => vehiculoDeGasto(i.id, gv, vehiculos) === vehActivo.id) : null;

  // Consulta sobre Gastos: mismas funciones, mismos filtros, sin duplicar registros.
  const porMes = meses.map(mes => resumenAuto(agruparGastosPorCategoria(zapiaData, tarjetasData, categories, dolarMap, mes, fijosFn(mes)).grupos, filtro));
  const unir = k => porMes.flatMap(r => r[k].items).sort((a,b)=>b.fecha.localeCompare(a.fecha));
  const grupos = ['combustible','peajes','mantenimiento','sinClasificar'].map(k => {
    const items = unir(k);
    return { k, label: porMes[0][k].label, emoji: porMes[0][k].emoji, items, total: items.reduce((s,i)=>s+i.monto,0) };
  });
  const tot = k => grupos.find(g => g.k === k).total;
  const resumen = resumenAutoMeses(zapiaData, tarjetasData, categories, dolarMap, meses, filtro, fijosFn);
  // Rentabilidad: el bruto de Uber/DiDi no se reparte por vehículo, así que se compara con TODOS los vehículos.
  const mesTodos = resumenAutoMeses(zapiaData, tarjetasData, categories, dolarMap, [selMes], null, fijosFn).total;
  const gastosTodos = mesTodos.combustible + mesTodos.peajes + mesTodos.mantenimiento;

  // Km y próximo mantenimiento: solo del vehículo activo.
  const detallesVeh = Object.values(autoDetalle).filter(d => !vehActivo || (d.vehiculoId || vehiculos[0]?.id) === vehActivo.id);
  const kms = detallesVeh.map(d => n(d.km)).filter(Boolean);
  const ultimoKm = kms.length ? Math.max(...kms) : 0;
  const proximos = detallesVeh.filter(d => n(d.proximoKm) > 0).map(d => n(d.proximoKm)).sort((a,b)=>a-b).find(k => k >= ultimoKm);

  const guardarDetalle = (id, d) => saveData({ ...appData, autoDetalle: { ...autoDetalle, [id]: { ...d, vehiculoId: vehActivo?.id || '' } } }).then(() => setDetalleAbierto(null));
  const quitarDetalle = (id) => { const nx = { ...autoDetalle }; delete nx[id]; return saveData({ ...appData, autoDetalle: nx }).then(() => setDetalleAbierto(null)); };
  const asignarVehiculo = (id, vid) => saveData({
    ...appData, gastoVehiculo: { ...gv, [id]: vid },
    autoDetalle: autoDetalle[id] ? { ...autoDetalle, [id]: { ...autoDetalle[id], vehiculoId: vid } } : autoDetalle,
  });

  const guardarVehiculo = async (v) => {
    const lista = vehiculos.some(x => x.id === v.id) ? vehiculos.map(x => x.id === v.id ? v : x) : [...vehiculos, v];
    await saveData({ ...appData, vehiculos: lista });
    elegir(v.id); setFormVeh(null);
  };
  const borrarVehiculo = async () => {
    if (!vehActivo || !window.confirm(`¿Quitar ${vehActivo.marca} ${vehActivo.modelo} (${vehActivo.patente})? Sus gastos no se borran: pasan al primer vehículo.`)) return;
    const gvNuevo = Object.fromEntries(Object.entries(gv).filter(([,vid]) => vid !== vehActivo.id));
    await saveData({ ...appData, vehiculos: vehiculos.filter(v => v.id !== vehActivo.id), gastoVehiculo: gvNuevo });
    setSelVeh('');
  };

  if (vehiculos.length === 0 || formVeh === 'nuevo') return (
    <div>
      <div className="text-[13px] text-muted mb-3">{vehiculos.length === 0 ? 'Cargá tu vehículo para ver y imputar sus gastos. Los que ya tenés en Gastos pasan al primero que cargues.' : ''}</div>
      <FormVehiculo existentes={vehiculos} onSave={guardarVehiculo} onCancel={vehiculos.length ? () => setFormVeh(null) : null}/>
    </div>
  );

  return (
    <div>
      {/* Primero el vehículo, después el mes */}
      <div className="flex gap-2 overflow-x-auto pb-1 mb-2">
        {vehiculos.map(v => (
          <button key={v.id} onClick={()=>elegir(v.id)}
            className={`shrink-0 px-3 py-2 rounded-xl text-left border-[1.5px] touch-manipulation cursor-pointer ${vehActivo.id===v.id?'bg-tab-ganancias text-white border-tab-ganancias':'bg-white text-ink border-border'}`}>
            <div className="text-[13px] font-bold">🚗 {v.marca} {v.modelo}</div>
            <div className={`text-[10px] font-mono ${vehActivo.id===v.id?'opacity-80':'text-muted'}`}>{v.patente}{v.anio ? ` · ${v.anio}` : ''}</div>
          </button>
        ))}
        <button onClick={()=>setFormVeh('nuevo')} className="shrink-0 px-3 py-2 rounded-xl border-2 border-dashed border-border bg-none text-[13px] font-bold text-muted cursor-pointer touch-manipulation">➕ Vehículo</button>
      </div>
      <div className="flex gap-2 mb-3">
        <button onClick={()=>setFormVeh(formVeh==='editar'?null:'editar')} className="border-none bg-border-soft rounded-md cursor-pointer text-[11px] text-muted px-2.5 py-1 touch-manipulation">✏️ Editar</button>
        <button onClick={borrarVehiculo} className="border-none bg-border-soft rounded-md cursor-pointer text-[11px] text-negative px-2.5 py-1 touch-manipulation">🗑️ Quitar</button>
      </div>
      {formVeh === 'editar' && <FormVehiculo inicial={vehActivo} existentes={vehiculos} onSave={guardarVehiculo} onCancel={()=>setFormVeh(null)}/>}

      <select value={selMes} onChange={e=>setSelMes(e.target.value)}
        className="w-full px-3.5 py-2.5 rounded-lg border-[1.5px] border-border text-sm mb-2.5 bg-white text-ink font-semibold cursor-pointer">
        {monthOpts(new Date()).map(k=><option key={k} value={k}>{fmtKey(k)}{k===getKey(new Date())?' — actual':''}</option>)}
      </select>
      <div className="flex bg-border-soft rounded-lg p-1 gap-0.5 mb-3.5">
        {[[1,'Mes'],[3,'3 meses'],[6,'6 meses'],[12,'12 meses']].map(([v,l]) => (
          <button key={v} onClick={()=>setPeriodo(v)} className={`flex-1 py-2 border-none rounded-lg cursor-pointer font-bold text-xs touch-manipulation ${periodo===v?'bg-white text-tab-ganancias shadow-sm':'bg-transparent text-muted'}`}>{l}</button>
        ))}
      </div>

      <div className="bg-tab-ganancias text-white rounded-2xl px-5 py-4 mb-3.5 shadow-md">
        <div className="text-[11px] opacity-80 uppercase font-bold tracking-wide">{vehActivo.marca} {vehActivo.modelo} · {periodo===1?fmtKey(selMes):`últimos ${periodo} meses`}</div>
        <div className="text-[30px] font-extrabold tracking-tight tabular-nums">{$$(tot('combustible')+tot('peajes')+tot('mantenimiento'))}</div>
        <div className="text-[11px] opacity-80 flex gap-3 flex-wrap mt-1">
          <span>⛽ {$$(tot('combustible'))}</span><span>🛣️ {$$(tot('peajes'))}</span><span>🔧 {$$(tot('mantenimiento'))}</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl overflow-hidden mb-3.5 shadow-sm">
        <div className="bg-tab-ganancias text-white px-4 py-2.5 font-bold text-[13px]">🚗 Rentabilidad · todos los vehículos · {fmtKey(selMes)}</div>
        <div className="flex justify-between px-4 py-2.5 border-b border-border-soft"><span className="text-[13px] text-muted">Ingreso bruto (Uber/DiDi)</span><span className="text-[13px] font-bold text-german tabular-nums">{$$(brutoMes)}</span></div>
        <div className="flex justify-between px-4 py-2.5 border-b border-border-soft"><span className="text-[13px] text-muted">Combustible + peajes + mantenimiento</span><span className="text-[13px] font-bold text-negative tabular-nums">{$$(gastosTodos)}</span></div>
        <div className="flex justify-between px-4 py-2.5 bg-paper"><span className="text-[13px] font-bold text-ink">Queda después del auto</span><span className={`text-base font-extrabold tabular-nums ${brutoMes-gastosTodos>=0?'text-positive':'text-negative'}`}>{$$(brutoMes-gastosTodos)}</span></div>
      </div>

      {(ultimoKm > 0 || proximos) && (
        <div className="bg-accent-soft rounded-xl px-4 py-2.5 mb-3.5 text-[12px] text-accent-strong">
          {ultimoKm>0 && <div>Último km registrado: <strong>{new Intl.NumberFormat('es-AR').format(ultimoKm)}</strong></div>}
          {proximos && <div>Próximo mantenimiento previsto: <strong>{new Intl.NumberFormat('es-AR').format(proximos)} km</strong>{ultimoKm>0 && ` (faltan ${new Intl.NumberFormat('es-AR').format(proximos-ultimoKm)})`}</div>}
        </div>
      )}

      {periodo > 1 && (
        <div className="bg-white rounded-2xl overflow-hidden mb-3.5 shadow-sm">
          <table className="w-full border-collapse text-xs">
            <thead><tr className="bg-border-soft">{['Mes','⛽','🛣️','🔧'].map(h=><th key={h} className={`px-2.5 py-2 ${h==='Mes'?'text-left':'text-right'} text-muted font-bold text-[11px]`}>{h}</th>)}</tr></thead>
            <tbody>
              {[...resumen.porMes].reverse().map((m,i)=>(
                <tr key={m.mes} className={i%2===0?'bg-white':'bg-paper'}>
                  <td className="px-2.5 py-2 font-semibold text-ink">{fmtKey(m.mes)}</td>
                  <td className="px-2.5 py-2 text-right tabular-nums">{$$(m.combustible)}</td><td className="px-2.5 py-2 text-right tabular-nums">{$$(m.peajes)}</td><td className="px-2.5 py-2 text-right tabular-nums">{$$(m.mantenimiento)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {grupos.map(g => (
        <div key={g.k} className="bg-white rounded-2xl overflow-hidden mb-3 shadow-sm">
          <div onClick={()=>setAbierto(p=>({...p,[g.k]:!p[g.k]}))} className="flex items-center px-4 py-3 cursor-pointer touch-manipulation">
            <span className="text-xl mr-2.5">{g.emoji}</span>
            <div className="flex-1"><div className="text-[13px] font-bold text-ink">{g.label}</div><div className="text-[11px] text-muted-light">{g.items.length} gasto{g.items.length!==1?'s':''}</div></div>
            <span className="font-extrabold text-sm text-tab-ganancias mr-2 tabular-nums">{$$(g.total)}</span><span className="text-muted-light text-xs">{abierto[g.k]?'▲':'▼'}</span>
          </div>
          {g.k==='sinClasificar' && g.items.length>0 && abierto[g.k] && <div className="px-4 pb-2 text-[11px] text-muted bg-[#FFFBF5]">Estos gastos están en "Auto" genérico. Pasalos a Combustible, Mantenimiento o Peajes/TelePASE desde la pestaña Gastos (✏️) para que se sumen arriba.</div>}
          {abierto[g.k] && g.items.map(item => (
            <div key={item.id}>
              <div className="flex items-center pl-11 pr-3.5 py-2.5 border-t border-border-soft bg-[#FAFAFA]">
                <div className="flex-1">
                  <div className="text-[13px] text-ink font-medium">{item.key}</div>
                  <div className="text-[11px] text-muted-light mt-0.5 flex gap-2 items-center flex-wrap">
                    {item.origen==='tarjeta' ? <span className="bg-accent-soft text-accent-strong rounded px-1.5 py-0.5 font-bold">💳 {item.tarjeta}</span> : item.origen==='fijo' ? <span className="bg-negative-soft text-negative rounded px-1.5 py-0.5 font-bold">📌 {item.fijoLabel}</span> : <span>{item.medio==='efectivo'?'💵':'📲'}</span>}
                    <span>{item.origen==='fijo' ? fmtKey(item.mes) : item.fecha.split('-').reverse().join('/')}</span>
                    {autoDetalle[item.id]?.tipo && <span className="bg-positive-soft text-positive rounded px-1.5 py-0.5 font-bold">{autoDetalle[item.id].tipo}</span>}
                    {autoDetalle[item.id]?.km ? <span>{new Intl.NumberFormat('es-AR').format(autoDetalle[item.id].km)} km</span> : null}
                    <button onClick={()=>setDetalleAbierto(detalleAbierto===item.id?null:item.id)} className="border-none bg-border-soft rounded-md cursor-pointer text-[10px] text-muted px-1.5 py-0.5 font-semibold touch-manipulation">{autoDetalle[item.id]?'📝 ver / editar':'➕ detalle'}</button>
                    {vehiculos.length > 1 && (
                      <select value={vehActivo.id} onChange={e=>asignarVehiculo(item.id, e.target.value)}
                        className="border-none bg-border-soft rounded-md text-[10px] text-muted px-1 py-0.5 font-semibold">
                        {vehiculos.map(v => <option key={v.id} value={v.id}>🚗 {v.patente}</option>)}
                      </select>
                    )}
                  </div>
                </div>
                <span className="font-bold text-[13px] text-tab-ganancias tabular-nums">{$$(item.monto)}</span>
              </div>
              {detalleAbierto===item.id && <DetalleGastoAuto item={item} detalle={autoDetalle[item.id]} onSave={d=>guardarDetalle(item.id,d)} onClear={()=>quitarDetalle(item.id)}/>}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function Auto({ appData, saveData, zapiaData, tarjetasData, onRefresh }) {
  const [tab, setTab] = useState('ganancias');
  const [selMes, setSelMes] = useState(getKey(new Date()));
  const [refreshing, setRefreshing] = useState(false);
  const handleRefresh = async () => { setRefreshing(true); await onRefresh?.(); setRefreshing(false); };
  const brutoMes = brutoUberDiDiMes(appData.uberDiDi, selMes);

  return (
    <div className="max-w-[480px] mx-auto p-4 bg-positive-soft min-h-[calc(100vh-70px)] overflow-y-auto">
      <div className="bg-tab-ganancias rounded-2xl px-5 py-4.5 mb-4 text-white shadow-md flex justify-between items-center">
        <div><div className="text-xl font-extrabold">🚗 Auto</div><div className="text-xs opacity-75 mt-0.5">Carga semanal · vehículos · combustible · peajes · mantenimiento</div></div>
        <button onClick={handleRefresh} disabled={refreshing} className="bg-white/15 border border-white/30 rounded-lg text-white px-2.5 py-1.5 cursor-pointer text-xs font-bold touch-manipulation">{refreshing ? '...' : '↻'}</button>
      </div>
      <div className="flex bg-border-soft rounded-xl p-1 mb-3.5 gap-0.5">
        {[['ganancias','💵 Ganancias'],['gastos','🔧 Vehículos y gastos']].map(([k,l])=>(
          <button key={k} onClick={()=>setTab(k)} className={`flex-1 py-2.5 border-none rounded-lg cursor-pointer font-bold text-xs touch-manipulation ${tab===k?'bg-white text-tab-ganancias shadow-sm':'bg-transparent text-muted'}`}>{l}</button>
        ))}
      </div>
      {tab==='ganancias' && <Ganancias appData={appData} saveData={saveData} zapiaData={zapiaData} tarjetasData={tarjetasData}/>}
      {tab==='gastos' && <GastosAuto appData={appData} saveData={saveData} zapiaData={zapiaData} tarjetasData={tarjetasData} brutoMes={brutoMes} selMes={selMes} setSelMes={setSelMes}/>}
    </div>
  );
}
