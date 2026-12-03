# Perú Sano SRL — Sitio Web Oficial (`www.perusanoapp.com`)

Sitio estático multi-ruta para **GitHub Pages** con arquitectura de 7 secciones de alto contraste, separación SEO completa entre **PerusanoApp SaaS** (`/software/`) y **Servicios de Saneamiento Ambiental y Flotas** (`/empresas/`), cumplimiento de **Ley N° 29733**, **D.S. N° 003-2013-JUS**, **D.S. N° 022-2001-SA** y **Resolución SENASA N° 006260001**, y backend por correo electrónico vía **Google Apps Script**.

## Estructura del Repositorio

```text
├── CNAME                          # Dominio personalizado GitHub Pages (www.perusanoapp.com)
├── robots.txt                     # Reglas de rastreo SEO
├── sitemap.xml                    # Mapa del sitio para Google Search Console
├── 404.html                       # Página de error limpia con rutas principales
├── index.html                     # Redirección directa a /software/
├── software/
│   └── index.html                 # 7 secciones PerusanoApp SaaS (Ley N° 29733 + formulario 1 paso)
├── empresas/
│   └── index.html                 # 7 secciones Saneamiento Ambiental y Flotas (D.S. 022-2001-SA + SENASA)
├── mesa-de-partes/
│   └── index.html                 # Mesa de Partes Virtual independiente (adjuntos hasta 25 MB/archivo, cargo MPV-2026-xxxx)
├── ingresar/
│   └── index.html                 # Acceso multi-empresa PerusanoApp
├── privacidad/
│   └── index.html                 # Política de Privacidad (versión PP-v2026.1)
├── terminos/
│   └── index.html                 # Términos comerciales e IGV + Encargo de Tratamiento SaaS
├── css/
│   └── styles.css                 # Estilos modulares y acordeón FAQ
├── js/
│   └── app.js                     # Controlador de módulos auxiliares (Mesa de Partes e Ingresar)
├── scripts/
│   └── google-apps-script.gs      # Backend multi-canal hacia correos corporativos vía PropertiesService
└── assets/
    ├── form-submit.js             # Envío compartido de 1 solo paso (KISS/DRY) para /software/ y /empresas/
    ├── logo.jpeg
    ├── senasa.png
    ├── selloperusano.png
    ├── psano.mp4
    └── img/
        ├── hero-desinfeccion.jpg
        └── perusanoapp-poster.svg # Poster ligero (<5 KB) para carga instantánea del video
```

---

## 1. Actualizar el Backend de Correo Electrónico (`scripts/google-apps-script.gs`)

Todos los formularios del sitio (`/mesa-de-partes/`, `/software/`, `/empresas/`) envían en formato JSON hacia el Web App de Google Apps Script y enrutan automáticamente usando **Propiedades del Script** (`PropertiesService`, cero correos o URLs quemadas en código):
- **`EMAIL_MESA_PARTES`** — Destinatario principal de las solicitudes de `/software/`, `/empresas/` y Mesa de Partes Virtual (adjuntos hasta **25 MB por archivo**).
- **`EMAIL_GERENCIA`** — Copia (`CC`) en solicitudes comerciales, contratos y escalamientos.
- **`EMAIL_ADMINISTRACION`** — Copia (`CC`) en solicitudes comerciales, administración y facturación.
- **`SUNAT_API_TEMPLATE`** — Plantilla HTTPS con `{numero}` para validación server-side de RUC y razón social en Mesa de Partes Virtual.

> **Cómo se entregan archivos de hasta 25 MB sin pérdida:** los adjuntos con peso total ≤ 18 MB se envían directamente adjuntos en el correo; si un expediente supera 18 MB (por ejemplo un PDF de 20–25 MB), Apps Script guarda automáticamente los archivos en la carpeta de Google Drive `MesaDePartes_Perusano` e incluye sus enlaces seguros dentro del correo.

Cada envío registra la carga de la prueba del consentimiento (**Art. 15° D.S. N° 003-2013-JUS**: fecha/hora Lima e ISO UTC y versión `PP-v2026.1`).

### Pasos para desplegar la nueva versión:
1. Inicia sesión en [https://script.google.com](https://script.google.com) con la cuenta administradora de correo.
2. Abre tu proyecto **`PeruSano-Receptor`** (así mantienes la misma URL `/exec` en `assets/form-submit.js` y `js/app.js`).
3. Reemplaza el código anterior con el contenido completo de [`scripts/google-apps-script.gs`](scripts/google-apps-script.gs).
4. *(Opcional)* Define `AUDIT_SHEET_ID`, `CERTIFICADOS_SHEET_ID`, `DRIVE_FOLDER_ID` o `EMAIL_RESPALDO_BCC` en las constantes superiores.
5. Guarda (`Ctrl + S`) → **Implementar → Gestionar implementaciones → Editar (✏️) → Versión: Nueva versión → Implementar** y autoriza los permisos de correo y Drive cuando Google lo solicite.

### Filtros sugeridos en correo corporativo (carpetas automáticas)
Crea 2 filtros según el asunto del mensaje:
- Asunto `[PerusanoApp Software]` → Etiqueta `01-SaaS-PerusanoApp`
- Asunto `[Perú Sano Empresas]` → Etiqueta `02-Empresas-SENASA`

---

## 2. Publicación y Gestión en GitHub Pages

1. Haz commit y push de los cambios a la rama `main`:
   ```bash
   git add .
   git commit -m "Reestructuración 7 secciones, rutas /software y /empresas, cumplimiento Ley 29733 y SENASA"
   git push origin main
   ```
2. En GitHub → **Settings → Pages**:
   - **Source:** `Deploy from a branch` → `main` / `/ (root)`.
   - **Custom domain:** `www.perusanoapp.com` (definido en `CNAME`) con **Enforce HTTPS** activado.
3. En **Google Search Console**, envía el nuevo sitemap:
   - `https://www.perusanoapp.com/sitemap.xml`
