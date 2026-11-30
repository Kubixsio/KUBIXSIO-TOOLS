import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {computeFocusMap}=createRequire(import.meta.url)('../focus-map.js');
function image(color=[30,30,30],width=240,height=144) {
  const data=new Uint8ClampedArray(width*height*4);
  const rect=(x,y,w,h,c)=>{for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)data.set([...c,255],(yy*width+xx)*4);};
  rect(0,0,width,height,color);return {data,width,height,rect};
}
function region(map,x,y,w,h) {let sum=0,max=0;for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){const v=map.values[yy*map.width+xx];sum+=v;max=Math.max(max,v);}return {mean:sum/(w*h),max};}
function peak(map) {let index=0;for(let i=1;i<map.values.length;i++)if(map.values[i]>map.values[index])index=i;return {x:index%map.width,y:Math.floor(index/map.width)};}
test('focus: bright object on calm dark background is the strongest region',()=>{
 const im=image();im.rect(155,40,35,40,[245,245,245]);const map=computeFocusMap(im),p=peak(map);
 assert.ok(p.x>=145&&p.x<200&&p.y>=30&&p.y<90,JSON.stringify(p));assert.ok(region(map,155,40,35,40).max>.8);assert.ok(region(map,10,10,45,100).mean<.05);
});
test('focus: isoluminant saturated object has a hotspot, not only luminance edges',()=>{
 const im=image([54,54,54]);im.rect(45,65,35,35,[254,0,0]);const map=computeFocusMap(im),p=peak(map);
 assert.ok(p.x>=35&&p.x<90&&p.y>=55&&p.y<110,JSON.stringify(p));assert.ok(region(map,45,65,35,35).max>.5);assert.ok(region(map,170,20,40,100).mean<.05);
});
test('focus: detailed region outweighs a quiet region with the same mean brightness',()=>{
 const im=image([120,120,120]);for(let y=30;y<114;y++)for(let x=20;x<104;x++)im.rect(x,y,1,1,[(Math.floor(x/3)+Math.floor(y/3))%2?210:30,(Math.floor(x/3)+Math.floor(y/3))%2?210:30,(Math.floor(x/3)+Math.floor(y/3))%2?210:30]);
 const map=computeFocusMap(im);assert.ok(region(map,20,30,84,84).mean>region(map,140,30,84,84).mean+.1);
});
test('focus: multiple objects can have distinct hotspots and different strengths',()=>{
 const im=image();im.rect(35,35,25,30,[250,250,250]);im.rect(160,80,30,30,[130,120,100]);const map=computeFocusMap(im),a=region(map,30,30,35,40),b=region(map,155,75,40,40);
 assert.ok(a.max>.8);assert.ok(b.max>.15);assert.ok(a.max>b.max+.1,JSON.stringify({a,b}));
});
for(const color of [[0,0,0],[128,128,128],[255,255,255],[255,0,0]])test('focus: uniform '+color+' cannot create a forced hotspot',()=>{
 const map=computeFocusMap(image(color));assert.ok(Math.max(...map.values)<.01);assert.ok(map.pixels.every(value=>value===0));
});
test('focus: almost uniform one-level variation stays below the visual overlay threshold',()=>{
 const im=image([120,120,120]);im.rect(90,60,25,25,[121,121,121]);const map=computeFocusMap(im);assert.ok(Math.max(...map.values)<.12);assert.ok(map.pixels.every(value=>value===0));
});
test('focus: saturation everywhere does not alone assign attention everywhere',()=>{
 const im=image([200,30,30]);im.rect(150,45,32,32,[255,255,255]);const map=computeFocusMap(im);assert.ok(region(map,150,45,32,32).max>.7);assert.ok(region(map,0,0,60,144).mean<.05);
});
test('focus: broad equal-detail regions are not all red; heat is translucent and spatially smooth',()=>{
 const im=image([120,120,120]);for(let y=0;y<144;y++)for(let x=0;x<120;x++){const v=(Math.floor(x/3)+Math.floor(y/3))%2?230:10;im.rect(x,y,1,1,[v,v,v]);}
 const map=computeFocusMap(im);let red=0,maxNeighbor=0;
 for(let i=0;i<map.values.length;i++){if(map.values[i]>.8)red++;assert.ok(map.pixels[i*4+3]<=133);if(i%map.width)maxNeighbor=Math.max(maxNeighbor,Math.abs(map.values[i]-map.values[i-1]));}
 assert.ok(red/map.values.length<.15);assert.ok(maxNeighbor<.20,maxNeighbor);
});
test('focus: deterministic metadata-sized output, transparent empty image, no semantic claims',()=>{
 const im=image();im.rect(100,60,20,20,[230,150,30]);assert.deepEqual(computeFocusMap(im),computeFocusMap(im));
 const empty=computeFocusMap({width:1,height:1,data:new Uint8ClampedArray(4)});assert.equal(empty.values[0],0);assert.equal(empty.pixels.length,4);
 assert.throws(()=>computeFocusMap({width:4000,height:4000,data:new Uint8ClampedArray(0)}));
});
