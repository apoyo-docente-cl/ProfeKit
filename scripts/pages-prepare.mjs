/**
 * Prepara el sitio compilado para GitHub Pages.
 * GitHub Pages sirve repositorios bajo /<repositorio>/, no bajo /.
 * No altera source/ ni la compilación de Cloudflare Workers.
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','dist');
const base=(process.env.DK_PAGES_BASE||'/ProfeKit').replace(/\/+$/,'');
if (!/^\/[A-Za-z0-9._-]+$/.test(base)) throw Error('DK_PAGES_BASE no es una ruta válida');
const proxy=(process.env.DK_PUBLIC_AI_PROXY_URL||'').trim();
if(proxy){
 const u=new URL(proxy);
 if(u.protocol!=='https:'||u.username||u.password||u.hash||!u.pathname.endsWith('/api/gemini'))throw Error('DK_PUBLIC_AI_PROXY_URL debe ser URL HTTPS de /api/gemini');
}
let changed=0;
function patch(filename){
 const ext=path.extname(filename).toLowerCase();
 if(!['.html','.js','.mjs','.css'].includes(ext))return;
 let code=readFileSync(filename,'utf8'),before=code;
 code=code.replace(/(["'\x60(])\/(assets|evaluacion|salagrama)\//g,(_m,lead,area)=>lead+base+'/'+area+'/');
 code=code.replace(/((?:href|src|action)\s*=\s*["'])\/(["'])/g,(_m,head,quote)=>head+base+'/'+quote);
 code=code.replace(/url\(\s*\/(assets|evaluacion|salagrama)\//g,(_m,area)=>'url('+base+'/'+area+'/');
 if(proxy&&ext==='.js')code=code.replaceAll("'/api/gemini'",JSON.stringify(proxy));
 if(code!==before){writeFileSync(filename,code);changed++;}
}
function walk(dir){
 for(const entry of readdirSync(dir)){
  const file=path.join(dir,entry);
  if(statSync(file).isDirectory())walk(file);else patch(file);
 }
}
walk(root);
const portal=readdirSync(path.join(root,'assets')).filter(name=>/^portal-\d+\.js$/.test(name)).map(name=>readFileSync(path.join(root,'assets',name),'utf8')).join('\n');
if(!portal.includes(base+'/evaluacion/')||!portal.includes(base+'/salagrama/'))throw Error('No se pudieron configurar rutas de los módulos');
const index=readFileSync(path.join(root,'index.html'),'utf8');
if(!index.includes(base+'/assets/'))throw Error('No se pudieron configurar recursos del portal');
console.log('GitHub Pages preparado para '+base+'/; '+changed+' archivos adaptados.');
if(!proxy)console.log('Aviso: Gemini requiere conectar un backend HTTPS; GitHub Pages solo aloja archivos estáticos.');
