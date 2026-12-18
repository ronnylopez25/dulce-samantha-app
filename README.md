# Dulce Samantha — Sistema Web ERP/POS & PWA con Asistente IA (Gemini)

[![Demo en Vivo](https://img.shields.io/badge/Demo_en_Vivo-dulce--samantha--app.vercel.app-ec4899?style=for-the-badge&logo=vercel)](https://dulce-samantha-app.vercel.app)
[![React 19](https://img.shields.io/badge/React_19-TypeScript-2563eb?style=for-the-badge&logo=react)](https://react.dev)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-10b981?style=for-the-badge&logo=supabase)](https://supabase.com)
[![Gemini AI](https://img.shields.io/badge/Google_Gemini-Function_Calling-8b5cf6?style=for-the-badge&logo=google)](https://ai.google.dev)

Aplicación Web Progresiva (**PWA instalable en Android, iOS y PC**) diseñada para automatizar la operación financiera, productiva y comercial de negocios gastronómicos y reposterías.

🔗 **Aplicación en producción:** [https://dulce-samantha-app.vercel.app](https://dulce-samantha-app.vercel.app)

---

## 🎯 Problema que Resuelve

Muchos emprendimientos y comercios llevan el control de pedidos, abonos, costos de recetas, compras e inflación multimoneda (USD / Bolívares) en cuadernos o hojas sueltas, perdiendo visibilidad sobre su margen real de ganancia. **Dulce Samantha** centraliza toda la operación en tiempo real en la nube (con respaldo offline) e incorpora un **Agente Operativo con Inteligencia Artificial y Control por Voz** capaz de registrar operaciones y consultar métricas mediante lenguaje natural.

---

## ✨ Funcionalidades Clave

- **Agente Operativo con IA (Google Gemini API + Function Calling + Voz):** Asistente integrado mediante Vercel Serverless Functions (`/api/gemini`) que ejecuta acciones reales sobre el sistema (registrar encargos, consultar deudas, calcular costos) sin exponer claves de API en el navegador.
- **Costeo Exacto de Recetas e Insumos:** Cálculo automático de costo unitario, merma, mano de obra y precio sugerido de venta con márgenes dinámicos.
- **Gestión de Encargos, Abonos y Comprobantes:** Seguimiento de estados de producción, pagos parciales multimoneda, generación de recibos visuales en imagen (`html-to-image`) y envío directo de recordatorios por **WhatsApp**.
- **Multimoneda en Tiempo Real:** Sincronización y conversión automática con tasas de referencia (USD / VES) para proteger márgenes frente a variaciones cambiarias.
- **Exportación Ejecutiva a Excel y PDF:** Generación instantánea de reportes contables en `.xlsx` (`ExcelJS` / `SheetJS`), estados financieros en PDF (`jsPDF` + `AutoTable`) y manual operativo integrado.
- **Dashboard Analítico Interactivo:** Gráficos de ingresos, gastos, utilidad neta y productos más rentables con `Recharts` y animaciones fluidas con `Framer Motion`.
- **Arquitectura PWA Instalable:** Funciona como aplicación nativa en móviles y escritorio con `vite-plugin-pwa`, más modo demostración local automático si no se configura base de datos externa.

---

## 🛠️ Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend & UI** | React 19, TypeScript, Vite 6, Tailwind CSS 4, Framer Motion, Lucide Icons, Recharts |
| **Backend & Base de Datos** | Supabase (PostgreSQL, Row Level Security, Auth), Vercel Serverless Functions (`/api/gemini`) |
| **Inteligencia Artificial** | Google Gemini API (`gemini-flash` con Function Calling + Web Speech API) |
| **Reportes y Documentos** | ExcelJS, SheetJS (`xlsx`), jsPDF, jsPDF-AutoTable, html-to-image |
| **Infraestructura & PWA** | Vercel CI/CD, Service Workers (`vite-plugin-pwa`) |

---

## 🚀 Instalación y Ejecución Local

1. **Clonar el repositorio e instalar dependencias:**
   ```bash
   git clone https://github.com/ronnylopez25/dulce-samantha-app.git
   cd dulce-samantha-app
   npm install
   ```

2. **Configurar variables de entorno:**
   Copia `.env.example` a `.env` y agrega las credenciales públicas de tu proyecto Supabase (el esquema completo se encuentra en `supabase_schema.sql`). La clave `GEMINI_API_KEY` se configura exclusivamente en el entorno del servidor (Vercel).
   ```bash
   cp .env.example .env
   ```

3. **Iniciar entorno de desarrollo:**
   ```bash
   npm run dev
   ```

---

## 👨‍💻 Autor

**Ronny López** — Desarrollador Web Full-Stack, PWAs y Aplicaciones Android  
- GitHub: [@ronnylopez25](https://github.com/ronnylopez25)  
- Contacto directo (WhatsApp): [+58 414-2047037](https://wa.me/584142047037)
