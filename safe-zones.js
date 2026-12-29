(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.ktxSafeZones=api;})(typeof window==='object'?window:null,function(){
  'use strict';
  const origin='https://www.photopea.com',name='Safe Zones';
  const settings=Object.freeze({name,red:'FF5263',green:'64E6A1',riskOpacity:30,borderOpacity:85});
  // A deliberately conservative working reserve, NOT an official YouTube specification.
  // Timestamp text has a fixed display size; its relative footprint varies with view/duration.
  function geometry(w,h,mode){
    if(!['youtube','margins','both'].includes(mode))throw Error('INVALID_MODE');
    if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<4||h<4)throw Error('INVALID_SIZE');
    const mx=Math.max(1,Math.round(w*.05)),my=Math.max(1,Math.round(h*.05));
    const x=Math.round(w*.70),y=Math.round(h*.80),t=Math.max(1,Math.round(Math.min(w,h)/360));
    const red=[],green=[];
    if(mode!=='youtube')red.push([0,0,w,my],[0,h-my,w,h],[0,my,mx,h-my],[w-mx,my,w,h-my]);
    if(mode==='youtube')red.push([x,y,w,h]);
    if(mode==='both'&&x<w-mx&&y<h-my)red.push([x,y,w-mx,h-my]);
    // In BOTH, notch the green outline around the timestamp reserve: never mark red as safe.
    if(mode!=='youtube'){
      const right=w-mx,bottom=h-my;
      green.push([mx,my,right,Math.min(bottom,my+t)],[mx,my,Math.min(right,mx+t),bottom]);
      if(mode==='margins')green.push([Math.max(mx,right-t),my,right,bottom],[mx,Math.max(my,bottom-t),right,bottom]);
      else green.push([Math.max(mx,right-t),my,right,y],[mx,Math.max(my,bottom-t),x,bottom],[x,y,Math.min(right,x+t),bottom],[x,y,right,Math.min(bottom,y+t)]);
    }
    return {width:w,height:h,mode,margin:[mx,my],youtube:[x,y,w,h],red:red.filter(r=>r[2]>r[0]&&r[3]>r[1]),green:green.filter(r=>r[2]>r[0]&&r[3]>r[1])};
  }
  // Keep this self-contained for Photopea. Script-authored throws are unreliable there.
  function operate(command,a){
    function px(v){return Number(v.value==null?v:v.value);}
    function scan(d){var rows=[];function visit(ls,path){for(var i=0;i<ls.length;i++){var l=ls[i],next=path.concat([i]);rows.push({id:Number(l.id),name:String(l.name),pixel:l.typename==='ArtLayer'&&Number(l.kind)===LayerKind.NORMAL,path:next,visible:!!l.visible,locked:!!l.allLocked});if(l.typename==='LayerSet')visit(l.layers,next);}}visit(d.layers,[]);return rows;}
    function locate(d,id){var list=scan(d),path=null;for(var i=0;i<list.length;i++)if(list[i].id===id)path=list[i].path;if(!path)return null;var l=d.layers[path[0]];for(var i=1;i<path.length;i++)l=l.layers[path[i]];return l;}
    function find(source){var d=null,count=0;for(var i=0;i<app.documents.length;i++)if(String(app.documents[i].source)===source){d=app.documents[i];count++;}return count===1?d:null;}
    function restore(d,id){var l=locate(d,id);if(l)d.activeLayer=l;}
    function state(d){var modes=window.ktxSafeZonesModesV1?JSON.parse(window.ktxSafeZonesModesV1):[];var savedMode=null;var rows=scan(d),helpers=[],conflict=false;for(var i=0;i<rows.length;i++)if(rows[i].name===a.settings.name){if(rows[i].pixel)helpers.push(rows[i]);else conflict=true;}var active=false;for(var i=0;i<helpers.length;i++)if(helpers[i].visible)active=true;for(var i=0;i<modes.length;i++)for(var j=0;j<helpers.length;j++)if(modes[i].source===String(d.source)&&modes[i].id===helpers[j].id)savedMode=modes[i].mode;return {source:String(d.source),width:px(d.width),height:px(d.height),helpers:helpers,active:active,conflict:conflict,mode:savedMode};}
    if(command==='cleanupCopy'){
      for(var i=app.documents.length-1;i>=0;i--)if(String(app.documents[i].source)==='ktx-safe-zones:'+a.token)app.documents[i].close(SaveOptions.DONOTSAVECHANGES);
      var d=find(a.source);if(d)app.activeDocument=d;return {ok:true};
    }
    if(!app.documents.length)return {error:'Brak otwartego dokumentu.'};
    var doc=app.activeDocument;
    if(command==='copy'){
      if(String(doc.source)!==a.meta.source)return {error:'Dokument zmienił się podczas pobierania podglądu.'};
      doc.saveToOE('psd');return {source:String(doc.source),documents:app.documents.length,width:px(doc.width),height:px(doc.height)};
    }
    if(command==='cleanPng'){
      if(String(doc.source)!=='file'||px(doc.width)!==a.copy.width||px(doc.height)!==a.copy.height||app.documents.length!==a.copy.documents+1)return {error:'Nie potwierdzono kopii dokumentu do podglądu.'};
      doc.source='ktx-safe-zones:'+a.token;doc.name='Safe Zones — podgląd';
      var list=scan(doc);for(var i=0;i<list.length;i++)if(list[i].name===a.settings.name&&list[i].pixel){var l=locate(doc,list[i].id);l.visible=false;}
      doc.saveToOE('png');return {ok:true};
    }
    if(command==='rollback'){
      var d=find(a.source);if(d){app.activeDocument=d;var l=locate(d,a.id);if(l&&(l.name==='KTX SAFE '+a.token||l.name===a.settings.name)){l.allLocked=false;l.remove();}restore(d,a.activeId);}return {ok:true};
    }
    var current=state(doc);
    if(command==='inspect')return current;
    if(current.conflict)return {error:'Warstwa Safe Zones ma zmieniony typ. Zmień jej nazwę lub usuń ją ręcznie.'};
    if(command==='update'&&!current.active)return current;
    var hide=command==='toggle'&&current.active;
    if(command!=='toggle'&&command!=='update')return {error:'Nieprawidłowa operacja Safe Zones.'};
    var activeId=doc.activeLayer?Number(doc.activeLayer.id):null;
    if(hide){for(var i=0;i<current.helpers.length;i++){var old=locate(doc,current.helpers[i].id);old.allLocked=false;old.remove();}restore(doc,activeId);return state(doc);}
    if(a.geometry.width!==current.width||a.geometry.height!==current.height)return {error:'Zmieniono wymiary dokumentu. Spróbuj ponownie.'};
    var added=doc.artLayers.add(),id=Number(added.id);added.name='KTX SAFE '+a.token;
    app.echoToOE(a.progress+JSON.stringify({id:id,source:current.source,activeId:activeId}));
    if(Number(doc.layers[0].id)!==id)added.move(doc.layers[0],ElementPlacement.PLACEBEFORE);
    doc.activeLayer=locate(doc,id);
    function draw(rectangles,color,opacity){var ink=new SolidColor();ink.rgb.hexValue=color;for(var i=0;i<rectangles.length;i++){var r=rectangles[i];doc.selection.select([[r[0],r[1]],[r[2],r[1]],[r[2],r[3]],[r[0],r[3]]]);doc.selection.fill(ink,ColorBlendMode.NORMAL,opacity,false);}}
    draw(a.geometry.red,a.settings.red,a.settings.riskOpacity);draw(a.geometry.green,a.settings.green,a.settings.borderOpacity);doc.selection.deselect();
    added=locate(doc,id);doc.activeLayer=added;added.opacity=100;added.blendMode=BlendMode.NORMAL;added.allLocked=true;
    if(Number(doc.layers[0].id)!==id||!added.allLocked||Math.abs(Number(added.opacity)-100)>.4||String(added.blendMode)!==String(BlendMode.NORMAL))return {error:'Photopea nie potwierdziła właściwości Safe Zones.'};
    for(var i=0;i<current.helpers.length;i++){var old=locate(doc,current.helpers[i].id);old.allLocked=false;old.remove();}
    added=locate(doc,id);added.name=a.settings.name;restore(doc,activeId);var modes=window.ktxSafeZonesModesV1?JSON.parse(window.ktxSafeZonesModesV1):[];var live=[];for(var i=0;i<app.documents.length;i++)live.push(String(app.documents[i].source));for(var i=modes.length-1;i>=0;i--)if(modes[i].source===current.source||live.indexOf(modes[i].source)===-1)modes.splice(i,1);modes.push({source:current.source,id:id,mode:a.mode});window.ktxSafeZonesModesV1=JSON.stringify(modes);
    var result=state(doc);if(result.helpers.length!==1||result.helpers[0].id!==id)return {error:'Nie potwierdzono pojedynczej nakładki.'};result.mode=a.mode;return result;
  }
  let busy=false;
  function request(command,args={},binary=null){
    const marker='KTX_SAFE_ZONES|'+crypto.randomUUID()+'|',progress=marker+'CREATED|';
    return new Promise((resolve,reject)=>{
      let result,buffer,created=null;
      const timer=setTimeout(()=>finish(Error('Photopea nie potwierdziła Safe Zones ('+(command||'import')+').')),25000);
      function finish(error){clearTimeout(timer);removeEventListener('message',receive);if(error){error.created=created;reject(error);}else resolve({result,buffer,created});}
      function receive(e){if(e.source!==parent||e.origin!==origin)return;
        if(e.data instanceof ArrayBuffer)buffer=e.data;
        else if(typeof e.data==='string'&&e.data.startsWith(progress)){try{created=JSON.parse(e.data.slice(progress.length));}catch(_){finish(Error('Niepoprawne ID nakładki.'));}}
        else if(typeof e.data==='string'&&e.data.startsWith(marker)){try{result=JSON.parse(e.data.slice(marker.length));}catch(_){finish(Error('Niepoprawna odpowiedź Safe Zones.'));}}
        else if(e.data==='done'&&(binary||result!==undefined))finish(result?.error?Error(result.error):!binary&&!result?Error('Photopea przerwała operację Safe Zones.'):null);
      }
      addEventListener('message',receive);
      try{parent.postMessage(binary||operate.toString()+';var result=operate('+JSON.stringify(command)+','+JSON.stringify({...args,settings,progress})+');app.echoToOE('+JSON.stringify(marker)+'+JSON.stringify(result));',origin);}catch(e){finish(e);}
    });
  }
  async function exclusive(operation,borrow=false){
    const gate=window.ktxSaveToOEGate;
    if(parent===window)throw Error('Otwórz plugin jako panel Photopea.');
    if(busy||(!borrow&&(gate?.owner||document.getElementById('dot')?.classList.contains('busy')||window.folderizeBusy)))throw Error('Poczekaj na zakończenie operacji Photopea.');
    busy=true;const previous=window.postScript,queue=[];window.postScript=s=>queue.push(s);if(gate&&!borrow)gate.owner='safe-zones';
    try{return await operation();}finally{window.postScript=previous;if(!borrow&&gate?.owner==='safe-zones')gate.owner=null;busy=false;for(const s of queue)previous(s);}
  }
  // A passive state read must not take the global export/edit gate away from user actions.
  async function inspect(){if(parent===window)throw Error('Otwórz plugin jako panel Photopea.');if(busy||window.ktxSaveToOEGate?.owner||document.getElementById('dot')?.classList.contains('busy')||window.folderizeBusy)throw Error('Poczekaj na zakończenie operacji Photopea.');busy=true;try{return (await request('inspect')).result;}finally{busy=false;}}
  async function change(command,mode){return exclusive(async()=>{
    const before=(await request('inspect')).result;if(before.conflict)throw Error('Zmień nazwę warstwy Safe Zones o nieprawidłowym typie.');
    const token=crypto.randomUUID();
    try{return (await request(command,{token,mode,geometry:geometry(before.width,before.height,mode)})).result;}
    catch(error){if(error.created)await request('rollback',{...error.created,token}).catch(e=>{error.message+=' Sprzątanie: '+e.message;});throw error;}
  });}
  async function captureClean(meta){return exclusive(async()=>{
    const token=crypto.randomUUID();
    try{
      const copy=await request('copy',{meta});if(!copy.buffer||copy.buffer.byteLength>256*1024*1024)throw Error('Podgląd bez Safe Zones wymaga kopii PSD do 256 MB. Ukryj nakładkę przed podglądem tego dokumentu.');
      await request(null,{},copy.buffer);const output=await request('cleanPng',{token,copy:copy.result});if(!output.buffer)throw Error('Brak czystego PNG.');return output.buffer;
    }finally{await request('cleanupCopy',{token,source:meta.source});}
  },true);}
  return Object.freeze({name,settings,geometry,inspect,toggle:mode=>change('toggle',mode),update:mode=>change('update',mode),captureClean});
});
