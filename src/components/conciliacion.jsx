// Vistas de conciliación compartidas por Control y Principal. Solo MUESTRAN lo que calcula el motor.
import { $$, fmtDate } from '../utils.js';

const fd = f => fmtDate(new Date(f + 'T12:00:00'));
const neg = v => v < 0 ? `-${$$(Math.abs(v))}` : $$(v);

export function Linea({ label, valor, color, bold, signo }) {
  return (
    <div className="flex justify-between items-center px-4 py-2 border-t border-border-soft bg-white">
      <span className={`text-[13px] ${bold ? 'font-bold text-ink' : 'text-muted'}`}>{label}</span>
      <span className={`text-[13px] tabular-nums ${bold ? 'font-extrabold' : 'font-bold'}`} style={{ color: color || 'var(--color-ink)' }}>{signo}{$$(valor)}</span>
    </div>
  );
}

// Gasto hormiga = saldo real declarado − saldo esperado. Negativo: se gastó plata que no se anotó. Positivo: hay más de lo esperado (falta registrar un ingreso).
export function DiferenciaBox({ diferencia, etiqueta = 'Gasto hormiga' }) {
  const cero = Math.round(diferencia) === 0, hormiga = diferencia < 0;
  const bg = cero ? 'bg-positive-soft' : hormiga ? 'bg-negative-soft' : 'bg-accent-soft';
  const tx = cero ? 'text-positive' : hormiga ? 'text-negative' : 'text-accent-strong';
  return (
    <div className={`flex justify-between items-center px-4 py-2.5 border-t-2 border-border-soft ${bg}`}>
      <div className="pr-2">
        <div className={`text-[13px] font-bold ${tx}`}>{etiqueta}</div>
        <div className={`text-[11px] mt-0.5 ${tx}`}>{cero ? '✓ Cierra justo' : hormiga ? 'Se gastó plata que no se registró' : 'Hay más de lo esperado: falta registrar un ingreso'}</div>
      </div>
      <div className={`text-xl font-extrabold tabular-nums ${tx}`}>{neg(diferencia)}</div>
    </div>
  );
}

const Encabezado = ({ children, abierto }) => (
  <div className={`px-4 py-2 text-[11px] font-bold uppercase tracking-wide ${abierto ? 'bg-[#FFFBF5] text-accent-strong' : 'bg-paper text-muted'}`}>{children}</div>
);

// Uala de Julieta. Primero el período abierto (el estimado que usa Principal); abajo la última conciliación cerrada.
//   estimado = saldo declarado + transferencias de Germán − gastos de Julieta por transferencia.
// Cuando Julieta declara su saldo real, ese saldo reemplaza al estimado y lo que no coincide queda como gasto hormiga.
export function ConciliacionUalaDetalle({ conciliacion }) {
  const { periodos, abierto } = conciliacion;
  const p = periodos.length ? periodos[periodos.length - 1] : null;
  if (!p && !abierto) return <div className="px-4 py-3 text-[12px] text-muted-light">Julieta todavía no declaró ningún saldo: el primero es el punto de partida y recién el siguiente se concilia.</div>;
  const verAbierto = abierto && (!p || abierto.fechaInicio === p.fechaFin);
  return (
    <div>
      {verAbierto && (
        <div>
          <Encabezado abierto>⏳ Período abierto desde {fd(abierto.fechaInicio)}</Encabezado>
          <Linea label="Saldo declarado" valor={abierto.saldoIni}/>
          {abierto.transferido > 0 && <Linea label="+ Transferencias de Germán" valor={abierto.transferido} color="var(--color-tab-tarjetas)"/>}
          {abierto.deposito > 0 && <Linea label="+ Depósito de efectivo" valor={abierto.deposito} color="var(--color-tab-tarjetas)"/>}
          <Linea label="− Gastos de Julieta por transferencia" valor={abierto.gastosJulieta} color="var(--color-tab-gastos)"/>
          <Linea label="= Saldo estimado a hoy" valor={abierto.esperado} bold/>
        </div>
      )}
      {p && (
        <div className={verAbierto ? 'border-t-2 border-border-soft' : ''}>
          <Encabezado>Última conciliación · {fd(p.fechaInicio)} → {fd(p.fechaFin)}</Encabezado>
          <Linea label="Saldo declarado anterior" valor={p.saldoIni}/>
          <Linea label="+ Transferencias de Germán" valor={p.transferido} color="var(--color-tab-tarjetas)"/>
          {p.deposito > 0 && <Linea label="+ Depósito de efectivo" valor={p.deposito} color="var(--color-tab-tarjetas)"/>}
          <Linea label="− Gastos de Julieta por transferencia" valor={p.gastosJulieta} color="var(--color-tab-gastos)"/>
          <Linea label="= Saldo estimado" valor={p.esperado} bold/>
          <Linea label="Saldo real declarado" valor={p.saldoReal} bold/>
          <DiferenciaBox diferencia={p.diferencia}/>
        </div>
      )}
    </div>
  );
}

// Efectivo (un solo fondo de Germán y Julieta, separado de la Uala). Se declara los domingos y no entra al cálculo mensual:
// sirve para detectar gasto en efectivo que no se anotó.
//   esperado = efectivo anterior + lo que quedó en efectivo del trabajo − depósito − gastos en efectivo (Germán y Julieta).
export function ConciliacionEfectivoDetalle({ conciliacion }) {
  const { periodos, abierto } = conciliacion;
  const p = periodos.length ? periodos[periodos.length - 1] : null;
  if (!p && !abierto) return <div className="px-4 py-3 text-[12px] text-muted-light">Todavía no declaraste efectivo (Auto → carga del domingo). La primera declaración es el punto de partida.</div>;
  const verAbierto = abierto && (!p || abierto.fechaInicio === p.fechaFin);
  return (
    <div>
      {verAbierto && (
        <div>
          <Encabezado abierto>⏳ Período abierto desde {fd(abierto.fechaInicio)}</Encabezado>
          <Linea label="Efectivo declarado" valor={abierto.saldoIni}/>
          {abierto.deposito > 0 && <Linea label="− Depositado en la Uala" valor={abierto.deposito} color="var(--color-tab-tarjetas)"/>}
          <Linea label="− Gastos en efectivo de Germán" valor={abierto.gastosEfectivoGerman} color="var(--color-tab-gastos)"/>
          <Linea label="− Gastos en efectivo de Julieta" valor={abierto.gastosEfectivoJulieta} color="var(--color-tab-gastos)"/>
          <Linea label="= Efectivo estimado a hoy" valor={abierto.esperado} bold/>
        </div>
      )}
      {p && (
        <div className={verAbierto ? 'border-t-2 border-border-soft' : ''}>
          <Encabezado>Última conciliación · {fd(p.fechaInicio)} → {fd(p.fechaFin)}</Encabezado>
          <Linea label="Efectivo declarado anterior" valor={p.saldoIni}/>
          <Linea label="+ Quedó en efectivo del trabajo" valor={p.efectivoRetenido} color="var(--color-german)"/>
          {p.deposito > 0 && <Linea label="− Depositado en la Uala" valor={p.deposito} color="var(--color-tab-tarjetas)"/>}
          <Linea label="− Gastos en efectivo de Germán" valor={p.gastosEfectivoGerman} color="var(--color-tab-gastos)"/>
          <Linea label="− Gastos en efectivo de Julieta" valor={p.gastosEfectivoJulieta} color="var(--color-tab-gastos)"/>
          <Linea label="= Efectivo esperado" valor={p.esperado} bold/>
          <Linea label="Efectivo declarado" valor={p.saldoReal} bold/>
          <DiferenciaBox diferencia={p.diferencia} etiqueta="Gasto hormiga en efectivo"/>
        </div>
      )}
    </div>
  );
}
