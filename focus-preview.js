(function () {
  'use strict';
  const button=document.getElementById('focusPreviewOpen');
  if (!button) return;
  const modal=document.getElementById('focusModal'), image=document.getElementById('focusImage');
  const stage=document.getElementById('focusStage'), composite=document.getElementById('focusComposite'), heat=document.getElementById('focusHeatmap');
  const status=document.getElementById('focusStatus'), original=document.getElementById('focusOriginal'), focus=document.getElementById('focusEnabled');
  const workerUrl=new URL('focus-map.js?v=0.5.4',document.currentScript.src);
  let busy=false, enabled=true, source=null, url=null, dimensions=null, worker=null;
  function render() {
    original.setAttribute('aria-pressed',String(!enabled)); focus.setAttribute('aria-pressed',String(enabled)); heat.hidden=!enabled;
    if (!dimensions || !modal.open) return;
    const fit=Math.min(Math.max(1,stage.clientWidth-24)/dimensions.width,Math.max(1,stage.clientHeight-24)/dimensions.height);
    // One shared box owns both rasters, including every responsive resize.
    composite.style.width=dimensions.width*fit+'px'; composite.style.height=dimensions.height*fit+'px';
  }
  function release() {
    worker?.terminate(); worker=null; source?.removeAttribute('src'); source=null;
    image.removeAttribute('src'); dimensions=null; if(url)URL.revokeObjectURL(url); url=null;
    heat.width=heat.height=1;
  }
  function analyze(data,width,height) {
    return new Promise((resolve,reject)=>{
      worker=new Worker(workerUrl);
      const timer=setTimeout(()=>{worker?.terminate();worker=null;reject(new Error('Nie udało się ukończyć analizy focus.'));},15000);
      function finish(error,result) {clearTimeout(timer);worker?.terminate();worker=null;if(error)reject(error);else resolve(result);}
      worker.onmessage=event=>event.data.error?finish(new Error(event.data.error)):finish(null,event.data);
      worker.onerror=event=>{event.preventDefault();finish(new Error('Nie udało się przygotować mapy focus.'));};
      worker.postMessage({data,width,height},[data.buffer]);
    });
  }
  async function open() {
    if (busy || modal.open) return;
    busy=true;button.disabled=true;button.setAttribute('aria-busy','true');status.textContent='Pobieranie podglądu…';
    try {
      const snapshot=await window.ktxDocumentSnapshot.capture();
      source=new Image();url=URL.createObjectURL(snapshot.png);source.src=url;await source.decode();
      dimensions={width:source.naturalWidth,height:source.naturalHeight};
      if(!dimensions.width||!dimensions.height)throw new Error('Nie udało się odczytać podglądu.');
      status.textContent='ANALIZOWANIE…';
      // Only the working copy is reduced. The displayed original PNG remains untouched.
      const scale=Math.min(1,320/Math.max(dimensions.width,dimensions.height));
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(dimensions.width*scale));canvas.height=Math.max(1,Math.round(dimensions.height*scale));
      const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(source,0,0,canvas.width,canvas.height);
      const map=await analyze(context.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
      heat.width=map.width;heat.height=map.height;heat.getContext('2d').putImageData(new ImageData(map.pixels,map.width,map.height),0,0);
      image.src=url;await image.decode();enabled=true;modal.showModal();render();status.textContent='';
    } catch(error) {release();status.textContent=error.message||'Nie udało się przygotować podglądu focus.';}
    finally {busy=false;button.disabled=false;button.removeAttribute('aria-busy');}
  }
  button.addEventListener('click',open);
  original.addEventListener('click',()=>{enabled=false;render();});focus.addEventListener('click',()=>{enabled=true;render();});
  document.getElementById('focusClose').addEventListener('click',()=>modal.close());
  modal.addEventListener('close',()=>{if(!modal.open){release();button.focus();}});
  new ResizeObserver(render).observe(stage);
})();
