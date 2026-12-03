/**
 * Perú Sano SRL (www.perusanoapp.com)
 * Backend Receptor Seguro Multi-Canal + Mesa de Partes Virtual + Validación SUNAT (Google Apps Script Web App)
 *
 * Seguridad extrema implementada (OWASP ASVS / Ley N° 29733 / Cero Hardcoding):
 *  - Cero hardcoding: todos los correos, APIs externas, tokens, hojas y carpetas se leen exclusivamente
 *    desde Propiedades del Script (PropertiesService), nunca en código fuente ni en el frontend.
 *  - Enrutamiento opaco por clave interna (areaKey): nunca se aceptan correos destino del cliente ni se devuelven correos internos en JSON.
 *  - Lista blanca estricta de canales (software, empresas, mesa_partes, validar_documento).
 *  - Validación matemática oficial SUNAT Módulo 11 + consulta segura server-side con caché (CacheService) y protección anti-SSRF.
 *  - Validación de longitud, formato, detección activa de XSS/scripts/inyección de cabeceras y neutralización de CSV/Sheet Formula Injection.
 *  - Verificación de firma binaria (magic bytes) en archivos adjuntos Base64 y bloqueo de dobles extensiones.
 *  - Rate limiting del lado servidor mediante CacheService + rechazo honeypot + generación segura de códigos de cargo en servidor.
 *
 * Propiedades requeridas en Configuración del proyecto -> Propiedades de la secuencia de comandos:
 *  - EMAIL_MESA_PARTES     (correo institucional Mesa de Partes)
 *  - EMAIL_GERENCIA        (correo institucional Gerencia General)
 *  - EMAIL_ADMINISTRACION  (correo institucional Administración)
 *  - SUNAT_API_TEMPLATE    (URL HTTPS con marcador {numero}, ej. proveedor gratuito OpenRUC o API con token)
 * Propiedades opcionales:
 *  - SUNAT_API_TOKEN       (Bearer token si usas proveedor con autenticación)
 *  - DNI_API_TEMPLATE      (URL HTTPS opcional con marcador {numero} para consultas DNI)
 *  - DNI_API_TOKEN         (Bearer token opcional para DNI)
 *  - EMAIL_RESPALDO_BCC, AUDIT_SHEET_ID, DRIVE_FOLDER_ID, ALLOWED_DOMAIN
 */

function getProp(key) {
  try {
    if (typeof PropertiesService !== 'undefined' && PropertiesService.getScriptProperties) {
      const val = PropertiesService.getScriptProperties().getProperty(key);
      if (val) return String(val).trim();
    }
  } catch (_e) {}
  return '';
}

const EMAIL_MESA_PARTES = getProp('EMAIL_MESA_PARTES');
const EMAIL_GERENCIA = getProp('EMAIL_GERENCIA');
const EMAIL_ADMINISTRACION = getProp('EMAIL_ADMINISTRACION');
const ALLOWED_DOMAIN = getProp('ALLOWED_DOMAIN');
const CC_CORPORATIVO = [EMAIL_GERENCIA, EMAIL_ADMINISTRACION].filter(Boolean).join(',');
const EMAIL_RESPALDO_BCC = getProp('EMAIL_RESPALDO_BCC');
const AUDIT_SHEET_ID = getProp('AUDIT_SHEET_ID');
const DRIVE_FOLDER_ID = getProp('DRIVE_FOLDER_ID');
const SUNAT_API_TEMPLATE = getProp('SUNAT_API_TEMPLATE');
const SUNAT_API_TOKEN = getProp('SUNAT_API_TOKEN');
const DNI_API_TEMPLATE = getProp('DNI_API_TEMPLATE');
const DNI_API_TOKEN = getProp('DNI_API_TOKEN');

const NOMBRE_REMITENTE = getProp('NOMBRE_REMITENTE') || 'Perú Sano SRL • Mesa de Partes y Plataforma';
const MAX_PAYLOAD_CHARS = 52 * 1024 * 1024;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_EMAIL_ATTACH_BYTES = 18 * 1024 * 1024;
const RATE_LIMIT_WINDOW_SEC = 60;
const RATE_LIMIT_MAX_REQ = 25;
const DOC_CACHE_TTL_SEC = 21600; // 6 horas

const AREA_ROUTING = {
  mesa_partes: { email: EMAIL_MESA_PARTES, label: 'Mesa de Partes Virtual' },
  gerencia: { email: EMAIL_GERENCIA, label: 'Gerencia General' },
  administracion: { email: EMAIL_ADMINISTRACION, label: 'Administración' }
};

const ALLOWED_CHANNELS = ['software', 'empresas', 'mesa_partes', 'validar_documento'];

const ALLOWED_EXT = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  zip: 'application/zip'
};

const MAGIC_BYTES = {
  pdf: [[0x25, 0x50, 0x44, 0x46, 0x2d]],
  jpg: [[0xff, 0xd8, 0xff]],
  jpeg: [[0xff, 0xd8, 0xff]],
  png: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  zip: [[0x50, 0x4b, 0x03, 0x04], [0x50, 0x4b, 0x05, 0x06]],
  docx: [[0x50, 0x4b, 0x03, 0x04]],
  xlsx: [[0x50, 0x4b, 0x03, 0x04]],
  doc: [[0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]],
  xls: [[0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]]
};

const MALICIOUS_RE =
  /<\s*\/?\s*(script|iframe|object|embed|svg|style|link|meta|form|base|applet)\b|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|\bon[a-z]{2,20}\s*=|document\s*\.\s*(cookie|write|domain|location)|window\s*\.\s*location|\beval\s*\(|\bFunction\s*\(|__proto__|\bunion\s+select\b|\bdrop\s+table\b/i;

const DOUBLE_EXT_RE =
  /\.(exe|bat|cmd|sh|ps1|js|mjs|cjs|vbs|hta|html|htm|svg|php|jsp|asp|aspx|dll|scr|msi|com|jar)\./i;

const EMAIL_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

function escapeHtml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeField(value, maxLen, allowNewlines) {
  const raw = String(value === undefined || value === null ? '' : value);
  if (MALICIOUS_RE.test(raw)) {
    throw new Error('Entrada rechazada por contener código o etiquetas no permitidas.');
  }
  const stripped = allowNewlines
    ? raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    : raw.replace(/[\u0000-\u001F\u007F]/g, ' ');
  return stripped.replace(/[<>]/g, '').trim().slice(0, maxLen || 200);
}

function sanitizeEmail(value) {
  const clean = sanitizeField(value, 120, false).toLowerCase();
  if (!clean) return '';
  if (/[\r\n]/.test(clean) || !EMAIL_RE.test(clean)) {
    throw new Error('Correo electrónico con formato inválido.');
  }
  return clean;
}

function sanitizeOptionalPhone(value) {
  const clean = sanitizeField(value, 24, false);
  if (!clean || /^no\s+indicado$/i.test(clean)) return 'No indicado';
  const digits = clean.replace(/\D/g, '');
  const local = digits.startsWith('51') && digits.length === 11 ? digits.slice(2) : digits;
  if (!/^9\d{8}$/.test(local)) {
    throw new Error('Número de celular con formato inválido (9 dígitos iniciando en 9).');
  }
  return '+51 ' + local;
}

// Previene CSV / Spreadsheet Formula Injection (=CMD, +SUM, -1+1, @IMPORTXML)
function safeSheetCell(value) {
  const str = String(value === undefined || value === null ? '' : value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function checkServerRateLimit() {
  try {
    if (typeof CacheService === 'undefined' || !CacheService.getScriptCache) return;
    const cache = CacheService.getScriptCache();
    const bucket = 'rl_' + Math.floor(Date.now() / (RATE_LIMIT_WINDOW_SEC * 1000));
    const current = Number(cache.get(bucket) || '0');
    if (current >= RATE_LIMIT_MAX_REQ) {
      throw new Error('Demasiadas solicitudes en este minuto. Intenta nuevamente en breve.');
    }
    cache.put(bucket, String(current + 1), RATE_LIMIT_WINDOW_SEC + 5);
  } catch (err) {
    if (err && /Demasiadas solicitudes/.test(err.message)) throw err;
  }
}

function generateServerOrderCode(prefix) {
  const year = new Date().getFullYear();
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return prefix + '-' + year + '-' + rnd;
}

// Validación matemática oficial SUNAT (dígito verificador Módulo 11)
function isValidSunatRuc(ruc) {
  const digits = String(ruc || '').trim();
  if (!/^(10|15|16|17|20)\d{9}$/.test(digits)) return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += Number(digits.charAt(i)) * weights[i];
  }
  const rem = 11 - (sum % 11);
  const expected = rem === 10 ? 0 : rem === 11 ? 1 : rem;
  return expected === Number(digits.charAt(10));
}

function sanitizeUpstreamText(value, maxLen) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen || 160);
}

// Consulta server-side segura (cero exposición de URL/token al navegador, anti-SSRF y caché 6h)
function handleDocumentValidation(data) {
  const tipoDoc = sanitizeField(data.tipoDoc || 'RUC', 10, false).toUpperCase();
  const numero = sanitizeField(data.numero || '', 12, false).replace(/\s+/g, '');

  if (tipoDoc === 'RUC') {
    if (!isValidSunatRuc(numero)) {
      return buildJsonResponse({
        ok: false,
        error: 'El número de RUC no supera la verificación oficial SUNAT (11 dígitos y dígito verificador).'
      });
    }

    const cacheKey = 'doc_v1_RUC_' + numero;
    let cache = null;
    try {
      if (typeof CacheService !== 'undefined' && CacheService.getScriptCache) {
        cache = CacheService.getScriptCache();
        const cached = cache.get(cacheKey);
        if (cached) {
          return buildJsonResponse(JSON.parse(cached));
        }
      }
    } catch (_e) {}

    if (!SUNAT_API_TEMPLATE || !/^https:\/\/.+\{numero\}/.test(SUNAT_API_TEMPLATE)) {
      return buildJsonResponse({
        ok: true,
        verified: false,
        mathValid: true,
        tipoDoc: 'RUC',
        numero: numero,
        razonSocial: '',
        estado: '',
        condicion: '',
        direccion: '',
        note: 'RUC con dígito verificador válido. El servicio de padrón SUNAT requiere configuración en el servidor.'
      });
    }

    const endpoint = SUNAT_API_TEMPLATE.replace('{numero}', encodeURIComponent(numero));
    const fetchOpts = {
      method: 'get',
      muteHttpExceptions: true,
      followRedirects: true,
      headers: { Accept: 'application/json' }
    };
    if (SUNAT_API_TOKEN) {
      fetchOpts.headers.Authorization = 'Bearer ' + SUNAT_API_TOKEN;
    }

    const resp = UrlFetchApp.fetch(endpoint, fetchOpts);
    const code = resp.getResponseCode();
    if (code === 404) {
      return buildJsonResponse({
        ok: false,
        error: 'El RUC ingresado no figura registrado en el padrón oficial de SUNAT.'
      });
    }
    if (code < 200 || code >= 300) {
      return buildJsonResponse({
        ok: false,
        error: 'No se pudo consultar el padrón SUNAT en este momento. Intenta nuevamente en unos segundos.'
      });
    }

    let parsed = {};
    try {
      parsed = JSON.parse(resp.getContentText() || '{}');
    } catch (_e) {
      throw new Error('Respuesta inválida del servicio de validación documental.');
    }

    const payloadObj = parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    const razonSocial = sanitizeUpstreamText(
      payloadObj.razon_social ||
        payloadObj.razonSocial ||
        payloadObj.nombre_o_razon_social ||
        payloadObj.nombre ||
        '',
      140
    );
    if (!razonSocial) {
      return buildJsonResponse({
        ok: false,
        error: 'No se encontró la razón social asociada a este RUC en el padrón SUNAT.'
      });
    }

    const resultPayload = {
      ok: true,
      verified: true,
      mathValid: true,
      tipoDoc: 'RUC',
      numero: numero,
      razonSocial: razonSocial,
      estado: sanitizeUpstreamText(payloadObj.estado || '', 40),
      condicion: sanitizeUpstreamText(payloadObj.condicion || '', 40),
      direccion: sanitizeUpstreamText(payloadObj.direccion || payloadObj.direccion_completa || '', 180)
    };

    try {
      if (cache) cache.put(cacheKey, JSON.stringify(resultPayload), DOC_CACHE_TTL_SEC);
    } catch (_e) {}

    return buildJsonResponse(resultPayload);
  }

  if (tipoDoc === 'DNI') {
    if (!/^\d{8}$/.test(numero)) {
      return buildJsonResponse({ ok: false, error: 'Ingresa un DNI válido de 8 dígitos.' });
    }
    if (DNI_API_TEMPLATE && /^https:\/\/.+\{numero\}/.test(DNI_API_TEMPLATE)) {
      const cacheKey = 'doc_v1_DNI_' + numero;
      let cache = null;
      try {
        if (typeof CacheService !== 'undefined' && CacheService.getScriptCache) {
          cache = CacheService.getScriptCache();
          const cached = cache.get(cacheKey);
          if (cached) return buildJsonResponse(JSON.parse(cached));
        }
      } catch (_e) {}
      const endpoint = DNI_API_TEMPLATE.replace('{numero}', encodeURIComponent(numero));
      const fetchOpts = { method: 'get', muteHttpExceptions: true, headers: { Accept: 'application/json' } };
      if (DNI_API_TOKEN) fetchOpts.headers.Authorization = 'Bearer ' + DNI_API_TOKEN;
      const resp = UrlFetchApp.fetch(endpoint, fetchOpts);
      if (resp.getResponseCode() >= 200 && resp.getResponseCode() < 300) {
        const parsed = JSON.parse(resp.getContentText() || '{}');
        const p = parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
        const fullName = sanitizeUpstreamText(
          p.nombre_completo ||
            p.nombreCompleto ||
            [p.nombres, p.apellidoPaterno || p.apellido_paterno, p.apellidoMaterno || p.apellido_materno]
              .filter(Boolean)
              .join(' '),
          140
        );
        if (fullName) {
          const out = { ok: true, verified: true, tipoDoc: 'DNI', numero: numero, razonSocial: fullName, estado: '', condicion: '', direccion: '' };
          try { if (cache) cache.put(cacheKey, JSON.stringify(out), DOC_CACHE_TTL_SEC); } catch (_e) {}
          return buildJsonResponse(out);
        }
      }
    }
    return buildJsonResponse({ ok: true, verified: false, mathValid: true, tipoDoc: 'DNI', numero: numero, razonSocial: '' });
  }

  if (!/^[A-Za-z0-9]{8,12}$/.test(numero)) {
    return buildJsonResponse({ ok: false, error: 'Ingresa un Carné de Extranjería válido (8 a 12 caracteres).' });
  }
  return buildJsonResponse({ ok: true, verified: false, mathValid: true, tipoDoc: 'CE', numero: numero, razonSocial: '' });
}

function buildJsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getLimaTimestamp() {
  return Utilities.formatDate(new Date(), 'America/Lima', 'dd/MM/yyyy HH:mm:ss');
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

function sanitizeFilename(name) {
  const clean = String(name || 'documento')
    .replace(/[^a-zA-Z0-9._ -]/g, '_')
    .slice(0, 120);
  if (DOUBLE_EXT_RE.test(clean)) {
    throw new Error('Nombre de archivo bloqueado por seguridad: ' + clean);
  }
  return clean;
}

function matchesMagicBytes(signedBytes, ext) {
  const sigs = MAGIC_BYTES[ext];
  if (!sigs) return false;
  for (let s = 0; s < sigs.length; s++) {
    const sig = sigs[s];
    if (signedBytes.length < sig.length) continue;
    let ok = true;
    for (let i = 0; i < sig.length; i++) {
      const unsigned = (signedBytes[i] + 256) % 256;
      if (unsigned !== sig[i]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

function getOrCreateDriveFolder() {
  if (DRIVE_FOLDER_ID) {
    return DriveApp.getFolderById(DRIVE_FOLDER_ID);
  }
  const existing = DriveApp.getFoldersByName('MesaDePartes_Perusano');
  if (existing.hasNext()) {
    return existing.next();
  }
  return DriveApp.createFolder('MesaDePartes_Perusano');
}

function processAttachments(rawList, orderCode) {
  const result = {
    blobs: [],
    driveLinks: [],
    summaryNames: [],
    totalBytes: 0,
    usedDrive: false
  };

  if (!Array.isArray(rawList) || rawList.length === 0) return result;
  if (rawList.length > 5) {
    throw new Error('Máximo 5 archivos por expediente.');
  }

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i] || {};
    const safeName = sanitizeFilename(item.name);
    const dotIdx = safeName.lastIndexOf('.');
    const ext = dotIdx !== -1 ? safeName.slice(dotIdx + 1).toLowerCase() : '';
    if (!ALLOWED_EXT[ext]) {
      throw new Error('Formato de archivo no permitido: ' + safeName);
    }
    if (!item.dataBase64 || typeof item.dataBase64 !== 'string') {
      throw new Error('Archivo vacío o dañado: ' + safeName);
    }

    const bytes = Utilities.base64Decode(item.dataBase64);
    if (bytes.length === 0 || bytes.length > MAX_FILE_BYTES) {
      throw new Error('El archivo "' + safeName + '" supera el límite permitido de 25 MB.');
    }
    if (!matchesMagicBytes(bytes, ext)) {
      throw new Error('La firma binaria de "' + safeName + '" no corresponde al formato declarado.');
    }

    const mime = ALLOWED_EXT[ext];
    const blob = Utilities.newBlob(bytes, mime, safeName);
    result.blobs.push(blob);
    result.totalBytes += bytes.length;
    const desc = item.description ? ' — ' + sanitizeField(item.description, 120, false) : '';
    result.summaryNames.push(safeName + ' (' + formatBytes(bytes.length) + ')' + desc);
  }

  if (result.totalBytes > MAX_EMAIL_ATTACH_BYTES) {
    const folder = getOrCreateDriveFolder();
    const expFolder = folder.createFolder(orderCode);
    for (let j = 0; j < result.blobs.length; j++) {
      const file = expFolder.createFile(result.blobs[j]);
      result.driveLinks.push({
        name: file.getName(),
        url: file.getUrl()
      });
    }
    result.blobs = [];
    result.usedDrive = true;
  }

  return result;
}

function appendAuditRow(record) {
  if (!AUDIT_SHEET_ID) return;
  try {
    const ss = SpreadsheetApp.openById(AUDIT_SHEET_ID);
    let sheet = ss.getSheetByName('Bitacora_Solicitudes');
    if (!sheet) {
      sheet = ss.insertSheet('Bitacora_Solicitudes');
      sheet.appendRow([
        'Fecha_Lima',
        'Fecha_ISO_UTC',
        'Canal',
        'Codigo_Orden',
        'Area_Destino',
        'Resumen_Principal',
        'Contacto',
        'Telefono',
        'Correo',
        'Ubicacion_o_Adjuntos',
        'Version_Politica',
        'Base_Legal',
        'Ruta_Origen'
      ]);
    }
    sheet.appendRow([
      safeSheetCell(record.timestampLima),
      safeSheetCell(record.consentTimestampISO),
      safeSheetCell(record.channel),
      safeSheetCell(record.orderCode),
      safeSheetCell(record.areaLabel),
      safeSheetCell(record.summary),
      safeSheetCell(record.contactName),
      safeSheetCell(record.phone),
      safeSheetCell(record.email),
      safeSheetCell(record.location),
      safeSheetCell(record.policyVersion),
      safeSheetCell(record.consentBasis),
      safeSheetCell(record.sourceRoute)
    ]);
  } catch (err) {
    Logger.log('Error al registrar en Bitacora_Solicitudes: ' + err);
  }
}

function doGet() {
  return buildJsonResponse({
    ok: true,
    status: 'active',
    timestamp: getLimaTimestamp()
  });
}

function buildRowsHtml(rows) {
  return rows
    .filter(function (item) {
      return item && item.value !== undefined && item.value !== '';
    })
    .map(function (item) {
      const valueStyle = item.highlight
        ? 'font-weight:800;color:#006200;font-size:15px;'
        : 'color:#09090B;font-weight:600;';
      return (
        '<tr style="border-bottom:1px solid #E4E4E7;">' +
        '<td style="font-weight:700;color:#3F3F46;width:38%;padding:9px 8px;vertical-align:top;">' +
        escapeHtml(item.label) +
        ':</td>' +
        '<td style="' +
        valueStyle +
        'padding:9px 8px;vertical-align:top;">' +
        (item.rawHtml ? item.rawHtml : escapeHtml(item.value)) +
        '</td></tr>'
      );
    })
    .join('');
}

function buildEmailTemplate(config) {
  const accent = config.accentColor || '#006200';
  return (
    '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8" /></head>' +
    '<body style="margin:0;padding:24px;background-color:#FAFAFA;font-family:Arial,Helvetica,sans-serif;color:#09090B;">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E4E7;">' +
    '<tr><td style="background:' +
    accent +
    ';padding:22px 28px;color:#FFFFFF;border-bottom:4px solid #FFC800;">' +
    '<div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#B5FF00;">' +
    escapeHtml(config.badge) +
    '</div>' +
    '<div style="font-size:20px;font-weight:800;margin-top:4px;">' +
    escapeHtml(config.title) +
    '</div>' +
    '</td></tr>' +
    '<tr><td style="padding:24px 28px;">' +
    '<div style="border-left:4px solid #006200;background:#F2FAF0;padding:12px 16px;margin-bottom:20px;">' +
    '<div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#004D00;letter-spacing:0.6px;">Código de Cargo / Registro</div>' +
    '<div style="font-size:22px;font-weight:800;color:#09090B;margin-top:2px;">' +
    escapeHtml(config.orderCode) +
    '</div></div>' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px;">' +
    buildRowsHtml(config.rows) +
    '</table>' +
    '<div style="margin-top:20px;padding:14px 16px;background:#FAFAFA;border-left:3px solid #006200;font-size:11px;color:#3F3F46;line-height:1.55;">' +
    '<strong style="color:#09090B;">Registro de Consentimiento y Trazabilidad (Art. 15° D.S. N° 003-2013-JUS):</strong><br/>' +
    'Base legal: ' +
    escapeHtml(config.consentBasis) +
    '<br/>' +
    'Política aceptada: ' +
    escapeHtml(config.policyVersion) +
    ' • Fecha/Hora Lima: ' +
    escapeHtml(config.timestampLima) +
    ' • ISO UTC: ' +
    escapeHtml(config.consentTimestampISO) +
    '<br/>' +
    'Ruta origen: www.perusanoapp.com' +
    escapeHtml(config.sourceRoute) +
    '</div>' +
    '</td></tr>' +
    '<tr><td style="background:#F4F4F5;padding:16px 28px;border-top:1px solid #E4E4E7;font-size:11px;color:#52525B;line-height:1.5;">' +
    '<strong>EMPRESA PRESTADORA DE SERVICIOS SANITARIOS Y AMBIENTALES DEL PERU S.R.L. (Perú Sano SRL)</strong><br/>' +
    'RUC: 20608476408 | Resolución SENASA N° 006260001 | Canal oficial protegido' +
    '</td></tr></table></body></html>'
  );
}

function resolveOfficialFromAlias(preferredFrom) {
  try {
    if (typeof GmailApp === 'undefined' || !GmailApp.getAliases) return '';
    const aliases = GmailApp.getAliases() || [];
    if (!aliases.length) {
      if (typeof Logger !== 'undefined') Logger.log('GmailApp.getAliases() devolvió vacío.');
      return '';
    }
    const lowerMap = {};
    for (let i = 0; i < aliases.length; i++) {
      lowerMap[String(aliases[i]).toLowerCase()] = aliases[i];
    }
    const candidates = [preferredFrom, EMAIL_MESA_PARTES, EMAIL_GERENCIA, EMAIL_ADMINISTRACION];
    for (let j = 0; j < candidates.length; j++) {
      const c = String(candidates[j] || '').toLowerCase();
      if (c && lowerMap[c]) return lowerMap[c];
    }
    const domainSuffix = ALLOWED_DOMAIN || (EMAIL_MESA_PARTES.indexOf('@') !== -1 ? EMAIL_MESA_PARTES.split('@')[1] : '');
    if (domainSuffix) {
      for (let k = 0; k < aliases.length; k++) {
        if (String(aliases[k]).toLowerCase().endsWith('@' + domainSuffix.toLowerCase())) return aliases[k];
      }
    }
  } catch (err) {
    if (typeof Logger !== 'undefined') Logger.log('Error al consultar alias de Gmail: ' + err);
  }
  return '';
}

/**
 * Ejecuta esta función UNA SOLA VEZ con el botón "Ejecutar" en Apps Script
 * para autorizar permisos (GmailApp + UrlFetchApp) y validar Propiedades del Script + consulta SUNAT.
 */
function autorizarYProbarAlias() {
  const missing = [];
  if (!EMAIL_MESA_PARTES) missing.push('EMAIL_MESA_PARTES');
  if (!EMAIL_GERENCIA) missing.push('EMAIL_GERENCIA');
  if (!EMAIL_ADMINISTRACION) missing.push('EMAIL_ADMINISTRACION');
  if (!SUNAT_API_TEMPLATE) missing.push('SUNAT_API_TEMPLATE');
  if (missing.length) {
    throw new Error('Faltan Propiedades del Script obligatorias: ' + missing.join(', '));
  }
  const aliases = GmailApp.getAliases();
  Logger.log('Alias detectados en Gmail: ' + JSON.stringify(aliases));
  const selected = resolveOfficialFromAlias(EMAIL_MESA_PARTES);
  Logger.log('Remitente oficial seleccionado: ' + (selected || 'NINGUNO'));
  if (!selected) {
    throw new Error('No se detectó ningún alias institucional en GmailApp.getAliases().');
  }
  const testResp = JSON.parse(handleDocumentValidation({ tipoDoc: 'RUC', numero: '20608476408' }).getContent());
  Logger.log('Prueba SUNAT RUC 20608476408: ' + JSON.stringify(testResp));
  if (!testResp.ok || !testResp.razonSocial) {
    throw new Error('La consulta SUNAT de prueba no devolvió razón social: ' + JSON.stringify(testResp));
  }
  return { remitente: selected, sunatOk: true, razonSocial: testResp.razonSocial };
}

function sendOfficialEmail(mailOptions, preferredFrom) {
  const officialAlias = resolveOfficialFromAlias(preferredFrom);
  if (officialAlias && typeof GmailApp !== 'undefined' && GmailApp.sendEmail) {
    const gmailOpts = {
      from: officialAlias,
      name: mailOptions.name || NOMBRE_REMITENTE,
      htmlBody: mailOptions.htmlBody
    };
    if (mailOptions.cc) gmailOpts.cc = mailOptions.cc;
    if (mailOptions.bcc) gmailOpts.bcc = mailOptions.bcc;
    if (mailOptions.replyTo) gmailOpts.replyTo = mailOptions.replyTo;
    if (mailOptions.attachments) gmailOpts.attachments = mailOptions.attachments;
    GmailApp.sendEmail(
      mailOptions.to,
      mailOptions.subject,
      'Notificación oficial de Perú Sano SRL. Visualiza este mensaje en formato HTML.',
      gmailOpts
    );
    return;
  }
  MailApp.sendEmail(mailOptions);
}

function doPost(e) {
  try {
    checkServerRateLimit();

    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    if (rawBody.length > MAX_PAYLOAD_CHARS) {
      throw new Error('El tamaño de la solicitud excede el límite permitido.');
    }

    const data = JSON.parse(rawBody);
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Formato de solicitud inválido.');
    }
    if (data.website_hp && String(data.website_hp).trim() !== '') {
      throw new Error('Solicitud rechazada por verificación de seguridad.');
    }

    const channel = sanitizeField(data.channel || '', 30, false).toLowerCase();
    if (ALLOWED_CHANNELS.indexOf(channel) === -1) {
      throw new Error('Canal de recepción no autorizado.');
    }

    if (channel === 'validar_documento') {
      return handleDocumentValidation(data);
    }

    if (!EMAIL_MESA_PARTES) {
      throw new Error('El servicio receptor requiere configurar EMAIL_MESA_PARTES en Propiedades del Script.');
    }

    const timestampLima = getLimaTimestamp();
    const consentTimestampISO = new Date().toISOString();
    const policyVersion = 'PP-v2026.1';
    const consentBasis = sanitizeField(
      data.consentBasis || 'Art. 14° inc. 5 Ley N° 29733 (Relación precontractual/contractual)',
      160,
      false
    );
    const sourceRoute = sanitizeField(data.sourceRoute || '/', 80, false);

    let targetTo = EMAIL_MESA_PARTES;
    let targetCc = '';
    let areaLabel = 'Mesa de Partes Virtual';
    let sendUserReceipt = false;
    let subject = '';
    let deliveryNote = '';
    let orderCode = '';
    let attachInfo = { blobs: [], driveLinks: [], summaryNames: [], totalBytes: 0, usedDrive: false };

    let emailConfig = {
      orderCode: '',
      timestampLima: timestampLima,
      consentTimestampISO: consentTimestampISO,
      policyVersion: policyVersion,
      consentBasis: consentBasis,
      sourceRoute: sourceRoute,
      accentColor: '#006200',
      badge: 'PERÚ SANO SRL',
      title: 'Nueva Solicitud Web',
      rows: []
    };

    let auditSummary = '';
    let contactName = '';
    const phone = sanitizeOptionalPhone(data.celular || data.telefono || '');
    const email = sanitizeEmail(data.correo || '');
    let location = sanitizeField(data.ubicacion || '', 180, false);

    if (channel === 'mesa_partes') {
      if (!email) throw new Error('El correo electrónico es obligatorio para remitir tu cargo.');
      orderCode = generateServerOrderCode('MPV');
      const requestedKey = sanitizeField(data.areaKey || 'mesa_partes', 30, false).toLowerCase();
      const route = AREA_ROUTING[requestedKey] || AREA_ROUTING.mesa_partes;
      targetTo = route.email;
      areaLabel = route.label;
      if (targetTo !== EMAIL_MESA_PARTES) {
        targetCc = EMAIL_MESA_PARTES;
      }

      attachInfo = processAttachments(data.attachments, orderCode);
      sendUserReceipt = true;

      const tipoPersona = sanitizeField(data.tipoPersona || 'No especificado', 40, false);
      const documentoId = sanitizeField(data.documentoId || '', 30, false);
      const remitente = sanitizeField(data.remitente || '', 140, false);
      const direccion = sanitizeField(data.direccion || '', 180, false);
      const tipoDocumento = sanitizeField(data.tipoDocumento || '', 120, false);
      const asunto = sanitizeField(data.asunto || '', 140, false);
      const mensaje = sanitizeField(data.mensaje || '', 1000, true);

      if (documentoId.length < 8 || remitente.length < 3 || asunto.length < 4 || mensaje.length < 10) {
        throw new Error('Completa todos los campos obligatorios del expediente.');
      }

      let adjuntosRow = { label: 'Archivos Adjuntos', value: 'Sin archivos adjuntos' };
      if (attachInfo.usedDrive && attachInfo.driveLinks.length > 0) {
        const linksHtml = attachInfo.driveLinks
          .map(function (l) {
            return (
              '<a href="' +
              escapeHtml(l.url) +
              '" style="color:#006200;font-weight:700;text-decoration:underline;">' +
              escapeHtml(l.name) +
              '</a>'
            );
          })
          .join('<br/>');
        adjuntosRow = {
          label: 'Archivos Adjuntos (Archivo seguro >18 MB)',
          value: attachInfo.summaryNames.join(', '),
          rawHtml: linksHtml
        };
        deliveryNote =
          'Expediente registrado en ' + areaLabel + '. Copia de cargo enviada a ' + email + '.';
      } else if (attachInfo.summaryNames.length > 0) {
        adjuntosRow = {
          label: 'Archivos Adjuntos (en correo)',
          value: attachInfo.summaryNames.join(' · ')
        };
        deliveryNote =
          'Expediente y archivos verificados ingresados en ' + areaLabel + '. Copia de cargo remitida a ' + email + '.';
      } else {
        deliveryNote =
          'Expediente registrado en ' + areaLabel + '. Copia de cargo remitida a ' + email + '.';
      }

      subject = '[MESA DE PARTES ' + orderCode + '] ' + tipoDocumento + ' — ' + asunto;
      emailConfig.badge = 'MESA DE PARTES VIRTUAL • PERÚ SANO SRL';
      emailConfig.title = 'Nuevo Expediente Recibido';
      emailConfig.rows = [
        { label: 'Área Destinataria', value: areaLabel, highlight: true },
        { label: 'Trámite', value: tipoDocumento },
        { label: 'Asunto', value: asunto },
        { label: 'Administrado / Remitente', value: remitente + ' (' + tipoPersona + ')' },
        { label: 'Documento de Identidad', value: documentoId },
        { label: 'Dirección', value: direccion },
        { label: 'Correo del Remitente', value: email },
        { label: 'Celular', value: phone },
        { label: 'Contenido', value: mensaje },
        adjuntosRow
      ];
      auditSummary = tipoDocumento + ' — ' + asunto;
      contactName = remitente + ' (' + documentoId + ')';
      location = attachInfo.summaryNames.join(' | ') || 'Sin adjuntos';
    } else if (channel === 'software') {
      if (!email) throw new Error('El correo electrónico es obligatorio.');
      orderCode = generateServerOrderCode('PP');
      targetTo = EMAIL_MESA_PARTES;
      targetCc = CC_CORPORATIVO;
      areaLabel = 'PerusanoApp Software';
      sendUserReceipt = true;

      const eleccion = sanitizeField(data.eleccion || 'Plan PerusanoApp', 120, false);
      const empresa = sanitizeField(data.empresa || '', 120, false);
      if (empresa.length < 2) throw new Error('Ingresa el nombre de tu empresa o contacto.');

      subject = '[PerusanoApp Software] ' + eleccion + ' - ' + empresa + ' (' + orderCode + ')';
      emailConfig.badge = 'PERUSANOAPP SOFTWARE • ACTIVACIÓN 48 H';
      emailConfig.title = 'Nueva Solicitud de Suscripción Software';
      emailConfig.rows = [
        { label: 'Plan Seleccionado', value: eleccion, highlight: true },
        { label: 'Empresa o Nombre', value: empresa },
        { label: 'Correo Corporativo', value: email },
        { label: 'Celular / WhatsApp', value: phone }
      ];
      auditSummary = eleccion;
      contactName = empresa;
    } else {
      if (!email) throw new Error('El correo electrónico es obligatorio para enviar tu constancia.');
      orderCode = generateServerOrderCode('PS');
      targetTo = EMAIL_MESA_PARTES;
      targetCc = CC_CORPORATIVO;
      areaLabel = 'Saneamiento Ambiental y Flotas';
      sendUserReceipt = true;

      const eleccion = sanitizeField(data.eleccion || '', 120, false);
      const identificador = sanitizeField(data.identificador || '', 80, false);
      if (identificador.length < 3 || location.length < 3) {
        throw new Error('Completa la placa/local y la ubicación del servicio.');
      }

      subject = '[Perú Sano Empresas] ' + eleccion + ' - ' + identificador + ' (' + orderCode + ')';
      emailConfig.badge = 'SANEAMIENTO AMBIENTAL Y FLOTAS • SENASA N° 006260001';
      emailConfig.title = 'Nueva Solicitud de Servicio y Constancia';
      emailConfig.rows = [
        { label: 'Servicio / Unidad', value: eleccion },
        { label: 'Placa o Nombre del Local', value: identificador, highlight: true },
        { label: 'Correo Electrónico', value: email },
        { label: 'Celular / WhatsApp', value: phone },
        { label: 'Garita / Ubicación', value: location },
        { label: 'Fecha y Hora (Lima)', value: timestampLima }
      ];
      auditSummary = eleccion + ' (' + identificador + ')';
      contactName = identificador;
    }

    emailConfig.orderCode = orderCode;
    const htmlBody = buildEmailTemplate(emailConfig);
    const mailOptions = {
      to: targetTo,
      subject: subject,
      htmlBody: htmlBody,
      name: NOMBRE_REMITENTE
    };
    if (targetCc) mailOptions.cc = targetCc;
    if (EMAIL_RESPALDO_BCC) mailOptions.bcc = EMAIL_RESPALDO_BCC;
    if (email) mailOptions.replyTo = email;
    if (attachInfo.blobs.length > 0) mailOptions.attachments = attachInfo.blobs;

    try {
      sendOfficialEmail(mailOptions, targetTo);
    } catch (sendErr) {
      if (attachInfo.blobs.length > 0 && /too large|limit|size|exceed/i.test(String(sendErr))) {
        const folder = getOrCreateDriveFolder();
        const expFolder = folder.createFolder(orderCode);
        const fallbackLinks = [];
        for (let k = 0; k < attachInfo.blobs.length; k++) {
          const f = expFolder.createFile(attachInfo.blobs[k]);
          fallbackLinks.push(
            '<a href="' +
              escapeHtml(f.getUrl()) +
              '" style="color:#006200;font-weight:700;">' +
              escapeHtml(f.getName()) +
              '</a>'
          );
        }
        emailConfig.rows.push({
          label: 'Enlaces Drive (respaldo automático)',
          value: 'Ver enlaces',
          rawHtml: fallbackLinks.join('<br/>')
        });
        delete mailOptions.attachments;
        mailOptions.htmlBody = buildEmailTemplate(emailConfig);
        sendOfficialEmail(mailOptions, targetTo);
        deliveryNote = 'Expediente registrado en ' + areaLabel + '. Copia de cargo enviada a ' + email + '.';
      } else {
        throw sendErr;
      }
    }

    if (sendUserReceipt && email) {
      sendOfficialEmail(
        {
          to: email,
          subject: 'Cargo de Recepción ' + orderCode + ' — Perú Sano SRL',
          htmlBody: htmlBody,
          name: NOMBRE_REMITENTE,
          replyTo: targetTo
        },
        targetTo
      );
    }

    appendAuditRow({
      timestampLima: timestampLima,
      consentTimestampISO: consentTimestampISO,
      channel: channel,
      orderCode: orderCode,
      areaLabel: areaLabel,
      summary: auditSummary,
      contactName: contactName,
      phone: phone,
      email: email,
      location: location,
      policyVersion: policyVersion,
      consentBasis: consentBasis,
      sourceRoute: sourceRoute
    });

    // Nunca se devuelven correos internos corporativos en la respuesta pública
    return buildJsonResponse({
      ok: true,
      orderCode: orderCode,
      areaLabel: areaLabel,
      deliveryNote: deliveryNote,
      timestamp: timestampLima,
      policyVersion: policyVersion
    });
  } catch (error) {
    return buildJsonResponse({
      ok: false,
      error: error && error.message ? error.message : 'No se pudo procesar la solicitud.'
    });
  }
}
