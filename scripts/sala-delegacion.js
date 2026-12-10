/* DocenteKit: sustitución de los antiguos handlers HTML (onclick, onchange, ...).
   No se utiliza eval, Function ni ejecución de cadenas. Solo métodos explícitamente aprobados.
   Con esto Salagrama puede funcionar con script-src-attr 'none'. */
(() => {
  'use strict';
  const allowed = new Set([
    'setTab','openExportModal','undo','redo','updateState','handleExportProject',
    'dismissWelcome','closeExportModal','startExport','closeRestrictionModal',
    'setRestrictionSearchTerm','setRestriction','updateStudentMaxRow','cancelDeleteAll',
    'confirmDeleteAllStudents','closeEditNameModal','toggleColAisle',
    'toggleRowAisle','toggleDeskVisibility','selectSeat','handleUnassignStudent',
    'toggleLockStudent','applyAutoAisles','hideEmptyDesks','showAllDesks','setSearchTerm',
    'handleRandomize','selectBench','handleDeleteAll','handleDownloadTemplate',
    'openEditNameModal','openRestrictionModal','openLimitModal','handleRemoveStudent',
    'handleImportProject','setCols','setAisleFreq','setMaxAisles','setGroupFormat',
    'toggleEditMode','handleFileUpload','setCourseName','setClassDate',
    'addPastedStudents','saveStudentName','handleAddStudent','handleDragStart',
    'handleDropOnSeat'
  ]);
  const parseValue = (raw, el, event) => {
    const v = raw.trim();
    if (v === 'this') return el;
    if (v === 'this.value') return el.value;
    if (v === 'this.checked') return el.checked;
    if (v === 'event') return event;
    if (v === 'null') return null;
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (/^-?\d+(?:\.\d+)?$/.test(v)) return Number(v);
    if (/^'(?:[^'\\]|\\.)*'$/.test(v) || /^"(?:[^"\\]|\\.)*"$/.test(v)) {
      if (v[0] === '"') return JSON.parse(v);
      // Student IDs and constant literals; decode escaped quote characters safely.
      return v.slice(1,-1).replace(/\\(['\\])/g,'$1');
    }
    if (/^\{[\s\S]*\}$/.test(v)) {
      const o={};
      // Only simple, fixed-name UI state properties are accepted.
      const props=v.slice(1,-1).split(',').filter(Boolean);
      if(props.length>8) throw Error('Too many state properties');
      for(const property of props){
        const m=property.match(/^\s*([A-Za-z][A-Za-z0-9]*)\s*:\s*(.*?)\s*$/s);
        if(!m||!['showGuide','showPaste','listSearch','limitStudent','showImageExportModal','editMode'].includes(m[1]))throw Error('Unapproved state property');
        o[m[1]]=parseValue(m[2],el,event);
      }
      return o;
    }
    throw Error('Unapproved event argument');
  };
  const splitArgs = text => {
    const result=[]; let quote='', depth=0,start=0,escape=false;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(escape){escape=false;continue;}
      if(c==='\\'&&quote){escape=true;continue;}
      if(quote){if(c===quote)quote='';continue;}
      if(c==='"'||c==="'"){quote=c;continue;}
      if(c==='{'||c==='['||c==='(')depth++;
      if(c==='}'||c===']'||c===')')depth--;
      if(c===','&&depth===0){result.push(text.slice(start,i));start=i+1;}
    }
    if(text.slice(start).trim())result.push(text.slice(start));
    return result;
  };
  const run = (code, el, event) => {
    let command=code.trim();
    if (!command) return;
    if (command === 'event.preventDefault()') {event.preventDefault();return;}
    if (command === 'window.openPayPalSupport()') {window.openPayPalSupport?.();return;}
    if (command === "document.getElementById('paypal-support-dialog').close()") {document.getElementById('paypal-support-dialog')?.close();return;}
    const match=command.match(/^App\.([A-Za-z][A-Za-z0-9]*)\(([\s\S]*)\)$/);
    if(!match||!allowed.has(match[1]))throw Error('Acción no permitida');
    const method=window.App?.[match[1]];
    if(typeof method!=='function')throw Error('Acción no disponible');
    method.apply(window.App,splitArgs(match[2]).map(arg=>parseValue(arg,el,event)));
  };
  const execute = (code,el,event) => {
    const text=code.trim();
    if(text.startsWith('if(!App.state.editMode) ')){
      if(!window.App?.state?.editMode)run(text.slice('if(!App.state.editMode) '.length),el,event);
      return;
    }
    if(text.startsWith("if(event.target===this&&(event.key==='Enter'||event.key===' '))")){
      if(event.target===el&&(event.key==='Enter'||event.key===' ')){
        event.preventDefault();
        const match=text.match(/App\.selectSeat\(('(?:[^'\\]|\\.)*')\)/);
        if(match)run('App.selectSeat('+match[1]+')',el,event);
      }
      return;
    }
    if(text.startsWith("if(event.key==='Enter')")){
      if(event.key==='Enter'){
        const match=text.match(/App\.selectBench\(('(?:[^'\\]|\\.)*')\)/);
        if(match)run('App.selectBench('+match[1]+')',el,event);
      }
      return;
    }
    for(const statement of text.split(';').filter(Boolean))run(statement,el,event);
  };
  for(const eventName of ['click','change','input','submit','dragstart','drop','dragover','keydown']){
    document.addEventListener(eventName, e=>{
      const el=e.target?.closest?.('[data-dk-'+eventName+']');
      if(!el) return;
      try{execute(el.getAttribute('data-dk-'+eventName),el,e);}
      catch(error){console.warn('DocenteKit: acción de Salagrama rechazada',error.message);}
    });
  }
})();
