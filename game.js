'use strict';
const $=id=>document.getElementById(id),stage=$('stage'),c=stage.getContext('2d',{alpha:false}), assets={};
let W,H,unit,level,state='home',sim=newRun(),clock=0,prev=0,fx=0,muted=false,audio=null,sfx=null,wind=null,filter,tilt=false,roll=0,pitch=0,baseR,baseP,seen=0,attempt=0;
const coarse=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const read=(k)=>{try{return Number(localStorage.getItem('led97-'+k))||0}catch{return 0}};
const save=(k,v)=>{try{localStorage.setItem('led97-'+k,v)}catch{}};
let best=read('best'),recordTime=read('time');
function stats(){$('record').textContent=recordTime?recordTime.toFixed(1).replace('.',',')+' с':best+' м'}
stats();
function resize(){W=innerWidth;H=innerHeight;unit=Math.min(W*1.12,H*1.27);level=H*(W/H<.85?.385:.415);
let ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(1650000/(W*H)));stage.width=Math.round(W*ratio);stage.height=Math.round(H*ratio);c.setTransform(ratio,0,0,ratio,0,0)}
resize();addEventListener('resize',resize);
function soundOn(){
 if(muted)return;
 try{
 if(!audio){
 audio=new (window.AudioContext||window.webkitAudioContext)();const a=audio,b=a.createBuffer(1,a.sampleRate*2,a.sampleRate),data=b.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 sfx=b;let loop=a.createBufferSource();loop.buffer=b;loop.loop=true;wind=a.createGain();wind.gain.value=0;filter=a.createBiquadFilter();filter.type='lowpass';filter.frequency.value=600;
 loop.connect(filter).connect(wind).connect(a.destination);loop.start()
 }audio.resume()
 }catch{}
}
function soundMix(){
 if(!wind)return;
 const on=state==='run'&&!muted;
 wind.gain.setTargetAtTime(on?.025+sim.v*.004+(sim.brake?.11:0):0,audio.currentTime,.065);
 filter.frequency.setTargetAtTime(sim.brake?1900:240+sim.v*45,audio.currentTime,.08)
}
function effect(freq=0,dur=.25){
 if(!audio||muted)return;
 const a=audio,b=freq?a.createOscillator():a.createBufferSource(),g=a.createGain(),t=a.currentTime;
 if(freq){b.frequency.value=freq;b.frequency.exponentialRampToValueAtTime(freq*.55,t+dur)}else b.buffer=sfx;
 g.gain.setValueAtTime(freq?.085:.35,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 b.connect(g).connect(a.destination);b.start(t);b.stop(t+dur)
}
const shout='Домой! Я кому сказала?!';
function callHome(){
 if(muted||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
 let v=new SpeechSynthesisUtterance(shout);v.lang='ru-RU';v.pitch=1.24;v.rate=1.05;
 const ru=speechSynthesis.getVoices().filter(a=>a.lang.startsWith('ru'));let f=ru.find(a=>/Milena|Irina|Katya|female|Алёна|Татьяна/i.test(a.name))||ru[0];if(f)v.voice=f;
 speechSynthesis.speak(v)
}
window.speechSynthesis?.getVoices();
function icon(id,key,label){$(id).querySelector('use').setAttribute('href','#'+key);$(id).setAttribute('aria-label',label)}
function volume(){icon('sound',muted?'silent':'speaker',muted?'Включить звук':'Выключить звук');soundMix()}
muted=!!read('mute');volume();
$('sound').onclick=()=>{muted=!muted;save('mute',+muted);if(muted)window.speechSynthesis?.cancel();else{soundOn();effect(850,.12)}volume()};
if(!document.fullscreenEnabled)$('expand').hidden=true;
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('expand').hidden=true}};
document.onfullscreenchange=()=>icon('expand',document.fullscreenElement?'small':'large',document.fullscreenElement?'Свернуть':'На весь экран');
let pressed=new Set(),pointers=new Map();
const bind={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'fast',KeyW:'fast',ArrowDown:'brake',KeyS:'brake'};
const on=d=>[...pressed].some(k=>bind[k]===d)||[...pointers.values()].includes(d);
function clear(){pressed.clear();pointers.clear();document.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'))}
for(let b of document.querySelectorAll('[data-dir]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,b.dataset.dir);b.classList.add('pressed')};
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{pointers.delete(e.pointerId);b.classList.remove('pressed')};
}
document.oncontextmenu=e=>e.preventDefault();
addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(state==='run')pause();else if(state==='pause')resume();else if(state==='guide')home();return}
 if(state==='run'&&(bind[e.code]||e.code==='Space'||e.code==='KeyP')){e.preventDefault();if(e.repeat)return;if(bind[e.code])pressed.add(e.code);else pause()}
 else if(!e.repeat&&(e.code==='Space'||e.code==='Enter')&&document.activeElement.tagName!=='BUTTON'){e.preventDefault();if(state==='home')$('start').click();else if(!$('panel').hidden)$('ok').click()}
});
addEventListener('keyup',e=>pressed.delete(e.code));addEventListener('blur',()=>{if(state==='run')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='run')pause()});
function motion(e){
 if(e.beta==null||e.gamma==null)return;
 let rot=(screen.orientation?.angle??window.orientation??0)*Math.PI/180;
 roll=e.gamma*Math.cos(rot)+e.beta*Math.sin(rot);pitch=e.beta*Math.cos(rot)-e.gamma*Math.sin(rot);
 seen=performance.now();if(baseR==null){baseR=roll;baseP=pitch}
}
function tiltUI(msg=''){
 $('tilt').setAttribute('aria-pressed',tilt);$('tilt').querySelector('span').textContent=tilt?'Наклон включён':'Управлять наклоном';
 $('tiltStatus').textContent=msg||(tilt?'Держи телефон удобно. При старте запомнится это положение. Наклоняй в стороны, от себя и к себе.':'')
}
$('tilt').onclick=async()=>{
 let token=++attempt;
 if(tilt){tilt=false;removeEventListener('deviceorientation',motion);tiltUI();return}
 try{
 if(!window.DeviceOrientationEvent)throw Error();
 if(typeof DeviceOrientationEvent.requestPermission==='function'&&(await DeviceOrientationEvent.requestPermission())!=='granted')throw Error();
 if(token!==attempt)return;
 tilt=true;seen=0;baseR=null;addEventListener('deviceorientation',motion);tiltUI('Проверяю датчик…');
 setTimeout(()=>{if(token!==attempt)return;if(!seen){tilt=false;removeEventListener('deviceorientation',motion);tiltUI('Нет данных наклона. Используй кнопки.')}else tiltUI()},1800)
 }catch{tiltUI('Датчик недоступен. Можно играть кнопками.')}
}
function change(next){
 clear();state=next;document.body.dataset.state=next;document.activeElement?.blur();$('panel').hidden=true;soundMix()
}
function home(){window.speechSynthesis?.cancel();change('home');stats()}
function go(){
 if(!assets.kid?.complete||$('start').disabled)return;
 window.speechSynthesis?.cancel();sim=newRun();layoutCourse();fx=0;soundOn();effect(540,.17);resume()
}
function resume(){if(tilt&&seen){baseR=roll;baseP=pitch}change('run');prev=performance.now();hud();soundOn()}
function dialog(mode,label,title,html,action){
 change(mode);$('panel').hidden=false;$('label').textContent=label;$('heading').textContent=title;$('result').innerHTML=html;$('instructions').hidden=mode!=='guide';
 $('tilt').hidden=!(coarse&&['guide','pause'].includes(mode));$('tiltStatus').hidden=$('tilt').hidden;
 $('ok').textContent=action;$('ok').onclick=mode==='pause'?resume:go;$('panel').firstElementChild.scrollTop=0;$('ok').focus({preventScroll:true})
}
function pause(){dialog('pause','СПУСК ПРИОСТАНОВЛЕН','Пауза','<p>До пончиков ещё '+Math.ceil(lengthM-sim.dist)+' м</p>','ПРОДОЛЖИТЬ')}
$('start').onclick=go;$('hold').onclick=pause;$('back').onclick=home;
$('guide').onclick=()=>dialog('guide','ЗИМА 1997','Как играть','','ПОЕХАЛИ!');
if(coarse)$('detail').textContent='Рули кнопками или наклоном. Красная мишень на льду показывает, куда прилетит снежок.';
function finish(){
 const win=sim.end==='win',meters=Math.floor(sim.dist),t=sim.t,record=win?(!recordTime||t<recordTime):meters>best;
 best=Math.max(best,meters);save('best',best);if(win&&record){recordTime=t;save('time',t)}
 change(win?'arrive':'fall');fx=0;effect(win?1160:0,.56);if(!win){try{callHome()}catch{}}
}
function outcome(){
 let win=state==='arrive',t=sim.t.toFixed(1).replace('.',','),m=Math.floor(sim.dist);
 $('poster').innerHTML='<img src="img/'+(win?'win':'return')+'.webp" alt="'+(win?'Горячие пончики в пудре':'Бабушка зовёт домой')+'">';
 dialog('over',win?'ФИНИШ • '+t+' С':'ПРОЕХАНО '+m+' ИЗ '+lengthM+' М',win?'Пончики твои!':'Пора домой',win?
 '<p>За чистый спуск — целый кулёк!<br><strong>Лучшее время '+recordTime.toFixed(1).replace('.',',')+' с</strong></p>':
 '<p>'+crashText[sim.end]+'</p><p>Бабушка кричит из окна<br><strong>«'+shout+'»</strong></p>','ЕЩЁ РАЗ')
}
function hud(){
 $('speed').textContent=Math.round(sim.v*3.6);$('dist').textContent=Math.floor(sim.dist)+' / '+lengthM+' м';$('progress').style.width=sim.dist/lengthM*100+'%';
 if($('warn').textContent!==sim.hint){$('warn').textContent=sim.hint;if(sim.hint==='Снежки!')effect(1250,.2)}
 soundMix()
}
// The ice is a perspective road. Distances are in metres in the same space as the collision tests.
let seed=1997;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const flakes=Array.from({length:220},()=>[rand(),rand(),rand(),rand()*6]);
const scene=[];
for(let j=0;j<65;j++)for(let dir of [-1,1]){
 let type=j%4===0?'lamp':rand()>.81?'car':'tree';
 scene.push({z:11*j+rand()*4,type,x:dir*(type==='lamp'?4.8:type==='car'?5.95:5.4+rand()*2.8),h:type==='lamp'?4.6:type==='car'?1.42:2.4+rand()*3.2})
}
let scratches=Array.from({length:650},()=>[rand()*13-6.5,rand()*42,rand()*.085,rand()*.9+.1,rand()]);
let courseItems=[];
const pathX=z=>Math.sin(z*.051)*1.37+Math.sin(z*.087)*.39;
function point(x,d){
 let scale=unit/(3.85+d),dx=x-sim.x+pathX(sim.dist+d)-pathX(sim.dist);
 return [W/2+dx*scale,level+H*1.86/(3.85+d),scale]
}
function ellipse(x,y,rx,ry,fill){
 c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()
}
function stroke(x,y,u,v,w,color){
 c.lineWidth=w;c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function glow(x,y,r){
 let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#ffffd2');g.addColorStop(.12,'#ffca5fd6');g.addColorStop(.38,'#ff903343');g.addColorStop(1,'#fa791000');ellipse(x,y,r,r,g)
}
function paintBG(play){
 let img=assets.dvor;
 let h=play?Math.max(H*.94,W*.595):Math.max(H,W*.5628),w=h*img.width/img.height;
 let y=play?level-h*.636:(H-h)*.49;
 let x=(W-w)/2+(play?-sim.x*W*.013+Math.sin(sim.dist*.043)*W*.012:0);
 if(play){c.fillStyle='#173259';c.fillRect(0,0,W,H);c.fillStyle='#9facdc';c.fillRect(0,level,W,H-level)}
 c.drawImage(img,x,y,w,h)
}
function ground(){
 let g=c.createLinearGradient(0,level,0,H);
 g.addColorStop(0,'#93a5c600');g.addColorStop(.055,'#9fafde99');g.addColorStop(.18,'#9cafe0b5');g.addColorStop(.36,'#8295be80');g.addColorStop(.54,'#94a9d6');g.addColorStop(1,'#8295be');
 c.fillStyle=g;c.fillRect(-W*.1,level,W*1.2,H);
 // Raised edges of the chute and the thin polished sled grooves.
 for(let dir of [-1,1]){
 for(let [offset,size,col] of [[4,5,'#d7e2ff67'],[4,.18,'#dce4ffcd'],[3.88,.12,'#697da89c'],[3.62,.06,'#ecedff9c'],[3.18,.018,'#58658e98'],[2.72,.04,'#d8e4fe80'],[2.64,.05,'#7180a86b'],[1.85,.023,'#edf3ff9e'],[1.03,.04,'#67789868'],[.96,.02,'#e3ecffad'],[.5,.045,'#707bb156'],[.43,.019,'#ffffffe0']]){
 c.fillStyle=col;c.beginPath();
 for(let j=0;j<=120;j++){
 let m=j<=60?j:120-j,d=-1.3+.018*m*m,z=sim.dist+d;
 let x=offset+(j<=60?0:size)+.114*Math.sin(z*.32+dir+offset)+.05*Math.cos(z*.212);
 let [u,v]=point(dir*x,d);c.lineTo(u,v)
 }c.fill()
 }}
 for(let [x,z,w,len,shade] of scratches){
 let d=((z-sim.dist)%42+42)%42-1.25;
 let [u,v,k]=point(x,d);if(u< -80||u>W+80||v>H+150)continue;
 let [u2,v2]=point(x+(shade-.5)*.09,d+len*(Math.abs(x)>3.92?.29:1.5));
 stroke(u,v,u2,v2,Math.max(.55,k*w*(Math.abs(x)>3.92?.98:.28)),shade>.86?'#ffe7b746':shade>.53?'#f8f6ff76':'#364b8236')
 }
}
function drawAsset(name,x,y,w,h,flip=false){
 const img=assets[name];if(!w)w=h*img.width/img.height;
 if(flip){c.save();c.translate(x,y);c.scale(-1,1);c.drawImage(img,-w/2,-h,w,h);c.restore()}
 else c.drawImage(img,x-w/2,y-h,w,h)
}
function hazard(a,d){
 const type=a.type;
 let [x,y,k]=point(a.x,d),t=sim.t;
 if(a.type==='shop'){drawAsset('shop',x,y,0,k*3.4);return}
 if(type==='ball'){
 let [u,v,s]=point(a.sign*4.22,d);drawAsset('kid',u,v,0,s*1.36,a.sign>0);
 if(!a.locked)return;
 let p=clamp(1-d/a.range,0,1);
 c.fillStyle='#be2b213b';c.strokeStyle='#dc2a22';c.lineWidth=Math.max(2,k*.06);
 c.beginPath();c.ellipse(x,y,k*a.r,k*.36,0,0,Math.PI*2);c.fill();c.stroke();
 stroke(x-k*.42,y-k*.15,x+k*.42,y+k*.15,k*.085,'#d43b2b');stroke(x-k*.42,y+k*.15,x+k*.42,y-k*.15,k*.085,'#d43b2b');
 let bx=u+(x-u)*p,by=y-k*(1.13+Math.sin(Math.PI*p)*1.64);
 ellipse(bx+1,by+2,k*.175,k*.175,'#465470');ellipse(bx,by,k*.16,k*.16,'#fffefa');return
 }
 if(x< -k*4||x>W+4*k)return;
 if(type==='lamp'){
 let dir=Math.sign(a.x),u=x-k*.68*dir,v=y-k*4.55;
 stroke(x,y,x,y-k*4.3,.072*k,'#28334d');c.beginPath();c.moveTo(x,y-k*4.3);c.quadraticCurveTo(x,y-k*5,u,v);c.stroke();
 ellipse(u,v,k*.205,k*.1,'#263451');glow(u,v+.06*k,k*1.06);
 c.save();c.translate(x-dir*k*1.32,y);c.scale(1,.29);c.globalAlpha*=.36;glow(0,0,k*2.15);c.restore();return
 }
 if(type==='tree'||type==='car'){drawAsset(type,x,y,0,a.h*k,a.x<0);return}
 const r=k*a.r;
 ellipse(x,y,r*1.22,k*.2,'#37436962');
 if(type==='patch'||type==='pile'){
 c.save();c.translate(x,y);c.scale(r,k*.34);
 if(type==='patch'){
 for(let i=0;i<23;i++)ellipse(Math.sin(i*5.3)*.66,Math.cos(i*1.47)*.69,.39,.42,['#66564a','#484244','#564d4e','#6f5e4e'][i%4]);
 for(let i=0;i<18;i++)ellipse(Math.cos(i*2.37)*.83,Math.cos(i*6.85)*.74,.044,.07,'#ad9684')
 }else{
 for(let i=0;i<12;i++){let xx=Math.sin(i*7)*.74,yy=-1+Math.abs(xx)*.8+i*.08;ellipse(xx,yy,.39,.73,'#6377ad');ellipse(xx-.025,yy-.25,.4,.68,i%2?'#dae5ff':'#eef4ff')}
 }c.restore();return
 }
 if(type==='dog'||type==='granny'){
 let p=t*(type==='dog'?16:9);
 y-=Math.abs(Math.cos(p))*k*.069;c.translate(x,y);c.rotate(Math.sin(p)*.037);x=y=0
 }
 if(type==='janitor'){
   c.translate(x,y);if(a.face<0)c.scale(-1,1);c.rotate(.05*Math.sin(t*3.6+a.phase));
   let img=assets.janitor,h=1.84*k,w=h*img.width/img.height;
   c.drawImage(img,0,0,img.width,img.height*.68,-w*.5,-h,w,.68*h);
   c.drawImage(img,0,img.height*.68,img.width*.61,img.height*.32,-w*.5,-.32*h,.61*w,.32*h);
   c.translate(.11*w,-.32*h);c.rotate(.24*Math.cos(t*3.6+a.phase));
   c.drawImage(img,img.width*.61,img.height*.68,img.width*.39,img.height*.32,0,0,.39*w,.32*h);return
 }
 let h=k*({janitor:1.84,granny:1.65,man:1.61,sled:.94,dog:.87}[type]);
 drawAsset(type,x,y,0,h,a.face<0)
}
function world(){
 ground();
 for(const a of courseItems){
 let d=a.z-sim.dist;
 if(d< -1.08||d>61)continue;
 c.save();c.globalAlpha=clamp((61-d)/27,0,1);hazard(a,d);c.restore()
 }
}
function snow(dt,play){
 c.fillStyle='white';let v=play?sim.v:0;
 for(let f of flakes){
 let size=.3+f[2]*f[2]*1.95,off=f[2]*f[2]*.05;
 f[0]+=dt*((f[0]-.5)*v*.045+Math.sin(clock*.85+f[3])*.025-(play?sim.vx*.02:0));
 f[1]+=dt*(.025+off+(f[1]-.35)*v*.05);
 if(f[0]<0||f[0]>1||f[1]>1||f[1]<0){if(play){f[0]=Math.random()*.84+.08;f[1]=Math.random()*.66}else{f[0]=Math.random();f[1]=0}}
 c.globalAlpha=.22+f[2]*.65;c.beginPath();c.arc(f[0]*W,f[1]*H,size,0,Math.PI*2);c.fill()
 }c.globalAlpha=1
}
function hill(dt){
 if(state==='over'){paintBG(false);return}
 let play=!['home','guide'].includes(state),move=state==='run',crash=state==='fall'?Math.min(fx*1.8,1):0;
 c.save();
 if(play){c.translate(W/2,H/2);c.rotate(sim.vx*.006+crash*.27);c.scale(1.085,1.085);c.translate(-W/2,-H/2+crash*H*.16+Math.sin(sim.t*13)*sim.v*.16)}
 paintBG(play);if(play)world();c.restore();
 let w=Math.min(W*(play?.84:1.03),H*(play?.606:.79));
 let h=w*assets.rider.height/assets.rider.width;
 let dy=play?(.08+Math.sin(sim.t*19)*.012+(sim.fast?.19:sim.brake?-.075:0))*h:.045*h+Math.sin(clock*1.2)*1.3;
 c.save();c.translate(W/2+(play?sim.vx*w*.019:0),H+dy+crash*h);if(play)c.rotate(-sim.vx*.015);c.beginPath();c.moveTo(-w*.5,-h);c.lineTo(w*.5,-h);c.lineTo(w*.5,-h*.37);c.lineTo(w*.43,-h*.24);c.quadraticCurveTo(w*.381,-h*.16,w*.377,0);c.lineTo(-w*.377,0);c.quadraticCurveTo(-w*.381,-h*.16,-w*.43,-h*.24);c.lineTo(-w*.5,-h*.37);c.closePath();c.clip();drawAsset('rider',0,0,w,h);c.restore();
 snow(dt,move);
 if(crash){c.fillStyle='rgba(236,244,255,'+crash*.88+')';c.fillRect(0,0,W,H)}
}
function controls(dt){
 let steering=+on('right')-on('left'),gas=+on('fast')-on('brake');
 if(tilt&&seen&&performance.now()-seen<2000){
 let axis=v=>Math.sign(v)*clamp((Math.abs(v)-3)/14,0,1);
 steering=steering||axis(roll-baseR);gas=gas||axis(baseP-pitch)
 }
 for(let t=dt;t>0&&!sim.end;t-=1/90)step(sim,steering,gas,Math.min(1/90,t));
 hud();if(sim.end)finish()
}
function tick(now){
 let dt=clamp((now-prev)*.001,0,.11);prev=now;clock+=dt;
 if(state==='run')controls(dt);else if(state==='arrive'){sim.x*=Math.exp(-4*dt);sim.vx=0;fx+=dt;if(fx>1.12)outcome()}
 else if(state==='fall'){fx+=dt;if(fx>.68)outcome()}
 if(state!=='pause'&&state!=='over'||tick.last!==state||tick.w!==W||tick.h!==H)hill(dt);
 tick.last=state;tick.w=W;tick.h=H;requestAnimationFrame(tick)
}
function layoutCourse(){
 courseItems=[...scene,...sim.hazards,{type:'shop',x:0,z:lengthM+5.6}].sort((a,b)=>b.z-a.z)
}
function loadGame(){
 Promise.all(['dvor','rider','janitor','granny','dog','man','sled','shop','tree','car','kid'].map(k=>new Promise((resolve,reject)=>{
 const pic=assets[k]=new Image();pic.onload=resolve;pic.onerror=reject;pic.src='img/'+k+'.webp'
 }))).then(()=>{$('start').disabled=false;$('start').querySelector('span').textContent='ПОЕХАЛИ!';requestAnimationFrame(tick)}).catch(()=>{$('start').querySelector('span').textContent='ОБНОВИТЬ';$('start').onclick=()=>location.reload();$('start').disabled=false})
}
loadGame()
