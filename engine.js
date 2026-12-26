'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lengthM=660;
const names={granny:'Бабушка переходит горку',janitor:'Осторожно, метла!',dog:'Собака с палкой!',man:'Снеговик',sled:'Санки на пути',patch:'Проталина',pile:'Рыхлый снег',ball:'Снежки!'};
const crashText={granny:'У бабушки преимущество. Всегда.',janitor:'Дворник подмёл и тебя заодно.',dog:'Уступи дорогу хвостатому!',man:'У снеговика теперь два носа.',sled:'Санки тоже хотели покататься.',patch:'На асфальте ледянка не едет.',pile:'Сугроб оказался глубже, чем казалось.',ball:'Снежок угодил прямо за шиворот!'};
function course(){
const rows=[
[36,'man',0,.64],[63,'sled',-1.8,.88],[86,'patch',1.6,1.17],
[115,'granny',0,.49],[142,'pile',-1.4,1.12],[166,'janitor',1.4,.89],
[194,'ball',0,1.17],[216,'man',-1.3,.67],[216,'sled',2.55,.8],
[244,'dog',0,.82],[276,'patch',-.4,1.27],[299,'ball',0,1.12],
[320,'pile',2.3,1],[320,'pile',-2.3,1],[344,'janitor',-1.3,.86],
[368,'granny',0,.47],[397,'sled',1.88,.86],[397,'man',-2.2,.65],
[422,'ball',0,1.12],[442,'dog',0,.8],[470,'patch',-1.8,1.26],
[470,'pile',2.5,.72],[495,'janitor',.15,.9],[520,'ball',0,1.13],
[540,'ball',0,1.1],[562,'man',-.6,.64],[562,'sled',2.4,.85],
[585,'granny',0,.48],[610,'patch',1,1],[610,'pile',-2.65,.77],[631,'dog',0,.79]];
return rows.map(([z,type,x,r],i)=>({z,type,x,r,home:x,sign:i%2?1:-1,face:1,phase:i*5.7,locked:false}));
}
function newRun(){return {dist:0,x:0,v:3.5,vx:0,t:0,hazards:course(),near:null,end:'',hint:'',brake:false,fast:false}}
function step(s,steer,gas,dt){
 if(s.end)return;
 s.t+=dt;s.fast=gas>.16;s.brake=gas<-.16;
 let target=11.6+3.2*s.dist/lengthM+gas*(gas>0?5.4:8.2);
 s.v+=(target-s.v)*(1-Math.exp(-dt*(s.brake?3.1:.92)));
 s.dist+=s.v*dt;
 s.vx+=(steer*5.8-s.vx)*(1-Math.exp(-dt*12));
 s.x=clamp(s.x+s.vx*dt,-3.38,3.38);
 s.near=null;s.hint='';
 for(const a of s.hazards){
  let d=a.z-s.dist;if(d<-.9||d>85) continue;
  const k=a.type;
  if(k==='dog'||k==='granny'){
    let p=s.t*(k==='dog'?1.09:.49)+a.phase;
    a.x=3.38*Math.sin(p);a.face=Math.cos(p)>0?1:-1;
  }
  if(k==='janitor'){a.face=a.home>0?-1:1;a.x=a.home+.46*Math.sin(s.t*3.6+a.phase)}
  if(k==='ball'&&!a.locked){
    a.x=s.x;
    if(d<Math.max(s.v*1.78,12)){a.locked=true;a.range=d;a.sign=s.x>0?-1:1}
  }
  if(d>0&&(!s.near||Math.abs(s.x-a.x)<Math.abs(s.x-s.near.x)&&s.near.z===a.z))s.near=a;
  if(d<=.35&&d>=-.38&&Math.abs(s.x-a.x)<a.r+.32){s.end=k;return}
 }
 if(s.near){const a=s.near,d=a.z-s.dist;
 if(a.type==='ball' ? a.locked : d<Math.max(14,s.v*2.0))s.hint=names[a.type]}
 if(s.dist>=lengthM){s.dist=lengthM;s.end='win'}
}
