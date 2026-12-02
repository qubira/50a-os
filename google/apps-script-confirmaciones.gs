// Recibe las confirmaciones de la invitación y las escribe en la hoja.
var ID_HOJA = '1LUQ8exWlAte9zI2oxrd9SuNDqG85873wbvX_2Z-_9fc';
var FORMATO_FECHA = 'dd/MM/yyyy hh:mm am/pm';

function doPost(e) {
  if (!e || !e.postData) return ContentService.createTextOutput('sin datos');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    guardar(JSON.parse(e.postData.contents));
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput('ok');
}

function clave(x) {
  return String(x == null ? '' : x).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function columna(hoja, encabezados, nombre, crear) {
  for (var i = 0; i < encabezados.length; i++) if (clave(encabezados[i]) === clave(nombre)) return i + 1;
  if (!crear) return 0;
  var c = hoja.getLastColumn() + 1;
  hoja.getRange(1, c).setValue(nombre);
  return c;
}

// Busca una columna por cualquiera de sus títulos; si no existe, usa la columna `fija` si está libre;
// si tampoco, crea una nueva al final con el primer título.
function columnaFija(hoja, encabezados, nombres, fija) {
  for (var k = 0; k < nombres.length; k++) {
    var c = columna(hoja, encabezados, nombres[k], false);
    if (c) return c;
  }
  if (!String(hoja.getRange(1, fija).getValue()).trim()) {
    hoja.getRange(1, fija).setValue(nombres[0]);
    return fija;
  }
  return columna(hoja, encabezados, nombres[0], true);
}

// Columna M: primera vez que abren la invitación.
function columnaApertura(hoja, encabezados) {
  return columnaFija(hoja, encabezados, ['Abrió la invitación'], 13);
}

// Columna N: última vez que abren la invitación (se actualiza en cada visita).
function columnaUltimaVista(hoja, encabezados) {
  return columnaFija(hoja, encabezados, ['Última visualización', 'Ultimo visualizacion', 'Última vez que abrió'], 14);
}

// La lista de invitados es la pestaña con gid=0 ("Hoja 1"), aunque haya otras pestañas antes (dashboard).
function hojaInvitados() {
  var libro = SpreadsheetApp.openById(ID_HOJA);
  var hojas = libro.getSheets();
  for (var i = 0; i < hojas.length; i++) if (hojas[i].getSheetId() === 0) return hojas[i];
  for (var j = 0; j < hojas.length; j++) if (clave(hojas[j].getRange(1, 2).getValue()) === 'nombre') return hojas[j];
  return hojas[0];
}

function guardar(datos) {
  var hoja = hojaInvitados();
  var valores = hoja.getDataRange().getValues();
  var encabezados = valores[0];
  for (var i = 1; i < valores.length; i++) {
    var mismoId = datos.id != null && String(valores[i][0]).trim() === String(datos.id).trim();
    if (!mismoId || clave(valores[i][1]) !== clave(datos.nombre)) continue;
    if (datos.tipo === 'apertura') {
      var ahora = new Date();
      // Primera vez que el invitado abre su enlace: columna M (no se vuelve a cambiar).
      var cA = columnaApertura(hoja, encabezados);
      var primera = hoja.getRange(i + 1, cA);
      if (!primera.getValue()) primera.setValue(ahora).setNumberFormat(FORMATO_FECHA);
      // Última vez que lo abre: columna N (se actualiza en cada visita).
      var cU = columnaUltimaVista(hoja, hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0]);
      hoja.getRange(i + 1, cU).setValue(ahora).setNumberFormat(FORMATO_FECHA);
      return;
    }
    if (datos.tipo === 'regalo') {
      hoja.getRange(i + 1, columna(hoja, encabezados, 'Regalo', true)).setValue(datos.regalo || '');
      hoja.getRange(i + 1, columna(hoja, hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0], 'Regalo elegido el', true)).setValue(new Date());
      return;
    }
    var n = Number(datos.personas) || 0;
    var texto = datos.asiste ? 'Confirmado – ' + n + (n === 1 ? ' persona' : ' personas') : 'No asistirá';
    hoja.getRange(i + 1, columna(hoja, encabezados, 'Confirmación', true)).setValue(texto);
    hoja.getRange(i + 1, columna(hoja, hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0], 'Respondió el', true)).setValue(new Date());
    return;
  }
}

// Para probar desde el editor: elige "probar" y pulsa Ejecutar.
// Pone la fecha y hora en la columna M (si está vacía) y en la N de la fila N.º 1 (luego bórralas a mano).
function probar() {
  guardar({ tipo: 'apertura', id: '1', nombre: 'Rofelia' });
}
