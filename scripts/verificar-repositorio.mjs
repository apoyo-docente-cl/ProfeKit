/**
 * Revisión previa a subir DocenteKit a GitHub. No sustituye un escáner profesional.
 * Revisa solo los archivos relevantes del proyecto y permite las plantillas .example.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const forbidden=['.dev.vars','.env','id_rsa','id_ed25519'];
const errors=[];
for(const name of forbidden) if(existsSync(path.join(root,name))) errors.push(`No subas ${name}`);
function walk(dir){
  if(!existsSync(dir))return;
  for(const item of readdirSync(dir)){
    const f=path.join(dir,item), rel=path.relative(root,f);
    if(statSync(f).isDirectory()){ if(!['node_modules','dist','.git','.wrangler'].includes(item))walk(f);continue; }
    if(!/\.(?:js|cjs|mjs|html|jsonc|json)$/.test(item))continue;
    if(item.endsWith('.example'))continue;
    const text=readFileSync(f,'utf8');
    if(/AIza[\w-]{30,}/.test(text))errors.push(`${rel}: posible clave de Google`);
    if(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text))errors.push(`${rel}: clave privada`);
    if(/\b(?:sk_live|rk_live)_[A-Za-z0-9]{16,}/.test(text))errors.push(`${rel}: posible secreto de pagos`);
  }
}
for(const dir of ['source','worker','scripts'])walk(path.join(root,dir));
if(errors.length){ console.error('NO PUBLICAR:\n'+errors.map(x=>' - '+x).join('\n'));process.exit(1); }
console.log('Revisión básica superada. Asegúrate de no publicar datos personales ni claves en archivos adicionales.');
