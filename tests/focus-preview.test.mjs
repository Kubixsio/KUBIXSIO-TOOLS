import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const root=new URL('../',import.meta.url);
const source=await readFile(new URL('check-preview.test.mjs',import.meta.url),'utf8');
const harness=vm.runInNewContext(source.match(/const harness=(`[\s\S]*?`);/)[1]);
test('Focus Preview: isolated local analysis, cached overlay, responsive registration and error recovery',{timeout:120000},async t=>{
 const server=http.createServer(async(req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname;if(p==='/')return res.end(harness);if(!/^\/[\w.-]+$/.test(p))throw Error('Invalid path');res.setHeader('Content-Type',p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':'text/html');res.end(await readFile(new URL(p.slice(1),root)));}catch{res.writeHead(404).end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try {
  browser=await chromium.launch({headless:true,executablePath:process.env.KTX_TEST_BROWSER||undefined});const page=await browser.newPage({viewport:{width:1000,height:1000}}),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
  await page.addInitScript(()=>{
    window.focusTest={workers:0,jobs:0,maps:[]};const Native=window.Worker;
    window.Worker=class extends Native {constructor(url,...args){super(url,...args);if(String(url).includes('focus-map.js')){focusTest.workers++;this.addEventListener('message',e=>{if(e.data.values)focusTest.maps.push({width:e.data.width,height:e.data.height,values:Array.from(e.data.values)});});}}postMessage(...args){focusTest.jobs++;return super.postMessage(...args);}};
  });
  await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await page.goto('http://127.0.0.1:'+server.address().port);
  const frame=page.frames().find(f=>f.url().endsWith('/plugin.html'));await frame.waitForLoadState('domcontentloaded');const ui=page.frameLocator('#plugin'),modal=ui.locator('#focusModal');
  await page.evaluate(()=>{bytes=function(){const c=document.createElement('canvas');c.width=doc.width;c.height=doc.height;const x=c.getContext('2d');x.fillStyle='#1E2832';x.fillRect(0,0,c.width,c.height);x.fillStyle=version?'#EEEEEE':'#FFDD66';x.fillRect(c.width*(version?.65:.25),c.height*.3,c.width*.13,c.height*.24);return Uint8Array.from(atob(c.toDataURL().split(',')[1]),v=>v.charCodeAt(0));};});
  const open=async()=>{await ui.locator('#focusPreviewOpen').click();await modal.waitFor();},close=async()=>{await ui.locator('#focusClose').click();await frame.waitForFunction(()=>!document.getElementById('focusImage').hasAttribute('src'));};
  const counts=()=>frame.evaluate(()=>({workers:focusTest.workers,jobs:focusTest.jobs,maps:focusTest.maps.length}));
  const exports=()=>page.evaluate(()=>window.exports),sent=()=>page.evaluate(()=>scripts.filter(s=>!s.includes('KTX_RASTERIZE_POSITION|')).length);
  const layout=()=>frame.evaluate(()=>{const box=id=>{const r=document.getElementById(id).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};return {image:box('focusImage'),heat:box('focusHeatmap'),composite:box('focusComposite'),stage:box('focusStage'),modal:box('focusModal')};});
  const aligned=async(w,h)=>{const p=await layout();assert.deepEqual(p.heat,p.image);assert.deepEqual(p.composite,p.image);assert.ok(Math.abs(p.image.width/p.image.height-w/h)<.001);assert.ok(p.image.width<=p.stage.width&&p.image.height<=p.stage.height);assert.ok(Math.abs(p.image.x+p.image.width/2-p.stage.x-p.stage.width/2)<1);assert.ok(Math.abs(p.image.y+p.image.height/2-p.stage.y-p.stage.height/2)<1);};
  const mapHash=()=>ui.locator('#focusHeatmap').evaluate(c=>c.toDataURL());
  await t.test('all five checks are active; startup has no snapshot, Worker, map or API',async()=>{
    assert.equal(await exports(),0);assert.deepEqual(await counts(),{workers:0,jobs:0,maps:0});assert.ok(!requests.some(u=>u.includes('focus-map.js')));await ui.locator('#checkPreviewSection').evaluate(n=>{n.open=true;});assert.equal(await ui.locator('#checkPreviewSection button:disabled').count(),0);assert.equal(await ui.locator('#focusPreviewOpen').isEnabled(),true);assert.equal(await ui.locator('#focusImage').getAttribute('src'),null);
  });
  await t.test('double click captures once and only disables the local button',async()=>{
    await page.evaluate(()=>delay=200);await ui.locator('#focusPreviewOpen').evaluate(b=>{b.click();b.click();});assert.equal(await ui.locator('#focusPreviewOpen').isDisabled(),true);
    for(const id of ['rasterizeScan','layerCleanerScan','thumbnailPreviewOpen','grayscaleCheckOpen','blurCheckOpen','contrastCheckOpen'])assert.equal(await ui.locator('#'+id).isEnabled(),true);
    await modal.waitFor();assert.equal(await exports(),1);assert.deepEqual(await counts(),{workers:1,jobs:1,maps:1});assert.equal(await ui.locator('#focusEnabled').getAttribute('aria-pressed'),'true');assert.equal(await ui.locator('#focusHeatmap').isVisible(),true);
  });
  let firstHash,url,initial;
  await t.test('map is generated by the real Worker at bounded resolution with a spatially correct hotspot',async()=>{
    const result=await frame.evaluate(()=>focusTest.maps[0]);assert.equal(result.width,320);assert.equal(result.height,180);let index=0;for(let i=1;i<result.values.length;i++)if(result.values[i]>result.values[index])index=i;
    assert.ok(index%result.width>320*.2&&index%result.width<320*.43);assert.ok(Math.floor(index/result.width)>180*.2&&Math.floor(index/result.width)<180*.65);
    await aligned(1920,1080);firstHash=await mapHash();url=await ui.locator('#focusImage').getAttribute('src');initial=await layout();
  });
  await t.test('Original and Focus only hide/show the same heatmap, without recomputation or Photopea commands',async()=>{
    const messages=await sent(),before=await counts();
    for(let i=0;i<3;i++){await ui.locator('#focusOriginal').click();assert.equal(await ui.locator('#focusHeatmap').isVisible(),false);assert.equal(await ui.locator('#focusOriginal').getAttribute('aria-pressed'),'true');assert.equal(await ui.locator('#focusImage').getAttribute('src'),url);await ui.locator('#focusEnabled').click();assert.equal(await ui.locator('#focusHeatmap').isVisible(),true);assert.equal(await mapHash(),firstHash);assert.deepEqual(await layout(),initial);}
    assert.deepEqual(await counts(),before);assert.equal(await exports(),1);assert.equal(await sent(),messages);
  });
  await t.test('resize keeps overlay and original registered without recomputation',async()=>{
    const before=await counts();await page.locator('#plugin').evaluate(e=>{e.style.width='280px';e.style.height='480px';});await frame.waitForFunction(()=>document.getElementById('focusStage').clientWidth<250);await aligned(1920,1080);assert.deepEqual(await counts(),before);
    await page.locator('#plugin').evaluate(e=>{e.style.width='420px';e.style.height='800px';});await frame.waitForFunction(()=>document.getElementById('focusStage').clientWidth>300);await aligned(1920,1080);
  });
  await t.test('closing frees rasters and reopening captures and analyzes the edited image once at FOCUS',async()=>{
    await ui.locator('#focusOriginal').click();await close();assert.equal(await ui.locator('#focusImage').getAttribute('src'),null);assert.equal(await ui.locator('#focusHeatmap').evaluate(c=>c.width),1);
    await page.evaluate(()=>{version++;delay=10;});await open();assert.equal(await exports(),2);assert.deepEqual(await counts(),{workers:2,jobs:2,maps:2});assert.equal(await ui.locator('#focusEnabled').getAttribute('aria-pressed'),'true');assert.notEqual(await mapHash(),firstHash);await close();
  });
  for(const [w,h]of [[1080,1080],[1080,1920],[1600,400]])await t.test('overlay registration and exact aspect ratio '+w+'×'+h,async()=>{await page.evaluate(([w,h])=>{doc.width=w;doc.height=h;},[w,h]);await open();await aligned(w,h);await close();});
  await t.test('AI notes, previous reviews, statuses and previews stay unchanged',async()=>{
    await frame.evaluate(async()=>{const s=ktxAiReviewSession,c=await s.capture({disableButtons:false});await s.acceptPreview(c);await s.setNotes('Moje uwagi');});const state=()=>frame.evaluate(()=>JSON.stringify(ktxAiReviewSession.getState(),(k,v)=>v instanceof Blob?{size:v.size,type:v.type}:v));const before=await state();await open();await ui.locator('#focusOriginal').click();await close();assert.equal(await state(),before);
  });
  await t.test('worker failure reports an error and permits retry without an empty modal',async()=>{
    await page.route('**/focus-map.js*',r=>r.abort());await ui.locator('#focusPreviewOpen').click();await ui.locator('#focusStatus').filter({hasText:'Nie udało się'}).waitFor();assert.equal(await modal.isVisible(),false);assert.equal(await ui.locator('#focusPreviewOpen').isEnabled(),true);assert.equal(await ui.locator('#focusImage').getAttribute('src'),null);await page.unroute('**/focus-map.js*');await open();await page.keyboard.press('Escape');await modal.waitFor({state:'hidden'});
  });
  await t.test('missing document does not analyze, export or open the modal',async()=>{
    await page.evaluate(()=>doc=null);const n=await exports(),before=await counts();await ui.locator('#focusPreviewOpen').click();await ui.locator('#focusStatus').filter({hasText:'Brak otwartego dokumentu'}).waitFor();assert.equal(await exports(),n);assert.deepEqual(await counts(),before);assert.equal(await modal.isVisible(),false);assert.equal(await ui.locator('#focusPreviewOpen').isEnabled(),true);
  });
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});
