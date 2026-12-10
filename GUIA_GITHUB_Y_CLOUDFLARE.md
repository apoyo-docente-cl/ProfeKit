# Publicar DocenteKit con GitHub y Cloudflare (guía para Mac)

> Esta es una **guía de instalación**, no un despliegue ya realizado. El repositorio almacena el código; Cloudflare sirve la página y protege Gemini. No utilices GitHub Pages para la versión 2.0 con IA segura.

## Paso 1 · Preparar el proyecto

1. Descomprime `DocenteKit_GitHub_Cloudflare_v2.1.zip`.
2. Abre la carpeta `DocenteKit_Produccion_v2`: contiene `source`, `worker`, `scripts`, `tests`, `wrangler.jsonc` y `package.json`.
3. No cargues el ZIP directamente como un único archivo dentro de GitHub: hay que subir **los archivos y carpetas del proyecto**.
4. No añadas archivos `.dev.vars`, `.env`, contraseñas, claves de Gemini, certificados ni listas reales de estudiantes al repositorio.
5. Aunque puedes publicar el código, para las primeras pruebas te recomiendo un **repositorio privado**.

## Paso 2 · Subir a GitHub sin utilizar Terminal (GitHub Desktop)

1. Crea una cuenta o inicia sesión en https://github.com/ .
2. Instala GitHub Desktop desde https://desktop.github.com/ e inicia sesión.
3. En GitHub Desktop, abre **File > New Repository**. Indica el nombre `docentekit`, elige una carpeta en tu Mac y pulsa **Create Repository**.
4. Desde Finder, abre la nueva carpeta del repositorio creada por GitHub Desktop. Copia dentro **el contenido** de `DocenteKit_Produccion_v2`, no la carpeta como subcarpeta. Incluye `.github`, `.gitignore` y `.gitattributes`; en Finder puedes mostrar archivos ocultos con **Comando + Mayúsculas + .**.
5. Vuelve a GitHub Desktop. Verás los archivos como cambios pendientes. Revisa que **NO** aparezcan `.dev.vars`, `.env`, ni archivos con secretos o información de estudiantes.
6. En el campo **Summary**, escribe `Primera versión de DocenteKit` y pulsa **Commit to main**.
7. Pulsa **Publish repository** y marca **Keep this code private**.
8. Revisa el resultado en https://github.com/ : la raíz del repositorio debe mostrar `package.json`, `wrangler.jsonc`, `source/`, `worker/`, `scripts/` y `.github/`.

> También puedes crear el repositorio desde https://github.com/new y subir los archivos con **Add file > Upload files**. GitHub Desktop es más seguro para conservar carpetas ocultas y futuras actualizaciones.

## Paso 3 · Verificar la compilación en GitHub

En tu repositorio abre la pestaña **Actions**. El flujo `Verificar DocenteKit` revisa la posible presencia de secretos, intenta instalar dependencias, compila el sitio y ejecuta las pruebas estáticas.

- ✅ Verde: el código pudo compilarse en GitHub y pasó esas pruebas.
- ❌ Rojo: **no publiques aún**. Abre la ejecución y revisa el primer error; puede deberse a una dependencia, cambios de API o incompatibilidad de código. Este proyecto proviene de una versión que no se pudo compilar integralmente durante su elaboración original.

Este control **no es una prueba funcional completa** ni una auditoría de producción. Para reproducciones exactas de instalaciones, ejecuta `npm install` en tu Mac y sube el `package-lock.json` generado (sin `node_modules`). Luego puedes sustituir `npm install` por `npm ci` en el flujo.

## Paso 4 · Conectar el repositorio a Cloudflare

1. Inicia sesión o crea una cuenta en https://dash.cloudflare.com/ .
2. Abre **Workers & Pages > Create application**.
3. Selecciona la opción **GitHub** para importar un repositorio a **Workers** (el nombre de la sección puede variar ligeramente).
4. Autoriza a Cloudflare a acceder **solo al repositorio `docentekit`**, cuando GitHub lo solicite.
5. Selecciona el repositorio y la rama de producción `main`.
6. Usa estos ajustes si Cloudflare pide los comandos:

   | Campo | Valor |
   | --- | --- |
   | Root directory | `/` (raíz del repositorio) |
   | Worker / project name | `docentekit` (igual que `wrangler.jsonc`) |
   | Production branch | `main` |
   | Build command | `npm run build && npm run test:static` |
   | Deploy command | `npx wrangler deploy` |

   Cloudflare instala dependencias automáticamente en muchos proyectos Node. Si el registro de compilación indica que no las instaló, configura el comando de construcción como `npm install && npm run build && npm run test:static`.
7. Selecciona **Save and Deploy**. Si la compilación falla, revisa el registro; no se debe reemplazar silenciosamente una biblioteca vulnerable por una versión antigua.
8. Cloudflare ofrecerá una URL de prueba del tipo `https://docentekit.<tu-subdominio>.workers.dev`. La dirección exacta solo aparece después del despliegue.

**Atención:** el despliegue puede crear un Durable Object para los límites de IA. Comprueba la disponibilidad y posibles costos en tu cuenta de Cloudflare antes de activar la aplicación.

## Paso 5 · Configurar los secretos de Gemini

Los tres valores deben introducirse en la configuración del **Worker de Cloudflare**, en su apartado de **Settings > Variables and Secrets** (o mediante `wrangler secret put`). No los pongas en GitHub ni en `wrangler.jsonc`:

- `GEMINI_API_KEY`: clave privada real de Google AI Studio.
- `AI_ACCESS_CODE`: código de acceso largo para quienes usen la función de IA; **no** es la clave de Google.
- `QUOTA_SALT`: cadena aleatoria larga y exclusiva para calcular identificadores de cuota.

Al agregar los secretos puede ser necesario desplegar una nueva versión del Worker. Revisa que estén activos y que Gemini funcione antes de compartir el enlace. Distribuye `AI_ACCESS_CODE` únicamente a personas autorizadas; actualmente es compartido, no representa una cuenta individual.

## Paso 6 · Verificar que funciona antes de compartir

- Abrir Inicio, Asistente de Evaluación y Salagrama en computador y celular.
- Probar agregar/eliminar criterios de rúbricas, exportación PDF/JPG/Excel y PAES con PDFs reales.
- Probar en Salagrama la vista profesor/estudiante, importación Excel, posición y exportación PDF/imagen.
- Comprobar que los botones azules de PayPal abran el destino correcto **sin hacer un cobro de prueba real no autorizado**.
- En Gemini, probar un código incorrecto, después uno correcto, comprobar límites y que **nunca aparezca la clave de Google** en el navegador.
- Revisar los encabezados de seguridad y el manejo privado de datos de estudiantes. Preparar política de privacidad y condiciones de uso antes de publicar a gran escala.
- Revisar facturación, cuota, licencias y dominio antes del lanzamiento.

## Paso 7 · Publicar actualizaciones

Cada vez que cambies una herramienta, edita el código fuente y confirma los cambios desde GitHub Desktop: **Commit to main > Push origin**. Cloudflare, al estar conectado con GitHub, reconstruirá y actualizará automáticamente el Worker. No necesitas cargar un HTML nuevo de forma manual.

## Errores frecuentes

- **GitHub Pages solo muestra el código o falla Gemini:** la v2.0 debe publicarse con Cloudflare Workers, no GitHub Pages.
- **`npm install` falla:** comprueba la disponibilidad de las dependencias (incluida SheetJS desde su canal oficial) y comparte solo el mensaje de error, nunca secretos.
- **La página carga sin estilos o algunas funciones no funcionan:** detén el despliegue y revisa los logs de `npm run build`, la consola y las pruebas de cada herramienta.
- **Gemini dice que falta configuración:** añade los 3 secretos del Worker; no los incluyas en archivos públicos.
- **Repo con subcarpeta accidental:** `package.json` y `wrangler.jsonc` deben quedar en la raíz, o debes ajustar Root directory en Cloudflare para apuntar a la subcarpeta.

## Documentación oficial

- GitHub Desktop: https://docs.github.com/en/desktop
- Cloudflare GitHub integration: https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/
- Cloudflare Workers Builds: https://developers.cloudflare.com/workers/ci-cd/builds/
- Secretos de Cloudflare: https://developers.cloudflare.com/workers/configuration/secrets/

**Estado:** Proyecto preparado para subir a GitHub. **No** está conectado a tu cuenta ni desplegado. La compilación real, integraciones y pruebas operativas continúan pendientes en el servicio conectado a Internet.
