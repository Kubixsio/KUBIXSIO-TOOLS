// Real Photopea, local plugin files, disposable PSDs and blocked OpenAI endpoints.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const crypto=require('node:crypto');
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
    const name=path.basename(u.pathname);let body=fs.readFileSync(path.join(root,name));if(name==='plugin-v35-extra.js'&&process.env.KTX_WM_FULL_ONLY==='1')body=fs.readFileSync(path.join(root,'test-results/102-baseline/plugin-v35-extra.js'));if(name==='plugin.html')body=body.toString().replace('</body>',bridge+'</body>');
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
 const sourceBox=await page.evaluate(async data=>{const b=await createImageBitmap(new Blob([new Uint8Array(data)],{type:'image/png'})),c=document.createElement('canvas');c.width=b.width;c.height=b.height;const x=c.getContext('2d');x.drawImage(b,0,0);const rgba=x.getImageData(0,0,c.width,c.height).data;let left=c.width,top=c.height,right=0,bottom=0;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(rgba[(y*c.width+x)*4+3]){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x+1);bottom=Math.max(bottom,y+1)}return {width:c.width,height:c.height,box:[left,top,right,bottom]};},Array.from(fs.readFileSync(path.join(root,'watermarkFULLHD.png'))));
 const fullOnly=process.env.KTX_WM_FULL_ONLY==='1';
 for(const [w,h]of [[1280,720],[1920,1080],[600,900],[1001,667]]){
  const modes=fullOnly?['full']:['corner','full'];
  for(const mode of modes){
   await exec('var d=app.documents.add('+w+','+h+',72,"Watermark 102");var l=d.artLayers.add();d.selection.selectAll();var c=new SolidColor();c.rgb.hexValue="335577";d.selection.fill(c);d.selection.deselect();return true;');
   await ui.locator('#watermarkSection').evaluate(n=>n.open=true);
   await ui.locator(mode==='corner'?'#watermarkCorner':'#watermarkFull').click();
   const opacity=mode==='corner'&&w===600?45:mode==='corner'?70:50;
   await ui.locator('#watermarkOpacity').evaluate((n,v)=>{n.value=v;n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}));},opacity);
   const before=await frame.evaluate(()=>{ktxWatermarkDiagnostics.length=0;return 0;});
   await ui.locator('#watermarkAdd').click();
   await frame.waitForFunction(before=>ktxWatermarkDiagnostics.slice(before).some(x=>x.stage==='verified'||x.stage==='error'),before,{timeout:20000});
   assert.equal(await frame.evaluate(()=>ktxWatermarkDiagnostics.at(-1).stage),'verified');
   const actual=await exec('var d=app.activeDocument,l=d.activeLayer,b=l.bounds;function p(v){return v.value==null?v:v.value}return {name:l.name,opacity:Number(l.opacity),blend:String(l.blendMode),bounds:[p(b[0]),p(b[1]),p(b[2]),p(b[3])]};');
   assert.ok(Math.abs(actual.opacity-opacity)<=100/255);assert.equal(actual.blend,mode==='full'?'over':'norm');
   if(mode==='corner'){
    const [left,top,right,bottom]=actual.bounds;assert.ok(Math.abs(right-w)<=1&&Math.abs(bottom-h)<=1,JSON.stringify(actual));
    assert.ok(left>w/2&&top>h/2);assert.ok(Math.abs((right-left)-(sourceBox.box[2]-sourceBox.box[0])*w/sourceBox.width)<=2);assert.ok(Math.abs((bottom-top)-(sourceBox.box[3]-sourceBox.box[1])*h/sourceBox.height)<=2);
   }else{assert.ok(actual.bounds.every(Number.isFinite));}
   const png=new Uint8Array(await exec('return true;','png'));const hash=crypto.createHash('sha256').update(png).digest('hex');results.push({w,h,mode,opacity,...actual,hash});
   if(mode==='corner'&&w===1280){await page.screenshot({path:path.join(root,'test-results/102-watermark.png')});fs.writeFileSync(path.join(root,'test-results/102-watermark-document.png'),png);}
  }
 }
 assert.deepEqual(diagnostic.errors,[]);assert.equal(report.aiRequests,0);fs.writeFileSync(path.join(root,'test-results/102-watermark'+(fullOnly?'-baseline':'')+'-report.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
 }finally{await browser.close();}}
 main().catch(e=>{console.error(e);process.exitCode=1;});
