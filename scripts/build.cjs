/**
 * Construye los tres documentos de DocenteKit, CSS estático y dependencias locales.
 * Requiere npm install. No descarga recursos en tiempo de ejecución ni expone Gemini.
 */
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const src=path.join(root,'source');
const dist=path.join(root,'dist');
const assets=path.join(dist,'assets');
const vendor=path.join(assets,'vendor');
const ts=require('typescript');
const tailwind=require('tailwindcss');
const ensure=(p)=>fs.mkdirSync(p,{recursive:true});
const put=(p,s)=>{ensure(path.dirname(p));fs.writeFileSync(p,s)};
const load=(n)=>fs.readFileSync(path.join(src,n),'utf8');
fs.rmSync(dist,{recursive:true,force:true});ensure(vendor);
const candidates=new Set();
const collect=(input)=>{
  const rex=/(?:\bclass(?:Name)?\s*=\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`))|(?:\b(?:bg|text|border|hover|focus|md|sm|lg|xl|2xl|disabled|group|from|to|via|font|ring|shadow|grid|flex|w|h|p|m|px|py|mx|my|opacity|translate|rotate|scale|rounded|space|gap|leading|tracking)[\w:[\]\/%.#(),-]*)/g;
  for(const match of input.matchAll(rex)){
    const token=(match[1]??match[2]??match[3]??match[0]);
    for(const part of token.split(/\s+/)){
      const val=part.replace(/["'`;{}>]+$/g,'').replace(/^["'`;{]+/,'');
      if(val.length>1&&val.length<110&&!/[${}<>]/.test(val))candidates.add(val);
    }
  }
  // Widen to quoted fragments inside JSX interpolations and template strings.
  for(const m of input.matchAll(/\b(?:bg|text|border|from|to|via|hover|focus|rounded|shadow|font|p|px|py|m|mx|my|w|h|grid|flex|gap|items|justify|ring|opacity|group|disabled|md|sm|lg|xl|2xl)-[A-Za-z0-9_:/\[\]%.#-]+/g))candidates.add(m[0]);
};
const takeStyles=(doc,name)=>{
 const chunks=[];
 doc=doc.replace(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/g,(_,css)=>{chunks.push(css);return '';});
 put(path.join(assets,name+'-custom.css'),chunks.join('\n'));
 return doc.replace(/<\/head>/,`<link rel="stylesheet" href="/assets/${name}-tailwind.css"><link rel="stylesheet" href="/assets/${name}-custom.css">\n</head>`);
};
const stripCSP=(doc)=>doc.replace(/<meta\s+http-equiv="Content-Security-Policy"[^>]*>\s*/i,'');
const libs={
 'https://unpkg.com/react@18/umd/react.production.min.js':'react.production.min.js',
 'https://unpkg.com/react-dom@18/umd/react-dom.production.min.js':'react-dom.production.min.js',
 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js':'xlsx.full.min.js',
 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js':'html2canvas.min.js',
 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js':'jspdf.umd.min.js',
 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js':'pdf.min.mjs',
 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js':'pdf.worker.min.mjs',
 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js':'pdf.min.mjs',
 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js':'pdf.min.mjs',
 'https://unpkg.com/lucide@0.468.0/dist/umd/lucide.min.js':'lucide.min.js',
 'https://cdn.sheetjs.com/xlsx-0.20.0/package/dist/xlsx.full.min.js':'xlsx.full.min.js'
};
const rewriteVendor=doc=>{
 for(const [old,local] of Object.entries(libs))doc=doc.replaceAll(old,'/assets/vendor/'+local);
 return doc;
};
const externalize=(doc,prefix)=>{
 let index=0;
 doc=doc.replace(/<script(\s[^>]*?)?>([\s\S]*?)<\/script>/g,(full,attrs='',js)=>{
   if(/\bsrc\s*=/.test(attrs))return full;
   if(!js.trim())return full;
   const isJSX=/type\s*=\s*['"]text\/babel['"]/.test(attrs);
   const isModule=/type\s*=\s*['"]module['"]/.test(attrs);
   const name=`${prefix}-${index++}.js`;
   if(isJSX){
      const result=ts.transpileModule(js,{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.None},reportDiagnostics:true,fileName:name+'.jsx'});
      const errors=result.diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error)||[];
      if(errors.length)throw Error('JSX build '+name+': '+errors.map(e=>e.messageText).join('; '));
      put(path.join(assets,name),result.outputText);
   } else put(path.join(assets,name),js);
   return `<script${isModule?' type="module"':' defer'} src="/assets/${name}"></script>`;
 });
 return doc;
};

let evalDoc=load('evaluacion.html');
evalDoc=rewriteVendor(stripCSP(evalDoc));
evalDoc=evalDoc.replace(/<script\s+src="https:\/\/cdn\.tailwindcss\.com"><\/script>/g,'');
evalDoc=evalDoc.replace(/<script\s+src="https:\/\/unpkg\.com\/@babel\/standalone\/babel\.min\.js"><\/script>/g,'');
// PDF.js v4 is an ES module. Bootstrap it before it is used by the PAES PDF parser.
evalDoc=evalDoc.replace(/<script[^>]+src="\/assets\/vendor\/pdf\.min\.mjs"[^>]*><\/script>/g,'');
evalDoc=evalDoc.replace(/<\/head>/,'<script type="module" src="/assets/pdf-loader.mjs"></script>\n</head>');
collect(evalDoc);evalDoc=takeStyles(evalDoc,'eval');evalDoc=externalize(evalDoc,'eval');
put(path.join(dist,'evaluacion','index.html'),evalDoc);
let salaDoc=load('salagrama.html');
salaDoc=rewriteVendor(stripCSP(salaDoc));
salaDoc=salaDoc.replace(/<script\s+src="https:\/\/cdn\.tailwindcss\.com"><\/script>/g,'');
// Transform inline event handlers used in Salagrama's original dynamic templates.
for(const type of ['onclick','onchange','oninput','onsubmit','ondragstart','ondrop','ondragover','onkeydown']){
  salaDoc=salaDoc.replace(new RegExp('\\b'+type+'=', 'g'),'data-dk-'+type.slice(2)+'=');
}
// Add delegation script before UI initialization, preserving dynamic interactions without inline event execution.
salaDoc=salaDoc.replace(/<\/head>/,'<script defer src="/assets/sala-delegacion.js"></script>\n</head>');
collect(salaDoc);salaDoc=takeStyles(salaDoc,'sala');salaDoc=externalize(salaDoc,'sala');
put(path.join(dist,'salagrama','index.html'),salaDoc);
fs.copyFileSync(path.join(__dirname,'sala-delegacion.js'),path.join(assets,'sala-delegacion.js'));
put(path.join(assets,'pdf-loader.mjs'), `import * as lib from './vendor/pdf.min.mjs';\nwindow.pdfjsLib = lib;\nif (lib.GlobalWorkerOptions) lib.GlobalWorkerOptions.workerSrc='/assets/vendor/pdf.worker.min.mjs';\n`);
let portal=load('portal.html');
collect(portal);portal=takeStyles(portal,'portal');portal=externalize(portal,'portal');
put(path.join(dist,'index.html'),portal);

(async()=>{
 const rootTw=path.dirname(require.resolve('tailwindcss/package.json'));
 const css=fs.readFileSync(path.join(rootTw,'index.css'),'utf8');
 const tw=await tailwind.compile(css,{base:rootTw,loadStylesheet:async (id,basedir)=>{
   const filename=path.resolve(basedir||rootTw,id);
   return {content:fs.readFileSync(filename,'utf8'),base:path.dirname(filename)};
 }});
 const sheet=tw.build([...candidates]);
 for(const part of ['eval','sala','portal']) put(path.join(assets,part+'-tailwind.css'),sheet);
 // The vendor assets are distributed locally. If installation was omitted, fail closed rather than falling back to CDNs.
 const needed=[
  ['react/umd/react.production.min.js','react.production.min.js'],
  ['react-dom/umd/react-dom.production.min.js','react-dom.production.min.js'],
  ['xlsx/dist/xlsx.full.min.js','xlsx.full.min.js'],
  ['html2canvas/dist/html2canvas.min.js','html2canvas.min.js'],
  ['jspdf/dist/jspdf.umd.min.js','jspdf.umd.min.js'],
  ['pdfjs-dist/build/pdf.min.mjs','pdf.min.mjs'],
  ['pdfjs-dist/build/pdf.worker.min.mjs','pdf.worker.min.mjs'],
  ['lucide/dist/umd/lucide.min.js','lucide.min.js']
 ];
 const missing=[];
 for(const [modulePath,name] of needed){
   let filename;
   try{filename=require.resolve(modulePath,{paths:[root]});}
   catch(e){
     // Node's package "exports" may forbid require.resolve of bundled UMD files
     // even though the files exist on disk (React 18/react-dom 18).
     try {
       const packageName=modulePath.startsWith('@')
         ? modulePath.split('/').slice(0,2).join('/')
         : modulePath.split('/')[0];
       const packageRoot=path.dirname(require.resolve(packageName+'/package.json',{paths:[root]}));
       const relative=modulePath.slice(packageName.length+1);
       const candidate=path.join(packageRoot,relative);
       if(!fs.existsSync(candidate))throw new Error('Vendor file not found');
       filename=candidate;
     } catch {missing.push(modulePath);continue;}
   }
   fs.copyFileSync(filename,path.join(vendor,name));
 }
 console.log(`DocenteKit build: ${candidates.size} class candidates, CSS ${Math.round(sheet.length/1024)} KiB, ${needed.length-missing.length}/${needed.length} libraries locally bundled`);
 if(missing.length){console.error('Missing vendor libraries: '+missing.join(', ')+'\nRun npm install && npm run build before deployment.');process.exitCode=1;}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
