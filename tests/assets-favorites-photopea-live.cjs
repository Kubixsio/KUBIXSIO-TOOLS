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
 const whichRun='regression';const trace=x=>fs.appendFileSync(path.join(root,'test-results/101-trace-'+whichRun+'.txt'),JSON.stringify(x)+'\n');browser.on('disconnected',()=>trace({event:'browser disconnected'}));let frame;let page;let releaseHelper;const helperGate=new Promise(resolve=>releaseHelper=resolve);const diagnostic={events:[],responses:[],errors:[]};
 try{
  page=await browser.newPage({viewport:{width:1440,height:1280}});let popupCount=0;page.on('popup',()=>popupCount++);page.on('pageerror',e=>{diagnostic.errors.push(e.stack);trace({pageError:e.stack});});page.on('framedetached',f=>trace({detached:f.url()}));page.on('framenavigated',f=>trace({navigated:f.url()}));page.on('crash',()=>trace({event:'PAGE_CRASH'}));page.on('close',()=>trace({event:'PAGE_CLOSE'}));await page.exposeFunction('effectTrace',trace);page.on('requestfailed',r=>trace({failed:r.url(),error:r.failure()}));page.on('response',r=>{if(r.url().includes('vignette.svg'))diagnostic.responses.push({url:r.url(),status:r.status(),type:r.headers()['content-type']});});
  await page.addInitScript(()=>{if(location.hostname==='www.photopea.com'){window.focusScripts=[];addEventListener('message',e=>{if(e.origin==='https://kubixsio.github.io'&&typeof e.data==='string')focusScripts.push(e.data);});}});
  await browser.contexts()[0].route('**/*',async route=>{const u=new URL(route.request().url());
    if(u.hostname.includes('openai')||u.hostname.endsWith('workers.dev')){report.aiRequests++;return route.abort();}
    if(/doubleclick|googlesyndication|pubmatic|lijit|adnxs|media\.net/.test(u.hostname))return route.abort();
    if(u.hostname!=='kubixsio.github.io'||!u.pathname.startsWith('/KUBIXSIO-TOOLS/'))return route.continue();
    if(u.href===realUrl)return route.fulfill({body:seed,contentType:'image/png',headers:{'access-control-allow-origin':'*'}});
    const name=path.basename(u.pathname);let body=fs.readFileSync(path.join(root,name));if(name==='plugin.html')body=body.toString().replace('</body>',bridge+'</body>');if(name==='assets-helper.js')await helperGate;
    return route.fulfill({body,contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':name.endsWith('.png')?'image/png':name.endsWith('.svg')?'image/svg+xml':name.endsWith('.psd')?'image/vnd.adobe.photoshop':'text/html'});
  });
  await page.goto('https://www.photopea.com/#'+encodeURIComponent(JSON.stringify({files:[realUrl],environment:{plugins:[{name:'KUBIXSIO TOOLS',url:plugin,w:400,h:1050}]}})));
  await page.getByText(/^focus-real/).first().waitFor({timeout:15000});
  await page.getByRole('button',{name:'KUT',exact:true}).click({timeout:60000});
  const ui=page.frameLocator('iframe[src="'+plugin+'"]');await ui.locator('#focusPreviewOpen').waitFor({state:'attached'});
  frame=await(await page.locator('iframe[src="'+plugin+'"]').elementHandle()).contentFrame();await frame.waitForLoadState('domcontentloaded');
  const exec=(s,f)=>frame.evaluate(([s,f])=>ktxRasterizeTest(s,f),[s,f]);
  const state=()=>exec(readState.replace('return out;','return {layers:out,active:+d.activeLayer.id,history:+d.historyStates.length};'));



 const favoritesSeed=await frame.evaluate(async()=>{
  const libraries=[{id:'native-a',name:'Biblioteka testowa A',enabled:true,status:'ready'},{id:'native-b',name:'Biblioteka testowa B',enabled:true,status:'ready'}],files=[],groups={},buffers={};
  for(let i=0;i<3;i++){const c=document.createElement('canvas');c.width=160;c.height=90;const x=c.getContext('2d');x.fillStyle=['#7DDFFF','#FFAF47','#D8E5EF'][i];x.fillRect(20,25,120,40);x.fillStyle='#FFFFFF';x.fillRect(40,40,80,10);const name=['Dym testowy.png','Strzała testowa.png','Światło testowe.png'][i],libraryId=i%2?'native-a':'native-b',path=['Folder '+i,name],id=libraryId+':'+JSON.stringify(path);files.push({id,libraryId,name,path,favorite:true,count:0,lastUsed:0});const key=libraryId+':'+JSON.stringify(path.slice(0,-1));groups[key]={key,id:libraryId,path:path.slice(0,-1),version:5,complete:true,folders:[],items:[{...files[i],format:'PNG',preview:c.toDataURL(),width:160,height:90}]};buffers[id]=Array.from(new Uint8Array(await(await fetch(c.toDataURL())).arrayBuffer()));}
  localStorage.setItem('kubixsio-assets-panel-v1',JSON.stringify({libraries,files,lastLibrary:null}));localStorage.setItem('kubixsio-assets-favorites-v1',JSON.stringify(Object.fromEntries(files.map(f=>[f.id,true]))));localStorage.setItem('kubixsio-assets-directories-ready-v5',JSON.stringify(Object.fromEntries(Object.keys(groups).map(k=>[k,true]))));
  await new Promise((resolve,reject)=>{const r=indexedDB.open('kubixsio-assets-directories-v5',1);r.onupgradeneeded=()=>r.result.createObjectStore('directories',{keyPath:'key'});r.onsuccess=()=>{const tx=r.result.transaction('directories','readwrite');Object.values(groups).forEach(g=>tx.objectStore('directories').put(g));tx.oncomplete=()=>{r.result.close();resolve()}};r.onerror=()=>reject(r.error)});
  return {libraries,files,buffers};
 });
 await frame.evaluate(()=>location.reload());await ui.locator('#assetsEntry').waitFor({state:'attached'});
 assert.equal(await ui.locator('#assetsFavoriteGrid img').count(),0);
 const tools=await ui.locator('#layersTools').evaluate(n=>[...n.children].map(c=>c.id||c.querySelector('button').id));assert.deepEqual(tools,['rasterize','characterAuto','colorMatchOpen','folderButton']);
 const cleanPosition=await ui.locator('#cleanerSection').evaluate(n=>n.nextElementSibling.id);assert.equal(cleanPosition,'lightReference');
 const color=await ui.locator('#rasterizeScan').evaluate(n=>getComputedStyle(n).backgroundColor),ordinary=await ui.locator('#folderButton').evaluate(n=>getComputedStyle(n).backgroundColor);assert.equal(color,ordinary);
 await ui.locator('#layersSection').screenshot({path:path.join(root,'test-results/102-main-tools.png')});
 await ui.locator('#assetsEntry').click();await frame.waitForFunction(()=>document.querySelectorAll('#assetsFavoriteGrid img').length===3);assert.equal(await ui.locator('#assetsFavoriteGrid .assets-tile').count(),3);
 await ui.locator('#assetsFavoriteSection').screenshot({path:path.join(root,'test-results/102-favorites-photopea.png')});
 await exec('var d=app.documents.add(1280,720,72,"Favorite import");var l=d.artLayers.add();d.selection.selectAll();var c=new SolidColor();c.rgb.hexValue="335577";d.selection.fill(c);d.selection.deselect();return true;');const before=await state();
 const popupPromise=page.waitForEvent('popup');await ui.locator('#assetsFavoriteGrid .assets-tile-open').first().click();const popup=await popupPromise;await popup.waitForFunction(()=>document.getElementById('helperContent'));await popup.evaluate(async seed=>{
 const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('kubixsio-assets-v1',2);r.onupgradeneeded=()=>{for(const n of ['libraries','files','cache','settings'])if(!r.result.objectStoreNames.contains(n))r.result.createObjectStore(n,{keyPath:n==='settings'?'key':'id'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
 await new Promise(resolve=>{const tx=db.transaction(['libraries','files','cache'],'readwrite');seed.libraries.forEach(lib=>tx.objectStore('libraries').put(lib));seed.files.forEach(file=>{tx.objectStore('files').put(file);tx.objectStore('cache').put({id:file.id,name:file.name,buffer:new Uint8Array(seed.buffers[file.id]).buffer})});tx.oncomplete=resolve;});db.close();
 },favoritesSeed);releaseHelper();await ui.locator('#status').filter({hasText:'jako Smart Object'}).waitFor({timeout:30000});
 const after=await state(),added=after.layers.filter(l=>!before.layers.some(b=>b.id===l.id));assert.equal(added.length,1);assert.equal(added[0].kind,1);assert.ok(added[0].visible);await popup.close();
 await ui.locator('#assetsFavoriteGrid .assets-tile-fav').last().click();assert.equal(await ui.locator('#assetsFavoriteGrid .assets-tile').count(),2);
 await frame.evaluate(()=>location.reload());await ui.locator('#assetsEntry').waitFor({state:'attached'});await ui.locator('#assetsEntry').click();await frame.waitForFunction(()=>document.querySelectorAll('#assetsFavoriteGrid img').length===2);
 await page.reload();await page.getByRole('button',{name:'KUT',exact:true}).click({timeout:60000});await ui.locator('#assetsEntry').waitFor();frame=await(await page.locator('iframe[src="'+plugin+'"]').elementHandle()).contentFrame();await ui.locator('#assetsEntry').click();await frame.waitForFunction(()=>document.querySelectorAll('#assetsFavoriteGrid img').length===2);
 assert.deepEqual(diagnostic.errors,[]);assert.equal(report.aiRequests,0);assert.equal(popupCount,1);const result={tools,cleanerBeforeGuide:true,rasterStandardColor:true,legacyFavorites:3,persistedAfterPanelAndPhotopeaReload:2,helperOnlyOpenedForImport:true,importedLayer:added[0],errors:diagnostic.errors,paidOpenAIRequests:0};fs.writeFileSync(path.join(root,'test-results/102-favorites-native-report.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 }catch(e){console.log(JSON.stringify({errors:diagnostic.errors,status:await frame.locator('#status').textContent().catch(()=>null),message:await frame.locator('#assetsMessage').textContent().catch(()=>null),helper:await Promise.all(browser.contexts()[0].pages().filter(p=>p!==page).map(p=>p.locator('body').innerText().catch(()=>null))),native:await frame.evaluate(()=>ktxRasterizeTest('var d=app.activeDocument,out=[];for(var i=0;i<d.layers.length;i++)out.push({id:Number(d.layers[i].id),name:d.layers[i].name,kind:Number(d.layers[i].kind)});return out;')).catch(()=>null)},null,2));throw e;}finally{await browser.close();}}
 main().catch(e=>{console.error(e);process.exitCode=1;});
