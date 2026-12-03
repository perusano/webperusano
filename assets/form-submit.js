(() => {
  'use strict';

  const LABELS = Object.freeze({
    eleccion: 'Opción elegida',
    empresa: 'Empresa o nombre',
    identificador: 'Placa o local',
    correo: 'Correo electrónico',
    celular: 'Celular / WhatsApp',
    ubicacion: 'Garita / Ubicación'
  });

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };

  document.querySelectorAll('form[data-lead-form]').forEach((form) => {
    const sec = window.PerusanoSecurity;
    const btn = form.querySelector('button[type="submit"]');
    const errBox = form.querySelector('[data-error]');
    const resBox = form.parentElement.querySelector('[data-result]');
    const btnText = btn ? btn.textContent : 'Enviar';
    const loadedAt = Date.now();

    // Limpieza en tiempo real del campo numérico opcional de celular
    const phoneInput = form.querySelector('input[data-sec-field="celular"], input[name="celular"]');
    if (phoneInput) {
      phoneInput.addEventListener('input', () => {
        phoneInput.value = phoneInput.value.replace(/\D/g, '').slice(0, 9);
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      if (!sec) return;

      errBox.hidden = true;

      const abuse = sec.checkAntiAbuse(form, loadedAt);
      if (!abuse.ok) {
        errBox.textContent = abuse.error;
        errBox.hidden = false;
        return;
      }

      const rawFields = sec.readFormFields ? sec.readFormFields(form) : Object.fromEntries(new FormData(form));
      delete rawFields.website_hp;

      // 1. Detección activa de scripts / XSS / payloads maliciosos antes de sanitizar
      const safety = sec.assertSafeFields(rawFields);
      if (!safety.ok) {
        errBox.textContent = safety.error;
        errBox.hidden = false;
        return;
      }

      // 2. Validación estricta de correo y celular opcional
      const emailCheck = sec.validateEmail(rawFields.correo);
      if (!emailCheck.ok) {
        errBox.textContent = emailCheck.error;
        errBox.hidden = false;
        return;
      }

      const phoneCheck = sec.validateOptionalPhone(rawFields.celular);
      if (!phoneCheck.ok) {
        errBox.textContent = phoneCheck.error;
        errBox.hidden = false;
        return;
      }

      // 3. Sanitización por lista blanca y tope de longitud en todos los campos
      const sanitized = {
        eleccion: sec.sanitizeText(rawFields.eleccion, 120),
        correo: emailCheck.value
      };
      if (rawFields.empresa !== undefined) {
        sanitized.empresa = sec.sanitizeText(rawFields.empresa, 120);
        if (sanitized.empresa.length < 2) {
          errBox.textContent = 'Ingresa un nombre de empresa o contacto válido.';
          errBox.hidden = false;
          return;
        }
      }
      if (rawFields.identificador !== undefined) {
        sanitized.identificador = sec.sanitizeText(rawFields.identificador, 80);
        if (sanitized.identificador.length < 3) {
          errBox.textContent = 'Ingresa una placa o nombre de local válido.';
          errBox.hidden = false;
          return;
        }
      }
      if (rawFields.ubicacion !== undefined) {
        sanitized.ubicacion = sec.sanitizeText(rawFields.ubicacion, 140);
        if (sanitized.ubicacion.length < 3) {
          errBox.textContent = 'Ingresa una garita o ubicación válida.';
          errBox.hidden = false;
          return;
        }
      }
      if (phoneCheck.value) {
        sanitized.celular = phoneCheck.formatted;
      }

      const clientCode = `${form.dataset.prefix || 'PS'}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      btn.disabled = true;
      btn.textContent = 'Enviando de forma segura...';

      try {
        const json = await sec.submitProtected({
          channel: form.dataset.channel,
          subject: form.dataset.subject,
          orderCode: clientCode,
          ...sanitized,
          celular: phoneCheck.formatted,
          policyVersion: 'PP-v2026.1',
          consentTimestampISO: new Date().toISOString(),
          sourceRoute: location.pathname
        });

        const confirmedCode = sec.sanitizeText(json.orderCode || clientCode, 32);
        const list = el('dl', 'border-t-2 border-verde-600 divide-y divide-blanco-300 text-sm');
        Object.entries(sanitized).forEach(([k, v]) => {
          if (!v) return;
          const row = el('div', 'flex justify-between gap-4 py-2.5');
          row.append(
            el('dt', 'text-slate-600', LABELS[k] || k),
            el('dd', 'font-bold text-slate-900 text-right break-words', v)
          );
          list.append(row);
        });

        const resetBtn = el(
          'button',
          'bg-amarillo-400 hover:bg-amarillo-500 text-slate-900 font-extrabold text-sm px-6 py-3 rounded-lg transition-colors',
          'Enviar otra solicitud'
        );
        resetBtn.type = 'button';
        resetBtn.onclick = () => {
          form.reset();
          resBox.replaceChildren();
          resBox.hidden = true;
          form.hidden = false;
        };

        resBox.replaceChildren(
          el('p', 'text-xs font-extrabold uppercase tracking-wider text-verde-700', 'Solicitud registrada'),
          el('h3', 'text-2xl font-extrabold text-slate-900', `Comprobante ${confirmedCode}`),
          el(
            'p',
            'text-sm text-slate-600',
            'Recibimos tu solicitud de manera cifrada en nuestra central corporativa bajo la Ley N° 29733.'
          ),
          list,
          resetBtn
        );
        form.reset();
        form.hidden = true;
        resBox.hidden = false;
      } catch (err) {
        errBox.textContent =
          (err && err.message) ||
          'No se pudo completar el envío en este momento. Intenta nuevamente o usa nuestra Mesa de Partes Virtual.';
        errBox.hidden = false;
      } finally {
        btn.disabled = false;
        btn.textContent = btnText;
      }
    });
  });
})();
