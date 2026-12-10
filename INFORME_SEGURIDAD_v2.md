# DocenteKit 2.0 — informe de avance de riesgos residuales

**Fecha:** 26-11-2026. **Base:** auditoría técnica de DocenteKit v1.3 y módulos originales.

## Aplicado en código

1. **Clave Gemini exclusivamente del lado del servidor**: no hay clave Google en el cliente; envío por `x-goog-api-key` solo desde Worker a Google.
2. **Protección contra consumo descontrolado**: comprobación por código, validación de origen, límites por IP y globales atómicos mediante Durable Object. Rechaza peticiones si falta una clave o configuración.
3. **Compilación anticipada**: JSX transpila fuera del navegador, estilos Tailwind se generan previamente, se elimina la carga de Babel y Tailwind CDN.
4. **Dependencias bajo control**: self-host al construir; referencias de paquetes corregidos para SheetJS 0.20.3, pdfjs-dist 4.2.67, jsPDF 4.2.1. Versiones finales y comportamiento deben verificarse después de `npm install` y `npm audit`.
5. **Endurecimiento CSP**: no `unsafe-eval`, no inline handlers; Salagrama usa despachador de acciones permitido sin evaluación de cadenas.
6. **Cabeceras HTTP**: CSP, HSTS, frame-ancestors, Referrer-Policy, Permissions-Policy y controles de caché.
7. **Separación estructural de módulos**: no más iframes `srcdoc` ni HTML base64 integrado.
8. **PDF**: `isEvalSupported=false`, máximo 65 MB para carga local en el lector PAES y límite de 250 páginas en el procesamiento afectado.

## Comprobaciones efectuadas aquí

- Transpilación de la fuente React/JSX sin diagnósticos y análisis sintáctico de los scripts generados.
- Ocho pruebas unitarias/estáticas con Node pasan.
- Prueba en Chromium con **dependencia Lucide simulada**: Salagrama cargó, permitió añadir un estudiante, cambiar a la vista del plano y conservar el estado del módulo sin errores JS.
- Revisión estática del HTML: no dependencias CDN de React/Babel/Tailwind en la página publicada, ni claves Google en el HTML/JS generados.

## No verificado ni cerrado completamente

- **Bloqueador para producción:** `npm install` y compatibilidad real de las bibliotecas actualizadas; el entorno de compilación utilizado no permitió acceder al registro de paquetes. El proyecto es instalable, no está desplegado ni probado de extremo a extremo.
- **Autenticación individual:** hay un código compartido de acceso a IA, no usuarios/cuentas. Para un servicio público con información sensible se necesita un sistema de identidad, términos, autorizaciones y procedimientos de recuperación.
- **Privacidad de estudiantes:** algunos datos pueden continuar almacenándose en `localStorage` cuando el docente lo habilita; falta un diseño de cifrado por cuenta, retención y borrado centralizado para usos sensibles.
- **Separación de orígenes:** los módulos independientes son rutas del mismo sitio, no subdominios aislados.
- **Auditoría de explotación real:** no se han efectuado pentest, análisis dinámico de archivos maliciosos, transacciones PayPal reales ni pruebas completas de todas las exportaciones.
- **CSP con PayPal:** su SDK externo debe verificarse en un dominio real bajo CSP antes de publicar.

## Dictamen

**Avance significativo, no certificación de seguridad de producción.** La primera publicación debe ser una prueba privada, con el presupuesto IA limitado, sin datos personales de estudiantes, y con las verificaciones anteriores terminadas.
