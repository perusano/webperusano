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

  let lastLookupAt = 0;

  async function postToBackend(payload, timeoutMs = 15000) {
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
          result.error || 'No se pudo completar la operación segura. Intenta nuevamente.'
        );
      }
      return result;
    } finally {
      clearTimeout(timer);
    }
  }

  async function submitProtected(payload, timeoutMs = 15000) {
    const result = await postToBackend(payload, timeoutMs);
    markSubmitted();
    return result;
  }

  async function lookupDocument(tipoDoc, numero, timeoutMs = 12000) {
    const now = Date.now();
    if (now - lastLookupAt < 1500) {
      throw new Error('Espera un segundo antes de realizar otra consulta.');
    }
    const cleanType = sanitizeText(tipoDoc, 10).toUpperCase();
    const cleanNum = sanitizeText(numero, 12).replace(/\s+/g, '');
    if (cleanType === 'RUC' && !isValidSunatRuc(cleanNum)) {
      throw new Error('El RUC ingresado no tiene un dígito verificador SUNAT válido.');
    }
    if (cleanType === 'DNI' && !/^\d{8}$/.test(cleanNum)) {
      throw new Error('Ingresa un DNI válido de 8 dígitos.');
    }
    if (cleanType === 'CE' && !/^[A-Za-z0-9]{8,12}$/.test(cleanNum)) {
      throw new Error('Ingresa un Carné de Extranjería válido (8 a 12 caracteres).');
    }
    lastLookupAt = now;
    return postToBackend({ channel: 'validar_documento', tipoDoc: cleanType, numero: cleanNum }, timeoutMs);
  }

  // Sanitización en tiempo real al escribir o pegar (elimina etiquetas HTML/script y caracteres de control)
  function sanitizeLiveValue(value, isMultiline) {
    let s = String(value || '')
      .replace(CONTROL_CHARS_RE, '')
      .replace(/[<>]/g, '');
    if (!isMultiline) {
      s = s.replace(/[\r\n\t]+/g, ' ');
    }
    return s;
  }

  // Lectura segura de campos que respeta el nombre lógico incluso con nombres anti-autocompletado por sesión
  function readFormFields(form) {
    const out = {};
    if (!form) return out;
    const fields = form.querySelectorAll('input, textarea, select');
    fields.forEach((field) => {
      const key = field.dataset.secField || field.name;
      if (!key || key === 'website_hp' || field.disabled) return;
      if (field.type === 'radio') {
        if (field.checked) out[key] = field.value;
        return;
      }
      if (field.type === 'checkbox') {
        out[key] = field.checked ? field.value : '';
        return;
      }
      if (field.type === 'file') return;
      out[key] = field.value;
    });
    return out;
  }

  // Desactiva persistencia/autocompletado del navegador y sanitiza cada campo de todos los formularios
  function hardenAllForms() {
    const sessionTag = Math.random().toString(36).slice(2, 8);
    const forms = document.querySelectorAll('form');
    forms.forEach((form) => {
      form.setAttribute('autocomplete', 'off');
      const fields = form.querySelectorAll('input, textarea');
      fields.forEach((field) => {
        const type = (field.type || 'text').toLowerCase();
        if (
          field.name === 'website_hp' ||
          type === 'radio' ||
          type === 'checkbox' ||
          type === 'file' ||
          type === 'hidden' ||
          type === 'submit' ||
          type === 'button'
        ) {
          return;
        }
        if (field.name && !field.dataset.secField) {
          field.dataset.secField = field.name;
          field.name = `ps_${field.dataset.secField}_${sessionTag}`;
        }
        field.setAttribute('autocomplete', 'off');
        field.setAttribute('autocorrect', 'off');
        field.setAttribute('autocapitalize', 'off');
        field.setAttribute('spellcheck', 'false');
        field.setAttribute('data-lpignore', 'true');
        field.setAttribute('data-1p-ignore', 'true');
        field.setAttribute('data-form-type', 'other');

        if (!field.dataset.secSanitized) {
          field.dataset.secSanitized = '1';
          const isTextarea = field.tagName === 'TEXTAREA';
          field.addEventListener('input', () => {
            const clean = sanitizeLiveValue(field.value, isTextarea);
            if (clean !== field.value) {
              const pos = field.selectionStart;
              field.value = clean;
              if (typeof pos === 'number') {
                const nextPos = Math.max(0, Math.min(pos - 1, clean.length));
                try {
                  field.setSelectionRange(nextPos, nextPos);
                } catch (_e) {}
              }
            }
          });
          field.addEventListener('blur', () => {
            const clean = isTextarea
              ? sanitizeMultiline(field.value, field.maxLength > 0 ? field.maxLength : 1500)
              : sanitizeText(field.value, field.maxLength > 0 ? field.maxLength : 200);
            if (clean !== field.value) {
              field.value = clean;
            }
          });
        }
      });
    });
  }

  function resetAllFormsClean() {
    document.querySelectorAll('form').forEach((form) => {
      try {
        form.reset();
      } catch (_e) {}
      form.querySelectorAll('input, textarea').forEach((field) => {
        const type = (field.type || 'text').toLowerCase();
        if (
          field.name !== 'website_hp' &&
          type !== 'radio' &&
          type !== 'checkbox' &&
          type !== 'file' &&
          type !== 'hidden' &&
          type !== 'submit' &&
          type !== 'button'
        ) {
          field.value = '';
        }
      });
    });
  }

  // Hidratación segura de correos institucionales ofuscados (0 correos/mailto en HTML estático contra bots)
  const _dCodes = [112, 101, 114, 117, 115, 97, 110, 111, 97, 112, 112, 46, 99, 111, 109];
  function hydrateProtectedEmails() {
    const domain = String.fromCharCode(..._dCodes);
    const at = String.fromCharCode(64);
    document.querySelectorAll('a[data-contact-mail]').forEach((link) => {
      if (link.dataset.mailHydrated) return;
      try {
        const local = atob(link.dataset.contactMail || '').trim();
        if (!/^[a-z0-9._-]+$/i.test(local)) return;
        const addr = local + at + domain;
        link.dataset.mailHydrated = '1';
        link.textContent = addr;
        link.removeAttribute('target');
        link.removeAttribute('rel');
        link.setAttribute('href', '#contacto');
        link.addEventListener('click', (ev) => {
          ev.preventDefault();
          window.location.href = ['mai', 'lto', ':'].join('') + addr;
        });
      } catch (_e) {}
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      hardenAllForms();
      resetAllFormsClean();
      hydrateProtectedEmails();
    });
  } else {
    hardenAllForms();
    resetAllFormsClean();
    hydrateProtectedEmails();
  }

  window.addEventListener('pageshow', (ev) => {
    if (ev && ev.persisted) {
      resetAllFormsClean();
    }
  });

  const api = Object.freeze({
    sanitizeText,
    sanitizeMultiline,
    sanitizeLiveValue,
    hasMaliciousPayload,
    validateEmail,
    validateOptionalPhone,
    isValidSunatRuc,
    assertSafeFields,
    checkAntiAbuse,
    verifyFileMagicBytes,
    readFormFields,
    hardenAllForms,
    lookupDocument,
    submitProtected
  });

  Object.defineProperty(window, 'PerusanoSecurity', {
    value: api,
    writable: false,
    configurable: false,
    enumerable: false
  });
})();
