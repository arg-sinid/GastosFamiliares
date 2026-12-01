// ─────────────────────────────────────────────────────────────────────
//  CONTROL DE GASTOS FAMILIAR — Apps Script v5
//  Lee la hoja "Tarjetas" (cargada por Zapia) con columnas:
//  id_unico | mes | tarjeta | fecha | comercio | detalle_original |
//  categoria | subcategoria | importe | moneda | cuotas | cuota_actual |
//  tipo_movimiento | archivo_origen | fecha_carga
// ─────────────────────────────────────────────────────────────────────

const SHEET_ID       = "1cMVhNzKL1nRcIJRf_WS_kyC981K8kkW3TY201EH-CXw";
const SHEET_CONTROL  = "Control 2026";
const SHEET_ZAPIA    = "Registro Diario";
const SHEET_TARJETAS = "Tarjetas";
const SHEET_DATA     = "_app_data_";

const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio",
               "Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

const HEADERS_CONTROL = [
  "Mes","Julieta (ICBC)","Germán (transfers.)","Total Ingresos",
  "Tarjeta ICBC","Tarjeta BNA","Préstamos","Nicolás","Segundo","Alquiler",
  "Total Gastos Fijos","Deuda Anterior","Total Egresos","Saldo / Ahorro","Última sync"
];

// ── App data (config: categorías, dólar tarjeta por mes, etc.) ────────
function getDataSheet() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sh = ss.getSheetByName(SHEET_DATA);
  if (!sh) { sh = ss.insertSheet(SHEET_DATA); sh.hideSheet(); }
  return sh;
}
function readAppData() {
  try {
    const val = getDataSheet().getRange("A1").getValue();
    if (!val) return { monthly:{}, categories:{}, uberDiDi:[], gastosRecurrentes:{}, saldoJulieta:{}, dolarTarjeta:{}, ahorroMovimientos:[] };
    const d = JSON.parse(val);
    return {
      monthly: d.monthly||{}, categories: d.categories||{}, uberDiDi: d.uberDiDi||[],
      gastosRecurrentes: d.gastosRecurrentes||{}, saldoJulieta: d.saldoJulieta||{},
      dolarTarjeta: d.dolarTarjeta||{}, ahorroMovimientos: d.ahorroMovimientos||[]
    };
  } catch(e) {
    return { monthly:{}, categories:{}, uberDiDi:[], gastosRecurrentes:{}, saldoJulieta:{}, dolarTarjeta:{}, ahorroMovimientos:[] };
  }
}
function writeAppData(data) { getDataSheet().getRange("A1").setValue(JSON.stringify(data)); }

function parseCosto(val) {
  if (typeof val==="number") return val;
  return parseFloat(String(val).replace(/[$\s]/g,"").replace(/\./g,"").replace(",",".")) || 0;
}
function normQuien(val) {
  const s=String(val||"").toLowerCase().trim();
  if(s.includes("german")||s.includes("germán")) return "Germán";
  if(s.includes("juliet")) return "Julieta";
  return val;
}
function fmtFechaCell(val) {
  if (val instanceof Date) return Utilities.formatDate(val, "America/Argentina/Buenos_Aires", "yyyy-MM-dd");
  return String(val||"").trim();
}

// Normaliza el campo "mes" a formato canónico "YYYY-MM", sin importar si Sheets
// lo guardó como texto plano, con guiones sin ceros, o como fecha autoconvertida.
function normalizarMes(val) {
  if (val instanceof Date) return Utilities.formatDate(val, "America/Argentina/Buenos_Aires", "yyyy-MM");
  const s = String(val||"").trim();
  if (/^\d{4}-\d{2}$/.test(s)) return s; // ya viene correcto
  const m = s.match(/^(\d{4})-(\d{1,2})$/);
  if (m) return m[1] + "-" + m[2].padStart(2,"0");
  return s; // último recurso: devolver tal cual
}

// Lee y parsea la hoja "Registro Diario" (gastos que carga Zapia desde WhatsApp)
function leerRegistroDiario(ss) {
  const sheet = ss.getSheetByName(SHEET_ZAPIA);
  if (!sheet) return [];
  const vals = sheet.getDataRange().getValues();
  if (vals.length <= 1) return [];
  return vals.slice(1).filter(r=>r[0]!=="").map(row=>({
    fecha: fmtFechaCell(row[0]), hora:String(row[1]||"").trim(), quien:normQuien(row[2]),
    que:String(row[3]||"").trim(), costo:parseCosto(row[4]), medio:String(row[5]||"").toLowerCase().trim()
  })).filter(r=>r.fecha&&r.que);
}

// ── doGet ─────────────────────────────────────────────────────────────
function doGet(e) {
  try {
    const tipo = (e&&e.parameter&&e.parameter.tipo)||"";

    if (tipo==="appdata") {
      return ContentService.createTextOutput(JSON.stringify({status:"ok",data:readAppData()}))
                           .setMimeType(ContentService.MimeType.JSON);
    }

    if (tipo==="zapia") {
      const ss=SpreadsheetApp.openById(SHEET_ID);
      return ContentService.createTextOutput(JSON.stringify({status:"ok",data:leerRegistroDiario(ss)})).setMimeType(ContentService.MimeType.JSON);
    }

    // ── Tarjetas: lee la hoja que carga Zapia ──────────────────────
    if (tipo==="tarjetas") {
      const ss=SpreadsheetApp.openById(SHEET_ID);
      const sheet=ss.getSheetByName(SHEET_TARJETAS);
      if(!sheet) return ContentService.createTextOutput(JSON.stringify({status:"ok",data:[]})).setMimeType(ContentService.MimeType.JSON);
      const vals=sheet.getDataRange().getValues();
      if(vals.length<=1) return ContentService.createTextOutput(JSON.stringify({status:"ok",data:[]})).setMimeType(ContentService.MimeType.JSON);

      // Mapear headers por nombre (case-insensitive) para tolerar orden distinto
      const headers = vals[0].map(h => String(h).toLowerCase().trim());
      const idx = (name) => headers.indexOf(name);

      const iId = idx("id_unico"), iMes = idx("mes"), iTarjeta = idx("tarjeta"),
            iFecha = idx("fecha"), iComercio = idx("comercio"), iDetalleOrig = idx("detalle_original"),
            iCategoria = idx("categoria"), iSubcategoria = idx("subcategoria"),
            iImporte = idx("importe"), iMoneda = idx("moneda"),
            iCuotas = idx("cuotas"), iCuotaActual = idx("cuota_actual"),
            iTipoMov = idx("tipo_movimiento");

      const datos = vals.slice(1).filter(r => r[iComercio] !== "" && r[iComercio] != null).map(row => ({
        id:          iId>=0 ? String(row[iId]) : "",
        mes:         iMes>=0 ? normalizarMes(row[iMes]) : "",
        tarjeta:     iTarjeta>=0 ? String(row[iTarjeta]).trim().toUpperCase() : "",
        fecha:       iFecha>=0 ? fmtFechaCell(row[iFecha]) : "",
        comercio:    iComercio>=0 ? String(row[iComercio]).trim() : "",
        categoriaZapia: iCategoria>=0 ? String(row[iCategoria]).trim() : "",
        subcategoriaZapia: iSubcategoria>=0 ? String(row[iSubcategoria]).trim() : "",
        importe:     iImporte>=0 ? parseCosto(row[iImporte]) : 0,
        moneda:      iMoneda>=0 ? String(row[iMoneda]).trim().toUpperCase() : "ARS",
        cuotas:      iCuotas>=0 ? String(row[iCuotas]).trim() : "",
        tipoMovimiento: iTipoMov>=0 ? String(row[iTipoMov]).trim().toLowerCase() : "consumo",
      })).filter(r => r.comercio && r.mes && r.tarjeta);

      return ContentService.createTextOutput(JSON.stringify({status:"ok",data:datos})).setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({status:"ok",msg:"API v5"})).setMimeType(ContentService.MimeType.JSON);
  } catch(err) {
    return ContentService.createTextOutput(JSON.stringify({status:"error",msg:err.toString()})).setMimeType(ContentService.MimeType.JSON);
  }
}

// ── doPost ────────────────────────────────────────────────────────────
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    // Evita dos guardados simultáneos pisándose entre sí.
    lock.waitLock(15000);

    const payload = JSON.parse(e.postData.contents);
    const allData           = payload.allData           || {};
    const categories        = payload.categories        || {};
    const uberDiDi          = payload.uberDiDi          || [];
    const gastosRecurrentes = payload.gastosRecurrentes  || {};
    const saldoJulieta      = payload.saldoJulieta       || {};
    const dolarTarjeta      = payload.dolarTarjeta       || {};
    const ahorroMovimientos = payload.ahorroMovimientos  || [];
    const totalesTarjetas   = payload.totalesTarjetas    || {};

    // Guardado principal: una sola escritura al dato persistente.
    writeAppData({
      monthly: allData,
      categories,
      uberDiDi,
      gastosRecurrentes,
      saldoJulieta,
      dolarTarjeta,
      ahorroMovimientos
    });

    // La hoja Control es un resumen derivado. Se reconstruye en bloque,
    // evitando una lectura/escritura de Sheets por cada mes y los insertRowBefore
    // repetidos que hacían lento el guardado.
    actualizarControlEnBloque(allData, uberDiDi, totalesTarjetas);

    return ContentService
      .createTextOutput(JSON.stringify({status:"ok", meses:Object.keys(allData).length}))
      .setMimeType(ContentService.MimeType.JSON);
  } catch(err) {
    return ContentService
      .createTextOutput(JSON.stringify({status:"error", msg:err.toString()}))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

// Actualiza "Control 2026" en operaciones por bloque.
// Mantiene el mismo resultado que la versión anterior, pero evita llamadas
// repetidas a Google Sheets dentro del bucle de meses.
function actualizarControlEnBloque(allData, uberDiDi, totalesTarjetas) {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sheet = ss.getSheetByName(SHEET_CONTROL);
  if (!sheet) sheet = ss.insertSheet(SHEET_CONTROL);

  const zapiaData = leerRegistroDiario(ss);
  const keys = Object.keys(allData).sort();
  const now = new Date().toLocaleString("es-AR");

  const rows = keys.map(key => {
    const parts = key.split("-");
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const mesLabel = `${MESES[month-1]} ${year}`;
    const d = allData[key] || {};

    // Mantener la lógica histórica de Control 2026:
    // transferencias de Uber/DiDi + efectivo de cierre,
    // descontando gastos de Julieta vía transferencia.
    const enMes = uberDiDi.filter(r => r.fecha && r.fecha.slice(0,7) === key);
    const transferencias = enMes
      .filter(r => r.transferencia > 0)
      .reduce((s,r) => s + (Number(r.transferencia) || 0), 0);
    const cierreMes = enMes
      .filter(r => r.efectivoCierreMes > 0)
      .reduce((s,r) => s + (Number(r.efectivoCierreMes) || 0), 0);
    const gastosJulietaTransf = zapiaData
      .filter(r => r.fecha && r.fecha.slice(0,7) === key && r.quien === "Julieta" && r.medio === "transferencia")
      .reduce((s,r) => s + r.costo, 0);
    const germanIncome = Math.max(0, transferencias - gastosJulietaTransf) + cierreMes;

    const julieta = parseFloat(d.ingresos?.julieta) || 0;
    const totalIng = julieta + germanIncome;

    const tCard = totalesTarjetas[key] || {};
    const icbc = tCard.icbc !== undefined ? tCard.icbc : (parseFloat(d.gastos?.icbc) || 0);
    const bna = tCard.bna !== undefined ? tCard.bna : (parseFloat(d.gastos?.bna) || 0);
    const prestamos = parseFloat(d.gastos?.prestamos) || 0;
    const nicolas = parseFloat(d.gastos?.nicolas) || 0;
    const segundo = parseFloat(d.gastos?.segundo) || 0;
    const alquiler = parseFloat(d.gastos?.alquiler) || 0;
    const totalGas = icbc + bna + prestamos + nicolas + segundo + alquiler;
    const deuda = parseFloat(d.deuda_anterior) || 0;
    const egresos = totalGas + deuda;
    const saldo = totalIng - egresos;

    return [mesLabel, julieta, germanIncome, totalIng, icbc, bna,
            prestamos, nicolas, segundo, alquiler, totalGas, deuda,
            egresos, saldo, now];
  });

  // Encabezados y formato estructural.
  const hr = sheet.getRange(1,1,1,HEADERS_CONTROL.length);
  hr.setValues([HEADERS_CONTROL]);
  hr.setFontWeight("bold")
    .setBackground("#1A365D")
    .setFontColor("#FFFFFF")
    .setHorizontalAlignment("center")
    .setWrap(true);
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1,40);

  // El contenido de Control es totalmente derivado: se reemplaza en bloque.
  const oldLastRow = sheet.getLastRow();
  if (oldLastRow > 1) {
    sheet.getRange(2,1,oldLastRow-1,HEADERS_CONTROL.length).clearContent();
  }
  if (rows.length) {
    sheet.getRange(2,1,rows.length,HEADERS_CONTROL.length).setValues(rows);
  }

  const lastRow = Math.max(2, rows.length + 1);
  if (rows.length) {
    sheet.getRange(2,2,rows.length,12)
      .setNumberFormat("$#,##0")
      .setHorizontalAlignment("right");
    sheet.getRange(2,14,rows.length,1)
      .setNumberFormat("$#,##0")
      .setFontWeight("bold");

    const saldos = rows.map(r => {
      const v = Number(r[13]) || 0;
      return [v > 0 ? "#276749" : v < 0 ? "#C53030" : "#718096"];
    });
    // Google Sheets no permite setFontColor con una matriz simple; aplicamos
    // por bloques según el signo, evitando recorrer celda por celda cuando es posible.
    const positivos = [], negativos = [], ceros = [];
    saldos.forEach((c,i) => {
      if (c[0] === "#276749") positivos.push(i+2);
      else if (c[0] === "#C53030") negativos.push(i+2);
      else ceros.push(i+2);
    });
    positivos.forEach(r => sheet.getRange(r,14).setFontColor("#276749"));
    negativos.forEach(r => sheet.getRange(r,14).setFontColor("#C53030"));
    ceros.forEach(r => sheet.getRange(r,14).setFontColor("#718096"));
  }

  // Una sola configuración de anchos, fuera del bucle de meses.
  [130,110,120,110,100,110,100,90,90,90,120,110,120,120,140]
    .forEach((w,i) => sheet.setColumnWidth(i+1,w));

  sheet.getRange(1,2,1,3).setBackground("#276749");
  sheet.getRange(1,5,1,7).setBackground("#C53030");
  sheet.getRange(1,12,1,3).setBackground("#744210");
  sheet.getRange(1,14,1,2).setBackground("#2B6CB0");
}

// ══════════════════════════════════════════════════════════════════════
//  PARA ACTUALIZAR (URL no cambia):
//  1. Extensiones → Apps Script → pegar este código → Guardar
//  2. Implementar → Administrar implementaciones → ✏️ → Nueva versión → Implementar
//
//  IMPORTANTE: la hoja "Tarjetas" debe tener estos encabezados exactos
//  en la primera fila (Zapia ya los genera así):
//  id_unico | mes | tarjeta | fecha | comercio | detalle_original |
//  categoria | subcategoria | importe | moneda | cuotas | cuota_actual |
//  tipo_movimiento | archivo_origen | fecha_carga
// ══════════════════════════════════════════════════════════════════════
