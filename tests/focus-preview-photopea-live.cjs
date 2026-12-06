// Real Photopea, local plugin files, disposable PSDs and blocked OpenAI endpoints.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const crypto=require('node:crypto'),{readLayers}=require('../rasterize-psd.js');
const root=path.resolve(__dirname,'..'),plugin='https://kubixsio.github.io/KUBIXSIO-TOOLS/plugin.html';
const source=fs.readFileSync(path.join(root,'tests/rasterize-photopea-live.cjs'),'utf8');
const extract=name=>vm.runInNewContext(source.match(new RegExp('const '+name+' = (`[\\s\\S]*?`);'))[1]);
const bridge=extract('testBridge'),fixture=extract('createFixture'),readState=extract('readState');
const realImage=process.env.KTX_FOCUS_IMAGE||path.join(root,'obrobkaporadnik.jpg'),realUrl=plugin.replace('plugin.html','focus-real'+path.extname(realImage));
const report={checks:[],cases:[],errors:[],aiRequests:0};
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.KTX_TEST_BROWSER});
 let page;
 try{
  page=await browser.newPage({viewport:{width:1440,height:1100}});page.on('pageerror',e=>report.errors.push(e.message));
  await page.addInitScript(()=>{if(location.hostname==='www.photopea.com'){window.focusScripts=[];addEventListener('message',e=>{if(e.origin==='https://kubixsio.github.io'&&typeof e.data==='string')focusScripts.push(e.data);});}});
  await page.route('**/*',route=>{const u=new URL(route.request().url());
    if(u.hostname.includes('openai')||u.hostname.endsWith('workers.dev')){report.aiRequests++;return route.abort();}
    if(/doubleclick|googlesyndication|pubmatic|lijit|adnxs|media\.net/.test(u.hostname))return route.abort();
    if(u.hostname!=='kubixsio.github.io'||!u.pathname.startsWith('/KUBIXSIO-TOOLS/'))return route.continue();
    if(u.href===realUrl)return route.fulfill({body:fs.readFileSync(realImage),contentType:realImage.endsWith('.png')?'image/png':'image/jpeg',headers:{'access-control-allow-origin':'*'}});
    const name=path.basename(u.pathname);let body=fs.readFileSync(path.join(root,name));if(name==='plugin.html')body=body.toString().replace('</body>',bridge+'</body>');
    return route.fulfill({body,contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':name.endsWith('.png')?'image/png':'text/html'});
  });
  await page.addInitScript(()=>{window.focusProbe={jobs:0,workers:0,maps:[]};const Native=Worker;window.Worker=class extends Native{constructor(url,...args){super(url,...args);this.isFocus=String(url).includes('focus-map.js');if(this.isFocus){focusProbe.workers++;this.addEventListener('message',e=>{if(e.data.values)focusProbe.maps.push({width:e.data.width,height:e.data.height,values:Array.from(e.data.values),workerMs:performance.now()-this.started});});}}postMessage(...args){if(this.isFocus){focusProbe.jobs++;this.started=performance.now();}return super.postMessage(...args);}};});
  await page.goto('https://www.photopea.com/#'+encodeURIComponent(JSON.stringify({files:[realUrl],environment:{plugins:[{name:'KUBIXSIO TOOLS',url:plugin}]}})));
  await page.getByText(/^focus-real/).first().waitFor({timeout:15000});
  await page.getByRole('button',{name:'KUT',exact:true}).click({timeout:60000});
  const ui=page.frameLocator('iframe[src="'+plugin+'"]');await ui.locator('#focusPreviewOpen').waitFor({state:'attached'});
  let frame=await(await page.locator('iframe[src="'+plugin+'"]').elementHandle()).contentFrame();await frame.waitForLoadState('domcontentloaded');
  const exec=(s,f)=>frame.evaluate(([s,f])=>ktxRasterizeTest(s,f),[s,f]);
  const state=()=>exec(readState.replace('return out;','return {layers:out,active:+d.activeLayer.id,history:+d.historyStates.length};'));
  const exports=()=>page.evaluate(()=>focusScripts.filter(s=>s.includes('saveToOE("png")')).length);
  const sent=()=>page.evaluate(()=>focusScripts.filter(s=>!s.includes('KTX_RASTERIZE_POSITION|')).length);
  const open=async()=>{await frame.evaluate(()=>{window.focusStart=performance.now();window.focusReadyMs=null;const modal=document.getElementById('focusModal'),observer=new MutationObserver(()=>{if(modal.open){window.focusReadyMs=performance.now()-window.focusStart;observer.disconnect();}});observer.observe(modal,{attributes:true,attributeFilter:['open']});document.getElementById('focusPreviewOpen').click();});await ui.locator('#focusModal').waitFor();await ui.locator('#focusModal').evaluate(n=>Promise.all(n.getAnimations().map(a=>a.finished.catch(()=>{}))));};
  const close=async()=>{await ui.locator('#focusClose').click();await frame.waitForFunction(()=>!document.getElementById('focusImage').hasAttribute('src'));};
  const layout=()=>frame.evaluate(()=>{const b=id=>{const r=document.getElementById(id).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};return {modal:b('focusModal'),stage:b('focusStage'),image:b('focusImage'),controls:b('focusOriginal')};});
  const signature=()=>frame.evaluate(async()=>{const b=await(await fetch(document.getElementById('focusImage').src)).arrayBuffer();return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).join(',');});
  // Hash larger real-document exports inside the browser instead of serializing millions of numbers.
  const exportHash=format=>frame.evaluate(format=>new Promise((resolve,reject)=>{
    const marker='FOCUS_HASH|'+crypto.randomUUID();let tagged=false,bytes=null;
    const timer=setTimeout(()=>{removeEventListener('message',receive);reject(Error('Export hash timeout'));},30000);
    async function receive(e){if(e.source!==parent||e.origin!=='https://www.photopea.com')return;
      if(e.data===marker)tagged=true;else if(tagged&&e.data instanceof ArrayBuffer)bytes=e.data;
      else if(tagged&&e.data==='done'&&bytes){clearTimeout(timer);removeEventListener('message',receive);resolve(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(v=>v.toString(16).padStart(2,'0')).join(''));}
    }
    addEventListener('message',receive);parent.postMessage('app.echoToOE('+JSON.stringify(marker)+');app.activeDocument.saveToOE('+JSON.stringify(format)+');','https://www.photopea.com');
  }),format);
  const probe=()=>frame.evaluate(()=>({jobs:focusProbe.jobs,workers:focusProbe.workers,maps:focusProbe.maps.length}));
  const mapHash=()=>ui.locator('#focusHeatmap').evaluate(c=>c.toDataURL());
  const registration=async(w,h)=>{const p=await frame.evaluate(()=>{const box=id=>{const r=document.getElementById(id).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};return {image:box('focusImage'),heat:box('focusHeatmap'),stage:box('focusStage')};});assert.deepEqual(p.heat,p.image);assert.ok(Math.abs(p.image.width/p.image.height-w/h)<.001);assert.ok(p.image.width<=p.stage.width&&p.image.height<=p.stage.height);return p;};
  assert.equal(await exports(),0);assert.deepEqual(await probe(),{jobs:0,workers:0,maps:0});await ui.locator('#checkPreviewSection').evaluate(n=>{n.open=true;});assert.equal(await ui.locator('#checkPreviewSection button:disabled').count(),0);
  for(let i=0;i<60;i++){
    try{if(await exec('return app.documents.length>0;'))break;}
    catch(error){if(!/Execution context was destroyed|Frame was detached/.test(String(error)))throw error;frame=await(await page.locator('iframe[src="'+plugin+'"]').elementHandle()).contentFrame();await frame.waitForLoadState('domcontentloaded');}
    if(i===59)throw Error('Real image did not load');await page.waitForTimeout(250);
  }
  await exportHash('png');const realBefore=await state(),realPsd=await exportHash('psd'),realCount=await exports();
  await open();const realLayout=await layout(),messages=await sent(),firstMap=await mapHash();
  assert.equal(await exports(),realCount+1);assert.deepEqual(await probe(),{jobs:1,workers:1,maps:1});assert.equal(await ui.locator('#focusEnabled').getAttribute('aria-pressed'),'true');
  const stats=await frame.evaluate(()=>{const m=focusProbe.maps[0];let hot=0,shown=0,max=0;for(const v of m.values){if(v>.8)hot++;if(v>.12)shown++;max=Math.max(max,v);}return {clickToReadyMs:focusReadyMs,workerMs:m.workerMs,redFraction:hot/m.values.length,overlayFraction:shown/m.values.length,max};});
  assert.ok(stats.redFraction<.2);assert.ok(stats.max>.3);report.realGraphic=stats;
  await page.screenshot({path:path.join(root,'test-results/054-real-focus.png')});
  const composite=await frame.evaluate(()=>{const image=document.getElementById('focusImage'),heat=document.getElementById('focusHeatmap'),c=document.createElement('canvas');c.width=1280;c.height=Math.round(c.width*image.naturalHeight/image.naturalWidth);const x=c.getContext('2d');x.drawImage(image,0,0,c.width,c.height);x.drawImage(heat,0,0,c.width,c.height);return c.toDataURL().split(',')[1];});
  fs.writeFileSync(path.join(root,'test-results/054-real-focus-composite.png'),Buffer.from(composite,'base64'));
  for(let i=0;i<3;i++){await ui.locator('#focusOriginal').click();assert.equal(await ui.locator('#focusHeatmap').isVisible(),false);await ui.locator('#focusEnabled').click();assert.equal(await ui.locator('#focusHeatmap').isVisible(),true);assert.equal(await mapHash(),firstMap);assert.deepEqual(await layout(),realLayout);assert.equal(await sent(),messages);assert.equal(await exports(),realCount+1);assert.deepEqual(await probe(),{jobs:1,workers:1,maps:1});}
  await close();assert.deepEqual(await state(),realBefore);assert.equal(await exportHash('psd'),realPsd);report.realGraphic.readOnly=true;
  await exec("var d=app.documents.add(1280,720,72,'Historia focus');var l=d.artLayers.add();l.name='Historia';return true;");
  const simpleBefore=await state();assert.ok(simpleBefore.history<20);await open();await ui.locator('#focusOriginal').click();await ui.locator('#focusEnabled').click();await close();assert.deepEqual(await state(),simpleBefore);report.historyProof={before:simpleBefore.history,after:simpleBefore.history};
  for(const [w,h]of [[1920,1080],[1080,1080],[1080,1920]]){
    const script=fixture.replace('app.documents.add(128,72','app.documents.add('+w+','+h).replace('return ids;',`
      d.activeLayer=d.layers[d.layers.length-1];var bg=d.artLayers.add();bg.name='Tło testowe';d.selection.select([[0,0],[${w},0],[${w},${h}],[0,${h}]]);var ink=new SolidColor();ink.rgb.hexValue='141E32';d.selection.fill(ink);d.selection.deselect();
      var hero=d.artLayers.add();hero.name='Kolorowy obiekt';d.selection.select([[${w*.5},${h*.25}],[${w*.7},${h*.25}],[${w*.7},${h*.65}],[${w*.5},${h*.65}]]);ink.rgb.hexValue='E6AA50';d.selection.fill(ink);d.selection.deselect();return ids;`);
    const ids=await exec(script);await exec('return true;','png');let beforePsd;
    for(let i=0;i<60;i++){beforePsd=Uint8Array.from(await exec('return true;','psd'));if(readLayers(beforePsd.buffer).get(ids.text).channels.some(c=>c.bytes.length>2))break;if(i===59)throw Error('Fixture font did not render');await page.waitForTimeout(250);}
    const before=await state(),records=readLayers(beforePsd.buffer),count=await exports(),jobs=await probe();
    assert.ok(records.get(ids.decorated).mask.length);assert.ok(records.get(ids.decorated).tags.has('lfx2'));assert.ok(records.get(ids.keep).tags.has('SoLd'));
    await open();assert.equal(await exports(),count+1);const initial=await registration(w,h),first=await mapHash(),n=await sent();
    assert.equal((await probe()).jobs,jobs.jobs+1);
    await ui.locator('#focusOriginal').click();await ui.locator('#focusEnabled').click();assert.deepEqual(await registration(w,h),initial);assert.equal(await sent(),n);assert.equal(await exports(),count+1);assert.equal((await probe()).jobs,jobs.jobs+1);
    await page.setViewportSize({width:1250,height:760});await frame.waitForFunction(()=>document.getElementById('focusStage').clientHeight<500);await registration(w,h);assert.equal((await probe()).jobs,jobs.jobs+1);
    await page.setViewportSize({width:1440,height:1100});await close();assert.deepEqual(await state(),before);
    const afterPsd=Uint8Array.from(await exec('return true;','psd'));assert.deepEqual(readLayers(afterPsd.buffer),records);
    const hash=b=>crypto.createHash('sha256').update(b).digest('hex');assert.equal(hash(afterPsd),hash(beforePsd));
    await exec("var d=app.activeDocument,l=d.artLayers.add();l.name='Nowy kontrastowy obiekt';d.selection.select([[0,0],[500,0],[500,500],[0,500]]);var ink=new SolidColor();ink.rgb.hexValue='FFFFFF';d.selection.fill(ink);d.selection.deselect();return true;");
    await open();assert.notEqual(await mapHash(),first);assert.equal(await ui.locator('#focusEnabled').getAttribute('aria-pressed'),'true');await close();
    report.cases.push({width:w,height:h,registered:true,responsive:true,oneSnapshot:true,oneAnalysis:true,psdBytesIdentical:true,freshAfterEdit:true});
  }
  report.checks.push('Real colorful thumbnail: local smooth multi-signal attention overlay; original is readable, toggle reuses one PNG and one map.');
  report.checks.push('PSD bytes, masks, styles, Smart Objects, layers and history remain identical; responsive registration and freshness pass at three aspect ratios.');
  assert.deepEqual(report.errors,[]);assert.equal(report.aiRequests,0);console.log(JSON.stringify(report,null,2));
 }catch(error){if(page){report.failure=String(error);await page.screenshot({path:path.join(root,'test-results/054-harness-failure.png')});}throw error;
 }finally{fs.writeFileSync(path.join(root,'test-results/054-focus-report.json'),JSON.stringify(report,null,2));await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
