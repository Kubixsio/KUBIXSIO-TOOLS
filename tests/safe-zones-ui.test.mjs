import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const root=new URL('../',import.meta.url),harness=vm.runInNewContext((await readFile(new URL('check-preview.test.mjs',import.meta.url),'utf8')).match(/const harness=(`[\s\S]*?`);/)[1]);
const stub=`
window.safeCalls={inspect:0,change:0,clean:0};window.safeFake={source:'A',active:false,mode:null};
window.ktxSafeZones={
 async inspect(){safeCalls.inspect++;if(safeFake.error)throw Error('Brak otwartego dokumentu.');return {...safeFake};},
 async update(mode){safeCalls.change++;if(safeFake.error)throw Error('Brak otwartego dokumentu.');if(safeFake.active)safeFake.mode=mode;return {...safeFake};},
 async toggle(mode){safeCalls.change++;if(window.safeHold)await new Promise(r=>window.safeRelease=r);if(safeFake.error)throw Error('Brak otwartego dokumentu.');safeFake.active=!safeFake.active;safeFake.mode=mode;return {...safeFake};},
 async captureClean(){safeCalls.clean++;return parent.bytes().buffer;}
};`;
test('Safe Zones UI: lazy activity, mode memory, independent documents and clean snapshot integration',{timeout:120000},async t=>{
 const server=http.createServer(async(req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname;if(p==='/')return res.end(harness);if(!/^\/[\w.-]+$/.test(p))throw Error('Path');let b=await readFile(new URL(p.slice(1),root));if(p==='/safe-zones.js')b=b.toString()+stub;res.setHeader('content-type',p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':p.endsWith('.png')?'image/png':'text/html');res.end(b);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.KTX_TEST_BROWSER||undefined});const page=await browser.newPage({viewport:{width:1000,height:1100}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await page.goto('http://127.0.0.1:'+server.address().port);const frame=page.frames().find(f=>f.url().endsWith('/plugin.html'));await frame.waitForLoadState('domcontentloaded');const ui=page.frameLocator('#plugin');
  const settle=()=>frame.waitForFunction(()=>!document.getElementById('safeZonesToggle').disabled);
  await t.test('startup is collapsed, BOTH is default and no document operation runs',async()=>{assert.equal(await ui.locator('#safeZones').evaluate(n=>n.open),false);assert.equal(await ui.locator('#safeZonesBoth').getAttribute('aria-pressed'),'true');assert.deepEqual(await frame.evaluate(()=>safeCalls),{inspect:0,change:0,clean:0});});
  await ui.locator('#safeZones summary').click();await frame.waitForFunction(()=>safeCalls.inspect===1);
  await t.test('show/hide, live mode updates and last preference use one toggle',async()=>{await ui.locator('#safeZonesToggle').click();await settle();assert.equal(await ui.locator('#safeZonesToggle').textContent(),'Ukryj Safe Zones');await ui.locator('#safeZonesYoutube').click();await settle();assert.equal(await frame.evaluate(()=>safeFake.mode),'youtube');assert.equal(await frame.evaluate(()=>localStorage.getItem('kubixsio-safe-zones-mode-v1')),'youtube');});
  await t.test('document switching uses current activity without changing another document',async()=>{await frame.evaluate(()=>safeFake={source:'B',active:false,mode:null});await frame.waitForFunction(()=>document.getElementById('safeZonesToggle').textContent==='Pokaż Safe Zones');await ui.locator('#safeZonesToggle').click();await settle();assert.equal(await frame.evaluate(()=>safeFake.source),'B');assert.equal(await frame.evaluate(()=>safeFake.active),true);});
  await t.test('only Safe Zones controls are locked during its operation',async()=>{await frame.evaluate(()=>safeHold=true);await ui.locator('#safeZonesToggle').click();await frame.waitForFunction(()=>typeof safeRelease==='function');assert.equal(await ui.locator('#safeZonesBoth').isDisabled(),true);assert.equal(await ui.locator('#rasterizeScan').isDisabled(),false);assert.equal(await ui.locator('#layerCleanerScan').isDisabled(),false);await frame.evaluate(()=>{safeHold=false;safeRelease();});await settle();});
  for(const width of [220,280,400])await t.test('Safe Zones fits '+width+'px panel',async()=>{await page.locator('#plugin').evaluate((n,w)=>n.style.width=w+'px',width);assert.equal(await frame.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);});
  await t.test('preview with a visible helper delegates to clean export, without a normal PNG request',async()=>{await page.evaluate(()=>{window.LayerKind={NORMAL:0};doc.layers=[{name:'Safe Zones',typename:'ArtLayer',kind:0,visible:true}];});const before=await page.evaluate(()=>exports);const capture=await frame.evaluate(async()=>{const r=await ktxDocumentSnapshot.capture();return {size:r.png.size,width:r.meta.width};});assert.ok(capture.size>100);assert.equal(capture.width,1920);assert.equal(await frame.evaluate(()=>safeCalls.clean),1);assert.equal(await page.evaluate(()=>exports),before);});
  await t.test('hidden helper keeps the existing fast PNG path',async()=>{await page.evaluate(()=>doc.layers[0].visible=false);const before=await page.evaluate(()=>exports);await frame.evaluate(()=>ktxDocumentSnapshot.capture().then(()=>true));assert.equal(await frame.evaluate(()=>safeCalls.clean),1);assert.equal(await page.evaluate(()=>exports),before+1);});
  await t.test('errors leave the controls usable and the export warning remains visible',async()=>{await frame.evaluate(()=>safeFake.error=true);await ui.locator('#safeZonesToggle').click();await settle();assert.match(await ui.locator('#safeZonesStatus').textContent(),/Brak otwartego dokumentu/);assert.match(await ui.locator('#safeZones').innerText(),/Ukryj ją przed zwykłym eksportem/);});
  await t.test('panel reload retains mode but does not inspect a document until expanded',async()=>{await frame.goto('http://127.0.0.1:'+server.address().port+'/plugin.html');await ui.locator('#safeZonesYoutube').waitFor({state:'attached'});assert.equal(await ui.locator('#safeZonesYoutube').getAttribute('aria-pressed'),'true');assert.equal(await frame.evaluate(()=>safeCalls.inspect),0);assert.equal(await ui.locator('#safeZones').evaluate(n=>n.open),false);});
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
