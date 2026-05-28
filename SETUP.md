# RE/MAX CRM — Guía de configuración Google

## Arquitectura
- **Login**: Google OAuth (Google Identity Services)
- **Base de datos**: Google Sheets + Apps Script Web App
- **Storage**: localStorage (caché + datos offline)
- **Hosting**: Google Drive / cualquier hosting estático

---

## PASO 1 — Crear la Google Sheet

1. Ir a https://sheets.google.com
2. Crear una hoja nueva y llamarla "RE/MAX CRM"
3. Copiar el ID de la URL (la parte entre /d/ y /edit)
   Ejemplo: https://docs.google.com/spreadsheets/d/**ESTE_ES_EL_ID**/edit

---

## PASO 2 — Crear el Apps Script

1. En la Hoja, ir a **Extensiones → Apps Script**
2. Borrar el contenido existente
3. Pegar el contenido del archivo `Code.gs` (incluido en este paquete)
4. Cambiar `SPREADSHEET_ID` por el ID copiado en el Paso 1
5. Cambiar `ALLOWED_DOMAIN` por tu dominio de email (ej: "remax.com.ar") o dejar "" para permitir cualquier Gmail
6. Guardar (Ctrl+S)

---

## PASO 3 — Publicar el Apps Script como Web App

1. Click en **Implementar → Nueva implementación**
2. Tipo: **Aplicación web**
3. Ejecutar como: **Yo** (tu cuenta Google)
4. Quién tiene acceso: **Cualquier persona** (necesario para que funcione el OAuth)
5. Click **Implementar**
6. Copiar la URL que aparece (termina en `/exec`)
7. Pegarla en `shared.js` donde dice `API_URL`

---

## PASO 4 — Configurar Google OAuth

1. Ir a https://console.cloud.google.com
2. Seleccionar el proyecto con client ID: 196760392472-...
3. APIs & Services → Credenciales → tu OAuth Client
4. Agregar en "Orígenes de JavaScript autorizados": tu dominio
5. El Client ID ya está configurado en el código

---

## PASO 5 — Subir los archivos

Subir toda la carpeta a:
- GitHub Pages (gratis)
- Google Drive (compartir como sitio)
- Cualquier hosting estático

Todos los archivos deben estar en la misma carpeta.

---

## Estructura de la Google Sheet (se crea automáticamente)

El Apps Script crea estas hojas automáticamente la primera vez:
- **users** — usuarios y roles
- **contacts** — contactos y seguimiento
- **captures** — captaciones
- **properties** — propiedades en cartera
- **referrals** — referidos
- **transactions** — ingresos y gastos
- **invoices** — facturas generadas
- **acms** — análisis comparativos
- **weekly_tracking** — seguimiento semanal

