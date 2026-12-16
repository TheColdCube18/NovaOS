
var dispSnap=null; // Display tab: unsaved-changes snapshot (declared first; used by settingsContent during startup)

function __novaAudioInstall(){
 if(window.__novaAudio)return;
 let master=1;const media=new Set(),gains=new Set(),own=new WeakMap(),ctxGain=new WeakMap();
 const vd=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'volume');
 const eff=el=>Math.max(0,Math.min(1,(own.has(el)?own.get(el):1)*master));
 Object.defineProperty(HTMLMediaElement.prototype,'volume',{configurable:true,enumerable:true,get(){return own.has(this)?own.get(this):1},set(v){own.set(this,+v);media.add(this);vd.set.call(this,eff(this))}});
 const op=HTMLMediaElement.prototype.play;
 HTMLMediaElement.prototype.play=function(){if(!media.has(this)){media.add(this);vd.set.call(this,eff(this))}return op.apply(this,arguments)};
 const oc=AudioNode.prototype.connect;
 const gainFor=ctx=>{let g=ctxGain.get(ctx);if(!g){g=ctx.createGain();g.gain.value=master;oc.call(g,ctx.destination);ctxGain.set(ctx,g);gains.add(g)}return g};
 AudioNode.prototype.connect=function(t){const a=arguments;if(typeof AudioDestinationNode!=='undefined'&&t instanceof AudioDestinationNode&&!gains.has(this))a[0]=gainFor(t.context);return oc.apply(this,a)};
 window.__novaAudio={set(v,muted){master=muted?0:Math.max(0,Math.min(1,+v));gains.forEach(g=>g.gain.value=master);media.forEach(el=>{try{vd.set.call(el,eff(el))}catch(_){}});document.querySelectorAll('audio,video').forEach(el=>{media.add(el);try{vd.set.call(el,eff(el))}catch(_){}})}};
}
const NOVA_AUDIO_PATCH='('+__novaAudioInstall.toString()+')()';
__novaAudioInstall();
function masterState(){return{volume:(settings.volume===undefined?100:settings.volume)/100,muted:!!settings.muted}}
function audioFor(f){const w=f&&f.closest&&f.closest('.window'),a=w&&settings.appVolumes&&settings.appVolumes[w.dataset.window],m=masterState();return{channel:'nova-audio-v1',type:'state',volume:m.volume*(a?a.v/100:1),muted:m.muted||!!(a&&a.m)}}
function novaAudioApply(){try{const m=masterState();window.__novaAudio&&window.__novaAudio.set(m.volume,m.muted);document.querySelectorAll('iframe').forEach(f=>{try{f.contentWindow&&f.contentWindow.postMessage(audioFor(f),'*')}catch(_){}});try{sndIconUpdate()}catch(_){}}catch(_){}}
window.addEventListener('message',e=>{const d=e.data;if(d&&d.channel==='nova-audio-v1'&&d.type==='hello'&&e.source)try{const f=[...document.querySelectorAll('iframe')].find(x=>x.contentWindow===e.source);e.source.postMessage(audioFor(f),'*')}catch(_){}});
document.addEventListener('load',e=>{if(e.target&&e.target.tagName==='IFRAME')novaAudioApply()},true);
function novaSound(kind){
 try{if(settings.muted||settings.volume===0)return;const sys=kind==='volume'?1:(settings.sysMuted?0:(settings.sysVolume===undefined?100:settings.sysVolume)/100);if(!sys)return;const AC=window.AudioContext||window.webkitAudioContext;const c=novaSound.ctx=novaSound.ctx||new AC();if(c.state==='suspended')c.resume();
  const t=c.currentTime,tones={notify:[[880,0],[1318,.13]],volume:[[740,0]]}[kind]||[];
  tones.forEach(([f,dt])=>{const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,t+dt);g.gain.linearRampToValueAtTime(.2*sys,t+dt+.01);g.gain.exponentialRampToValueAtTime(.001,t+dt+.35);o.connect(g);g.connect(c.destination);o.start(t+dt);o.stop(t+dt+.4)})}catch(_){}
}
(()=>{
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
// ===== Performance utilities =====
const rafQueue=new Set();let rafScheduled=false;
function raf(fn){rafQueue.add(fn);if(!rafScheduled){rafScheduled=true;requestAnimationFrame(()=>{rafScheduled=false;const jobs=[...rafQueue];rafQueue.clear();for(const j of jobs)j()})}}
function throttle(fn,ms){let last=0,timer=null;return(...a)=>{const now=Date.now();const remaining=ms-(now-last);if(remaining<=0){last=now;clearTimeout(timer);timer=null;fn(...a)}else if(!timer){timer=setTimeout(()=>{last=Date.now();timer=null;fn(...a)},remaining)}}}
function debounce(fn,ms){let timer=null;return(...a)=>{clearTimeout(timer);timer=setTimeout(()=>fn(...a),ms)}}
// Idle-until-urgent: run when browser is idle, or immediately if hidden/past deadline
function idleRun(fn){if('requestIdleCallback' in window){requestIdleCallback(fn,{timeout:200})}else{setTimeout(fn,16)}}
const startBtn=$('#startBtn'),startMenu=$('#startMenu'),desktop=$('#desktop'),grid=$('#desktopGrid'),context=$('#contextMenu'),toast=$('#toast');
let topZ=10,dragIcon=null,dragWindow=null,offsetX=0,offsetY=0;
const windows=Object.fromEntries($$('.window').map(w=>[w.dataset.window,w]));
// Tray items array — declared early so closeApp can access it
const trayItems=[];
const settingsKey='nova.settings.v2';
let settings={wallpaper:0,customWallpaper:'',theme:'light',windowRadius:12,snapWindows:true,taskbarPosition:'bottom',taskbarSize:'normal',taskbarAlign:'center',taskbarOpacity:58,showClock:true,startupAnimation:true,startupSpeed:2000,startupLogo:'',taskbarMode:'normal',dockSize:54,taskbarIconSize:80,notificationPosition:'bottom-right',bootToRecovery:false,dpi:100};
try{settings={...settings,...JSON.parse(localStorage.getItem(settingsKey)||'{}')}}catch{}
// Default lock screen customization (merged with saved values)
const LOCK_DEFAULTS={
 lockWallpaper:'',lockWallpaperPreset:0,
 clockFont:"'Segoe UI', system-ui, sans-serif",clockCustomFont:'',clockSize:96,clockColor:'#ffffff',clockBold:false,clock24h:false,clockSeconds:false,clockShadow:true,clockX:50,clockY:30,
 dateFont:"'Segoe UI', system-ui, sans-serif",dateCustomFont:'',dateSize:22,dateColor:'#e8eefc',dateBold:false,dateFormat:'long',dateShadow:true,dateX:50,dateY:46,
 lockMovable:false,loadingTime:1400
};
if(!settings.lockSettings||typeof settings.lockSettings!=='object')settings.lockSettings={};
settings.lockSettings={...LOCK_DEFAULTS,...settings.lockSettings};
function saveLockSettings(){saveSettings();try{applyLockCustomization()}catch{}}
function saveSettings(){localStorage.setItem(settingsKey,JSON.stringify(settings));applySettings();try{queueSettingsFile()}catch{}}
function notify(message){toast.textContent=message;toast.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>toast.classList.remove('show'),1900)}
// ===== Notification API: always-on-top pop-up notifications =====
const ntfContainer=document.getElementById('novaNotifyContainer');
function novaNotify(opts){
 if(typeof opts==='string')opts={message:opts};
 const o=opts||{};if(!o.message&&!o.title)return;if(settings.dnd)return;if(settings.soundNotify!==false)novaSound('notify');
 const duration=Number(o.duration>=0?o.duration:4500);
 const n=document.createElement('div');n.className='nova-notification';n.setAttribute('role','alert');
 const iconBox=document.createElement('div');iconBox.className='ntf-icon';
 if(o.icon){const img=document.createElement('img');img.alt='';img.src=o.icon;iconBox.append(img)}
 else{iconBox.style.background='var(--accent)';iconBox.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z"/></svg>'}
 const body=document.createElement('div');body.className='ntf-body';
 if(o.title){const t=document.createElement('div');t.className='ntf-title';t.textContent=o.title;body.append(t)}
 if(o.message){const m=document.createElement('div');m.className='ntf-msg';m.textContent=o.message;body.append(m)}
 const close=document.createElement('button');close.className='ntf-close';close.type='button';close.innerHTML='×';close.setAttribute('aria-label','Dismiss');
 n.append(iconBox,body,close);
 let bar=null;
 if(duration>0){n.style.position='relative';bar=document.createElement('div');bar.className='ntf-bar';bar.style.width='100%';n.append(bar)}
 ntfContainer.append(n);
 requestAnimationFrame(()=>n.classList.add('show'));
 let timer=null,startTime=0,paused=false,remaining=duration;
 function startTimer(){if(duration<=0||!bar)return;startTime=Date.now();remaining=duration;bar.style.transition='width '+duration+'ms linear';requestAnimationFrame(()=>{bar.style.width='0%'})}
 function clearTimer(){clearTimeout(timer);if(bar)bar.style.transition='none'}
 function dismiss(){clearTimer();n.classList.add('closing');n.classList.remove('show');setTimeout(()=>n.remove(),200)}
 close.addEventListener('click',e=>{e.stopPropagation();dismiss()});
 n.addEventListener('pointerenter',()=>{if(duration<=0||paused||!bar)return;paused=true;clearTimer();const elapsed=Date.now()-startTime;remaining=Math.max(0,remaining-elapsed);bar.style.transition='none';const pct=Math.max(0,(remaining/duration)*100);bar.style.width=pct+'%'});
 n.addEventListener('pointerleave',()=>{if(duration<=0||!paused||!bar)return;paused=false;startTimer();const pct=Math.max(0,(remaining/duration)*100);bar.style.width=pct+'%';requestAnimationFrame(()=>{bar.style.transition='width '+remaining+'ms linear';bar.style.width='0%'})});
 if(duration>0){timer=setTimeout(dismiss,duration);startTimer()}
 return{dismiss}
}
// ===== Unpinned apps: show on taskbar when open, remove when closed =====
function ensureRunningTaskbarButton(name){
 if(tbCenter.querySelector('.tb-btn[data-open="'+CSS.escape(name)+'"]:not([data-temp])'))return;
 if(tbCenter.querySelector('.tb-btn[data-open="'+CSS.escape(name)+'"][data-temp]'))return;
 let iconSrc,label;
 if(name.startsWith('app:')){
  const app=storeData.apps.find(a=>'app:'+a.id===name);if(!app)return;
  iconSrc=appIconUrl(app);label=app.name;
 }else if(name.startsWith('html:')){
  const app=htmlApps.get(name.slice(5));if(!app)return;
  iconSrc=app.icon||iconData('html');label=app.name;
 }else{
  if(!nativeTaskbarNames[name]&&!nativeAppLabels[name])return;
  iconSrc=iconData(name);label=nativeTaskbarNames[name]||nativeAppLabels[name]||name;
 }
 const b=document.createElement('button');b.className='tb-btn';b.dataset.open=name;b.dataset.temp='1';b.title=label;b.setAttribute('aria-label',label);
 b.innerHTML='<img alt="" src="'+iconSrc+'">';b.addEventListener('click',()=>openApp(name));
 const lastPinned=[...tbCenter.querySelectorAll('.tb-btn:not([data-temp]):not(#startBtn)')].pop();
 if(lastPinned&&lastPinned.nextSibling)tbCenter.insertBefore(b,lastPinned.nextSibling);else tbCenter.append(b);
}
function removeRunningTaskbarButton(name){
 const b=tbCenter.querySelector('.tb-btn[data-open="'+CSS.escape(name)+'"][data-temp="1"]');if(b)b.remove();
}
function openApp(name){const w=windows[name];if(!w)return;clearTimeout(w._novaMinTimer);clearTimeout(w._novaCloseTimer);w.classList.remove('minimizing','closing','state-anim');if(!w.isConnected)desktop.appendChild(w);w.style.display='';w.classList.add('open');w.style.zIndex=++topZ;focusNovaWindow(w);startMenu.classList.remove('open');startBtn.classList.remove('active');ensureRunningTaskbarButton(name);if(name==='files')renderFiles();if(name==='novastore')storeRender();if(name==='rainwidgets')rwPaintPreview();if(name.startsWith('app:'))customAppLoad(w);if(name.startsWith('html:'))htmlAppLoad(w);if(name==='photos')photosOpened();if(name==='terminal')termOpened();if(name==='taskfinder')tfRefresh();updateFullscreenState();updateRunning()}

// ===== Nova dialogs: replace the browser's "This page says…" boxes =====
const FOLDER_PATH='<path d="M7 18a5 5 0 0 1 5-5h15l6 6h19a5 5 0 0 1 5 5v24a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5Z"/>';
const dialogIcons={
 question:['#76b6f6','#4c7de2','<circle cx="32" cy="32" r="22"/><path d="M26 26a6 6 0 1 1 9 5c-2 1.5-3 2.5-3 5M32 44v.5"/>'],
 warning:['#f59a5b','#e0504a','<path d="M32 9 58 53H6Z"/><path d="M32 25v14M32 46v.5"/>'],
 rename:['#76b6f6','#4c7de2','<path d="M12 52l4-14 26-26a5 5 0 0 1 7 7L23 45Z"/><path d="M38 16l7 7"/>'],
 'folder-new':['#f6c75e','#e9a43b',FOLDER_PATH+'<path d="M32 29v16M24 37h16"/>'],
 'folder-move':['#f6c75e','#e9a43b',FOLDER_PATH+'<path d="M22 38h20M36 31l7 7-7 7"/>'],
 'file-new':['#8d9ce8','#5869c8','<path d="M16 7h22l12 12v36a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3Z"/><path d="M38 7v13h12M32 31v18M23 40h18"/>'],
 bookmark:['#f6c75e','#e9a43b','<path d="M18 8h28v48L32 44 18 56Z"/>'],
 'app-new':['#8d9ce8','#5869c8','<rect x="10" y="10" width="44" height="44" rx="8"/><path d="M32 22v20M22 32h20"/>'],
 save:['#6ad3bf','#349baf','<path d="M10 10h38l8 8v36H10Z"/><path d="M20 10v14h22V10M20 54V38h24v16"/>']
};
let dialogChain=Promise.resolve();
function novaDialog(opts){const run=dialogChain.then(()=>showDialog(opts));dialogChain=run.catch(()=>{});return run}
function novaConfirm(message,o={}){return novaDialog({message,title:o.title||'Confirm',icon:o.icon||(o.danger?'warning':'question'),okText:o.okText||'OK',danger:!!o.danger})}
function novaPrompt(message,value='',o={}){return novaDialog({message,title:o.title||'Nova OS',icon:o.icon||'question',okText:o.okText||'OK',input:{value,selectName:!!o.selectName}})}
function novaForm(message,fields,o={}){return novaDialog({message,fields,validate:o.validate,title:o.title||'Nova OS',icon:o.icon||'question',okText:o.okText||'OK'})}
function novaPick(message,choices,o={}){return novaDialog({message,title:o.title||'Choose',icon:o.icon||'question',okText:o.okText||'OK',choices})}
function showDialog(o){
 return new Promise(resolve=>{
  const prevFocus=document.activeElement;
  const mk=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
  const overlay=mk('div','nova-dialog-overlay'),dlg=mk('div','nova-dialog');
  dlg.setAttribute('role','dialog');dlg.setAttribute('aria-modal','true');
  const title=mk('div','nd-title',o.title||'Nova OS');
  const body=mk('div','nd-body'),iconBox=mk('div','nd-icon'),img=document.createElement('img');img.alt='';img.src=iconData('dlg-'+(o.icon||'question'));iconBox.append(img);
  const main=mk('div','nd-main'),msg=mk('div','nd-msg',o.message||'');main.append(msg);
  let input=null,selected=0,items=[];
  if(o.input){input=mk('input','nd-input');input.type='text';input.value=o.input.value||'';input.spellcheck=false;input.setAttribute('aria-label',o.message||'Input');main.append(input)}
  let formEls=null,errBox=null;
  if(o.fields){
   formEls={};
   for(const f of o.fields){
    if(f.type==='checkbox'){
     const row=mk('label','nd-check'),cb=document.createElement('input');cb.type='checkbox';cb.checked=!!f.value;row.append(cb,document.createTextNode(' '+f.label));main.append(row);formEls[f.key]=cb;
    }else{
     const row=mk('label','nd-field');row.append(mk('span','nd-flabel',f.label));
     const el=document.createElement('input');el.className='nd-input';el.type=f.type==='file'?'file':'text';
     if(f.type==='file'&&f.accept)el.accept=f.accept;
     if(f.type!=='file'){el.value=f.value||'';el.placeholder=f.placeholder||'';el.spellcheck=false}
     row.append(el);main.append(row);formEls[f.key]=el;
    }
   }
   errBox=mk('div','nd-error');main.append(errBox);
  }
  if(o.choices){
   const list=mk('div','nd-list');
   o.choices.forEach((c,i)=>{const b=mk('button','nd-item'+(i===0?' selected':''),c.label);b.type='button';
    b.addEventListener('click',()=>pick(i));b.addEventListener('dblclick',()=>{pick(i);finish(true)});list.append(b);items.push(b)});
   main.append(list);
  }
  function pick(i){selected=i;items.forEach((b,j)=>b.classList.toggle('selected',j===i));items[i]?.scrollIntoView({block:'nearest'})}
  body.append(iconBox,main);
  const footer=mk('div','nd-footer');
  const cancel=mk('button','nd-btn','Cancel');cancel.type='button';
  const ok=mk('button','nd-btn '+(o.danger?'danger':'primary'),o.okText||'OK');ok.type='button';
  footer.append(cancel,ok);dlg.append(title,body,footer);overlay.append(dlg);document.body.append(overlay);
  function finish(accepted){
   let result;
   if(o.fields){
    if(!accepted)result=null;
    else{
     const vals={};
     for(const f of o.fields){const el=formEls[f.key];vals[f.key]=f.type==='checkbox'?el.checked:f.type==='file'?(el.files[0]||null):el.value}
     const err=o.validate?o.validate(vals):null;
     if(err){errBox.textContent=err;errBox.style.display='block';return}
     result=vals;
    }
   }else if(input)result=accepted?input.value:null;
   else if(o.choices)result=accepted?(o.choices[selected]?.value??selected):null;
   else result=!!accepted;
   document.removeEventListener('keydown',onKey,true);
   overlay.classList.add('closing');setTimeout(()=>overlay.remove(),130);
   try{prevFocus&&prevFocus.focus&&prevFocus.focus()}catch{}
   resolve(result);
  }
  function onKey(e){
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(false);return}
   if(e.key==='Enter'){
    const a=document.activeElement;
    if(a===cancel)return;           // let Cancel button handle its own Enter
    if(a&&a.classList.contains('nd-item')&&!e.isTrusted)return;
    e.preventDefault();e.stopPropagation();finish(true);return;
   }
   if(items.length&&(e.key==='ArrowDown'||e.key==='ArrowUp')){e.preventDefault();pick(Math.max(0,Math.min(items.length-1,selected+(e.key==='ArrowDown'?1:-1))));items[selected].focus();return}
   if(e.key==='Tab'){
    const f=[...dlg.querySelectorAll('input,select,button')];if(!f.length)return;
    const i=f.indexOf(document.activeElement);
    e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus();
   }
  }
  document.addEventListener('keydown',onKey,true);
  ok.addEventListener('click',()=>finish(true));cancel.addEventListener('click',()=>finish(false));
  let dialogDrag=null;title.addEventListener('pointerdown',e=>{if(e.button!==0)return;const r=dlg.getBoundingClientRect();dialogDrag={x:e.clientX,y:e.clientY,left:r.left,top:r.top};dlg.style.position='fixed';dlg.style.left=r.left+'px';dlg.style.top=r.top+'px';dlg.style.margin='0';dlg.style.transform='none';title.setPointerCapture(e.pointerId);e.preventDefault()});title.addEventListener('pointermove',e=>{if(!dialogDrag)return;dlg.style.left=Math.max(0,Math.min(innerWidth-dlg.offsetWidth,dialogDrag.left+e.clientX-dialogDrag.x))+'px';dlg.style.top=Math.max(0,Math.min(innerHeight-dlg.offsetHeight,dialogDrag.top+e.clientY-dialogDrag.y))+'px'});title.addEventListener('pointerup',()=>dialogDrag=null);title.addEventListener('pointercancel',()=>dialogDrag=null);
  overlay.addEventListener('pointerdown',e=>{e.stopPropagation()});
  overlay.addEventListener('contextmenu',e=>e.preventDefault());
  requestAnimationFrame(()=>{
   if(input){input.focus();const v=input.value,dot=v.lastIndexOf('.');input.setSelectionRange(0,o.input.selectName&&dot>0?dot:v.length)}
   else if(formEls){const f0=o.fields.find(f=>f.type!=='checkbox');if(f0)formEls[f0.key].focus();else ok.focus()}else if(items.length)items[0].focus();
   else ok.focus();
  });
 });
}

// ===== Window edge resizing (all 4 edges + 4 corners, like Windows) =====
function addResizeHandles(w){
 const uiScale=Math.max(.5,Number(getComputedStyle(document.documentElement).getPropertyValue('--ui'))||1);
 const MINW=320*uiScale,MINH=260*uiScale;
 ['n','s','e','w','ne','nw','se','sw'].forEach(dir=>{
  const h=document.createElement('div');h.className='win-edge edge-'+dir;w.appendChild(h);
  let start=null;
  h.addEventListener('pointerdown',e=>{
   if(e.button!==0||w.classList.contains('maximized'))return;
   e.preventDefault();e.stopPropagation();
   const r=w.getBoundingClientRect();
   start={x:e.clientX,y:e.clientY,left:r.left,top:r.top,width:r.width,height:r.height};
   w.style.left=r.left+'px';w.style.top=r.top+'px';w.style.width=r.width+'px';w.style.height=r.height+'px';
   w.style.zIndex=++topZ;h.setPointerCapture(e.pointerId);document.body.classList.add('resizing');
   if(settings.snapWindows!==false)showSnapGrid();
  });
  h.addEventListener('pointermove',e=>{
   if(!start)return;
   const dx=e.clientX-start.x,dy=e.clientY-start.y,right=start.left+start.width,bottom=start.top+start.height;
   let left=start.left,top=start.top,width=start.width,height=start.height;
   const area=desktop.getBoundingClientRect();
   if(dir.includes('e'))width=Math.min(Math.max(MINW,start.width+dx),area.right-start.left);
   if(dir.includes('s'))height=Math.min(Math.max(MINH,start.height+dy),area.bottom-start.top);
   if(dir.includes('w')){width=Math.max(MINW,Math.min(start.width-dx,right-area.left));left=right-width}
   if(dir.includes('n')){height=Math.max(MINH,Math.min(start.height-dy,bottom-area.top));top=bottom-height}
   w.style.left=left+'px';w.style.top=top+'px';w.style.width=width+'px';w.style.height=height+'px';
  });
  const stop=()=>{
   if(!start)return;
   const initial=start;start=null;document.body.classList.remove('resizing');
   if(settings.snapWindows===false||w.classList.contains('maximized')){hideSnapGrid();return}
   const area=desktop.getBoundingClientRect();
   const sx=Math.max(8,Number(settings.snapGridWidth)||32),sy=Math.max(8,Number(settings.snapGridHeight)||32);
   const right=initial.left+initial.width,bottom=initial.top+initial.height;
   let left=w.getBoundingClientRect().left,top=w.getBoundingClientRect().top;
   let width=w.getBoundingClientRect().width,height=w.getBoundingClientRect().height;
   const roundX=x=>area.left+Math.round((x-area.left)/sx)*sx;
   const roundY=y=>area.top+Math.round((y-area.top)/sy)*sy;
   if(dir.includes('w')){left=roundX(left);width=right-left}
   else if(dir.includes('e')){width=roundX(left+width)-left}
   else {left=roundX(left);width=roundX(left+width)-left}
   if(dir.includes('n')){top=roundY(top);height=bottom-top}
   else if(dir.includes('s')){height=roundY(top+height)-top}
   else {top=roundY(top);height=roundY(top+height)-top}
   width=Math.max(MINW,Math.min(width,area.right-left));
   height=Math.max(MINH,Math.min(height,area.bottom-top));
   left=Math.max(area.left,Math.min(left,area.right-width));
   top=Math.max(area.top,Math.min(top,area.bottom-height));
   w.classList.add('grid-snapping');
   w.style.left=left+'px';w.style.top=top+'px';w.style.width=width+'px';w.style.height=height+'px';
   const done=()=>{w.classList.remove('grid-snapping');w.removeEventListener('transitionend',onEnd)};
   const onEnd=ev=>{if(ev.target===w&&['left','top','width','height'].includes(ev.propertyName))done()};
   w.addEventListener('transitionend',onEnd);setTimeout(done,450);hideSnapGrid();
  };
  h.addEventListener('pointerup',stop);h.addEventListener('pointercancel',stop);
 });
}

function novaMotionReduced(){return !!(document.body.classList.contains('reduce-motion')||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)}
function updateFullscreenState(){try{updateWorkArea()}catch{}try{updateRunning()}catch{}const full=$$('.window.open.maximized').length>0;document.body.classList.toggle('fullscreen-app',full);if(!full)$('#taskbar').classList.remove('edge-reveal')}
function toggleWindowMaximize(w){
 clearTimeout(w._novaStateTimer);w.classList.remove('state-anim');w.classList.toggle('maximized');
 if(!novaMotionReduced()){void w.offsetWidth;w.classList.add('state-anim');w._novaStateTimer=setTimeout(()=>w.classList.remove('state-anim'),160)}
 updateFullscreenState()
}
function minimizeWindow(w){
 if(!w||!w.classList.contains('open'))return;
 clearTimeout(w._novaMinTimer);clearTimeout(w._novaCloseTimer);
 w.classList.remove('state-anim','maximized');if(!novaMotionReduced())w.classList.add('minimizing');
 // Mark it closed immediately so its taskbar running indicator disappears at once.
 w.classList.remove('open');updateFullscreenState();updateRunning();
 const finishMinimize=()=>{w.classList.remove('minimizing');w.style.display='none';updateFullscreenState();updateRunning()};
 if(novaMotionReduced())finishMinimize();else w._novaMinTimer=setTimeout(finishMinimize,195)
}
function closeApp(w){
 if(!w)return;
 if(w.dataset.child){if(w.dataset.winId&&typeof winDestroy==='function'){winDestroy(w.dataset.winId);return}}
 if(w.dataset.appId&&!w.dataset.child){try{closeChildWindows(w.dataset.appId)}catch{}}
 const trayItem=trayItems.find(t=>t.appId===w.dataset.appId||t.window===w.dataset.window);
 if(trayItem&&trayItem.keepRunning){
  clearTimeout(w._novaMinTimer);w.classList.remove('open','maximized','minimizing','closing');w.style.display='none';
  $$('.tb-btn[data-open="'+CSS.escape(w.dataset.window)+'"]').forEach(b=>b.classList.remove('active','running'));
  removeRunningTaskbarButton(w.dataset.window);updateFullscreenState();updateRunning();
  trayItem._hidden=true;if(typeof trayUpdateItem==='function')trayUpdateItem(trayItem);
  notify((trayItem.title||'App')+' moved to tray');return
 }
 clearTimeout(w._novaMinTimer);clearTimeout(w._novaCloseTimer);clearTimeout(w._novaStateTimer);
 w.classList.remove('open','maximized','minimizing','state-anim');if(!novaMotionReduced())w.classList.add('closing');
 updateFullscreenState();updateRunning();
 const finishClose=()=>{
  w.classList.remove('closing');w.style.display='none';
  // Unload embedded app content before detaching the complete window node.
  if(w.dataset.custom){const f=w.querySelector('iframe');if(f){f.src='about:blank';f.srcdoc='';delete w.dataset.loaded}}
  if(w.isConnected)w.remove();
  if(w.dataset.window){$$('.tb-btn[data-open="'+CSS.escape(w.dataset.window)+'"]').forEach(b=>b.classList.remove('active','running'));removeRunningTaskbarButton(w.dataset.window)}
  updateFullscreenState();updateRunning()
 };
 if(novaMotionReduced())finishClose();else w._novaCloseTimer=setTimeout(finishClose,195)
}
startBtn.addEventListener('click',()=>{const on=startMenu.classList.toggle('open');startBtn.classList.toggle('active',on)});
$$('[data-open]').forEach(el=>el.addEventListener('click',()=>openApp(el.dataset.open)));

function focusNovaWindow(w){if(!w)return;$$('.window.focused').forEach(x=>x.classList.remove('focused'));w.classList.add('focused')}
const snapGrid=document.createElement('div');snapGrid.id='novaSnapGrid';desktop.appendChild(snapGrid);
let snapGridFadeTimer=null;
function syncSnapGrid(){snapGrid.style.setProperty('--snap-grid-w',(Number(settings.snapGridWidth)||32)+'px');snapGrid.style.setProperty('--snap-grid-h',(Number(settings.snapGridHeight)||32)+'px')}
function showSnapGrid(){if(settings.snapWindows===false)return;clearTimeout(snapGridFadeTimer);syncSnapGrid();snapGrid.classList.add('visible')}
function hideSnapGrid(){clearTimeout(snapGridFadeTimer);if(novaMotionReduced()){snapGrid.classList.remove('visible');return}snapGridFadeTimer=setTimeout(()=>snapGrid.classList.remove('visible'),120)}
const snapGridResizeObserver=new ResizeObserver(()=>{const r=desktop.getBoundingClientRect();snapGrid.style.width=r.width+'px';snapGrid.style.height=r.height+'px';syncSnapGrid()});
snapGridResizeObserver.observe(desktop);
window.addEventListener('resize',syncSnapGrid);
function setupWindow(w){w.addEventListener('animationend',e=>{if(e.animationName==='winOpen')w.classList.add('has-opened')});if(w.style.left&&!w.dataset.defLeft)w.dataset.defLeft=w.style.left;if(w.style.top&&!w.dataset.defTop)w.dataset.defTop=w.style.top;if(w.style.width&&!w.dataset.defWidth)w.dataset.defWidth=w.style.width;if(w.style.height&&!w.dataset.defHeight)w.dataset.defHeight=w.style.height;w.addEventListener('pointerdown',()=>{w.style.zIndex=++topZ;focusNovaWindow(w);try{updateRunning()}catch{}});w.querySelector('.close').addEventListener('click',()=>closeApp(w));w.querySelector('.minimize').addEventListener('click',()=>minimizeWindow(w));w.querySelector('.maximize').addEventListener('click',()=>toggleWindowMaximize(w));addResizeHandles(w);const bar=w.querySelector('.titlebar');bar.addEventListener('dblclick',e=>{if(e.target.closest('.window-controls'))return;toggleWindowMaximize(w)});bar.addEventListener('pointerdown',e=>{if(e.target.closest('.window-controls')||w.classList.contains('maximized'))return;dragWindow=w;const r=w.getBoundingClientRect();offsetX=e.clientX-r.left;offsetY=e.clientY-r.top;showSnapGrid();bar.setPointerCapture(e.pointerId)});
bar.addEventListener('pointermove',e=>{if(!dragWindow||dragWindow!==w)return;const area=desktop.getBoundingClientRect();const maxLeft=Math.max(area.left,area.right-w.offsetWidth);const maxTop=Math.max(area.top,area.bottom-w.offsetHeight);w.style.left=Math.max(area.left,Math.min(maxLeft,e.clientX-offsetX))+'px';w.style.top=Math.max(area.top,Math.min(maxTop,e.clientY-offsetY))+'px'});
const finishWindowDrag=()=>{if(dragWindow!==w)return;dragWindow=null;hideSnapGrid();if(settings.snapWindows===false||w.classList.contains('maximized'))return;const area=desktop.getBoundingClientRect();const stepX=Math.max(8,Number(settings.snapGridWidth)||32);const stepY=Math.max(8,Number(settings.snapGridHeight)||32);const maxLeft=Math.max(area.left,area.right-w.offsetWidth);const maxTop=Math.max(area.top,area.bottom-w.offsetHeight);const rawLeft=parseFloat(w.style.left)||w.getBoundingClientRect().left;const rawTop=parseFloat(w.style.top)||w.getBoundingClientRect().top;const x=Math.max(area.left,Math.min(maxLeft,area.left+Math.round((rawLeft-area.left)/stepX)*stepX));const y=Math.max(area.top,Math.min(maxTop,area.top+Math.round((rawTop-area.top)/stepY)*stepY));w.classList.add('grid-snapping');w.style.left=x+'px';w.style.top=y+'px';const done=()=>{w.classList.remove('grid-snapping');w.removeEventListener('transitionend',onEnd)};const onEnd=ev=>{if(ev.target===w&&(ev.propertyName==='left'||ev.propertyName==='top'))done()};w.addEventListener('transitionend',onEnd);setTimeout(done,420)};
bar.addEventListener('pointerup',finishWindowDrag);bar.addEventListener('pointercancel',finishWindowDrag)}
$$('.window').forEach(setupWindow);
function bindDeskIcon(icon){icon.addEventListener('dblclick',()=>openApp(icon.dataset.app));icon.addEventListener('dragstart',e=>{dragIcon=icon;icon.classList.add('dragging');e.dataTransfer.effectAllowed='move'});icon.addEventListener('dragend',()=>{icon.classList.remove('dragging');dragIcon=null});icon.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='move'});icon.addEventListener('drop',e=>{e.preventDefault();if(!dragIcon||dragIcon===icon)return;const r=icon.getBoundingClientRect();grid.insertBefore(dragIcon,e.clientY<r.top+r.height/2?icon:icon.nextSibling)})}
// App icons are vector image assets (SVG data images), not emoji glyphs.
const iconArt={terminal:['#3a4558','#141a24','<rect x="8" y="12" width="48" height="40" rx="7"/><path d="m18 26 9 7-9 7M32 42h14"/>'],browser:['#3aa6f7','#536de7','<circle cx="32" cy="32" r="23"/><path d="M9 32h46M32 9c9 9 12 18 12 23S41 47 32 55C23 47 20 38 20 32S23 17 32 9Z"/>'],files:['#f6c75e','#e9a43b','<path d="M7 18a5 5 0 0 1 5-5h15l6 6h19a5 5 0 0 1 5 5v24a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5Z"/><path d="M7 27h50"/>'],notes:['#76b6f6','#4c7de2','<rect x="13" y="8" width="38" height="48" rx="5"/><path d="M22 21h20M22 29h20M22 37h16M22 45h12"/>'],calculator:['#8d9ce8','#5869c8','<rect x="12" y="7" width="40" height="50" rx="7"/><path d="M20 16h24v8H20zM21 33h4m8 0h4m8 0h4M21 43h4m8 0h4m8 0h4M21 51h4m8 0h4"/>'],rainwidgets:['#5ec2e8','#3a6fd8','<circle cx="32" cy="34" r="20"/><path d="M32 22v13l8 5"/><path d="M12 10l-3 6M22 6l-3 6M44 6l-3 6M54 10l-3 6"/>'],novastore:['#ff9a62','#e0507a','<path d="M13 22h38l-3 32H16Z"/><path d="M24 22v-4a8 8 0 0 1 16 0v4"/><path d="M26 36l6 6 8-10"/>'],photos:['#f48fb1','#9c6ade','<rect x="8" y="12" width="48" height="40" rx="6"/><circle cx="22" cy="26" r="5"/><path d="M8 46l14-12 10 9 9-8 15 13"/>'],settings:['#9aa9c1','#61718c','<circle cx="32" cy="32" r="11"/><path d="M32 6v7m0 38v7M6 32h7m38 0h7M13 13l5 5m28 28 5 5M51 13l-5 5M18 46l-5 5"/>'],taskfinder:['#5eb5e8','#3a7fd8','<rect x="8" y="12" width="48" height="40" rx="6"/><path d="M16 42v-8M22 42v-16M28 42v-12M34 42v-20M40 42v-10M46 42v-6"/>'],custom:['#7b8da8','#4b5f7e','<rect x="10" y="10" width="44" height="44" rx="6"/><path d="M10 21h44M20 31h24M20 39h18M20 47h14"/>'],folder:['#f6c75e','#d9972f','<path d="M6 18a5 5 0 0 1 5-5h13l5 5h14a5 5 0 0 1 5 5v19a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5Z"/><path d="M6 25h42"/>'],file:['#8fa4c4','#5f769a','<path d="M16 7h21l11 11v39H16Z"/><path d="M37 7v12h11M23 30h18M23 38h18M23 46h13"/>'],audio:['#8b77d6','#5a47a8','<path d="M36 12v31a7 7 0 1 1-5-6.7V18l20-5v26a7 7 0 1 1-5-6.7V10Z"/>'],video:['#647eaf','#3b527e','<rect x="7" y="13" width="50" height="38" rx="5"/><path d="m27 23 15 9-15 9Z"/>'],pdf:['#df7777','#b64048','<path d="M16 7h21l11 11v39H16Z"/><path d="M37 7v12h11M22 38h20M22 45h16"/>'],archive:['#9b8a75','#6e5e4b','<rect x="12" y="9" width="40" height="46" rx="4"/><path d="M12 20h40M28 20v8h8v-8M28 34h8"/>'],startup:['#5ec2a0','#2a9d6f','<path d="M32 6c7 5 12 16 12 30l-5 4-7-8-7 8-5-4C20 22 25 11 32 6Z"/><circle cx="32" cy="22" r="3.5"/>'],html:['#e8843a','#c5532a','<path d="M14 7h22l12 12v36a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3Z"/><path d="M36 7v13h12"/><path d="M22 30l-4 6 4 6M30 30l4 6-4 6"/>']};
function iconData(app){const a=iconArt[app]||iconArt.custom;const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a[0]}"/><stop offset="1" stop-color="${a[1]}"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="16" fill="url(#g)"/><g fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${a[2]}</g></svg>`;return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}
function applyIconImages(){ $$('.desk-icon').forEach(el=>{const holder=el.querySelector('.glyph');if(holder)holder.innerHTML=`<img alt="" src="${iconData(el.dataset.app||'file')}">`});$$('.tb-btn[data-open]').forEach(el=>{el.innerHTML=`<img alt="" src="${iconData(el.dataset.open==='app:custom'?'custom':el.dataset.open)}">`;el.title=el.dataset.open});$$('.app-shortcut[data-open]').forEach(el=>{const b=el.querySelector('b');if(b)b.innerHTML=`<img alt="" src="${iconData(el.dataset.open)}">`});$$('.window').forEach(w=>{const t=w.querySelector('.window-title');if(!t||t.querySelector('.title-app-icon'))return;const key=w.dataset.window;if(iconArt[key]){const img=document.createElement('img');img.className='title-app-icon';img.alt='';img.src=iconData(key);t.prepend(img)}}) }
applyIconImages();
$$('.desk-icon').forEach(bindDeskIcon);


const nativeAppLabels={browser:'Nova Browser',files:'File Explorer',notes:'Notepad',photos:'Photos',calculator:'Calculator',terminal:'Terminal',settings:'Settings',rainwidgets:'Rainwidgets',novastore:'Novo Store',taskfinder:'Task Finder'};
async function nativeAppPinned(app){if(!db)return false;const desk=await desktopFolder();if(!desk)return false;return (await allEntries()).some(e=>e.parent===desk.id&&e.type==='shortcut'&&e.targetApp===app)}
async function setNativeAppOnDesktop(app,on){if(!db){notify('Desktop storage is still starting');return}const desk=await desktopFolder();if(!desk||!nativeAppLabels[app])return;const all=await allEntries(),existing=all.filter(e=>e.parent===desk.id&&e.type==='shortcut'&&e.targetApp===app);if(on&&!existing.length){await putEntry({id:makeId(),name:uniqueName(nativeAppLabels[app],all.filter(e=>e.parent===desk.id)),type:'shortcut',targetApp:app,parent:desk.id,created:Date.now(),placed:Date.now()});notify(nativeAppLabels[app]+' pinned to desktop')}else if(!on&&existing.length){for(const e of existing)await deleteEntry(e.id);notify(nativeAppLabels[app]+' removed from desktop')}await renderDesktop()}
$$('.app-shortcut[data-open]').forEach(el=>el.addEventListener('contextmenu',async e=>{e.preventDefault();e.stopPropagation();const app=el.dataset.open;const pinned=await nativeAppPinned(app);const taskPinned=typeof isNativeTaskbarPinned==='function'?isNativeTaskbarPinned(app):true;const inTaskbar=typeof defaultTaskbar!=='undefined'&&defaultTaskbar.includes(app);showMenuAt(e,[[pinned?'Remove from desktop':'Pin to desktop',()=>setNativeAppOnDesktop(app,!pinned)],inTaskbar?[taskPinned?'Unpin from taskbar':'Pin to taskbar',()=>taskPinned?unpinNativeTaskbar(app):pinNativeTaskbar(app)]:null,['Open',()=>openApp(app)]]);}));


// Nova Browser: tabs, vertical layout, customization and persistent bookmarks.
const address=$('#address'),browserView=$('#browserView'),home=$('#browserHome'),tabsEl=$('#browserTabs'),browserShell=$('#novaBrowser');
const browserStateKey='nova.browser.v3',browserPrefsKey='nova.browser.preferences';
let browserTabs=[],activeBrowserTab=null,browserBookmarks=[];
try{const old=JSON.parse(localStorage.getItem('nova.browser.bookmarks')||'[]');browserBookmarks=Array.isArray(old)?old.map(x=>typeof x==='string'?{url:x,title:(()=>{try{return new URL(x).hostname}catch{return x}})()}:x).filter(x=>x&&typeof x.url==='string'&&x.url!=='nova://home'):[]}catch{}
// Clear the old starter bookmarks once, then preserve bookmarks the user adds from now on.
try{if(localStorage.getItem('nova.browser.clean.v1')!=='yes'){browserBookmarks=[];localStorage.setItem('nova.browser.bookmarks','[]');localStorage.setItem('nova.browser.clean.v1','yes')}}catch{browserBookmarks=[]}
let browserPrefs={theme:'system',accent:'#6576d9',tabLayout:'horizontal',searchEngine:'google',density:'comfortable'};
try{browserPrefs={...browserPrefs,...JSON.parse(localStorage.getItem(browserPrefsKey)||'{}')}}catch{}
function persistBrowserPrefs(){try{localStorage.setItem(browserPrefsKey,JSON.stringify(browserPrefs))}catch{}}
function applyBrowserPrefs(){browserShell.classList.toggle('vertical-tabs',browserPrefs.tabLayout==='vertical');browserShell.classList.toggle('compact-ui',browserPrefs.density==='compact');browserShell.classList.toggle('dark-ui',browserPrefs.theme==='dark');if(browserPrefs.theme==='light')browserShell.classList.remove('dark-ui');browserShell.style.setProperty('--browser-accent',browserPrefs.accent||'#6576d9');$('#browserTheme').value=browserPrefs.theme;$('#browserAccent').value=browserPrefs.accent;$('#browserTabLayout').value=browserPrefs.tabLayout;$('#browserSearchEngine').value=browserPrefs.searchEngine;$('#browserDensity').value=browserPrefs.density}
function browserTabNew(url='nova://home',activate=true){const t={id:'tab-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),url,history:[url],index:0,title:url==='nova://home'?'New tab':url,frame:null};browserTabs.push(t);if(activate)browserTabActivate(t.id);else renderBrowserTabs();saveBrowserState();return t}
function browserTabActivate(id){const t=browserTabs.find(x=>x.id===id);if(!t)return;activeBrowserTab=t;address.value=t.url;browserView.replaceChildren();if(t.url==='nova://home'){browserView.append(home);home.hidden=false;renderHomeBookmarks()}else{if(!t.frame){t.frame=document.createElement('iframe');t.frame.title='Browser page';t.frame.referrerPolicy='strict-origin-when-cross-origin';t.frame.loading='lazy';t.frame.allow='fullscreen; picture-in-picture';t.frame.addEventListener('load',()=>{if(activeBrowserTab===t){try{const title=t.frame.contentDocument.title;if(title)t.title=title.slice(0,48)}catch{}renderBrowserTabs()}});t.frame.src=t.url}browserView.append(t.frame)}renderBrowserTabs();updateBrowserNav()}
function renderBrowserTabs(){tabsEl.replaceChildren();browserTabs.forEach(t=>{const b=document.createElement('button');b.className='browser-tab'+(t===activeBrowserTab?' active':'');b.type='button';b.role='tab';b.setAttribute('aria-selected',String(t===activeBrowserTab));b.title=t.url;b.addEventListener('click',()=>browserTabActivate(t.id));b.addEventListener('auxclick',e=>{if(e.button===1){e.preventDefault();e.stopPropagation();browserTabClose(t.id)}});const label=document.createElement('span');label.className='browser-tab-label';label.textContent=t.title||'New tab';const close=document.createElement('span');close.className='browser-tab-close';close.textContent='×';close.title='Close tab';close.addEventListener('click',e=>{e.stopPropagation();browserTabClose(t.id)});b.append(label,close);tabsEl.append(b)});const add=document.createElement('button');add.className='browser-tab-add';add.type='button';add.textContent='+';add.title='New tab (Ctrl+T)';add.addEventListener('click',()=>browserTabNew());tabsEl.append(add)}
function browserTabClose(id){const i=browserTabs.findIndex(t=>t.id===id);if(i<0)return;const wasActive=browserTabs[i]===activeBrowserTab,t=browserTabs[i];if(t.frame){t.frame.src='about:blank';t.frame.remove();t.frame=null}browserTabs.splice(i,1);if(!browserTabs.length)browserTabNew();else if(wasActive)browserTabActivate(browserTabs[Math.min(i,browserTabs.length-1)].id);else renderBrowserTabs();saveBrowserState()}
function normalizeBrowserUrl(raw){let url=raw.trim();if(!url)return '';if(url==='nova://home')return url;if(!/^https?:\/\//i.test(url))url=url.includes('.')&&!url.includes(' ')?'https://'+url:(browserPrefs.searchEngine==='bing'?'https://www.bing.com/search?q=':browserPrefs.searchEngine==='duck'?'https://duckduckgo.com/?q=':'https://www.google.com/search?q=')+encodeURIComponent(url);try{const u=new URL(url);return ['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}}
function navigate(raw,addHistory=true){const t=activeBrowserTab||browserTabNew();const url=normalizeBrowserUrl(raw);if(!url)return;t.url=url;t.title=url==='nova://home'?'New tab':new URL(url).hostname;if(addHistory){t.history=t.history.slice(0,t.index+1);t.history.push(url);t.index=t.history.length-1}if(t.frame){t.frame.src='about:blank';t.frame.remove();t.frame=null}browserTabActivate(t.id);address.value=url;saveBrowserState()}
function browserHistory(step){const t=activeBrowserTab;if(!t)return;const i=t.index+step;if(i<0||i>=t.history.length)return;t.index=i;t.url=t.history[i];if(t.frame){t.frame.src='about:blank';t.frame.remove();t.frame=null}browserTabActivate(t.id);saveBrowserState()}
function saveBrowserState(){try{localStorage.setItem(browserStateKey,JSON.stringify(browserTabs.map(t=>({url:t.url,history:t.history,index:t.index,title:t.title}))));localStorage.setItem('nova.browser.bookmarks',JSON.stringify(browserBookmarks))}catch{}}
function updateBrowserNav(){const t=activeBrowserTab;$('#backBtn').disabled=!t||t.index<=0;$('#forwardBtn').disabled=!t||t.index>=t.history.length-1;$('#bookmarkBtn').textContent=t&&browserBookmarks.some(b=>b.url===t.url)?'★':'☆';$('#bookmarkBtn').title=t&&browserBookmarks.some(b=>b.url===t.url)?'Remove bookmark':'Bookmark this page'}
function addCurrentBookmark(){const t=activeBrowserTab;if(!t||t.url==='nova://home')return;const existing=browserBookmarks.findIndex(b=>b.url===t.url);if(existing>=0)browserBookmarks.splice(existing,1);else browserBookmarks.push({url:t.url,title:t.title||new URL(t.url).hostname});saveBrowserState();renderBookmarkPanel();renderHomeBookmarks();updateBrowserNav();notify(existing>=0?'Bookmark removed':'Bookmark saved')}
function renderBookmarkPanel(){const list=$('#browserBookmarkList');list.replaceChildren();if(!browserBookmarks.length){const p=document.createElement('p');p.className='bookmark-empty';p.textContent='No bookmarks yet. Save a page with the ☆ button.';list.append(p);return}browserBookmarks.forEach((bm,i)=>{const item=document.createElement('div');item.className='bookmark-item';const open=document.createElement('button');open.className='bookmark-open';open.textContent=bm.title||bm.url;open.title=bm.url;open.addEventListener('click',()=>navigate(bm.url));const del=document.createElement('button');del.textContent='×';del.title='Remove bookmark';del.setAttribute('aria-label','Remove '+(bm.title||bm.url));del.addEventListener('click',()=>{browserBookmarks.splice(i,1);saveBrowserState();renderBookmarkPanel();renderHomeBookmarks();updateBrowserNav()});item.append(open,del);list.append(item)})}
function renderHomeBookmarks(){const grid=$('#homeBookmarks');if(!grid)return;grid.replaceChildren();if(!browserBookmarks.length){const empty=document.createElement('div');empty.className='home-empty';empty.textContent='No bookmarks yet. Open a page and press ☆ to save it here.';grid.append(empty);return}browserBookmarks.forEach(bm=>{const b=document.createElement('button');b.className='home-bookmark';const icon=document.createElement('span');icon.className='home-bookmark-icon';icon.textContent=(bm.title||bm.url).trim().charAt(0).toUpperCase();const label=document.createElement('span');label.className='home-bookmark-label';label.textContent=bm.title||bm.url;b.append(icon,label);b.title=bm.url;b.addEventListener('click',()=>navigate(bm.url));grid.append(b)})}
$('#goBtn').addEventListener('click',()=>navigate(address.value));address.addEventListener('keydown',e=>{if(e.key==='Enter')navigate(address.value)});$('#reloadBtn').addEventListener('click',()=>{const t=activeBrowserTab;if(!t||t.url==='nova://home')return;if(t.frame)t.frame.src=t.url;else browserTabActivate(t.id)});$('#backBtn').addEventListener('click',()=>browserHistory(-1));$('#forwardBtn').addEventListener('click',()=>browserHistory(1));$('#bookmarkBtn').addEventListener('click',addCurrentBookmark);$('#addBookmarkManual').addEventListener('click',addCurrentBookmark);$('#bookmarksToggle').addEventListener('click',()=>{const p=$('#browserBookmarksPanel');p.hidden=!p.hidden;if(!p.hidden)renderBookmarkPanel()});$('#customizeToggle').addEventListener('click',()=>{$('#browserSettings').hidden=!$('#browserSettings').hidden});$('#externalBtn').addEventListener('click',()=>{const u=activeBrowserTab?.url;if(u&&u!=='nova://home')window.open(u,'_blank','noopener,noreferrer')});
$('#homeSearchForm').addEventListener('submit',e=>{e.preventDefault();navigate($('#homeSearchInput').value)});
$('#browserTheme').addEventListener('change',e=>{browserPrefs.theme=e.target.value;applyBrowserPrefs();persistBrowserPrefs()});$('#browserAccent').addEventListener('input',e=>{browserPrefs.accent=e.target.value;applyBrowserPrefs();persistBrowserPrefs()});$('#browserTabLayout').addEventListener('change',e=>{browserPrefs.tabLayout=e.target.value;applyBrowserPrefs();persistBrowserPrefs()});$('#browserSearchEngine').addEventListener('change',e=>{browserPrefs.searchEngine=e.target.value;persistBrowserPrefs()});$('#browserDensity').addEventListener('change',e=>{browserPrefs.density=e.target.value;applyBrowserPrefs();persistBrowserPrefs()});$('#browserResetSettings').addEventListener('click',()=>{browserPrefs={theme:'system',accent:'#6576d9',tabLayout:'horizontal',searchEngine:'google',density:'comfortable'};applyBrowserPrefs();persistBrowserPrefs()});
applyBrowserPrefs();renderBookmarkPanel();renderHomeBookmarks();
try{const saved=JSON.parse(localStorage.getItem(browserStateKey)||'[]');if(Array.isArray(saved)&&saved.length){saved.slice(-12).forEach(x=>{const t=browserTabNew('nova://home',false);t.url=typeof x.url==='string'?x.url:'nova://home';t.history=Array.isArray(x.history)&&x.history.length?x.history:['nova://home'];t.index=Math.max(0,Math.min(t.history.length-1,Number(x.index)||0));t.url=t.history[t.index];t.title=x.title||'New tab'});browserTabActivate(browserTabs[0].id)}else browserTabNew()}catch{browserTabNew()}
document.addEventListener('keydown',e=>{if(!windows.browser?.classList.contains('open'))return;const mod=e.ctrlKey||e.metaKey;if(mod&&e.key.toLowerCase()==='l'){e.preventDefault();address.focus();address.select()}else if(mod&&e.key.toLowerCase()==='t'){e.preventDefault();browserTabNew()}else if(mod&&e.key.toLowerCase()==='w'){e.preventDefault();if(activeBrowserTab)browserTabClose(activeBrowserTab.id)}else if(mod&&e.key.toLowerCase()==='r'){e.preventDefault();$('#reloadBtn').click()}else if(mod&&e.key==='Tab'){e.preventDefault();const i=browserTabs.indexOf(activeBrowserTab);browserTabActivate(browserTabs[(i+(e.shiftKey?browserTabs.length-1:1))%browserTabs.length].id)}else if(e.altKey&&e.key==='ArrowLeft'){e.preventDefault();browserHistory(-1)}else if(e.altKey&&e.key==='ArrowRight'){e.preventDefault();browserHistory(1)}});

// IndexedDB-backed virtual filesystem. Files are private to this browser profile.
const DB_NAME='NovaOSFiles_v2',STORE='entries';let db;
function dbRequest(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function txDone(tx){return new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
async function initDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{const store=req.result.createObjectStore(STORE,{keyPath:'id'});store.createIndex('parent','parent',{unique:false})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function makeId(){return crypto.randomUUID?crypto.randomUUID():'id-'+Date.now()+'-'+Math.random().toString(16).slice(2)}
async function allEntries(){return dbRequest(db.transaction(STORE,'readonly').objectStore(STORE).getAll())}
async function getEntry(id){return dbRequest(db.transaction(STORE,'readonly').objectStore(STORE).get(id))}
let desktopTimer;function scheduleDesktop(){clearTimeout(desktopTimer);desktopTimer=setTimeout(()=>{renderDesktop();if(typeof photosRefresh==='function')photosRefresh()},40)}
async function putEntry(entry){const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(entry);await txDone(tx);scheduleDesktop();try{systemHook(entry)}catch{}return entry}
async function deleteEntry(id){const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(id);await txDone(tx);scheduleDesktop()}
async function ensureFolders(){
 const entries=await allEntries(),names=['Desktop','Documents','Downloads','Pictures','Music','Program Files','Startup'];
 for(const name of names)if(!entries.some(e=>e.parent==='root'&&e.name===name&&e.type==='folder'))await putEntry({id:makeId(),name,type:'folder',parent:'root',created:Date.now()});
 let refreshed=await allEntries();
 for(const e of refreshed){
  if(e.appId==='widgets'||e.targetApp==='widgets'||e.appId==='about'||e.targetApp==='about')await deleteEntry(e.id);
  if(e.appId==='novastore'&&e.name!=='Novo Store'){e.name='Novo Store';await putEntry(e)}
  if(e.appId==='rainwidgets'&&e.name!=='Rainwidgets'){e.name='Rainwidgets';await putEntry(e)}
 }
 refreshed=await allEntries();
 const programs=refreshed.find(e=>e.parent==='root'&&e.name==='Program Files'&&e.type==='folder');
 const apps=[['Nova Browser','browser'],['File Explorer','files'],['Notepad','notes'],['Photos','photos'],['Calculator','calculator'],['Terminal','terminal'],['Novo Store','novastore'],['Rainwidgets','rainwidgets'],['Settings','settings'],['Task Finder','taskfinder']];
 for(const [name,app] of apps){const old=refreshed.find(e=>e.parent===programs.id&&e.appId===app);if(!old)await putEntry({id:makeId(),name,type:'app',appId:app,parent:programs.id,created:Date.now()});else if(old.name!==name){old.name=name;await putEntry(old)}}
 refreshed=await allEntries();
 const desk=refreshed.find(e=>e.parent==='root'&&e.name==='Desktop'&&e.type==='folder');
 for(const e of refreshed.filter(e=>e.parent===desk.id&&e.type==='shortcut'&&e.targetApp==='about'))await deleteEntry(e.id);
 let seededApps=[];try{const v=localStorage.getItem('nova.desktopSeeded.v1');seededApps=v==='1'?['browser','files','notes','calculator','widgets','settings','about']:JSON.parse(v||'[]')}catch{}
 for(const [name,app] of apps.filter(a=>a[1]!=='rainwidgets'))if(!seededApps.includes(app)&&!refreshed.some(e=>e.parent===desk.id&&e.type==='shortcut'&&e.targetApp===app))await putEntry({id:makeId(),name,type:'shortcut',targetApp:app,parent:desk.id,created:Date.now(),order:100+apps.findIndex(a=>a[1]===app)});
 try{localStorage.setItem('nova.desktopSeeded.v1',JSON.stringify(apps.filter(a=>a[1]!=='rainwidgets').map(a=>a[1])))}catch{}
 await renderDesktop();
}
// ===== Startup folder: any shortcut placed here auto-opens on boot =====
async function startupFolder(){return (await allEntries()).find(e=>e.parent==='root'&&e.name==='Startup'&&e.type==='folder')}
let novaBooted=false,novaDbReady=false;
async function runStartupItems(){
 if(!novaDbReady||!novaBooted)return;
 try{
  const startup=await startupFolder();if(!startup)return;
  const items=sortDesktop((await allEntries()).filter(e=>e.parent===startup.id&&e.type==='shortcut'));
  if(!items.length)return;
  for(const item of items){
   try{await openDeskEntry(item)}catch(err){console.error('Startup item failed:',item.name,err)}
   await new Promise(r=>setTimeout(r,300));
  }
 }catch(err){console.error('Startup items error:',err)}
}
// ===== Desktop shell: shows whatever lives in the Desktop folder =====
const SYSTEM_FOLDERS=['Desktop','Documents','Downloads','Pictures','Music','Program Files','Startup','system'];
function isSystemEntry(e){return !!e&&e.type==='folder'&&e.parent==='root'&&SYSTEM_FOLDERS.includes(e.name)}
async function desktopFolder(){return (await allEntries()).find(e=>e.parent==='root'&&e.name==='Desktop'&&e.type==='folder')}
function refreshFilesIfOpen(){if(windows.files.classList.contains('open'))renderFiles()}
function sortDesktop(list){return [...list].sort((a,b)=>((a.order??Infinity)-(b.order??Infinity))||((a.placed||a.created||0)-(b.placed||b.created||0)))}
function uniqueName(name,siblings,selfId){
 const taken=new Set(siblings.filter(e=>e.id!==selfId).map(e=>e.name.toLowerCase()));
 if(!taken.has(name.toLowerCase()))return name;
 const dot=name.lastIndexOf('.'),base=dot>0?name.slice(0,dot):name,ext=dot>0?name.slice(dot):'';
 let n=2;while(taken.has((base+' ('+n+')'+ext).toLowerCase()))n++;
 return base+' ('+n+')'+ext;
}
iconArt.folder=iconArt.files;

iconArt.audio=['#8b9ce9','#5869c8','<path d="M9 18V5l12-2v13M9 18a3 3 0 1 1-3-3c1.7 0 3 1.3 3 3Zm12-2a3 3 0 1 1-3-3c1.7 0 3 1.3 3 3Z"/>'];
iconArt.video=['#7b90df','#4c62bd','<rect x="7" y="9" width="12" height="10" rx="2"/><path d="m19 12 5-3v10l-5-3"/>'];
iconArt.pdf=['#e77e83','#b94350','<path d="M16 7h22l12 12v36H16a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3Z"/><path d="M38 7v13h12M21 34h22M21 42h18"/>'];
iconArt.archive=['#9aa8ba','#63748c','<rect x="10" y="8" width="44" height="48" rx="4"/><path d="M10 18h44M27 8v10m10-10v10M28 29h8v8h-8z"/>'];
iconArt.custom=['#62a8ea','#4e65bd','<rect x="11" y="12" width="42" height="39" rx="5"/><path d="M11 22h42M17 17h.5M22 17h.5M18 31h28M18 38h21"/>'];

iconArt.file=['#e8edf7','#a9b6d3','<path d="M16 7h22l12 12v36a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3Z"/><path d="M38 7v13h12M22 32h20M22 40h20M22 48h12"/>'];
Object.assign(iconArt,Object.fromEntries(Object.entries(dialogIcons).map(([k,v])=>['dlg-'+k,v])));
const isImage=e=>!!e&&(e.mime?.startsWith('image/')||e.blob?.type?.startsWith('image/'));
const isText=e=>!!e&&(e.blob?.type?.startsWith('text/')||/\.(txt|md|json|csv)$/i.test(e.name));

let dragOff={x:44,y:40};
function desktopMetrics(){
 const cw=innerWidth<=760?85:95,ch=111;
 return{cw,ch,cols:Math.max(1,Math.floor((desktop.clientWidth-36+7)/cw)),rows:Math.max(1,Math.floor((desktop.clientHeight-36+7)/ch))};
}
function blockedChecker(m){
 const w=document.querySelector('.desktop-widgets');
 if(!w||getComputedStyle(w).display==='none')return()=>false;
 const wr=w.getBoundingClientRect(),g=grid.getBoundingClientRect();
 if(!wr.width)return()=>false;
 return(c,r)=>{const l=g.left+c*m.cw,t=g.top+r*m.ch;return l<wr.right+6&&l+88>wr.left-6&&t<wr.bottom+6&&t+104>wr.top-6};
}
function firstFree(m,free){for(let c=0;c<500;c++)for(let r=0;r<m.rows;r++)if(free(c,r))return[c,r];return[0,0]}
function nearestFree(c,r,m,free){
 let best=null,bd=Infinity;
 for(let cc=0;cc<m.cols;cc++)for(let rr=0;rr<m.rows;rr++){if(!free(cc,rr))continue;const d=(cc-c)**2+(rr-r)**2;if(d<bd){bd=d;best=[cc,rr]}}
 return best||firstFree(m,free);
}
// Works out which grid cell every desktop item sits in. Saved positions (gx, gy) win; the rest fill the first free cells, top to bottom.
function computeLayout(items){
 const m=desktopMetrics(),taken=new Set(),pos=new Map(),blocked=blockedChecker(m),key=(c,r)=>c+','+r;
 const free=(c,r)=>!taken.has(key(c,r))&&!blocked(c,r);
 for(const e of items){
  if(Number.isInteger(e.gx)&&Number.isInteger(e.gy)){
   let c=Math.min(Math.max(e.gx,0),m.cols-1),r=Math.min(Math.max(e.gy,0),m.rows-1);
   if(!free(c,r))[c,r]=nearestFree(c,r,m,free);
   taken.add(key(c,r));pos.set(e.id,{c,r});
  }
 }
 for(const e of items)if(!pos.has(e.id)){const[c,r]=firstFree(m,free);taken.add(key(c,r));pos.set(e.id,{c,r})}
 return{pos,m,free};
}
function cellFromPoint(x,y){
 const m=desktopMetrics(),g=grid.getBoundingClientRect();
 return{c:Math.min(m.cols-1,Math.max(0,Math.round((x-g.left)/m.cw))),r:Math.min(m.rows-1,Math.max(0,Math.round((y-g.top)/m.ch)))};
}
async function freeCellFor(deskId,excludeId,cell){
 const all=await allEntries(),others=sortDesktop(all.filter(e=>e.parent===deskId&&e.id!==excludeId)),L=computeLayout(others);
 return L.free(cell.c,cell.r)?[cell.c,cell.r]:nearestFree(cell.c,cell.r,L.m,L.free);
}
async function placeOnDesktop(source,cell,desk){
 const fresh=await getEntry(source.id);if(!fresh)return;
 const[c,r]=await freeCellFor(desk.id,fresh.id,cell);
 if(fresh.gx===c&&fresh.gy===r)return;
 fresh.gx=c;fresh.gy=r;await putEntry(fresh);
}
function showHint(x,y){
 const m=desktopMetrics(),cell=cellFromPoint(x,y);
 let h=grid.querySelector('.desk-hint');
 if(!h){h=document.createElement('div');h.className='desk-hint';grid.append(h)}
 h.style.width=(innerWidth<=760?78:88)+'px';h.style.height='104px';h.style.left=cell.c*m.cw+'px';h.style.top=cell.r*m.ch+'px';
}
function clearHint(){grid.querySelector('.desk-hint')?.remove()}
let iconGridFadeTimer=null;
function showIconGrid(){
 clearTimeout(iconGridFadeTimer);
 let overlay=grid.querySelector('#novaIconGrid');
 if(!overlay){overlay=document.createElement('div');overlay.id='novaIconGrid';grid.prepend(overlay)}
 const m=desktopMetrics();overlay.style.setProperty('--icon-grid-w',m.cw+'px');overlay.style.setProperty('--icon-grid-h',m.ch+'px');
 overlay.classList.add('visible');
}
function hideIconGrid(){
 clearTimeout(iconGridFadeTimer);
 const overlay=grid.querySelector('#novaIconGrid');if(!overlay)return;
 overlay.classList.remove('visible');
 if(novaMotionReduced()){overlay.remove();return}
 iconGridFadeTimer=setTimeout(()=>{if(!overlay.classList.contains('visible'))overlay.remove()},400);
}
async function autoArrange(){
 const desk=await desktopFolder();if(!desk)return;
 const items=sortDesktop((await allEntries()).filter(e=>e.parent===desk.id)),{pos}=computeLayout(items);
 const sorted=[...items].sort((a,b)=>{const pa=pos.get(a.id),pb=pos.get(b.id);return pa.c-pb.c||pa.r-pb.r});
 for(let i=0;i<sorted.length;i++){const e=sorted[i];delete e.gx;delete e.gy;e.order=i;await putEntry(e)}
 notify('Icons arranged');
}

async function renderDesktop(){
 if(!db)return;
 const all=await allEntries(),byId=new Map(all.map(e=>[e.id,e])),desk=all.find(e=>e.parent==='root'&&e.name==='Desktop'&&e.type==='folder');
 if(!desk)return;
 const items=sortDesktop(all.filter(e=>e.parent===desk.id));
 grid.classList.add('free');
 const{pos,m}=computeLayout(items);
 const frag=document.createDocumentFragment();
 for(const entry of items){
  const target=entry.type==='shortcut'&&entry.targetId?byId.get(entry.targetId):null;
  const broken=entry.type==='shortcut'&&!entry.targetApp&&!entry.storeRef&&!target;
  const shown=target||entry;
  const app=entry.targetApp||(entry.type==='app'?entry.appId:null);
  const icon=document.createElement('div');
  icon.className='desk-icon'+(entry.type==='shortcut'?' shortcut':'')+(broken?' broken':'');
  icon.draggable=true;icon.dataset.entry=entry.id;if(app)icon.dataset.app=app;
  const p=pos.get(entry.id);icon.style.left=p.c*m.cw+'px';icon.style.top=p.r*m.ch+'px';
  const glyph=document.createElement('span');glyph.className='glyph';
  const img=document.createElement('img');img.alt='';
  if(entry.iconUrl){img.src=entry.iconUrl;if(entry.iconFallback)img.dataset.fallback=entry.iconFallback}
  else if(app)img.src=iconData(app);
  else if(shown.type==='folder')img.src=iconData(entry.name==='Startup'&&entry.parent==='root'?'startup':'folder');
  else if(isImage(shown)&&shown.blob){const url=URL.createObjectURL(shown.blob);img.src=url;img.className='thumb';img.onload=()=>URL.revokeObjectURL(url)}
  else if(isText(shown))img.src=iconData('notes');
  else img.src=iconData('file');
  glyph.append(img);
  const label=document.createElement('span');label.textContent=entry.name;
  icon.append(glyph,label);
  icon.addEventListener('dblclick',()=>openDeskEntry(entry));
  icon.addEventListener('contextmenu',e=>showIconMenu(e,entry));
  icon.addEventListener('dragstart',e=>{
   dragIcon=icon;const r=icon.getBoundingClientRect();dragOff={x:e.clientX-r.left,y:e.clientY-r.top};
   e.dataTransfer.setData('text/nova-entry',entry.id);e.dataTransfer.effectAllowed='move';icon.classList.add('dragging');showIconGrid();
  });
  icon.addEventListener('dragend',()=>{icon.classList.remove('dragging');dragIcon=null;dragOff={x:44,y:40};clearHint();hideIconGrid()});
  icon.addEventListener('dragover',e=>{e.preventDefault();if(entry.type==='folder'&&dragIcon!==icon)icon.classList.add('drop-target')});
  icon.addEventListener('dragleave',()=>icon.classList.remove('drop-target'));
  icon.addEventListener('drop',async e=>{
   icon.classList.remove('drop-target');
   const id=e.dataTransfer.getData('text/nova-entry');
   // Only dropping onto a folder is handled here (moves the item inside). Everything else is handled by the desktop.
   if(!id||id===entry.id||entry.type!=='folder')return;
   e.preventDefault();e.stopPropagation();clearHint();
   const source=await getEntry(id);if(source)await moveEntry(source,entry);
  });
  icon.dataset.folder=entry.type==='folder'?'1':'';
  frag.append(icon);
 }
 grid.replaceChildren(frag);
}

async function openDeskEntry(entry){
 if(entry.storeRef){openStoreItem(entry.storeRef);return}
 let target=entry;
 if(entry.type==='shortcut'){
  if(entry.targetApp){openApp(entry.targetApp);return}
  target=entry.targetId?await getEntry(entry.targetId):null;
  if(!target){notify('This shortcut’s target no longer exists');return}
 }
 if(target.type==='app'){openApp(target.appId);return}
 if(target.type==='folder'){
  currentFolder=target.id;folderHistory=[];folderForwardHistory=[];$('#fileSearch').value='';
  $$('.file-sidebar button').forEach(b=>b.classList.toggle('active',isSystemEntry(target)&&b.dataset.folderName===target.name));
  openApp('files');return;
 }
 if(isImage(target)){openPhoto(target);return}
 await openFile(target);
}

async function moveEntry(source,dest,pos){
 const fresh=await getEntry(source.id);if(!fresh)return;
 if(isSystemEntry(fresh)){notify('System folders cannot be moved');return}
 if(fresh.type==='folder'){
  let p=dest,guard=0;
  while(p&&guard++<40){if(p.id===fresh.id){notify('Cannot move a folder into itself');return}p=p.parent&&p.parent!=='root'?await getEntry(p.parent):null}
 }
 const all=await allEntries();
 fresh.name=uniqueName(fresh.name,all.filter(e=>e.parent===dest.id),fresh.id);
 fresh.parent=dest.id;fresh.placed=Date.now();delete fresh.order;delete fresh.gx;delete fresh.gy;
 if(pos&&dest.name==='Desktop'&&dest.parent==='root'){[fresh.gx,fresh.gy]=await freeCellFor(dest.id,fresh.id,pos)}
 await putEntry(fresh);refreshFilesIfOpen();
 notify(`Moved “${fresh.name}” to ${dest.name}`);
}

async function importToFolder(files,folder){
 const siblings=(await allEntries()).filter(e=>e.parent===folder.id);
 for(const f of files){
  const name=uniqueName(f.name,siblings);
  const entry={id:makeId(),name,type:'file',mime:f.type||'application/octet-stream',blob:f,size:f.size,parent:folder.id,created:Date.now(),placed:Date.now()};
  siblings.push(entry);await putEntry(entry);
 }
 refreshFilesIfOpen();notify(`${files.length} file${files.length===1?'':'s'} added to ${folder.name}`);
}

async function createOnDesktop(kind){
 const desk=await desktopFolder();if(!desk)return;
 const isFolder=kind==='folder';
 const name=await novaPrompt(isFolder?'Name your new folder:':'Name your new text file:',isFolder?'New folder':'New text file.txt',{title:isFolder?'New folder':'New text file',icon:isFolder?'folder-new':'file-new',okText:'Create',selectName:!isFolder});
 if(!name?.trim())return;
 let n=name.trim();if(!isFolder&&!/\.[a-z0-9]+$/i.test(n))n+='.txt';
 const siblings=(await allEntries()).filter(e=>e.parent===desk.id);
 n=uniqueName(n,siblings);
 const now=Date.now();
 const entry=isFolder
  ?{id:makeId(),name:n,type:'folder',parent:desk.id,created:now,placed:now}
  :{id:makeId(),name:n,type:'file',mime:'text/plain',blob:new Blob([''],{type:'text/plain'}),size:0,parent:desk.id,created:now,placed:now};
 await putEntry(entry);refreshFilesIfOpen();
}

async function renameDesktopEntry(entry){
 const fresh=await getEntry(entry.id);if(!fresh)return;
 const name=await novaPrompt('Enter a new name:',fresh.name,{title:'Rename',icon:'rename',okText:'Rename',selectName:true});
 if(!name?.trim()||name.trim()===fresh.name)return;
 const siblings=(await allEntries()).filter(e=>e.parent===fresh.parent&&e.id!==fresh.id);
 if(siblings.some(e=>e.name.toLowerCase()===name.trim().toLowerCase())){notify('That name is already in use');return}
 fresh.name=name.trim();await putEntry(fresh);refreshFilesIfOpen();
}

async function deleteDesktopEntry(entry){
 const fresh=await getEntry(entry.id);if(!fresh)return;
 const msg=fresh.type==='shortcut'?`Remove shortcut “${fresh.name}” from Desktop?`:`Delete “${fresh.name}”?${fresh.type==='folder'?' Its contents will also be deleted.':''}`;
 if(!await novaConfirm(msg,{title:fresh.type==='shortcut'?'Remove shortcut':'Delete',icon:'warning',okText:fresh.type==='shortcut'?'Remove':'Delete',danger:true}))return;
 await deleteRecursive(fresh.id);refreshFilesIfOpen();notify('Deleted');
}

// Right-click menu for desktop icons
const iconMenu=document.createElement('div');iconMenu.className='context';document.body.append(iconMenu);
function showMenuAt(e,items){
 e.preventDefault();e.stopPropagation();context.style.display='none';iconMenu.replaceChildren();
 items.filter(Boolean).forEach(([label,fn])=>{
  const b=document.createElement('button');b.textContent=label;b.addEventListener('click',()=>{iconMenu.style.display='none';fn()});iconMenu.append(b);
 });
 iconMenu.style.display='block';
 iconMenu.style.left=Math.max(0,Math.min(e.clientX,innerWidth-195))+'px';
 iconMenu.style.top=Math.max(0,Math.min(e.clientY,innerHeight-(iconMenu.children.length*37+16)))+'px';
}
function showIconMenu(e,entry){
 showMenuAt(e,[['Open',()=>openDeskEntry(entry)],['Rename',()=>renameDesktopEntry(entry)],[entry.type==='shortcut'?'Remove shortcut':'Delete',()=>deleteDesktopEntry(entry)]]);
}
document.addEventListener('click',()=>{iconMenu.style.display='none'});
desktop.addEventListener('contextmenu',()=>{iconMenu.style.display='none'});

// Dragging over the desktop: show where the icon will land. Dropping moves/places it (or imports real files).
desktop.addEventListener('dragover',e=>{
 e.preventDefault();
 const types=[...e.dataTransfer.types];
 if(types.includes('Files')){desktop.classList.add('drag-over');return}
 if(types.includes('text/nova-entry')){
  const overFolder=e.target.closest&&e.target.closest('.desk-icon[data-folder="1"]');
  if(overFolder&&!overFolder.classList.contains('dragging'))clearHint();else showHint(e.clientX-dragOff.x,e.clientY-dragOff.y);
 }
});
desktop.addEventListener('dragleave',e=>{if(!desktop.contains(e.relatedTarget)){desktop.classList.remove('drag-over');clearHint();hideIconGrid()}});
desktop.addEventListener('drop',async e=>{
 e.preventDefault();desktop.classList.remove('drag-over');clearHint();hideIconGrid();
 // Read everything from the event BEFORE any await (the browser clears drag data afterwards).
 const id=e.dataTransfer.getData('text/nova-entry'),files=[...e.dataTransfer.files];
 const cell=cellFromPoint(e.clientX-dragOff.x,e.clientY-dragOff.y);
 const desk=await desktopFolder();if(!desk)return;
 if(id){
  const source=await getEntry(id);if(!source)return;
  if(source.parent===desk.id)await placeOnDesktop(source,cell,desk);else await moveEntry(source,desk,cell);
  return;
 }
 if(files.length)await importToFolder(files,desk);
});
addEventListener('resize',throttle(()=>scheduleDesktop(),150));

// Dropping on a sidebar location in Files (e.g. Desktop) moves the item there.
$$('.file-sidebar button[data-folder-name]').forEach(b=>{
 b.addEventListener('dragover',e=>e.preventDefault());
 b.addEventListener('drop',async e=>{
  e.preventDefault();const id=e.dataTransfer.getData('text/nova-entry');if(!id)return;
  const source=await getEntry(id);if(!source)return;
  const dest=(await allEntries()).find(x=>x.parent==='root'&&x.type==='folder'&&x.name===b.dataset.folderName);
  if(dest)await moveEntry(source,dest);
 });
});

let currentFolder='root',selectedFile=null,folderHistory=[],folderForwardHistory=[];
const fileList=$('#fileList'),filePath=$('#filePath'),filePreview=$('#filePreview'),fileStatus=$('#fileStatus');
function iconFor(e){if(e.type==='folder'){if(e.name==='Startup'&&e.parent==='root')return'startup';return'folder'}const n=e.name.toLowerCase();if(e.mime?.startsWith('image/'))return'photos';if(e.mime?.startsWith('audio/'))return'audio';if(e.mime?.startsWith('video/'))return'video';if(n.endsWith('.html')||n.endsWith('.htm')||e.mime==='text/html')return'html';if(n.endsWith('.txt')||n.endsWith('.md')||n.endsWith('.json')||n.endsWith('.js')||n.endsWith('.css'))return'notes';if(n.endsWith('.pdf'))return'pdf';if(n.endsWith('.zip'))return'archive';return'file'}
function formatSize(n=0){if(n<1024)return n+' B';if(n<1024*1024)return(n/1024).toFixed(1)+' KB';return(n/1024/1024).toFixed(1)+' MB'}
async function pathParts(id){if(id==='root')return['Home'];let chain=[],node=await getEntry(id),guard=0;while(node&&guard++<30){chain.unshift(node.name);node=node.parent&&node.parent!=='root'?await getEntry(node.parent):null}return['Home',...chain]}
async function renderFiles(){if(!db)return;selectedFile=null;filePreview.classList.remove('show');filePreview.replaceChildren();const [entries,path]=await Promise.all([allEntries(),pathParts(currentFolder)]);filePath.textContent=path.join('  ›  ');const q=$('#fileSearch').value.toLowerCase();const items=entries.filter(e=>e.parent===currentFolder&&e.name.toLowerCase().includes(q)).sort((a,b)=>a.type===b.type?(a.name.localeCompare(b.name)):a.type==='folder'?-1:1);fileList.replaceChildren();if(!items.length){const empty=document.createElement('div');empty.className='file-empty';empty.textContent=q?'No matching items':'This folder is empty';fileList.append(empty)}items.forEach(entry=>{const el=document.createElement('button');el.className='file-item';el.type='button';el.dataset.id=entry.id;const glyph=document.createElement('img');glyph.className='file-glyph';glyph.alt='';glyph.src=iconData(iconFor(entry));const name=document.createElement('span');name.className='file-name';name.textContent=entry.name;const size=document.createElement('span');size.className='file-size';size.textContent=entry.type==='folder'?'Folder':formatSize(entry.size||entry.blob?.size||0);el.append(glyph,name,size);el.draggable=true;el.addEventListener('dragstart',ev=>{ev.dataTransfer.setData('text/nova-entry',entry.id);ev.dataTransfer.effectAllowed='move'});el.addEventListener('dragover',ev=>{if(entry.type==='folder'){ev.preventDefault();el.classList.add('drop-target')}});el.addEventListener('dragleave',()=>el.classList.remove('drop-target'));el.addEventListener('drop',async ev=>{ev.preventDefault();el.classList.remove('drop-target');if(entry.type!=='folder')return;const id=ev.dataTransfer.getData('text/nova-entry'),moving=await getEntry(id);if(!moving||moving.id===entry.id)return;if(isSystemEntry(moving)){notify('System folders cannot be moved');return}if(moving.type==='folder'){let p=entry,guard=0;while(p&&guard++<40){if(p.id===moving.id){notify('Cannot move folder into itself');return}p=p.parent&&p.parent!=='root'?await getEntry(p.parent):null}}moving.name=uniqueName(moving.name,(await allEntries()).filter(x=>x.parent===entry.id),moving.id);moving.parent=entry.id;delete moving.order;moving.placed=Date.now();await putEntry(moving);await renderFiles();await renderDesktop();notify('Item moved into '+entry.name)});el.addEventListener('click',()=>selectFile(entry,el));el.addEventListener('dblclick',()=>openFile(entry));el.addEventListener('contextmenu',e=>{selectFile(entry,el);showMenuAt(e,[['Open',()=>openFile(entry)],['Copy',copySelected],entry.type==='folder'?['Paste into',()=>pasteIntoFolder(entry.id)]:null,['Rename',renameSelected],['Delete',deleteSelected],entry.type==='file'?['Download',downloadSelected]:null,['Create shortcut',createShortcut]])});fileList.append(el)});fileStatus.textContent=`${items.length} item${items.length===1?'':'s'} · Nova virtual storage`}
fileList.oncontextmenu=e=>{if(e.target.closest('.file-item'))return;e.preventDefault();showMenuAt(e,[fileClipboard?['Paste',()=>pasteIntoFolder(currentFolder)]:null,['New folder',async()=>{const name=await novaPrompt('Name your new folder:','New folder',{title:'New folder',icon:'folder-new',okText:'Create',selectName:false});if(!name?.trim())return;const exists=(await allEntries()).some(e=>e.parent===currentFolder&&e.name.toLowerCase()===name.trim().toLowerCase());if(exists){notify('An item with that name already exists');return}await putEntry({id:makeId(),name:name.trim(),type:'folder',parent:currentFolder,created:Date.now()});renderFiles()}],['New text file',async()=>{const name=await novaPrompt('Name your new text file:','New text file.txt',{title:'New text file',icon:'file-new',okText:'Create',selectName:true});if(!name?.trim())return;const filename=/\.[a-z0-9]+$/i.test(name.trim())?name.trim():name.trim()+'.txt';const blob=new Blob([''],{type:'text/plain'});await putEntry({id:makeId(),name:filename,type:'file',mime:'text/plain',blob,size:0,parent:currentFolder,created:Date.now()});renderFiles()}],['Refresh',()=>renderFiles()]].filter(Boolean))}
function selectFile(entry,el){selectedFile=entry;$$('.file-item').forEach(x=>x.classList.toggle('selected',x===el));filePreview.replaceChildren();filePreview.classList.add('show');const title=document.createElement('strong');title.textContent=entry.name;filePreview.append(title,document.createElement('br'));const detail=document.createElement('span');detail.textContent=entry.type==='folder'?'Folder':`${entry.mime||'File'} · ${formatSize(entry.size||entry.blob?.size||0)}`;filePreview.append(detail);if(entry.blob?.type?.startsWith('image/')){const img=document.createElement('img');img.src=URL.createObjectURL(entry.blob);img.onload=()=>URL.revokeObjectURL(img.src);filePreview.append(document.createElement('br'),img)}else if(entry.blob?.type?.startsWith('text/')||/\.(txt|md|json|csv|html|css|js)$/i.test(entry.name)){const pre=document.createElement('pre');entry.blob.text().then(t=>pre.textContent=t.slice(0,1200));filePreview.append(pre)}}
async function openFile(e){if(e.type==='app'){openApp(e.appId);return}if(e.type==='shortcut'){if(e.storeRef){openStoreItem(e.storeRef);return}if(e.targetApp)openApp(e.targetApp);else if(e.targetId){const target=await getEntry(e.targetId);if(target)openFile(target)}return}if(e.type==='folder'){folderHistory.push(currentFolder);folderForwardHistory=[];currentFolder=e.id;$('#fileSearch').value='';await renderFiles();return}if(e.blob&&(e.blob.type==='text/html'||/\.html?$/i.test(e.name))){openHtmlFile(e);return}if(e.blob?.type?.startsWith('text/')||/\.(txt|md|json|csv)$/i.test(e.name)){const text=await e.blob.text();await loadNote(e,text);openApp('notes');return}if(isImage(e)){openPhoto(e);return}downloadEntry(e)}
function activeFolderByName(name){return allEntries().then(es=>{const f=es.find(e=>e.parent==='root'&&e.name===name&&e.type==='folder');if(f){currentFolder=f.id;folderHistory=[];folderForwardHistory=[];$('#fileSearch').value='';renderFiles()}})}
$('#fileBack').addEventListener('click',async()=>{if(folderHistory.length){folderForwardHistory.push(currentFolder);currentFolder=folderHistory.pop()}else if(currentFolder!=='root'){const f=await getEntry(currentFolder);folderForwardHistory.push(currentFolder);currentFolder=f?.parent||'root'}await renderFiles()});
$('#fileForward').addEventListener('click',async()=>{if(folderForwardHistory.length){folderHistory.push(currentFolder);currentFolder=folderForwardHistory.pop();await renderFiles()}});
$('#fileUp').addEventListener('click',async()=>{if(currentFolder!=='root'){const f=await getEntry(currentFolder);folderHistory.push(currentFolder);folderForwardHistory=[];currentFolder=f?.parent||'root';await renderFiles()}});
function setFileRibbonTab(tab){$$('[data-fe-tab]').forEach(x=>x.classList.toggle('active',x.dataset.feTab===tab));$$('[data-ribbon-group]').forEach(g=>g.hidden=!g.dataset.ribbonGroup.split(' ').includes(tab));}
$$('[data-fe-tab]').forEach(b=>b.addEventListener('click',()=>setFileRibbonTab(b.dataset.feTab)));
setFileRibbonTab('home');
async function copyTextToClipboard(value,label){try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value)}else{const t=document.createElement('textarea');t.value=value;t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select();document.execCommand('copy');t.remove()}notify(label+' copied')}catch{notify('Clipboard access was blocked by the browser')}}
$('#fileRibbonHome').addEventListener('click',()=>{currentFolder='root';folderHistory=[];folderForwardHistory=[];$('#fileSearch').value='';renderFiles()});
$('#fileRibbonOpen').addEventListener('click',()=>{if(selectedFile)openFile(selectedFile);else notify('Select an item first')});
$('#fileRibbonProperties').addEventListener('click',()=>{if(!selectedFile){novaDialog({title:'Properties',message:'Select a file or folder first.',icon:'question'});return}const details=[selectedFile.name,selectedFile.type==='folder'?'Type: Folder':'Type: File',selectedFile.type==='folder'?'':`Size: ${formatSize(selectedFile.size||selectedFile.blob?.size||0)}`].filter(Boolean).join('\n');novaDialog({title:'Properties',message:details,icon:'question',okText:'Close'})});
$('#fileRibbonRefresh').addEventListener('click',()=>renderFiles());
$('#fileCopyPath').addEventListener('click',async()=>{const path=await pathParts(selectedFile?selectedFile.parent:currentFolder);const value=path.concat(selectedFile?[selectedFile.name]:[]).join('\\');await copyTextToClipboard(value,'Path')});
$('#fileCopyName').addEventListener('click',()=>{if(!selectedFile){notify('Select an item first');return}copyTextToClipboard(selectedFile.name,'Name')});
$('#fileShareShortcut').addEventListener('click',createShortcut);
$('#fileGridView').addEventListener('click',()=>{fileList.classList.remove('details');notify('Large icon view')});
$('#fileDetailsView').addEventListener('click',()=>{fileList.classList.add('details');notify('Details view')});
let filePreviewEnabled=true;$('#fileTogglePreview').addEventListener('click',()=>{filePreviewEnabled=!filePreviewEnabled;filePreview.classList.toggle('preview-disabled',!filePreviewEnabled);notify(filePreviewEnabled?'Preview pane enabled':'Preview pane hidden')});
$('#fileRefresh').addEventListener('click',()=>renderFiles());
$$('.file-sidebar button').forEach(b=>b.addEventListener('click',async()=>{if(b.dataset.folder==='root'){currentFolder='root';folderHistory=[];folderForwardHistory=[];renderFiles()}else activeFolderByName(b.dataset.folderName);$$('.file-sidebar button').forEach(x=>x.classList.toggle('active',x===b))}));
$('#fileSearch').addEventListener('input',debounce(renderFiles,120));
$('#newFolder').addEventListener('click',async()=>{const name=await novaPrompt('Name your new folder:','New folder',{title:'New folder',icon:'folder-new',okText:'Create',selectName:false});if(!name?.trim())return;const exists=(await allEntries()).some(e=>e.parent===currentFolder&&e.name.toLowerCase()===name.trim().toLowerCase());if(exists){notify('An item with that name already exists');return}await putEntry({id:makeId(),name:name.trim(),type:'folder',parent:currentFolder,created:Date.now()});renderFiles()});
$('#newTextFile').addEventListener('click',async()=>{const name=await novaPrompt('Name your new text file:','New text file.txt',{title:'New text file',icon:'file-new',okText:'Create',selectName:true});if(!name?.trim())return;const filename=/\.[a-z0-9]+$/i.test(name.trim())?name.trim():name.trim()+'.txt';const blob=new Blob([''],{type:'text/plain'});const entry={id:makeId(),name:filename,type:'file',mime:'text/plain',blob,size:0,parent:currentFolder,created:Date.now()};await putEntry(entry);renderFiles();loadNote(entry,'');openApp('notes')});
$('#uploadFiles').addEventListener('click',()=>$('#fileUploadInput').click());
$('#fileUploadInput').addEventListener('change',async e=>{const files=[...e.target.files];for(const f of files){const entry={id:makeId(),name:f.name,type:'file',mime:f.type||'application/octet-stream',blob:f,size:f.size,parent:currentFolder,created:Date.now()};await putEntry(entry)}e.target.value='';renderFiles();notify(`${files.length} file${files.length===1?'':'s'} imported`)});
async function renameSelected(){if(!selectedFile){notify('Select a file or folder first');return}if(isSystemEntry(selectedFile)){notify('System folders cannot be renamed');return}const name=await novaPrompt('Enter a new name:',selectedFile.name,{title:'Rename',icon:'rename',okText:'Rename',selectName:true});if(!name?.trim()||name.trim()===selectedFile.name)return;const dup=(await allEntries()).some(e=>e.parent===selectedFile.parent&&e.id!==selectedFile.id&&e.name.toLowerCase()===name.trim().toLowerCase());if(dup){notify('That name is already in use');return}selectedFile.name=name.trim();await putEntry(selectedFile);renderFiles()}
async function deleteRecursive(id){const entries=await allEntries();for(const e of entries.filter(x=>x.parent===id))await deleteRecursive(e.id);await deleteEntry(id)}
async function deleteSelected(){if(!selectedFile){notify('Select a file or folder first');return}if(isSystemEntry(selectedFile)){notify('System folders cannot be deleted');return}if(!await novaConfirm(`Delete “${selectedFile.name}”?${selectedFile.type==='folder'?' Its contents will also be deleted.':''}`,{title:'Delete',icon:'warning',okText:'Delete',danger:true}))return;await deleteRecursive(selectedFile.id);selectedFile=null;renderFiles();notify('Deleted')}
function downloadEntry(e){if(!e?.blob)return;const url=URL.createObjectURL(e.blob),a=document.createElement('a');a.href=url;a.download=e.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
function downloadSelected(){if(!selectedFile){notify('Select a file first');return}if(selectedFile.type==='folder'){notify('Download individual files from the folder');return}downloadEntry(selectedFile)}
$('#renameFile').addEventListener('click',renameSelected);$('#deleteFile').addEventListener('click',deleteSelected);$('#downloadFile').addEventListener('click',downloadSelected);
async function createShortcut(){if(!selectedFile){notify('Select an app or file first');return}const all=await allEntries(),desktopFolder=all.find(e=>e.parent==='root'&&e.name==='Desktop');if(!desktopFolder)return;const app=selectedFile.type==='app'?selectedFile.appId:null;const shortcut={id:makeId(),name:selectedFile.name+' - Shortcut',type:'shortcut',targetId:selectedFile.id,targetApp:app,parent:desktopFolder.id,created:Date.now(),order:all.filter(e=>e.parent===desktopFolder.id).length};await putEntry(shortcut);await renderDesktop();notify('Shortcut added to Desktop')}
$('#createShortcut').addEventListener('click',createShortcut);
async function moveSelected(){if(!selectedFile){notify('Select a file or folder first');return}if(isSystemEntry(selectedFile)){notify('System folders cannot be moved');return}const folders=(await allEntries()).filter(e=>e.type==='folder'&&e.id!==selectedFile.id);const choices=await Promise.all(folders.map(async(f,i)=>`${i+1}. ${f.name} (${(await pathParts(f.id)).join(' / ')})`));const picked=await novaPick('Choose where to move “'+selectedFile.name+'”:',folders.map((f,i)=>({label:choices[i],value:i})),{title:'Move to…',icon:'folder-move',okText:'Move'});if(picked===null||!folders[picked])return;const dest=folders[picked];if(selectedFile.type==='folder'){let p=dest,guard=0;while(p&&guard++<40){if(p.id===selectedFile.id){notify('Cannot move a folder into itself');return}p=p.parent&&p.parent!=='root'?await getEntry(p.parent):null}}selectedFile.name=uniqueName(selectedFile.name,(await allEntries()).filter(x=>x.parent===dest.id),selectedFile.id);selectedFile.parent=dest.id;delete selectedFile.order;selectedFile.placed=Date.now();await putEntry(selectedFile);selectedFile=null;await renderFiles();await renderDesktop();notify('Item moved')}
$('#moveFile').addEventListener('click',moveSelected);
// ===== Copy & Paste =====
let fileClipboard=null;
function copySelected(){if(!selectedFile){notify('Select a file or folder first');return}if(isSystemEntry(selectedFile)){notify('System folders cannot be copied');return}fileClipboard={id:selectedFile.id,name:selectedFile.name,type:selectedFile.type};notify('Copied “'+selectedFile.name+'”')}
async function copyEntryRecursive(src,parentId,newName){
 const now=Date.now();
 const copy={...src,id:makeId(),name:newName,parent:parentId,created:now,placed:now,modified:now};
 delete copy.appDataOwner;delete copy.order;
 await putEntry(copy);
 if(src.type==='folder'){
  const children=(await allEntries()).filter(e=>e.parent===src.id);
  for(const child of children)await copyEntryRecursive(child,copy.id,child.name);
 }
 return copy;
}
async function pasteIntoFolder(destId){
 if(!fileClipboard){notify('Nothing to paste');return}
 const src=await getEntry(fileClipboard.id);
 if(!src){notify('The copied item no longer exists');fileClipboard=null;return}
 if(src.id===destId){notify('Cannot paste an item into itself');return}
 if(src.type==='folder'){let p=await getEntry(destId),guard=0;while(p&&guard++<40){if(p.id===src.id){notify('Cannot paste a folder into itself');return}p=p.parent&&p.parent!=='root'?await getEntry(p.parent):null}}
 const siblings=(await allEntries()).filter(e=>e.parent===destId);
 const newName=uniqueName(src.name,siblings);
 await copyEntryRecursive(src,destId,newName);
 refreshFilesIfOpen();await renderDesktop();
 notify('Pasted “'+newName+'”');
}
$('#fileCopyItem').addEventListener('click',copySelected);
$('#filePasteItem').addEventListener('click',()=>pasteIntoFolder(currentFolder));
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey){
  if(e.key==='c'&&windows.files.classList.contains('open')&&selectedFile&&!$('#fileSearch').matches(':focus')&&!$('#address').matches(':focus')){e.preventDefault();copySelected()}
  else if(e.key==='v'&&windows.files.classList.contains('open')&&!$('#fileSearch').matches(':focus')&&!$('#address').matches(':focus')){e.preventDefault();pasteIntoFolder(currentFolder)}
 }
});



// ===== Photos app =====
const ph={mode:'gallery',list:[],index:-1,scale:1,fit:true,rot:0,x:0,y:0,url:null,nw:0,nh:0,timer:null};
const phStage=$('#phStage'),phImg=$('#phImg'),phGrid=$('#phGrid'),phStatus=$('#phStatus'),phName=$('#phName');
const photoEntry=()=>ph.list[ph.index]||null;
async function allPhotos(){return (await allEntries()).filter(e=>e.type==='file'&&e.blob&&isImage(e))}
function stopSlideshow(){clearInterval(ph.timer);ph.timer=null;$('#phPlay').textContent='▶ Slideshow'}
function photosOpened(){if(ph.mode==='gallery')showGallery()}
function photosRefresh(){if(ph.mode==='gallery'&&windows.photos.classList.contains('open'))showGallery(true)}
function phToolbar(){
 const viewer=ph.mode==='viewer';
 ['phPrev','phNext','phZoomOut','phZoomIn','phFit','phActual','phRotL','phRotR','phPlay','phDelete'].forEach(id=>{$('#'+id).style.display=viewer?'':'none'});
 $('#phGallery').style.display=viewer?'':'none';
 $('#phPrev').disabled=$('#phNext').disabled=ph.list.length<2;$('#phPlay').disabled=ph.list.length<2;
}
async function showGallery(quiet){
 stopSlideshow();ph.mode='gallery';
 if(ph.url){URL.revokeObjectURL(ph.url);ph.url=null}
 phStage.hidden=true;phGrid.style.display='';phName.textContent='';phToolbar();
 const [photos,all]=await Promise.all([allPhotos(),allEntries()]);
 const byId=new Map(all.map(e=>[e.id,e]));
 const where=e=>{const p=byId.get(e.parent);return p?p.name:'Home'};
 photos.sort((a,b)=>where(a).localeCompare(where(b))||a.name.localeCompare(b.name));
 phGrid.replaceChildren();
 if(!photos.length){
  const d=document.createElement('div');d.className='ph-empty';
  d.textContent='No photos yet.\nClick “＋ Add photos” to import some, or put images in any Nova folder.';d.style.whiteSpace='pre-line';phGrid.append(d);
 }
 for(const e of photos){
  const card=document.createElement('button');card.type='button';card.className='ph-card';
  const img=document.createElement('img');img.alt='';img.loading='lazy';const url=URL.createObjectURL(e.blob);img.src=url;img.onload=img.onerror=()=>URL.revokeObjectURL(url);
  const n=document.createElement('span');n.textContent=e.name;const w=document.createElement('small');w.textContent=where(e)+' · '+formatSize(e.size||e.blob.size);
  card.append(img,n,w);card.addEventListener('click',()=>openPhoto(e));phGrid.append(card);
 }
 phStatus.textContent=photos.length+' photo'+(photos.length===1?'':'s');
}
async function openPhoto(entry){
 const all=await allEntries();
 ph.list=all.filter(e=>e.parent===entry.parent&&e.type==='file'&&e.blob&&isImage(e)).sort((a,b)=>a.name.localeCompare(b.name));
 ph.index=Math.max(0,ph.list.findIndex(e=>e.id===entry.id));
 ph.mode='viewer';openApp('photos');showPhoto();
}
function showPhoto(){
 const e=photoEntry();if(!e){showGallery();return}
 ph.mode='viewer';phGrid.style.display='none';phStage.hidden=false;phToolbar();
 ph.rot=0;ph.x=ph.y=0;ph.fit=true;
 if(ph.url)URL.revokeObjectURL(ph.url);
 ph.url=URL.createObjectURL(e.blob);
 phImg.onload=()=>{ph.nw=phImg.naturalWidth;ph.nh=phImg.naturalHeight;phImg.style.width=ph.nw+'px';phImg.style.height=ph.nh+'px';applyPhoto()};
 phImg.src=ph.url;phName.textContent=e.name;phName.title=e.name;
 phStage.focus({preventScroll:true});
}
function fitScale(){
 const cw=phStage.clientWidth-24,ch=phStage.clientHeight-24,swap=Math.abs(ph.rot/90)%2===1;
 const w=swap?ph.nh:ph.nw,h=swap?ph.nw:ph.nh;
 return w&&h?Math.min(cw/w,ch/h,1):1;
}
function applyPhoto(){
 if(ph.mode!=='viewer'||!ph.nw)return;
 if(ph.fit){ph.scale=fitScale();ph.x=ph.y=0}
 phImg.style.transform=`translate(-50%,-50%) translate(${ph.x}px,${ph.y}px) rotate(${ph.rot}deg) scale(${ph.scale})`;
 const e=photoEntry();
 phStatus.textContent=e?`${e.name} · ${ph.nw}×${ph.nh} · ${formatSize(e.size||e.blob.size)} · ${ph.index+1} of ${ph.list.length} · ${Math.round(ph.scale*100)}%`:'';
}
function zoomBy(f,cx=0,cy=0){
 const ns=Math.max(.05,Math.min(16,ph.scale*f)),k=ns/ph.scale;
 ph.fit=false;ph.x=cx-(cx-ph.x)*k;ph.y=cy-(cy-ph.y)*k;ph.scale=ns;applyPhoto();
}
function stepPhoto(d){if(ph.list.length<2)return;ph.index=(ph.index+d+ph.list.length)%ph.list.length;showPhoto()}
function setRot(d){ph.rot+=d;if(ph.fit)applyPhoto();else applyPhoto()}

$('#phGallery').addEventListener('click',()=>showGallery());
$('#phPrev').addEventListener('click',()=>stepPhoto(-1));$('#phNext').addEventListener('click',()=>stepPhoto(1));
$('#phPrevBig').addEventListener('click',e=>{e.stopPropagation();stepPhoto(-1)});$('#phNextBig').addEventListener('click',e=>{e.stopPropagation();stepPhoto(1)});
$('#phPrevBig').addEventListener('pointerdown',e=>e.stopPropagation());$('#phNextBig').addEventListener('pointerdown',e=>e.stopPropagation());
$('#phZoomIn').addEventListener('click',()=>zoomBy(1.25));$('#phZoomOut').addEventListener('click',()=>zoomBy(1/1.25));
$('#phFit').addEventListener('click',()=>{ph.fit=true;applyPhoto()});
$('#phActual').addEventListener('click',()=>{ph.fit=false;ph.scale=1;ph.x=ph.y=0;applyPhoto()});
$('#phRotL').addEventListener('click',()=>setRot(-90));$('#phRotR').addEventListener('click',()=>setRot(90));
$('#phPlay').addEventListener('click',()=>{
 if(ph.timer){stopSlideshow();return}
 $('#phPlay').textContent='⏸ Pause';
 ph.timer=setInterval(()=>{if(!windows.photos.classList.contains('open')||ph.mode!=='viewer'){stopSlideshow();return}stepPhoto(1)},3000);
});
$('#phDelete').addEventListener('click',async()=>{
 const e=photoEntry();if(!e)return;
 if(!await novaConfirm(`Delete “${e.name}”?`,{title:'Delete photo',icon:'warning',okText:'Delete',danger:true}))return;
 await deleteRecursive(e.id);refreshFilesIfOpen();
 ph.list.splice(ph.index,1);
 if(!ph.list.length)showGallery();else{ph.index=Math.min(ph.index,ph.list.length-1);showPhoto()}
 notify('Photo deleted');
});
$('#phAdd').addEventListener('click',()=>$('#phInput').click());
$('#phInput').addEventListener('change',async e=>{
 const files=[...e.target.files].filter(f=>f.type.startsWith('image/'));e.target.value='';if(!files.length)return;
 const pictures=(await allEntries()).find(x=>x.parent==='root'&&x.type==='folder'&&x.name==='Pictures');if(!pictures)return;
 await importToFolder(files,pictures);
 if(ph.mode==='gallery')showGallery();
});
// mouse: wheel zoom, drag to pan, double-click to toggle fit / 100%
phStage.addEventListener('wheel',e=>{
 e.preventDefault();const r=phStage.getBoundingClientRect();
 zoomBy(e.deltaY<0?1.15:1/1.15,e.clientX-(r.left+r.width/2),e.clientY-(r.top+r.height/2));
},{passive:false});
let phPan=null;
phStage.addEventListener('pointerdown',e=>{if(e.button!==0)return;phPan={x:e.clientX,y:e.clientY,ox:ph.x,oy:ph.y};phStage.setPointerCapture(e.pointerId);phStage.classList.add('panning')});
phStage.addEventListener('pointermove',e=>{if(!phPan)return;ph.fit=false;ph.x=phPan.ox+e.clientX-phPan.x;ph.y=phPan.oy+e.clientY-phPan.y;applyPhoto()});
const phEndPan=()=>{phPan=null;phStage.classList.remove('panning')};
phStage.addEventListener('pointerup',phEndPan);phStage.addEventListener('pointercancel',phEndPan);
phStage.addEventListener('dblclick',e=>{
 if(ph.fit){const r=phStage.getBoundingClientRect();ph.fit=false;ph.scale=1;ph.x=-(e.clientX-(r.left+r.width/2));ph.y=-(e.clientY-(r.top+r.height/2));applyPhoto()}
 else{ph.fit=true;applyPhoto()}
});
// keyboard
windows.photos.addEventListener('keydown',e=>{
 if(ph.mode!=='viewer'||e.target.closest('input'))return;
 const k=e.key;
 if(k==='ArrowRight'){e.preventDefault();stepPhoto(1)}
 else if(k==='ArrowLeft'){e.preventDefault();stepPhoto(-1)}
 else if(k==='+'||k==='='){e.preventDefault();zoomBy(1.25)}
 else if(k==='-'){e.preventDefault();zoomBy(1/1.25)}
 else if(k==='0'){ph.fit=true;applyPhoto()}
 else if(k==='r'||k==='R'){setRot(e.shiftKey?-90:90)}
 else if(k==='Escape'){showGallery()}
});
new ResizeObserver(()=>{if(ph.mode==='viewer'&&ph.fit)applyPhoto()}).observe(phStage);
phToolbar();


// ===== Taskbar / dock: drag to reorder, separators =====
const tbCenter=$('#taskbar .taskbar-center');
const defaultTaskbar=[...tbCenter.querySelectorAll('.tb-btn[data-open]:not([data-store])')].map(b=>b.dataset.open);
const nativeTaskbarNames={browser:'Nova Browser',files:'File Explorer',notes:'Notepad',photos:'Photos',calculator:'Calculator',terminal:'Terminal',settings:'Settings',rainwidgets:'Rainwidgets',novastore:'Novo Store',taskfinder:'Task Finder'};
function nativeTaskbarButton(app){return [...tbCenter.querySelectorAll('.tb-btn[data-open]:not([data-store])')].find(b=>b.dataset.open===app)||null}
function isNativeTaskbarPinned(app){return !((settings.taskbarHidden||[]).includes(app))&&!!nativeTaskbarButton(app)}
function ensureNativeTaskbarButton(app){let b=nativeTaskbarButton(app);if(b)return b;if(!nativeTaskbarNames[app])return null;b=document.createElement('button');b.className='tb-btn';b.dataset.open=app;b.title=nativeTaskbarNames[app];b.setAttribute('aria-label',nativeTaskbarNames[app]);b.innerHTML=`<img alt="" src="${iconData(app)}">`;b.addEventListener('click',()=>openApp(app));tbCenter.append(b);return b}
function pinNativeTaskbar(app){const hidden=new Set(settings.taskbarHidden||[]);hidden.delete(app);settings.taskbarHidden=[...hidden];removeRunningTaskbarButton(app);ensureNativeTaskbarButton(app);const order=taskbarTokens();if(!order.includes(app))order.push(app);settings.taskbarItems=order;renderTaskbar(order);saveSettings();notify((nativeTaskbarNames[app]||app)+' pinned to taskbar')}
function unpinNativeTaskbar(app){const hidden=new Set(settings.taskbarHidden||[]);hidden.add(app);settings.taskbarHidden=[...hidden];const b=nativeTaskbarButton(app);if(b)b.remove();settings.taskbarItems=taskbarTokens();saveSettings();notify((nativeTaskbarNames[app]||app)+' unpinned from taskbar')}
function resetTaskbarPins(){settings.taskbarHidden=[];for(const app of defaultTaskbar)ensureNativeTaskbarButton(app);renderTaskbar(defaultTaskbar);saveTaskbarOrder();notify('Taskbar pins reset')}
function unpinTaskbarButton(b){if(b.dataset.store){const found=findStoreItem(b.dataset.store);if(found){found.item.taskbar=false;saveStore();syncStoreTaskbar();notify(found.item.name+' unpinned from taskbar')}return}if(b.dataset.open&&nativeTaskbarNames[b.dataset.open])unpinNativeTaskbar(b.dataset.open)}
function makeSeparator(token){const d=document.createElement('div');d.className='tb-sep';d.dataset.sep=token;d.title='Separator (drag to move, right-click to remove)';return d}
function newSepToken(){return 'sep:'+Math.random().toString(36).slice(2,8)}
function taskbarTokens(){return [...tbCenter.children].filter(n=>n.id!=='startBtn'&&!n.dataset.temp).map(n=>n.dataset.sep||n.dataset.store||n.dataset.open)}
function saveTaskbarOrder(){settings.taskbarItems=taskbarTokens();saveSettings()}
function renderTaskbar(order){
 const hidden=new Set(settings.taskbarHidden||[]);
 [...tbCenter.querySelectorAll('.tb-btn[data-open]:not([data-store])')].forEach(b=>{if(!b.dataset.temp&&hidden.has(b.dataset.open))b.remove()});
 const apps=new Map([...tbCenter.querySelectorAll('.tb-btn[data-open]:not([data-temp]), .tb-btn[data-store]')].map(b=>[b.dataset.store||b.dataset.open,b]));
 tbCenter.querySelectorAll('.tb-sep').forEach(n=>n.remove());
 const saved=Array.isArray(order)?order:defaultTaskbar,seen=new Set(),out=[];
 for(const t of saved){if(typeof t!=='string')continue;if(t.startsWith('sep:'))out.push(makeSeparator(t));else if(apps.has(t)&&!seen.has(t)){seen.add(t);out.push(apps.get(t))}}
 for(const[app,el]of apps)if(!seen.has(app))out.push(el);
 const temps=[...tbCenter.querySelectorAll('.tb-btn[data-temp]')];out.push(...temps);
 tbCenter.append(...out);
}
function tbInsertIndexNode(cx,skip){
 return [...tbCenter.children].filter(n=>n!==skip&&n.id!=='startBtn').find(n=>{const r=n.getBoundingClientRect();return r.left+r.width/2>cx})||null;
}
renderTaskbar(settings.taskbarItems);

let tbDrag=null,tbSuppressClick=false;
tbCenter.addEventListener('pointerdown',e=>{
 const el=e.target.closest('.tb-btn[data-open], .tb-btn[data-store], .tb-sep');if(!el||e.button!==0)return;
 tbDrag={el,id:e.pointerId,x0:e.clientX,moved:false,grab:e.clientX-el.getBoundingClientRect().left};
});
tbCenter.addEventListener('pointermove',e=>{
 if(!tbDrag)return;
 const d=tbDrag;
 if(!d.moved){
  if(Math.abs(e.clientX-d.x0)<6)return;
  d.moved=true;try{d.el.setPointerCapture(d.id)}catch{}
  d.el.classList.add('tb-dragging');d.el.style.transition='none';
 }
 const w=d.el.getBoundingClientRect().width,cx=e.clientX-d.grab+w/2,next=tbInsertIndexNode(cx,d.el);
 if(next){if(d.el.nextElementSibling!==next)tbCenter.insertBefore(d.el,next)}
 else if(tbCenter.lastElementChild!==d.el)tbCenter.append(d.el);
 d.el.style.transform='';const r=d.el.getBoundingClientRect();
 d.el.style.transform=`translateX(${e.clientX-d.grab-r.left}px)`;
});
function tbEnd(){
 const d=tbDrag;tbDrag=null;if(!d||!d.moved)return;
 d.el.classList.remove('tb-dragging');d.el.style.transform='';d.el.style.transition='';
 tbSuppressClick=true;setTimeout(()=>{tbSuppressClick=false},60);
 saveTaskbarOrder();
}
tbCenter.addEventListener('pointerup',tbEnd);tbCenter.addEventListener('pointercancel',tbEnd);
tbCenter.addEventListener('click',e=>{if(tbSuppressClick){e.stopPropagation();e.preventDefault();tbSuppressClick=false}},true);

function addTaskbarSeparator(cx){
 const sep=makeSeparator(newSepToken()),next=tbInsertIndexNode(cx,null);
 if(next)tbCenter.insertBefore(sep,next);else tbCenter.append(sep);
 saveTaskbarOrder();notify('Separator added');
}
$('#taskbar').addEventListener('contextmenu',e=>{
 const appBtn=e.target.closest('.tb-btn[data-open], .tb-btn[data-store]');
 if(appBtn&&appBtn.id!=='startBtn'){
  const ref=appBtn.dataset.store,app=appBtn.dataset.open;
  const label=ref?(findStoreItem(ref)?.item?.name||'App'):(nativeTaskbarNames[app]||app);
  if(appBtn.dataset.temp){
   showMenuAt(e,[['Close app',()=>{const w=windows[app];if(w)closeApp(w)}],['Open',()=>openApp(app)],['Taskbar settings',()=>{openApp('settings');const b=document.querySelector('[data-settings="taskbar"]');if(b)b.click()}]]);
  }else{
   showMenuAt(e,[['Unpin from taskbar',()=>unpinTaskbarButton(appBtn)],['Open',()=>ref?openStoreItem(ref):openApp(app)],['Taskbar settings',()=>{openApp('settings');const b=document.querySelector('[data-settings="taskbar"]');if(b)b.click()}]]);
  }
  return;
 }
 const sep=e.target.closest('.tb-sep'),x=e.clientX;
 showMenuAt(e,[
  ['Add separator',()=>addTaskbarSeparator(x)],
  sep?['Remove separator',()=>{sep.remove();saveTaskbarOrder()}]:null,
  ['Reset taskbar icons',resetTaskbarPins],
  ['Taskbar settings',()=>{openApp('settings');const b=document.querySelector('[data-settings="taskbar"]');if(b)b.click()}]
 ]);
});


// ===== Rainwidgets: a Rainmeter-style clock + date on the desktop =====
const RW_KEY='nova.rainWidgets.v1';
const RW_FONTS=[['System UI','system-ui, sans-serif'],['Segoe UI',"'Segoe UI', Tahoma, sans-serif"],['Arial','Arial, Helvetica, sans-serif'],['Verdana','Verdana, Geneva, sans-serif'],['Trebuchet MS',"'Trebuchet MS', sans-serif"],['Georgia','Georgia, serif'],['Times New Roman',"'Times New Roman', Times, serif"],['Courier New',"'Courier New', monospace"],['Consolas',"Consolas, 'Lucida Console', monospace"],['Impact','Impact, Haettenschweiler, sans-serif'],['Comic Sans MS',"'Comic Sans MS', cursive"],['Brush Script MT',"'Brush Script MT', cursive"]];
const RW_DEFAULT={enabled:false,x:50,y:32,locked:false,
 clock:{font:RW_FONTS[1][1],custom:'',size:96,color:'#ffffff',bold:false,h24:false,seconds:false,shadow:true},
 date:{font:RW_FONTS[1][1],custom:'',size:26,color:'#e8eefc',bold:false,format:'long',shadow:true,dx:0,dy:0,gap:6}};
let rw=JSON.parse(JSON.stringify(RW_DEFAULT));
try{const v=JSON.parse(localStorage.getItem(RW_KEY)||'{}');rw={...rw,...v,clock:{...rw.clock,...(v.clock||{})},date:{...rw.date,...(v.date||{})}}}catch{}
function rwSave(){try{localStorage.setItem(RW_KEY,JSON.stringify(rw))}catch{}}
const rwEl=document.createElement('div');rwEl.id='rainWidget';rwEl.innerHTML='<div class="rw-clock"></div><div class="rw-date"></div>';desktop.append(rwEl);
const rwFontFamily=c=>(c.custom&&c.custom.trim()?`'${c.custom.trim().replace(/['"]/g,'')}', `:'')+c.font;
const RW_DATE_FORMATS={long:{weekday:'long',year:'numeric',month:'long',day:'numeric'},medium:{weekday:'short',month:'short',day:'numeric',year:'numeric'},short:{month:'numeric',day:'numeric',year:'numeric'},day:{weekday:'long'}};
function rwPaint(root){
 const c=root.querySelector('.rw-clock'),d=root.querySelector('.rw-date'),now=new Date(),K=rw.clock,D=rw.date;
 const topts={hour:K.h24?'2-digit':'numeric',minute:'2-digit'};if(K.seconds)topts.second='2-digit';if(K.h24)topts.hourCycle='h23';
 c.textContent=now.toLocaleTimeString([],topts);
 d.textContent=now.toLocaleDateString([],RW_DATE_FORMATS[D.format]||RW_DATE_FORMATS.long);
 const style=(el,o)=>{el.style.fontFamily=rwFontFamily(o);el.style.fontSize=o.size+'px';el.style.color=o.color;el.style.fontWeight=o.bold?'700':'400';el.style.textShadow=o.shadow?'0 2px 12px rgba(0,0,0,.45)':'none'};
 style(c,K);style(d,D);d.style.marginTop=D.gap+'px';d.style.transform=`translate(${D.dx}px,${D.dy}px)`;
}
function rwApply(){
 rwEl.style.display=rw.enabled?'block':'none';
 rwEl.style.left=rw.x+'%';rwEl.style.top=rw.y+'%';
 rwEl.classList.toggle('locked',rw.locked);rwEl.classList.toggle('unlocked',!rw.locked);
 if(rw.enabled)rwPaint(rwEl);
 rwPaintPreview();
}
function rwPaintPreview(){
 if(!(windows.rainwidgets&&windows.rainwidgets.classList.contains('open')))return;
 const box=$('#rwPreview'),pv=box.querySelector('.rw-pv');rwPaint(box);pv.style.transform='none';
 const sc=Math.min(1,(box.clientWidth-24)/pv.offsetWidth,(box.clientHeight-24)/pv.offsetHeight);pv.style.transform=`scale(${sc})`;
}
// Rainwidgets tick: only run when widget enabled or settings window open; align to second boundary
let rwTickTimer=null;
function rwTick(){
 const needPaint=rw.enabled||(windows.rainwidgets&&windows.rainwidgets.classList.contains('open'));
 if(needPaint){if(rw.enabled)rwPaint(rwEl);rwPaintPreview()}
 // Schedule next tick aligned to the next second
 const msToNextSec=1000-new Date().getMilliseconds();
 rwTickTimer=setTimeout(rwTick,needPaint?msToNextSec:2000);
}
rwTick();
// drag the widget on the desktop
let rwDrag=null;
rwEl.addEventListener('pointerdown',e=>{if(rw.locked||e.button!==0)return;rwDrag=true;rwEl.setPointerCapture(e.pointerId);e.preventDefault()});
rwEl.addEventListener('pointermove',e=>{
 if(!rwDrag)return;const r=desktop.getBoundingClientRect();
 rw.x=Math.round(Math.min(100,Math.max(0,(e.clientX-r.left)/r.width*100))*10)/10;rw.y=Math.round(Math.min(100,Math.max(0,(e.clientY-r.top)/r.height*100))*10)/10;
 rwEl.style.left=rw.x+'%';rwEl.style.top=rw.y+'%';rwSyncControls();
});
const rwEndDrag=()=>{if(rwDrag){rwDrag=null;rwSave()}};
rwEl.addEventListener('pointerup',rwEndDrag);rwEl.addEventListener('pointercancel',rwEndDrag);
// the settings panel (built once)
const rwControls=[];
function rwSyncControls(){rwControls.forEach(fn=>fn())}
function rwBuild(){
 const panel=$('#rwPanels');panel.replaceChildren();
 const sect=t=>{const h=document.createElement('h3');h.textContent=t;panel.append(h)};
 const row=(label,control)=>{const r=document.createElement('div');r.className='rw-row';const l=document.createElement('label');l.textContent=label;r.append(l,...[].concat(control));panel.append(r);return r};
 const commit=()=>{rwSave();rwApply()};
 const slider=(label,get,set,min,max,unit='')=>{const i=document.createElement('input');i.type='range';i.min=min;i.max=max;const v=document.createElement('span');v.className='rw-val';
  const sync=()=>{i.value=get();v.textContent=get()+unit};i.oninput=()=>{set(Number(i.value));v.textContent=i.value+unit;commit()};sync();rwControls.push(sync);row(label,[i,v])};
 const color=(label,get,set)=>{const i=document.createElement('input');i.type='color';const h=document.createElement('span');h.className='rw-hex';
  const sync=()=>{i.value=get();h.textContent=get().toUpperCase()};i.oninput=()=>{set(i.value);h.textContent=i.value.toUpperCase();commit()};sync();rwControls.push(sync);row(label,[i,h])};
 const check=(label,get,set)=>{const i=document.createElement('input');i.type='checkbox';const sync=()=>{i.checked=get()};i.onchange=()=>{set(i.checked);commit()};sync();rwControls.push(sync);row(label,i)};
 const font=(o)=>{const sel=document.createElement('select');RW_FONTS.forEach(([n,v])=>{const op=document.createElement('option');op.value=v;op.textContent=n;sel.append(op)});
  const cu=document.createElement('input');cu.type='text';cu.placeholder='Or type any installed font name';
  const sync=()=>{sel.value=o.font;cu.value=o.custom||''};sel.onchange=()=>{o.font=sel.value;commit()};cu.oninput=()=>{o.custom=cu.value;commit()};sync();rwControls.push(sync);
  row('Font',sel);row('Custom font',cu)};
 sect('Clock');font(rw.clock);
 slider('Size',()=>rw.clock.size,v=>rw.clock.size=v,16,260,' px');color('Color',()=>rw.clock.color,v=>rw.clock.color=v);
 check('Bold',()=>rw.clock.bold,v=>rw.clock.bold=v);check('24-hour time',()=>rw.clock.h24,v=>rw.clock.h24=v);check('Show seconds',()=>rw.clock.seconds,v=>rw.clock.seconds=v);check('Shadow',()=>rw.clock.shadow,v=>rw.clock.shadow=v);
 sect('Date');font(rw.date);
 const fmt=document.createElement('select');[['long','Monday, January 5, 2026'],['medium','Mon, Jan 5, 2026'],['short','1/5/2026'],['day','Monday']].forEach(([k,t])=>{const op=document.createElement('option');op.value=k;op.textContent=t;fmt.append(op)});
 const fsync=()=>{fmt.value=rw.date.format};fmt.onchange=()=>{rw.date.format=fmt.value;commit()};fsync();rwControls.push(fsync);row('Format',fmt);
 slider('Size',()=>rw.date.size,v=>rw.date.size=v,10,140,' px');color('Color',()=>rw.date.color,v=>rw.date.color=v);
 check('Bold',()=>rw.date.bold,v=>rw.date.bold=v);check('Shadow',()=>rw.date.shadow,v=>rw.date.shadow=v);
 sect('Position');
 slider('Widget X',()=>rw.x,v=>rw.x=v,0,100,' %');slider('Widget Y',()=>rw.y,v=>rw.y=v,0,100,' %');
 slider('Date offset X',()=>rw.date.dx,v=>rw.date.dx=v,-300,300,' px');slider('Date offset Y',()=>rw.date.dy,v=>rw.date.dy=v,-200,200,' px');
 slider('Gap to clock',()=>rw.date.gap,v=>rw.date.gap=v,-20,80,' px');
 check('Lock position',()=>rw.locked,v=>rw.locked=v);
 const br=document.createElement('div');br.className='rw-row';br.style.marginTop='20px';
 const center=document.createElement('button');center.className='rw-btn';center.textContent='Center widget';center.onclick=()=>{rw.x=50;rw.y=50;rwSyncControls();commit()};
 const reset=document.createElement('button');reset.className='rw-btn';reset.textContent='Reset everything';reset.onclick=async()=>{
  if(!await novaConfirm('Reset Rainwidgets to its default look?',{title:'Reset Rainwidgets',icon:'question',okText:'Reset'}))return;
  const on=rw.enabled;rw=JSON.parse(JSON.stringify(RW_DEFAULT));rw.enabled=on;rwSyncControls();commit();
 };
 br.append(center,reset);panel.append(br);
}
rwBuild();
$('#rwEnabled').checked=rw.enabled;
$('#rwEnabled').addEventListener('change',e=>{rw.enabled=e.target.checked;rwSave();rwApply();notify(rw.enabled?'Rainwidgets is on':'Rainwidgets is off')});
rwApply();

// ===== Novo Store: bookmarks + your own HTML apps =====
const STORE_KEY='nova.store.v1';
let storeData={bookmarks:[],apps:[]};
try{const v=JSON.parse(localStorage.getItem(STORE_KEY)||'{}');storeData={bookmarks:v.bookmarks||[],apps:v.apps||[]}}catch{}
function saveStore(){try{localStorage.setItem(STORE_KEY,JSON.stringify(storeData))}catch{notify('Could not save: browser storage is full')}try{queueAppJsonWrites()}catch{}}
const storeItems=()=>[...storeData.bookmarks.map(item=>({kind:'bm',ref:'bm:'+item.id,item})),...storeData.apps.map(item=>({kind:'app',ref:'app:'+item.id,item}))];
const findStoreItem=ref=>storeItems().find(x=>x.ref===ref);
function storeIconUrl(name,legacyEmoji){
 let h=0;for(const ch of String(name||'App'))h=(h*31+ch.charCodeAt(0))>>>0;
 const c1=`hsl(${h%360},70%,62%)`,c2=`hsl(${(h+42)%360},68%,43%)`;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="14" fill="url(#g)"/><g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="13" y="14" width="38" height="36" rx="4"/><path d="M13 24h38M20 19h.5M25 19h.5M21 33h22M21 40h16"/></g></svg>`;
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
function normalizeUrl(raw){let u=(raw||'').trim();if(!u)return '';if(!/^https?:\/\//i.test(u))u='https://'+u;try{const x=new URL(u);return x.hostname.includes('.')||x.hostname==='localhost'?x.href:''}catch{return ''}}

// Custom apps can run in an isolated iframe or, for trusted apps, without sandbox restrictions.
// Existing apps without an explicit setting remain sandboxed by default.
const APP_SANDBOX_FLAGS='allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads';
function applyAppSandbox(w,app){
 const frame=w&&w.querySelector('iframe.custom-app-frame');if(!frame)return;
 if(!app||app.sandboxed!==false)frame.setAttribute('sandbox',APP_SANDBOX_FLAGS);
 else frame.removeAttribute('sandbox');
}

// App storage bridge. Apps communicate with the host using postMessage and the host validates the sending iframe.
// NovaFS = full file system (needs the app's file permission). NovaStorage = old private-folder saves (kept for older apps).
const APP_STORAGE_CHANNEL='nova-storage-v1';
const APP_STORAGE_FILE_LIMIT=1024*1024;
const APP_STORAGE_TOTAL_LIMIT=10*1024*1024;
function validAppStorageName(name){
 return typeof name==='string'&&name.trim().length>0&&name.length<=120&&name.trim()!=='..'&&!/[\\/\0]/.test(name)&&name.trim()!=='.';
}
async function appStorageFolder(app){
 const source=await getEntry(app.fileId);if(!source)throw new Error('App file is missing.');
 let folder=app.appDataFolderId?await getEntry(app.appDataFolderId):null;
 if(folder&&folder.type==='folder'&&folder.parent===source.parent)return folder;
 const siblings=(await allEntries()).filter(e=>e.parent===source.parent);
 const name=uniqueName('AppData - '+app.id.slice(0,8),siblings);
 folder={id:makeId(),name,type:'folder',parent:source.parent,created:Date.now(),appDataOwner:app.id};
 await putEntry(folder);app.appDataFolderId=folder.id;saveStore();return folder;
}
async function appStorageRequest(app,method,name,value){
 if(app.storagePermission!=='granted'){
  if(app.storagePermission==='denied')throw new Error('AppData access is blocked. Enable it in Novo Store → Apps → Edit.');
  const allowed=await novaConfirm('Allow “'+app.name+'” to save and load files in its own private AppData folder? Other apps cannot access these files.',{title:'App storage permission',icon:'question',okText:'Allow'});
  app.storagePermission=allowed?'granted':'denied';saveStore();
  if(!allowed)throw new Error('AppData permission was denied. You can enable it in Novo Store → Apps → Edit.');
 }
 const folder=await appStorageFolder(app);
 if(method==='list'){
  return (await allEntries()).filter(e=>e.parent===folder.id&&e.type==='file').map(e=>({name:e.name,size:e.size||e.blob?.size||0,updated:e.modified||e.created||0})).sort((a,b)=>a.name.localeCompare(b.name));
 }
 if(!validAppStorageName(name))throw new Error('Use a simple file name (no folders or path separators).');
 const entries=(await allEntries()).filter(e=>e.parent===folder.id&&e.type==='file');
 const existing=entries.find(e=>e.name===name);
 if(method==='load'||method==='loadText'){
  if(!existing?.blob) return null;
  const raw=await existing.blob.text();
  if(method==='loadText')return raw;
  try{return JSON.parse(raw)}catch{return null}
 }
 if(method==='remove'){
  if(existing)await deleteEntry(existing.id);
  return !!existing;
 }
 let raw,mime;
 if(method==='save'){
  raw=JSON.stringify(value);if(raw===undefined)throw new Error('That value cannot be saved as JSON.');mime='application/json';
 }else if(method==='saveText'){
  if(typeof value!=='string')throw new Error('saveText expects a string.');raw=value;mime='text/plain';
 }else throw new Error('Unknown NovaStorage method.');
 const blob=new Blob([raw],{type:mime});
 if(blob.size>APP_STORAGE_FILE_LIMIT)throw new Error('Each app save file is limited to 1 MB.');
 const used=entries.reduce((n,e)=>n+(e.id===existing?.id?0:(e.size||e.blob?.size||0)),0);
 if(used+blob.size>APP_STORAGE_TOTAL_LIMIT)throw new Error('This app has reached its 10 MB storage limit.');
 const record={id:existing?.id||makeId(),name,type:'file',mime,blob,size:blob.size,parent:folder.id,created:existing?.created||Date.now(),modified:Date.now()};
 await putEntry(record);return {name,size:blob.size};
}
// ===== NovaFS: full virtual file system for apps =====
// Apps talk to the host through postMessage. With permission, an app can read, write, create,
// list, copy, move and delete files and folders ANYWHERE in Nova's virtual file system.
const FS_FILE_LIMIT=50*1024*1024;
const FS_SYSTEM_FOLDERS=['Desktop','Documents','Downloads','Pictures','Music','Program Files','Startup','system'];
const FS_MIME={txt:'text/plain',md:'text/markdown',json:'application/json',html:'text/html',htm:'text/html',css:'text/css',js:'text/javascript',csv:'text/csv',xml:'application/xml',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',mp4:'video/mp4',webm:'video/webm',pdf:'application/pdf'};
const FS_ROOT={id:'root',name:'',type:'folder',parent:null};
function fsMimeFor(name){return name.includes('.')?FS_MIME[name.split('.').pop().toLowerCase()]||'':''}
function fsParts(path){
 if(typeof path!=='string')throw new Error('A path must be text, like "/Documents/notes.txt".');
 const out=[];
 for(const p of path.replace(/\\/g,'/').split('/')){
  if(!p||p==='.')continue;
  if(p==='..'){out.pop();continue}
  if(!p.trim()||p.length>255||/[\u0000-\u001f]/.test(p))throw new Error('Invalid name in path: "'+p.slice(0,40)+'"');
  out.push(p);
 }
 return out;
}
const fsFind=(all,parentId,name)=>all.find(e=>e.parent===parentId&&e.name.toLowerCase()===name.toLowerCase());
function fsLookup(all,parts){
 let cur=FS_ROOT;
 for(const name of parts){
  if(cur.type!=='folder')return undefined;
  cur=fsFind(all,cur.id,name);if(!cur)return undefined;
 }
 return cur;
}
function fsPathOf(all,entry){
 const names=[];let cur=entry,guard=0;
 while(cur&&cur.id!=='root'&&guard++<200){names.unshift(cur.name);const pid=cur.parent;cur=pid==='root'?FS_ROOT:all.find(e=>e.id===pid)}
 return '/'+names.join('/');
}
function fsStat(e,path){
 return {name:e.id==='root'?'/':e.name,path,type:e.type==='folder'?'folder':e.type==='file'?'file':'other',size:e.type==='file'?(e.size??e.blob?.size??0):0,mime:e.mime||null,created:e.created||0,modified:e.modified||e.created||0};
}
function fsDescendants(all,id){
 const out=[],stack=[id];
 while(stack.length){const cur=stack.pop();for(const e of all)if(e.parent===cur){out.push(e);if(e.type==='folder')stack.push(e.id)}}
 return out;
}
const fsIsAppSource=e=>storeData.apps.some(a=>a.fileId===e.id);
function fsIsProtected(all,e){
 if(!e||e.id==='root')return true;
 if(e.parent==='root'&&e.type==='folder'&&FS_SYSTEM_FOLDERS.includes(e.name))return true;
 if(e.type==='app'||fsIsAppSource(e)||fsIsSystemFile(e)||storeData.apps.some(a=>a.folderId===e.id))return true;
 const prog=all.find(x=>x.parent==='root'&&x.name==='Program Files'&&x.type==='folder');
 return !!prog&&e.parent===prog.id;
}
function fsToBlob(data){
 if(data instanceof Blob)return data;
 if(data instanceof ArrayBuffer||ArrayBuffer.isView(data))return new Blob([data]);
 if(typeof data==='string')return new Blob([data],{type:'text/plain'});
 let raw;try{raw=JSON.stringify(data)}catch{raw=undefined}
 if(raw===undefined)throw new Error('writeFile can save text, JSON-friendly data (objects, arrays, numbers), or binary data (ArrayBuffer / Blob).');
 return new Blob([raw],{type:'application/json'});
}
async function fsEnsureFolder(all,parts,recursive){
 let cur=FS_ROOT,created=false;
 for(let i=0;i<parts.length;i++){
  const name=parts[i],found=fsFind(all,cur.id,name);
  if(found){if(found.type!=='folder')throw new Error('“'+name+'” already exists and is not a folder.');cur=found;continue}
  if(!recursive&&i<parts.length-1)throw new Error('Folder does not exist: /'+parts.slice(0,i+1).join('/')+' (use recursive:true to create parent folders).');
  const now=Date.now(),folder={id:makeId(),name,type:'folder',parent:cur.id,created:now,placed:now};
  await putEntry(folder);all.push(folder);created=true;cur=folder;
 }
 return {folder:cur,created};
}
async function fsParentFor(all,parts,createDirs){
 const dirParts=parts.slice(0,-1);
 if(createDirs!==false)return (await fsEnsureFolder(all,dirParts,true)).folder;
 const parent=fsLookup(all,dirParts);
 if(!parent)throw new Error('Folder does not exist: /'+dirParts.join('/'));
 if(parent.type!=='folder')throw new Error('/'+dirParts.join('/')+' is not a folder.');
 return parent;
}
const fsOpts=o=>o&&typeof o==='object'?o:{};
const fsKindWord=e=>e.type==='folder'?'a folder':e.type==='file'?'a file':'a shortcut';
const fsOps={
 async readFile(path,as){
  const mode=(as&&typeof as==='object'?as.as:as)||'text';
  if(!['text','json','binary'].includes(mode))throw new Error('readFile type must be "text", "json" or "binary".');
  const all=await allEntries(),e=fsLookup(all,fsParts(path));
  if(!e)throw new Error('File not found: '+path);
  if(e.type!=='file')throw new Error('“'+path+'” is '+fsKindWord(e)+', not a file. Use readDir() to list a folder.');
  const blob=e.blob||new Blob([]);
  if(mode==='binary')return blob.arrayBuffer();
  const text=await blob.text();
  if(mode==='text')return text;
  try{return JSON.parse(text)}catch{throw new Error('That file is not valid JSON: '+path)}
 },
 async writeFile(path,data,options){
  const o=fsOpts(options),parts=fsParts(path);
  if(!parts.length)throw new Error('Give a file path like "/Documents/note.txt".');
  const name=parts[parts.length-1],all=await allEntries();
  const parent=await fsParentFor(all,parts,o.createDirs);
  const existing=fsFind(all,parent.id,name);
  if(existing&&existing.type!=='file')throw new Error('“'+name+'” already exists as '+fsKindWord(existing)+'. Pick a different name.');
  if(existing&&fsIsAppSource(existing))throw new Error('“'+name+'” is an installed app, so other apps cannot change it.');
  if(existing&&fsIsSystemFile(existing)&&!fsTrusted)throw new Error('“'+name+'” is a Nova system file. Only Nova itself (Settings, Novo Store or the Terminal) can change it.');
  const incoming=fsToBlob(data);
  const mime=fsMimeFor(name)||incoming.type||existing?.mime||'application/octet-stream';
  const body=o.append&&existing?.blob?new Blob([existing.blob,incoming],{type:mime}):new Blob([incoming],{type:mime});
  if(body.size>FS_FILE_LIMIT)throw new Error('Files are limited to '+Math.round(FS_FILE_LIMIT/1048576)+' MB.');
  const now=Date.now(),record={...(existing||{}),id:existing?.id||makeId(),name:existing?.name||name,type:'file',mime,blob:body,size:body.size,parent:parent.id,created:existing?.created||now,placed:existing?.placed||now,modified:now};
  try{await putEntry(record)}catch(err){throw new Error(err?.name==='QuotaExceededError'?'Browser storage is full.':(err?.message||'Could not write the file.'))}
  return {path:fsPathOf(all.concat(record),record),size:body.size};
 },
 async mkdir(path,options){
  const o=fsOpts(options),all=await allEntries();
  const {folder,created}=await fsEnsureFolder(all,fsParts(path),o.recursive!==false);
  return {path:fsPathOf(all,folder),created};
 },
 async readDir(path){
  const all=await allEntries(),e=fsLookup(all,fsParts(path||'/'));
  if(!e)throw new Error('Folder not found: '+path);
  if(e.type!=='folder')throw new Error('“'+path+'” is '+fsKindWord(e)+', not a folder. Use readFile() instead.');
  const base=fsPathOf(all,e).replace(/\/$/,'');
  return all.filter(x=>x.parent===e.id).map(x=>fsStat(x,base+'/'+x.name)).sort((a,b)=>(a.type==='folder'?0:1)-(b.type==='folder'?0:1)||a.name.localeCompare(b.name));
 },
 async exists(path){return !!fsLookup(await allEntries(),fsParts(path))},
 async stat(path){
  const all=await allEntries(),e=fsLookup(all,fsParts(path));
  return e?fsStat(e,fsPathOf(all,e)):null;
 },
 async remove(path,options){
  const o=fsOpts(options),all=await allEntries(),e=fsLookup(all,fsParts(path));
  if(!e)return false;
  if(fsIsProtected(all,e))throw new Error('“'+path+'” is part of Nova OS (or an installed app) and cannot be deleted.');
  const kids=e.type==='folder'?fsDescendants(all,e.id):[];
  if(kids.length&&!o.recursive)throw new Error('That folder is not empty. Use remove(path,{recursive:true}) to delete it and everything inside.');
  if(kids.some(k=>fsIsProtected(all,k)))throw new Error('That folder contains protected items (installed apps) and cannot be deleted.');
  for(const k of kids)await deleteEntry(k.id);
  await deleteEntry(e.id);
  return true;
 },
 async rename(from,to,options){
  const o=fsOpts(options),fp=fsParts(from),tp=fsParts(to),all=await allEntries(),e=fsLookup(all,fp);
  if(!e||!fp.length)throw new Error('Not found: '+from);
  if(!tp.length)throw new Error('Give the new path, like "/Documents/new-name.txt".');
  if(fsIsProtected(all,e))throw new Error('“'+from+'” is part of Nova OS (or an installed app) and cannot be moved or renamed.');
  const parent=await fsParentFor(all,tp,o.createDirs),name=tp[tp.length-1];
  if(e.type==='folder'&&(parent.id===e.id||fsDescendants(all,e.id).some(k=>k.id===parent.id)))throw new Error('A folder cannot be moved inside itself.');
  const clash=fsFind(all,parent.id,name);
  if(clash&&clash.id!==e.id)throw new Error('Something named “'+name+'” already exists at the destination.');
  e.parent=parent.id;e.name=name;e.modified=Date.now();
  await putEntry(e);
  return {path:fsPathOf(all,e)};
 },
 async copy(from,to,options){
  const o=fsOpts(options),fp=fsParts(from),tp=fsParts(to),all=await allEntries(),src=fsLookup(all,fp);
  if(!src||!fp.length)throw new Error('Not found: '+from);
  if(src.type!=='file'&&src.type!=='folder')throw new Error('Only files and folders can be copied.');
  if(!tp.length)throw new Error('Give the destination path, like "/Documents/copy.txt".');
  const parent=await fsParentFor(all,tp,o.createDirs),name=tp[tp.length-1];
  if(src.type==='folder'&&(parent.id===src.id||fsDescendants(all,src.id).some(k=>k.id===parent.id)))throw new Error('A folder cannot be copied inside itself.');
  if(fsFind(all,parent.id,name))throw new Error('Something named “'+name+'” already exists at the destination.');
  const now=Date.now();
  async function dup(entry,parentId,newName){
   const copy={...entry,id:makeId(),name:newName,parent:parentId,created:now,placed:now,modified:now};
   delete copy.appDataOwner;delete copy.storeRef;delete copy.order;
   await putEntry(copy);
   if(entry.type==='folder')for(const k of all.filter(x=>x.parent===entry.id&&(x.type==='file'||x.type==='folder')&&!fsIsAppSource(x)))await dup(k,copy.id,k.name);
   return copy;
  }
  const made=await dup(src,parent.id,name);
  return {path:fsPathOf(all.concat(made),made)};
 }
};
let fsTrusted=false;
const fsIsSystemFile=e=>!!e&&(e.id===sysSettingsId||storeData.apps.some(a=>a.jsonId===e.id));
const fsAsking=new Map();
async function fsEnsurePermission(app){
 if(app.fsPermission==='granted')return;
 const blocked='File access is blocked for this app. Enable it in Novo Store → Apps → Edit, or let the user choose a file or folder with NovaFS.pickFile() / pickFolder().';
 if(app.fsPermission==='denied')throw new Error(blocked);
 let ask=fsAsking.get(app.id);
 if(!ask){
  ask=novaConfirm('Allow “'+app.name+'” to read, create, change and delete files and folders anywhere in Nova OS? Only allow this for apps you trust.',{title:'File access permission',icon:'warning',okText:'Allow'}).finally(()=>fsAsking.delete(app.id));
  fsAsking.set(app.id,ask);
 }
 const allowed=await ask;
 if(app.fsPermission!=='granted'&&app.fsPermission!=='denied'){app.fsPermission=allowed?'granted':'denied';saveStore()}
 if(app.fsPermission!=='granted')throw new Error('File access was denied. You can enable it in Novo Store → Apps → Edit.');
}
// Anything the user picks in the file picker is shared with that app for this session (no extra prompt needed).
const fsGrants=new Map();
const FS_PATH_ARGS={readFile:[0],writeFile:[0],mkdir:[0],readDir:[0],exists:[0],stat:[0],remove:[0],rename:[0,1],copy:[0,1]};
function fsGrantCovers(app,parts){
 return (fsGrants.get(app.id)||[]).some(g=>g.length<=parts.length&&g.every((n,i)=>n.toLowerCase()===parts[i].toLowerCase()));
}
async function fsAuthorize(app,op,args){
 if(app.fsPermission==='granted')return;
 const idx=FS_PATH_ARGS[op]||[];
 if(idx.length&&idx.every(i=>{try{return fsGrantCovers(app,fsParts(args[i]))}catch{return false}}))return;
 await fsEnsurePermission(app);
}
let fsQueue=Promise.resolve(),fsRefreshTimer;
const fsSerial=fn=>{const run=fsQueue.then(()=>fn());fsQueue=run.catch(()=>{});return run};
async function fsRefreshExplorer(){
 if(!windows.files.classList.contains('open'))return;
 if(currentFolder!=='root'&&!(await getEntry(currentFolder))){currentFolder='root';folderHistory=[];folderForwardHistory=[]}
 renderFiles();
}
const fsPickers={pickFile:'file',pickFolder:'folder',pickSaveFile:'save'};
async function fsPick(app,mode,options){
 const o=fsOpts(options);
 const run=dialogChain.then(()=>showFilePicker(app,mode,o));dialogChain=run.catch(()=>{});
 const result=await run;
 if(result===null)return null;
 const list=fsGrants.get(app.id)||[];
 for(const p of Array.isArray(result)?result:[result])list.push(fsParts(p));
 fsGrants.set(app.id,list);
 return result;
}
async function fsRequest(app,op,args){
 if(typeof op!=='string')throw new Error('Unknown NovaFS function.');
 if(Object.prototype.hasOwnProperty.call(fsPickers,op)){
  try{return await fsPick(app,fsPickers[op],args[0])}
  finally{fsRefreshExplorer().catch(()=>{})}
 }
 if(!Object.prototype.hasOwnProperty.call(fsOps,op))throw new Error('Unknown NovaFS function: '+op);
 await fsAuthorize(app,op,args);
 try{return await fsSerial(()=>fsOps[op](...args))}
 finally{clearTimeout(fsRefreshTimer);fsRefreshTimer=setTimeout(()=>{fsRefreshExplorer().catch(()=>{})},80)}
}

// ===== File picker: lets the user choose a file / folder / save location inside Nova =====
const FS_ICON_FOLDER='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2 6a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z" fill="#f2b94b"/></svg>';
const FS_ICON_FILE='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" fill="#9fb0cf"/><path d="M14 2v5h5Z" fill="#d3dcee"/></svg>';
function fsAcceptMatcher(accept){
 const list=(Array.isArray(accept)?accept:typeof accept==='string'?accept.split(','):[]).map(a=>String(a).trim().toLowerCase()).filter(Boolean);
 if(!list.length)return()=>true;
 return e=>{
  const n=e.name.toLowerCase(),m=(e.mime||e.blob?.type||fsMimeFor(n)||'').toLowerCase();
  return list.some(a=>a.startsWith('.')?n.endsWith(a):a.endsWith('/*')?m.startsWith(a.slice(0,-1)):a.includes('/')?m===a:n.endsWith('.'+a));
 };
}
const fsBadName=n=>!n||/[\\/]/.test(n)||n==='.'||n==='..'||n.length>255||/[\u0000-\u001f]/.test(n);
function showFilePicker(app,mode,o,customMsg){
 return new Promise(resolve=>{
  const mk=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
  const isFolder=mode==='folder',isSave=mode==='save',multi=mode==='file'&&!!o.multiple,match=fsAcceptMatcher(o.accept);
  const verb=isFolder?'choose a folder':isSave?'save a file':multi?'choose files':'choose a file';
  const prevFocus=document.activeElement;
  const overlay=mk('div','nova-dialog-overlay'),dlg=mk('div','nova-dialog fp-dialog');
  dlg.setAttribute('role','dialog');dlg.setAttribute('aria-modal','true');dlg.tabIndex=-1;
  const titleText=typeof o.title==='string'&&o.title.trim()?o.title.trim().slice(0,80):(isFolder?'Select folder':isSave?'Save as':multi?'Open files':'Open file');
  const title=mk('div','nd-title',titleText);
  const msg=mk('div','fp-msg',customMsg||('“'+String(app.name||'This app')+'” wants you to '+verb+'.'));
  const up=mk('button','fp-btn','↑ Up'),newBtn=mk('button','fp-btn','New folder'),pathEl=mk('div','fp-path'),bar=mk('div','fp-bar');
  up.type='button';newBtn.type='button';bar.append(up,pathEl,newBtn);
  const quick=mk('div','fp-quick'),list=mk('div','fp-list'),status=mk('div','fp-status'),err=mk('div','nd-error');
  let nameInput=null,nameRow=null;
  if(isSave){
   nameRow=mk('label','fp-name');nameRow.append(mk('span','nd-flabel','File name'));
   nameInput=mk('input','nd-input');nameInput.type='text';nameInput.spellcheck=false;
   nameInput.value=typeof o.defaultName==='string'?o.defaultName.slice(0,200):'';nameRow.append(nameInput);
  }
  const footer=mk('div','nd-footer'),cancel=mk('button','nd-btn','Cancel'),ok=mk('button','nd-btn primary',isSave?'Save':isFolder?'Select folder':'Open');
  cancel.type='button';ok.type='button';footer.append(cancel,ok);
  dlg.append(title,msg,bar,quick,list);if(nameRow)dlg.append(nameRow);dlg.append(status,err,footer);
  overlay.append(dlg);

  let all=[],cur=FS_ROOT,done=false;const selected=new Map();
  const showError=t=>{err.textContent=t;err.style.display='block'};
  const hideError=()=>{err.style.display='none'};
  function finish(value){
   if(done)return;done=true;
   overlay.remove();
   try{prevFocus&&prevFocus.focus&&prevFocus.focus()}catch{}
   resolve(value);
  }
  function paint(){
   for(const row of list.children)if(row.dataset&&row.dataset.id)row.classList.toggle('selected',selected.has(row.dataset.id));
   const first=[...selected.values()][0];
   if(isFolder)status.textContent=first?'Selected folder: '+first.name:'Nothing selected — the current folder “'+(cur.name||'/')+'” will be used.';
   else if(isSave)status.textContent='Saving into '+fsPathOf(all,cur);
   else status.textContent=selected.size?(selected.size===1?(first.type==='folder'?'Folder: ':'Selected: ')+first.name:selected.size+' files selected'):(multi?'Click files to select them, then press Open.':'Click a file, then press Open.');
   if(!isFolder&&!isSave)ok.disabled=selected.size===0;
  }
  function navigate(folder){cur=folder;selected.clear();hideError();render()}
  async function render(){
   all=await allEntries();
   if(cur.id!=='root'&&!all.some(e=>e.id===cur.id))cur=FS_ROOT;
   pathEl.textContent=fsPathOf(all,cur);up.disabled=cur.id==='root';
   const kids=all.filter(e=>e.parent===cur.id&&(e.type==='folder'||(e.type==='file'&&(isFolder||match(e)))))
    .sort((a,b)=>(a.type==='folder'?0:1)-(b.type==='folder'?0:1)||a.name.localeCompare(b.name));
   list.replaceChildren();
   if(!kids.length)list.append(mk('div','fp-empty','This folder is empty.'));
   for(const e of kids){
    const row=mk('button','fp-row'),ico=mk('span','fp-ico');row.type='button';row.dataset.id=e.id;
    ico.innerHTML=e.type==='folder'?FS_ICON_FOLDER:FS_ICON_FILE;
    row.append(ico,mk('span','fp-name-text',e.name),mk('span','fp-meta',e.type==='folder'?'':formatSize(e.size||e.blob?.size||0)));
    if(isFolder&&e.type==='file'){row.classList.add('dim');row.disabled=true}
    const choose=()=>{
     if(e.type==='folder'){selected.clear();selected.set(e.id,e)}
     else{
      for(const [id,x] of [...selected])if(x.type==='folder')selected.delete(id);
      if(multi&&selected.has(e.id))selected.delete(e.id);
      else{if(!multi)selected.clear();selected.set(e.id,e)}
      if(isSave)nameInput.value=e.name;
     }
     hideError();paint();
    };
    const openIt=()=>{
     if(e.type==='folder'){navigate(e);return}
     if(!multi)selected.clear();
     selected.set(e.id,e);if(isSave)nameInput.value=e.name;
     confirm();
    };
    row.addEventListener('click',choose);
    row.addEventListener('dblclick',openIt);
    row.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();ev.stopPropagation();openIt()}});
    list.append(row);
   }
   paint();
  }
  async function confirm(){
   hideError();
   try{
    if(isFolder){finish(fsPathOf(all,[...selected.values()][0]||cur));return}
    if(isSave){
     const raw=nameInput.value.trim();
     if(fsBadName(raw))throw new Error('Type a file name (no slashes).');
     const clash=fsFind(all,cur.id,raw);
     if(clash&&clash.type!=='file')throw new Error('A folder with that name already exists here.');
     if(clash&&fsIsAppSource(clash))throw new Error('That file is an installed app and cannot be replaced.');
     if(clash&&!await showDialog({message:'“'+clash.name+'” already exists. Replace it?',title:'Confirm Save As',icon:'warning',okText:'Replace',danger:true}))return;
     finish(fsPathOf(all,cur).replace(/\/$/,'')+'/'+(clash?clash.name:raw));return;
    }
    const sel=[...selected.values()],files=sel.filter(e=>e.type==='file');
    if(!files.length){if(sel.length===1&&sel[0].type==='folder'){navigate(sel[0]);return}throw new Error('Select a file first.')}
    const paths=files.map(e=>fsPathOf(all,e));
    finish(multi?paths:paths[0]);
   }catch(e){showError(e.message||'Something went wrong.')}
  }
  for(const name of ['Desktop','Documents','Downloads','Pictures','Music','All files']){
   const b=mk('button','fp-btn',name);b.type='button';
   b.addEventListener('click',()=>{const f=name==='All files'?FS_ROOT:all.find(e=>e.parent==='root'&&e.name===name&&e.type==='folder');if(f)navigate(f)});
   quick.append(b);
  }
  up.addEventListener('click',()=>{const p=cur.parent==='root'?FS_ROOT:all.find(e=>e.id===cur.parent);navigate(p||FS_ROOT)});
  newBtn.addEventListener('click',async()=>{
   hideError();
   const name=await showDialog({message:'Name your new folder:',title:'New folder',icon:'folder-new',okText:'Create',input:{value:'New folder',selectName:false}});
   const n=typeof name==='string'?name.trim():'';if(!n)return;
   try{
    if(fsBadName(n))throw new Error('Use a simple folder name (no slashes).');
    all=await allEntries();
    if(fsFind(all,cur.id,n))throw new Error('Something named “'+n+'” already exists here.');
    const now=Date.now(),f={id:makeId(),name:n,type:'folder',parent:cur.id,created:now,placed:now};
    await putEntry(f);navigate(f);
   }catch(e){showError(e.message||'Could not create the folder.')}
  });
  ok.addEventListener('click',confirm);cancel.addEventListener('click',()=>finish(null));
  if(nameInput)nameInput.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();ev.stopPropagation();confirm()}});
  overlay.addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();finish(null)}});
  overlay.addEventListener('pointerdown',ev=>ev.stopPropagation());
  document.body.append(overlay);
  (nameInput||dlg).focus();if(nameInput)nameInput.select();
  allEntries().then(entries=>{
   let start;try{start=fsLookup(entries,fsParts(typeof o.startIn==='string'?o.startIn:'/Documents'))}catch{}
   if(!start||start.type!=='folder')start=fsLookup(entries,['Documents']);
   cur=start&&start.type==='folder'?start:FS_ROOT;render();
  }).catch(e=>{showError('Could not read the file system.');console.error(e)});
 });
}

window.addEventListener('message',async event=>{
 const msg=event.data;if(msg&&msg.channel===APP_STORAGE_CHANNEL&&msg.type==='activity'){lastActivity=Date.now();return}if(!msg||msg.channel!==APP_STORAGE_CHANNEL||msg.type!=='request'||typeof msg.id!=='string')return;
 const win=Object.values(windows).find(w=>w?.dataset?.custom==='1'&&w.querySelector('iframe.custom-app-frame')?.contentWindow===event.source);
 if(!win)return;
 const app=storeData.apps.find(a=>a.id===win.dataset.appId)||htmlApps.get(win.dataset.appId);if(!app)return;
 let response;
 try{
  const m=typeof msg.method==='string'?msg.method:'',args=Array.isArray(msg.args)?msg.args:[];
  const value=m.startsWith('fs.')?await fsRequest(app,m.slice(3),args):m.startsWith('app.')?await appApiRequest(app,m.slice(4),args):m.startsWith('win.')?await winApiRequest(app,m.slice(4),args,win):m.startsWith('ntf.')?ntfApiRequest(app,m.slice(4),args):m.startsWith('tray.')?trayApiRequest(app,m.slice(5),args):await appStorageRequest(app,msg.method,msg.name,msg.value);
  response={channel:APP_STORAGE_CHANNEL,type:'response',id:msg.id,ok:true,value};
 }catch(error){response={channel:APP_STORAGE_CHANNEL,type:'response',id:msg.id,ok:false,error:error?.message||'Storage request failed.'}}
 try{event.source.postMessage(response,'*')}catch{}
});
// Injected into every custom app: window.NovaFS (full file system) and window.NovaStorage (legacy private saves).
const APP_STORAGE_BRIDGE=`(()=>{
 ${NOVA_AUDIO_PATCH};window.addEventListener('message',e=>{const x=e.data;if(e.source===window.parent&&x&&x.channel==='nova-audio-v1'&&x.type==='state')window.__novaAudio.set(x.volume,x.muted)});try{window.parent.postMessage({channel:'nova-audio-v1',type:'hello'},'*')}catch(_){}
 const channel='nova-storage-v1',pending=new Map();let seq=0;
 const request=(method,name,value,args)=>new Promise((resolve,reject)=>{
  const id=String(Date.now())+'-'+String(++seq);
  const timer=setTimeout(()=>{pending.delete(id);reject(new Error('Nova request timed out.'))},120000);
  pending.set(id,{resolve,reject,timer});
  try{window.parent.postMessage({channel,type:'request',id,method,name,value,args},'*')}
  catch(error){clearTimeout(timer);pending.delete(id);reject(error)}
 });
 window.addEventListener('message',event=>{
  const data=event.data;if(event.source!==window.parent||!data||data.channel!==channel)return;
  if(data.type==='event'){const set=data.name==='closed'?closeHandlers:msgHandlers;for(const fn of [...set]){try{if(data.name==='closed')fn(data.id);else fn(data.data,data.from)}catch(e){console.error(e)}}return}
  if(data.type!=='response')return;
  const task=pending.get(data.id);if(!task)return;pending.delete(data.id);clearTimeout(task.timer);
  if(data.ok)task.resolve(data.value);else task.reject(new Error(data.error||'Nova request failed.'));
 });
 const fsCall=(op,...args)=>request('fs.'+op,undefined,undefined,args);
 {let lastAct=0;const act=()=>{const n=Date.now();if(n-lastAct>4000){lastAct=n;try{window.parent.postMessage({channel,type:'activity'},'*')}catch{}}};for(const ev of ['pointerdown','pointermove','keydown','wheel','touchstart'])window.addEventListener(ev,act,{passive:true,capture:true})}
 const appCall=(op,...args)=>request('app.'+op,undefined,undefined,args);
 const winCall=(op,...args)=>request('win.'+op,undefined,undefined,args);
 const msgHandlers=new Set(),closeHandlers=new Set();
 const NovaWindow=Object.freeze({
  open:options=>winCall('open',options),close:id=>winCall('close',id),focus:id=>winCall('focus',id),
  setTitle:(a,b)=>b===undefined?winCall('setTitle',undefined,a):winCall('setTitle',a,b),
  resize:(width,height,id)=>winCall('resize',id===undefined?undefined:id,width,height),
  move:(x,y,id)=>winCall('move',id===undefined?undefined:id,x,y),
  maximize:id=>winCall('maximize',id),minimize:id=>winCall('minimize',id),
  list:()=>winCall('list'),current:()=>winCall('current'),send:(id,data)=>winCall('send',id,data),
  onMessage:fn=>{msgHandlers.add(fn);return()=>msgHandlers.delete(fn)},onClosed:fn=>{closeHandlers.add(fn);return()=>closeHandlers.delete(fn)}
 });
 const NovaApp=Object.freeze({setIcon:source=>appCall('setIcon',source),resetIcon:()=>appCall('resetIcon')});
 const ntfCall=(op,...args)=>request('ntf.'+op,undefined,undefined,args);
 const NovaNotify=Object.freeze({show:opts=>ntfCall('show',opts),info:(title,message,opts)=>ntfCall('show',Object.assign({title,message},opts||{}))});
 const NovaFS=Object.freeze({
  readFile:(path,as)=>fsCall('readFile',path,as),
  writeFile:(path,data,options)=>fsCall('writeFile',path,data,options),
  appendFile:(path,data,options)=>fsCall('writeFile',path,data,Object.assign({},options,{append:true})),
  mkdir:(path,options)=>fsCall('mkdir',path,options),
  readDir:path=>fsCall('readDir',path),
  exists:path=>fsCall('exists',path),
  stat:path=>fsCall('stat',path),
  remove:(path,options)=>fsCall('remove',path,options),
  rename:(from,to,options)=>fsCall('rename',from,to,options),
  copy:(from,to,options)=>fsCall('copy',from,to,options),
  pickFile:options=>fsCall('pickFile',options),
  pickFiles:options=>fsCall('pickFile',Object.assign({},options,{multiple:true})),
  pickFolder:options=>fsCall('pickFolder',options),
  pickSaveFile:options=>fsCall('pickSaveFile',options)
 });
 const NovaStorage=Object.freeze({
  save:(name,value)=>request('save',name,value),
  load:name=>request('load',name),
  saveText:(name,text)=>request('saveText',name,text),
  loadText:name=>request('loadText',name),
  list:()=>request('list'),
  remove:name=>request('remove',name)
 });
 Object.defineProperty(window,'NovaFS',{value:NovaFS,writable:false,configurable:false,enumerable:true});
 Object.defineProperty(window,'NovaWindow',{value:NovaWindow,writable:false,configurable:false,enumerable:true});
 Object.defineProperty(window,'NovaApp',{value:NovaApp,writable:false,configurable:false,enumerable:true});
 Object.defineProperty(window,'NovaStorage',{value:NovaStorage,writable:false,configurable:false,enumerable:true});
 Object.defineProperty(window,'NovaNotify',{value:NovaNotify,writable:false,configurable:false,enumerable:true});
 // NovaTray: register a system tray icon (runs in background after window close)
 const trayCall=(op,...args)=>request('tray.'+op,undefined,undefined,args);
 const NovaTray=Object.freeze({
  add:opts=>trayCall('add',opts),
  remove:id=>trayCall('remove',id),
  update:(id,opts)=>trayCall('update',id,opts)
 });
 Object.defineProperty(window,'NovaTray',{value:NovaTray,writable:false,configurable:false,enumerable:true});
})();`;
function injectNovaStorageBridge(html){
 const script='<script>'+APP_STORAGE_BRIDGE+'<\/script>';
 const head=html.match(/<head[^>]*>/i);
 return head?html.slice(0,head.index+head[0].length)+script+html.slice(head.index+head[0].length):script+html;
}
function ensureAppWindow(app){
 const name='app:'+app.id;if(windows[name]){applyAppSandbox(windows[name],app);return windows[name]}
 const w=document.createElement('div');w.className='window';w.id='appwin-'+app.id;w.dataset.window=name;w.dataset.custom='1';w.dataset.appId=app.id;
 w.style.width='min(900px,82vw)';w.style.height='min(620px,78vh)';
 w.innerHTML='<div class="titlebar"><div class="window-title"></div><div class="window-controls"><button class="win-control minimize"><span class="material-symbols-rounded" style="font-size:18px">remove</span></button><button class="win-control maximize"><span class="material-symbols-rounded" style="font-size:16px">crop_square</span></button><button class="win-control close"><span class="material-symbols-rounded" style="font-size:18px">close</span></button></div></div><iframe class="custom-app-frame"></iframe>';
 applyAppSandbox(w,app);
 w.querySelector('.window-title').textContent=app.name;const titleIcon=document.createElement('img');titleIcon.className='title-app-icon';titleIcon.alt='';titleIcon.src=appIconUrl(app);w.querySelector('.window-title').prepend(titleIcon);
 document.body.append(w);setupWindow(w);windows[name]=w;return w;
}
async function customAppLoad(w){
 if(!w||w.dataset.loaded)return;
 const app=storeData.apps.find(a=>a.id===w.dataset.appId);if(!app)return;
 const entry=await getEntry(app.fileId);
 if(!entry||!entry.blob){notify('The app file is missing. Re-create the app.');closeApp(w);return}
 const frame=w.querySelector('iframe.custom-app-frame');
 applyAppSandbox(w,app);
 w.dataset.loaded='1';frame.srcdoc=injectNovaStorageBridge(await entry.blob.text());
}
// ===== HTML files open as apps: any .html file in Nova's file system gets its own window =====
const htmlApps=new Map();
async function openHtmlFile(entry){
 if(!entry||!entry.blob){notify('This HTML file is empty or missing');return}
 const name='html:'+entry.id;
 if(windows[name]){openApp(name);return}
 const baseName=entry.name.replace(/\.html?$/i,'');
 const app={id:entry.id,name:baseName,fileId:entry.id,htmlName:entry.name,sandboxed:true,icon:iconData('html')};
 htmlApps.set(entry.id,app);
 const w=document.createElement('div');
 w.className='window';w.id='appwin-html-'+entry.id;w.dataset.window=name;w.dataset.custom='1';w.dataset.appId=entry.id;
 w.style.width='min(900px,82vw)';w.style.height='min(620px,78vh)';
 w.innerHTML='<div class="titlebar"><div class="window-title"></div><div class="window-controls"><button class="win-control minimize"><span class="material-symbols-rounded" style="font-size:18px">remove</span></button><button class="win-control maximize"><span class="material-symbols-rounded" style="font-size:16px">crop_square</span></button><button class="win-control close"><span class="material-symbols-rounded" style="font-size:18px">close</span></button></div></div><iframe class="custom-app-frame"></iframe>';
 const frame=w.querySelector('iframe.custom-app-frame');
 frame.setAttribute('sandbox',APP_SANDBOX_FLAGS);
 w.querySelector('.window-title').textContent=baseName;
 const titleIcon=document.createElement('img');titleIcon.className='title-app-icon';titleIcon.alt='';titleIcon.src=iconData('html');w.querySelector('.window-title').prepend(titleIcon);
 document.body.append(w);setupWindow(w);windows[name]=w;
 openApp(name);
}
async function htmlAppLoad(w){
 if(!w||w.dataset.loaded)return;
 const app=htmlApps.get(w.dataset.appId);if(!app)return;
 const entry=await getEntry(app.fileId);
 if(!entry||!entry.blob){notify('This HTML file is missing.');closeApp(w);return}
 const frame=w.querySelector('iframe.custom-app-frame');
 w.dataset.loaded='1';frame.srcdoc=injectNovaStorageBridge(await entry.blob.text());
}
function openStoreItem(ref){
 const found=findStoreItem(ref);if(!found){notify('That item no longer exists');return}
 if(found.kind==='bm'){openApp('browser');navigate(found.item.url);return}
 ensureAppWindow(found.item);openApp('app:'+found.item.id);
}

// desktop + taskbar pins
async function storeDesktopShortcuts(){const desk=await desktopFolder();if(!desk)return{desk:null,list:[]};return{desk,list:(await allEntries()).filter(e=>e.parent===desk.id&&e.type==='shortcut'&&e.storeRef)}}
async function setOnDesktop(ref,on){
 const found=findStoreItem(ref);const{desk,list}=await storeDesktopShortcuts();if(!desk)return;
 const ex=list.find(e=>e.storeRef===ref);
 if(on&&!ex&&found){
  const sib=(await allEntries()).filter(e=>e.parent===desk.id),now=Date.now();
  await putEntry({id:makeId(),name:uniqueName(found.item.name,sib),type:'shortcut',storeRef:ref,iconUrl:appIconUrl(found.item),iconFallback:storeIconUrl(found.item.name,found.item.emoji),parent:desk.id,created:now,placed:now});
 }else if(!on&&ex)await deleteEntry(ex.id);
}
async function refreshDesktopShortcut(ref){
 const found=findStoreItem(ref);const{list}=await storeDesktopShortcuts();
 for(const e of list.filter(x=>x.storeRef===ref)){if(!found){await deleteEntry(e.id);continue}e.name=found.item.name;e.iconUrl=appIconUrl(found.item);e.iconFallback=storeIconUrl(found.item.name,found.item.emoji);await putEntry(e)}
}
function syncStoreTaskbar(){
 const want=new Map(storeItems().filter(x=>x.item.taskbar).map(x=>[x.ref,x]));
 tbCenter.querySelectorAll('.tb-btn[data-store]').forEach(b=>{if(!want.has(b.dataset.store))b.remove()});
 for(const[ref,{kind,item}]of want){
  let b=tbCenter.querySelector(`.tb-btn[data-store="${ref}"]`);
  if(!b){b=document.createElement('button');b.className='tb-btn';b.dataset.store=ref;if(kind==='app')b.dataset.open='app:'+item.id;b.addEventListener('click',()=>openStoreItem(ref));tbCenter.append(b)}
  b.title=item.name;b.replaceChildren();{const ti=document.createElement('img');ti.alt='';ti.src=appIconUrl(item);ti.dataset.fallback=storeIconUrl(item.name,item.emoji);b.append(ti)}
 }
 renderTaskbar(settings.taskbarItems);
}

// the store window
let nsTab='bookmarks';
$$('.ns-tab').forEach(b=>b.addEventListener('click',()=>{nsTab=b.dataset.tab;storeRender()}));
async function storeRender(){
 $$('.ns-tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===nsTab));
 const isBm=nsTab==='bookmarks',grid2=$('#nsGrid');
 $('#nsTitle').textContent=isBm?'Bookmarks':'Apps';
 $('#nsSub').textContent=isBm?'Save your favorite sites and open them inside Nova OS.':'Turn any HTML file into an app. Apps can use NovaFS to read and write real files in Nova (with your permission).';
 $('#nsAdd').textContent=isBm?'＋ Add bookmark':'＋ Create app';
 const{list}=await storeDesktopShortcuts(),onDesk=new Set(list.map(e=>e.storeRef));
 const items=storeItems().filter(x=>x.kind===(isBm?'bm':'app'));
 grid2.replaceChildren();
 if(!items.length){
  const d=document.createElement('div');d.className='ns-empty';d.style.whiteSpace='pre-line';
  d.textContent=isBm?'No bookmarks yet.\nClick “＋ Add bookmark” to save your first site.':'No apps yet.\nClick “＋ Create app”, upload an .html file, and it becomes an app.';grid2.append(d);return;
 }
 for(const{kind,ref,item}of items){
  const card=document.createElement('div');card.className='ns-card';
  const top=document.createElement('div');top.className='ns-card-top';
  const img=document.createElement('img');img.alt='';img.src=appIconUrl(item);img.dataset.fallback=storeIconUrl(item.name,item.emoji);if(iconHasCustom(item)){img.style.borderRadius='0';img.style.objectFit='contain'}
  const tx=document.createElement('div');const nm=document.createElement('div');nm.className='ns-card-name';nm.textContent=item.name;
  const sb=document.createElement('div');sb.className='ns-card-sub';sb.textContent=kind==='bm'?item.url.replace(/^https?:\/\//,''):(item.sandboxed===false?'HTML app · Sandbox off':'HTML app · Sandboxed');
  tx.append(nm,sb);top.append(img,tx);
  const act=document.createElement('div');act.className='ns-actions';
  const btn=(text,cls,fn,title)=>{const b=document.createElement('button');b.className='ns-btn '+cls;b.textContent=text;if(title)b.title=title;b.onclick=fn;act.append(b);return b};
  btn('Open','open',()=>openStoreItem(ref));
  btn(item.taskbar?'✓ Taskbar':'Taskbar',item.taskbar?'on':'',()=>{item.taskbar=!item.taskbar;saveStore();syncStoreTaskbar();storeRender()},'Keep in the taskbar');
  btn(onDesk.has(ref)?'✓ Desktop':'Desktop',onDesk.has(ref)?'on':'',async()=>{await setOnDesktop(ref,!onDesk.has(ref));storeRender()},'Keep on the desktop');
  btn('Edit','',()=>storeEdit(ref));
  btn('Icon','',()=>storeChangeIcon(ref),'Change the icon');
  btn('Delete','del',()=>storeDelete(ref));
  card.append(top,act);grid2.append(card);
 }
}
$('#nsAdd').addEventListener('click',()=>nsTab==='bookmarks'?storeAddBookmark():storeAddApp());

async function storeAddBookmark(){
 const v=await novaForm('Save a website as a bookmark.',[
  {key:'name',label:'Name',placeholder:'My favorite site'},{key:'url',label:'Address',placeholder:'example.com'},
  {key:'taskbar',type:'checkbox',label:'Keep in the taskbar'},{key:'desktop',type:'checkbox',label:'Keep on the desktop'}
 ],{title:'Add bookmark',icon:'bookmark',okText:'Add',validate:f=>!f.name.trim()?'Please enter a name.':!normalizeUrl(f.url)?'Please enter a valid address, like example.com.':null});
 if(!v)return;
 const item={id:makeId(),name:v.name.trim(),url:normalizeUrl(v.url),taskbar:v.taskbar};
 storeData.bookmarks.push(item);saveStore();syncStoreTaskbar();
 if(v.desktop)await setOnDesktop('bm:'+item.id,true);
 storeRender();notify('Bookmark added');
}
async function storeAddApp(){
 const v=await novaForm('Upload an HTML file and Nova will turn it into an app. Sandbox mode isolates the app from Nova OS. Apps can read, write and create files and folders through NovaFS, and can open a file picker so you choose what they access. Turn it off only for HTML apps you trust; without the sandbox, app code can access and modify Nova OS page data.',[
  {key:'file',type:'file',accept:'.html,.htm,text/html',label:'HTML file'},{key:'name',label:'App name (optional)',placeholder:'Uses the file name if empty'},{key:'icon',type:'file',accept:'image/*,.png',label:'Icon (optional) — PNG, transparent is fine'},
  {key:'taskbar',type:'checkbox',label:'Keep in the taskbar'},{key:'desktop',type:'checkbox',label:'Keep on the desktop'},
  {key:'sandboxed',type:'checkbox',label:'Run this app in sandboxed mode (recommended)',value:true}
 ],{title:'Create app',icon:'app-new',okText:'Create',validate:f=>!f.file?'Please choose an .html file.':!/\.html?$/i.test(f.file.name)?'That is not an .html file.':f.file.size>5*1024*1024?'That file is bigger than 5 MB.':f.icon&&!iconFileLooksOk(f.icon)?'The icon must be an image (PNG recommended).':null});
 if(!v)return;
 if(v.sandboxed===false&&!await novaConfirm('Sandbox mode is OFF. This HTML app can access and modify Nova OS page data and interact with the host page. Only continue if you trust this app’s code.',{title:'Run without sandbox?',icon:'warning',okText:'Continue'}))return;
 const baseName=v.name.trim()||v.file.name.replace(/\.html?$/i,'');
 const item={id:makeId(),name:baseName,taskbar:v.taskbar,sandboxed:v.sandboxed!==false};
 const folder=await createAppFolder(item),now=Date.now();
 const entry={id:makeId(),name:safeFolderName(v.file.name),type:'file',mime:'text/html',blob:new Blob([v.file],{type:'text/html'}),size:v.file.size,parent:folder.id,created:now,placed:now};
 await putEntry(entry);item.fileId=entry.id;item.htmlName=entry.name;
 if(v.icon){try{item.icon=await iconFromBlob(v.icon)}catch(err){notify('Icon skipped: '+(err?.message||'not an image'))}}
 storeData.apps.push(item);saveStore();syncStoreTaskbar();
 if(v.desktop)await setOnDesktop('app:'+item.id,true);
 refreshFilesIfOpen();storeRender();notify(`“${baseName}” is ready`);
}
async function storeEdit(ref){
 const found=findStoreItem(ref);if(!found)return;const{kind,item}=found;
 const fields=[{key:'name',label:'Name',value:item.name}];
 if(kind==='bm')fields.push({key:'url',label:'Address',value:item.url});else{
  fields.push({key:'file',type:'file',accept:'.html,.htm,text/html',label:'Replace HTML file (optional)'});
  fields.push({key:'sandboxed',type:'checkbox',label:'Run this app in sandboxed mode (recommended)',value:item.sandboxed!==false});
  fields.push({key:'fsGranted',type:'checkbox',label:'Allow this app to read and write files anywhere in Nova OS (NovaFS)',value:item.fsPermission==='granted'});
  fields.push({key:'storageGranted',type:'checkbox',label:'Allow legacy private AppData saves (NovaStorage)',value:item.storagePermission!=='denied'});
 }
 fields.push({key:'icon',type:'file',accept:'image/*,.png',label:'Replace icon (optional) — PNG, transparent is fine'});
 const v=await novaForm(kind==='bm'?'Edit this bookmark.':"Edit this app. Sandbox mode limits the app's access to Nova OS. Turning it off gives trusted HTML code broad access to this page and its stored data.",fields,{title:kind==='bm'?'Edit bookmark':'Edit app',icon:kind==='bm'?'bookmark':'app-new',okText:'Save',
  validate:f=>!f.name.trim()?'Please enter a name.':f.icon&&!iconFileLooksOk(f.icon)?'The icon must be an image (PNG recommended).':kind==='bm'&&!normalizeUrl(f.url)?'Please enter a valid address.':kind==='app'&&f.file&&!/\.html?$/i.test(f.file.name)?'That is not an .html file.':null});
 if(!v)return;
 if(kind==='app'&&item.sandboxed!==false&&v.sandboxed===false&&!await novaConfirm('Sandbox mode is being turned OFF. This HTML app can access and modify Nova OS page data and interact with the host page. Only continue if you trust this app’s code.',{title:'Disable app sandbox?',icon:'warning',okText:'Disable sandbox'}))return;
 item.name=v.name.trim();
 if(kind==='app'&&item.folderId){try{const f=await getEntry(item.folderId);if(f){const sib=(await allEntries()).filter(e=>e.parent===f.parent&&e.id!==f.id);const nn=uniqueName(safeFolderName(item.name),sib);if(nn!==f.name){f.name=nn;await putEntry(f)}}}catch{}}
 if(v.icon){try{const ic=await iconFromBlob(v.icon);delete item.iconCache;delete item.iconLink;item.icon=ic}catch(err){notify('Icon skipped: '+(err?.message||'not an image'))}}
 if(kind==='bm')item.url=normalizeUrl(v.url);
 else{
  item.sandboxed=v.sandboxed!==false;
  item.storagePermission=v.storageGranted?'granted':'denied';
  if(v.fsGranted)item.fsPermission='granted';else if(item.fsPermission==='granted')item.fsPermission='denied';
  const w=windows['app:'+item.id];
  if(v.file){const e=await getEntry(item.fileId);if(e){e.blob=new Blob([v.file],{type:'text/html'});e.size=v.file.size;await putEntry(e)}}
  if(w){w.querySelector('iframe').srcdoc='';delete w.dataset.loaded;applyAppSandbox(w,item);if(w.classList.contains('open'))customAppLoad(w)}
  if(w)winTitleSet(w,item.name);
 }
 saveStore();syncStoreTaskbar();await refreshDesktopShortcut(ref);refreshFilesIfOpen();storeRender();
}
async function storeDelete(ref){
 const found=findStoreItem(ref);if(!found)return;const{kind,item}=found;
 if(!await novaConfirm(kind==='bm'?`Delete the bookmark “${item.name}”?`:`Delete the app “${item.name}”? Its file in Program Files will be deleted too.`,{title:kind==='bm'?'Delete bookmark':'Delete app',icon:'warning',okText:'Delete',danger:true}))return;
 await setOnDesktop(ref,false);
 if(kind==='bm')storeData.bookmarks=storeData.bookmarks.filter(b=>b.id!==item.id);
 else{
  storeData.apps=storeData.apps.filter(a=>a.id!==item.id);
  try{closeChildWindows(item.id)}catch{}
  try{if(item.folderId&&await getEntry(item.folderId))await deleteRecursive(item.folderId);else{if(item.appDataFolderId)await deleteRecursive(item.appDataFolderId);await deleteEntry(item.fileId)}}catch{}
  const w=windows['app:'+item.id];if(w){w.remove();delete windows['app:'+item.id]}
 }
 saveStore();syncStoreTaskbar();refreshFilesIfOpen();storeRender();notify('Deleted');
}
syncStoreTaskbar();

// Notepad: files are saved into virtual Documents, or update the opened text file.
let currentNoteId=null,currentNoteName='Untitled.txt';const noteEditor=$('#noteEditor');
function updateNoteTitle(){ $('#noteFilename').textContent=currentNoteName+(noteEditor.value?'':'') }
async function loadNote(entry,text){currentNoteId=entry?.id||null;currentNoteName=entry?.name||'Untitled.txt';noteEditor.value=text;updateNoteTitle()}
$('#noteNew').addEventListener('click',async()=>{if(noteEditor.value.trim()&&!await novaConfirm('Start a new note? Unsaved text will be replaced.',{title:'New note',icon:'warning',okText:'Start new'}))return;loadNote(null,'')});
$('#noteOpen').addEventListener('click',()=>openApp('files'));
async function saveNote(saveAs=false){let entry=currentNoteId?await getEntry(currentNoteId):null;if(saveAs||!entry){let name=await novaPrompt('Save note as:',currentNoteName||'My note.txt',{title:'Save note',icon:'save',okText:'Save',selectName:true});if(!name?.trim())return;const filename=/\.[a-z0-9]+$/i.test(name.trim())?name.trim():name.trim()+'.txt';const docs=(await allEntries()).find(e=>e.parent==='root'&&e.name==='Documents'&&e.type==='folder');entry={id:makeId(),name:filename,type:'file',mime:'text/plain',parent:docs?.id||'root',created:Date.now()};currentNoteId=entry.id;currentNoteName=filename}entry.blob=new Blob([noteEditor.value],{type:'text/plain'});entry.size=entry.blob.size;entry.mime='text/plain';entry.type='file';await putEntry(entry);updateNoteTitle();notify('Note saved in Files → Documents')}
$('#noteSave').addEventListener('click',()=>saveNote(false));$('#noteSaveAs').addEventListener('click',()=>saveNote(true));
function updateNoteStatus(){const text=noteEditor.value,pos=noteEditor.selectionStart,before=text.slice(0,pos),line=before.split('\n').length,col=before.length-(before.lastIndexOf('\n')+1)+1,words=(text.trim().match(/\S+/g)||[]).length;$('#noteLineCol').textContent=`Ln ${line}, Col ${col}`;$('#noteWordCount').textContent=`${words} words · ${text.length} chars`}
const updateNoteStatusThrottled=throttle(updateNoteStatus,200);
noteEditor.addEventListener('input',updateNoteStatusThrottled);noteEditor.addEventListener('keyup',updateNoteStatusThrottled);noteEditor.addEventListener('click',updateNoteStatus);$('#noteFont').addEventListener('change',e=>noteEditor.style.fontFamily=`"${e.target.value}",monospace`);let wrapOn=true;$('#noteWrap').addEventListener('click',()=>{wrapOn=!wrapOn;noteEditor.style.whiteSpace=wrapOn?'pre-wrap':'pre';noteEditor.style.overflowX=wrapOn?'hidden':'auto';$('#noteWrap').textContent='Word wrap: '+(wrapOn?'On':'Off')});updateNoteStatus();

// Safe calculator parser: no eval() or arbitrary JavaScript execution.
const calcDisplay=$('#calcDisplay');let calcExpr='';
function tokenize(s){const compact=String(s).replace(/\s+/g,'');const tokens=compact.match(/\d+(?:\.\d*)?|\.\d+|[()+\-*/%^]/g)||[];if(tokens.join('')!==compact)throw Error('Invalid input');return tokens}
function calculate(s){const t=tokenize(s);let i=0;function expr(){let v=term();while(t[i]==='+'||t[i]==='-'){const op=t[i++],r=term();v=op==='+'?v+r:v-r}return v}function term(){let v=unary();while(['*','/','%'].includes(t[i])){const op=t[i++],r=unary();if((op==='/'||op==='%')&&r===0)throw Error('Cannot divide by zero');v=op==='*'?v*r:op==='/'?v/r:v%r}return v}function unary(){if(t[i]==='+'){i++;return unary()}if(t[i]==='-'){i++;return-unary()}return power()}function power(){let v=primary();if(t[i]==='^'){i++;v=Math.pow(v,unary())}return v}function primary(){if(t[i]==='('){i++;const v=expr();if(t[i++]!==')')throw Error('Missing )');return v}const n=Number(t[i++]);if(!Number.isFinite(n))throw Error('Invalid expression');return n}if(!t.length)throw Error('Enter a calculation');const result=expr();if(i<t.length)throw Error('Invalid expression');if(!Number.isFinite(result))throw Error('Math error');return Number(result.toPrecision(12))}
function refreshCalc(){calcDisplay.value=(calcExpr||'0').replaceAll('*','×').replaceAll('/','÷')}
function calcError(message){calcDisplay.value=message;clearTimeout(calcError.timer);calcError.timer=setTimeout(refreshCalc,1300)}
$$('[data-calc]').forEach(b=>b.addEventListener('click',()=>{const v=b.dataset.calc;if(v==='C')calcExpr='';else if(v==='⌫')calcExpr=calcExpr.slice(0,-1);else if(v==='='){try{calcExpr=String(calculate(calcExpr))}catch(e){calcError(e.message);return}}else if(v==='±'){if(calcExpr)calcExpr=calcExpr.startsWith('-')?calcExpr.slice(1):'-('+calcExpr+')'}else if(v==='sqrt'){try{const n=calculate(calcExpr);if(n<0)throw Error('Invalid square root');calcExpr=String(Math.sqrt(n))}catch(e){calcError(e.message==='Invalid square root'?e.message:'Invalid √');return}}else{const value=v==='×'?'*':v==='÷'?'/':v;if(value==='.'&&/(?:^|[+\-*/^(])\d*\.$/.test(calcExpr))return;calcExpr+=value}refreshCalc()}));
document.addEventListener('keydown',e=>{if((e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target.isContentEditable)&&e.target!==calcDisplay)return;if(!windows.calculator.classList.contains('open'))return;if(/^[0-9.+\-*/%^()]$/.test(e.key)){calcExpr+=e.key;refreshCalc()}else if(e.key==='Enter'||e.key==='='){e.preventDefault();try{calcExpr=String(calculate(calcExpr));refreshCalc()}catch(err){calcError(err.message)}}else if(e.key==='Backspace'){calcExpr=calcExpr.slice(0,-1);refreshCalc()}else if(e.key==='Escape'){calcExpr='';refreshCalc()}});

// Settings panels and wallpaper import.
const palettes=[['#537acb','#8d5dc7','#1b9ba8'],['#fa7e6b','#ad5bba','#344f9b'],['#172a4b','#1e9c8e','#91c6ce'],['#e7c47b','#e98b98','#7759a8']];
function applyWallpaper(){if(settings.customWallpaper){document.body.style.backgroundImage=`url("${settings.customWallpaper}")`;document.body.style.backgroundSize='cover';document.body.style.backgroundPosition='center'}else{const c=palettes[settings.wallpaper]||palettes[0];document.body.style.backgroundImage=`radial-gradient(ellipse at 18% 22%,${c[0]} 0%,transparent 38%),radial-gradient(ellipse at 78% 24%,${c[1]} 0%,transparent 35%),radial-gradient(ellipse at 65% 85%,${c[2]} 0%,transparent 40%),linear-gradient(135deg,#10172c,#182844 52%,#101b31)`;document.body.style.backgroundSize='cover'}}
function applySettings(){document.documentElement.style.fontSize=(14*(settings.dpi||100)/100)+'px';document.body.dataset.theme=settings.theme||'light';document.documentElement.style.setProperty('--ui',String((settings.dpi||100)/100));document.body.classList.toggle('reduce-motion',!!settings.reduceMotion);document.documentElement.style.setProperty('--window-radius','calc('+(settings.windowRadius??12)+'px * var(--ui))');const bar=$('#taskbar');bar.classList.toggle('dock-mode',settings.taskbarMode==='dock');document.documentElement.style.setProperty('--dock-icon-size','calc('+(settings.dockSize||54)+'px * var(--ui))');document.documentElement.style.setProperty('--tb-icon-pct',(settings.taskbarIconSize??80)+'%');const tr=['rounded','pill'].includes(settings.taskbarRound)?settings.taskbarRound:'off';bar.classList.toggle('round',tr!=='off');bar.classList.toggle('pill',tr==='pill');desktop.classList.toggle('tb-round',tr!=='off'&&settings.taskbarMode!=='dock');bar.classList.toggle('compact',settings.taskbarSize==='compact');bar.classList.toggle('tall',settings.taskbarSize==='tall');bar.classList.toggle('top',settings.taskbarPosition==='top');bar.classList.remove('align-left','align-right');document.body.dataset.tbAlign=['left','right'].includes(settings.taskbarAlign)?settings.taskbarAlign:'center';if(settings.taskbarAlign==='left')bar.classList.add('align-left');if(settings.taskbarAlign==='right')bar.classList.add('align-right');document.body.classList.toggle('taskbar-top',settings.taskbarPosition==='top');desktop.classList.toggle('taskbar-top-space',settings.taskbarPosition==='top');document.documentElement.style.setProperty('--bar-opacity',settings.taskbarOpacity/100);document.documentElement.style.setProperty('--taskbar-size','calc('+(settings.taskbarSize==='compact'?'48px':settings.taskbarSize==='tall'?'72px':'56px')+' * var(--ui))');$('#clock').style.display=settings.showClock?'':'none';const nc=document.getElementById('novaNotifyContainer');if(nc){const pos=['top-right','top-left','bottom-right','bottom-left'].includes(settings.notificationPosition)?settings.notificationPosition:'bottom-right';nc.dataset.pos=pos}try{novaAudioApply()}catch{}try{applyTaskbarExtras()}catch(e){console.warn(e)}applyWallpaper();try{applyColors()}catch{}try{applyStartIcon()}catch{}try{applyProfile()}catch{}try{applyGlass();applyLock()}catch{}try{updateWorkArea();setTimeout(updateWorkArea,260)}catch{}try{scheduleDesktop()}catch{}}
function settingsContentBase(section){const p=$('#settingsPanel');p.innerHTML='';if(section==='colors'){renderColorsPanel(p);return}if(section==='personal'){p.innerHTML=`<h2>Personalization</h2><div class="muted">Make Nova feel like yours.</div><div class="setting-group"><strong>Background</strong><div style="margin-top:10px"><button class="wall" style="background:linear-gradient(135deg,#537acb,#8d5dc7,#1b9ba8)" data-wall="0" title="Aurora"></button><button class="wall" style="background:linear-gradient(135deg,#fa7e6b,#ad5bba,#344f9b)" data-wall="1" title="Sunset"></button><button class="wall" style="background:linear-gradient(135deg,#172a4b,#1e9c8e,#91c6ce)" data-wall="2" title="Ocean"></button><button class="wall" style="background:linear-gradient(135deg,#e7c47b,#e98b98,#7759a8)" data-wall="3" title="Pastel"></button></div><button class="upload-wall" id="uploadWallpaper">＋ Upload an image</button><input type="file" id="wallpaperInput" accept="image/*" hidden><button class="soft-btn" id="resetWallpaper">Reset wallpaper</button><p class="muted">Large images are resized before being saved in browser storage.</p></div>`;$$('[data-wall]').forEach(b=>b.addEventListener('click',()=>{settings.wallpaper=+b.dataset.wall;settings.customWallpaper='';saveSettings()}));$('#uploadWallpaper').addEventListener('click',()=>$('#wallpaperInput').click());$('#wallpaperInput').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{settings.customWallpaper=await imageToDataURL(f);saveSettings();notify('Wallpaper updated')}catch{notify('Could not load that image')}e.target.value=''});$('#resetWallpaper').addEventListener('click',()=>{settings.customWallpaper='';settings.wallpaper=0;saveSettings();notify('Wallpaper reset')})}
else if(section==='taskbar'){p.innerHTML=`<h2>Taskbar settings</h2><div class="muted">Adjust the taskbar layout and appearance.</div><div class="setting-group"><div class="setting-row"><div><strong>Taskbar style</strong><small>Choose the standard bar or a floating macOS-style dock.</small></div><select id="taskMode"><option value="normal">Standard taskbar</option><option value="dock">Floating dock</option></select></div><div class="setting-row" id="iconSizeRow"><div><strong>Taskbar icon size</strong><small>Resize the app icons on the taskbar (as a percentage of the button).</small></div><input id="taskIconSize" type="range" min="40" max="90" value="62"><span id="taskIconSizeValue">62%</span></div><div class="setting-row" id="dockSizeRow"><div><strong>Dock icon size</strong><small>Resize the dock icons.</small></div><input id="dockSize" type="range" min="36" max="84" value="54"><span id="dockSizeValue">54 px</span></div><div class="setting-row"><div><strong>Position</strong><small>Choose the edge of your screen.</small></div><select id="taskPos"><option value="bottom">Bottom</option><option value="top">Top</option></select></div><div class="setting-row"><div><strong>Size</strong><small>Change the taskbar height.</small></div><select id="taskSize"><option value="compact">Compact</option><option value="normal">Normal</option><option value="tall">Tall</option></select></div><div class="setting-row"><div><strong>Rounded taskbar</strong><small>Float the standard taskbar off the screen edge with rounded corners.</small></div><select id="taskRound"><option value="off">Square</option><option value="rounded">Rounded</option><option value="pill">Pill</option></select></div><div class="setting-row"><div><strong>Icon alignment</strong><small>Where the Start button and app icons sit. The Start menu opens on the same side.</small></div><select id="taskAlign"><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></div><div class="setting-row"><div><strong>Transparency</strong><small>Glass background opacity.</small></div><input id="taskOpacity" type="range" min="15" max="95" value="58"><span id="opacityValue">58%</span></div><div class="setting-row"><div><strong>Show clock</strong><small>Display time and date at the right.</small></div><input id="showClock" type="checkbox"></div></div>`;$('#taskMode').value=settings.taskbarMode||'normal';$('#taskIconSize').value=settings.taskbarIconSize??80;$('#taskIconSizeValue').textContent=(settings.taskbarIconSize??80)+'%';$('#dockSize').value=settings.dockSize||54;$('#dockSizeValue').textContent=(settings.dockSize||54)+' px';$('#dockSizeRow').style.opacity=settings.taskbarMode==='dock'?'1':'.55';$('#iconSizeRow').style.opacity=settings.taskbarMode==='dock'?'.55':'1';$('#taskMode').onchange=e=>{settings.taskbarMode=e.target.value;$('#dockSizeRow').style.opacity=e.target.value==='dock'?'1':'.55';$('#iconSizeRow').style.opacity=e.target.value==='dock'?'.55':'1';saveSettings()};$('#taskIconSize').oninput=e=>{settings.taskbarIconSize=+e.target.value;$('#taskIconSizeValue').textContent=e.target.value+'%';saveSettings()};$('#dockSize').oninput=e=>{settings.dockSize=+e.target.value;$('#dockSizeValue').textContent=e.target.value+' px';saveSettings()};$('#taskPos').value=settings.taskbarPosition;$('#taskSize').value=settings.taskbarSize;$('#taskAlign').value=settings.taskbarAlign;$('#taskRound').value=['rounded','pill'].includes(settings.taskbarRound)?settings.taskbarRound:'off';$('#taskOpacity').value=settings.taskbarOpacity;$('#opacityValue').textContent=settings.taskbarOpacity+'%';$('#showClock').checked=settings.showClock;$('#taskPos').onchange=e=>{settings.taskbarPosition=e.target.value;saveSettings()};$('#taskSize').onchange=e=>{settings.taskbarSize=e.target.value;saveSettings()};$('#taskAlign').onchange=e=>{settings.taskbarAlign=e.target.value;saveSettings()};$('#taskRound').onchange=e=>{settings.taskbarRound=e.target.value;saveSettings()};$('#taskOpacity').oninput=e=>{settings.taskbarOpacity=+e.target.value;$('#opacityValue').textContent=e.target.value+'%';saveSettings()};$('#showClock').onchange=e=>{settings.showClock=e.target.checked;saveSettings()};const npos=document.createElement('div');npos.className='setting-group';npos.innerHTML=`<div class="setting-row"><div><strong>Notification position</strong><small>Where pop-up notifications appear on screen.</small></div><select id="notifPos"><option value="bottom-right">Bottom right</option><option value="bottom-left">Bottom left</option><option value="top-right">Top right</option><option value="top-left">Top left</option></select></div>`;p.append(npos);$('#notifPos').value=settings.notificationPosition||'bottom-right';$('#notifPos').onchange=e=>{settings.notificationPosition=e.target.value;saveSettings()}}
else if(section==='system'){
 const defaultBootSvg='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M12 12h40v40H12zM22 42V22l20 20V22" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
 const curLogo=settings.startupLogo&&IMG_REF.test(settings.startupLogo)?settings.startupLogo:defaultBootSvg;
 const curSpeed=Number(settings.startupSpeed)||2000;
 p.innerHTML=`<h2>System</h2><div class="setting-group"><div class="setting-row"><div><strong>Startup animation</strong><small>Show the Nova boot screen when this page opens.</small></div><input id="startupToggle" type="checkbox"></div><div class="setting-row"><div><strong>Startup speed</strong><small>Control how fast the boot progress bar fills.</small></div><select id="startupSpeed"><option value="900">Fast (0.9s)</option><option value="2000">Normal (2.0s)</option><option value="3500">Slow (3.5s)</option><option value="5500">Extra slow (5.5s)</option></select></div><div class="setting-row"><div style="display:flex;align-items:center;gap:12px"><img id="startupLogoPrev" alt="" style="width:42px;height:42px;object-fit:contain;background:#000;padding:6px;border-radius:9px;border:1px solid #333"><div><strong>Startup logo</strong><small>Pick an image from your computer (host), Nova OS files, or a link.</small></div></div><div class="cs-actions" style="margin:0"><button class="soft-btn" id="changeStartupLogo" type="button">Change…</button><button class="soft-btn" id="resetStartupLogo" type="button">Use default</button></div></div><div class="setting-row"><div><strong>Boot to Recovery</strong><small>Always show the recovery screen when Nova OS starts, instead of spamming Ctrl.</small></div><input id="bootRecoveryToggle" type="checkbox"></div><div class="setting-row"><div><strong>Open Experiment Menu</strong><small>Open the BIOS-style experiment menu right now (normally opened by tapping Alt during the black boot window).</small></div><button class="soft-btn" id="openExperimentBtn" type="button">Open now</button></div></div><div class="setting-group"><div class="setting-row"><div><strong>Clear Nova settings</strong><small>Restore taskbar and wallpaper defaults.</small></div><button class="soft-btn" id="resetSettings">Reset settings</button></div><div class="setting-row"><div><strong>Reset this OS</strong><small>Erase every file, installed app and setting, then run Nova OS setup again.</small></div><button class="soft-btn danger-btn" id="clearFiles">Reset this OS</button></div></div><p class="muted">Nova does not access your computer's real folders unless you choose files through the upload control. Imported files are copied into Nova's browser storage.</p>`;
 $('#startupToggle').checked=settings.startupAnimation;
 $('#startupToggle').onchange=e=>{settings.startupAnimation=e.target.checked;saveSettings()};
 $('#bootRecoveryToggle').checked=!!settings.bootToRecovery;
 $('#bootRecoveryToggle').onchange=e=>{settings.bootToRecovery=e.target.checked;saveSettings()};
 $('#openExperimentBtn').onclick=()=>openBiosMenu();

 $('#startupSpeed').value=String(curSpeed);
 if(!$('#startupSpeed').value)$('#startupSpeed').value='2000';
 $('#startupSpeed').onchange=e=>{settings.startupSpeed=Number(e.target.value)||2000;saveSettings()};
 $('#startupLogoPrev').src=curLogo;
 $('#changeStartupLogo').onclick=async()=>{
  let res;try{res=await pickIconResult('the startup screen',false)}catch(err){notify(err?.message||'Could not use that image');return}
  if(!res)return;
  const url=res.icon||res.iconCache||res.iconLink;
  if(!url||url.length>600000){notify('That image is too large for the startup logo');return}
  settings.startupLogo=url;saveSettings();settingsContent('system');notify('Startup logo updated');
 };
 $('#resetStartupLogo').onclick=()=>{settings.startupLogo='';saveSettings();settingsContent('system');notify('Startup logo reset')};
 $('#resetSettings').onclick=async()=>{if(await novaConfirm('Reset Nova appearance and taskbar settings?',{title:'Reset settings',icon:'question',okText:'Reset'})){settings={wallpaper:0,customWallpaper:'',theme:'light',windowRadius:12,taskbarPosition:'bottom',taskbarSize:'normal',taskbarAlign:'center',taskbarOpacity:58,showClock:true,startupAnimation:true,startupSpeed:2000,startupLogo:'',taskbarMode:'normal',dockSize:54,taskbarIconSize:62,notificationPosition:'bottom-right',userName:settings.userName,userPicture:settings.userPicture,setupDone:settings.setupDone,loginScreen:settings.loginScreen,autoLock:settings.autoLock};saveSettings();settingsContent('system')}};$('#clearFiles').onclick=()=>resetThisOS()
}
else{p.innerHTML=`<h2>System</h2><p>Manage Nova OS settings and local virtual storage.</p>`}}
$$('[data-settings]').forEach(b=>b.addEventListener('click',()=>{$$('[data-settings]').forEach(x=>x.classList.toggle('active',x===b));settingsContent(b.dataset.settings)}));
function imageToDataURL(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>{const img=new Image();img.onerror=reject;img.onload=()=>{const max=2200,scale=Math.min(1,max/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',.84))};img.src=reader.result};reader.readAsDataURL(file)})}

// Desktop context menu and simple info widget.
desktop.addEventListener('contextmenu',e=>{e.preventDefault();context.style.display='block';context.style.left=Math.min(e.clientX,innerWidth-195)+'px';context.style.top=Math.min(e.clientY,innerHeight-335)+'px'});document.addEventListener('click',e=>{if(!context.contains(e.target))context.style.display='none'});context.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{context.style.display='none';const a=b.dataset.action;if(a==='refresh'){renderDesktop();notify('Desktop refreshed')}else if(a==='arrange')autoArrange();else if(a==='newfolder')createOnDesktop('folder');else if(a==='newtext')createOnDesktop('text');else openApp(a)}));
let clockLast='';
function clockTick(){
 if(document.hidden)return;
 const d=new Date(),time=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit',...(settings.clockSeconds?{second:'2-digit'}:{}),...(settings.clock24?{hour12:false}:{})});
 const html=settings.showClock?'<b>'+time+'</b>'+(settings.clockDate===false?'':'<span>'+d.toLocaleDateString([],{month:'short',day:'numeric',year:'numeric'})+'</span>'):'';
 if(html!==clockLast){clockLast=html;$('#clock').innerHTML=html}
}
clockTick();
// Align clock updates to minute boundaries — only re-check when the displayed time can change
function scheduleClock(){
 const now=Date.now(),msToNextMin=(60-new Date().getSeconds())*1000-new Date().getMilliseconds();
 setTimeout(()=>{clockTick();setInterval(clockTick,60000);scheduleClock=undefined},msToNextMin);
}
scheduleClock();
// Also tick on visibility change (returning to tab)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)clockTick()});


// ===== Clock: right-click menu, calendar, sound =====
const clockEl=$('#clock');
const cmMk=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n};
const cmIco=n=>cmMk('span','material-symbols-rounded',n);
function closeClockPops(){document.querySelectorAll('.clock-menu,.nova-cal,.nova-mixer').forEach(n=>n.remove())}
function placeNearClock(el,anchor){document.body.append(el);const r=(anchor||clockEl).getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight,below=(r.top+r.bottom)/2<innerHeight/2;
 el.style.top=Math.max(8,Math.min(innerHeight-h-8,below?r.bottom+10:r.top-h-10))+'px';el.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px'}
function openClockMenu(){
 closeClockPops();const m=cmMk('div','clock-menu');
 const render=()=>{
  m.replaceChildren();
  m.append(cmMk('div','cm-head',new Date().toLocaleDateString([],{weekday:'long',month:'long',day:'numeric',year:'numeric'})));
  const sep=()=>m.append(cmMk('div','cm-sep'));
  const item=(icon,label,fn,checked,keep)=>{const b=cmMk('button','cm-item');b.append(cmIco(icon),document.createTextNode(label));
   if(checked){const c=cmIco('check');c.classList.add('cm-check');b.append(c)}
   b.onclick=()=>{fn();if(keep)render();else closeClockPops()};m.append(b)};
  item('calendar_month','Calendar',openCalendar);
  sep();item('tune','Sound mixer…',()=>setTimeout(openMixer,0));
  item('do_not_disturb_on','Do not disturb',()=>{settings.dnd=!settings.dnd;saveSettings()},!!settings.dnd,true);
  sep();
  item('schedule','24-hour time',()=>{settings.clock24=!settings.clock24;saveSettings()},!!settings.clock24,true);
  item('timer','Show seconds',()=>{settings.clockSeconds=!settings.clockSeconds;saveSettings()},!!settings.clockSeconds,true);
  item('today','Show date',()=>{settings.clockDate=settings.clockDate===false;saveSettings()},settings.clockDate!==false,true);
  sep();
  item('content_copy','Copy date and time',()=>{try{navigator.clipboard.writeText(new Date().toLocaleString()).then(()=>notify('Copied date and time'))}catch{}});
  item('settings','Taskbar settings…',()=>{openApp('settings');document.querySelector('[data-settings="taskbar"]')?.click()});
  item('visibility_off','Hide clock',()=>{settings.showClock=false;saveSettings();notify('Clock hidden. Turn it back on in Settings → Taskbar.')});
 };
 render();placeNearClock(m);
}
function isoWeek(d){const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())),n=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-n);return Math.ceil(((t-Date.UTC(t.getUTCFullYear(),0,1))/864e5+1)/7)}
function openCalendar(){
 closeClockPops();const c=cmMk('div','nova-cal');
 let view=new Date();view.setDate(1);let sel=new Date();
 const render=()=>{
  c.replaceChildren();
  const head=cmMk('div','nc-head'),nav=cmMk('div','nc-nav');
  const nb=(ic,t,fn)=>{const b=cmMk('button','nc-btn');b.title=t;b.append(cmIco(ic));b.onclick=fn;return b};
  nav.append(nb('chevron_left','Previous month',()=>{view=new Date(view.getFullYear(),view.getMonth()-1,1);render()}),
   nb('today','Go to today',()=>{view=new Date();view.setDate(1);sel=new Date();render()}),
   nb('chevron_right','Next month',()=>{view=new Date(view.getFullYear(),view.getMonth()+1,1);render()}));
  head.append(cmMk('b','',view.toLocaleDateString([],{month:'long',year:'numeric'})),nav);c.append(head);
  const g=cmMk('div','nc-grid');['S','M','T','W','T','F','S'].forEach(x=>g.append(cmMk('div','nc-dow',x)));
  const y=view.getFullYear(),mo=view.getMonth(),today=new Date().toDateString(),first=new Date(y,mo,1).getDay();
  for(let i=0;i<42;i++){const d=new Date(y,mo,1-first+i),b=cmMk('button','nc-day',String(d.getDate()));
   if(d.getMonth()!==mo)b.classList.add('out');if(d.toDateString()===today)b.classList.add('today');if(d.toDateString()===sel.toDateString())b.classList.add('sel');
   b.onclick=()=>{sel=d;if(d.getMonth()!==mo)view=new Date(d.getFullYear(),d.getMonth(),1);render()};g.append(b)}
  c.append(g);
  const doy=Math.round((Date.UTC(sel.getFullYear(),sel.getMonth(),sel.getDate())-Date.UTC(sel.getFullYear(),0,0))/864e5);
  c.append(cmMk('div','nc-foot',sel.toLocaleDateString([],{weekday:'long',month:'long',day:'numeric',year:'numeric'})+' · Week '+isoWeek(sel)+' · Day '+doy));
 };
 render();placeNearClock(c);
}
clockEl.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();openClockMenu()});
// a plain click / tap / Enter also toggles the menu, so it works on touch screens and with a keyboard
clockEl.tabIndex=0;clockEl.setAttribute('role','button');clockEl.setAttribute('aria-haspopup','menu');
const toggleClockMenu=()=>{if(document.querySelector('.clock-menu,.nova-cal'))closeClockPops();else openClockMenu()};
clockEl.addEventListener('click',toggleClockMenu);
clockEl.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleClockMenu()}});
document.addEventListener('mousedown',e=>{if(!e.target.closest('.clock-menu,.nova-cal,.nova-mixer,#clock,#soundTab'))closeClockPops()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeClockPops()});
addEventListener('blur',closeClockPops);

// ===== Sound tab beside the clock + mixer (master, system sounds, per app) =====
const sndBtn=cmMk('button','tray-item'),sndIco=cmIco('volume_up');
sndBtn.id='soundTab';sndBtn.title='Sound mixer';sndBtn.setAttribute('aria-label','Sound mixer');sndBtn.append(sndIco);
clockEl.parentNode.insertBefore(sndBtn,clockEl);
const volIcon=(v,m)=>m||v===0?'volume_off':v<50?'volume_down':'volume_up';
function sndIconUpdate(){sndIco.textContent=volIcon(settings.volume===undefined?100:settings.volume,!!settings.muted)}
sndBtn.addEventListener('click',()=>{if(document.querySelector('.nova-mixer'))closeClockPops();else openMixer()});
const mixApps=()=>[...document.querySelectorAll('.window.open')].filter(w=>w.querySelector('iframe'));
function openMixer(){
 closeClockPops();const m=cmMk('div','nova-mixer');
 // one channel row: label, mute button, slider, percentage
 const chan=(label,c)=>{
  const r=cmMk('div','mx-row'),top=cmMk('div','mx-top'),nm=cmMk('span','mx-name',label),pc=cmMk('span','mx-pct'),
   ctl=cmMk('div','mx-ctl'),mb=cmMk('button','cm-mute'),mi=cmIco('volume_up'),sl=cmMk('input');
  const paint=()=>{const v=c.vol(),mu=c.muted();pc.textContent=c.disabled?'—':(mu?0:v)+'%';mi.textContent=volIcon(v,mu);sl.value=mu?0:v;mb.title=mu?'Unmute':'Mute'};
  sl.type='range';sl.min=0;sl.max=100;sl.disabled=mb.disabled=!!c.disabled;
  sl.oninput=()=>{c.setVol(+sl.value);paint();novaAudioApply()};
  sl.onchange=()=>{saveSettings();if(c.tick)novaSound('volume')};
  mb.onclick=()=>{c.setMuted(!c.muted());paint();saveSettings()};
  mb.append(mi);top.append(nm,pc);ctl.append(mb,sl);r.append(top,ctl);if(c.note)r.append(cmMk('div','mx-note',c.note));paint();return r};
 const render=()=>{
  m.replaceChildren();m.append(cmMk('div','mx-title','Sound mixer'));
  m.append(chan('Master · all of Nova OS',{tick:1,
   vol:()=>settings.volume===undefined?100:settings.volume,muted:()=>!!settings.muted,
   setVol:v=>{settings.volume=v;if(v>0)settings.muted=false},setMuted:b=>{settings.muted=b;if(!b&&!settings.volume)settings.volume=50}}));
  m.append(cmMk('div','cm-sep'));m.append(cmMk('div','cm-head','System'));
  m.append(chan('System sounds',{tick:1,
   vol:()=>settings.sysVolume===undefined?100:settings.sysVolume,muted:()=>!!settings.sysMuted,
   setVol:v=>{settings.sysVolume=v;if(v>0)settings.sysMuted=false},setMuted:b=>{settings.sysMuted=b}}));
  const nt=cmMk('button','cm-item');nt.append(cmIco('notifications_active'),document.createTextNode('Notification sound'));
  if(settings.soundNotify!==false){const k=cmIco('check');k.classList.add('cm-check');nt.append(k)}
  nt.onclick=()=>{settings.soundNotify=settings.soundNotify===false;saveSettings();render()};m.append(nt);
  m.append(cmMk('div','cm-sep'));m.append(cmMk('div','cm-head','Apps'));
  const apps=mixApps();
  if(!apps.length)m.append(cmMk('div','mx-empty','Open apps that can play sound will appear here.'));
  apps.forEach(w=>{
   const key=w.dataset.window,label=(w.querySelector('.window-title')?.textContent||key).trim(),ext=key==='browser';
   settings.appVolumes=settings.appVolumes||{};const get=()=>settings.appVolumes[key]||{v:100,m:false};
   m.append(chan(label,{disabled:ext,note:ext?'Websites run in their own sandbox, so their sound can’t be controlled here.':'',
    vol:()=>get().v,muted:()=>get().m,
    setVol:v=>{settings.appVolumes[key]={v,m:v>0?false:get().m}},setMuted:b=>{settings.appVolumes[key]={v:get().v||50,m:b}}}))});
 };
 render();placeNearClock(m,sndBtn);
 // Keep the Apps list in step with window changes without polling every second.
 let last=mixApps().map(w=>w.dataset.window).join('|'),syncQueued=false;
 const mixerObserver=new MutationObserver(records=>{
  if(!m.isConnected){mixerObserver.disconnect();return}
  const relevant=records.some(r=>
   (r.type==='attributes'&&r.target.classList?.contains('window'))||
   (r.type==='childList'&&r.target===desktop)
  );
  if(!relevant||syncQueued)return;
  syncQueued=true;
  requestAnimationFrame(()=>{
   syncQueued=false;
   if(!m.isConnected){mixerObserver.disconnect();return}
   const key=mixApps().map(w=>w.dataset.window).join('|');
   if(key!==last&&!m.contains(document.activeElement)){last=key;render()}
  });
 });
 mixerObserver.observe(desktop,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
 // The mixer itself is attached to body; disconnect as soon as it is dismissed.
 const mixerRemovalObserver=new MutationObserver(()=>{
  if(!m.isConnected){mixerObserver.disconnect();mixerRemovalObserver.disconnect()}
 });
 mixerRemovalObserver.observe(document.body,{childList:true});
}
sndIconUpdate();

window.addEventListener('blur',()=>$('#taskbar').classList.remove('edge-reveal'));
applySettings();settingsContent('personal');
(async()=>{try{db=await initDB();await ensureFolders();try{await systemInit()}catch(err){console.error(err)}try{maybeShowSetup()}catch{}fileStatus.textContent='Nova virtual storage ready';renderFiles();renderDesktop();novaDbReady=true;runStartupItems();}catch(err){console.error(err);fileStatus.textContent='File storage is unavailable in this browser context.'}})();
{
 const bootScreen=$('#bootScreen'),bootLogo=$('#bootLogo'),bootProg=$('#bootProgress');
 const recoveryScreen=$('#recoveryScreen');
 const blackout=$('#bootBlackout');
 let bootActive=!!settings.startupAnimation,bootCompleted=false;
 let bootStart=performance.now(),bootDuration=Math.max(300,Number(settings.startupSpeed)||2000);
 function bootDone(){
  bootScreen.classList.add('done');blackout.hidden=true;novaBooted=true;bootActive=false;bootCompleted=true;
  // If boot-to-recovery is pending, show the recovery screen instead of the desktop
  if(recoveryPending){recoveryPending=false;showRecovery()}
  else{runStartupItems()}
 }
 function tick(now){
  if(!bootActive)return;
  const pct=Math.min(100,((now-bootStart)/bootDuration)*100);
  if(bootProg)bootProg.style.width=pct+'%';
  if(pct<100){requestAnimationFrame(tick)}
  else{setTimeout(bootDone,140)}
 }
 // ===== Boot to Recovery setting: show recovery screen after the blackout window =====
 // The recovery screen will show after the 1-second black window (or immediately if
 // startup animation is disabled).
 let recoveryPending=settings.bootToRecovery;
 // ===== 1-second black window: tap Alt to enter experiment menu =====
 let blackoutActive=false,altCount=0,altTimer=null;
 function startBlackout(){
  if(blackoutActive||bootCompleted)return;
  blackoutActive=true;
  blackout.hidden=false;
  // Keep the boot screen invisible during the blackout to avoid a flash
  bootScreen.style.opacity='0';
  // After 1 second, end the blackout and start the boot animation.
  // The boot screen has a CSS transition on opacity (.45s). If we restore
  // opacity and hide the blackout simultaneously, the boot screen will fade
  // in over .45s while the blackout is gone — causing a flash of the desktop.
  // Fix: keep the blackout visible until the boot screen is fully opaque.
  setTimeout(()=>{
   if(blackoutActive){
    blackoutActive=false;
    // Make the boot screen fully opaque instantly (no transition)
    bootScreen.style.transition='none';
    bootScreen.style.opacity='1';
    // Force a reflow so the opacity applies before we re-enable transitions
    void bootScreen.offsetWidth;
    bootScreen.style.transition='';
    // Now hide the blackout — the boot screen is already fully visible
    blackout.hidden=true;
    // If boot animation was disabled, just finish
    if(!settings.startupAnimation){bootDone()}
    else{
     // Start the boot progress animation
     bootActive=true;
     bootStart=performance.now();
     requestAnimationFrame(tick);
    }
   }
  },1000);
 }
 // Listen for Alt key during the blackout window
 document.addEventListener('keydown',e=>{
  if(blackoutActive&&e.key==='Alt'){
   e.preventDefault();
   altCount++;
   clearTimeout(altTimer);
   altTimer=setTimeout(()=>{altCount=0},800);
   if(altCount>=1){
    // Enter the experiment menu
    blackoutActive=false;
    blackout.hidden=true;
    bootScreen.style.opacity='';
    bootActive=false;
    openBiosMenu();
   }
  }
 });
 // ===== Recovery mode: spam Ctrl during boot =====
 let ctrlCount=0,ctrlTimer=null;
 document.addEventListener('keydown',e=>{
  if(!bootActive||bootCompleted)return;
  if(e.key==='Control'){
   ctrlCount++;
   clearTimeout(ctrlTimer);
   ctrlTimer=setTimeout(()=>{ctrlCount=0},1200);
   if(ctrlCount>=4){showRecovery()}
  }
  if(e.key==='Escape'&&recoveryScreen&&!recoveryScreen.hidden){continueBoot()}
 });
 function showRecovery(){
  if(bootCompleted&&!novaBooted){
   // Already finished boot but not flagged as booted — flag it now so startup items don't run twice
   novaBooted=true;
  }
  bootActive=false;
  blackout.hidden=true;blackoutActive=false;
  bootScreen.classList.add('done');
  bootScreen.style.opacity='';
  if(recoveryScreen)recoveryScreen.hidden=false;
 }
 function continueBoot(){
  if(recoveryScreen)recoveryScreen.hidden=true;
  // If we came from boot-to-recovery, boot is already "done" — just run startup items
  if(bootCompleted){
   if(!recoveryPending)runStartupItems();
   return;
  }
  if(!settings.startupAnimation){bootDone();return}
  const elapsed=performance.now()-bootStart;
  if(elapsed>=bootDuration){bootDone();return}
  bootActive=true;
  requestAnimationFrame(tick);
 }
 window.__novaContinueBoot=continueBoot;
 // Recovery screen button handlers
 if(recoveryScreen){
  $('#rcvContinue').addEventListener('click',continueBoot);
  $('#rcvRestart').addEventListener('click',()=>{location.reload()});
  $('#rcvReset').addEventListener('click',async()=>{
   // Use a simple confirm() instead of novaConfirm, since the dialog system may not
   // work properly when the recovery screen is showing during boot.
   if(confirm('Reset this PC?\n\nThis will permanently erase every file, installed app, bookmark, profile and setting in Nova OS, then restart the setup.\n\nThis cannot be undone.')){
    resetThisOS(true);
   }
  });
  $('#rcvCmd').addEventListener('click',()=>{
   const rwin=recoveryScreen.querySelector('.recovery-window');
   const rhint=recoveryScreen.querySelector('.recovery-hint');
   if(rwin)rwin.hidden=true;
   if(rhint)rhint.hidden=true;
   document.body.classList.add('recovery-cmd');
   openApp('terminal');
   const tw=document.getElementById('terminalWindow');
   if(tw){
    tw.style.zIndex=400;topZ=400;
    const closeBtn=tw.querySelector('.close');
    if(closeBtn)closeBtn.addEventListener('click',()=>{
     document.body.classList.remove('recovery-cmd');
     if(rwin)rwin.hidden=false;
     if(rhint)rhint.hidden=false;
    },{once:true});
   }
  });
 }
 if(!settings.startupAnimation){
  bootDone();
 }else{
  if(settings.startupLogo&&IMG_REF.test(settings.startupLogo)){
   const img=document.createElement('img');img.alt='Nova';img.src=settings.startupLogo;
   img.onerror=()=>{};bootLogo.replaceChildren(img);
  }
  // Start the 1-second black window. The blackout's timeout will
  // automatically start the boot animation when it ends.
  startBlackout();
 }
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){startMenu.classList.remove('open');context.style.display='none'}});
// ===== Custom app icons (PNG upload, a file inside Nova, or an image link) =====
const ICON_MAX_PX=128;
const iconHasCustom=item=>!!(item&&(item.icon||item.iconCache||item.iconLink));
function appIconUrl(item){return item.icon||item.iconCache||item.iconLink||storeIconUrl(item.name,item.emoji)}
const iconFileLooksOk=f=>!!f&&(/^image\//i.test(f.type||'')||/\.(png|jpe?g|gif|webp|svg|bmp|ico)$/i.test(f.name||''));
// If a linked image later fails to load, fall back to the generated icon.
document.addEventListener('error',e=>{
 const t=e.target;
 if(t instanceof HTMLImageElement&&t.dataset.fallback&&t.getAttribute('src')!==t.dataset.fallback)t.src=t.dataset.fallback;
},true);
function iconLoadImage(src){
 return new Promise((resolve,reject)=>{
  const im=new Image(),timer=setTimeout(()=>reject(new Error('The image took too long to load.')),10000);
  im.onload=()=>{clearTimeout(timer);resolve(im)};
  im.onerror=()=>{clearTimeout(timer);reject(new Error('That could not be loaded as an image.'))};
  im.src=src;
 });
}
// Shrinks any image to a small PNG data URL (keeps transparency).
async function iconFromBlob(blob){
 if(!blob||!blob.size)throw new Error('That image is empty.');
 if(blob.size>10*1024*1024)throw new Error('Icon images must be under 10 MB.');
 const url=URL.createObjectURL(blob);
 try{
  const im=await iconLoadImage(url),w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;
  if(!w||!h)throw new Error('That image has no size.');
  const k=Math.min(1,ICON_MAX_PX/Math.max(w,h)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  return c.toDataURL('image/png');
 }finally{URL.revokeObjectURL(url)}
}
async function iconFromUrl(raw){
 let url=String(raw||'').trim();
 if(/^data:image\//i.test(url))return {icon:await iconFromBlob(await(await fetch(url)).blob())};
 try{const u=new URL(url);if(u.protocol!=='http:'&&u.protocol!=='https:')throw 0;url=u.href}
 catch{throw new Error('Use a full image link that starts with http:// or https://')}
 await iconLoadImage(url);                 // make sure it really is an image
 try{                                       // keep an offline copy when the site allows it
  const r=await fetch(url,{mode:'cors'});
  if(r.ok){const b=await r.blob();if(/^image\//i.test(b.type))return {iconLink:url,iconCache:await iconFromBlob(b)}}
 }catch{}
 return {iconLink:url};
}
// A file can be an image itself, or a text/.url file that contains a link to an image.
async function iconFromFileEntry(e){
 if(!e||e.type!=='file')throw new Error('Choose a file, not a folder.');
 const blob=e.blob||new Blob([]),name=e.name.toLowerCase();
 if(/^image\//i.test(e.mime||blob.type||'')||/\.(png|jpe?g|gif|webp|svg|bmp|ico)$/.test(name))
  return {icon:await iconFromBlob(blob.type?blob:new Blob([blob],{type:fsMimeFor(name)||'image/png'}))};
 if(blob.size>2*1024*1024)throw new Error('That file is not an image or an image link.');
 const text=await blob.text(),m=text.match(/data:image\/[a-z0-9+.-]+;base64,[A-Za-z0-9+/=]+/i)||text.match(/https?:\/\/[^\s"'<>]+/i);
 if(!m)throw new Error('That file doesn’t contain an image link.');
 return iconFromUrl(m[0]);
}
async function iconFromPath(path){
 const e=fsLookup(await allEntries(),fsParts(path));
 if(!e)throw new Error('File not found: '+path);
 return iconFromFileEntry(e);
}
async function setItemIcon(ref,item,res){
 delete item.icon;delete item.iconCache;delete item.iconLink;
 if(res)for(const k of ['icon','iconCache','iconLink'])if(res[k])item[k]=res[k];
 saveStore();syncStoreTaskbar();await refreshDesktopShortcut(ref);
 const w=windows[ref],ti=w&&w.querySelector('.title-app-icon');if(ti)ti.src=appIconUrl(item);
 refreshFilesIfOpen();storeRender();
}
// Asks where to get an image from: this computer (host), Nova OS files, or a link.
// Returns an icon result, null (= use the default) or undefined (= cancelled).
async function pickIconResult(label,allowReset){
 const choice=await novaPick('Choose an image for '+label+'. A PNG with a transparent background works great.',[
  {label:'From this computer (the host)…',value:'upload'},
  {label:'From Nova OS files… (an image, or a file that contains an image link)',value:'nova'},
  {label:'From an image link (URL)…',value:'url'},
  ...(allowReset?[{label:'Go back to the default icon',value:'reset'}]:[])
 ],{title:'Choose icon',icon:'app-new',okText:'Next'});
 if(!choice)return undefined;
 if(choice==='reset')return null;
 if(choice==='upload'){
  const v=await novaForm('Pick an image from your computer. PNG is recommended; transparency is kept.',[{key:'file',type:'file',accept:'image/*,.png',label:'Image'}],{title:'Upload image',icon:'app-new',okText:'Use image',validate:f=>!f.file?'Please choose an image.':!iconFileLooksOk(f.file)?'That is not an image.':null});
  if(!v)return undefined;
  return {icon:await iconFromBlob(v.file)};
 }
 if(choice==='nova'){
  const path=await showFilePicker({name:'Nova OS'},'file',{title:'Choose an image file',accept:['image/*','.url','.txt','.link','.md','.json']},'Choose an image, or a file that contains an image link, for '+label+'.');
  if(!path)return undefined;
  return iconFromPath(path);
 }
 const raw=await novaPrompt('Paste the address of an image, for example a .png link.','',{title:'Image link',okText:'Use image'});
 if(!raw||!raw.trim())return undefined;
 return iconFromUrl(raw);
}
async function storeChangeIcon(ref){
 const found=findStoreItem(ref);if(!found)return;const{item}=found;
 try{
  const res=await pickIconResult('“'+item.name+'”',iconHasCustom(item));
  if(res===undefined)return;
  await setItemIcon(ref,item,res);
  notify(res?'Icon updated':'Default icon restored');
 }catch(err){notify(err?.message||'Could not change the icon')}
}
// NovaApp.setIcon / resetIcon (called from inside an app)
async function appApiRequest(app,op,args){
 if(op==='resetIcon'){await setItemIcon('app:'+app.id,app,null);return true}
 if(op==='setIcon'){
  const src=args[0];let res;
  if(typeof src==='string'){
   const s=src.trim();
   if(/^https?:\/\//i.test(s)||/^data:image\//i.test(s))res=await iconFromUrl(s);
   else{await fsAuthorize(app,'readFile',[s]);res=await iconFromPath(s)}
  }else if(src instanceof Blob)res={icon:await iconFromBlob(src)};
  else if(src instanceof ArrayBuffer||ArrayBuffer.isView(src))res={icon:await iconFromBlob(new Blob([src],{type:'image/png'}))};
  else throw new Error('setIcon needs an image link, a file path, or image data (Blob / ArrayBuffer).');
  await setItemIcon('app:'+app.id,app,res);
  return true;
 }
 throw new Error('Unknown NovaApp function: '+op);
}
// NovaNotify.show / info — apps can send pop-up notifications
function ntfApiRequest(app,op,args){
 if(op==='show'){
  const o=args[0]&&typeof args[0]==='object'?args[0]:{};
  novaNotify({title:o.title||app.name,message:String(o.message||''),icon:o.icon||appIconUrl(app),duration:o.duration!==undefined?Number(o.duration):4500});
  return true;
 }
 throw new Error('Unknown NovaNotify function: '+op);
}
// NovaTray API — apps can register tray icons for background running
function trayApiRequest(app,op,args){
 if(op==='add'){
  const o=args[0]&&typeof args[0]==='object'?args[0]:{};
  // Functions can't be serialized via postMessage, so we wrap them
  const item={
   appId:app.id,
   window:null, // will be set to 'app:'+app.id
   icon:o.icon||appIconUrl(app),
   title:o.title||app.name,
   badge:o.badge||'',
   keepRunning:o.keepRunning!==false,
   menu:o.menu?o.menu.map(m=>({label:m.label,action:m.action})):[]
  };
  // Store the menu actions keyed by index for later invocation
  const menuActions={};
  if(o.menu)o.menu.forEach((m,i)=>{if(m.onClick)menuActions[i]=m.onClick});
  item._menuActions=menuActions;
  // Find the app's window
  const w=windows['app:'+app.id];
  if(w)item.window='app:'+app.id;
  // Wrap onClick
  if(o.onClick)item._onClick=o.onClick;
  const id = window.NovaTray.add({
   ...item,
   onClick:o.onClick?(it)=>{if(item._onClick)item._onClick(it)}:null,
   menu:o.menu?o.menu.map((m,i)=>({
    label:m.label,
    onClick:()=>{if(menuActions[i])menuActions[i]()}
   })):null
  });
  return id;
 }
 if(op==='remove'){window.NovaTray.remove(args[0]);return true}
 if(op==='update'){window.NovaTray.update(args[0],args[1]);return true}
 throw new Error('Unknown NovaTray function: '+op);
}
// Helper for tray update by ID (since trayUpdate takes an item object)
function trayUpdate(opts){
 const item=trayItems.find(t=>t.id===opts.id);
 if(!item)return;
 Object.assign(item,opts);
 trayUpdateItem(item);
}

// ===== Start menu: search, pinned apps, All apps, recent files =====
const SM_SETTINGS=[
 {name:'Personalization',key:'personal',words:'wallpaper background theme dark light mode appearance rounded corners window radius'},
 {name:'Taskbar settings',key:'taskbar',words:'taskbar dock position size alignment opacity auto hide clock'},
 {name:'Colors & themes',key:'colors',words:'color colour theme accent customize taskbar start menu window appearance dark light'},
 {name:'System settings',key:'system',words:'system startup animation boot'}
];
const smQ=s=>document.querySelector(s),smSearchEl=smQ('#startSearch');
let smBlobUrls=[],smSeq=0,smHl=0,smRows=[],smTimer;
function smClose(){startMenu.classList.remove('open');startBtn.classList.remove('active')}
function smShow(view){smQ('#smHome').hidden=view!=='home';smQ('#smAll').hidden=view!=='all';smQ('#smResults').hidden=view!=='results'}
function smAgo(t){const s=Math.max(0,(Date.now()-t)/1000);if(s<60)return 'Just now';if(s<3600)return Math.floor(s/60)+' min ago';if(s<86400)return Math.floor(s/3600)+' h ago';if(s<172800)return 'Yesterday';return Math.floor(s/86400)+' days ago'}
function smImg(src,fallback){const i=document.createElement('img');i.alt='';i.src=src;if(fallback)i.dataset.fallback=fallback;return i}
function smAllApps(){
 const list=Object.entries(nativeAppLabels).map(([key,name])=>({type:'native',key,name,icon:iconData(key),sub:'App',open:()=>openApp(key)}));
 for(const{kind,ref,item}of storeItems())list.push({type:kind,ref,name:item.name,icon:appIconUrl(item),fallback:storeIconUrl(item.name,item.emoji),sub:kind==='bm'?'Bookmark':'App',open:()=>openStoreItem(ref)});
 return list.sort((a,b)=>a.name.localeCompare(b.name));
}
async function smItemMenu(it,e){
 if(it.type==='native'){
  const app=it.key,pinned=await nativeAppPinned(app),taskPinned=typeof isNativeTaskbarPinned==='function'?isNativeTaskbarPinned(app):true,inTaskbar=typeof defaultTaskbar!=='undefined'&&defaultTaskbar.includes(app);
  showMenuAt(e,[[pinned?'Remove from desktop':'Pin to desktop',()=>setNativeAppOnDesktop(app,!pinned)],inTaskbar?[taskPinned?'Unpin from taskbar':'Pin to taskbar',()=>taskPinned?unpinNativeTaskbar(app):pinNativeTaskbar(app)]:null,['Open',()=>{smClose();openApp(app)}]]);
 }else if(it.ref){
  const found=findStoreItem(it.ref);if(!found)return;
  const{list}=await storeDesktopShortcuts(),onDesk=list.some(x=>x.storeRef===it.ref);
  showMenuAt(e,[['Open',()=>{smClose();openStoreItem(it.ref)}],[found.item.taskbar?'Unpin from taskbar':'Pin to taskbar',()=>{found.item.taskbar=!found.item.taskbar;saveStore();syncStoreTaskbar();storeRender()}],[onDesk?'Remove from desktop':'Pin to desktop',()=>setOnDesktop(it.ref,!onDesk).then(()=>storeRender())],['Change icon…',()=>storeChangeIcon(it.ref)]]);
 }
}
function smBind(b,it){
 b.addEventListener('click',()=>{smClose();it.open()});
 if(it.type)b.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();smItemMenu(it,e)});
}
function smRow(it){
 const b=document.createElement('button'),t=document.createElement('span'),n=document.createElement('b'),s=document.createElement('small'),img=smImg(it.icon,it.fallback);
 b.type='button';b.className='sm-row';t.className='t';n.textContent=it.name;s.textContent=it.sub||'';t.append(n,s);
 if(it.thumb)img.classList.add('thumb');
 b.append(img,t);smBind(b,it);return b;
}
function smPinnedBtn(it){
 const b=document.createElement('button'),holder=document.createElement('b'),l=document.createElement('span');
 b.type='button';b.className='app-shortcut';b.title=it.name;l.className='sm-lbl';l.textContent=it.name;
 holder.append(smImg(it.icon,it.fallback));b.append(holder,l);smBind(b,it);return b;
}
async function smRenderHome(){
 const items=smAllApps().filter(a=>a.type==='native'||a.type==='app');
 const order=Object.keys(nativeAppLabels);
 items.sort((a,b)=>{const ia=order.indexOf(a.key),ib=order.indexOf(b.key);return (ia<0?99:ia)-(ib<0?99:ib)||a.name.localeCompare(b.name)});
 smQ('#smPinned').replaceChildren(...items.map(smPinnedBtn));
 for(const u of smBlobUrls)URL.revokeObjectURL(u);smBlobUrls=[];
 const all=await allEntries(),recs=smQ('#smRecs');
 const files=all.filter(e=>e.type==='file'&&!fsIsAppSource(e)).sort((a,b)=>(b.modified||b.created||0)-(a.modified||a.created||0)).slice(0,6);
 recs.replaceChildren();
 if(!files.length){const d=document.createElement('div');d.className='sm-empty';d.textContent='Files you create or edit will show up here.';recs.append(d);return}
 for(const e of files){
  let icon,thumb=false;
  if(isImage(e)&&e.blob){icon=URL.createObjectURL(e.blob);smBlobUrls.push(icon);thumb=true}else icon=iconData(isText(e)?'notes':'file');
  recs.append(smRow({name:e.name,sub:smAgo(e.modified||e.created||Date.now()),icon,thumb,open:()=>openFile(e)}));
 }
}
function smRenderAll(){
 const box=smQ('#smAllList');box.replaceChildren();let last='';
 for(const it of smAllApps()){
  const L=(it.name[0]||'#').toUpperCase(),key=/[A-Z]/.test(L)?L:'#';
  if(key!==last){const h=document.createElement('div');h.className='sm-letter';h.textContent=key;box.append(h);last=key}
  box.append(smRow(it));
 }
}
function smHighlight(){smRows.forEach((r,i)=>r.classList.toggle('hl',i===smHl));if(smRows[smHl])smRows[smHl].scrollIntoView({block:'nearest'})}
async function smRunSearch(){
 const raw=smSearchEl.value.trim(),q=raw.toLowerCase(),my=++smSeq;
 if(!q){smShow('home');return}
 const terms=q.split(/\s+/),hit=s=>terms.every(t=>s.toLowerCase().includes(t)),starts=n=>n.toLowerCase().startsWith(q)?0:1;
 const apps=smAllApps().filter(a=>hit(a.name)).sort((a,b)=>starts(a.name)-starts(b.name)||a.name.localeCompare(b.name));
 const sets=SM_SETTINGS.filter(s=>hit(s.name+' '+s.words)).map(s=>({name:s.name,sub:'Settings',icon:iconData('settings'),open:()=>{openApp('settings');const b=document.querySelector('[data-settings="'+s.key+'"]');if(b)b.click()}}));
 const all=await allEntries();if(my!==smSeq)return;
 const files=all.filter(e=>(e.type==='file'||e.type==='folder')&&hit(e.name)&&!fsIsAppSource(e)).sort((a,b)=>starts(a.name)-starts(b.name)||a.name.localeCompare(b.name)).slice(0,6)
  .map(e=>({name:e.name,sub:fsPathOf(all,e),icon:iconData(e.type==='folder'?'folder':isImage(e)?'photos':isText(e)?'notes':'file'),open:()=>{openFile(e);if(e.type==='folder')openApp('files')}}));
 const web=[{name:'Search the web for “'+raw+'”',sub:'Nova Browser',icon:iconData('browser'),open:()=>{openApp('browser');navigate(raw)}}];
 const box=smQ('#smResultList');box.replaceChildren();smRows=[];
 for(const[title,list]of [['Apps',apps],['Settings',sets],['Files & folders',files],['Web',web]]){
  if(!list.length)continue;
  const h=document.createElement('div');h.className='sm-letter';h.textContent=title;box.append(h);
  for(const it of list){const r=smRow(it);smRows.push(r);box.append(r)}
 }
 smHl=0;smHighlight();smShow('results');
}
function smOnOpen(){smSearchEl.value='';smShow('home');smRenderHome();setTimeout(()=>smSearchEl.focus(),30)}
startBtn.addEventListener('click',()=>{if(startMenu.classList.contains('open'))smOnOpen()});
smSearchEl.addEventListener('input',()=>{clearTimeout(smTimer);smTimer=setTimeout(smRunSearch,60)});
smSearchEl.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&smSearchEl.value){e.stopPropagation();smSearchEl.value='';smRunSearch();return}
 if(smQ('#smResults').hidden)return;
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(smRows.length){smHl=(smHl+(e.key==='ArrowDown'?1:-1)+smRows.length)%smRows.length;smHighlight()}}
 else if(e.key==='Enter'){e.preventDefault();if(smRows[smHl])smRows[smHl].click()}
});
smQ('#smAllApps').addEventListener('click',()=>{smRenderAll();smShow('all')});
smQ('#smBack').addEventListener('click',()=>smShow('home'));
smQ('#smSettings').addEventListener('click',()=>{smClose();openApp('settings')});
smQ('#smRestart').addEventListener('click',async()=>{if(await novaConfirm('Restart Nova OS? Unsaved changes in open apps will be lost.',{title:'Restart',icon:'warning',okText:'Restart'}))location.reload()});
document.addEventListener('pointerdown',e=>{
 if(!startMenu.classList.contains('open'))return;
 const t=e.target;if(startMenu.contains(t)||startBtn.contains(t))return;
 if(t.closest&&t.closest('#contextMenu,.nova-dialog-overlay'))return;
 smClose();
},true);
document.addEventListener('keydown',e=>{
 if(!startMenu.classList.contains('open')||e.ctrlKey||e.metaKey||e.altKey||e.key.length!==1)return;
 const a=document.activeElement;if(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.isContentEditable))return;
 smSearchEl.focus();
});
// ===== Color themes: change the color of every part of Nova OS =====
const thP=sel=>sel.split(',').map(s=>'html:root body '+s.trim()).join(',');
const thHex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
function thA(hex,a){const n=parseInt(hex.slice(1),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')'}
const TH_WIN='.window,.window-body:not(.term-body),.browser,.file-app,.file-main,.file-preview,.settings-panel,.rw-app,.ns,.notes-wrap,.notes-editor,.file-list,.browser-home,.ph-grid';
const TH_BTN='.nd-btn:not(.primary):not(.danger),.ns-btn:not(.open):not(.on),.app-toolbar button,.notes-toolbar button:not(.primary),.soft-btn,.fp-btn,.widget-card .widget-action';
const TH_INPUT='.nd-input,.fe-address,.fe-search,.app-toolbar input,.app-toolbar select,.notes-toolbar select,.setting-row select,.rw-row select,.rw-row input[type=text],.widget-card textarea,.fp-path';
// k = key, l = label, d = [light default, dark default] (only used to seed the picker), css = rule(s) it produces
const THEME_PARTS=[
 {g:'Desktop',k:'desktopText',l:'Icon labels',d:['#ffffff','#ffffff'],css:v=>thP('.desk-icon,.desk-icon span:last-child')+'{color:'+v+'!important}'},
 {g:'Desktop',k:'desktopHover',l:'Icon hover highlight',d:['#ffffff','#ffffff'],css:v=>thP('.desk-icon:hover,.desk-icon.drop-target')+'{background:'+thA(v,.24)+'!important}'},
 {g:'Desktop',k:'wallA',l:'Background gradient: start',d:['#537acb','#537acb'],wall:true},
 {g:'Desktop',k:'wallB',l:'Background gradient: end',d:['#182844','#182844'],wall:true},
 {g:'Taskbar',k:'taskbarBg',l:'Background',d:['#f8fafd','#0c121f'],css:(v,op)=>thP('.taskbar')+'{background:'+thA(v,op)+'!important}'},
 {g:'Taskbar',k:'taskbarText',l:'Icons & clock',d:['#293548','#f5f7fb'],css:v=>thP('.taskbar,.taskbar .right-tools,.tb-btn,#clock')+'{color:'+v+'!important}'},
 {g:'Taskbar',k:'taskbarHover',l:'Hovered / open button',d:['#e4e8ee','#3a4150'],css:v=>thP('.tb-btn:hover,.tb-btn.active,.taskbar.dock-mode .tb-btn:hover')+'{background:'+v+'!important}'},
 {g:'Taskbar',k:'taskbarBorder',l:'Border',d:['#e4e8ef','#40506a'],css:v=>thP('.taskbar')+'{border-color:'+v+'!important}'},
 {g:'Start menu',k:'startBg',l:'Background',d:['#ffffff','#202938'],css:v=>thP('.start-menu')+'{background:'+v+'!important}'},
 {g:'Start menu',k:'startText',l:'Text',d:['#202938','#e5edf7'],css:v=>thP('.start-menu,.start-menu .menu-heading,.start-menu .app-shortcut,.start-menu .sm-row,.start-menu .sm-link,.start-menu .sm-foot,.start-menu .sm-power button,.start-menu .search')+'{color:'+v+'!important}'},
 {g:'Start menu',k:'startSearch',l:'Search box',d:['#ffffff','#1a2432'],css:v=>thP('.start-menu .search')+'{background:'+v+'!important}'},
 {g:'Start menu',k:'startHover',l:'Hover highlight',d:['#edf2f8','#334259'],css:v=>thP('.start-menu .app-shortcut:hover,.start-menu .sm-row:hover,.start-menu .sm-row.hl,.start-menu .sm-link:hover,.start-menu .sm-power button:hover')+'{background:'+v+'!important}'},
 {g:'Start menu',k:'startFooter',l:'Bottom bar',d:['#f4f6fa','#1a2432'],css:v=>thP('.start-menu .sm-foot')+'{background:'+v+'!important}'},
 {g:'Start menu',k:'startBorder',l:'Border',d:['#d8dee8','#3e4c60'],css:v=>thP('.start-menu,.start-menu .sm-foot,.start-menu .search')+'{border-color:'+v+'!important}'},
 {g:'Windows',k:'windowBg',l:'Window background',d:['#ffffff','#202938'],css:v=>thP(TH_WIN)+'{background:'+v+'!important}'},
 {g:'Windows',k:'windowText',l:'Window text',d:['#202938','#e5edf7'],css:v=>thP(TH_WIN+',.settings-panel h2,.setting-row,.file-item,.file-item .file-name')+'{color:'+v+'!important}'},
 {g:'Windows',k:'titlebarBg',l:'Title bar',d:['#ffffff','#242f40'],css:v=>thP('.titlebar')+'{background:'+v+'!important}'},
 {g:'Windows',k:'titlebarText',l:'Title bar text',d:['#1f2937','#e7edf7'],css:v=>thP('.titlebar,.window-title')+'{color:'+v+'!important}'},
 {g:'Windows',k:'windowBorder',l:'Borders & dividers',d:['#e2e6ed','#3a4659'],css:v=>thP('.window,.titlebar,.fe-navigation,.fe-tabs,.fe-ribbon,.app-toolbar,.notes-toolbar,.setting-group,.file-sidebar,.settings-nav,.fe-command-group')+'{border-color:'+v+'!important}'},
 {g:'Windows',k:'toolbarBg',l:'Toolbars & ribbon',d:['#f8f9fb','#263244'],css:v=>thP('.app-toolbar,.notes-toolbar,.photos-toolbar,.fe-navigation,.fe-tabs,.fe-ribbon,.browser-toolbar,.file-status,.notes-status,.ph-status')+'{background:'+v+'!important}'},
 {g:'Windows',k:'toolbarText',l:'Toolbar text',d:['#263244','#e4ebf6'],css:v=>thP('.app-toolbar,.notes-toolbar,.fe-tabs button,.fe-command,.fe-command span,.fe-navbtn,.notes-status,.ph-status,.file-status')+'{color:'+v+'!important}'},
 {g:'Windows',k:'sidebarBg',l:'Sidebars',d:['#f7f8fa','#202938'],css:v=>thP('.file-sidebar,.settings-nav')+'{background:'+v+'!important}'},
 {g:'Windows',k:'sidebarText',l:'Sidebar text',d:['#2f3a4c','#c4cfdf'],css:v=>thP('.file-sidebar,.file-sidebar button,.settings-nav button')+'{color:'+v+'!important}'},
 {g:'Windows',k:'mutedText',l:'Secondary text',d:['#78849a','#a4b1c3'],css:v=>thP('.muted,.setting-row small,.ns-card-sub,.file-item .file-size,.fe-side-heading,.menu-brand,.sm-row .t small,.ph-card small')+'{color:'+v+'!important}'},
 {g:'Accent & selection',k:'accent',l:'Accent color',d:['#6378e9','#6378e9'],css:v=>'html:root,body{--accent:'+v+'!important;--md-primary:'+v+'!important;--md-secondary:'+v+'!important;--md-tertiary:'+v+'!important;--md-inverse-primary:'+v+'!important;--md-primary-container:color-mix(in srgb,'+v+' 18%,white)!important;--md-secondary-container:color-mix(in srgb,'+v+' 18%,white)!important;--md-tertiary-container:color-mix(in srgb,'+v+' 18%,white)!important}\n'+thP('.nd-btn.primary,.ns-btn.open,.ns-primary,.notes-toolbar button.primary,.nd-item.selected,.fp-row.selected,.fp-row.selected:hover,.sm-avatar:not(.has-pic),button.primary,.primary-action,.calc-grid button.eq,.go,.home-search button')+'{background:'+v+'!important;border-color:'+v+'!important}\n'+thP('.fe-tabs button.active,.settings-nav button.active,.browser-tab.active')+'{border-bottom-color:'+v+'!important;color:'+v+'!important}'},
 {g:'Accent & selection',k:'accentText',l:'Text on accent color',d:['#ffffff','#ffffff'],css:v=>thP('.nd-btn.primary,.ns-btn.open,.ns-primary,.notes-toolbar button.primary,.nd-item.selected,.fp-row.selected,.fp-row.selected:hover,.sm-avatar:not(.has-pic),button.primary,.primary-action,.calc-grid button.eq,.go,.home-search button')+'{color:'+v+'!important}'},
 {g:'Accent & selection',k:'selection',l:'Selected items',d:['#e6efff','#30496d'],css:v=>thP('.file-item.selected,.settings-nav button.active,.file-sidebar button.active')+'{background:'+v+'!important}'},
 {g:'Accent & selection',k:'hoverBg',l:'Hover highlight',d:['#f1f5fa','#2d3b50'],css:v=>thP('.file-item:hover,.fe-command:hover,.fe-navbtn:hover,.fe-tabs button:hover,.settings-nav button:hover,.file-sidebar button:hover,.nd-btn:hover:not(.primary):not(.danger),.ns-btn:hover:not(.open):not(.del)')+'{background:'+v+'!important}'},
 {g:'Accent & selection',k:'danger',l:'Delete / danger',d:['#d64545','#d64545'],css:v=>thP('.nd-btn.danger')+'{background:'+v+'!important;border-color:'+v+'!important}\n'+thP('.ns-btn.del:hover')+'{color:'+v+'!important;border-color:'+v+'!important}'},
 {g:'Buttons & inputs',k:'buttonBg',l:'Button background',d:['#ffffff','#2a3649'],css:v=>thP(TH_BTN)+'{background:'+v+'!important}'},
 {g:'Buttons & inputs',k:'buttonText',l:'Button text',d:['#263244','#e1e9f5'],css:v=>thP(TH_BTN)+'{color:'+v+'!important}'},
 {g:'Buttons & inputs',k:'inputBg',l:'Text box background',d:['#ffffff','#182231'],css:v=>thP(TH_INPUT)+'{background:'+v+'!important}'},
 {g:'Buttons & inputs',k:'inputText',l:'Text box text',d:['#202938','#e5edf7'],css:v=>thP(TH_INPUT+',.fe-search input')+'{color:'+v+'!important}'},
 {g:'Dialogs',k:'dialogBg',l:'Dialog background',d:['#f5f7fc','#202938'],css:v=>thP('.nova-dialog')+'{background:'+v+'!important}'},
 {g:'Dialogs',k:'dialogText',l:'Dialog text',d:['#1c2435','#e5edf7'],css:v=>thP('.nova-dialog,.nd-body,.nd-item,.fp-row')+'{color:'+v+'!important}'},
 {g:'Dialogs',k:'dialogTitleBg',l:'Dialog title bar',d:['#e9edf6','#263347'],css:v=>thP('.nd-title')+'{background:'+v+'!important}'},
 {g:'Dialogs',k:'dialogTitleText',l:'Dialog title text',d:['#56627c','#d5dfed'],css:v=>thP('.nd-title')+'{color:'+v+'!important}'},
 {g:'Menus & notifications',k:'menuBg',l:'Right-click menu',d:['#191f2f','#191f2f'],css:v=>thP('.context')+'{background:'+v+'!important}'},
 {g:'Menus & notifications',k:'menuText',l:'Menu text',d:['#ffffff','#ffffff'],css:v=>thP('.context button')+'{color:'+v+'!important}'},
 {g:'Menus & notifications',k:'menuHover',l:'Menu hover',d:['#3a4152','#3a4152'],css:v=>thP('.context button:hover')+'{background:'+v+'!important}'},
 {g:'Menus & notifications',k:'toastBg',l:'Notification pop-up',d:['#141b2b','#141b2b'],css:v=>thP('.toast')+'{background:'+v+'!important}'},
 {g:'Menus & notifications',k:'toastText',l:'Notification text',d:['#ffffff','#ffffff'],css:v=>thP('.toast')+'{color:'+v+'!important}'},
 {g:'Menus & notifications',k:'notifBg',l:'Pop-up notification background',d:['#1c2435','#0c121f'],css:(v,op)=>thP('.nova-notification')+'{background:'+thA(v,.94)+'!important}'},
 {g:'Menus & notifications',k:'notifText',l:'Notification body text',d:['#f7f8ff','#e5edf7'],css:v=>thP('.nova-notification,.ntf-msg')+'{color:'+v+'!important}'},
 {g:'Menus & notifications',k:'notifTitle',l:'Notification title',d:['#ffffff','#ffffff'],css:v=>thP('.ntf-title')+'{color:'+v+'!important}'},
 {g:'Menus & notifications',k:'notifBorder',l:'Notification border',d:['#3a4659','#2a3548'],css:v=>thP('.nova-notification')+'{border-color:'+v+'!important}'},
 {g:'Menus & notifications',k:'notifClose',l:'Close button',d:['#a5b0c8','#a5b0c8'],css:v=>thP('.ntf-close')+'{color:'+v+'!important}'},
 {g:'Menus & notifications',k:'notifCloseHover',l:'Close button hover',d:['#ffffff','#ffffff'],css:v=>thP('.ntf-close:hover')+'{color:'+v+'!important;background:rgba(255,255,255,.14)!important}'},
 {g:'Terminal',k:'terminalBg',l:'Background',d:['#0f141c','#0f141c'],css:v=>thP('.term-body')+'{background:'+v+'!important}'},
 {g:'Terminal',k:'terminalText',l:'Text',d:['#d7e3f4','#d7e3f4'],css:v=>thP('.term-body,.term-input')+'{color:'+v+'!important}'},
 {g:'Terminal',k:'terminalPrompt',l:'Prompt & folders',d:['#7ee0a0','#7ee0a0'],css:v=>thP('.term-prompt,.term-dir')+'{color:'+v+'!important}'},
 {g:'Cards',k:'cardBg',l:'Card background',d:['#ffffff','#29364a'],css:v=>thP('.ns-card,.widget-card,.ph-card')+'{background:'+v+'!important}'},
 {g:'Cards',k:'cardText',l:'Card text',d:['#1c2435','#e5edf7'],css:v=>thP('.ns-card,.ns-card-name,.widget-card,.ph-card')+'{color:'+v+'!important}'},
 {g:'Task Finder',k:'tfItemBg',l:'App row background',d:['#ffffff','#202938'],css:v=>thP('.tf-item')+'{background:'+v+'!important}'},
 {g:'Task Finder',k:'tfItemText',l:'App name text',d:['#1c2435','#e5edf7'],css:v=>thP('.tf-name')+'{color:'+v+'!important}'},
 {g:'Task Finder',k:'tfItemSub',l:'RAM / sub text',d:['#78849a','#a4b1c3'],css:v=>thP('.tf-sub')+'{color:'+v+'!important}'},
 {g:'Task Finder',k:'tfItemBorder',l:'Row border',d:['#e2e6ed','#3a4659'],css:v=>thP('.tf-item')+'{border-color:'+v+'!important}'},
 {g:'Task Finder',k:'tfItemHover',l:'Row hover',d:['#f1f5fa','#2a3649'],css:v=>thP('.tf-item:hover')+'{background:'+v+'!important}'},
 {g:'Task Finder',k:'tfSummaryBg',l:'Summary bar background',d:['#f5f7fb','#1a2432'],css:v=>thP('#tfSummary')+'{background:'+v+'!important}'},
 {g:'Task Finder',k:'tfBarTrack',l:'Memory bar track',d:['#e9edf3','#2a3649'],css:v=>thP('.tf-bar-track')+'{background:'+v+'!important}'}
];
// Presets are built from a small palette so every part gets a matching color.
function thPaletteColors(c){
 return {taskbarBg:c.bar,taskbarText:c.barText,taskbarHover:c.barAlt,taskbarBorder:c.barAlt,
  startBg:c.bar,startText:c.barText,startSearch:c.barAlt,startHover:c.barAlt,startFooter:c.barAlt,startBorder:c.barAlt,
  windowBg:c.bg,windowText:c.text,titlebarBg:c.surface,titlebarText:c.text,windowBorder:c.border,toolbarBg:c.surface,toolbarText:c.text,sidebarBg:c.surface,sidebarText:c.text,mutedText:c.muted,
  accent:c.accent,accentText:c.accentText,selection:c.hover,hoverBg:c.hover,
  buttonBg:c.surface,buttonText:c.text,inputBg:c.bg,inputText:c.text,
  dialogBg:c.bg,dialogText:c.text,dialogTitleBg:c.surface,dialogTitleText:c.text,
  menuBg:c.bar,menuText:c.barText,menuHover:c.barAlt,toastBg:c.bar,toastText:c.barText,
  notifBg:c.bar,notifText:c.barText,notifTitle:c.barText,notifBorder:c.barAlt,notifClose:c.muted,notifCloseHover:c.barText,
  tfItemBg:c.surface,tfItemText:c.text,tfItemSub:c.muted,tfItemBorder:c.border,tfItemHover:c.hover,tfSummaryBg:c.surface,tfBarTrack:c.hover,
  cardBg:c.surface,cardText:c.text,wallA:c.wallA,wallB:c.wallB};
}
const THEME_PRESETS=[
 {name:'Nova Light',mode:'light'},
 {name:'Nova Dark',mode:'dark'},
 {name:'Midnight',mode:'dark',pal:{bg:'#0f1626',surface:'#17213a',text:'#e6ecff',muted:'#8fa0c8',accent:'#7c8cff',accentText:'#0b1020',bar:'#0b1120',barAlt:'#1c2a4a',barText:'#e6ecff',border:'#2a3858',hover:'#26365e',wallA:'#0b1230',wallB:'#1d2b6b'}},
 {name:'Ocean',mode:'light',pal:{bg:'#f4fbfd',surface:'#dff2f7',text:'#0b3a4a',muted:'#4d7f8f',accent:'#0891b2',accentText:'#ffffff',bar:'#0e7490',barAlt:'#0f8aa8',barText:'#ecfeff',border:'#b7dde7',hover:'#c4e8f1',wallA:'#0ea5c6',wallB:'#164e78'}},
 {name:'Forest',mode:'dark',pal:{bg:'#14201a',surface:'#1b2b22',text:'#e3f2e8',muted:'#8fb09b',accent:'#4ade80',accentText:'#072014',bar:'#0d1712',barAlt:'#1f3a2b',barText:'#e3f2e8',border:'#2b4636',hover:'#264735',wallA:'#0f3d2a',wallB:'#1f6b46'}},
 {name:'Sunset',mode:'light',pal:{bg:'#fff8f3',surface:'#ffe9dc',text:'#4a2a1f',muted:'#a0705c',accent:'#f97316',accentText:'#ffffff',bar:'#7c2d12',barAlt:'#9a3b17',barText:'#ffedd5',border:'#f3cdb6',hover:'#ffd9bf',wallA:'#f97316',wallB:'#be185d'}},
 {name:'Rose',mode:'light',pal:{bg:'#fff7fa',surface:'#ffe4ee',text:'#4a1d33',muted:'#a05c7b',accent:'#e11d74',accentText:'#ffffff',bar:'#831843',barAlt:'#9d174d',barText:'#ffe4f0',border:'#f6c5d9',hover:'#ffd1e3',wallA:'#f472b6',wallB:'#7c3aed'}},
 {name:'Lavender',mode:'light',pal:{bg:'#faf8ff',surface:'#ece7fb',text:'#2e2552',muted:'#7b70a8',accent:'#7c5cf0',accentText:'#ffffff',bar:'#4c3b99',barAlt:'#5f4db3',barText:'#f1ecff',border:'#d6cdf3',hover:'#ddd3fb',wallA:'#8b5cf6',wallB:'#3b82f6'}},
 {name:'Mocha',mode:'dark',pal:{bg:'#1f1a17',surface:'#2a2320',text:'#f2e6dc',muted:'#b49c8a',accent:'#d6a26a',accentText:'#1f1410',bar:'#17120f',barAlt:'#342b26',barText:'#f2e6dc',border:'#43372f',hover:'#3c312a',wallA:'#2b1d14',wallB:'#5a3a26'}},
 {name:'Slate',mode:'light',pal:{bg:'#ffffff',surface:'#f1f5f9',text:'#0f172a',muted:'#64748b',accent:'#0f172a',accentText:'#ffffff',bar:'#1e293b',barAlt:'#334155',barText:'#f8fafc',border:'#e2e8f0',hover:'#e2e8f0',wallA:'#475569',wallB:'#0f172a'}},
 {name:'Terminal',mode:'dark',pal:{bg:'#050805',surface:'#0b140b',text:'#7dff7d',muted:'#3fae3f',accent:'#33ff33',accentText:'#021002',bar:'#000000',barAlt:'#0f1f0f',barText:'#7dff7d',border:'#1c3a1c',hover:'#123012',wallA:'#000000',wallB:'#04140a'}},
 {name:'High contrast',mode:'dark',pal:{bg:'#000000',surface:'#111111',text:'#ffffff',muted:'#dddddd',accent:'#ffff00',accentText:'#000000',bar:'#000000',barAlt:'#222222',barText:'#ffffff',border:'#ffffff',hover:'#333333',wallA:'#000000',wallB:'#000000'}}
];
function applyColors(){
 let st=document.getElementById('novaColors');
 if(!st){st=document.createElement('style');st.id='novaColors';document.head.append(st)}
 const colors=settings.colors||{},op=Math.min(1,Math.max(0,(settings.taskbarOpacity??58)/100));
 // One source of truth: the accent explicitly selected in Nova's Colors panel.
 // Match the picker default (#6378e9); never fall back to Material You's purple.
 const selectedAccent=thHex(colors.accent)?colors.accent.toLowerCase():'#6378e9';
 const darkMode=(settings.theme||'light')==='dark';
 const accentTint=selectedAccent; // no generated Material You shade: accent roles use the exact picked color.
 const rgb=parseInt(selectedAccent.slice(1),16),rr=(rgb>>16)&255,gg=(rgb>>8)&255,bb=rgb&255;
 const luminance=(0.2126*rr+0.7152*gg+0.0722*bb)/255;
 const onAccent=thHex(colors.accentText)?colors.accentText:(luminance>0.62?'#151922':'#ffffff');
 const accentTokens={
  '--accent':selectedAccent,'--md-primary':selectedAccent,'--md-secondary':selectedAccent,'--md-tertiary':selectedAccent,'--md-inverse-primary':selectedAccent,
  '--md-on-primary':onAccent,'--md-on-secondary':onAccent,'--md-on-tertiary':onAccent,
  '--md-primary-container':accentTint,'--md-secondary-container':accentTint,'--md-tertiary-container':accentTint,
  '--md-on-primary-container':onAccent,'--md-on-secondary-container':onAccent,'--md-on-tertiary-container':onAccent,
  '--md-state-hover':'color-mix(in srgb, '+selectedAccent+' 8%, transparent)',
  '--md-state-focus':'color-mix(in srgb, '+selectedAccent+' 13%, transparent)',
  '--md-state-pressed':'color-mix(in srgb, '+selectedAccent+' 16%, transparent)'
 };
 // Set tokens on BOTH root and body. The dark-theme stylesheet declares tokens
 // directly on body, so root-only values are otherwise shadowed in dark mode.
 for(const host of [document.documentElement,document.body])if(host){
  for(const [name,value] of Object.entries(accentTokens))host.style.setProperty(name,value,'important');
 }
 document.documentElement.style.setProperty('accent-color',selectedAccent,'important');
 if(document.body)document.body.style.setProperty('accent-color',selectedAccent,'important');
 let css='';
 for(const part of THEME_PARTS){
  const v=colors[part.k];
  if(part.wall||!thHex(v))continue;
  css+=part.css(v,op)+'\n';
 }
 const wa=colors.wallA,wb=colors.wallB;
 if(thHex(wa)||thHex(wb)){const a=thHex(wa)?wa:wb,b=thHex(wb)?wb:wa;css+='html:root body{background:linear-gradient(135deg,'+a+','+b+')!important;background-size:cover!important}\n'}
 // Catch controls created later by app renderers as well as existing controls.
 // Only accent roles are forced; neutral surfaces and danger/status colors stay separate.
 const accentRoleSelectors='button.primary,.primary-action,.ns-primary,.nd-btn.primary,.ns-btn.open,.notes-toolbar button.primary,.calc-grid button.eq,.go,.home-search button,.nd-item.selected,.fp-row.selected,.fp-row.selected:hover,.sm-avatar:not(.has-pic)';
 css+='\n'+thP(accentRoleSelectors)+'{background:'+selectedAccent+'!important;border-color:'+selectedAccent+'!important;color:'+onAccent+'!important}\n';
 css+=thP('.fe-tabs button.active,.settings-nav button.active,.browser-tab.active,.file-sidebar button.active')+'{border-color:'+selectedAccent+'!important;color:'+selectedAccent+'!important}\n';
 {const out=css+(typeof settings.customCss==='string'?settings.customCss:'');if(st.__novaLast!==out){st.__novaLast=out;st.textContent=out}}
}
let thTimer;
function thLive(){applyColors();clearTimeout(thTimer);thTimer=setTimeout(()=>{try{localStorage.setItem(settingsKey,JSON.stringify(settings))}catch{}try{queueSettingsFile()}catch{}},250)}
function thApplyPreset(pr){settings.theme=pr.mode;settings.colors=pr.pal?thPaletteColors(pr.pal):{};saveSettings();notify(pr.name+' theme applied')}
function thExport(){
 const o={app:'Nova OS theme',mode:settings.theme||'light',colors:settings.colors||{},css:settings.customCss||''};
 const text=JSON.stringify(o,null,1);
 const done=()=>notify('Theme copied to your clipboard');
 try{navigator.clipboard.writeText(text).then(done,()=>novaPrompt('Copy this theme:',text,{title:'Export theme',okText:'Close'}))}
 catch{novaPrompt('Copy this theme:',text,{title:'Export theme',okText:'Close'})}
}
async function thImport(){
 const text=await novaPrompt('Paste a theme that was exported from Nova OS.','',{title:'Import theme',okText:'Import'});
 if(!text||!text.trim())return;
 try{
  const o=JSON.parse(text);
  if(!o||typeof o!=='object'||!o.colors||typeof o.colors!=='object')throw new Error('That is not a Nova theme.');
  const colors={};for(const part of THEME_PARTS)if(thHex(o.colors[part.k]))colors[part.k]=o.colors[part.k].toLowerCase();
  let css=null;
  if(typeof o.css==='string'&&o.css.trim()){
   if(!await novaConfirm('This theme also contains custom CSS code. Only import it if you trust where it came from.',{title:'Import custom CSS?',icon:'warning',okText:'Import with CSS'}))return;
   css=o.css.slice(0,20000);
  }
  settings.colors=colors;if(o.mode==='dark'||o.mode==='light')settings.theme=o.mode;if(css!==null)settings.customCss=css;
  saveSettings();notify('Theme imported');return true;
 }catch(err){notify(err?.message||'Could not read that theme')}
}
function renderColorsPanel(p){
 const mk=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n};
 p.innerHTML='';
 if(!settings.colors||typeof settings.colors!=='object')settings.colors={};
 const colors=settings.colors,dark=()=>settings.theme==='dark'?1:0;
 p.append(mk('h2','','Colors & themes'),mk('div','muted','Pick a ready-made theme, then change the color of any part of Nova OS below.'));
 p.append(mk('div','cs-group','Themes'));
 const grid=mk('div','cs-presets');
 for(const pr of THEME_PRESETS){
  const b=mk('button','cs-preset'),sw=mk('div','cs-sw');b.type='button';
  const cols=pr.pal?[pr.pal.bar,pr.pal.bg,pr.pal.surface,pr.pal.accent]:(pr.mode==='dark'?['#0c121f','#202938','#2a3649','#6378e9']:['#f8fafd','#ffffff','#f1f5fa','#6378e9']);
  for(const c of cols){const i=mk('i');i.style.background=c;sw.append(i)}
  b.append(sw,mk('span','',pr.name));
  b.addEventListener('click',()=>{thApplyPreset(pr);renderColorsPanel(p)});
  grid.append(b);
 }
 p.append(grid);
 const actions=mk('div','cs-actions');
 for(const[label,fn]of [['Reset all colors',()=>{settings.colors={};saveSettings();renderColorsPanel(p)}],['Copy theme',thExport],['Paste theme…',async()=>{if(await thImport())renderColorsPanel(p)}]]){
  const b=mk('button','soft-btn',label);b.type='button';b.addEventListener('click',fn);actions.append(b);
 }
 p.append(actions,mk('div','cs-group','Customize every part'));
 for(const g of [...new Set(THEME_PARTS.map(x=>x.g))]){
  const det=mk('details','cs-details');det.append(mk('summary','',g));
  for(const part of THEME_PARTS.filter(x=>x.g===g)){
   const row=mk('div','cs-row'),ctl=mk('div','cs-ctl'),inp=mk('input'),rst=mk('button','cs-reset','Reset');
   inp.type='color';rst.type='button';
   inp.value=thHex(colors[part.k])?colors[part.k]:part.d[dark()];
   rst.disabled=!thHex(colors[part.k]);
   inp.addEventListener('input',()=>{colors[part.k]=inp.value.toLowerCase();rst.disabled=false;thLive()});
   rst.addEventListener('click',()=>{delete colors[part.k];inp.value=part.d[dark()];rst.disabled=true;thLive()});
   ctl.append(inp,rst);row.append(mk('span','',part.l),ctl);det.append(row);
  }
  p.append(det);
 }
 const adv=mk('details','cs-details'),css=mk('textarea','cs-css');
 adv.append(mk('summary','','Advanced: custom CSS'),mk('div','muted','Style anything else with your own CSS. It is applied after the colors above.'));
 css.value=settings.customCss||'';css.spellcheck=false;css.placeholder='.taskbar { border-radius: 20px; }';
 const apply=mk('button','soft-btn','Apply CSS'),clear=mk('button','soft-btn','Clear CSS');apply.type='button';clear.type='button';
 apply.addEventListener('click',()=>{settings.customCss=css.value.slice(0,20000);saveSettings();notify('Custom CSS applied')});
 clear.addEventListener('click',()=>{settings.customCss='';css.value='';saveSettings();notify('Custom CSS cleared')});
 const row2=mk('div','cs-actions');row2.append(apply,clear);adv.append(css,row2);p.append(adv);
}
try{applyColors()}catch{}

// ===== System files: /system/settings.json, per-app folders + app.json, work area, start icon =====
const SETTINGS_KEYS=['wallpaper','customWallpaper','theme','windowRadius','snapWindows','taskbarPosition','taskbarSize','taskbarAlign','taskbarOpacity','showClock','startupAnimation','startupSpeed','startupLogo','taskbarMode','taskbarRound','dockSize','taskbarRadius','taskbarMargin','taskbarWidth','taskbarPadX','taskbarGap','taskbarBtnShape','taskbarColor','taskbarBlur','taskbarBorder','taskbarBorderAccent','taskbarShadow','taskbarAutoHide','taskbarLift','taskbarIndicator','clock24','clockSeconds','clockDate','taskbarIconSize','notificationPosition','taskbarHidden','taskbarItems','colors','customCss','startIcon','userName','userPicture','setupDone','loginScreen','autoLock','blurAmount','windowGlass','bootToRecovery','dpi','reduceMotion','volume','muted','soundNotify','dnd','appVolumes','sysVolume','sysMuted'];
const sysKebab=s=>s.replace(/[A-Z]/g,m=>'-'+m.toLowerCase());
const sysCamel=s=>s.replace(/-([a-z0-9])/g,(m,c)=>c.toUpperCase());
let sysFolderId=null,sysSettingsId=null,sysLastText='',sysWriteTimer=null,sysReloadTimer=null;
const IMG_REF=/^(data:image\/[a-z0-9+.-]+;base64,[A-Za-z0-9+/=]+|https?:\/\/[^\s"'()<>]+)$/i;
function settingsToJson(){
 const out={};
 for(const k of SETTINGS_KEYS){
  if(settings[k]===undefined)continue;
  if(k==='colors'){const c={};for(const[ck,cv]of Object.entries(settings.colors||{}))c[sysKebab(ck)]=cv;out['colors']=c}
  else out[sysKebab(k)]=settings[k];
 }
 return JSON.stringify(out,null,2)+'\n';
}
// Turns the JSON file's content into valid settings (unknown / wrongly-typed values are ignored).
function settingsFromJson(obj){
 const clean={},bad=[],num=(v,a,b)=>typeof v==='number'&&isFinite(v)&&v>=a&&v<=b;
 const rules={
  loginScreen:v=>typeof v==='boolean',autoLock:v=>num(v,0,240),blurAmount:v=>num(v,0,40),windowGlass:v=>typeof v==='boolean',
  userName:v=>typeof v==='string'&&v.length<=40&&!/[\u0000-\u001f]/.test(v),userPicture:v=>v===''||(typeof v==='string'&&v.length<=400000&&IMG_REF.test(v)),setupDone:v=>typeof v==='boolean',
  wallpaper:v=>Number.isInteger(v)&&v>=0&&v<1000,customWallpaper:v=>v===''||(typeof v==='string'&&IMG_REF.test(v)),
  theme:v=>v==='light'||v==='dark',windowRadius:v=>num(v,0,40),snapWindows:v=>typeof v==='boolean',taskbarPosition:v=>v==='top'||v==='bottom',
  taskbarSize:v=>['compact','normal','tall'].includes(v),taskbarAlign:v=>['left','center','right'].includes(v),taskbarRound:v=>['off','rounded','pill'].includes(v),taskbarRadius:v=>typeof v==='number'&&v>=0&&v<=40,taskbarMargin:v=>typeof v==='number'&&v>=0&&v<=40,taskbarWidth:v=>typeof v==='number'&&v>=30&&v<=100,taskbarPadX:v=>typeof v==='number'&&v>=0&&v<=40,taskbarGap:v=>typeof v==='number'&&v>=0&&v<=24,taskbarBlur:v=>typeof v==='number'&&v>=0&&v<=60,taskbarBorder:v=>typeof v==='number'&&v>=0&&v<=4,taskbarBorderAccent:v=>typeof v==='boolean',taskbarAutoHide:v=>typeof v==='boolean',taskbarLift:v=>typeof v==='boolean',clock24:v=>typeof v==='boolean',clockSeconds:v=>typeof v==='boolean',clockDate:v=>typeof v==='boolean',taskbarBtnShape:v=>['default','circle','round','soft','square'].includes(v),taskbarShadow:v=>['auto','none','soft','strong'].includes(v),taskbarIndicator:v=>['dot','line','glow','none'].includes(v),taskbarColor:v=>typeof v==='string'&&/^#[0-9a-fA-F]{6}$/.test(v),
  taskbarOpacity:v=>num(v,0,100),showClock:v=>typeof v==='boolean',startupAnimation:v=>typeof v==='boolean',startupSpeed:v=>num(v,200,30000),startupLogo:v=>v===''||(typeof v==='string'&&IMG_REF.test(v)),
  taskbarMode:v=>v==='normal'||v==='dock',dockSize:v=>num(v,30,100),taskbarIconSize:v=>num(v,40,90),notificationPosition:v=>['top-right','top-left','bottom-right','bottom-left'].includes(v),taskbarHidden:v=>Array.isArray(v),taskbarItems:v=>Array.isArray(v),
  customCss:v=>typeof v==='string'&&v.length<=20000,startIcon:v=>v===''||(typeof v==='string'&&IMG_REF.test(v)),dpi:v=>num(v,50,300),reduceMotion:v=>typeof v==='boolean',volume:v=>typeof v==='number'&&v>=0&&v<=100,muted:v=>typeof v==='boolean',soundNotify:v=>typeof v==='boolean',dnd:v=>typeof v==='boolean',sysVolume:v=>typeof v==='number'&&v>=0&&v<=100,sysMuted:v=>typeof v==='boolean',appVolumes:v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length<200&&Object.values(v).every(x=>x&&typeof x.v==='number'&&x.v>=0&&x.v<=100&&typeof x.m==='boolean')
 };
 for(const[fk,v]of Object.entries(obj||{})){
  const k=SETTINGS_KEYS.find(x=>sysKebab(x)===fk)||(SETTINGS_KEYS.includes(fk)?fk:null);
  if(!k){if(fk!=='auto-hide'&&fk!=='autoHide')bad.push(fk+' (unknown)');continue}
  if(k==='colors'){
   if(!v||typeof v!=='object'||Array.isArray(v)){bad.push(fk);continue}
   const c={};for(const[ck,cv]of Object.entries(v)){const key=THEME_PARTS.find(p=>sysKebab(p.k)===ck||p.k===ck)?.k;if(key&&thHex(cv))c[key]=cv.toLowerCase();else bad.push('colors.'+ck)}
   clean.colors=c;continue;
  }
  if(rules[k]&&rules[k](v))clean[k]=v;else bad.push(fk);
 }
 return {clean,bad};
}
async function sysEnsureFolder(parentId,name){
 const all=await allEntries();
 let f=all.find(e=>e.parent===parentId&&e.type==='folder'&&e.name.toLowerCase()===name.toLowerCase());
 if(!f){f={id:makeId(),name,type:'folder',parent:parentId,created:Date.now(),placed:Date.now()};await putEntry(f)}
 return f;
}
async function writeSettingsFile(){
 if(!db||!sysFolderId)return;
 const text=settingsToJson();if(text===sysLastText)return;
 sysLastText=text;
 const all=await allEntries(),old=all.find(e=>e.parent===sysFolderId&&e.name==='settings.json'&&e.type==='file');
 const blob=new Blob([text],{type:'application/json'}),now=Date.now();
 const rec={...(old||{}),id:old?.id||sysSettingsId||makeId(),name:'settings.json',type:'file',mime:'application/json',blob,size:blob.size,parent:sysFolderId,created:old?.created||now,placed:old?.placed||now,modified:now};
 sysSettingsId=rec.id;await putEntry(rec);
}
function queueSettingsFile(){clearTimeout(sysWriteTimer);sysWriteTimer=setTimeout(()=>{writeSettingsFile().catch(console.error)},400)}
async function reloadSettingsFromFile(startup){
 const all=await allEntries(),e=all.find(x=>x.parent===sysFolderId&&x.name==='settings.json'&&x.type==='file');
 if(!e||!e.blob)return false;
 const text=await e.blob.text();
 if(text===sysLastText&&!startup)return false;
 let obj;
 try{obj=JSON.parse(text);if(!obj||typeof obj!=='object'||Array.isArray(obj))throw new Error('it must be a JSON object')}
 catch(err){notify('settings.json is not valid JSON ('+(err.message||err)+'). Nova kept the current settings.');sysLastText=text;return false}
 const{clean,bad}=settingsFromJson(obj);
 sysLastText=text;
 Object.assign(settings,clean);
 try{localStorage.setItem(settingsKey,JSON.stringify(settings))}catch{}
 applySettings();
 const active=document.querySelector('[data-settings].active');
 if(windows.settings.classList.contains('open')&&active)settingsContent(active.dataset.settings);
 if(bad.length)notify('Ignored invalid settings: '+bad.slice(0,3).join(', ')+(bad.length>3?'…':''));
 else if(!startup)notify('Settings updated from settings.json');
 return true;
}
// ---- per-app folders: /Program Files/novaos/<app>/ with the html file and app.json ----
const permWord={granted:'allowed',denied:'blocked'},permBack={allowed:'granted',blocked:'denied'};
function appJsonObject(item){
 return {
  'name':item.name,
  'html-file':item.htmlName||'index.html',
  'is-sandboxed':item.sandboxed!==false,
  'show-in-taskbar':!!item.taskbar,
  'file-access':permWord[item.fsPermission]||'ask',
  'private-storage':permWord[item.storagePermission]||'ask',
  'window-access':permWord[item.windowPermission]||'ask',
  'icon-link':item.iconLink||null
 };
}
function appJsonText(item){return JSON.stringify(appJsonObject(item),null,2)+'\n'}
// Applies a parsed app.json to the app. Returns the list of things that changed.
function applyAppJson(item,obj){
 const changed=[];
 const set=(prop,v)=>{if(item[prop]!==v){item[prop]=v;changed.push(prop)}};
 if(typeof obj.name==='string'&&obj.name.trim()&&obj.name.length<=80)set('name',obj.name.trim());
 if(typeof obj['is-sandboxed']==='boolean')set('sandboxed',obj['is-sandboxed']);
 if(typeof obj['show-in-taskbar']==='boolean')set('taskbar',obj['show-in-taskbar']);
 for(const[key,prop]of [['file-access','fsPermission'],['private-storage','storagePermission'],['window-access','windowPermission']]){
  const v=obj[key];
  if(v==='ask'){if(item[prop]!==undefined){delete item[prop];changed.push(prop)}}
  else if(permBack[v])set(prop,permBack[v]);
 }
 if('icon-link' in obj){
  const v=obj['icon-link'];
  if(v===null||v===''){if(item.iconLink){delete item.iconLink;delete item.iconCache;changed.push('iconLink')}}
  else if(typeof v==='string'&&/^https?:\/\//i.test(v)&&v!==item.iconLink){item.iconLink=v;delete item.iconCache;changed.push('iconLink')}
 }
 return changed;
}
async function writeAppJson(item,allIn){
 if(!db||!item.folderId)return;
 const text=appJsonText(item),all=allIn||await allEntries();
 let e=all.find(x=>x.id===item.jsonId)||all.find(x=>x.parent===item.folderId&&x.name==='app.json'&&x.type==='file');
 if(e&&e.blob&&await e.blob.text()===text){item.jsonId=e.id;return}
 const blob=new Blob([text],{type:'application/json'}),now=Date.now();
 e={...(e||{}),id:e?.id||makeId(),name:'app.json',type:'file',mime:'application/json',blob,size:blob.size,parent:item.folderId,created:e?.created||now,placed:e?.placed||now,modified:now};
 item.jsonId=e.id;await putEntry(e);
}
let appJsonTimer=null;
function queueAppJsonWrites(){clearTimeout(appJsonTimer);appJsonTimer=setTimeout(async()=>{{const all=await allEntries();for(const a of [...storeData.apps])try{await writeAppJson(a,all)}catch(err){console.error(err)}}},300)}
async function appJsonChanged(entry){
 const item=storeData.apps.find(a=>a.jsonId===entry.id||(a.folderId&&a.folderId===entry.parent));if(!item||!entry.blob)return;
 const text=await entry.blob.text();
 if(text===appJsonText(item))return;
 let obj;try{obj=JSON.parse(text);if(!obj||typeof obj!=='object'||Array.isArray(obj))throw new Error('it must be a JSON object')}catch(err){notify('app.json for “'+item.name+'” is not valid JSON ('+(err.message||err)+')');return}
 item.jsonId=entry.id;
 const changed=applyAppJson(item,obj);
 if(!changed.length)return;
 saveStore();syncStoreTaskbar();
 const w=windows['app:'+item.id];
 if(w){
  w.querySelector('.window-title').lastChild.textContent=item.name;
  if(changed.includes('sandboxed')){const f=w.querySelector('iframe');f.srcdoc='';delete w.dataset.loaded;applyAppSandbox(w,item);if(w.classList.contains('open'))customAppLoad(w)}
 }
 if(changed.includes('iconLink')&&item.iconLink)iconFromUrl(item.iconLink).then(res=>setItemIcon('app:'+item.id,item,{...res})).catch(()=>setItemIcon('app:'+item.id,item,{iconLink:item.iconLink}));
 else if(changed.includes('iconLink'))setItemIcon('app:'+item.id,item,null);
 await refreshDesktopShortcut('app:'+item.id);storeRender();
}
const safeFolderName=n=>(String(n).replace(/[\\/\u0000-\u001f]/g,'').trim().slice(0,80))||'App';
async function novaosFolder(){
 const all=await allEntries(),programs=all.find(e=>e.parent==='root'&&e.name==='Program Files'&&e.type==='folder');
 return sysEnsureFolder(programs.id,'novaos');
}
async function createAppFolder(item){
 const base=await novaosFolder(),sib=(await allEntries()).filter(e=>e.parent===base.id);
 const f={id:makeId(),name:uniqueName(safeFolderName(item.name),sib),type:'folder',parent:base.id,created:Date.now(),placed:Date.now()};
 await putEntry(f);item.folderId=f.id;return f;
}
async function migrateAppsToFolders(){
 let moved=0;
 for(const item of storeData.apps){
  if(item.folderId&&await getEntry(item.folderId))continue;
  const src=await getEntry(item.fileId);if(!src)continue;
  const folder=await createAppFolder(item);
  src.parent=folder.id;item.htmlName=src.name;await putEntry(src);
  if(item.appDataFolderId){const ad=await getEntry(item.appDataFolderId);if(ad){ad.parent=folder.id;await putEntry(ad)}}
  moved++;
 }
 if(moved){saveStore();try{refreshFilesIfOpen()}catch{}}
 else queueAppJsonWrites();
}
async function systemInit(){
 delete settings.autoHide;
 const sys=await sysEnsureFolder('root','system');sysFolderId=sys.id;
 const all=await allEntries(),f=all.find(e=>e.parent===sys.id&&e.name==='settings.json'&&e.type==='file');
 if(f){sysSettingsId=f.id;await reloadSettingsFromFile(true)}
 else await writeSettingsFile();
 sysLastText=settingsToJson();
 await migrateAppsToFolders();
 await removeLegacyStoreFolder();
}
// called from putEntry for every write
function systemHook(entry){
 if(!entry||entry.type!=='file')return;
 if(sysSettingsId&&entry.id===sysSettingsId){clearTimeout(sysReloadTimer);sysReloadTimer=setTimeout(()=>{reloadSettingsFromFile(false).catch(console.error)},150)}
 else if(entry.name==='app.json')appJsonChanged(entry).catch(console.error);
}
// ---- fullscreen / maximized windows stop at the taskbar or dock ----
function updateWorkArea(){
 const bar=document.getElementById('taskbar');if(!bar)return;
 const r=bar.classList.contains('autohide')?{top:bar.offsetTop,bottom:bar.offsetTop+bar.offsetHeight,height:bar.offsetHeight}:bar.getBoundingClientRect();let top=0,bottom=0,mTop=84,mBottom=84;
 if(r.height>0){
  if((r.top+r.bottom)/2>innerHeight/2){bottom=Math.max(0,Math.round(innerHeight-r.top))+6;mBottom=Math.max(0,Math.round(innerHeight-r.top))+8}
  else{top=Math.max(0,Math.round(r.bottom))+6;mTop=Math.max(0,Math.round(r.bottom))+8}
 }
 const s=document.documentElement.style;s.setProperty('--work-top',top+'px');s.setProperty('--work-bottom',bottom+'px');s.setProperty('--menu-bottom',mBottom+'px');s.setProperty('--menu-top',mTop+'px');
}
{
 const bar=document.getElementById('taskbar');
 try{new ResizeObserver(()=>updateWorkArea()).observe(bar)}catch{}
 bar.addEventListener('transitionend',updateWorkArea);
 // Throttle resize handler to avoid excessive reflows during window resize
 addEventListener('resize',throttle(updateWorkArea,100));
 updateWorkArea();
}
// ---- custom start button icon ----
const startLogo=document.querySelector('#startBtn .start-logo'),startLogoDefault=startLogo?startLogo.innerHTML:'';
function applyStartIcon(){
 if(!startLogo)return;
 if(settings.startIcon&&IMG_REF.test(settings.startIcon)){
  if(!startLogo.querySelector('img.start-custom')||startLogo.querySelector('img.start-custom').getAttribute('src')!==settings.startIcon){
   startLogo.replaceChildren();const im=document.createElement('img');im.className='start-custom';im.alt='';im.src=settings.startIcon;im.dataset.fallback='';
   im.addEventListener('error',()=>{startLogo.innerHTML=startLogoDefault});startLogo.append(im);
  }
 }else if(startLogo.querySelector('img.start-custom'))startLogo.innerHTML=startLogoDefault;
}

// ===== Taskbar customization =====
function applyTaskbarExtras(){
 const bar=$('#taskbar'),s=settings,st=bar.style;
 const has=k=>s[k]!==undefined&&s[k]!==null&&s[k]!=='',px=k=>has(k)?'calc('+s[k]+'px * var(--ui))':null;
 const set=(n,v)=>v==null?st.removeProperty(n):st.setProperty(n,v);
 set('--tb-r',px('taskbarRadius'));set('--tb-m',px('taskbarMargin'));set('--tb-w',has('taskbarWidth')?String(s.taskbarWidth):null);
 set('--tb-padx',px('taskbarPadX'));set('--tb-gap',px('taskbarGap'));set('--tb-bw',px('taskbarBorder'));
 set('--tb-bc',s.taskbarBorderAccent?'var(--md-primary)':null);
 set('--tb-blur',px('taskbarBlur'));set('--tb-bg',s.taskbarColor||null);
 set('--tb-shadow',({none:'none',soft:'0 2px 8px rgba(0,0,0,.16)',strong:'0 12px 36px rgba(0,0,0,.4)'})[s.taskbarShadow]||null);
 const br=({circle:'999px',square:'4px',soft:'12px',round:'20px'})[s.taskbarBtnShape];set('--tb-br',br||null);
 bar.classList.toggle('tb-bg',!!s.taskbarColor);bar.classList.toggle('tb-blur',has('taskbarBlur'));bar.classList.toggle('tb-shape',!!br);
 bar.classList.toggle('tb-lift',!!s.taskbarLift);bar.classList.toggle('autohide',!!s.taskbarAutoHide);
 ['none','line','glow'].forEach(i=>bar.classList.toggle('ind-'+i,s.taskbarIndicator===i));
 clearInterval(window._tbSec);if(s.clockSeconds)window._tbSec=setInterval(()=>{try{clockTick()}catch{}},1000);
 try{clockLast='';clockTick()}catch{}
 try{updateWorkArea()}catch{}
}
const TB_SECTIONS=[
 ['Shape & layout',[
  {k:'taskbarRadius',l:'Corner radius',d:'Roundness of the Rounded style.',t:'range',min:0,max:40,v:24,u:' px'},
  {k:'taskbarMargin',l:'Distance from screen edge',d:'Gap around a Rounded or Pill bar.',t:'range',min:0,max:40,v:12,u:' px'},
  {k:'taskbarWidth',l:'Bar width',d:'How much of the screen a Rounded bar spans.',t:'range',min:30,max:100,v:100,u:'%'},
  {k:'taskbarPadX',l:'Inner side padding',d:'Space at both ends of the bar.',t:'range',min:0,max:40,v:8,u:' px'},
  {k:'taskbarGap',l:'Space between icons',d:'',t:'range',min:0,max:24,v:4,u:' px'},
  {k:'taskbarBtnShape',l:'Icon button shape',d:'Shape of the hover and active highlight.',t:'select',v:'default',o:[['default','Default'],['circle','Circle'],['round','Rounded'],['soft','Soft square'],['square','Square']]}]],
 ['Colors & effects',[
  {k:'taskbarColor',l:'Background color',d:'Overrides the theme color (transparency still applies).',t:'color',v:'#eef1f5'},
  {k:'taskbarBlur',l:'Glass blur',d:'Blur behind the bar.',t:'range',min:0,max:60,v:24,u:' px'},
  {k:'taskbarBorder',l:'Border thickness',d:'Rounded bar only.',t:'range',min:0,max:4,v:1,u:' px'},
  {k:'taskbarBorderAccent',l:'Accent-colored border',d:'Rounded bar only.',t:'check',v:false},
  {k:'taskbarShadow',l:'Shadow',d:'Rounded bar only.',t:'select',v:'auto',o:[['auto','Default'],['none','None'],['soft','Soft'],['strong','Strong']]}]],
 ['Behavior & indicators',[
  {k:'taskbarAutoHide',l:'Auto-hide',d:'Slide the bar away until you move the pointer to the screen edge.',t:'check',v:false},
  {k:'taskbarLift',l:'Lift icons on hover',d:'',t:'check',v:false},
  {k:'taskbarIndicator',l:'Running-app indicator',d:'',t:'select',v:'dot',o:[['dot','Dot'],['line','Line'],['glow','Dot with glow'],['none','Hidden']]}]],
 ['Clock',[
  {k:'clock24',l:'24-hour time',d:'',t:'check',v:false},
  {k:'clockSeconds',l:'Show seconds',d:'',t:'check',v:false},
  {k:'clockDate',l:'Show date',d:'',t:'check',v:true}]]
];
const TB_KEYS=TB_SECTIONS.flatMap(s=>s[1].map(o=>o.k));
function appendTaskbarCustomization(p){
 const mk=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n};
 const box=mk('div','tbx');
 TB_SECTIONS.forEach(([title,opts])=>{
  box.append(mk('h3','',title));const g=mk('div','setting-group');
  opts.forEach(o=>{
   const row=mk('div','setting-row'),l=mk('div'),r=mk('div');
   l.append(mk('strong','',o.l));if(o.d)l.append(mk('small','',o.d));
   const cur=settings[o.k]===undefined||settings[o.k]===null?o.v:settings[o.k];let c;
   if(o.t==='range'){c=mk('input');c.type='range';c.min=o.min;c.max=o.max;c.value=cur;const val=mk('span','',cur+o.u);
    c.oninput=()=>{settings[o.k]=+c.value;val.textContent=c.value+o.u;saveSettings()};r.append(c,val);}
   else if(o.t==='check'){c=mk('input');c.type='checkbox';c.checked=!!cur;c.onchange=()=>{settings[o.k]=c.checked;saveSettings()};r.append(c)}
   else if(o.t==='select'){c=mk('select');o.o.forEach(([v,t])=>{const op=mk('option','',t);op.value=v;c.append(op)});c.value=cur;c.onchange=()=>{settings[o.k]=c.value;saveSettings()};r.append(c)}
   else if(o.t==='color'){c=mk('input');c.type='color';c.value=cur||o.v;c.oninput=()=>{settings[o.k]=c.value;saveSettings()};
    const b=mk('button','soft-btn','Default');b.onclick=()=>{delete settings[o.k];c.value=o.v;saveSettings()};r.append(c,b)}
   row.append(l,r);g.append(row)});
  box.append(g)});
 const rg=mk('div','setting-group'),rr=mk('div','setting-row'),rl=mk('div'),rb=mk('button','soft-btn','Reset');
 rl.append(mk('strong','','Reset taskbar customization'),mk('small','','Restore all options on this page below to their defaults.'));
 rb.onclick=()=>{TB_KEYS.forEach(k=>delete settings[k]);saveSettings();box.remove();appendTaskbarCustomization(p)};
 rr.append(rl,rb);rg.append(rr);box.append(rg);p.append(box);
}

// ===== Display tab: live preview, then Save changes or Cancel =====
const DISP_KEYS=['dpi','theme','windowRadius','snapWindows','blurAmount','windowGlass','reduceMotion'];
const DISP_DEFAULTS={dpi:100,theme:'light',windowRadius:12,snapWindows:true,blurAmount:22,windowGlass:true,reduceMotion:false};
const dispEff=k=>settings[k]===undefined?DISP_DEFAULTS[k]:settings[k];
const dispDirty=()=>!!dispSnap&&DISP_KEYS.some(k=>JSON.stringify(dispSnap[k])!==JSON.stringify(dispEff(k)));
function dispRevert(){dispSnap=null} // dispSnap is only a draft; nothing was applied, so discarding it is enough
function renderDisplayPanel(p){
 if(!dispSnap){dispSnap={};DISP_KEYS.forEach(k=>dispSnap[k]=dispEff(k))}
 const mk=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n};
 const cur=k=>dispSnap[k];
 let save,cancel,note;
 const touch=(k,v)=>{dispSnap[k]=v;sync()};
 const sync=()=>{const d=dispDirty();save.disabled=cancel.disabled=!d;note.textContent=d?'You have unsaved changes':'No unsaved changes'};
 const rows=[
  ['Display scale (DPI)','Scale all text and UI. 100% is normal, higher is bigger.',()=>{const c=mk('input');c.type='range';c.min=75;c.max=200;c.step=5;c.value=cur('dpi');const v=mk('span','',c.value+'%');v.style.cssText='min-width:44px;text-align:right';c.oninput=()=>{v.textContent=c.value+'%';touch('dpi',+c.value)};return [c,v]}],
  ['Appearance','Light or dark app windows.',()=>{const c=mk('select');[['light','Light'],['dark','Dark']].forEach(([a,b])=>{const o=mk('option','',b);o.value=a;c.append(o)});c.value=cur('theme');c.onchange=()=>touch('theme',c.value);return [c]}],
  ['Window corner radius','Rounding of app windows.',()=>{const c=mk('input');c.type='range';c.min=0;c.max=28;c.value=cur('windowRadius');const v=mk('span','',c.value+' px');c.oninput=()=>{v.textContent=c.value+' px';touch('windowRadius',+c.value)};return [c,v]}],
  ['Snap windows to grid','Align windows to a configurable grid. The visible grid adapts to the Nova OS desktop size.',()=>{const c=mk('input');c.type='checkbox';c.checked=cur('snapWindows')!==false;c.onchange=()=>touch('snapWindows',c.checked);return [c]}],
   ['Grid cell width','Horizontal spacing between snap lines, in pixels.',()=>{const c=mk('input');c.type='number';c.min=8;c.max=256;c.step=1;c.value=cur('snapGridWidth')||32;c.style.cssText='width:84px';c.onchange=()=>touch('snapGridWidth',Math.max(8,Math.min(256,Number(c.value)||32)));return [c]}],
   ['Grid cell height','Vertical spacing between snap lines, in pixels.',()=>{const c=mk('input');c.type='number';c.min=8;c.max=256;c.step=1;c.value=cur('snapGridHeight')||32;c.style.cssText='width:84px';c.onchange=()=>touch('snapGridHeight',Math.max(8,Math.min(256,Number(c.value)||32)));return [c]}],
    ['Glass blur','How strongly the taskbar, menus and windows blur what is behind them. 0 turns blur off.',()=>{const c=mk('input');c.type='range';c.min=0;c.max=40;c.value=cur('blurAmount');const v=mk('span','',c.value+' px');c.oninput=()=>{v.textContent=c.value+' px';touch('blurAmount',+c.value)};return [c,v]}],
  ['Translucent windows','Let title bars and sidebars show a frosted view of the desktop.',()=>{const c=mk('input');c.type='checkbox';c.checked=!!cur('windowGlass');c.onchange=()=>touch('windowGlass',c.checked);return [c]}],
  ['Reduce motion','Turn off most animations and transitions.',()=>{const c=mk('input');c.type='checkbox';c.checked=!!cur('reduceMotion');c.onchange=()=>touch('reduceMotion',c.checked);return [c]}]
 ];
 p.append(mk('h2','','Display'),mk('div','muted','Choose your display options, then select Save changes to apply them. Nothing changes until you save.'));
 const g=mk('div','setting-group');
 rows.forEach(([t,d,build])=>{const r=mk('div','setting-row'),l=mk('div');l.append(mk('strong','',t),mk('small','',d));r.append(l,...build());g.append(r)});
 p.append(g);
 const bar=mk('div','disp-bar'),def=mk('button','soft-btn','Defaults');note=mk('span','grow');cancel=mk('button','soft-btn','Cancel');save=mk('button','primary','Save changes');
 def.onclick=()=>{DISP_KEYS.forEach(k=>dispSnap[k]=DISP_DEFAULTS[k]);p.innerHTML='';renderDisplayPanel(p)};
 cancel.onclick=()=>{dispSnap=null;p.innerHTML='';renderDisplayPanel(p)};
 save.onclick=()=>{DISP_KEYS.forEach(k=>settings[k]=dispSnap[k]);dispSnap=null;saveSettings();syncSnapGrid();p.innerHTML='';renderDisplayPanel(p);notify('Display settings saved')};
 bar.append(def,note,cancel,save);p.append(bar);sync();
}
document.querySelector('#settingsWindow .win-control.close')?.addEventListener('click',()=>{const d=dispDirty();dispRevert();if(d)notify('Unsaved display changes were discarded')},true);
function appendStartIconSetting(p){
 const mk=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n};
 const g=mk('div','setting-group'),row=mk('div','setting-row'),left=mk('div'),right=mk('div','cs-actions'),lw=mk('div');
 lw.style.cssText='display:flex;align-items:center;min-width:0';
 left.append(mk('strong','','Start button icon'),mk('small','','Use any image, from this computer (host), from Nova OS files, or from an image link.'));
 const prev=document.createElement('img');prev.alt='';prev.style.cssText='width:34px;height:34px;object-fit:contain;margin-right:10px';
 prev.src=settings.startIcon&&IMG_REF.test(settings.startIcon)?settings.startIcon:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M24 2.5 29.2 18.8 45.5 24 29.2 29.2 24 45.5 18.8 29.2 2.5 24 18.8 18.8Z" fill="#6f86f0"/></svg>');
 const change=mk('button','soft-btn','Change…'),reset=mk('button','soft-btn','Use default');change.type='button';reset.type='button';
 change.addEventListener('click',async()=>{
  let res;try{res=await pickIconResult('the Start button',false)}catch(err){notify(err?.message||'Could not use that image');return}
  if(!res)return;
  const url=res.icon||res.iconCache||res.iconLink;
  if(!url||url.length>400000){notify('That image is too large for the Start button');return}
  settings.startIcon=url;saveSettings();settingsContent('taskbar');notify('Start button icon updated');
 });
 reset.addEventListener('click',()=>{settings.startIcon='';saveSettings();settingsContent('taskbar')});
 right.append(change,reset);lw.append(prev,left);row.append(lw,right);g.append(row);p.append(g);
}

try{applyStartIcon()}catch{}

// ===== NovaWindow: lets apps open their own Nova windows =====
const appWindows=new Map(),winAsking=new Map(),WIN_LIMIT=Infinity;let winSeq=0;
function winFrames(appId){
 const out=[],m=windows['app:'+appId];
 if(m)out.push({id:'main',frame:m.querySelector('iframe.custom-app-frame')});
 for(const r of appWindows.values())if(r.appId===appId)out.push({id:r.id,frame:r.frame});
 return out;
}
function winRec(app,id){
 if(id===undefined||id===null||id==='main'){const el=windows['app:'+app.id];return el?{id:'main',el,main:true}:null}
 const r=appWindows.get(String(id));return r&&r.appId===app.id?r:null;
}
function winSend(appId,targetId,payload){
 const t=winFrames(appId).find(x=>x.id===targetId);
 if(!t||!t.frame||!t.frame.contentWindow)return false;
 try{t.frame.contentWindow.postMessage(Object.assign({channel:APP_STORAGE_CHANNEL,type:'event'},payload),'*');return true}catch{return false}
}
function winBroadcast(appId,payload,exceptId){for(const x of winFrames(appId))if(x.id!==exceptId)winSend(appId,x.id,payload)}
function winTitleSet(el,title){const t=el.querySelector('.window-title');for(const n of [...t.childNodes])if(n.nodeType===3)n.remove();t.append(document.createTextNode(title))}
function winTitleGet(el){const t=el.querySelector('.window-title');return [...t.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('')}
function winDestroy(id,silent){
 const r=appWindows.get(id);if(!r)return;
 appWindows.delete(id);delete windows['win:'+id];r.el.remove();updateFullscreenState();updateRunning();
 if(!silent)winBroadcast(r.appId,{name:'closed',id});
}
function closeChildWindows(appId){for(const r of [...appWindows.values()])if(r.appId===appId)winDestroy(r.id,true)}
async function winEnsurePermission(app){
 if(app.sandboxed===false){app.windowPermission='granted';return}
 if(app.windowPermission==='granted')return;
 if(app.windowPermission==='denied')throw new Error('Opening windows is blocked for this app. Set "window-access": "allowed" in its app.json to enable it.');
 let ask=winAsking.get(app.id);
 if(!ask){ask=novaConfirm('Allow “'+app.name+'” to open its own windows?',{title:'Window permission',icon:'question',okText:'Allow'}).finally(()=>winAsking.delete(app.id));winAsking.set(app.id,ask)}
 const allowed=await ask;
 if(app.windowPermission!=='granted'&&app.windowPermission!=='denied'){app.windowPermission=allowed?'granted':'denied';saveStore()}
 if(app.windowPermission!=='granted')throw new Error('Window access was denied.');
}
async function winOpen(app,o){
 o=o&&typeof o==='object'?o:{};
 await winEnsurePermission(app);
 const mine=[...appWindows.values()].filter(r=>r.appId===app.id);
 const title=typeof o.title==='string'&&o.title.trim()?o.title.trim().slice(0,80):app.name;
 let html=null,url=null;
 if(typeof o.html==='string'){if(o.html.length>2*1024*1024)throw new Error('Window HTML is too large (2 MB max).');html=o.html}
 else if(typeof o.path==='string'){
  await fsAuthorize(app,'readFile',[o.path]);
  const e=fsLookup(await allEntries(),fsParts(o.path));
  if(!e||e.type!=='file')throw new Error('File not found: '+o.path);
  if((e.size||0)>2*1024*1024)throw new Error('That file is too large (2 MB max).');
  html=await(e.blob||new Blob([])).text();
 }else if(typeof o.url==='string'){
  try{const u=new URL(o.url);if(u.protocol!=='http:'&&u.protocol!=='https:')throw 0;url=u.href}catch{throw new Error('url must start with http:// or https://')}
 }else throw new Error('Give the window content with html, path or url.');
 const num=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?Math.min(b,Math.max(a,v)):d;
 // Child windows may exceed the viewport. Dimensions are deliberately not clamped to screen size.
 const width=num(o.width,520,1,Number.MAX_VALUE),height=num(o.height,380,1,Number.MAX_VALUE);
 const left=num(o.x,100+30*mine.length,-Number.MAX_VALUE,Number.MAX_VALUE),top=num(o.y,70+26*mine.length,-Number.MAX_VALUE,Number.MAX_VALUE);
 const id='w'+(++winSeq).toString(36)+Math.random().toString(36).slice(2,6);
 const w=document.createElement('div');
 w.className='window';w.id='appwin-'+id;w.dataset.window='win:'+id;w.dataset.custom='1';w.dataset.child='1';w.dataset.appId=app.id;w.dataset.winId=id;
 w.style.width=width+'px';w.style.height=height+'px';w.style.minWidth='0';w.style.minHeight='0';w.style.left=left+'px';w.style.top=top+'px';
 w.innerHTML='<div class="titlebar"><div class="window-title"></div><div class="window-controls"><button class="win-control minimize"><span class="material-symbols-rounded" style="font-size:18px">remove</span></button><button class="win-control maximize"><span class="material-symbols-rounded" style="font-size:16px">crop_square</span></button><button class="win-control close"><span class="material-symbols-rounded" style="font-size:18px">close</span></button></div></div><iframe class="custom-app-frame"></iframe>';
 const frame=w.querySelector('iframe.custom-app-frame');frame.setAttribute('sandbox',APP_SANDBOX_FLAGS);
 const tt=w.querySelector('.window-title');tt.textContent=title;
 const ic=document.createElement('img');ic.className='title-app-icon';ic.alt='';ic.src=appIconUrl(app);tt.prepend(ic);
 w.querySelector('.minimize').style.display='none';
 document.body.append(w);setupWindow(w);windows['win:'+id]=w;
 appWindows.set(id,{id,appId:app.id,el:w,frame});
 w.querySelector('.close').addEventListener('click',()=>winDestroy(id));
 if(html!==null)frame.srcdoc=injectNovaStorageBridge(html);else frame.src=url;
 w.classList.add('open');w.style.zIndex=++topZ;updateFullscreenState();
 return id;
}
async function winApiRequest(app,op,args,fromWin){
 const cur=(fromWin&&fromWin.dataset.winId)||'main';
 switch(op){
  case 'current':return cur;
  case 'open':return winOpen(app,args[0]);
  case 'list':{
   const out=[],m=windows['app:'+app.id];
   if(m)out.push({id:'main',title:winTitleGet(m),main:true,current:cur==='main'});
   for(const r of appWindows.values())if(r.appId===app.id)out.push({id:r.id,title:winTitleGet(r.el),main:false,current:cur===r.id});
   return out;
  }
  case 'close':{
   const r=winRec(app,args[0]===undefined?cur:args[0]);if(!r)return false;
   if(r.main)closeApp(r.el);else winDestroy(r.id);
   return true;
  }
  case 'setTitle':{
   const r=winRec(app,args[0]===undefined?cur:args[0]);if(!r)throw new Error('No such window.');
   if(typeof args[1]!=='string')throw new Error('The title must be text.');
   winTitleSet(r.el,args[1].trim().slice(0,80)||app.name);return true;
  }
  case 'focus':{
   const r=winRec(app,args[0]===undefined?cur:args[0]);if(!r)return false;
   r.el.classList.add('open');r.el.style.zIndex=++topZ;updateFullscreenState();return true;
  }
  case 'resize':{
   const r=winRec(app,args[0]===undefined?cur:args[0]);if(!r)throw new Error('No such window.');
   const width=Number(args[1]),height=Number(args[2]);
   if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1)throw new Error('Window width and height must be positive finite numbers.');
   r.el.style.minWidth='0';r.el.style.minHeight='0';r.el.style.width=width+'px';r.el.style.height=height+'px';return true;
  }
  case 'move':{
   const r=winRec(app,args[0]===undefined?cur:args[0]);if(!r)throw new Error('No such window.');
   const x=Number(args[1]),y=Number(args[2]);
   if(!Number.isFinite(x)||!Number.isFinite(y))throw new Error('Window coordinates must be finite numbers.');
   r.el.style.left=x+'px';r.el.style.top=y+'px';return true;
  }
  case 'maximize':{
   const r=winRec(app,args[0]===undefined?cur:args[0]);if(!r)return false;
   r.el.classList.add('maximized');updateFullscreenState();return true;
  }
  case 'minimize':{
   const r=winRec(app,args[0]===undefined?cur:args[0]);if(!r)return false;
   r.el.classList.remove('open');updateFullscreenState();return true;
  }
  case 'send':{
   const r=winRec(app,args[0]);if(!r)throw new Error('No such window: '+args[0]);
   return winSend(app.id,r.id,{name:'message',from:cur,data:args[1]});
  }
 }
 throw new Error('Unknown NovaWindow function: '+op);
}

// ===== Terminal: read, write, list and edit everything in Nova's file system =====
const termOut=$('#termOut'),termIn=$('#termInput'),termPrompt=$('#termPrompt');
const term={cwd:'/',hist:[],hi:0,greeted:false};
const fsT=(op,...args)=>fsSerial(async()=>{fsTrusted=true;try{return await fsOps[op](...args)}finally{fsTrusted=false}});
function tPrint(text,cls){const d=document.createElement('div');if(cls)d.className=cls;d.textContent=text;termOut.append(d);termOut.scrollTop=termOut.scrollHeight;return d}
function tPromptUpdate(){termPrompt.textContent='nova:'+term.cwd+'$'}
function tResolve(p){
 if(p===undefined||p==='')return term.cwd;
 const s=String(p).replace(/\\/g,'/');
 return '/'+fsParts(s.startsWith('/')?s:term.cwd.replace(/\/$/,'')+'/'+s).join('/');
}
function tParse(line){const out=[],re=/"([^"]*)"|'([^']*)'|(\S+)/g;let m;while((m=re.exec(line)))out.push(m[1]!==undefined?m[1]:m[2]!==undefined?m[2]:m[3]);return out}
const tNl=s=>s.replace(/\\n/g,'\n').replace(/\\t/g,'\t');
function tValue(text){try{return JSON.parse(text)}catch{return text}}
function tSplitPath(key){return String(key).split('.').filter(k=>k!=='')}
function tSetPath(obj,keys,value){
 let cur=obj;
 for(let i=0;i<keys.length-1;i++){
  const k=keys[i],next=keys[i+1];
  if(cur[k]===null||typeof cur[k]!=='object')cur[k]=/^\d+$/.test(next)?[]:{};
  cur=cur[k];
 }
 cur[keys[keys.length-1]]=value;
}
function tGetPath(obj,keys){let cur=obj;for(const k of keys){if(cur===null||typeof cur!=='object'||!(k in cur))return undefined;cur=cur[k]}return cur}
const tShort=v=>{const s=typeof v==='string'?JSON.stringify(v):JSON.stringify(v,null,2);return s.length>1500?s.slice(0,1500)+'… ('+s.length+' characters)':s};
const TERM_HELP=[
 ['help','show this list'],['pwd','print the current folder'],['cd <folder>','change folder  (cd / goes to the top)'],
 ['ls [folder] [-l]','list a folder  (-l shows sizes and dates)'],['tree [folder]','list a folder and everything inside it'],
 ['cat <file>','print a text file'],['write <file> <text>','replace a file\'s text (creates it if missing; \\n = new line)'],
 ['append <file> <text>','add text to the end of a file'],
 ['json-read <file> [key.path]','print a JSON file, or one value inside it'],
 ['json-write <file> <key.path> <value>','change any value in a JSON file  (e.g. json-write /system/settings.json theme dark)'],
 ['new file <path> [text]','make a new file (and any missing folders)'],['new folder <path>','make a new folder (and any missing folders)'],
 ['touch / mkdir <path>','shortcuts for new file / new folder'],['rm <path> [-r]','delete a file or folder (-r for folders with things inside)'],
 ['mv <from> <to>','move or rename'],['cp <from> <to>','copy a file or folder'],['open <path>','open a file or folder in its app'],
 ['echo <text>','print text'],['history','show earlier commands'],['clear','clear the screen'],['lock','lock the screen'],['whoami','show your name'],
 ['b64enc <text>','encode text to base64'],['b64dec <base64>','decode base64 to text'],['base64 <text>','alias for b64enc'],['b64encode <text>','alias for b64enc']
];
const termCmds={
 help(){for(const[c,d]of TERM_HELP)tPrint('  '+c.padEnd(38)+d)},
 pwd(){tPrint(term.cwd)},
 echo(a){tPrint(a.join(' '))},
 clear(){termOut.replaceChildren()},
 history(){term.hist.forEach((h,i)=>tPrint('  '+(i+1)+'  '+h))},
 async cd(a){
  const p=tResolve(a[0]),st=await fsT('stat',p);
  if(!st)throw new Error('No such folder: '+p);
  if(st.type!=='folder')throw new Error(p+' is a file, not a folder');
  term.cwd=p;tPromptUpdate();
 },
 async ls(a){
  const long=a.includes('-l'),paths=a.filter(x=>x!=='-l'),p=tResolve(paths[0]);
  const st=await fsT('stat',p);if(!st)throw new Error('No such file or folder: '+p);
  if(st.type!=='folder'){tPrint(st.name);return}
  const list=await fsT('readDir',p);
  if(!list.length){tPrint('(empty)','term-dim');return}
  if(long){for(const e of list)tPrint((e.type==='folder'?'d ':'- ')+String(e.type==='folder'?'':e.size).padStart(9)+'  '+new Date(e.modified||e.created||0).toLocaleString()+'  '+e.name+(e.type==='folder'?'/':''),e.type==='folder'?'term-dir':'');return}
  const row=document.createElement('div');
  for(const e of list){const s=document.createElement('span');s.textContent=e.name+(e.type==='folder'?'/':'');if(e.type==='folder')s.className='term-dir';row.append(s,'   ')}
  termOut.append(row);
 },
 async tree(a){
  const root=tResolve(a[0]);let count=0;
  tPrint(root);
  async function walk(p,prefix,depth){
   if(depth>8||count>300)return;
   const list=await fsT('readDir',p);
   for(let i=0;i<list.length;i++){
    const e=list[i],last=i===list.length-1;
    if(++count>300){tPrint(prefix+'… (more not shown)','term-dim');return}
    tPrint(prefix+(last?'└─ ':'├─ ')+e.name+(e.type==='folder'?'/':''),e.type==='folder'?'term-dir':'');
    if(e.type==='folder')await walk(e.path,prefix+(last?'   ':'│  '),depth+1);
   }
  }
  const st=await fsT('stat',root);if(!st)throw new Error('No such folder: '+root);
  if(st.type==='folder')await walk(root,'',0);
 },
 async cat(a){
  if(!a[0])throw new Error('usage: cat <file>');
  const text=await fsT('readFile',tResolve(a[0]),'text');
  tPrint(text===''?'(empty file)':text,text===''?'term-dim':'');
 },
 async write(a){
  if(a.length<1)throw new Error('usage: write <file> <text>');
  const p=tResolve(a[0]),r=await fsT('writeFile',p,tNl(a.slice(1).join(' ')));
  tPrint('wrote '+r.size+' bytes to '+r.path,'term-dim');
 },
 async append(a){
  if(a.length<2)throw new Error('usage: append <file> <text>');
  const p=tResolve(a[0]),r=await fsT('writeFile',p,tNl(a.slice(1).join(' ')),{append:true});
  tPrint('appended to '+r.path+' ('+r.size+' bytes total)','term-dim');
 },
 async 'json-read'(a){
  if(!a[0])throw new Error('usage: json-read <file> [key.path]');
  const obj=await fsT('readFile',tResolve(a[0]),'json');
  if(a[1]===undefined){tPrint(tShort(obj));return}
  const v=tGetPath(obj,tSplitPath(a[1]));
  if(v===undefined)throw new Error('no value at "'+a[1]+'"');
  tPrint(tShort(v));
 },
 async 'json-write'(a){
  if(a.length<3)throw new Error('usage: json-write <file> <key.path> <value>');
  const p=tResolve(a[0]),keys=tSplitPath(a[1]);
  if(!keys.length)throw new Error('give the key to change, like theme or colors.accent');
  let obj;
  if(await fsT('exists',p))obj=await fsT('readFile',p,'json');else obj={};
  if(obj===null||typeof obj!=='object')throw new Error('that JSON file is not an object or array');
  const value=tValue(a.slice(2).join(' '));
  tSetPath(obj,keys,value);
  await fsT('writeFile',p,JSON.stringify(obj,null,2)+'\n');
  tPrint(a[1]+' = '+tShort(value),'term-dim');
 },
 async new(a){
  const kind=(a[0]||'').toLowerCase();
  if(kind==='folder'||kind==='dir'||kind==='directory')return termCmds.mkdir(a.slice(1));
  if(kind==='file')return termCmds.touch(a.slice(1));
  throw new Error('usage: new file <path> [text]   or   new folder <path>');
 },
 async mkdir(a){
  if(!a[0])throw new Error('usage: mkdir <path>');
  const r=await fsT('mkdir',tResolve(a[0]));
  tPrint((r.created?'created folder ':'folder already exists: ')+r.path,'term-dim');
 },
 async touch(a){
  if(!a[0])throw new Error('usage: touch <path>');
  const p=tResolve(a[0]);
  if(await fsT('exists',p))throw new Error('already exists: '+p);
  const r=await fsT('writeFile',p,tNl(a.slice(1).join(' ')));
  tPrint('created file '+r.path,'term-dim');
 },
 async rm(a){
  const rec=a.includes('-r')||a.includes('-rf'),paths=a.filter(x=>!x.startsWith('-'));
  if(!paths.length)throw new Error('usage: rm <path> [-r]');
  for(const x of paths){const p=tResolve(x);tPrint((await fsT('remove',p,{recursive:rec}))?'deleted '+p:'not found: '+p,'term-dim')}
 },
 async mv(a){if(a.length<2)throw new Error('usage: mv <from> <to>');const r=await fsT('rename',tResolve(a[0]),tResolve(a[1]));tPrint('moved to '+r.path,'term-dim')},
 async cp(a){if(a.length<2)throw new Error('usage: cp <from> <to>');const r=await fsT('copy',tResolve(a[0]),tResolve(a[1]));tPrint('copied to '+r.path,'term-dim')},
 async open(a){
  if(!a[0])throw new Error('usage: open <path>');
  const p=tResolve(a[0]),e=fsLookup(await allEntries(),fsParts(p));
  if(!e)throw new Error('No such file or folder: '+p);
  await openFile(e);if(e.type==='folder')openApp('files');
 }
};
termCmds.lock=()=>lockShow('manual');termCmds.whoami=()=>tPrint((settings.userName||'').trim()||'User');termCmds.dir=termCmds.ls;termCmds.type=termCmds.cat;termCmds.del=termCmds.rm;termCmds.move=termCmds.mv;termCmds.copy=termCmds.cp;termCmds.cls=termCmds.clear;
termCmds.b64enc=function(a){if(!a.length)throw new Error('usage: b64enc <text>');const text=tNl(a.join(' '));try{tPrint(btoa(unescape(encodeURIComponent(text))))}catch(e){throw new Error('could not encode: '+(e.message||e))}};
termCmds.b64dec=function(a){if(!a.length)throw new Error('usage: b64dec <base64>');const raw=a.join(' ').replace(/\s/g,'');if(!raw)throw new Error('usage: b64dec <base64>');try{tPrint(decodeURIComponent(escape(atob(raw))))}catch(e){throw new Error('invalid base64 input')}};
termCmds.base64=termCmds.b64enc;termCmds.b64encode=termCmds.b64enc;termCmds.b64decode=termCmds.b64dec;
async function termRun(line){
 const a=tParse(line);if(!a.length)return;
 const name=a.shift().toLowerCase(),fn=Object.prototype.hasOwnProperty.call(termCmds,name)?termCmds[name]:null;
 if(!fn){tPrint('unknown command: '+name+'   (type help)','term-err');return}
 try{await fn(a)}catch(err){tPrint('error: '+(err&&err.message||err),'term-err')}
 clearTimeout(fsRefreshTimer);fsRefreshTimer=setTimeout(()=>{fsRefreshExplorer().catch(()=>{})},80);
}
async function termComplete(){
 const v=termIn.value,m=v.match(/(^|\s)("?)([^\s"]*)$/);if(!m||!v.includes(' '))return;
 const word=m[3],slash=word.lastIndexOf('/'),dirPart=slash>=0?word.slice(0,slash+1):'',prefix=word.slice(slash+1).toLowerCase();
 try{
  const list=await fsT('readDir',tResolve(dirPart||'.'));
  const hits=list.filter(e=>e.name.toLowerCase().startsWith(prefix));
  if(!hits.length)return;
  let common=hits[0].name;for(const h of hits)while(!h.name.toLowerCase().startsWith(common.toLowerCase()))common=common.slice(0,-1);
  const one=hits.length===1?hits[0]:null,done=dirPart+common+(one&&one.type==='folder'?'/':'');
  const needsQuote=/\s/.test(done);
  termIn.value=v.slice(0,v.length-m[0].length+m[1].length)+(needsQuote?'"':'')+done;
  if(!one&&hits.length>1)tPrint(hits.map(h=>h.name+(h.type==='folder'?'/':'')).join('   '),'term-dim');
 }catch{}
}
termIn.addEventListener('keydown',e=>{
 if(e.key==='Enter'){
  e.preventDefault();const line=termIn.value;termIn.value='';
  const row=document.createElement('div'),pr=document.createElement('span');pr.className='term-prompt';pr.textContent=termPrompt.textContent+' ';row.append(pr,line);termOut.append(row);
  if(line.trim()&&term.hist[term.hist.length-1]!==line)term.hist.push(line);
  term.hi=term.hist.length;termRun(line);
 }else if(e.key==='ArrowUp'){e.preventDefault();if(term.hi>0){term.hi--;termIn.value=term.hist[term.hi]}}
 else if(e.key==='ArrowDown'){e.preventDefault();if(term.hi<term.hist.length-1){term.hi++;termIn.value=term.hist[term.hi]}else{term.hi=term.hist.length;termIn.value=''}}
 else if(e.key==='Tab'){e.preventDefault();termComplete()}
 else if(e.key==='l'&&e.ctrlKey){e.preventDefault();termCmds.clear()}
});
$('#termBody').addEventListener('pointerdown',e=>{if(!window.getSelection||String(window.getSelection())==='')setTimeout(()=>termIn.focus(),0)});
function termOpened(){
 tPromptUpdate();
 if(!term.greeted){term.greeted=true;tPrint('Nova Terminal — type help to see what you can do.','term-dim');tPrint('Settings live in /system/settings.json, installed apps in /Program Files/novaos/.','term-dim')}
 setTimeout(()=>termIn.focus(),50);
}
tPromptUpdate();

// ===== Task Finder: shows open apps and RAM usage =====
const tfList=$('#tfList'),tfSummary=$('#tfSummary'),tfStatusEl=$('#tfStatus');
let tfAutoTimer=null;
function tfEstimateWindowRAM(w){
 let bytes=0;
 try{
  const frame=w.querySelector('iframe.custom-app-frame');
  if(frame&&frame.srcdoc)bytes+=frame.srcdoc.length*2;
  else if(frame&&frame.src&&frame.contentWindow){
   try{bytes+=frame.contentWindow.document.documentElement.outerHTML.length*2}catch{}
  }
  const html=w.innerHTML;bytes+=html?html.length*2:0;
 }catch{}
 if(bytes===0)bytes=2048;
 return bytes;
}
function tfFormatBytes(n){
 if(n<1024)return n+' B';
 if(n<1048576)return(n/1024).toFixed(1)+' KB';
 if(n<1073741824)return(n/1048576).toFixed(2)+' MB';
 return(n/1073741824).toFixed(2)+' GB';
}
function tfGetTotalRAM(){
 let total=0;
 try{
  if(performance.memory){
   total=performance.memory.usedJSHeapSize||0;
  }
 }catch{}
 if(total===0){
  for(const[name,w]of Object.entries(windows)){
   if(w&&w.classList.contains('open'))total+=tfEstimateWindowRAM(w);
  }
  total+=2*1024*1024;
 }
 return total;
}
function tfGetAppLabel(name){
 if(name.startsWith('app:')){
  const app=storeData.apps.find(a=>'app:'+a.id===name);
  return app?app.name:'Custom App';
 }
 if(name.startsWith('html:')){
  const app=htmlApps.get(name.slice(5));
  return app?app.name:'HTML App';
 }
 return nativeAppLabels[name]||nativeTaskbarNames[name]||name;
}
function tfGetAppIcon(name){
 if(name.startsWith('app:')){
  const app=storeData.apps.find(a=>'app:'+a.id===name);
  return app?appIconUrl(app):iconData('custom');
 }
 if(name.startsWith('html:')){
  const app=htmlApps.get(name.slice(5));
  return app?(app.icon||iconData('html')):iconData('html');
 }
 return iconData(name);
}
function tfRefresh(){
 if(!windows.taskfinder||!windows.taskfinder.classList.contains('open'))return;
 const openApps=[];
 for(const[name,w]of Object.entries(windows)){
  if(!w||!w.classList.contains('open'))continue;
  if(name.startsWith('win:'))continue;
  const ram=tfEstimateWindowRAM(w);
  openApps.push({name,label:tfGetAppLabel(name),icon:tfGetAppIcon(name),ram,w});
 }
 openApps.sort((a,b)=>b.ram-a.ram);
 tfList.replaceChildren();
 if(!openApps.length){
  const e=document.createElement('div');e.className='muted';e.style.cssText='text-align:center;padding:40px 20px;font-size:14px';
  e.textContent='No apps are currently open.';tfList.append(e);
 }else{
  const maxRam=Math.max(...openApps.map(a=>a.ram),1);
  for(const app of openApps){
   const item=document.createElement('div');item.className='tf-item';item.style.cssText='display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;margin-bottom:8px;cursor:pointer';
   const img=document.createElement('img');img.alt='';img.src=app.icon;img.style.cssText='width:28px;height:28px;flex:none;border-radius:6px;object-fit:contain';
   const info=document.createElement('div');info.style.cssText='flex:1;min-width:0';
   const nm=document.createElement('div');nm.className='tf-name';nm.textContent=app.label;nm.style.cssText='font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
   const sub=document.createElement('div');sub.className='tf-sub';sub.textContent=tfFormatBytes(app.ram);sub.style.cssText='font-size:11.5px;margin-top:2px';
   info.append(nm,sub);
   const barWrap=document.createElement('div');barWrap.style.cssText='flex:0 0 80px;height:6px;border-radius:99px;overflow:hidden';
   const barTrack=document.createElement('div');barTrack.className='tf-bar-track';barTrack.style.cssText='width:100%;height:100%';
   const bar=document.createElement('div');bar.style.cssText='height:100%;background:var(--accent,#6378e9);border-radius:99px;width:'+Math.round(app.ram/maxRam*100)+'%;transition:width .3s';
   barTrack.append(bar);barWrap.append(barTrack);
   const closeBtn=document.createElement('button');closeBtn.className='tf-close-btn';closeBtn.textContent='×';
   closeBtn.addEventListener('click',e=>{e.stopPropagation();closeApp(app.w)});
   item.append(img,info,barWrap,closeBtn);
   item.addEventListener('click',()=>{app.w.style.zIndex=++topZ;updateRunning()});
   tfList.append(item);
  }
 }
 const total=tfGetTotalRAM();
 const limit=performance.memory?(performance.memory.jsHeapSizeLimit||0):0;
 let html='<div style="display:flex;justify-content:space-between;align-items:center"><span><strong style="font-size:15px">'+tfFormatBytes(total)+'</strong> <span class="muted">used by Nova OS</span></span>';
 if(limit>0)html+='<span class="muted">'+tfFormatBytes(total)+' / '+tfFormatBytes(limit)+'</span>';
 html+='</div>';
 const pct=limit>0?Math.round(total/limit*100):0;
 if(limit>0){
  html+='<div class="tf-bar-track" style="margin-top:8px;height:8px;border-radius:99px;overflow:hidden"><div style="height:100%;width:'+pct+'%;background:'+(pct>80?'#e34e5b':'var(--accent,#6378e9)')+';border-radius:99px;transition:width .3s"></div></div>';
 }
 html+='<div class="muted" style="margin-top:6px;font-size:11px">'+openApps.length+' app'+(openApps.length===1?'':'s')+' open · Browser memory API'+(performance.memory?'':' not')+' available</div>';
 tfSummary.innerHTML=html;
 tfStatusEl.textContent='Updated '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'});
}
function tfStartAuto(){if(tfAutoTimer)return;tfAutoTimer=setInterval(()=>{if(windows.taskfinder&&windows.taskfinder.classList.contains('open')&&!document.hidden)tfRefresh()},2000)}
function tfStopAuto(){if(tfAutoTimer){clearInterval(tfAutoTimer);tfAutoTimer=null}}
$('#tfRefresh').addEventListener('click',tfRefresh);
if(windows.taskfinder){
 windows.taskfinder.querySelector('.close').addEventListener('click',tfStopAuto);
 windows.taskfinder.querySelector('.minimize').addEventListener('click',tfStopAuto);
}
tfStartAuto();

// ===== Taskbar behaviour: running indicators, show desktop, click to minimize =====
// Cache the taskbar button list so we don't querySelectorAll on every focus change
let _tbBtnCache=null;
function getTbBtns(){if(!_tbBtnCache||_tbBtnCache.length!==document.querySelectorAll('#taskbar .tb-btn[data-open]').length)_tbBtnCache=document.querySelectorAll('#taskbar .tb-btn[data-open]');return _tbBtnCache}
let _updateRunningScheduled=false;
function updateRunning(){
 if(_updateRunningScheduled)return;
 _updateRunningScheduled=true;
 raf(()=>{
  _updateRunningScheduled=false;
  let top=null,topZ=-1;
  for(const w of Object.values(windows)){
   if(!w||!w.classList.contains('open'))continue;
   const z=parseInt(w.style.zIndex||'0',10)||0;
   if(z>=topZ){topZ=z;top=w.dataset.window}
  }
  for(const b of getTbBtns()){
   const w=windows[b.dataset.open],open=!!(w&&w.classList.contains('open'));
   b.classList.toggle('running',open);
   b.classList.toggle('active',open&&b.dataset.open===top);
  }
 });
}
{
 const center=document.querySelector('#taskbar .taskbar-center');
 center.addEventListener('click',e=>{
  if(e.defaultPrevented)return;
  const b=e.target.closest('.tb-btn[data-open]');if(!b)return;
  const w=windows[b.dataset.open];if(!w||!w.classList.contains('open'))return;
  const z=parseInt(w.style.zIndex||'0',10)||0;
  for(const o of Object.values(windows))if(o!==w&&o.classList.contains('open')&&(parseInt(o.style.zIndex||'0',10)||0)>z)return;
  e.stopPropagation();minimizeWindow(w);   // already in front: minimize
 },true);
 const sd=document.getElementById('showDesktop');
 if(sd)sd.addEventListener('click',()=>{for(const w of Object.values(windows))if(w&&w.classList.contains('open'))minimizeWindow(w);startMenu.classList.remove('open');startBtn.classList.remove('active');updateFullscreenState();updateRunning()});
}
// ===== macOS-style dock magnification (taskbar + dock mode) =====
(()=>{
 const bar=document.getElementById('taskbar');
 if(!bar)return;
 const center=bar.querySelector('.taskbar-center');
 if(!center)return;
 let raf=null,active=false,lastX=0;
 // Throttle pointermove to rAF; cache button rects per-frame
 function magnify(){
  raf=null;
  if(!active)return;
  const dock=bar.classList.contains('dock-mode');
  const maxScale=dock?1.55:1.3;
  const range=dock?100:55;
  const range2=range*range;
  const btns=center.querySelectorAll('.tb-btn');
  const clientX=lastX;
  for(const b of btns){
   const r=b.getBoundingClientRect();
   if(r.width===0){b.style.setProperty('--mag','1');continue}
   const cx=r.left+r.width/2;
   const dx=clientX-cx;
   const dist2=dx*dx;
   let scale=1;
   if(dist2<range2){
    const t=1-Math.sqrt(dist2)/range;
    scale=1+(maxScale-1)*(t*t*(3-2*t));
   }
   b.style.setProperty('--mag',scale.toFixed(3));
  }
 }
 function onMove(e){lastX=e.clientX;if(!active)active=true;if(!raf)raf=requestAnimationFrame(magnify)}
 function reset(){active=false;if(raf){cancelAnimationFrame(raf);raf=null}for(const b of center.querySelectorAll('.tb-btn'))b.style.setProperty('--mag','1')}
 center.addEventListener('pointermove',onMove,{passive:true});
 center.addEventListener('pointerenter',e=>{active=true;lastX=e.clientX;if(!raf)raf=requestAnimationFrame(magnify)},{passive:true});
 center.addEventListener('pointerleave',reset);
 center.addEventListener('pointercancel',reset);
// ===== System Tray: apps can run in the background and show a tray icon =====
// trayItems is declared early (near top of IIFE) so closeApp can access it
const trayContainer=document.getElementById('systemTray');
function trayAdd(opts){
 const item={
  id:opts.id||('tray-'+Date.now()+'-'+Math.random().toString(36).slice(2,6)),
  appId:opts.appId||null,
  window:opts.window||null,
  icon:opts.icon||iconData('custom'),
  title:opts.title||'App',
  badge:opts.badge||'',
  keepRunning:opts.keepRunning!==false,
  onClick:opts.onClick||null,
  menu:opts.menu||null,
  _hidden:false,
  _el:null
 };
 trayItems.push(item);
 trayRenderItem(item);
 return item.id;
}
function trayRemove(id){
 const idx=trayItems.findIndex(t=>t.id===id);
 if(idx<0)return;
 const item=trayItems[idx];
 if(item._el)item._el.remove();
 trayItems.splice(idx,1);
}
function trayUpdateItem(item){
 if(!item._el)return;
 const img=item._el.querySelector('img');
 if(img&&item.icon)img.src=item.icon;
 item._el.title=item.title||'';
 const badge=item._el.querySelector('.tray-badge');
 if(item.badge){
  if(badge)badge.textContent=item.badge;
  else{const b=document.createElement('span');b.className='tray-badge';b.textContent=item.badge;item._el.append(b)}
 }else if(badge)badge.remove();
}
function trayRenderItem(item){
 const btn=document.createElement('button');
 btn.className='tray-item';
 btn.title=item.title||'';
 const img=document.createElement('img');
 img.alt='';img.src=item.icon;
 btn.append(img);
 if(item.badge){const b=document.createElement('span');b.className='tray-badge';b.textContent=item.badge;btn.append(b)}
 btn.addEventListener('click',e=>{
  e.stopPropagation();
  if(item.menu&&item.menu.length){
   // Toggle context menu
   const existing=btn.querySelector('.tray-menu');
   if(existing){existing.remove();return}
   const menu=document.createElement('div');
   menu.className='tray-menu open';
   const title=document.createElement('div');
   title.className='tray-menu-title';
   title.textContent=item.title||'App';
   menu.append(title);
   for(const opt of item.menu){
    const b=document.createElement('button');
    b.textContent=opt.label;
    b.addEventListener('click',ev=>{ev.stopPropagation();menu.remove();if(opt.onClick)opt.onClick()});
    menu.append(b);
   }
   // Add "Exit" option
   const exit=document.createElement('button');
   exit.textContent='Exit';
   exit.style.color='#ff8888';
   exit.addEventListener('click',ev=>{ev.stopPropagation();menu.remove();trayRemove(item.id);if(item.window){const w=windows[item.window];if(w)closeApp(w)}else if(item.appId){for(const wn of Object.keys(windows)){if(wn==='app:'+item.appId){closeApp(windows[wn]);break}}}});
   menu.append(exit);
   btn.append(menu);
   // Close menu on outside click
   setTimeout(()=>{const h=()=>{menu.remove();document.removeEventListener('click',h)};document.addEventListener('click',h)},0);
  }else if(item.onClick){
   item.onClick(item);
  }else if(item.window){
   // Restore the window
   const w=windows[item.window];
   if(w){w.style.display='';w.classList.add('open');w.style.zIndex=++topZ;item._hidden=false;updateRunning()}
  }
 });
 // Close any open tray menu when clicking elsewhere
 document.addEventListener('click',()=>{const m=btn.querySelector('.tray-menu');if(m)m.remove()});
 item._el=btn;
 trayContainer.append(btn);
}
// Expose tray API to apps via NovaTray
window.NovaTray={add:trayAdd,remove:trayRemove,update:(id,opts)=>{const item=trayItems.find(t=>t.id===id);if(!item)return;Object.assign(item,opts);trayUpdateItem(item)}};
// Expose key functions for use outside the IIFE (BIOS menu, etc.)
window.__nova={
 openApp,windows,lockShow,resetThisOS,saveSettings,
 getSettings:()=>settings,setSettings:(v)=>{settings=v},
 getNovaBooted:()=>novaBooted,setNovaBooted:v=>{novaBooted=v},
 getBootCompleted:()=>typeof bootCompleted!=='undefined'?bootCompleted:null,
 setBootCompleted:v=>{if(typeof bootCompleted!=='undefined')bootCompleted=v},
 getTopZ:()=>topZ,setTopZ:v=>{topZ=v}
};
})();
// ===== Profile: name + picture (first-run setup, Settings > Profile, Start menu) =====
function applyProfile(){
 const name=(settings.userName||'').trim()||'User';
 const nm=document.getElementById('smUserName'),av=document.getElementById('smAvatar');
 if(nm)nm.textContent=name;
 if(av){
  const pic=settings.userPicture&&IMG_REF.test(settings.userPicture)?settings.userPicture:'';
  av.textContent=pic?'':(Array.from(name)[0]||'U').toUpperCase();
  av.style.backgroundImage=pic?'url("'+pic+'")':'';
  av.classList.toggle('has-pic',!!pic);
 }
}
async function pickProfilePicture(){
 let res;try{res=await pickIconResult('your profile picture',false)}catch(err){notify(err?.message||'Could not use that image');return undefined}
 if(!res)return undefined;
 const url=res.icon||res.iconCache||res.iconLink;
 if(!url||url.length>400000){notify('That image is too large for a profile picture');return undefined}
 return url;
}
const setupEl=document.getElementById('setupScreen');
let setupPic='';
function setupPaint(){
 const name=document.getElementById('setupName').value.trim();
 const ini=document.getElementById('setupInitial'),pic=document.getElementById('setupPic'),rm=document.getElementById('setupRemovePic');
 ini.textContent=setupPic?'':(Array.from(name)[0]||'?').toUpperCase();
 pic.hidden=!setupPic;if(setupPic)pic.src=setupPic;
 rm.hidden=!setupPic;
}
function showSetup(){
 setupPic='';
 document.getElementById('setupName').value='';document.getElementById('setupError').textContent='';document.getElementById('setupLogin').checked=false;document.getElementById('setupPwWrap').hidden=true;for(const id of ['setupPw','setupPw2','setupHint'])document.getElementById(id).value='';
 setupPaint();setupEl.hidden=false;
 setTimeout(()=>document.getElementById('setupName').focus(),60);
}
function maybeShowSetup(){if(!settings.setupDone)showSetup()}
async function setupChoosePic(){const url=await pickProfilePicture();if(url){setupPic=url;setupPaint()}}
document.getElementById('setupAvatar').addEventListener('click',setupChoosePic);
document.getElementById('setupPickPic').addEventListener('click',setupChoosePic);
document.getElementById('setupRemovePic').addEventListener('click',()=>{setupPic='';setupPaint()});
document.getElementById('setupName').addEventListener('input',()=>{document.getElementById('setupError').textContent='';setupPaint()});
async function setupFinish(){
 const err=document.getElementById('setupError'),name=document.getElementById('setupName').value.trim();
 if(!name){err.textContent='Please enter your name.';document.getElementById('setupName').focus();return}
 const wantLogin=document.getElementById('setupLogin').checked,pw=document.getElementById('setupPw').value,pw2=document.getElementById('setupPw2').value;
 if(wantLogin&&pw){
  if(pw.length<4){err.textContent='Use at least 4 characters for the password.';return}
  if(pw!==pw2){err.textContent='The passwords do not match.';return}
  try{await lockSetPassword(pw,document.getElementById('setupHint').value)}catch(e){err.textContent=e.message||'Could not set the password.';return}
 }
 settings.userName=name.slice(0,40);settings.userPicture=setupPic;settings.setupDone=true;settings.loginScreen=wantLogin;
 saveSettings();setupEl.hidden=true;
 notify('Welcome, '+settings.userName+'!');
}
document.getElementById('setupLogin').addEventListener('change',e=>{document.getElementById('setupPwWrap').hidden=!e.target.checked});
document.getElementById('setupGo').addEventListener('click',setupFinish);
document.getElementById('setupName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();setupFinish()}});
function renderProfilePanel(p){
 const mk=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n};
 p.innerHTML='';
 p.append(mk('h2','','Profile'),mk('div','muted','Your name and picture are shown in the Start menu.'));
 const g=mk('div','setting-group'),row=mk('div','pf-row'),av=mk('div','pf-avatar'),f=mk('div','pf-fields');
 const paint=()=>{
  const name=(settings.userName||'').trim()||'User',pic=settings.userPicture&&IMG_REF.test(settings.userPicture)?settings.userPicture:'';
  av.textContent=pic?'':(Array.from(name)[0]||'U').toUpperCase();av.style.backgroundImage=pic?'url("'+pic+'")':'';av.classList.toggle('has-pic',!!pic);
 };
 const lbl=mk('label','setup-label','Name'),inp=mk('input');inp.maxLength=40;inp.value=settings.userName||'';inp.placeholder='Your name';
 inp.addEventListener('change',()=>{const v=inp.value.trim();if(!v){inp.value=settings.userName||'';return}settings.userName=v.slice(0,40);saveSettings();paint()});
 const actions=mk('div','cs-actions'),change=mk('button','soft-btn','Change picture…'),remove=mk('button','soft-btn','Remove picture');
 change.type='button';remove.type='button';
 change.addEventListener('click',async()=>{const url=await pickProfilePicture();if(url){settings.userPicture=url;saveSettings();paint()}});
 remove.addEventListener('click',()=>{settings.userPicture='';saveSettings();paint()});
 actions.append(change,remove);f.append(lbl,inp,actions);row.append(av,f);g.append(row);p.append(g);paint();
}
document.getElementById('smUser').addEventListener('click',()=>{smClose();openApp('settings');const b=document.querySelector('[data-settings="account"]');if(b)b.click()});
// ===== Reset this OS =====
async function resetThisOS(skipConfirm){
 if(!skipConfirm&&!await novaConfirm('Reset this OS? Every file and folder, all installed apps and bookmarks (including the Nova Store folder), your profile and all settings will be permanently erased, and Nova OS setup will start again.',{title:'Reset this OS',icon:'warning',okText:'Reset everything',danger:true}))return;
 try{
  clearTimeout(sysWriteTimer);clearTimeout(appJsonTimer);clearTimeout(thTimer);
  for(const r of [...appWindows.values()])winDestroy(r.id,true);
  if(db){const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).clear();await txDone(tx)}
  for(const k of [settingsKey,STORE_KEY,'nova.desktopSeeded.v1','nova.lock.v1'])localStorage.removeItem(k);
  try{Object.keys(localStorage).filter(k=>/^nova/i.test(k)).forEach(k=>localStorage.removeItem(k))}catch{}
 }catch(err){console.error(err);notify('Could not fully reset: '+(err?.message||err));return}
 location.reload();
}
// ===== Shutdown: shows a black "powered off" screen =====
function shutdownNova(){
 // Hide everything and show a black screen with a power button to restart
 document.body.classList.add('locked');
 const off=document.createElement('div');
 off.id='novaShutdownScreen';
 off.style.cssText='position:fixed;inset:0;z-index:999999;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;color:#fff;font-family:"Segoe UI",system-ui,sans-serif;cursor:default';
 off.innerHTML='<div style="width:60px;height:60px;display:grid;place-items:center;opacity:.7"><svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"><path d="M12 4v8M7.5 7a7 7 0 1 0 9 0"/></svg></div><div style="font-size:16px;font-weight:500;opacity:.85">Nova OS has been shut down</div><button type="button" id="novaPowerOn" style="padding:12px 28px;border:1px solid rgba(255,255,255,.3);border-radius:999px;background:rgba(255,255,255,.08);color:#fff;font:inherit;font-size:14px;cursor:pointer;backdrop-filter:blur(10px)">Power on</button>';
 document.body.append(off);
 const btn=off.querySelector('#novaPowerOn');
 btn.addEventListener('click',()=>{off.remove();document.body.classList.remove('locked');location.reload()});
 btn.addEventListener('mouseenter',()=>btn.style.background='rgba(255,255,255,.18)');
 btn.addEventListener('mouseleave',()=>btn.style.background='rgba(255,255,255,.08)');
}

// ===== BIOS-style Experiment Menu =====
// A no-animation BIOS-style menu that lets you edit anything in Nova OS temporarily.
// Opened by tapping Alt during the 1-second black boot window, or from Settings > System.
let biosOpen=false,biosOriginalHtml=null,biosOriginalCss=null;
function openBiosMenu(){
 if(biosOpen)return;
 biosOpen=true;
 // Save original state for "revert all" — we snapshot the document's HTML and all style/link tags
 biosOriginalHtml=document.documentElement.outerHTML;
 biosOriginalCss=[...document.querySelectorAll('style')].map(s=>s.cloneNode(true));
 const screen=$('#biosScreen');
 if(!screen)return;
 screen.hidden=false;
 screen.style.display='block';
 renderBiosMenu('main');
}
function closeBiosMenu(){
 biosOpen=false;
 const screen=$('#biosScreen');
 if(screen){screen.hidden=true;screen.innerHTML='';screen.style.display=''}
 // If we were in the boot flow, continue booting
 if(typeof window.__novaContinueBoot==='function'&&!novaBooted){
  window.__novaContinueBoot();
 }
}
function biosSetStatus(msg,cls){
 const s=document.querySelector('.bios-status');
 if(s){s.textContent=msg;s.className='bios-status'+(cls?' '+cls:'')}
}
function renderBiosMenu(tab){
 const screen=$('#biosScreen');
 if(!screen)return;
 const mk=(tag,cls,html)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(html!==undefined)n.innerHTML=html;return n};
 screen.innerHTML='';
 // Header
 const header=mk('div','bios-header');
 header.innerHTML='<span class="bios-title">NOVA OS — EXPERIMENT MENU</span><span class="bios-ver">v1.0 · BIOS Mode</span>';
 screen.append(header);
 // Tabs
 const tabs=mk('div','bios-tabs');
 const tabDefs=[['main','Main'],['css','Inject CSS'],['js','Run JavaScript'],['html','Edit HTML'],['settings','Settings'],['info','System Info']];
 tabDefs.forEach(([id,label])=>{
  const b=mk('button',id===tab?'active':'',label);
  b.onclick=()=>renderBiosMenu(id);
  tabs.append(b);
 });
 screen.append(tabs);
 // Body
 const body=mk('div','bios-body');
 screen.append(body);
 // Status bar
 const statusBar=mk('div','bios-status','Ready.');
 screen.append(statusBar);
 // Footer with action buttons
 const footer=mk('div','bios-status');
 footer.style.cssText='display:flex;gap:8px;justify-content:flex-end;border-top:0;padding-top:0';
 const closeBtn=mk('button','bios-btn primary','Save & Exit');
 closeBtn.onclick=()=>{biosSetStatus('Saving changes…','ok');closeBiosMenu()};
 const revertBtn=mk('button','bios-btn danger','Revert ALL Changes');
 revertBtn.onclick=()=>{if(confirm('Revert ALL temporary changes? This will reload Nova OS.'))location.reload()};
 footer.append(revertBtn,closeBtn);
 screen.append(footer);

 if(tab==='main')renderBiosMain(body,mk);
 else if(tab==='css')renderBiosCss(body,mk);
 else if(tab==='js')renderBiosJs(body,mk);
 else if(tab==='html')renderBiosHtml(body,mk);
 else if(tab==='settings')renderBiosSettings(body,mk);
 else if(tab==='info')renderBiosInfo(body,mk);
}

// Open an app from the BIOS menu without completing the boot — keeps the BIOS
// screen as a black backdrop and opens the app window on top.
function openAppFromBios(app){
 const N=window.__nova;if(!N)return;
 // Mark Nova as booted so startup items don't interfere
 N.setNovaBooted(true);
 // Allow ALL app windows to be visible even if body.locked is active
 document.body.classList.add('recovery-cmd','bios-app');
 // Temporarily hide the BIOS menu content (keep it as a black backdrop)
 const screen=$('#biosScreen');
 if(screen){
  screen.style.pointerEvents='none';
  [...screen.children].forEach(c=>c.style.display='none');
 }
 // Disable pointer events on ALL overlay screens so the app window is clickable
 const overlays=['#bootScreen','#setupScreen','#lockScreen','#recoveryScreen','#bootBlackout','#postLockLoading'];
 const hiddenEls=[];
 for(const sel of overlays){
  const el=$(sel);
  if(el&&el.style.pointerEvents!=='none'){el.style.pointerEvents='none';hiddenEls.push(el)}
 }
 // Open the app
 if(app==='lock'){N.lockShow('manual')}
 else{N.openApp(app)}
 // Raise the window above everything.
 // CRITICAL: set topZ high (500) so the window's own pointerdown handler
 // (which does w.style.zIndex=++topZ) doesn't drop it below the overlays.
 const w=app==='lock'?null:N.windows[app];
 if(w){
  w.style.zIndex=500;
  N.setTopZ(500);
  // When the window is closed, restore everything
  const closeBtn=w.querySelector('.close');
  if(closeBtn)closeBtn.addEventListener('click',()=>{
   document.body.classList.remove('recovery-cmd','bios-app');
   if(screen){
    screen.style.pointerEvents='';
    [...screen.children].forEach(c=>c.style.display='');
   }
   hiddenEls.forEach(el=>el.style.pointerEvents='');
   if(!biosOpen)openBiosMenu();
   else renderBiosMenu('main');
  },{once:true});
 }
}
function renderBiosMain(body,mk){
 const S=window.__nova.getSettings();
 const save=window.__nova.saveSettings;
 body.append(mk('h3','','Main Options'));
 const sec=mk('div','bios-section');
 const rows=[
  ['Boot to Recovery on next restart',S.bootToRecovery?'<b style="color:#88dd88">Enabled</b>':'<b style="color:#ff8888">Disabled</b>',()=>{S.bootToRecovery=!S.bootToRecovery;save();renderBiosMenu('main');biosSetStatus('Boot to Recovery: '+(S.bootToRecovery?'ON':'OFF'),'ok')}],
  ['Startup animation',S.startupAnimation?'<b style="color:#88dd88">Enabled</b>':'<b style="color:#ff8888">Disabled</b>',()=>{S.startupAnimation=!S.startupAnimation;save();renderBiosMenu('main');biosSetStatus('Startup animation: '+(S.startupAnimation?'ON':'OFF'),'ok')}],
  ['Theme',S.theme||'light',()=>{S.theme=S.theme==='dark'?'light':'dark';save();renderBiosMenu('main');biosSetStatus('Theme: '+S.theme,'ok')}],
  ['Login screen',S.loginScreen?'<b style="color:#88dd88">Enabled</b>':'<b style="color:#ff8888">Disabled</b>',()=>{S.loginScreen=!S.loginScreen;save();renderBiosMenu('main');biosSetStatus('Login screen: '+(S.loginScreen?'ON':'OFF'),'ok')}],
  ['Glass blur',S.blurAmount===undefined?'22px':S.blurAmount+'px',null],
  ['Window glass',S.windowGlass!==false?'<b style="color:#88dd88">Enabled</b>':'<b style="color:#ff8888">Disabled</b>',()=>{S.windowGlass=S.windowGlass===false?true:false;save();renderBiosMenu('main');biosSetStatus('Window glass: '+(S.windowGlass!==false?'ON':'OFF'),'ok')}]
 ];
 for(const [label,val,fn] of rows){
  const r=mk('div','bios-row');
  r.innerHTML='<label>'+label+'</label>';
  if(fn){const b=mk('button','bios-btn',val);b.onclick=fn;r.append(b)}
  else{r.append(mk('span','',val))}
  sec.append(r);
 }
 body.append(sec);
 // Quick actions
 const sec2=mk('div','bios-section');
 sec2.append(mk('h3','','Quick Actions'));
 const actions=[
  ['Open Terminal',()=>openAppFromBios('terminal'),'primary'],
  ['Open File Explorer',()=>openAppFromBios('files'),'primary'],
  ['Open Calculator',()=>openAppFromBios('calculator'),'primary'],
  ['Open Notepad',()=>openAppFromBios('notes'),'primary'],
  ['Open Settings',()=>openAppFromBios('settings'),'primary'],
  ['Lock Screen',()=>openAppFromBios('lock'),''],
  ['Reload Nova OS',()=>location.reload(),''],
  ['Reset This PC (no confirm)',()=>{if(confirm('Reset everything? This cannot be undone.'))window.__nova.resetThisOS(true)},'danger']
 ];
 for(const [label,fn,cls] of actions){
  const r=mk('div','bios-row');
  const b=mk('button','bios-btn '+(cls||''),label);
  b.onclick=fn;
  r.append(mk('label',''),b);
  sec2.append(r);
 }
 body.append(sec2);
}

function renderBiosCss(body,mk){
 body.append(mk('h3','','Inject Custom CSS'));
 const help=mk('div','bios-help','Type any CSS below and click Apply. It will be injected into Nova OS immediately and stays until you reload. This is temporary — it does not modify the actual HTML file.');
 body.append(help);
 const sec=mk('div','bios-section');
 const ta=mk('textarea','bios-code-editor');
 ta.placeholder='/* Example: make the taskbar red */\n.taskbar { background: rgba(255,0,0,.8) !important; }';
 // Load any previously injected CSS
 const existing=document.getElementById('biosInjectedCss');
 if(existing)ta.value=existing.textContent;
 sec.append(ta);
 body.append(sec);
 const r=mk('div','bios-row');
 const applyBtn=mk('button','bios-btn primary','Apply CSS');
 applyBtn.onclick=()=>{
  let el=document.getElementById('biosInjectedCss');
  if(!el){el=document.createElement('style');el.id='biosInjectedCss';document.head.append(el)}
  el.textContent=ta.value;
  biosSetStatus('CSS applied. '+ta.value.split('\n').length+' lines injected.','ok');
 };
 const clearBtn=mk('button','bios-btn danger','Clear CSS');
 clearBtn.onclick=()=>{
  const el=document.getElementById('biosInjectedCss');
  if(el)el.remove();
  ta.value='';
  biosSetStatus('Custom CSS cleared.','ok');
 };
 r.append(mk('label',''),applyBtn,clearBtn);
 body.append(r);
}

function renderBiosJs(body,mk){
 const N=window.__nova;
 body.append(mk('h3','','Run JavaScript'));
 const help=mk('div','bios-help','Type any JavaScript below and click Run. Available: openApp(name), lockShow(), resetThisOS(), settings (via getSettings/setSettings). Example: openApp("calculator")');
 body.append(help);
 const sec=mk('div','bios-section');
 const ta=mk('textarea','bios-code-editor');
 ta.placeholder='// Example: open the calculator\nopenApp("calculator");\n// Or: return getSettings().theme';
 sec.append(ta);
 body.append(sec);
 const outSec=mk('div','bios-section');
 outSec.append(mk('h3','','Output'));
 const out=mk('div','bios-code-editor');
 out.style.minHeight='80px';
 out.style.color='#88dd88';
 out.id='biosJsOutput';
 out.textContent='// Output will appear here…';
 outSec.append(out);
 body.append(outSec);
 const r=mk('div','bios-row');
 const runBtn=mk('button','bios-btn primary','Run Code');
 runBtn.onclick=()=>{
  try{
   const fn=new Function('openApp','windows','lockShow','resetThisOS','saveSettings','getSettings','setSettings',ta.value);
   const result=fn(N.openApp,N.windows,N.lockShow,N.resetThisOS,N.saveSettings,N.getSettings,N.setSettings);
   out.textContent='// Result: '+String(result===undefined?'(undefined)':result);
   biosSetStatus('Code executed successfully.','ok');
  }catch(e){
   out.textContent='// Error: '+e.message;
   biosSetStatus('Error: '+e.message,'err');
  }
 };
 const clearBtn=mk('button','bios-btn','Clear Output');
 clearBtn.onclick=()=>{out.textContent='// Output will appear here…'};
 r.append(mk('label',''),runBtn,clearBtn);
 body.append(r);
}

function renderBiosHtml(body,mk){
 body.append(mk('h3','','Edit HTML (Live)'));
 const help=mk('div','bios-help','This shows the current Nova OS HTML. Editing it here applies changes live. Be careful — broken HTML can crash Nova OS. Click "Restore Original" to undo all HTML edits.');
 body.append(help);
 const sec=mk('div','bios-section');
 const ta=mk('textarea','bios-code-editor');
 ta.style.minHeight='400px';
 ta.value='<!-- Showing <body> innerHTML for live editing -->\n'+document.body.innerHTML.substring(0,5000)+(document.body.innerHTML.length>5000?'\n<!-- ... truncated ('+document.body.innerHTML.length+' chars total) ... -->':'');
 sec.append(ta);
 body.append(sec);
 const r=mk('div','bios-row');
 const applyBtn=mk('button','bios-btn primary','Apply HTML (body)');
 applyBtn.onclick=()=>{
  try{
   let html=ta.value;
   // Strip the comment header if present
   const idx=html.indexOf('-->');
   if(idx>=0&&html.startsWith('<!--'))html=html.substring(idx+3);
   document.body.innerHTML=html;
   biosSetStatus('HTML applied to <body>.','ok');
  }catch(e){biosSetStatus('Error: '+e.message,'err')}
 };
 const restoreBtn=mk('button','bios-btn danger','Restore Original (Reload)');
 restoreBtn.onclick=()=>{if(confirm('Reload Nova OS to restore original HTML?'))location.reload()};
 r.append(mk('label',''),applyBtn,restoreBtn);
 body.append(r);
}

function renderBiosSettings(body,mk){
 const N=window.__nova;
 body.append(mk('h3','','Edit Settings (Live)'));
 const help=mk('div','bios-help','Directly edit the Nova OS settings object. Changes apply immediately. Use JSON format (keys and values in double quotes).');
 body.append(help);
 const sec=mk('div','bios-section');
 const ta=mk('textarea','bios-code-editor');
 ta.style.minHeight='300px';
 ta.value=JSON.stringify(N.getSettings(),null,2);
 sec.append(ta);
 body.append(sec);
 const r=mk('div','bios-row');
 const applyBtn=mk('button','bios-btn primary','Apply Settings');
 applyBtn.onclick=()=>{
  try{
   const obj=JSON.parse(ta.value);
   Object.assign(N.getSettings(),obj);
   N.saveSettings();
   biosSetStatus('Settings applied and saved.','ok');
   ta.value=JSON.stringify(N.getSettings(),null,2);
  }catch(e){biosSetStatus('JSON Error: '+e.message,'err')}
 };
 const reloadBtn=mk('button','bios-btn','Reload from current');
 reloadBtn.onclick=()=>{ta.value=JSON.stringify(N.getSettings(),null,2);biosSetStatus('Reloaded from current settings.','ok')};
 r.append(mk('label',''),applyBtn,reloadBtn);
 body.append(r);
}

function renderBiosInfo(body,mk){
 const N=window.__nova;
 const S=N.getSettings();
 body.append(mk('h3','','System Information'));
 const sec=mk('div','bios-section');
 const items=[
  ['Nova OS Version','3.0 (Experiment Build)'],
  ['User Agent',navigator.userAgent.substring(0,80)+'…'],
  ['Screen Resolution',screen.width+'x'+screen.height],
  ['Viewport',innerWidth+'x'+innerHeight],
  ['Color Depth',screen.colorDepth+'-bit'],
  ['CPU Cores',navigator.hardwareConcurrency||'Unknown'],
  ['Memory',navigator.deviceMemory?navigator.deviceMemory+' GB':'Unknown'],
  ['Online',navigator.onLine?'Yes':'No'],
  ['Platform',navigator.platform||'Unknown'],
  ['Language',navigator.language],
  ['Cookies Enabled',navigator.cookieEnabled?'Yes':'No'],
  ['IndexedDB',typeof indexedDB!=='undefined'?'Available':'Not available'],
  ['Service Worker',typeof ServiceWorkerRegistration!=='undefined'?'Available':'Not available'],
  ['Settings Keys',Object.keys(S).length+' keys stored'],
  ['Open Windows',Object.values(N.windows).filter(w=>w&&w.classList.contains('open')).length],
  ['Nova Booted',N.getNovaBooted()?'Yes':'No']
 ];
 for(const [k,v] of items){
  const r=mk('div','bios-kv');
  r.innerHTML='<span class="k">'+k+':</span><span class="v">'+v+'</span>';
  sec.append(r);
 }
 body.append(sec);
 // Performance info
 const sec2=mk('div','bios-section');
 sec2.append(mk('h3','','Performance'));
 if(performance.memory){
  const memItems=[
   ['Used JS Heap',Math.round(performance.memory.usedJSHeapSize/1024)+' KB'],
   ['Total JS Heap',Math.round(performance.memory.totalJSHeapSize/1024)+' KB'],
   ['JS Heap Limit',Math.round(performance.memory.jsHeapSizeLimit/1024)+' KB']
  ];
  for(const [k,v] of memItems){
   const r=mk('div','bios-kv');
   r.innerHTML='<span class="k">'+k+':</span><span class="v">'+v+'</span>';
   sec2.append(r);
  }
 }else{
  sec2.append(mk('div','bios-help','Performance.memory API not available in this browser.'));
 }
 body.append(sec2);
}
// Close BIOS menu on Escape
document.addEventListener('keydown',e=>{
 if(biosOpen&&e.key==='Escape'){e.preventDefault();e.stopPropagation();closeBiosMenu()}
},{capture:true});
// The old "Nova Apps" store folder is no longer used (apps live in /Program Files/novaos/<app>/): remove it.
async function removeLegacyStoreFolder(){
 const all=await allEntries(),programs=all.find(e=>e.parent==='root'&&e.name==='Program Files'&&e.type==='folder');
 if(!programs)return;
 const f=all.find(e=>e.parent===programs.id&&e.type==='folder'&&e.name==='Nova Apps');
 if(f&&!all.some(e=>e.parent===f.id)){await deleteEntry(f.id);try{refreshFilesIfOpen()}catch{}}
}
try{updateRunning();applyProfile()}catch{}

// ===== Login screen + password =====
// The password is stored only as a salted PBKDF2 hash in this browser (never in settings.json).
const LOCK_KEY='nova.lock.v1',lockEl=document.getElementById('lockScreen');
let lockRec=null,lockedNow=false,lockReason='',lockFails=0,lockUntil=0,lastActivity=Date.now();
try{lockRec=JSON.parse(localStorage.getItem(LOCK_KEY)||'null')}catch{}
if(lockRec&&(typeof lockRec.hash!=='string'||typeof lockRec.salt!=='string'||!(lockRec.iter>0)))lockRec=null;
const lockCanHash=()=>!!(globalThis.crypto&&crypto.subtle&&crypto.getRandomValues&&globalThis.TextEncoder);
const lockB64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf)));
const lockUnB64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function lockHash(pw,salt,iter){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);
 return lockB64(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:lockUnB64(salt),iterations:iter},key,256));
}
async function lockSetPassword(pw,hint){
 if(!pw){lockRec=null;localStorage.removeItem(LOCK_KEY);return}
 if(!lockCanHash())throw new Error('Passwords need a secure browser context (https or a local file).');
 const salt=lockB64(crypto.getRandomValues(new Uint8Array(16))),iter=150000;
 lockRec={salt,iter,hash:await lockHash(pw,salt,iter),hint:String(hint||'').slice(0,80)};
 localStorage.setItem(LOCK_KEY,JSON.stringify(lockRec));
}
async function lockCheck(pw){
 if(!lockRec)return true;
 try{return await lockHash(pw,lockRec.salt,lockRec.iter)===lockRec.hash}catch{return false}
}
const lk=id=>document.getElementById(id);
function lockPaint(){
 const name=(settings.userName||'').trim()||'User',pic=settings.userPicture&&IMG_REF.test(settings.userPicture)?settings.userPicture:'',av=lk('lockAvatar');
 lk('lockName').textContent=name;
 av.textContent=pic?'':(Array.from(name)[0]||'U').toUpperCase();av.style.backgroundImage=pic?'url("'+pic+'")':'';av.classList.toggle('has-pic',!!pic);
 lk('lockField').hidden=!lockRec;lk('lockSignIn').hidden=!!lockRec;lk('lockForgot').hidden=!lockRec;
 lk('lockHintBtn').hidden=true;lk('lockMsg').textContent='';lk('lockForgotPanel').hidden=true;
 applyLockCustomization();
}
// Apply lock screen customization (wallpaper, fonts, positions)
const LOCK_FONTS=[['Segoe UI',"'Segoe UI', system-ui, sans-serif"],['System UI','system-ui, sans-serif'],['Arial','Arial, Helvetica, sans-serif'],['Verdana','Verdana, Geneva, sans-serif'],['Trebuchet MS',"'Trebuchet MS', sans-serif"],['Georgia','Georgia, serif'],['Times New Roman',"'Times New Roman', Times, serif"],['Courier New',"'Courier New', monospace"],['Consolas',"Consolas, 'Lucida Console', monospace"],['Impact','Impact, Haettenschweiler, sans-serif'],['Comic Sans MS',"'Comic Sans MS', cursive"],['Brush Script MT',"'Brush Script MT', cursive"]];
const LOCK_DATE_FORMATS={long:{weekday:'long',month:'long',day:'numeric'},medium:{weekday:'short',month:'short',day:'numeric'},short:{month:'numeric',day:'numeric'},day:{weekday:'long'},full:{weekday:'long',year:'numeric',month:'long',day:'numeric'}};
const LOCK_WALL_PRESETS=[null,['#0f172a','#1e3a5f'],['#1a0a2e','#533483'],['#0c2461','#1e3799'],['#2d3436','#636e72'],['#3c1518','#841b2d'],['#0d3b2e','#1a7a52'],['#1a1a2e','#16213e']];
function lockFontFamily(font,customFont){return (customFont&&customFont.trim()?`'${customFont.trim().replace(/['"]/g,'')}', `:'')+font}
function applyLockCustomization(){
 const L=settings.lockSettings;if(!L||!lockEl)return;
 // Wallpaper
 const preset=LOCK_WALL_PRESETS[L.lockWallpaperPreset]||LOCK_WALL_PRESETS[0];
 if(L.lockWallpaper){lockEl.classList.add('has-wallpaper');lockEl.style.backgroundImage=`url("${L.lockWallpaper}")`}
 else if(preset){lockEl.classList.add('has-wallpaper');lockEl.style.backgroundImage=`linear-gradient(135deg,${preset[0]},${preset[1]})`}
 else{lockEl.classList.remove('has-wallpaper');lockEl.style.backgroundImage=''}
 // Clock
 const t=lk('lockTime');if(t){t.style.fontFamily=lockFontFamily(L.clockFont,L.clockCustomFont);t.style.fontSize=L.clockSize+'px';t.style.color=L.clockColor;t.style.fontWeight=L.clockBold?'700':'300';t.style.textShadow=L.clockShadow?'0 2px 28px rgba(0,0,0,.45)':'none';t.style.letterSpacing=(L.clockSize*-0.02)+'px'}
 // Date
 const d=lk('lockDate');if(d){d.style.fontFamily=lockFontFamily(L.dateFont,L.dateCustomFont);d.style.fontSize=L.dateSize+'px';d.style.color=L.dateColor;d.style.fontWeight=L.dateBold?'700':'400';d.style.opacity='1';d.style.textShadow=L.dateShadow?'0 2px 12px rgba(0,0,0,.4)':'none'}
 // Positions
 const cwrap=lk('lockClockWrap');if(cwrap){cwrap.style.left=L.clockX+'%';cwrap.style.top=L.clockY+'%';cwrap.classList.toggle('movable',!!L.lockMovable)}
 const dwrap=lk('lockDateWrap');if(dwrap){dwrap.style.left=L.dateX+'%';dwrap.style.top=L.dateY+'%';dwrap.classList.toggle('movable',!!L.lockMovable)}
}
function lockTick(){
 const d=new Date(),L=settings.lockSettings||LOCK_DEFAULTS;
 const topts={hour:L.clock24h?'2-digit':'numeric',minute:'2-digit'};if(L.clockSeconds)topts.second='2-digit';if(L.clock24h)topts.hourCycle='h23';
 lk('lockTime').textContent=d.toLocaleTimeString([],topts);
 lk('lockDate').textContent=d.toLocaleDateString([],LOCK_DATE_FORMATS[L.dateFormat]||LOCK_DATE_FORMATS.long);
}
function lockShow(reason){
 if(lockedNow||!lockEl)return;
 lockedNow=true;lockReason=reason||'manual';lockFails=0;
 startMenu.classList.remove('open');startBtn.classList.remove('active');
 try{context.style.display='none'}catch{}
 document.body.classList.add('locked');
 lockEl.classList.remove('leaving'); // clear any leftover exit animation
 lockPaint();lockTick();lockEl.hidden=false;lk('lockInput').value='';lk('lockInput').type='password';
 setTimeout(()=>{(lockRec?lk('lockInput'):lk('lockSignIn')).focus()},80);
}
function lockUnlock(){
 // Show a brief loading transition before revealing the desktop
 const L=settings.lockSettings||LOCK_DEFAULTS;
 const loadingMs=Math.max(0,Number(L.loadingTime)||0);
 const pll=document.getElementById('postLockLoading');
 function revealDesktop(){
  lockedNow=false;lockEl.hidden=true;lockEl.classList.remove('leaving');document.body.classList.remove('locked');
  lk('lockInput').value='';lastActivity=Date.now();lockFails=0;
 }
 if(pll&&loadingMs>0){
  pll.hidden=false;
  // Start the progress bar animation from 0 → 100% over loadingMs
  const bar=pll.querySelector('.pll-bar-fill');
  if(bar){
   bar.style.setProperty('--pll-duration',loadingMs+'ms');
   bar.classList.remove('run');void bar.offsetWidth;bar.classList.add('run');
  }
  // Keep the lock screen visible behind the overlay during the fade
  requestAnimationFrame(()=>pll.classList.add('show'));
  const finishUnlock=()=>{
   pll.classList.remove('show');
   // Add exit animation to the lock screen as the overlay fades out
   lockEl.classList.add('leaving');
   setTimeout(()=>{pll.hidden=true;revealDesktop()},320);
  };
  setTimeout(finishUnlock,loadingMs);
 }else{
  // No loading — quick fade-out exit animation then reveal desktop
  lockEl.classList.add('leaving');
  lockedNow=false;
  setTimeout(()=>{revealDesktop()},350);
 }
}
async function lockSubmit(){
 const msg=lk('lockMsg'),now=Date.now();
 if(now<lockUntil){msg.textContent='Too many attempts. Try again in '+Math.ceil((lockUntil-now)/1000)+' s.';return}
 if(await lockCheck(lk('lockInput').value)){lockUnlock();return}
 lockFails++;
 const f=lk('lockField');f.classList.remove('shake');void f.offsetWidth;f.classList.add('shake');
 msg.textContent='Incorrect password.';
 if(lockRec&&lockRec.hint&&lockFails>=2)lk('lockHintBtn').hidden=false;
 if(lockFails>=5){lockUntil=now+30000;lockFails=0;msg.textContent='Too many attempts. Try again in 30 seconds.'}
 lk('lockInput').select();
}
lk('lockGo').addEventListener('click',lockSubmit);
lk('lockInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();lockSubmit()}});
lk('lockSignIn').addEventListener('click',()=>{if(!lockRec)lockUnlock()});
lk('lockReveal').addEventListener('click',()=>{const i=lk('lockInput'),show=i.type==='password';i.type=show?'text':'password';lk('lockReveal').setAttribute('aria-pressed',String(show));i.focus()});
lk('lockHintBtn').addEventListener('click',()=>{lk('lockMsg').textContent='Hint: '+(lockRec&&lockRec.hint||'')});
lk('lockForgot').addEventListener('click',()=>{lk('lockForgotPanel').hidden=false});
lk('lockForgotNo').addEventListener('click',()=>{lk('lockForgotPanel').hidden=true;lk('lockInput').focus()});
lk('lockForgotYes').addEventListener('click',()=>resetThisOS(true));
lk('lockRestart').addEventListener('click',()=>location.reload());
// Lock from the Start menu, with Ctrl+Alt+L, or after being idle
lk('smLock').addEventListener('click',()=>{smClose();lockShow('manual')});
document.addEventListener('keydown',e=>{if(e.ctrlKey&&e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='l'){e.preventDefault();lockShow('manual')}});
for(const ev of ['pointerdown','pointermove','keydown','wheel','touchstart'])document.addEventListener(ev,()=>{lastActivity=Date.now()},{passive:true,capture:true});
function lockIdleCheck(){
 const mins=Number(settings.autoLock)||0;
 if(!lockedNow&&settings.loginScreen&&settings.setupDone&&mins>0&&Date.now()-lastActivity>mins*60000)lockShow('idle');
}
// Idle check: only schedule when login screen + autoLock are active; pause when tab hidden
let lockIdleTimer=null;
function scheduleLockIdle(){
 if(document.hidden){lockIdleTimer=setTimeout(scheduleLockIdle,10000);return}
 const mins=Number(settings.autoLock)||0;
 if(settings.loginScreen&&settings.setupDone&&mins>0&&!lockedNow){
  lockIdleCheck();
  lockIdleTimer=setTimeout(scheduleLockIdle,10000);
 }else{
  // Re-check less frequently when not needed
  lockIdleTimer=setTimeout(scheduleLockIdle,30000);
 }
}
scheduleLockIdle();
// If settings.json turns the login screen off while we are locked only because of startup, let the user in.
function applyLock(){if(lockedNow&&lockReason==='startup'&&!settings.loginScreen)lockUnlock();try{applyLockCustomization()}catch{}}
// Drag the clock/date on the lock screen to reposition them
(function(){
 const L=()=>settings.lockSettings||LOCK_DEFAULTS;
 function makeDraggable(wrap,which){
  let drag=null;
  wrap.addEventListener('pointerdown',e=>{
   if(!L().lockMovable||e.button!==0)return;
   if(e.target.closest('input,button'))return;
   e.preventDefault();e.stopPropagation();
   drag={id:e.pointerId};wrap.setPointerCapture(e.pointerId);
  });
  wrap.addEventListener('pointermove',e=>{
   if(!drag)return;
   const r=lockEl.getBoundingClientRect();
   const xPct=Math.max(2,Math.min(98,((e.clientX-r.left)/r.width)*100));
   const yPct=Math.max(4,Math.min(96,((e.clientY-r.top)/r.height)*100));
   wrap.style.left=xPct+'%';wrap.style.top=yPct+'%';
   if(which==='clock'){settings.lockSettings.clockX=Math.round(xPct*10)/10;settings.lockSettings.clockY=Math.round(yPct*10)/10}
   else{settings.lockSettings.dateX=Math.round(xPct*10)/10;settings.lockSettings.dateY=Math.round(yPct*10)/10}
  });
  const stop=()=>{if(drag){drag=null;saveLockSettings()}};
  wrap.addEventListener('pointerup',stop);wrap.addEventListener('pointercancel',stop);
 }
 makeDraggable(lk('lockClockWrap'),'clock');
 makeDraggable(lk('lockDateWrap'),'date');
})();
// ----- Settings > Security -----
function renderSecurityPanel(p){
 const mk=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n};
 const row=(title,sub)=>{const r=mk('div','setting-row'),l=mk('div');l.append(mk('strong','',title),mk('small','',sub));r.append(l);return r};
 p.innerHTML='';
 p.append(mk('h2','','Security'),mk('div','muted','Choose how Nova OS starts and protect it with a password.'));
 const g=mk('div','setting-group');
 const r1=row('Login screen','Show the sign-in screen when Nova OS starts and whenever you lock it.');
 const cb=mk('input');cb.type='checkbox';cb.checked=!!settings.loginScreen;
 cb.addEventListener('change',()=>{settings.loginScreen=cb.checked;saveSettings();renderSecurityPanel(p)});r1.append(cb);g.append(r1);
 const r2=row('Password',lockRec?'A password is set. You need it to sign in.':'No password. Anyone can sign in with one click.');
 const pa=mk('div','cs-actions');pa.style.margin='0';
 const bSet=mk('button','soft-btn',lockRec?'Change…':'Set password…'),bRem=mk('button','soft-btn','Remove');bSet.type='button';bRem.type='button';bRem.hidden=!lockRec;
 pa.append(bSet,bRem);r2.append(pa);g.append(r2);
 const r3=row('Auto-lock','Lock automatically after a period without activity (needs the login screen).');
 const sel=mk('select');for(const[v,l]of [[0,'Never'],[1,'1 minute'],[5,'5 minutes'],[15,'15 minutes'],[30,'30 minutes'],[60,'1 hour']]){const o=mk('option','',l);o.value=String(v);sel.append(o)}
 sel.value=String(Number(settings.autoLock)||0);sel.disabled=!settings.loginScreen;sel.addEventListener('change',()=>{settings.autoLock=Number(sel.value)||0;saveSettings()});r3.append(sel);g.append(r3);
 const r4=row('Lock now','Show the lock screen right away (Ctrl+Alt+L).');
 const bl=mk('button','soft-btn','Lock');bl.type='button';bl.addEventListener('click',()=>lockShow('manual'));r4.append(bl);g.append(r4);
 p.append(g);
 const ed=mk('div','setting-group sec-editor');ed.hidden=true;p.append(ed);
 const note=mk('p','muted','The password only protects the Nova screen. Files are still stored unencrypted in this browser, and “Reset this OS” (or clearing site data) removes the password and everything else.');p.append(note);
 const open=mode=>{
  ed.hidden=false;ed.innerHTML='';
  const field=(ph,type)=>{const i=mk('input','sec-input');i.type=type||'password';i.placeholder=ph;i.autocomplete='off';ed.append(i);return i};
  ed.append(mk('strong','',mode==='remove'?'Remove password':lockRec?'Change password':'Set a password'));
  const cur=lockRec?field('Current password'):null,nw=mode==='remove'?null:field('New password'),cf=mode==='remove'?null:field('Confirm new password'),hint=mode==='remove'?null:field('Hint (optional, shown after wrong attempts)','text');
  const err=mk('div','setup-error'),acts=mk('div','cs-actions'),save=mk('button','soft-btn',mode==='remove'?'Remove password':'Save password'),cancel=mk('button','soft-btn','Cancel');
  save.type='button';cancel.type='button';acts.append(save,cancel);ed.append(err,acts);
  cancel.addEventListener('click',()=>{ed.hidden=true;ed.innerHTML=''});
  save.addEventListener('click',async()=>{
   err.textContent='';
   try{
    if(cur&&!await lockCheck(cur.value)){err.textContent='Current password is incorrect.';return}
    if(mode==='remove'){await lockSetPassword('');notify('Password removed');renderSecurityPanel(p);return}
    if(nw.value.length<4){err.textContent='Use at least 4 characters.';return}
    if(nw.value!==cf.value){err.textContent='The passwords do not match.';return}
    await lockSetPassword(nw.value,hint.value);
    if(!settings.loginScreen){settings.loginScreen=true;saveSettings()}
    notify('Password saved');renderSecurityPanel(p);
   }catch(e){err.textContent=e.message||'Could not save the password.'}
  });
  (cur||nw||cf).focus();
 };
 bSet.addEventListener('click',()=>open('set'));bRem.addEventListener('click',()=>open('remove'));
}
// ----- Settings > Personalization: glass & blur -----
function applyGlass(){
 const b=Math.max(0,Math.min(40,Number.isFinite(Number(settings.blurAmount))&&settings.blurAmount!==undefined?Number(settings.blurAmount):22));
 document.documentElement.style.setProperty('--glass-blur',b+'px');
 document.body.classList.toggle('no-blur',b===0);
 document.body.classList.toggle('glass-win',settings.windowGlass!==false&&b>0);
}
function glassLive(){applyGlass();thLive()}
function appendEffectsSettings(p){
 const mk=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n};
 const row=(title,sub)=>{const r=mk('div','setting-row'),l=mk('div');l.append(mk('strong','',title),mk('small','',sub));r.append(l);return r};
 const g=mk('div','setting-group');
 const r1=row('Glass blur','How strongly the taskbar, menus, dialogs and windows blur what is behind them. 0 turns blur off.');
 const rng=mk('input');rng.type='range';rng.min='0';rng.max='40';rng.value=String(settings.blurAmount===undefined?22:settings.blurAmount);
 const val=mk('span','',rng.value+' px');
 rng.addEventListener('input',()=>{settings.blurAmount=+rng.value;val.textContent=rng.value+' px';glassLive()});r1.append(rng,val);g.append(r1);
 const r2=row('Translucent windows','Let window title bars and sidebars show a frosted view of the desktop.');
 const cb=mk('input');cb.type='checkbox';cb.checked=settings.windowGlass!==false;
 cb.addEventListener('change',()=>{settings.windowGlass=cb.checked;glassLive()});r2.append(cb);g.append(r2);
 p.append(g);
}
function renderAccountPanel(p){
 const mk=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n};
 p.innerHTML='';
 p.append(mk('h2','','Account & Security'),mk('div','muted','Your profile, password and sign-in options — all in one place.'));
 // Profile section
 const profWrap=mk('div');profWrap.style.marginTop='8px';
 renderProfilePanel(profWrap);
 // The renderProfilePanel adds its own h2; replace it with a sub-heading style
 const h2p=profWrap.querySelector('h2');if(h2p){h2p.textContent='Profile';h2p.style.fontSize='16px'}
 p.append(profWrap);
 // Security section
 const secWrap=mk('div');secWrap.style.marginTop='14px';
 renderSecurityPanel(secWrap);
 const h2s=secWrap.querySelector('h2');if(h2s){h2s.textContent='Security';h2s.style.fontSize='16px'}
 p.append(secWrap);
}
// ----- Settings > Lock Screen: super-customizable lock screen -----
function renderLockScreenPanel(p){
 const mk=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n};
 const L=settings.lockSettings;
 p.innerHTML='';
 p.append(mk('h2','','Lock Screen'),mk('div','muted','Customize the wallpaper, fonts, sizes and positions of the clock and date. Enable "Movable" to drag them on the lock screen.'));
 // ===== Live preview =====
 const pvWrap=mk('div','ls-preview-wrap');
 const pv=mk('div','ls-preview');pv.id='lockPreview';
 const pvBg=mk('div','ls-preview-bg');pvBg.id='lockPreviewBg';
 const pvClock=mk('div','ls-preview-clock');pvClock.id='lockPreviewClock';
 const pvDate=mk('div','ls-preview-date');pvDate.id='lockPreviewDate';
 pv.append(pvBg,pvClock,pvDate);pvWrap.append(pv);p.append(pvWrap);
 // Function to repaint the preview from current settings
 function paintPreview(){
  const L=settings.lockSettings;
  // Background
  const bg=mk('div','ls-preview-bg');
  const preset=LOCK_WALL_PRESETS[L.lockWallpaperPreset]||LOCK_WALL_PRESETS[0];
  if(L.lockWallpaper){bg.style.backgroundImage=`url("${L.lockWallpaper}")`;bg.style.backgroundSize='cover';bg.style.backgroundPosition='center'}
  else if(preset){bg.style.background=`linear-gradient(135deg,${preset[0]},${preset[1]})`}
  else{bg.style.background='#0f172a'}
  const oldBg=pv.querySelector('#lockPreviewBg');if(oldBg)oldBg.replaceWith(bg);bg.id='lockPreviewBg';
  // Clock
  const now=new Date();
  const topts={hour:L.clock24h?'2-digit':'numeric',minute:'2-digit'};if(L.clockSeconds)topts.second='2-digit';if(L.clock24h)topts.hourCycle='h23';
  pvClock.textContent=now.toLocaleTimeString([],topts);
  // Scale font sizes down for the small preview (preview is ~380px wide vs full screen ~1280px → ~0.3x)
  const scale=0.32;
  pvClock.style.fontFamily=lockFontFamily(L.clockFont,L.clockCustomFont);
  pvClock.style.fontSize=Math.max(8,L.clockSize*scale)+'px';
  pvClock.style.color=L.clockColor;
  pvClock.style.fontWeight=L.clockBold?'700':'300';
  pvClock.style.textShadow=L.clockShadow?'0 2px 14px rgba(0,0,0,.45)':'none';
  pvClock.style.left=L.clockX+'%';pvClock.style.top=L.clockY+'%';
  // Date
  pvDate.textContent=now.toLocaleDateString([],LOCK_DATE_FORMATS[L.dateFormat]||LOCK_DATE_FORMATS.long);
  pvDate.style.fontFamily=lockFontFamily(L.dateFont,L.dateCustomFont);
  pvDate.style.fontSize=Math.max(6,L.dateSize*scale)+'px';
  pvDate.style.color=L.dateColor;
  pvDate.style.fontWeight=L.dateBold?'700':'400';
  pvDate.style.textShadow=L.dateShadow?'0 2px 10px rgba(0,0,0,.4)':'none';
  pvDate.style.left=L.dateX+'%';pvDate.style.top=L.dateY+'%';
 }
 paintPreview();
 // Live update: just repaint preview (don't rebuild the whole panel)
 const liveUpdate=()=>{saveLockSettings();paintPreview()};
 // ===== Wallpaper section =====
 const wg=mk('div','setting-group');
 wg.append(mk('strong','','Wallpaper'));
 const wallRow=mk('div','setting-row');
 const wl=mk('div');wl.append(mk('strong','','Lock screen wallpaper'),mk('small','Pick a preset gradient or upload an image.'));
 const wbtns=mk('div');wbtns.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center';
 const presetColors=[['#0f172a','#1e3a5f'],['#1a0a2e','#533483'],['#0c2461','#1e3799'],['#2d3436','#636e72'],['#3c1518','#841b2d'],['#0d3b2e','#1a7a52'],['#1a1a2e','#16213e']];
 presetColors.forEach((c,i)=>{
  const b=mk('button','wall');b.style.background=`linear-gradient(135deg,${c[0]},${c[1]})`;b.title='Preset '+(i+1);
  b.style.borderColor=L.lockWallpaperPreset===i+1&&!L.lockWallpaper?'var(--accent)':'white';
  b.addEventListener('click',()=>{L.lockWallpaper='';L.lockWallpaperPreset=i+1;liveUpdate();renderLockScreenPanel(p)});
  wbtns.append(b);
 });
 const uploadBtn=mk('button','upload-wall');uploadBtn.textContent='＋ Upload image';uploadBtn.style.marginLeft='4px';
 const fileIn=mk('input');fileIn.type='file';fileIn.accept='image/*';fileIn.hidden=true;
 uploadBtn.addEventListener('click',()=>fileIn.click());
 fileIn.addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{L.lockWallpaper=await imageToDataURL(f);L.lockWallpaperPreset=0;saveLockSettings();renderLockScreenPanel(p);notify('Lock wallpaper updated')}catch{notify('Could not load that image')}e.target.value=''});
 const resetBtn=mk('button','soft-btn');resetBtn.textContent='Reset';resetBtn.style.marginLeft='4px';
 resetBtn.addEventListener('click',()=>{L.lockWallpaper='';L.lockWallpaperPreset=0;liveUpdate();renderLockScreenPanel(p)});
 wbtns.append(uploadBtn,fileIn,resetBtn);
 wallRow.append(wl,wbtns);wg.append(wallRow);p.append(wg);
 // ===== Loading time section =====
 const lg=mk('div','setting-group');
 lg.append(mk('strong','','Loading transition'));
 const ltRow=mk('div','setting-row');
 const ltLeft=mk('div');ltLeft.append(mk('strong','','Loading time after unlock'),mk('small','','How long the "Welcome back…" spinner shows after you sign in. Set to 0 to skip it entirely.'));
 const ltRight=mk('div');ltRight.style.cssText='display:flex;align-items:center;gap:8px';
 const ltSlider=mk('input');ltSlider.type='range';ltSlider.min='0';ltSlider.max='5000';ltSlider.step='100';ltSlider.value=String(L.loadingTime);
 const ltVal=mk('span','',((Number(L.loadingTime)||0)/1000).toFixed(1)+' s');
 ltSlider.addEventListener('input',()=>{L.loadingTime=+ltSlider.value;ltVal.textContent=(ltSlider.value/1000).toFixed(1)+' s';liveUpdate()});
 const ltNone=mk('button','soft-btn');ltNone.textContent='Off';ltNone.type='button';
 ltNone.addEventListener('click',()=>{L.loadingTime=0;ltSlider.value='0';ltVal.textContent='0.0 s';liveUpdate()});
 ltRight.append(ltSlider,ltVal,ltNone);ltRow.append(ltLeft,ltRight);lg.append(ltRow);p.append(lg);
 // ===== Helper builders (these use liveUpdate so the preview repaints without rebuilding the panel) =====
 const group=title=>{const g=mk('div','setting-group');g.append(mk('strong','',title));return g};
 const row=(title,sub)=>{const r=mk('div','setting-row');const l=mk('div');l.append(mk('strong','',title),mk('small','',sub));r.append(l);return r};
 const slider=(label,sub,get,set,min,max,unit='')=>{const r=row(label,sub),rng=mk('input');rng.type='range';rng.min=min;rng.max=max;rng.value=get();const v=mk('span','',get()+unit);rng.addEventListener('input',()=>{set(+rng.value);v.textContent=rng.value+unit;liveUpdate()});r.append(rng,v);return r};
 const color=(label,sub,get,set)=>{const r=row(label,sub),i=mk('input');i.type='color';i.value=get();const h=mk('span','muted');h.textContent=get().toUpperCase();h.style.fontFamily='ui-monospace,monospace';h.style.marginLeft='6px';i.addEventListener('input',()=>{set(i.value);h.textContent=i.value.toUpperCase();liveUpdate()});r.append(i,h);return r};
 const check=(label,sub,get,set)=>{const r=row(label,sub),i=mk('input');i.type='checkbox';i.checked=get();i.addEventListener('change',()=>{set(i.checked);liveUpdate()});r.append(i);return r};
 const fontRow=(label,sub,obj,fontKey,customKey)=>{const r=row(label,sub),sel=mk('select');
  LOCK_FONTS.forEach(([n,v])=>{const op=mk('option','',n);op.value=v;sel.append(op)});
  sel.value=obj[fontKey];
  const cu=mk('input');cu.type='text';cu.placeholder='Or type any font name';cu.value=obj[customKey]||'';cu.style.cssText='border:1px solid #d6deea;border-radius:8px;padding:8px;background:white;color:#35415a;font-size:12px;margin-left:6px;min-width:120px';
  sel.addEventListener('change',()=>{obj[fontKey]=sel.value;liveUpdate()});
  cu.addEventListener('input',()=>{obj[customKey]=cu.value;liveUpdate()});
  const wrap=mk('div');wrap.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center';wrap.append(sel,cu);r.append(wrap);return r};
 // ===== Clock section =====
 const cg=group('Clock');
 cg.append(fontRow('Clock font','Choose any font for the time display.',L,'clockFont','clockCustomFont'));
 cg.append(slider('Clock size','',()=>L.clockSize,v=>L.clockSize=v,20,260,' px'));
 cg.append(color('Clock color','',()=>L.clockColor,v=>L.clockColor=v));
 cg.append(check('Bold','',()=>L.clockBold,v=>L.clockBold=v));
 cg.append(check('24-hour time','',()=>L.clock24h,v=>L.clock24h=v));
 cg.append(check('Show seconds','',()=>L.clockSeconds,v=>L.clockSeconds=v));
 cg.append(check('Text shadow','',()=>L.clockShadow,v=>L.clockShadow=v));
 cg.append(slider('Clock X position','Horizontal position as a percentage.',()=>L.clockX,v=>L.clockX=v,0,100,' %'));
 cg.append(slider('Clock Y position','Vertical position as a percentage.',()=>L.clockY,v=>L.clockY=v,0,100,' %'));
 p.append(cg);
 // ===== Date section =====
 const dg=group('Date');
 dg.append(fontRow('Date font','Choose any font for the date display.',L,'dateFont','dateCustomFont'));
 const fmtSel=mk('select');
 [['long','Monday, January 5'],['medium','Mon, Jan 5'],['short','1/5'],['day','Monday'],['full','Monday, January 5, 2026']].forEach(([k,t])=>{const op=mk('option','',t);op.value=k;fmtSel.append(op)});
 fmtSel.value=L.dateFormat;
 const fmtRow=row('Date format','How the date is shown.');fmtSel.addEventListener('change',()=>{L.dateFormat=fmtSel.value;liveUpdate()});fmtRow.append(fmtSel);dg.append(fmtRow);
 dg.append(slider('Date size','',()=>L.dateSize,v=>L.dateSize=v,10,140,' px'));
 dg.append(color('Date color','',()=>L.dateColor,v=>L.dateColor=v));
 dg.append(check('Bold','',()=>L.dateBold,v=>L.dateBold=v));
 dg.append(check('Text shadow','',()=>L.dateShadow,v=>L.dateShadow=v));
 dg.append(slider('Date X position','Horizontal position as a percentage.',()=>L.dateX,v=>L.dateX=v,0,100,' %'));
 dg.append(slider('Date Y position','Vertical position as a percentage.',()=>L.dateY,v=>L.dateY=v,0,100,' %'));
 p.append(dg);
 // ===== Positioning helper =====
 const pg=group('Positioning');
 pg.append(check('Movable on lock screen','When enabled, drag the clock and date anywhere on the lock screen to reposition them.',()=>L.lockMovable,v=>L.lockMovable=v));
 const centerBtn=mk('button','soft-btn');centerBtn.textContent='Center clock & date';centerBtn.type='button';
 centerBtn.addEventListener('click',()=>{L.clockX=50;L.clockY=30;L.dateX=50;L.dateY=46;liveUpdate();renderLockScreenPanel(p)});
 const resetAllBtn=mk('button','soft-btn');resetAllBtn.textContent='Reset to defaults';resetAllBtn.type='button';
 resetAllBtn.addEventListener('click',async()=>{if(await novaConfirm('Reset all lock screen customization to defaults?',{title:'Reset lock screen',icon:'question',okText:'Reset'})){settings.lockSettings={...LOCK_DEFAULTS};saveLockSettings();renderLockScreenPanel(p)}});
 const btnRow=mk('div','cs-actions');btnRow.style.margin='8px 0 0';btnRow.append(centerBtn,resetAllBtn);pg.append(btnRow);p.append(pg);
}
function settingsContent(section){
 if(section!=='display'&&dispSnap){const d=dispDirty();dispRevert();if(d)notify('Unsaved display changes were discarded')}
 if(section==='display'){const pp=$('#settingsPanel');pp.innerHTML='';renderDisplayPanel(pp);return}
 if(section==='account'){const pp=$('#settingsPanel');pp.innerHTML='';renderAccountPanel(pp);return}
 if(section==='lockscreen'){const pp=$('#settingsPanel');pp.innerHTML='';renderLockScreenPanel(pp);return}
 settingsContentBase(section);
 if(section==='taskbar'){appendStartIconSetting($('#settingsPanel'));appendTaskbarCustomization($('#settingsPanel'))}
 
}
try{applyGlass()}catch{}
if(settings.loginScreen&&settings.setupDone)lockShow('startup');

// Lock tick: only run when locked; aligned to second boundary; pause when tab hidden
let lockTickTimer=null;
function scheduleLockTick(){
 if(lockedNow&&!document.hidden){
  lockTick();
  const msToNextSec=1000-new Date().getMilliseconds();
  lockTickTimer=setTimeout(scheduleLockTick,msToNextSec);
 }else{
  lockTickTimer=setTimeout(scheduleLockTick,1000);
 }
}
scheduleLockTick();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&lockedNow)lockTick()});

})();
