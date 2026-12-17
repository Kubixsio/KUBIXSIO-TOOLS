const ATN_URL='https://kubixsio.github.io/KUBIXSIO-TOOLS/Kubixsio.atn';
const VIGNETTE_URL='https://kubixsio.github.io/KUBIXSIO-TOOLS/vignette.svg';
const WATERMARK_URL='https://kubixsio.github.io/KUBIXSIO-TOOLS/watermarkFULLHD.png';
let atnLoaded=false,vignetteStage='idle',watermarkStage='idle',watermarkState=null,watermarkGotState=false,watermarkGotPrepDone=false,noiseAmount=5,noiseOpacity=80,noiseMonochromatic=true;
function clamp(v,min,max){return Math.max(min,Math.min(max,v))}
function updateNoiseUI(){const h=document.getElementById('noiseHint'),a=document.getElementById('noiseAmountValue'),o=document.getElementById('noiseOpacityValue'),m=document.getElementById('noiseMonoToggle');if(h)h.textContent='Kliknij, aby ustawić • '+noiseAmount+'% / '+noiseOpacity+'% • mono '+(noiseMonochromatic?'ON':'OFF');if(a)a.textContent=noiseAmount+'%';if(o)o.textContent=noiseOpacity+'%';if(m){m.textContent=noiseMonochromatic?'WŁ.':'WYŁ.';m.className='noise-toggle '+(noiseMonochromatic?'on':'off')}}
function changeNoiseAmount(d){noiseAmount=clamp(noiseAmount+d,0,20);updateNoiseUI()}
function changeNoiseOpacity(d){noiseOpacity=clamp(noiseOpacity+d,0,100);updateNoiseUI()}
function toggleNoiseMonochromatic(){noiseMonochromatic=!noiseMonochromatic;updateNoiseUI()}
function toggleNoisePanel(){const c=document.getElementById('noiseControls'),b=document.getElementById('noiseButton');if(!c)return;const open=c.classList.toggle('open');if(b)b.setAttribute('aria-expanded',open?'true':'false')}
function setStatus(t,m){document.getElementById('status').textContent=t;document.getElementById('dot').className='dot'+(m?' '+m:'')}
function postScript(s){window.parent.postMessage(s,'*')}
function runCharacterAuto(){setStatus('Uruchamiam obróbkę postaci...','busy');if(atnLoaded){postScript('app.doAction("OBRÓBKA POSTACI", "Kubixsio");');return}postScript('app.open("'+ATN_URL+'");');setTimeout(function(){atnLoaded=true;postScript('app.doAction("OBRÓBKA POSTACI", "Kubixsio");')},1200)}
function runBloom(){setStatus('Tworzę BLOOM...','busy');postScript('try{var doc=app.activeDocument;doc.selection.selectAll();doc.selection.copy(true);var layer=doc.paste();layer.name="BLOOM";doc.selection.deselect();layer.applyGaussianBlur(10);layer.blendMode=BlendMode.SCREEN;layer.opacity=20;app.echoToOE("KTX_OK|Bloom gotowy")}catch(e){app.echoToOE("KTX_ERR|BLOOM|"+e.toString())}')}
function runSharpen(){setStatus('Tworzę SHARPEN...','busy');postScript('try{var doc=app.activeDocument;doc.selection.selectAll();doc.selection.copy(true);var layer=doc.paste();layer.name="SHARPEN";doc.selection.deselect();layer.applyHighPass(2);layer.blendMode=BlendMode.OVERLAY;layer.opacity=55;app.echoToOE("KTX_OK|Sharpen gotowy")}catch(e){app.echoToOE("KTX_ERR|SHARPEN|"+e.toString())}')}
function runVignette(){runFinishingEffect("vignette")}
function runFinalLook(){runFinishingEffect("final")}
function runNoise(){const c=document.getElementById('noiseControls'),b=document.getElementById('noiseButton');if(c)c.classList.remove('open');if(b)b.setAttribute('aria-expanded','false');setStatus('Dodaję SZUM...','busy');postScript('try{var doc=app.activeDocument;if(!doc)throw new Error("Brak otwartego dokumentu");var noiseInfo=null;function scanNoise(layers,parentGroup){for(var i=0;i<layers.length;i++){var L=layers[i];if(!noiseInfo&&L&&L.name==="SZUM"){noiseInfo={below:null,above:null,parent:parentGroup||null};if(i<layers.length-1)noiseInfo.below=layers[i+1];if(i>0)noiseInfo.above=layers[i-1]}try{if(L.layers)scanNoise(L.layers,L)}catch(e){}}}function removeNoise(layers){for(var i=layers.length-1;i>=0;i--){var L=layers[i];try{if(L.layers)removeNoise(L.layers)}catch(e){}if(L&&L.name==="SZUM"){try{L.remove()}catch(e){}}}}scanNoise(doc.layers,null);removeNoise(doc.layers);doc.selection.selectAll();doc.selection.copy(true);var layer=doc.paste();doc.selection.deselect();layer.name="SZUM";doc.activeLayer=layer;var d=new ActionDescriptor();d.putEnumerated(charIDToTypeID("Dstr"),charIDToTypeID("Dstr"),charIDToTypeID("Unfr"));d.putUnitDouble(charIDToTypeID("Nose"),charIDToTypeID("#Prc"),'+noiseAmount+');d.putBoolean(charIDToTypeID("Mnch"),'+noiseMonochromatic+');d.putInteger(charIDToTypeID("FlRs"),Math.floor(Math.random()*2147483647));executeAction(charIDToTypeID("AdNs"),d,DialogModes.NO);if(noiseInfo){try{if(noiseInfo.below)layer.move(noiseInfo.below,ElementPlacement.PLACEBEFORE);else if(noiseInfo.above)layer.move(noiseInfo.above,ElementPlacement.PLACEAFTER);else if(noiseInfo.parent)layer.move(noiseInfo.parent,ElementPlacement.INSIDE)}catch(e){}}layer.opacity='+noiseOpacity+';doc.activeLayer=layer;app.echoToOE("KTX_OK|Szum gotowy ('+noiseAmount+'% / '+noiseOpacity+'% / mono '+(noiseMonochromatic?'ON':'OFF')+')")}catch(e){app.echoToOE("KTX_ERR|SZUM|"+e.toString())}')}
// Binary parsing has one completion message. Unlike app.open(URL), it cannot
// finish its script before the asset exists. Only these two effects use this job.
let finishingJob=null, finishingSerial=0, finishingReplyDone=false;
function runFinishingEffect(kind){
  if(finishingJob)return;
  const job=finishingJob={kind,token:++finishingSerial,stage:'capture',state:null,bytes:null,captured:false};
  setStatus(kind==='final'?'Tworzę FINAL LOOK...':'Wczytuję WINIETĘ...','busy');
  job.timer=setTimeout(()=>failFinishingEffect('Brak potwierdzenia Photopea',true),30000);
  postScript('try{if(!app.documents.length){app.echoToOE("KTX_EFFECT_ERROR|'+job.token+'|Brak dokumentu")}else{var d=app.activeDocument;var ids=[],docs=[],maxId=0;function maxLayerId(ls){for(var n=0;n<ls.length;n++){maxId=Math.max(maxId,Number(ls[n].id));if(ls[n].typename==="LayerSet")maxLayerId(ls[n].layers)}}maxLayerId(d.layers);for(var i=0;i<d.layers.length;i++)ids.push(Number(d.layers[i].id));for(var i=0;i<app.documents.length;i++)docs.push(String(app.documents[i].source));app.echoToOE("KTX_EFFECT_STATE|'+job.token+'|"+JSON.stringify({source:String(d.source),ids:ids,docs:docs,width:Number(d.width),height:Number(d.height),maxId:maxId}))}}catch(e){app.echoToOE("KTX_EFFECT_ERROR|'+job.token+'|"+String(e))}');
  fetch(new URL(kind==='final'?'final-look.psd':'vignette.psd',window.location.href)).then(r=>{if(!r.ok)throw Error('Pobranie efektu: HTTP '+r.status);return r.arrayBuffer()}).then(bytes=>{if(finishingJob!==job)return;if(!bytes.byteLength)throw Error('Pusty plik efektu');job.bytes=bytes;maybeImportFinishingEffect()}).catch(e=>{if(finishingJob===job)failFinishingEffect(e.message)});
}
// Photopea allocates duplicate IDs from the SOURCE document's PSD resource 1044.
// Seed the PSD counter above every target layer ID before parsing.
// Pixel data, curves, masks and styles are untouched.
function prepareFinishingPreset(bytes,maxId){
  const view=new DataView(bytes);if(bytes.byteLength<34||view.getUint32(0)!==0x38425053||!Number.isSafeInteger(maxId)||maxId<0||maxId>0x7ffff000)throw Error('Nieprawidłowy wzorzec efektu');
  let p=26;const colorLength=view.getUint32(p);p+=4+colorLength;
  const end=p+4+view.getUint32(p);p+=4;if(end>bytes.byteLength)throw Error('Nieprawidłowe zasoby PSD');
  while(p+12<=end){
    if(view.getUint32(p)!==0x3842494d)throw Error('Nieprawidłowy zasób PSD');
    const id=view.getUint16(p+4);p+=6;const nameLength=view.getUint8(p)+1;p+=nameLength+(nameLength%2);
    const length=view.getUint32(p);p+=4;if(p+length>end)throw Error('Nieprawidłowy zasób PSD');
    if(id===1044&&length===4){view.setUint32(p,maxId+10);return}
    p+=length+(length%2);
  }
  throw Error('Brak licznika ID w pliku efektu');
}
function maybeImportFinishingEffect(){
  const job=finishingJob;if(!job||job.stage!=='capture'||!job.state||!job.captured||!job.bytes)return;
  try{prepareFinishingPreset(job.bytes,job.state.maxId)}catch(error){failFinishingEffect(error.message);return}
  job.stage='import';window.parent.postMessage(job.bytes,'*');
}
// Runs in Photopea. Bounds can be UnitValues: read value, never call as().
function placeFinishingEffect(state,kind,token){
  var source=app.activeDocument,target=null,placed=null,error=null;
  function px(v){return Number(v.value==null?v:v.value)}
  function apply(layer){
    if(kind==='vignette'){
      var b=layer.bounds,lw=px(b[2])-px(b[0]),lh=px(b[3])-px(b[1]);
      if(!(lw>0&&lh>0)||!isFinite(lw)||!isFinite(lh))return 'Nieprawidłowe granice Winiety';
      layer.resize(dw/lw*100,dh/lh*100,AnchorPosition.MIDDLECENTER);
      b=layer.bounds;layer.translate(-px(b[0]),-px(b[1]));
      layer.name='WINIETA';layer.opacity=20;b=layer.bounds;
      if(!isFinite(px(b[0]))||!isFinite(px(b[1]))||!isFinite(px(b[2]))||!isFinite(px(b[3]))||Math.abs(px(b[0]))>1||Math.abs(px(b[1]))>1||Math.abs(px(b[2])-dw)>1||Math.abs(px(b[3])-dh)>1)return 'Nie potwierdzono dopasowania Winiety';
    }else{
      if(layer.typename!=='LayerSet'||layer.layers.length!==1||Number(layer.layers[0].kind)!==LayerKind.CURVES)return 'Brak edytowalnych Krzywych Final Look';
      layer.name='FINAL LOOK';layer.opacity=70;
    }
    var expected=kind==='final'?70:20;
    if(Math.abs(Number(layer.opacity)-expected)>100/255||String(layer.blendMode)!==(kind==='final'?'pass':String(BlendMode.NORMAL)))return 'Nie potwierdzono właściwości efektu';
    return null;
  }
  for(var i=0;i<app.documents.length;i++)if(String(app.documents[i].source)===state.source)target=app.documents[i];
  var imported=true;for(var i=0;i<state.docs.length;i++)if(String(source.source)===state.docs[i])imported=false;
  if(!target||!imported)return {error:'Nie potwierdzono dokumentu importowanego efektu'};
  if(target.layers.length!==state.ids.length)error='Zmieniono dokument podczas importu';
  for(var i=0;i<target.layers.length;i++)if(Number(target.layers[i].id)!==state.ids[i])error='Zmieniono warstwy podczas importu';
  var dw=px(target.width),dh=px(target.height),sw=px(source.width),sh=px(source.height);
  if(!(dw>0&&dh>0&&sw>0&&sh>0)||!isFinite(dw)||!isFinite(dh)||dw!==state.width||dh!==state.height)error='Nieprawidłowe lub zmienione wymiary';
  if(source.layers.length!==1)error='Nieprawidłowa struktura pliku efektu';
  if(!error){
    source.activeLayer=source.layers[0];source.activeLayer.duplicate(target,ElementPlacement.PLACEATBEGINNING);app.activeDocument=target;
    for(var i=0;i<target.layers.length;i++){
      var layer=target.layers[i],known=false;for(var j=0;j<state.ids.length;j++)if(Number(layer.id)===state.ids[j])known=true;
      if(!known){if(placed)error='Niejednoznaczna warstwa efektu';placed=layer;}
    }
    if(!placed)error='Nie znaleziono nowej warstwy efektu';
    if(!error){
      app.echoToOE('KTX_EFFECT_PLACED|'+token+'|'+JSON.stringify({id:Number(placed.id),source:String(source.source)}));
      target.activeLayer=placed;error=apply(placed);
    }
  }
  if(error&&placed)placed.remove();
  source.close(SaveOptions.DONOTSAVECHANGES);app.activeDocument=target;
  return {error:error,id:placed?Number(placed.id):null,opacity:placed?Number(placed.opacity):null,blend:placed?String(placed.blendMode):null};
}
function cleanupFinishingEffect(state,placedId,sourceId){
  var target=null,source=null;
  for(var i=0;i<app.documents.length;i++){var d=app.documents[i];if(String(d.source)===state.source)target=d;if(sourceId&&String(d.source)===sourceId)source=d;}
  if(target&&placedId){for(var i=0;i<target.layers.length;i++)if(Number(target.layers[i].id)===placedId)target.layers[i].remove();}
  if(source)source.close(SaveOptions.DONOTSAVECHANGES);
  if(target)app.activeDocument=target;
}
function failFinishingEffect(error,cleanup){const job=finishingJob;if(!job)return;clearTimeout(job.timer);if(cleanup&&job.placed){finishingReplyDone++;postScript(cleanupFinishingEffect.toString()+';cleanupFinishingEffect('+JSON.stringify(job.state)+','+job.placed.id+','+JSON.stringify(job.placed.source)+');');}finishingJob=null;setStatus('Błąd — '+(job.kind==='final'?'FINAL LOOK: ':'WINIETA: ')+String(error),'err')}
function handleFinishingEffectMessage(e){
  if(e.source!==window.parent||e.origin!=='https://www.photopea.com')return false;
  if(finishingReplyDone&&e.data==='done'){finishingReplyDone--;return true}
  const job=finishingJob;if(!job)return false;
  const placedPrefix='KTX_EFFECT_PLACED|'+job.token+'|';
  if(typeof e.data==='string'&&e.data.startsWith(placedPrefix)){job.placed=JSON.parse(e.data.slice(placedPrefix.length));return true}
  const statePrefix='KTX_EFFECT_STATE|'+job.token+'|',okPrefix='KTX_EFFECT_OK|'+job.token+'|',errorPrefix='KTX_EFFECT_ERROR|'+job.token+'|';
  if(typeof e.data==='string'&&e.data.startsWith(statePrefix)){
    try{job.state=JSON.parse(e.data.slice(statePrefix.length));job.awaitingCaptureDone=true}catch(error){failFinishingEffect(error.message)}return true;
  }
  if(e.data==='done'){
    if(job.stage==='capture'&&job.awaitingCaptureDone){job.captured=true;maybeImportFinishingEffect()}
    else if(job.stage==='import'){
      job.stage='apply';postScript(placeFinishingEffect.toString()+';try{var r=placeFinishingEffect('+JSON.stringify(job.state)+','+JSON.stringify(job.kind)+','+job.token+');if(r.error)app.echoToOE('+JSON.stringify(errorPrefix)+'+r.error);else app.echoToOE('+JSON.stringify(okPrefix)+'+JSON.stringify(r))}catch(e){app.echoToOE('+JSON.stringify(errorPrefix)+'+String(e))}');
    }
    return true;
  }
  if(typeof e.data==='string'&&e.data.startsWith(errorPrefix)){finishingReplyDone=true;failFinishingEffect(e.data.slice(errorPrefix.length));return true}
  if(typeof e.data==='string'&&e.data.startsWith(okPrefix)){finishingReplyDone=true;clearTimeout(job.timer);finishingJob=null;setStatus(job.kind==='final'?'Final Look gotowy':'Winieta gotowa','');return true}
  return false;
}
