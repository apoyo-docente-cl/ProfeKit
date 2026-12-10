> **¿Quieres subir el proyecto a GitHub y verlo en Internet?** Comienza por [GUIA_GITHUB_Y_CLOUDFLARE.md](GUIA_GITHUB_Y_CLOUDFLARE.md). Esta copia contiene el proyecto completo, pruebas y un flujo automático de verificación en GitHub Actions. **Nunca publiques credenciales** ni uses GitHub Pages como sustituto del servidor Gemini.

# DocenteKit 2.0 — proyecto para publicación con seguridad reforzada

**Incluye:** Asistente de Evaluación (v7.15), Salagrama (v4.1) y portal compartido. Se han utilizado los módulos de la v1.3 reforzada como base; no se ha creado una aplicación distinta desde cero. Incluye interfaz unificada y botones de aporte voluntario PayPal azules.

> **Atención:** esta entrega es un **proyecto de código preparado para construir y desplegar**, NO un HTML autónomo listo para enviar por correo. Para que Gemini permanezca protegido, el sitio debe ejecutarse en un alojamiento con backend. No publiques el proyecto sin completar los pasos de compilación, pruebas y despliegue.

## 1. Cambios realizados

| Riesgo anterior | Tratamiento en esta versión |
| --- | --- |
| Clave real de Gemini accesible en el navegador | `worker/index.js` conserva la clave exclusivamente como secreto del servidor. La interfaz solo pide un **código de acceso a la función IA** (no es la clave de Gemini). |
| Solicitudes sin límites presupuestarios | Contador global **atómico** basado en Cloudflare Durable Objects: máximo 12 solicitudes/día por IP y 600 solicitudes/mes totales por defecto. Ambos son configurables en `wrangler.jsonc`. |
| Babel compila React en el navegador | `scripts/build.cjs` transpila el código JSX con TypeScript al construir el proyecto. **Babel ya no se carga en los navegadores.** |
| Tailwind CDN y otras bibliotecas dispersas | CSS construido anticipadamente y librerías de la instalación npm copiadas a `dist/assets/vendor/`. **Sin dependencia de CDN para las bibliotecas de la aplicación al navegar.** PayPal continúa usando su SDK oficial. |
| HTML con `onclick` en Salagrama | Sustituido por atributos `data-dk-*` y manejador de eventos con **lista de métodos permitidos**, sin `eval` ni `new Function`. |
| Políticas CSP laxas en un HTML | CSP estricta para scripts y atributos, HSTS, `frame-ancestors`, `Referrer-Policy`, `X-Content-Type-Options`, `Permissions-Policy`, COOP y política de caché en las respuestas HTTP. |
| Bibliotecas de PDF, hojas de cálculo y exportación desactualizadas | Configuración para **PDF.js 4.2.67**, **jsPDF 4.2.1**, **SheetJS 0.20.3 desde el canal oficial del proveedor**. Requieren pruebas reales de compatibilidad antes de publicar. |
| Clases y nombres de estudiante en reportes/SVG | Se conservan las defensas de sanitización de la v1.3 y los límites de importación; el servidor rechaza contenidos no textuales en la API de IA. |
| `iframe srcdoc` grande | Los módulos son rutas separadas (`/evaluacion/`, `/salagrama/`), con código y estilos separados. **No son orígenes distintos**: ver limitaciones. |

## 2. Requisitos

- Node.js 20 o superior, npm y una terminal.
- Una cuenta de Cloudflare con Workers habilitados (puede haber costos o límites según el plan).
- Una clave de Gemini obtenida desde tu cuenta de Google AI Studio para configurar en Cloudflare.
- Un código largo, aleatorio y distinto para autorizar el uso de IA entre tus docentes (ejemplo conceptual; **no uses un código de ejemplo**).
- Una clave aleatoria adicional `QUOTA_SALT` para pseudonimizar identificadores de consumo.

## 3. Instalación y compilación

Descomprime el ZIP y abre una terminal **dentro de su carpeta**:

```bash
npm install
npm run build
npm run test:static
npm audit --omit=dev --audit-level=high
```

**Importante:** `npm install` descarga el archivo oficial de SheetJS 0.20.3 del CDN de SheetJS **durante la construcción**, no durante la navegación del profesor. Si ese servicio está indisponible, npm no podrá completar la instalación. No lo reemplaces por `xlsx@0.18.5`: contiene vulnerabilidades conocidas.

Una instalación correcta creará `node_modules`, generará un `package-lock.json` (consérvalo y revísalo) y completará los **8/8 tests de seguridad estática**, entre otras verificaciones. El proceso `npm run build` se detiene con error si falta alguna biblioteca local: no realiza una sustitución silenciosa por recursos CDN.

La carpeta `dist/` contiene los archivos estáticos listos para ser servidos por Cloudflare, **solo después** de que termine correctamente el paso anterior.

## 4. Configurar Gemini sin exponer la clave

Inicia sesión en tu cuenta de Cloudflare:

```bash
npx wrangler login
```

Registra los secretos en el servicio —se pedirán de forma privada en la terminal—:

```bash
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put AI_ACCESS_CODE
npx wrangler secret put QUOTA_SALT
```

**No pegues sus valores en HTML, JavaScript, GitHub, comentarios o conversaciones públicas.** No los pongas en `wrangler.jsonc`. `AI_ACCESS_CODE` es un código de acceso docente, no una clave de Google; quien lo conozca podrá consumir la cuota, por lo que debe distribuirse con cuidado, rotarse si se filtra y no utilizarse como reemplazo de cuentas individuales.

Para pruebas locales, puedes copiar `.dev.vars.example` como `.dev.vars` y reemplazar los valores de ejemplo. `.dev.vars` está ignorado por Git. **Nunca publiques ese archivo.**

## 5. Ejecutar y publicar

Para probar el proyecto localmente (puede requerir credenciales y recursos de Cloudflare):

```bash
npm run dev
```

Para publicarlo:

```bash
npm run deploy
```

Wrangler mostrará la URL de la aplicación desplegada. **Se requiere conexión a Internet y acceso a Cloudflare para completar estos comandos**. No se ha realizado el despliegue en esta entrega.

Puedes configurar un dominio propio en Cloudflare. Los encabezados HTTPS y CSP se envían desde el Worker; no se establecen mediante etiquetas HTML.

## 6. Uso de la generación con IA

En el Asistente de Evaluación, introduce en el panel lateral el **código de acceso IA** configurado como secreto `AI_ACCESS_CODE`. Ese código se mantiene solo durante la sesión abierta. La petición se envía a `/api/gemini`; únicamente el Worker envía la clave de Google a Google.

La configuración predeterminada establece:

- Hasta **12 solicitudes al día por IP**.
- Hasta **600 solicitudes mensuales globales**, compartidas por todos los usuarios.
- Máximo **16.000 tokens de salida solicitados** por petición, y validación de entrada.

Estos límites controlan **número de llamadas**, no equivalen a un presupuesto exacto en pesos o dólares. Debes configurar alertas y límites de gasto en Google/Cloudflare y supervisar la facturación.

## 7. Privacidad y consideraciones escolares

- No envíes nombres completos, RUT, diagnósticos, direcciones ni datos de contacto de estudiantes a Gemini. El texto que escribas en una solicitud de IA se envía al proveedor de IA para procesarlo.
- El autoguardado del Asistente permanece desactivado por defecto en instalaciones nuevas; si el docente lo habilita, los borradores pueden almacenarse en el navegador. Los borradores anteriores no se eliminan automáticamente.
- En Salagrama los proyectos pueden exportarse al dispositivo del profesor. Evita compartir archivos JSON, planillas, PDFs o imágenes que contengan listas de estudiantes sin autorización.
- Esta entrega no dispone de cuentas individuales ni cifrado de datos persistidos en el navegador. Para tratamiento de información sensible o acceso multiusuario, incorpora autenticación e infraestructura de protección de datos adecuados antes del uso masivo.

## 8. Pruebas obligatorias antes de anunciar el sitio

1. Probar las cinco modalidades del Asistente de Evaluación, generación de contenido IA, selección y PDF PAES con PDFs oficiales y con archivos importados, descarga PDF/JPG/Excel y el borrador.
2. Probar en Salagrama: añadir/eliminar estudiantes, arrastrar, bloqueos y restricciones, aleatorización, vista de profesor/estudiante, importación/exportación Excel y descarga PDF/PNG.
3. Comprobar el botón PayPal en entorno de prueba y **luego** en producción; nunca reutilizar secret keys de PayPal.
4. Verificar el encabezado CSP y HSTS desde la URL HTTPS real y comprobar que la consola del navegador no contenga bloqueos inesperados.
5. Comprobar que una clave de Google **nunca** aparezca en las herramientas de desarrollo del navegador ni en el código fuente entregado a docentes.
6. Revisar el `npm audit`, guardar un lockfile, actualizar bibliotecas con parches, revisar licencias y activar supervisión de costos.
7. Obtener autorización sobre el tratamiento de datos de estudiantes cuando corresponda y publicar una política de privacidad específica para el sitio.
8. Probar límites de IA con códigos inválidos, desde otro origen y tras superar cuotas.

## 9. Limitaciones y riesgos que siguen requiriendo intervención

- El ZIP incluye el código de construcción, pero **en este entorno no fue posible descargar los paquetes de npm**. Por ello no se probaron todas las versiones actualizadas de bibliotecas con operaciones reales ni se generó un build completamente autosuficiente. Ejecuta `npm install && npm run build` en una máquina conectada a Internet y valida compatibilidad.
- Las rutas `/evaluacion/` y `/salagrama/` siguen compartiendo el origen web. Para aislar verdaderamente los módulos sería necesario publicarlos en **subdominios separados** y diseñar permisos/postMessage/CORS entre ellos. El aislamiento de CSS y JS actual no es una frontera de seguridad.
- El código de acceso compartido a IA **no constituye autenticación individual**. Para publicar a gran escala, protege el acceso con Cloudflare Access, un proveedor de identidad o un mecanismo antiabuso individual con Turnstile y controles de cuenta; conserva las cuotas del servidor.
- Los controles de tamaño no garantizan que todos los archivos maliciosos o PDFs complejos sean inocuos. Se han actualizado las dependencias y deshabilitado funciones de evaluación en PDF.js, pero una auditoría externa y pruebas con entradas maliciosas siguen siendo aconsejables.
- Los módulos conservan un sistema opcional de almacenamiento local no cifrado. Evita datos confidenciales y no uses computadores compartidos sin borrar la sesión y los borradores.
- No se realizó ninguna transacción real con PayPal ni se desplegó en una URL HTTPS externa durante esta entrega.

## 10. Estructura de carpetas

```text
DocenteKit_Produccion_v2/
├── package.json             # Dependencias fijadas
├── wrangler.jsonc           # Servicio Cloudflare + cuotas Durable Object
├── worker/index.js          # API protegida y cabeceras de seguridad
├── source/                  # HTML original y adaptaciones listas para compilar
├── scripts/build.cjs        # Compilación JSX/CSS y copia local de bibliotecas
├── scripts/sala-delegacion.js
├── tests/security.mjs       # Ocho pruebas automatizadas de seguridad
├── dist/                    # Precompilación de prueba, sin bibliotecas npm aún
└── .dev.vars.example        # Plantilla; no incluye credenciales
```

**Recomendación:** no sustituyas inmediatamente tu v1.3 para los docentes. Trabaja con esta versión 2.0 en un ambiente de pruebas hasta terminar la lista de verificación.
