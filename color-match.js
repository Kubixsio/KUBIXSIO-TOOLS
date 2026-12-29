(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ktxColorMatch=api;})(typeof window==='object'?window:null,function(){
  'use strict';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const luma=(r,g,b)=>.2126*r+.7152*g+.0722*b;
  function validateTarget(state){
    if(!state||!Array.isArray(state.layers)||!state.layers.length)throw Error('Brak otwartego dokumentu lub danych warstw.');
    if(state.layers.some(l=>!Number.isSafeInteger(l.id)||l.id<0)||new Set(state.layers.map(l=>l.id)).size!==state.layers.length)throw Error('Dokument zawiera niejednoznaczne identyfikatory warstw.');
    const target=state.layers.find(l=>l.id===state.targetId);
    if(target?.name==='Safe Zones')throw Error('Safe Zones to nakładka techniczna. Wybierz właściwy obiekt.');
    if(!target||target.group||![0,1,2].includes(target.kind))throw Error('Wybierz warstwę pikselową, tekst lub Smart Object, nie grupę ani korektę.');
    if(state.selectedIds?.length>1)throw Error('Zaznacz dokładnie jedną warstwę obiektu.');
    if(target.grouped)throw Error('Warstwa należy do stosu clipping masks. Wybierz niezależną warstwę.');
    const siblings=state.layers.filter(l=>l.parent===target.parent).sort((a,b)=>a.path.at(-1)-b.path.at(-1)),index=siblings.findIndex(l=>l.id===target.id);
    for(let i=index-1;i>=0&&siblings[i].grouped;i--)if(siblings[i].kind!==8||!/^Color Match — /.test(siblings[i].name))throw Error('Warstwa należy do stosu clipping masks z innym obiektem. Korekta mogłaby zmienić więcej niż cel.');
    for(let length=1;length<=target.path.length;length++){
      const path=target.path.slice(0,length),ancestor=state.layers.find(l=>l.path.length===length&&l.path.every((v,i)=>v===path[i]));
      if(!ancestor?.visible)throw Error('Warstwa docelowa i jej grupy muszą być widoczne.');
    }
    return state;
  }
  function sampleVisibility(state,layers,kind,referenceId=null){
    const technical=l=>/^(WATERMARK(?:\s|$)|KUBIXSIO.*(?:LINIE|GUIDE)|KTX.*(?:LINIE|GUIDE)|LINIE POMOCNICZE|Safe Zones$)/i.test(l.name);
    const within=(a,b)=>a.path.length>=b.path.length&&b.path.every((v,i)=>v===a.path[i]);
    if(kind==='before')return layers.filter(l=>l.visible).map(l=>l.id);
    if(kind==='environment'){
      const excluded=layers.filter(technical);
      return layers.filter(l=>l.visible&&l.id!==state.targetId&&!excluded.some(t=>within(l,t))).map(l=>l.id);
    }
    const id=kind==='target'?state.targetId:referenceId,chosen=layers.find(l=>l.id===id);
    if(!chosen||chosen.group||![0,1,2].includes(chosen.kind))throw Error('Wybierz prawidłową warstwę referencyjną.');
    if(kind==='reference'&&(id===state.targetId||chosen.grouped))throw Error('Referencja musi być inną, niezależną warstwą poza clipping masks.');
    const keep=layers.filter(l=>within(chosen,l)).map(l=>l.id);
    const siblings=layers.filter(l=>l.parent===chosen.parent).sort((a,b)=>a.path.at(-1)-b.path.at(-1)),index=siblings.findIndex(l=>l.id===id);
    for(let i=index-1;i>=0&&siblings[i].grouped;i--){const l=siblings[i];if(l.kind!==8||!/^Color Match — /.test(l.name))break;if(l.visible)keep.push(l.id);}
    return keep;
  }
  // Alpha-weighted, spatially weighted statistics; bounded samples keep memory predictable.
  function statistics(image,box=null,nearby=false){
    const bins=Array.from({length:3},()=>({weight:0,sum:[0,0,0],lum:0,sat:0}));
    let count=0,total=0,saturation=0;const histogram=new Float64Array(256);
    for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
      const p=(y*image.width+x)*4,a=image.data[p+3]/255;if(a<.05)continue;
      let weight=a;
      if(nearby&&box){const dx=Math.max(box[0]-x,0,x-box[2]),dy=Math.max(box[1]-y,0,y-box[3]);const radius=Math.max(16,Math.max(box[2]-box[0],box[3]-box[1])*.65);weight*=Math.exp(-(dx*dx+dy*dy)/(2*radius*radius));}
      const rgb=[image.data[p],image.data[p+1],image.data[p+2]],L=luma(...rgb),S=(Math.max(...rgb)-Math.min(...rgb))/255;
      const b=bins[L<85?0:L<170?1:2];b.weight+=weight;b.lum+=L*weight;b.sat+=S*weight;rgb.forEach((v,c)=>b.sum[c]+=v*weight);
      count++;total+=weight;saturation+=S*weight;histogram[Math.round(L)]+=weight;
    }
    const quantiles=[.1,.5,.9].map(q=>{let sum=0;for(let i=0;i<256;i++){sum+=histogram[i];if(sum>=total*q)return i;}return 0;});
    return {count,weight:total,saturation:total?saturation/total:0,quantiles,bins:bins.map(b=>({weight:b.weight,rgb:b.sum.map(v=>b.weight?v/b.weight:0),luma:b.weight?b.lum/b.weight:0,saturation:b.weight?b.sat/b.weight:0}))};
  }
  function analyze(target,reference,box=null){
    const t=statistics(target),r=statistics(reference,box,!!box);
    if(t.count<32||r.count<32||r.weight<16)throw Error('Za mało widocznych pikseli do wiarygodnego dopasowania.');
    const offsets=[];let magnitude=0;
    for(let k=0;k<3;k++){
      const tb=t.bins[k],rb=r.bins[k];
      // Sparse tonal ranges borrow the nearest reliable reference bin, never invent a colour.
      const rr=rb.weight>=8?rb:r.bins.reduce((a,b)=>b.weight>a.weight?b:a);
      const tt=tb.weight>=8?tb:t.bins.reduce((a,b)=>b.weight>a.weight?b:a);
      const warmth=tt.rgb[0]-tt.rgb[2],skin=warmth>12&&tt.rgb[0]>tt.rgb[1]&&tt.rgb[1]>tt.rgb[2];
      const chromaStrength=r.saturation<.035?0:skin?.30:.48;
      const tone=clamp((r.quantiles[k]-t.quantiles[k])*.22,-14,14);
      const satRatio=clamp((rr.saturation+.08)/(tt.saturation+.08),.82,1.12);
      const delta=tt.rgb.map((v,c)=>{
        const chroma=(rr.rgb[c]-rr.luma)-(v-tt.luma);
        return clamp(tone+clamp(chroma*chromaStrength,-16,16)+(v-tt.luma)*(satRatio-1)*.25,-22,22);
      });offsets.push(delta);magnitude+=delta.reduce((s,v)=>s+Math.abs(v),0);
    }
    const curves=[0,1,2].map(c=>[0,32,64,96,128,160,192,224,255].map(x=>{
      const q=clamp((x-42.5)/85,0,2),i=Math.min(1,Math.floor(q)),mix=q-i;
      let d=offsets[i][c]*(1-mix)+offsets[i+1][c]*mix;
      // Anchored black/white preserve texture and prevent crushed or clipped detail.
      d*=Math.min(1,x/40,(255-x)/40);return [x,Math.round(clamp(x+d,0,255))];
    }));
    for(const curve of curves)for(let i=1;i<curve.length;i++)curve[i][1]=Math.max(curve[i-1][1]+1,curve[i][1]);
    return {curves,target:t,reference:r,neutral:magnitude/9<1.2,magnitude:magnitude/9};
  }
  // A tiny standards-based PSD containing one editable Curves adjustment, not rendered pixels.
  // Importing a preset avoids Photopea's adjustment-creation UI which can detach plugin panels.
  function curvesPsd(curves,maxId=0){
    if(!Array.isArray(curves)||curves.length!==3||!Number.isSafeInteger(maxId)||maxId<0||maxId>0x7ffff000)throw Error('INVALID_CURVES');
    const bytes=[],u8=v=>bytes.push(v&255),u16=v=>{u8(v>>8);u8(v);},u32=v=>{u16(v>>>16);u16(v);},str=s=>{for(const c of s)u8(c.charCodeAt(0));},raw=a=>{for(const v of a)u8(v);};
    function block(fn){const start=bytes.length;u32(0);const at=bytes.length;fn();const n=bytes.length-at;bytes[start]=n>>>24;bytes[start+1]=n>>>16&255;bytes[start+2]=n>>>8&255;bytes[start+3]=n&255;}
    str('8BPS');u16(1);raw([0,0,0,0,0,0]);u16(3);u32(1);u32(1);u16(8);u16(3);u32(0);
    block(()=>{str('8BIM');u16(1044);u16(0);u32(4);u32(maxId+20);});
    block(()=>{block(()=>{u16(1);u32(0);u32(0);u32(0);u32(0);u16(0);str('8BIMnorm');u8(255);u8(0);u8(0);u8(0);
      block(()=>{u32(0);u32(0);const name='Color Match';u8(name.length);str(name);for(let n=(name.length+1)%4;n&&n<4;n++)u8(0);
        str('8BIMlyid');u32(4);u32(maxId+10);
        str('8BIMcurv');block(()=>{u8(0);u16(1);u32(15);for(const curve of [[[0,0],[255,255]],...curves]){if(curve.length<2||curve.length>19)throw Error('INVALID_CURVES');u16(curve.length);let last=-1;for(const [x,y]of curve){if(!Number.isInteger(x)||!Number.isInteger(y)||x<=last||x>255||y<0||y>255)throw Error('INVALID_CURVES');last=x;u16(y);u16(x);}}});if(bytes.length%2)u8(0);
      });if(bytes.length%2)u8(0);
    });u32(0);});u16(0);raw([0,0,0]);return new Uint8Array(bytes).buffer;
  }
  function blend(before,after,strength){
    const amount=clamp(Math.round(Number(strength)/5)*5,0,100)/100,out=new Uint8ClampedArray(before.length);
    if(before.length!==after.length)throw Error('PREVIEW_SIZE_CHANGED');
    for(let i=0;i<out.length;i++)out[i]=Math.round(before[i]+(after[i]-before[i])*amount);return out;
  }
  return Object.freeze({validateTarget,sampleVisibility,statistics,analyze,curvesPsd,blend});
});
