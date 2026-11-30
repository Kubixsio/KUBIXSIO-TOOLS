(function () {
  'use strict';
  const clamp = value => Math.max(0,Math.min(1,value));
  // Separable running sums with replicated borders: bounded work per pixel, no edge padding artifacts.
  function blur(input,width,height,radius) {
    const r = Math.max(1,Math.round(radius)), size = r*2+1;
    const temp = new Float32Array(input.length), output = new Float32Array(input.length);
    for (let y=0;y<height;y++) {
      const row=y*width; let sum=0;
      for (let x=-r;x<=r;x++) sum+=input[row+Math.max(0,Math.min(width-1,x))];
      for (let x=0;x<width;x++) {
        temp[row+x]=sum/size;
        sum+=input[row+Math.min(width-1,x+r+1)]-input[row+Math.max(0,x-r)];
      }
    }
    for (let x=0;x<width;x++) {
      let sum=0;
      for (let y=-r;y<=r;y++) sum+=temp[Math.max(0,Math.min(height-1,y))*width+x];
      for (let y=0;y<height;y++) {
        output[y*width+x]=sum/size;
        sum+=temp[Math.min(height-1,y+r+1)*width+x]-temp[Math.max(0,y-r)*width+x];
      }
    }
    return output;
  }
  function computeFocusMap({width,height,data}) {
    if (!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>320||height>320||data.length!==width*height*4) throw new Error('Nieprawidłowy obraz analizy focus.');
    const n=width*height, short=Math.min(width,height);
    const luminance=new Float32Array(n), redGreen=new Float32Array(n), yellowBlue=new Float32Array(n), saturation=new Float32Array(n);
    for (let i=0;i<n;i++) {
      const alpha=data[i*4+3]/255;
      const r=data[i*4]/255*alpha, g=data[i*4+1]/255*alpha, b=data[i*4+2]/255*alpha;
      luminance[i]=.2126*r+.7152*g+.0722*b;
      redGreen[i]=r-g; yellowBlue[i]=(r+g)/2-b;
      saturation[i]=Math.max(r,g,b)-Math.min(r,g,b);
    }
    const raw=new Float32Array(n), fine=blur(luminance,width,height,short*.012);
    // Center-surround at two spatial scales responds to regions, not only isolated pixels.
    for (const [radius,weight] of [[short*.07,.45],[short*.22,.55]]) {
      const y=blur(luminance,width,height,radius), rg=blur(redGreen,width,height,radius);
      const yb=blur(yellowBlue,width,height,radius), sat=blur(saturation,width,height,radius);
      for (let i=0;i<n;i++) raw[i]+=weight*(.52*Math.abs(fine[i]-y[i])+.22*(Math.abs(redGreen[i]-rg[i])+Math.abs(yellowBlue[i]-yb[i]))/2+.06*Math.abs(saturation[i]-sat[i]));
    }
    const detail=new Float32Array(n), edge=new Float32Array(n);
    for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
      const i=y*width+x;
      detail[i]=Math.abs(luminance[i]-fine[i]);
      edge[i]=(Math.abs(luminance[y*width+Math.min(width-1,x+1)]-luminance[y*width+Math.max(0,x-1)])+Math.abs(luminance[Math.min(height-1,y+1)*width+x]-luminance[Math.max(0,y-1)*width+x]))/2;
    }
    const density=blur(detail,width,height,short*.025), edges=blur(edge,width,height,short*.025);
    for (let i=0;i<n;i++) raw[i]+=.13*density[i]+.07*edges[i];
    // Three box passes approximate a soft spatial kernel; never render a technical edge map.
    let smooth=raw;
    for (let i=0;i<3;i++) smooth=blur(smooth,width,height,short*.025);
    const sorted=Float32Array.from(smooth).sort(), floor=sorted[Math.floor((n-1)*.50)], top=sorted[Math.floor((n-1)*.99)];
    // Relative hierarchy with an absolute noise floor. Tiny variations must not become a red maximum.
    const spread=Math.max(0,top-floor), confidence=clamp((top-.002)/.045)*clamp(spread/.010);
    const values=new Float32Array(n); let hot=0;
    for (let i=0;i<n;i++) { values[i]=Math.pow(clamp((smooth[i]-floor)/Math.max(.015,spread)),1.35)*confidence; if(values[i]>.8)hot++; }
    // Broad tied maxima are not evidence of many strong focal points. Keep them subtle, without arbitrary tie-breaking.
    const densityScale=hot/n>.10?Math.sqrt(.10/(hot/n)):1;
    const pixels=new Uint8ClampedArray(n*4);
    for (let i=0;i<n;i++) {
      const v=values[i]*densityScale; values[i]=v;
      if(v<=.12)continue;
      const t=clamp((v-.12)/.88), warm=clamp(t*2), red=clamp(t*2-1);
      pixels[i*4]=255-6*red; pixels[i*4+1]=214-88*warm-76*red; pixels[i*4+2]=64-36*warm+12*red;
      pixels[i*4+3]=Math.round(255*.52*Math.pow(t,.75));
    }
    return {width,height,values,pixels,confidence};
  }
  if (typeof module!=='undefined' && module.exports) module.exports={computeFocusMap};
  if (typeof self!=='undefined' && typeof document==='undefined') self.onmessage=event=>{
    try {
      const result=computeFocusMap(event.data);
      self.postMessage(result,[result.values.buffer,result.pixels.buffer]);
    } catch (error) {self.postMessage({error:error.message});}
  };
})();
