(function(){
  'use strict';
  const $=id=>document.getElementById(id),api=window.ktxColorMatchPhotopea,math=window.ktxColorMatch;
  const open=$('colorMatchOpen'),modal=$('colorMatchModal'),canvas=$('colorMatchCanvas'),ctx=canvas.getContext('2d');
  let state=null,job=null,analysis=null,before=null,after=null,mode='auto',showAfter=true,busy=false,cancelled=false,applying=false;
  function status(text,error=false){$('colorMatchStatus').textContent=text;$('colorMatchStatus').dataset.state=error?'error':'';}
  function setBusy(value){busy=value;open.disabled=value;modal.setAttribute('aria-busy',String(value));for(const id of ['colorMatchAuto','colorMatchManual','colorMatchReference','colorMatchRefresh','colorMatchApply'])$(id).disabled=value;}
  async function pixels(bytes){if(!bytes)throw Error('Brak obrazu próbki.');const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}));const c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;const x=c.getContext('2d');x.drawImage(bitmap,0,0);bitmap.close();return x.getImageData(0,0,c.width,c.height);}
  function render(){
    const value=+$('colorMatchIntensity').value;$('colorMatchIntensityValue').textContent=value+'%';
    $('colorMatchBefore').setAttribute('aria-pressed',String(!showAfter));$('colorMatchAfter').setAttribute('aria-pressed',String(showAfter));
    if(!before||!after)return;canvas.width=before.width;canvas.height=before.height;
    ctx.putImageData(new ImageData(showAfter?math.blend(before.data,after.data,value):before.data.slice(),before.width,before.height),0,0);
  }
  function setMode(value){mode=value;$('colorMatchAuto').setAttribute('aria-pressed',String(mode==='auto'));$('colorMatchManual').setAttribute('aria-pressed',String(mode==='manual'));$('colorMatchReferenceLabel').hidden=mode!=='manual';analysis=null;$('colorMatchApply').disabled=true;status('Wybierz referencję i kliknij PRZYGOTUJ PODGLĄD.');}
  async function calculate(){
    if(busy)return;setBusy(true);analysis=null;cancelled=false;status('Pobieranie próbek i lokalna analiza kolorów…');const start=performance.now();
    try{
      const reference=mode==='manual'?Number($('colorMatchReference').value):null;
      if(mode==='manual'&&($('colorMatchReference').selectedIndex<0||reference===state.targetId))throw Error('Wybierz inną warstwę referencyjną.');
      job=await api.prepare(state,reference);
      const [base,target,ref]=await Promise.all([pixels(job.before),pixels(job.target),pixels(job.reference)]);before=base;
      const row=state.layers.find(l=>l.id===state.targetId),box=row.bounds.map(v=>v*job.sample.scale);
      const analysisStart=performance.now();const result=math.analyze(target,ref,reference===null?box:null);const analysisMs=performance.now()-analysisStart;
      if(cancelled){await api.cleanup(job);return;}
      after=await pixels(await api.preview(job,result.curves));analysis=result;
      if(cancelled)return;showAfter=true;render();
      modal.dataset.analysisMs=analysisMs.toFixed(1);modal.dataset.previewMs=(performance.now()-start).toFixed(1);
      status(result.neutral?'Subtelna lub neutralna referencja — korekta pozostaje minimalna.':'Podgląd gotowy. Korekta RGB zachowuje szczegóły i jest przypięta wyłącznie do celu.');
    }catch(error){if(job)await api.cleanup(job).catch(e=>status(error.message+' '+e.message,true));if(!cancelled)status(error.message,true);}
    finally{setBusy(false);$('colorMatchApply').disabled=!analysis;if(cancelled&&modal.open)modal.close();}
  }
  open.addEventListener('click',async()=>{
    if(busy||modal.open)return;state=null;job=null;analysis=null;before=after=null;cancelled=false;showAfter=true;
    canvas.width=1;canvas.height=1;$('colorMatchIntensity').value=70;setMode('auto');modal.showModal();setBusy(true);status('Odczyt wybranej warstwy…');
    try{state=await api.inspect();$('colorMatchTarget').textContent='Cel: '+state.targetName;
      $('colorMatchReference').replaceChildren();for(const layer of state.layers){if(layer.name==='Safe Zones'||layer.group||layer.id===state.targetId||![0,1,2].includes(layer.kind))continue;const option=document.createElement('option');option.value=layer.id;option.disabled=!!layer.grouped;option.textContent=layer.path.map(()=> '›').join('')+' '+layer.name+(layer.visible?'':' (ukryta)');$('colorMatchReference').append(option);}
      setBusy(false);if(!cancelled)await calculate();
    }catch(error){setBusy(false);$('colorMatchApply').disabled=true;status(error.message,true);}finally{if(cancelled&&modal.open)modal.close();}
  });
  $('colorMatchAuto').addEventListener('click',()=>setMode('auto'));$('colorMatchManual').addEventListener('click',()=>setMode('manual'));
  $('colorMatchReference').addEventListener('change',()=>{analysis=null;$('colorMatchApply').disabled=true;status('Kliknij PRZYGOTUJ PODGLĄD dla nowej referencji.');});
  $('colorMatchRefresh').addEventListener('click',()=>{if(state)calculate();});
  $('colorMatchBefore').addEventListener('click',()=>{showAfter=false;render();});$('colorMatchAfter').addEventListener('click',()=>{showAfter=true;render();});
  $('colorMatchIntensity').addEventListener('input',render);
  function cancel(){if(applying)return;cancelled=true;if(!busy)modal.close();else status('Kończenie operacji i sprzątanie próbki…');}
  $('colorMatchCancel').addEventListener('click',cancel);$('colorMatchClose').addEventListener('click',cancel);modal.addEventListener('cancel',e=>{e.preventDefault();cancel();});
  $('colorMatchApply').addEventListener('click',async()=>{
    if(busy||!analysis)return;applying=true;$('colorMatchCancel').disabled=true;$('colorMatchClose').disabled=true;setBusy(true);status('Stosowanie edytowalnych Krzywych Color Match…');
    try{const intensity=+$('colorMatchIntensity').value;await api.apply(job,analysis.curves,intensity);modal.close();$('colorMatchOpenStatus').textContent=intensity?'Color Match zastosowany. Krzywe można edytować, wyłączyć lub usunąć.':'Intensywność 0% — dokument bez zmian.';}
    catch(error){status(error.message,true);}finally{applying=false;$('colorMatchCancel').disabled=false;$('colorMatchClose').disabled=false;setBusy(false);}
  });
  modal.addEventListener('close',()=>{if(!busy){before=after=null;analysis=null;job=null;canvas.width=canvas.height=1;open.focus();}});
})();
