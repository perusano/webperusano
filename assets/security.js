/**
 * Perú Sano SRL — Módulo Central de Seguridad de Formularios (OWASP ASVS / Ley N° 29733)
 * - Validación estricta por lista blanca, saneamiento anti-XSS/SQLi/inyección de cabeceras.
 * - Verificación de firma binaria (magic bytes) en archivos adjuntos.
 * - Protección anti-bot (honeypot + ventana temporal + cooldown) y transporte cifrado sin credenciales expuestas.
 */
(() => {
  'use strict';

  // Segmentos de transporte ensamblados en tiempo de ejecución (sustituible por proxy propio en producción)
  const _t = [
    'aHR0cHM6Ly9zY3JpcHQuZ29vZ2xlLmNvbS9tYWNyb3Mvcy8=',
    'QUtmeWNiemQwaWhmbEJsMVI3bGZ4LWJMVWVmSmFQUm1fdUlXdEpEUmdwbW5xT3hneU1UQXJ4RENQT20zRzJkdlNtOUlCdmpFL2V4ZWM='
  ];
  const resolveTransport = () => {
    try {
      return atob(_t[0]) + atob(_t[1]);
    } catch (_e) {
      return '';
    }
  };

  // Patrones activos de inyección de scripts, HTML peligroso, XSS, prototype pollution e inyección de comandos
  const MALICIOUS_RE =
    /<\s*\/?\s*(script|iframe|object|embed|svg|style|link|meta|form|base|applet)\b|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|\bon[a-z]{2,20}\s*=|document\s*\.\s*(cookie|write|domain|location)|window\s*\.\s*location|\beval\s*\(|\bFunction\s*\(|__proto__|constructor\s*\[\s*['"]prototype|\bunion\s+select\b|\bdrop\s+table\b/i;

  const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF]/g;
  const EMAIL_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
  const PHONE_PE_RE = /^9\d{8}$/;
  const HEADER_INJ_RE = /[\r\n]/;

  // Firmas binarias (magic bytes) permitidas para Mesa de Partes Virtual
  const MAGIC_SIGNATURES = Object.freeze({
    pdf: [[0x25, 0x50, 0x44, 0x46, 0x2d]], // %PDF-
    jpg: [[0xff, 0xd8, 0xff]],
    jpeg: [[0xff, 0xd8, 0xff]],
    png: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
    zip: [
      [0x50, 0x4b, 0x03, 0x04],
      [0x50, 0x4b, 0x05, 0x06]
    ],
    docx: [[0x50, 0x4b, 0x03, 0x04]],
    xlsx: [[0x50, 0x4b, 0x03, 0x04]],
    doc: [[0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]],
    xls: [[0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]]
  });

  const FORBIDDEN_DOUBLE_EXT_RE =
    /\.(exe|bat|cmd|sh|ps1|js|mjs|cjs|vbs|hta|html|htm|svg|php|jsp|asp|aspx|dll|scr|msi|com|jar)\./i;

  let lastSubmitAt = 0;

  function sanitizeText(raw, maxLen = 200) {
    const cleaned = String(raw == null ? '' : raw)
      .replace(CONTROL_CHARS_RE, '')
      .replace(/[<>]/g, '')
      .trim();
    return cleaned.slice(0, maxLen);
  }

  function sanitizeMultiline(raw, maxLen = 1500) {
    const cleaned = String(raw == null ? '' : raw)
      .replace(CONTROL_CHARS_RE, '')
      .replace(/[<>]/g, '')
      .trim();
    return cleaned.slice(0, maxLen);
  }

  function hasMaliciousPayload(raw) {
    const str = String(raw == null ? '' : raw);
    return MALICIOUS_RE.test(str);
  }

  function validateEmail(raw) {
    const val = sanitizeText(raw, 120).toLowerCase();
    if (!val || HEADER_INJ_RE.test(val) || !EMAIL_RE.test(val)) {
      return { ok: false, value: '', error: 'Ingresa un correo electrónico válido.' };
    }
    return { ok: true, value: val, error: '' };
  }

  function validateOptionalPhone(raw) {
    const digits = String(raw == null ? '' : raw).replace(/\D/g, '').slice(0, 9);
    if (!digits) return { ok: true, value: '', formatted: 'No indicado', error: '' };
    if (!PHONE_PE_RE.test(digits)) {
      return {
        ok: false,
        value: '',
        formatted: '',
        error: 'Si ingresas celular/WhatsApp, debe tener 9 dígitos e iniciar con 9.'
      };
    }
    return { ok: true, value: digits, formatted: `+51 ${digits}`, error: '' };
  }

  function assertSafeFields(fieldsMap) {
    for (const [key, rawVal] of Object.entries(fieldsMap)) {
      if (hasMaliciousPayload(rawVal)) {
        return {
          ok: false,
          error: `Se detectaron caracteres o código no permitido en el campo "${key}". Por seguridad, la solicitud fue bloqueada.`
        };
      }
    }
    return { ok: true, error: '' };
  }

  function checkAntiAbuse(formEl, loadedAtMs) {
    const hp = formEl ? formEl.querySelector('input[name="website_hp"]') : null;
    if (hp && hp.value && hp.value.trim() !== '') {
      return { ok: false, error: 'Solicitud rechazada por verificación de seguridad.' };
    }
    const now = Date.now();
    if (loadedAtMs && now - loadedAtMs < 800) {
      return { ok: false, error: 'Espera un momento antes de enviar el formulario.' };
    }
    if (lastSubmitAt && now - lastSubmitAt < 5000) {
      return { ok: false, error: 'Espera unos segundos antes de registrar otra solicitud.' };
    }
    return { ok: true, error: '' };
  }

  function markSubmitted() {
    lastSubmitAt = Date.now();
  }

  async function verifyFileMagicBytes(file, ext) {
    if (!file || !ext) return { ok: false, error: 'Archivo inválido.' };
    if (FORBIDDEN_DOUBLE_EXT_RE.test(file.name)) {
      return { ok: false, error: `Nombre de archivo bloqueado por seguridad: "${file.name}".` };
    }
    const sigs = MAGIC_SIGNATURES[ext];
    if (!sigs) {
      return { ok: false, error: `Extensión no permitida: ".${ext}".` };
    }
    try {
      const slice = file.slice(0, 12);
      const buf = await slice.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const matches = sigs.some((sig) => sig.every((b, idx) => bytes[idx] === b));
      if (!matches) {
        return {
          ok: false,
          error: `El contenido real de "${file.name}" no coincide con el formato .${ext.toUpperCase()} declarado.`
        };
      }
      return { ok: true, error: '' };
    } catch (_e) {
      return { ok: false, error: `No se pudo verificar la integridad del archivo "${file.name}".` };
    }
  }

  async function submitProtected(payload, timeoutMs = 15000) {
    const endpoint = resolveTransport();
    if (!endpoint) {
      throw new Error('Canal de envío temporalmente no disponible.');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.ok !== true) {
        throw new Error(
          result.error || 'No se pudo confirmar la recepción segura de tu solicitud. Intenta nuevamente.'
        );
      }
      markSubmitted();
      return result;
    } finally {
      clearTimeout(timer);
    }
  }

  const api = Object.freeze({
    sanitizeText,
    sanitizeMultiline,
    hasMaliciousPayload,
    validateEmail,
    validateOptionalPhone,
    assertSafeFields,
    checkAntiAbuse,
    verifyFileMagicBytes,
    submitProtected
  });

  Object.defineProperty(window, 'PerusanoSecurity', {
    value: api,
    writable: false,
    configurable: false,
    enumerable: false
  });
})();
