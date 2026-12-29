(function(){
  'use strict';
  const origin='https://www.photopea.com';
  let busy=false;
  // Self-contained code interpreted by Photopea. No assumptions about UnitValue.as().
  // Photopea can ignore script-authored throws. Return explicit error records;
  // neither an untagged "done" nor a null native result proves successful execution.
  function native(command,a){
    function px(v){return Number(v.value==null?v:v.value);}
    function findDoc(source){var found=null,count=0;for(var i=0;i<app.documents.length;i++)if(String(app.documents[i].source)===source){found=app.documents[i];count++;}if(count!==1)return null;return found;}
    function walk(ls,parent,path,out){for(var i=0;i<ls.length;i++){var l=ls[i],group=l.typename==='LayerSet',b=l.bounds;out.push({id:Number(l.id),name:String(l.name),kind:Number(l.kind),group:group,parent:parent,path:path.concat([i]),visible:!!l.visible,grouped:!!l.grouped,bounds:[px(b[0]),px(b[1]),px(b[2]),px(b[3])]});if(group)walk(l.layers,Number(l.id),path.concat([i]),out);}}
    function rows(d){var out=[];walk(d.layers,null,[],out);return out;}
    function layer(d,id){function scan(ls){var hit=null;for(var i=0;i<ls.length;i++){if(Number(ls[i].id)===id)hit=ls[i];if(ls[i].typename==='LayerSet'){var sub=scan(ls[i].layers);if(sub)hit=sub;}}return hit;}var found=scan(d.layers);return found;}
    function signature(d){var list=rows(d),parts=[px(d.width),px(d.height),d.historyStates.length];for(var i=0;i<list.length;i++){var l=list[i];parts.push(l.id+':'+l.kind+':'+l.path.join('.')+':'+l.visible+':'+l.grouped+':'+l.bounds.join(','));}return parts.join('|');}
    function unchanged(state){var d=findDoc(state.source);if(!d)return null;var previous=app.activeDocument;app.activeDocument=d;var same=signature(d)===state.signature;app.activeDocument=previous;return same?d:null;}
    function restore(d,list){for(var i=0;i<list.length;i++){var l=layer(d,list[i].id);if(!l)return false;l.visible=list[i].visible;}return true;}
    if(command==='inspect'){
      if(!app.documents.length)return {error:'Brak otwartego dokumentu.'};
      var d=app.activeDocument;if(!d.layers.length||!d.activeLayer)return {error:'Brak warstwy do dopasowania kolorów.'};var list=rows(d),selected=[];
      function selectedLayers(ls){for(var i=0;i<ls.length;i++){if(ls[i].selected)selected.push(Number(ls[i].id));if(ls[i].typename==='LayerSet')selectedLayers(ls[i].layers);}}
      selectedLayers(d.layers);if(selected.length>1)return {error:'Zaznacz dokładnie jedną warstwę obiektu.'};
      var target=layer(d,Number(d.activeLayer.id));if(target.typename==='LayerSet'||(Number(target.kind)!==LayerKind.NORMAL&&Number(target.kind)!==LayerKind.SMARTOBJECT&&Number(target.kind)!==LayerKind.TEXT))return {error:'Wybierz warstwę pikselową, tekst lub Smart Object, nie grupę ani korektę.'};
      var row=null;for(var i=0;i<list.length;i++)if(list[i].id===Number(target.id))row=list[i];
      var container=d.layers;for(var z=0;z<row.path.length;z++){var ancestor=container[row.path[z]];if(!ancestor.visible)return {error:'Warstwa docelowa i jej grupy muszą być widoczne.'};if(z<row.path.length-1)container=ancestor.layers;}
      var sources=[],maxId=0;for(var i=0;i<app.documents.length;i++)sources.push(String(app.documents[i].source));for(var i=0;i<list.length;i++)maxId=Math.max(maxId,list[i].id);
      return {source:String(d.source),width:px(d.width),height:px(d.height),targetId:Number(target.id),targetName:target.name,selectedIds:selected,layers:list,maxId:maxId,sources:sources,signature:signature(d)};
    }
    if(command==='original'){var d=unchanged(a.state);if(!d)return {error:'Dokument zmienił się po analizie.'};if(String(app.activeDocument.source)!==a.state.source)return {error:'Zmieniono aktywny dokument.'};d.saveToOE('psd');return {ok:true};}
    if(command==='sampleOpen'){
      var d=app.activeDocument;if(app.documents.length!==a.state.sources.length+1||px(d.width)!==a.state.width||px(d.height)!==a.state.height)return {error:'Nie potwierdzono otwarcia kopii do analizy.'};layer(d,a.state.targetId);
      if(String(d.source)!=='file')return {error:'Nieoczekiwany dokument próbki.'};
      d.source='ktx-color-match:'+a.token;d.name='Color Match — próbka';
      var scale=Math.min(1,640/Math.max(a.state.width,a.state.height));if(scale<1)d.resizeImage(Math.max(1,Math.round(a.state.width*scale)),Math.max(1,Math.round(a.state.height*scale)));
      var technical=rows(d);for(var n=0;n<technical.length;n++)if(technical[n].name==='Safe Zones'&&!technical[n].group)layer(d,technical[n].id).visible=false;
      return {source:String(d.source),scale:scale,layers:rows(d),width:px(d.width),height:px(d.height)};
    }
    if(command==='sample'){
      if(!unchanged(a.state))return {error:'Dokument zmienił się po analizie.'};var d=findDoc(a.sample.source);if(!d)return {error:'Nie znaleziono próbki Color Match.'};if(String(app.activeDocument.source)!==a.sample.source)return {error:'Zmieniono aktywny dokument podczas próbkowania.'};if(!restore(d,a.sample.layers))return {error:'Zmieniono warstwy próbki.'};
      for(var i=0;i<a.sample.layers.length;i++)layer(d,a.sample.layers[i].id).visible=a.visibleIds.indexOf(a.sample.layers[i].id)!==-1;
      d.saveToOE('png');return {ok:true};
    }
    if(command==='claim'){var d=app.activeDocument;if(String(d.source)!=='file'||d.layers.length!==1||Number(d.layers[0].kind)!==LayerKind.CURVES)return {error:'Niepoprawny import korekty.'};d.source='ktx-color-match:'+a.token+':curve';return {ok:true};}
    if(command==='place'){
      var target=a.preview?findDoc(a.sample.source):unchanged(a.state),source=app.activeDocument;
      if(!target)return {error:'Dokument zmienił się po analizie.'};if(String(source.source)!=='ktx-color-match:'+a.token+':curve'||source.layers.length!==1||Number(source.layers[0].kind)!==LayerKind.CURVES)return {error:'Nie potwierdzono edytowalnej korekty Color Match.'};
      app.activeDocument=target;var base=layer(target,a.state.targetId),before=rows(target),newId=null,error=null;
      if(!base)return {error:'Nie znaleziono celu korekty.'};if(a.preview&&!restore(target,a.sample.layers))return {error:'Zmieniono warstwy próbki.'};
      window.ktxColorMatchPendingV1=JSON.stringify({token:a.token,source:String(target.source),id:a.state.maxId+21});app.activeDocument=source;source.activeLayer=source.layers[0];source.activeLayer.duplicate(target,ElementPlacement.PLACEATBEGINNING);app.activeDocument=target;
      var after=rows(target);for(var i=0;i<after.length;i++){var known=false;for(var j=0;j<before.length;j++)if(before[j].id===after[i].id)known=true;if(!known){if(newId)error='Niejednoznaczna korekta Color Match.';newId=after[i].id;}}
      if(!newId)error='Nie znaleziono nowej korekty.';if(newId)window.ktxColorMatchPendingV1=JSON.stringify({token:a.token,source:String(target.source),id:newId});
      if(!error){var correction=layer(target,newId);correction.move(base,ElementPlacement.PLACEBEFORE);target.activeLayer=correction;correction.grouped=true;correction.name='Color Match — '+a.state.targetName;correction.opacity=a.intensity;
        if(!correction.grouped||Number(correction.kind)!==LayerKind.CURVES||Math.abs(Number(correction.opacity)-a.intensity)>100/255+.001)error='Photopea nie potwierdziła właściwości korekty.';
      }
      if(error&&newId){layer(target,newId).remove();window.ktxColorMatchPendingV1='';}source.close(SaveOptions.DONOTSAVECHANGES);app.activeDocument=target;if(error)return {error:error};
      if(a.preview)target.saveToOE('png');window.ktxColorMatchPendingV1='';return {id:newId,opacity:Number(correction.opacity),kind:Number(correction.kind),clipped:!!correction.grouped};
    }
    if(command==='cleanup'){
      var pending=window.ktxColorMatchPendingV1?JSON.parse(window.ktxColorMatchPendingV1):null;if(pending&&pending.token===a.token){var pendingDoc=findDoc(pending.source);if(pendingDoc){app.activeDocument=pendingDoc;var pendingLayer=layer(pendingDoc,pending.id);if(pendingLayer)pendingLayer.remove();}window.ktxColorMatchPendingV1='';}

      // Only documents positively owned by this invocation can be closed.
      for(var i=app.documents.length-1;i>=0;i--){var d=app.documents[i];if((String(d.source)==='ktx-color-match:'+a.token||String(d.source)==='ktx-color-match:'+a.token+':curve'))d.close(SaveOptions.DONOTSAVECHANGES);}
      var original=findDoc(a.state.source);if(!original)return {error:'Oryginalny dokument został zamknięty.'};app.activeDocument=original;return {ok:true};
    }
    return {error:'Nieznana operacja Color Match.'};
  }
  function request(command,args={},binary=null){
    const marker='KTX_COLOR_MATCH|'+crypto.randomUUID()+'|';
    return new Promise((resolve,reject)=>{
      let result,buffer;
      const timer=setTimeout(()=>finish(new Error('Photopea nie potwierdziła operacji Color Match.')),25000);
      function finish(error){clearTimeout(timer);removeEventListener('message',receive);error?reject(error):resolve({result,buffer});}
      function receive(e){if(e.source!==parent||e.origin!==origin)return;
        if(e.data instanceof ArrayBuffer)buffer=e.data;
        else if(typeof e.data==='string'&&e.data.startsWith(marker)){try{result=JSON.parse(e.data.slice(marker.length));}catch(_){finish(Error('Niepoprawna odpowiedź Photopea.'));}}
        else if(e.data==='done'&&(binary||result!==undefined))finish(result?.error?Error(result.error):!binary&&(!result||typeof result!=='object')?Error('Photopea przerwała operację ('+command+'). Nie potwierdzono jej wykonania.'):null);
      }
      addEventListener('message',receive);
      try{parent.postMessage(binary||native.toString()+';try{var r=native('+JSON.stringify(command)+','+JSON.stringify(args)+');app.echoToOE('+JSON.stringify(marker)+'+JSON.stringify(r));}catch(e){app.echoToOE('+JSON.stringify(marker)+'+JSON.stringify({error:String(e)}));}',origin);}catch(error){finish(error);}
    });
  }
  async function exclusive(operation){
    const gate=window.ktxSaveToOEGate;
    if(busy||parent===window||gate?.owner||document.getElementById('dot')?.classList.contains('busy'))throw new Error('Poczekaj na zakończenie bieżącej operacji Photopea.');
    busy=true;if(gate)gate.owner='color-match';
    // Queue other scripted edits during export/import; no global button disabling.
    const previous=window.postScript,queue=[];window.postScript=s=>queue.push(s);
    try{return await operation();}finally{window.postScript=previous;if(gate?.owner==='color-match')gate.owner=null;busy=false;for(const script of queue)previous(script);}
  }
  async function inspect(){return exclusive(async()=>window.ktxColorMatch.validateTarget((await request('inspect')).result));}
  async function prepare(state,referenceId=null){return exclusive(async()=>{
    window.ktxColorMatch.validateTarget(state);const token=crypto.randomUUID();let sample=null;
    try{
      if(referenceId===state.targetId)throw new Error('Referencja musi być inną warstwą niż cel.');
      const saved=await request('original',{state});if(!saved.buffer||saved.buffer.byteLength>128*1024*1024)throw new Error('Dokument jest zbyt duży do bezpiecznej analizy (limit 128 MB PSD).');
      // Reject unsupported colour spaces explicitly; never reinterpret CMYK as RGB.
      const header=new DataView(saved.buffer);if(header.getUint16(22)!==8||header.getUint16(24)!==3)throw new Error('Color Match wymaga dokumentu RGB, 8 bitów na kanał.');
      await request(null,{},saved.buffer);sample=(await request('sampleOpen',{state,token})).result;
      const args={state,sample};const visibility=kind=>window.ktxColorMatch.sampleVisibility(state,sample.layers,kind,referenceId);
      const before=(await request('sample',{...args,kind:'before',visibleIds:visibility('before')})).buffer;
      const target=(await request('sample',{...args,kind:'target',visibleIds:visibility('target')})).buffer;
      const reference=(await request('sample',{...args,kind:referenceId===null?'environment':'reference',referenceId,visibleIds:visibility(referenceId===null?'environment':'reference')})).buffer;
      return {token,state,sample,before,target,reference,referenceId};
    }catch(error){await request('cleanup',{state,token}).catch(cleanup=>{error.message+=' Sprzątanie: '+cleanup.message;});throw error;}
  });}
  async function preview(job,curves){return exclusive(async()=>{
    try{
      const bytes=window.ktxColorMatch.curvesPsd(curves,job.state.maxId);
      await request(null,{},bytes);await request('claim',job);const placed=await request('place',{...job,preview:true,intensity:100});
      if(!placed.buffer)throw new Error('Brak podglądu skorygowanego dokumentu.');return placed.buffer;
    }finally{await request('cleanup',job);}
  });}
  async function cleanup(job){return exclusive(()=>request('cleanup',job));}
  async function apply(job,curves,intensity){return exclusive(async()=>{
    if(!Number.isInteger(intensity)||intensity<0||intensity>100||intensity%5)throw new Error('Nieprawidłowa intensywność.');
    if(intensity===0)return {unchanged:true};
    // Validate before importing, so stale analysis cannot create even a temporary adjustment.
    const current=window.ktxColorMatch.validateTarget((await request('inspect')).result);if(current.source!==job.state.source||current.signature!==job.state.signature)throw new Error('Dokument zmienił się po analizie. Otwórz Color Match ponownie.');
    try{await request(null,{},window.ktxColorMatch.curvesPsd(curves,job.state.maxId));await request('claim',job);return (await request('place',{...job,preview:false,intensity})).result;}finally{await request('cleanup',job);}
  });}
  window.ktxColorMatchPhotopea=Object.freeze({inspect,prepare,preview,apply,cleanup});
})();
