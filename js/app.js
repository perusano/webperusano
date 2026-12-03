/**
 * Perú Sano SRL — Controlador Seguro de Módulos Auxiliares
 * (Mesa de Partes Virtual e Ingresar)
 * Seguridad: cero innerHTML, cero URLs/correos expuestos, validación anti-XSS/inyección y verificación de magic bytes.
 */
(() => {
  'use strict';

  const POLICY_VERSION = 'PP-v2026.1';
  const AREA_LABELS = Object.freeze({
    mesa_partes: 'Mesa de Partes Virtual',
    gerencia: 'Gerencia General',
    administracion: 'Administración'
  });

  function initCleanWebUrls() {
    if (window.location.protocol === 'file:') return;
    if (window.location.pathname.endsWith('/index.html')) {
      const cleanPath = window.location.pathname.replace(/index\.html$/, '');
      try {
        window.history.replaceState(null, '', cleanPath + window.location.search + window.location.hash);
      } catch (_e) {
        // Ignorar si el navegador restringe history
      }
    }
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function generateCode(prefix) {
    const year = new Date().getFullYear();
    const num = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}-${year}-${num}`;
  }

  function formatPeruTimestamp() {
    return new Intl.DateTimeFormat('es-PE', {
      dateStyle: 'short',
      timeStyle: 'medium',
      timeZone: 'America/Lima'
    }).format(new Date());
  }

  function showInlineError(container, message) {
    if (!container) return;
    container.replaceChildren(el('p', '', message));
    container.classList.remove('hidden');
  }

  function clearInlineError(container) {
    if (!container) return;
    container.replaceChildren();
    container.classList.add('hidden');
  }

  function setButtonLoading(btn, isLoading, defaultLabel, loadingLabel) {
    if (!btn) return;
    btn.disabled = isLoading;
    if (isLoading) {
      btn.classList.add('opacity-80', 'cursor-wait');
      btn.textContent = loadingLabel;
    } else {
      btn.classList.remove('opacity-80', 'cursor-wait');
      btn.textContent = defaultLabel;
    }
  }

  /**
   * Comprobante editorial plano construido 100% con DOM API (cero innerHTML).
   */
  function renderDynamicReceipt(container, config) {
    if (!container) return;

    const wrapper = el('div', 'funnel-step-enter space-y-6 py-2');

    const header = el('div', 'border-l-4 border-verde-600 pl-5 space-y-1');
    header.append(
      el('p', 'text-xs font-extrabold uppercase tracking-wider text-verde-700', 'Confirmación emitida'),
      el('h3', 'text-2xl font-extrabold text-slate-900', config.title),
      el('p', 'text-sm text-slate-600', config.subtitle)
    );

    const detailsBox = el('div', 'border-t-2 border-verde-600 pt-4');
    const codeBar = el('div', 'flex items-center justify-between pb-3 border-b border-blanco-300');
    codeBar.append(
      el('span', 'text-xs font-extrabold uppercase tracking-wider text-slate-500', 'Comprobante oficial'),
      el('span', 'text-base font-extrabold text-verde-700 tracking-wide', config.orderCode)
    );

    const rowsWrap = el('div', '');
    (config.rows || []).forEach((row) => {
      const r = el('div', 'flex items-start justify-between gap-4 text-sm py-2.5 border-b border-blanco-300');
      r.append(
        el('span', 'text-slate-600 shrink-0', row.label),
        el('span', 'font-bold text-slate-900 text-right break-words', row.value)
      );
      rowsWrap.appendChild(r);
    });

    const legalNote = el('p', 'pt-3 text-xs text-slate-500 leading-relaxed');
    legalNote.append(
      el('strong', '', 'Registro legal (Art. 15° D.S. N° 003-2013-JUS): '),
      document.createTextNode(`Política ${config.policyVersion} • ${config.timestamp} (Lima)`)
    );

    detailsBox.append(codeBar, rowsWrap, legalNote);

    const resetBtn = el(
      'button',
      'inline-flex items-center justify-center gap-2 bg-amarillo-400 hover:bg-amarillo-500 text-slate-900 font-extrabold text-sm px-6 py-3.5 rounded-lg transition-colors',
      config.resetLabel || 'Registrar otra solicitud'
    );
    resetBtn.type = 'button';
    if (typeof config.onReset === 'function') {
      resetBtn.addEventListener('click', config.onReset);
    }

    wrapper.append(header, detailsBox, resetBtn);
    container.replaceChildren(wrapper);
  }

  // ---------------------------------------------------------------------------
  // 1. Controlador de /ingresar/ (sin exponer correos ni usar innerHTML)
  // ---------------------------------------------------------------------------
  function initLoginPage() {
    const form = document.getElementById('login-tenant-form');
    if (!form || !window.PerusanoSecurity) return;

    const sec = window.PerusanoSecurity;
    const statusBox = document.getElementById('login-status');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const rawTenant = document.getElementById('login-tenant').value;
      const rawEmail = document.getElementById('login-email').value;

      const safety = sec.assertSafeFields({ empresa: rawTenant, correo: rawEmail });
      if (!safety.ok) {
        statusBox.classList.remove('hidden');
        const warn = el('div', 'border-l-4 border-naranja-500 bg-naranja-50 px-5 py-4 text-sm text-naranja-700 font-semibold', safety.error);
        statusBox.replaceChildren(warn);
        return;
      }

      const rucOrSlug = sec.sanitizeText(rawTenant, 60);
      const emailCheck = sec.validateEmail(rawEmail);
      if (!rucOrSlug || !emailCheck.ok) return;

      const box = el('div', 'border-l-4 border-verde-600 bg-verde-50 px-5 py-4 text-sm text-slate-800 space-y-3 funnel-step-enter');
      box.append(
        el('p', 'font-extrabold text-verde-700', 'Acceso seguro por entorno aislado (Ley N° 29733)'),
        el(
          'p',
          'text-slate-700 leading-relaxed',
          `Cada empresa opera en su entorno privado con credenciales entregadas tras la activación. Si necesitas restablecer tu enlace de acceso para "${rucOrSlug}", solicítalo de forma segura a través de nuestra Mesa de Partes Virtual.`
        )
      );

      const actions = el('div', 'flex flex-wrap gap-3');
      const mpvLink = el(
        'a',
        'inline-flex items-center gap-1.5 bg-amarillo-400 hover:bg-amarillo-500 text-slate-900 font-extrabold text-xs px-4 py-2.5 rounded-lg',
        'Solicitar enlace en Mesa de Partes Virtual →'
      );
      mpvLink.href = '../mesa-de-partes/index.html';
      mpvLink.target = '_blank';
      mpvLink.rel = 'noopener noreferrer';

      const newLink = el(
        'a',
        'inline-flex items-center gap-1.5 text-slate-900 font-extrabold text-xs underline px-2 py-2.5',
        'Activar cuenta nueva'
      );
      newLink.href = '../software/index.html#activar';

      actions.append(mpvLink, newLink);
      box.appendChild(actions);

      statusBox.classList.remove('hidden');
      statusBox.replaceChildren(box);
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Controlador de /mesa-de-partes/ (Magic bytes + anti-XSS + celular opcional)
  // ---------------------------------------------------------------------------
  function initMesaPartes() {
    const form = document.getElementById('mpv-form');
    if (!form || !window.PerusanoSecurity) return;

    const sec = window.PerusanoSecurity;
    const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB por archivo
    const MAX_FILES = 5;
    const MAX_TOTAL_BYTES = 35 * 1024 * 1024;
    const ALLOWED_EXT = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'jpg', 'jpeg', 'png', 'zip'];
    const loadedAt = Date.now();

    const dom = {
      tramite: document.getElementById('mpv-tramite'),
      asunto: document.getElementById('mpv-asunto'),
      asuntoCount: document.getElementById('mpv-asunto-count'),
      tipoDocId: document.getElementById('mpv-tipo-doc-id'),
      documentoId: document.getElementById('mpv-documento-id'),
      btnValidar: document.getElementById('mpv-btn-validar'),
      docStatus: document.getElementById('mpv-doc-status'),
      remitente: document.getElementById('mpv-remitente'),
      mensaje: document.getElementById('mpv-mensaje'),
      mensajeCount: document.getElementById('mpv-mensaje-count'),
      direccion: document.getElementById('mpv-direccion'),
      correo: document.getElementById('mpv-correo'),
      telefono: document.getElementById('mpv-telefono'),
      fileInput: document.getElementById('mpv-files'),
      btnSelectFile: document.getElementById('mpv-btn-select-file'),
      pendingName: document.getElementById('mpv-pending-name'),
      fileDesc: document.getElementById('mpv-file-desc'),
      btnAdjuntar: document.getElementById('mpv-btn-adjuntar'),
      btnEliminar: document.getElementById('mpv-btn-eliminar'),
      fileCount: document.getElementById('mpv-file-count'),
      fileTotal: document.getElementById('mpv-file-total'),
      fileTbody: document.getElementById('mpv-file-tbody'),
      errorBox: document.getElementById('mpv-error-msg'),
      btnSubmit: document.getElementById('mpv-btn-submit'),
      btnLimpiar: document.getElementById('mpv-btn-limpiar'),
      receiptBox: document.getElementById('mpv-receipt')
    };

    const defaultSubmitLabel = dom.btnSubmit ? dom.btnSubmit.textContent.trim() : '✓ Enviar';
    let pendingFile = null;
    let selectedFiles = [];
    let activeRowIdx = -1;
    let isSubmitting = false;

    if (dom.telefono) {
      dom.telefono.addEventListener('input', () => {
        dom.telefono.value = dom.telefono.value.replace(/\D/g, '').slice(0, 9);
      });
    }

    function formatBytes(bytes) {
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    }

    function getExt(filename) {
      const idx = filename.lastIndexOf('.');
      return idx === -1 ? '' : filename.slice(idx + 1).toLowerCase();
    }

    function updateCounters() {
      if (dom.asunto && dom.asuntoCount) {
        dom.asuntoCount.textContent = String(140 - dom.asunto.value.length);
      }
      if (dom.mensaje && dom.mensajeCount) {
        dom.mensajeCount.textContent = String(1000 - dom.mensaje.value.length);
      }
    }

    const isEn = () => document.documentElement.lang === 'en';

    function syncDocInputRules() {
      if (!dom.tipoDocId || !dom.documentoId) return;
      const en = isEn();
      const tipo = dom.tipoDocId.value;
      if (tipo === 'RUC') {
        dom.documentoId.maxLength = 11;
        dom.documentoId.pattern = '[0-9]{11}';
        dom.documentoId.title = en ? 'Enter a valid 11-digit Tax ID (RUC)' : 'Ingresa un RUC válido de 11 dígitos';
        dom.documentoId.placeholder = en ? 'e.g. 20608476408' : 'Ej. 20608476408';
      } else if (tipo === 'DNI') {
        dom.documentoId.maxLength = 8;
        dom.documentoId.pattern = '[0-9]{8}';
        dom.documentoId.title = en ? 'Enter a valid 8-digit National ID (DNI)' : 'Ingresa un DNI válido de 8 dígitos';
        dom.documentoId.placeholder = en ? 'e.g. 70123456' : 'Ej. 70123456';
      } else {
        dom.documentoId.maxLength = 12;
        dom.documentoId.pattern = '[A-Za-z0-9]{8,12}';
        dom.documentoId.title = en
          ? 'Enter a valid Foreign ID / Passport (8 to 12 characters)'
          : 'Ingresa un Carné de Extranjería válido (8 a 12 caracteres)';
        dom.documentoId.placeholder = en ? 'e.g. 001234567' : 'Ej. 001234567';
      }
      if (dom.docStatus) dom.docStatus.hidden = true;
    }

    function renderFileTable() {
      if (!dom.fileTbody) return;
      const en = isEn();
      const totalBytes = selectedFiles.reduce((acc, item) => acc + item.file.size, 0);
      if (dom.fileCount) {
        dom.fileCount.textContent = en
          ? selectedFiles.length === 1
            ? '1 file attached'
            : `${selectedFiles.length} files attached`
          : selectedFiles.length === 1
            ? '1 archivo adjunto'
            : `${selectedFiles.length} archivos adjuntos`;
      }
      if (dom.fileTotal) {
        dom.fileTotal.textContent = `Total: ${formatBytes(totalBytes)} / 35 MB`;
      }

      if (selectedFiles.length === 0) {
        activeRowIdx = -1;
        const tr = document.createElement('tr');
        const td = el(
          'td',
          'py-4 px-3 text-center text-slate-500 bg-blanco-100',
          en ? 'No data available in this table' : 'Ningún dato disponible en esta tabla'
        );
        td.colSpan = 3;
        tr.appendChild(td);
        dom.fileTbody.replaceChildren(tr);
        return;
      }

      dom.fileTbody.replaceChildren(
        ...selectedFiles.map((item, idx) => {
          const tr = document.createElement('tr');
          tr.className =
            idx === activeRowIdx
              ? 'bg-verde-50 cursor-pointer font-semibold'
              : 'hover:bg-blanco-100 cursor-pointer';
          tr.addEventListener('click', () => {
            activeRowIdx = idx;
            renderFileTable();
          });

          tr.append(
            el('td', 'py-2.5 px-3 text-slate-900 font-bold break-all', item.file.name),
            el('td', 'py-2.5 px-3 text-slate-600 whitespace-nowrap', formatBytes(item.file.size)),
            el('td', 'py-2.5 px-3 text-slate-700', item.description || '—')
          );
          return tr;
        })
      );
    }

    async function attachPendingFile() {
      clearInlineError(dom.errorBox);
      if (!pendingFile) {
        showInlineError(
          dom.errorBox,
          isEn()
            ? 'Please select a file first using the "Choose file" button.'
            : 'Primero selecciona un archivo con el botón "Seleccionar archivo".'
        );
        return;
      }
      if (selectedFiles.length >= MAX_FILES) {
        showInlineError(
          dom.errorBox,
          isEn()
            ? `You can attach up to ${MAX_FILES} files per filing.`
            : `Solo puedes adjuntar un máximo de ${MAX_FILES} archivos por expediente.`
        );
        return;
      }
      const ext = getExt(pendingFile.name);
      if (!ALLOWED_EXT.includes(ext)) {
        showInlineError(
          dom.errorBox,
          `"${pendingFile.name}" tiene un formato no permitido. Usa pdf, doc, docx, xls, xlsx, jpg, jpeg, png o zip.`
        );
        return;
      }
      if (pendingFile.size === 0) {
        showInlineError(dom.errorBox, `"${pendingFile.name}" está vacío.`);
        return;
      }
      if (pendingFile.size > MAX_FILE_BYTES) {
        showInlineError(
          dom.errorBox,
          `"${pendingFile.name}" pesa ${formatBytes(pendingFile.size)} y supera el límite de 25 MB por archivo.`
        );
        return;
      }
      const currentTotal = selectedFiles.reduce((acc, item) => acc + item.file.size, 0);
      if (currentTotal + pendingFile.size > MAX_TOTAL_BYTES) {
        showInlineError(
          dom.errorBox,
          `No se agregó "${pendingFile.name}": el envío conjunto supera los 35 MB totales.`
        );
        return;
      }

      // Verificación criptográfica/estructural de firma binaria (magic bytes) y doble extensión
      const magicCheck = await sec.verifyFileMagicBytes(pendingFile, ext);
      if (!magicCheck.ok) {
        showInlineError(dom.errorBox, magicCheck.error);
        return;
      }

      const rawDesc = dom.fileDesc ? dom.fileDesc.value : '';
      if (sec.hasMaliciousPayload(rawDesc)) {
        showInlineError(dom.errorBox, 'La descripción del archivo contiene caracteres o código no permitido.');
        return;
      }

      const description = sec.sanitizeText(rawDesc, 120);
      selectedFiles.push({ file: pendingFile, description });
      activeRowIdx = selectedFiles.length - 1;
      pendingFile = null;
      if (dom.pendingName) {
        dom.pendingName.textContent = isEn() ? 'No file selected...' : 'Ningún archivo seleccionado...';
      }
      if (dom.fileDesc) dom.fileDesc.value = '';
      if (dom.fileInput) dom.fileInput.value = '';
      renderFileTable();
    }

    function resetAll() {
      form.reset();
      pendingFile = null;
      selectedFiles = [];
      activeRowIdx = -1;
      if (dom.pendingName) {
        dom.pendingName.textContent = isEn() ? 'No file selected...' : 'Ningún archivo seleccionado...';
      }
      if (dom.docStatus) dom.docStatus.hidden = true;
      clearInlineError(dom.errorBox);
      syncDocInputRules();
      updateCounters();
      renderFileTable();
    }

    function readFileAsBase64(item) {
      const file = item.file;
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          const commaIdx = result.indexOf(',');
          const base64 = commaIdx !== -1 ? result.slice(commaIdx + 1) : result;
          resolve({
            name: sec.sanitizeText(file.name, 120),
            type: file.type || 'application/octet-stream',
            size: file.size,
            description: item.description || '',
            dataBase64: base64
          });
        };
        reader.onerror = () => reject(new Error(`No se pudo leer el archivo "${file.name}".`));
        reader.readAsDataURL(file);
      });
    }

    if (dom.asunto) dom.asunto.addEventListener('input', updateCounters);
    if (dom.mensaje) dom.mensaje.addEventListener('input', updateCounters);
    if (dom.tipoDocId) dom.tipoDocId.addEventListener('change', syncDocInputRules);

    if (dom.documentoId && dom.docStatus) {
      dom.documentoId.addEventListener('input', () => {
        dom.docStatus.hidden = true;
        delete dom.documentoId.dataset.validatedRuc;
      });
    }

    if (dom.btnValidar && dom.documentoId && dom.docStatus) {
      const validateLabelEl = dom.btnValidar.querySelector('[data-i18n="mpv.btn.validate"]');
      let isValidating = false;

      const setDocStatus = (msg, isError) => {
        dom.docStatus.hidden = false;
        dom.docStatus.className = isError
          ? 'text-[11px] font-bold text-naranja-700 leading-snug'
          : 'text-[11px] font-bold text-verde-700 leading-snug';
        dom.docStatus.textContent = msg;
      };

      dom.btnValidar.addEventListener('click', async () => {
        if (isValidating) return;
        const en = isEn();
        const tipo = dom.tipoDocId ? dom.tipoDocId.value : 'RUC';
        const val = sec.sanitizeText(dom.documentoId.value, 12).replace(/\s+/g, '');
        dom.documentoId.value = val;

        if (tipo === 'RUC') {
          if (!sec.isValidSunatRuc(val)) {
            setDocStatus(
              en
                ? 'Invalid Tax ID (RUC): check the 11 digits and official SUNAT check digit.'
                : 'RUC inválido: verifica los 11 dígitos y el dígito verificador SUNAT.',
              true
            );
            dom.documentoId.focus();
            return;
          }
        } else if (tipo === 'DNI') {
          if (!/^\d{8}$/.test(val)) {
            setDocStatus(en ? 'Enter a valid 8-digit National ID (DNI).' : 'Ingresa un DNI válido de 8 dígitos.', true);
            dom.documentoId.focus();
            return;
          }
        } else if (!/^[A-Za-z0-9]{8,12}$/.test(val)) {
          setDocStatus(
            en
              ? 'Enter a valid Foreign ID (8 to 12 alphanumeric characters).'
              : 'Ingresa un Carné de Extranjería válido (8 a 12 caracteres).',
            true
          );
          dom.documentoId.focus();
          return;
        }

        if (tipo === 'CE') {
          setDocStatus(
            en ? `✓ Foreign ID ${val} has a valid format.` : `✓ Carné de Extranjería ${val} tiene formato válido.`,
            false
          );
          return;
        }

        isValidating = true;
        dom.btnValidar.disabled = true;
        const prevLabel = validateLabelEl ? validateLabelEl.textContent : dom.btnValidar.textContent;
        if (validateLabelEl) validateLabelEl.textContent = en ? 'Checking...' : 'Validando...';

        try {
          const res = await sec.lookupDocument(tipo, val);
          if (res.verified && res.razonSocial) {
            const officialName = sec.sanitizeText(res.razonSocial, 140);
            const prevName = dom.remitente ? sec.sanitizeText(dom.remitente.value, 140) : '';
            const replacedOther =
              prevName && prevName.toLowerCase() !== officialName.toLowerCase();

            if (dom.remitente) {
              dom.remitente.value = officialName;
            }
            if (dom.direccion && !sec.sanitizeText(dom.direccion.value, 180) && res.direccion) {
              dom.direccion.value = sec.sanitizeText(res.direccion, 180);
            }
            dom.documentoId.dataset.validatedRuc = val;

            const statusParts = [res.estado, res.condicion].filter(Boolean).join(' · ');
            const isActive = !res.estado || /^activo$/i.test(res.estado);
            const suffix = statusParts ? ` (${statusParts})` : '';
            const syncNote = replacedOther
              ? en
                ? ' — Company name updated to match SUNAT.'
                : ' — Razón social actualizada según SUNAT.'
              : '';

            setDocStatus(
              en
                ? `✓ ${tipo} ${val} verified: ${officialName}${suffix}${syncNote}`
                : `✓ ${tipo} ${val} verificado en SUNAT: ${officialName}${suffix}${syncNote}`,
              !isActive
            );
          } else {
            setDocStatus(
              en
                ? `✓ ${tipo} ${val} has a valid official format.`
                : res.note || `✓ ${tipo} ${val} tiene formato y dígito verificador válidos.`,
              false
            );
          }
        } catch (err) {
          const msg =
            err && err.name === 'AbortError'
              ? en
                ? 'SUNAT verification timed out. Please try again.'
                : 'La consulta a SUNAT tardó demasiado. Intenta nuevamente.'
              : (err && err.message) ||
                (en ? 'Could not verify this document right now.' : 'No se pudo validar el documento en este momento.');
          setDocStatus(msg, true);
          dom.documentoId.focus();
        } finally {
          isValidating = false;
          dom.btnValidar.disabled = false;
          if (validateLabelEl) validateLabelEl.textContent = prevLabel;
        }
      });
    }

    if (dom.btnSelectFile && dom.fileInput) {
      dom.btnSelectFile.addEventListener('click', () => dom.fileInput.click());
      dom.fileInput.addEventListener('change', (e) => {
        clearInlineError(dom.errorBox);
        const f = e.target.files && e.target.files[0];
        pendingFile = f || null;
        if (dom.pendingName) {
          dom.pendingName.textContent = pendingFile
            ? `${pendingFile.name} (${formatBytes(pendingFile.size)})`
            : isEn()
              ? 'No file selected...'
              : 'Ningún archivo seleccionado...';
        }
      });
    }

    window.addEventListener('perusano:langchange', () => {
      syncDocInputRules();
      renderFileTable();
      if (!pendingFile && dom.pendingName) {
        dom.pendingName.textContent = isEn() ? 'No file selected...' : 'Ningún archivo seleccionado...';
      }
    });

    if (dom.btnAdjuntar) {
      dom.btnAdjuntar.addEventListener('click', () => {
        attachPendingFile();
      });
    }

    if (dom.btnEliminar) {
      dom.btnEliminar.addEventListener('click', () => {
        if (selectedFiles.length === 0) return;
        const idx = activeRowIdx >= 0 ? activeRowIdx : selectedFiles.length - 1;
        selectedFiles.splice(idx, 1);
        activeRowIdx = selectedFiles.length - 1;
        clearInlineError(dom.errorBox);
        renderFileTable();
      });
    }

    if (dom.btnLimpiar) {
      dom.btnLimpiar.addEventListener('click', resetAll);
    }

    syncDocInputRules();
    updateCounters();
    renderFileTable();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting || !form.reportValidity()) return;
      clearInlineError(dom.errorBox);

      const abuse = sec.checkAntiAbuse(form, loadedAt);
      if (!abuse.ok) {
        showInlineError(dom.errorBox, abuse.error);
        return;
      }

      const raw = {
        documentoId: dom.documentoId.value,
        remitente: dom.remitente.value,
        direccion: dom.direccion ? dom.direccion.value : '',
        correo: dom.correo.value,
        telefono: dom.telefono ? dom.telefono.value : '',
        asunto: dom.asunto.value,
        mensaje: dom.mensaje.value
      };

      const safety = sec.assertSafeFields(raw);
      if (!safety.ok) {
        showInlineError(dom.errorBox, safety.error);
        return;
      }

      const emailCheck = sec.validateEmail(raw.correo);
      if (!emailCheck.ok) {
        showInlineError(dom.errorBox, emailCheck.error);
        return;
      }

      const phoneCheck = sec.validateOptionalPhone(raw.telefono);
      if (!phoneCheck.ok) {
        showInlineError(dom.errorBox, phoneCheck.error);
        return;
      }

      const tipoDocId = dom.tipoDocId ? dom.tipoDocId.value : 'RUC';
      const cleanDocNum = sec.sanitizeText(raw.documentoId, 12).replace(/\s+/g, '');
      if (tipoDocId === 'RUC' && !sec.isValidSunatRuc(cleanDocNum)) {
        showInlineError(
          dom.errorBox,
          isEn()
            ? 'The Tax ID (RUC) entered does not pass official SUNAT check-digit validation.'
            : 'El RUC ingresado no supera la verificación oficial SUNAT (11 dígitos válidos).'
        );
        dom.documentoId.focus();
        return;
      }
      const documentoId = `${tipoDocId} ${cleanDocNum}`;
      const tipoPersona = tipoDocId === 'RUC' ? 'Persona Jurídica / Empresa' : 'Persona Natural';
      const remitente = sec.sanitizeText(raw.remitente, 140);
      const direccion = sec.sanitizeText(raw.direccion, 180);
      const selectedOpt = dom.tramite && dom.tramite.options[dom.tramite.selectedIndex];
      const areaKey = (selectedOpt && selectedOpt.dataset.area) || 'mesa_partes';
      const areaLabel = AREA_LABELS[areaKey] || AREA_LABELS.mesa_partes;
      const tipoDocumento = sec.sanitizeText(dom.tramite ? dom.tramite.value : 'Solicitud / Carta', 120);
      const asunto = sec.sanitizeText(raw.asunto, 140);
      const mensaje = sec.sanitizeMultiline(raw.mensaje, 1000);

      const orderCode = generateCode('MPV');
      const timestamp = formatPeruTimestamp();
      const consentTimestampISO = new Date().toISOString();

      isSubmitting = true;
      setButtonLoading(
        dom.btnSubmit,
        true,
        defaultSubmitLabel,
        selectedFiles.length ? 'Verificando y enviando archivos...' : 'Registrando expediente...'
      );

      try {
        const attachments = [];
        for (let i = 0; i < selectedFiles.length; i++) {
          const encoded = await readFileAsBase64(selectedFiles[i]);
          attachments.push(encoded);
        }

        const result = await sec.submitProtected(
          {
            channel: 'mesa_partes',
            orderCode,
            tipoPersona,
            documentoId,
            remitente,
            direccion,
            telefono: phoneCheck.formatted,
            correo: emailCheck.value,
            areaKey,
            tipoDocumento,
            asunto,
            mensaje,
            attachments,
            timestamp,
            consentTimestampISO,
            policyVersion: POLICY_VERSION,
            consentBasis: 'Recepción documental Mesa de Partes Virtual (Art. 14° inc. 5, Ley N° 29733)',
            marketingOptIn: false,
            sourceRoute: window.location.pathname
          },
          attachments.length > 0 ? 90000 : 15000
        );

        const confirmedCode = sec.sanitizeText((result && result.orderCode) || orderCode, 32);
        const filesSummary =
          selectedFiles.length > 0
            ? selectedFiles
                .map((item) =>
                  item.description
                    ? `${item.file.name} (${formatBytes(item.file.size)}) — ${item.description}`
                    : `${item.file.name} (${formatBytes(item.file.size)})`
                )
                .join(' · ')
            : 'Sin archivos adjuntos';

        resetAll();
        form.classList.add('hidden');
        dom.receiptBox.classList.remove('hidden');
        renderDynamicReceipt(dom.receiptBox, {
          orderCode: confirmedCode,
          title: 'Expediente Registrado en Mesa de Partes',
          subtitle:
            (result && result.deliveryNote) ||
            `Tu expediente ingresó correctamente en ${areaLabel} y se envió copia de cargo a ${emailCheck.value}.`,
          policyVersion: POLICY_VERSION,
          timestamp,
          rows: [
            { label: 'Área destinataria', value: areaLabel },
            { label: 'Trámite', value: tipoDocumento },
            { label: 'Administrado', value: `${remitente} (${documentoId})` },
            ...(direccion ? [{ label: 'Dirección', value: direccion }] : []),
            ...(phoneCheck.value ? [{ label: 'Celular', value: phoneCheck.formatted }] : []),
            { label: 'Asunto', value: asunto },
            { label: 'Archivos recibidos', value: filesSummary },
            { label: 'Copia de cargo', value: emailCheck.value }
          ],
          resetLabel: 'Registrar otro expediente',
          onReset: () => {
            resetAll();
            dom.receiptBox.replaceChildren();
            dom.receiptBox.classList.add('hidden');
            form.classList.remove('hidden');
          }
        });
      } catch (err) {
        const msg =
          err && err.name === 'AbortError'
            ? 'La carga tardó demasiado por el tamaño de los archivos o la red. Intenta nuevamente.'
            : (err && err.message) || 'No se pudo completar el envío automático. Intenta nuevamente.';
        showInlineError(dom.errorBox, msg);
      } finally {
        isSubmitting = false;
        setButtonLoading(dom.btnSubmit, false, defaultSubmitLabel, '');
      }
    });
  }

  function initAll() {
    initCleanWebUrls();
    initLoginPage();
    initMesaPartes();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
