# 🎂 Guía de Configuración y Despliegue — Dulce Samantha

Esta guía explica paso a paso cómo conectar la base de datos en la nube (**Supabase**), publicar la aplicación gratis en internet (**Vercel**) e instalarla como app en el celular de Elvia **sin necesidad de APK**.

---

## Paso 1: Crear el proyecto en Supabase (Base de datos + Login + Fotos)

1. Entra a [https://supabase.com](https://supabase.com) e inicia sesión (es gratis).
2. Haz clic en **New Project**, ponle de nombre `dulce-samantha`, elige una contraseña segura para la base de datos y selecciona una región cercana (ej. *East US*).
3. Espera 1–2 minutos hasta que el proyecto esté listo.

### 1.1 Crear tablas, seguridad RLS y Storage de fotos
1. En el menú izquierdo de Supabase, entra a **SQL Editor** → **New query**.
2. Abre el archivo `supabase_schema.sql` de este proyecto, copia **todo su contenido** y pégalo en el editor SQL.
3. Haz clic en **Run** (botón verde). Debe decir `Success. No rows returned`.
   - *(Opcional)* Si quieres precargar ingredientes básicos y la receta de *Torta con Quesito*, descomenta la sección final del archivo `supabase_schema.sql` (quitando `/*` y `*/`) y ejecútala.

### 1.2 Crear el usuario de Elvia (y familiares autorizados) y cerrar registro público
1. Ve a **Authentication** → **Providers** → **Email**:
   - Asegúrate de desactivar **"Confirm email"** si quieres acceso inmediato, o crea usuarios ya confirmados.
   - Ve a **Authentication** → **Sign In / Up** (o **Settings**) y desactiva **"Allow new users to sign up"** para que nadie externo pueda crearse una cuenta.
2. Ve a **Authentication** → **Users** → **Add user** → **Create new user**:
   - Correo de Elvia (ej. `elvia@dulcesamantha.com`) y su contraseña.
   - Marca **Auto Confirm User** y guarda.
   - Repite el proceso si quieres crear acceso para 1 o 2 familiares que ayuden con el negocio. Todos compartirán la misma información de forma segura gracias a las políticas RLS.

### 1.3 Obtener las llaves de conexión
1. Ve a **Project Settings** (ícono de engranaje abajo a la izquierda) → **API**.
2. Copia estos dos valores:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public key** (`eyJhbGciOi...`)

---

## Paso 2: Probar en tu computadora (Local)

1. Crea un archivo llamado `.env` en la raíz del proyecto (puedes duplicar `.env.example`) con tus datos:
   ```env
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-clave-anon-publica
   ```
2. Instala dependencias y arranca el servidor local:
   ```bash
   npm install
   npm run dev
   ```
3. Abre el enlace que muestra la terminal (por ejemplo `http://localhost:5173`) e inicia sesión con el correo y contraseña que creaste en Supabase.

> **Nota sobre el Logo:** Ya incluimos el logo real de Dulce Samantha en `public/logo.png` y los íconos móviles en `public/pwa-192x192.png` y `public/pwa-512x512.png`. Si algún día cambian el logo, solo reemplaza esos archivos.

---

## Paso 3: Publicar en la Nube con Vercel (Gratis y con HTTPS)

1. Sube esta carpeta a un repositorio privado en **GitHub**.
2. Entra a [https://vercel.com](https://vercel.com), inicia sesión con GitHub y haz clic en **Add New → Project**.
3. Selecciona tu repositorio `dulce-samantha`.
4. En **Build & Development Settings** Vercel detectará **Vite** automáticamente (`npm run build`, salida `dist`).
5. **MUY IMPORTANTE:** Abre la sección **Environment Variables** y agrega:
   - `VITE_SUPABASE_URL` = tu URL de Supabase
   - `VITE_SUPABASE_ANON_KEY` = tu clave `anon` pública de Supabase
   - `GEMINI_API_KEY` = tu clave gratuita de Google AI Studio (`https://aistudio.google.com/apikey`) para activar el **Asistente Dulce Samantha** de forma 100% segura en el servidor (Vercel la usa desde `api/gemini.ts` y nunca se expone al navegador).
6. Haz clic en **Deploy**. En ~1 minuto tendrás tu dirección segura en la nube (por ejemplo `https://dulce-samantha.vercel.app`).

---

## Paso 4: Instalar en el Celular de Elvia (PWA sin APK)

Una vez publicada en Vercel:

- **En Android (Google Chrome):**
  1. Abre el enlace de Dulce Samantha en Chrome.
  2. Toca el menú de los **3 puntitos (⋮)** arriba a la derecha.
  3. Selecciona **"Instalar aplicación"** (o *"Agregar a la pantalla principal"*).
  4. ¡Listo! Aparecerá en el celular con el logo de Dulce Samantha como una app nativa.

- **En iPhone / iPad (Safari):**
  1. Abre el enlace en Safari.
  2. Toca el botón **Compartir** (cuadrito con flecha hacia arriba).
  3. Toca **"Agregar a pantalla de inicio"** y confirma.

---

## Recomendaciones de Uso Diario para Elvia

1. **Al comenzar el día:** Toca **"Actualizar tasas hoy"** en la barra superior para traer el Dólar BCV y Euro BCV del día.
2. **Al registrar encargos:** Si el cliente manda foto de referencia por WhatsApp, súbela al encargo para tenerla siempre visible.
3. **Comprobante visual:** Pulsa **"Comprobante PNG"** en el pedido para descargar una tarjetica elegante y enviársela al cliente.
4. **Lista de Compras:** En *Encargos → Lista de Compras* selecciona "Próximos 7 días" y envía la lista al WhatsApp para ir al mercado sin olvidar nada.
5. **Texto Grande:** Si prefieres letras y botones más grandes, activa el interruptor **"Texto Grande"** arriba a la derecha.
