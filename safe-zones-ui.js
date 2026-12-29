(function(){
  'use strict';
  const root=document.getElementById('safeZones'),api=window.ktxSafeZones;if(!root||!api)return;
  const toggle=document.getElementById('safeZonesToggle'),status=document.getElementById('safeZonesStatus');
  const buttons={youtube:document.getElementById('safeZonesYoutube'),margins:document.getElementById('safeZonesMargins'),both:document.getElementById('safeZonesBoth')};
  let mode='both',busy=false,timer=null,refreshing=null;try{const saved=localStorage.getItem('kubixsio-safe-zones-mode-v1');if(buttons[saved])mode=saved;}catch(_){}
  let preferred=mode;
  function render(active){for(const [key,b]of Object.entries(buttons))b.setAttribute('aria-pressed',String(mode===key));toggle.textContent=active?'Ukryj Safe Zones':'Pokaż Safe Zones';toggle.setAttribute('aria-pressed',String(!!active));}
  function lock(value){busy=value;toggle.disabled=value;for(const b of Object.values(buttons))b.disabled=value;}
  function showState(state){mode=state.active&&buttons[state.mode]?state.mode:preferred;render(state.active);}
  async function refresh(){if(!root.open||busy||refreshing)return;refreshing=(async()=>{try{const state=await api.inspect();if(!busy)showState(state);status.textContent='';}catch(e){if(!/Poczekaj/.test(e.message)){render(false);status.textContent=e.message;}}})();try{await refreshing;}finally{refreshing=null;}}
  async function change(kind,value=mode){if(busy)return;lock(true);try{if(refreshing)await refreshing;mode=value;if(kind==='update'){preferred=value;try{localStorage.setItem('kubixsio-safe-zones-mode-v1',mode);}catch(_){}}render(toggle.getAttribute('aria-pressed')==='true');status.textContent='Aktualizuję Safe Zones…';const state=await api[kind](mode);showState(state);status.textContent='';}catch(e){status.textContent=e.message;}finally{lock(false);}}
  for(const [key,b]of Object.entries(buttons))b.addEventListener('click',()=>change('update',key));toggle.addEventListener('click',()=>change('toggle'));
  root.addEventListener('toggle',()=>{clearInterval(timer);timer=null;if(root.open){refresh();timer=setInterval(refresh,1500);}});
  addEventListener('pagehide',()=>clearInterval(timer),{once:true});render(false);
})();
