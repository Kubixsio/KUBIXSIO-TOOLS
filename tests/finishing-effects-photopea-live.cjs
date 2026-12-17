// Real Photopea, local plugin files, disposable PSDs and blocked OpenAI endpoints.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {readLayers}=require('../rasterize-psd.js');
const root=path.resolve(__dirname,'..'),plugin='https://kubixsio.github.io/KUBIXSIO-TOOLS/plugin.html';
const source=fs.readFileSync(path.join(root,'tests/rasterize-photopea-live.cjs'),'utf8');
const extract=name=>vm.runInNewContext(source.match(new RegExp('const '+name+' = (`[\\s\\S]*?`);'))[1]);
const bridge=extract('testBridge'),readState=extract('readState');
const realUrl=plugin.replace('plugin.html','focus-real.png'),seed=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6lMkAAAAASUVORK5CYII=','base64');
const report={checks:[],cases:[],errors:[],aiRequests:0};
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.KTX_TEST_BROWSER});
 const whichRun='regression';const trace=x=>fs.appendFileSync(path.join(root,'test-results/101-trace-'+whichRun+'.txt'),JSON.stringify(x)+'\n');browser.on('disconnected',()=>trace({event:'browser disconnected'}));let frame;let page;const diagnostic={events:[],responses:[],errors:[]};
 try{
  page=await browser.newPage({viewport:{width:1440,height:1280}});page.on('pageerror',e=>{diagnostic.errors.push(e.stack);trace({pageError:e.stack});});page.on('framedetached',f=>trace({detached:f.url()}));page.on('framenavigated',f=>trace({navigated:f.url()}));page.on('crash',()=>trace({event:'PAGE_CRASH'}));page.on('close',()=>trace({event:'PAGE_CLOSE'}));await page.exposeFunction('effectTrace',trace);page.on('requestfailed',r=>trace({failed:r.url(),error:r.failure()}));page.on('response',r=>{if(r.url().includes('vignette.svg'))diagnostic.responses.push({url:r.url(),status:r.status(),type:r.headers()['content-type']});});
  await page.addInitScript(()=>{if(location.hostname==='www.photopea.com'){window.focusScripts=[];addEventListener('message',e=>{if(e.origin==='https://kubixsio.github.io'&&typeof e.data==='string')focusScripts.push(e.data);});}});
  await page.route('**/*',route=>{const u=new URL(route.request().url());
    if(u.hostname.includes('openai')||u.hostname.endsWith('workers.dev')){report.aiRequests++;return route.abort();}
    if(/doubleclick|googlesyndication|pubmatic|lijit|adnxs|media\.net/.test(u.hostname))return route.abort();
    if(u.hostname!=='kubixsio.github.io'||!u.pathname.startsWith('/KUBIXSIO-TOOLS/'))return route.continue();
    if(u.href===realUrl)return route.fulfill({body:seed,contentType:'image/png',headers:{'access-control-allow-origin':'*'}});
    const name=path.basename(u.pathname);let body=fs.readFileSync(path.join(root,name));if(name==='plugin.html')body=body.toString().replace('</body>',bridge+'</body>');
    return route.fulfill({body,contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':name.endsWith('.png')?'image/png':name.endsWith('.svg')?'image/svg+xml':name.endsWith('.psd')?'image/vnd.adobe.photoshop':'text/html'});
  });
  await page.goto('https://www.photopea.com/#'+encodeURIComponent(JSON.stringify({files:[realUrl],environment:{plugins:[{name:'KUBIXSIO TOOLS',url:plugin,w:400,h:1050}]}})));
  await page.getByText(/^focus-real/).first().waitFor({timeout:15000});
  await page.getByRole('button',{name:'KUT',exact:true}).click({timeout:60000});
  const ui=page.frameLocator('iframe[src="'+plugin+'"]');await ui.locator('#focusPreviewOpen').waitFor({state:'attached'});
  frame=await(await page.locator('iframe[src="'+plugin+'"]').elementHandle()).contentFrame();await frame.waitForLoadState('domcontentloaded');
  const exec=(s,f)=>frame.evaluate(([s,f])=>ktxRasterizeTest(s,f),[s,f]);
  const state=()=>exec(readState.replace('return out;','return {layers:out,active:+d.activeLayer.id,history:+d.historyStates.length};'));


 const results=[];
 await frame.evaluate(()=>{window.effectMessages=[];addEventListener('message',e=>{if(e.source===parent&&typeof e.data==='string'){effectMessages.push(e.data);if(e.data.startsWith('KTX_EFFECT_TRACE'))window.effectTrace({message:e.data});}});});
 const create=async(w,h)=>exec('var d=app.documents.add('+w+','+h+',72,"Effects regression");var l=d.artLayers.add();d.selection.selectAll();var c=new SolidColor();c.rgb.hexValue="5599AA";d.selection.fill(c);d.selection.deselect();return {source:String(d.source),docs:app.documents.length};');
 const run=async(kind,error=false)=>{
  const start=await frame.evaluate(()=>effectMessages.length);
  await ui.locator('[onclick="'+(kind==='final'?'runFinalLook()':'runVignette()')+'"]').click();
  await frame.waitForFunction(({start})=>effectMessages.slice(start).some(x=>x.startsWith('KTX_EFFECT_OK|')||x.startsWith('KTX_EFFECT_ERROR|')),{start},{timeout:20000});
  await frame.waitForFunction(()=>finishingJob===null&&!finishingReplyDone);
  const messages=await frame.evaluate(start=>effectMessages.slice(start),start);
  assert.equal(messages.some(x=>x.startsWith('KTX_EFFECT_ERROR|')),error,JSON.stringify(messages));
  assert.ok(await frame.evaluate(()=>document.getElementById('watermarkSection')?.isConnected??document.getElementById('watermarkAdd').isConnected));
  return messages;
 };
 await create(512,288);
 const tb=fs.readFileSync(path.join(root,'final-look.psd'));const template=readLayers(tb.buffer.slice(tb.byteOffset,tb.byteOffset+tb.byteLength));const curve=[...template.values()].find(l=>l.tags.has('curv')).tags.get('curv');

 for(let i=0;i<3;i++){
  console.log('Final repeat '+i);await run('final');const st=await state();const groups=st.layers.filter(l=>l.name==='FINAL LOOK');assert.equal(groups.length,i+1);assert.ok(groups.every(l=>Math.abs(l.opacity-70)<0.4));
  const psd=new Uint8Array(await exec('return true;','psd'));const layers=readLayers(psd.buffer);const curves=[...layers.values()].filter(l=>l.tags.has('curv'));assert.equal(curves.length,i+1);for(const l of curves)assert.deepEqual(l.tags.get('curv'),curve);
  await ui.locator('#watermarkSection summary').click();await ui.locator('#watermarkSection summary').click();
  results.push({kind:'final',repeat:i+1,panelResponsive:true,editableCurves:true,originalCurveBytes:true});
 }
 for(const [w,h]of [[1920,1080],[1001,667],[480,960],[1600,400]]){
  const before=await create(w,h);await run('vignette');
  const result=await exec('var d=app.activeDocument,l=d.activeLayer,b=l.bounds;return {id:Number(l.id),name:l.name,opacity:Number(l.opacity),blend:String(l.blendMode),bounds:[b[0].value,b[1].value,b[2].value,b[3].value],docs:app.documents.length};');
  assert.equal(result.name,'WINIETA');assert.equal(result.blend,'norm');assert.ok(Math.abs(result.opacity-20)<0.4);assert.equal(result.docs,before.docs);for(let n=0;n<4;n++)assert.ok(Math.abs(result.bounds[n]-[0,0,w,h][n])<=1);
  results.push({kind:'vignette',w,h,...result});
 }
 const original=await frame.evaluate(()=>placeFinishingEffect.toString());
 await create(640,360);const before=await state();
 await frame.evaluate(source=>{window.placeFinishingEffect=new Function('return '+source.replace('layer.resize(dw/lw*100,dh/lh*100,AnchorPosition.MIDDLECENTER);','return "REGRESSION_FORCED_RESIZE_ERROR";'))();},original);
 await run('vignette',true);assert.match(await ui.locator('#status').textContent(),/Błąd/);assert.deepEqual((await state()).layers,before.layers);
 await frame.evaluate(source=>{window.placeFinishingEffect=new Function('return '+source)();},original);
 results.push({rollbackAfterNativeFailure:true});

 const failureDoc=await create(640,360),failureState=await state(),errorsBefore=diagnostic.errors.length;
 await frame.evaluate(source=>{window.placeFinishingEffect=new Function('return '+source.replace('layer.resize(dw/lw*100,dh/lh*100,AnchorPosition.MIDDLECENTER);','var missing=null;missing.as("px");'))();},original);
 await ui.locator('[onclick="runVignette()"]').click();
 await frame.waitForFunction(()=>finishingJob===null&&!finishingReplyDone,null,{timeout:35000});
 assert.match(await ui.locator('#status').textContent(),/Błąd/);
 assert.deepEqual((await state()).layers,failureState.layers);
 assert.equal(await exec('return app.documents.length;'),failureDoc.docs);
 assert.equal(diagnostic.errors.length,errorsBefore+1);assert.match(diagnostic.errors.at(-1),/TypeError/);
 await frame.evaluate(source=>{window.placeFinishingEffect=new Function('return '+source)();},original);
 await run('vignette');
 results.push({rollbackAfterInterpreterException:true,temporarySourceClosed:true,recoveryInSamePanel:true});
 assert.equal(diagnostic.errors.length,1);assert.equal(report.aiRequests,0);
 fs.writeFileSync(path.join(root,'test-results/101-effects-native-report.json'),JSON.stringify({results,expectedInjectedInterpreterErrors:diagnostic.errors.length,unexpectedErrors:0,paidOpenAIRequests:0},null,2));
 console.log(JSON.stringify(results,null,2));
 }catch(e){console.log(JSON.stringify({diagnostic,probe:await frame.evaluate(()=>({messages:effectMessages,job:finishingJob,status:document.getElementById('status').textContent})).catch(()=>null)},null,2));trace({error:e.message,diagnostic});throw e;}finally{await browser.close();}}
 main().catch(e=>{console.error(e);process.exitCode=1;});
