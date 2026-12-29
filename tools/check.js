/* Data and pitch checks, no graphics:  node tools/check.js [--file i-xx.js] [--pitch] [--ids a,b] */
const args=process.argv.slice(2);const fi=args.indexOf('--file');const files=fi>=0?[args[fi+1]]:null;
const {H}=require('./load.js')(files);
const idi=args.indexOf('--ids');const ids=idi>=0?args[idi+1].split(','):H.items.map(i=>i.id);
const errs=[];const bi=(id,s,w)=>{if(typeof s!=='string'||s.indexOf('|')<0)errs.push(id+': '+w+' not bilingual')};
for(const id of ids){const it=H.byId[id];if(!it){errs.push(id+': not registered');continue;}
 for(const k of ['fam','region','e','n','what','how','nums','when','year','place','hist','famous','facts','care','quiz','wiki','media','voice','chain','steps','build','tune','view'])if(it[k]==null)errs.push(id+': missing '+k);
 if(!it.pads&&!it.range)errs.push(id+': needs pads or range');
 ['n','what','how','hist','care','when'].forEach(k=>it[k]&&bi(id,it[k],k));(it.steps||[]).forEach((s,i)=>bi(id,s.c,'step '+i));(it.facts||[]).forEach((s,i)=>bi(id,s,'fact'));(it.famous||[]).forEach(s=>bi(id,s,'famous'));
 (it.quiz||[]).forEach((q,i)=>{bi(id,q[0],'quiz');bi(id,q[3],'quiz why');if(q[1].length!==3||!(q[2]>=0&&q[2]<3))errs.push(id+': quiz '+i+' shape')});
 if(it.quiz&&it.quiz.length!==3)errs.push(id+': 3 quiz questions');
 if(!H.FAMS.some(f=>f[0]===it.fam))errs.push(id+': bad fam');
 if(!['cn','sea','asia','in','me','af','la','eu','na','oc'].includes(it.region))errs.push(id+': bad region');
 if(it.steps&&(it.steps.length<4||it.steps.length>5))errs.push(id+': 4-5 steps');
 const pads=H.padsOf(it);if(!pads.length)errs.push(id+': no pads');
 if(pads.length>24)errs.push(id+': too many pads');
 const tune=H.tuneOf(it);if(tune.length<6)errs.push(id+': tune too short');
 for(const t of tune){if(!t.rest&&!t.pad)errs.push(id+': tune token '+t.tok+' matches no pad');
  if(t.pad&&!it.pads&&(t.pad.m<it.range[0]||t.pad.m>it.range[1]))errs.push(id+': tune note '+t.tok+' outside range');}
}
/* ---- pitch ---- */
function yin(d,sr,f){ // search around the expected period only, +/- 35%
 const lo=Math.max(2,Math.floor(sr/f/1.35)),hi=Math.ceil(sr/f*1.35),W=Math.min(Math.floor(d.length/2),Math.max(2048,hi*4));
 let st=Math.floor(sr*0.12);if(st+W+hi>=d.length)st=Math.max(0,d.length-W-hi-1);
 const df=new Float64Array(hi+2);for(let t=1;t<=hi+1;t++){let s=0;for(let i=0;i<W;i++){const x=d[st+i]-d[st+i+t];s+=x*x}df[t]=s}
 let best=lo;for(let t=lo;t<=hi;t++)if(df[t]<df[best])best=t;
 const a=df[best-1],b=df[best],c=df[best+1];const p=(a-c)/(2*(a-2*b+c)||1);return sr/(best+(isFinite(p)?p:0));}
function dft(d,sr,f){let re=0,im=0;const st=Math.floor(sr*0.03),N=Math.min(d.length-st,Math.floor(sr*0.7));const w=2*Math.PI*f/sr;
 for(let i=0;i<N;i++){const h=0.5-0.5*Math.cos(2*Math.PI*i/(N-1));re+=d[st+i]*h*Math.cos(w*i);im+=d[st+i]*h*Math.sin(w*i)}return Math.hypot(re,im)/N}
function peak(d,sr,f){let bf=f,bv=0;for(let c=-100;c<=100;c+=5){const g=f*Math.pow(2,c/1200),v=dft(d,sr,g);if(v>bv){bv=v;bf=g}}
 for(let c=-6;c<=6;c+=1){const g=bf*Math.pow(2,c/1200),v=dft(d,sr,g);if(v>bv){bv=v;bf=g}}
 /* how strong is this compared with the loudest thing anywhere */
 let mx=bv;for(let g=f*0.45;g<Math.min(f*7,sr*0.45);g*=1.012){const v=dft(d,sr,g);if(v>mx)mx=v}
 return {f:bf,rel:bv/mx};}
if(args.includes('--pitch')){
 let n=0,worst=0;const bad=[];
 for(const id of ids){const it=H.byId[id];if(!it)continue;
  let pads=H.padsOf(it);
  if(!it.pads){const r=[];for(let m=it.range[0];m<=it.range[1];m+=Math.max(1,Math.floor((it.range[1]-it.range[0])/6)))r.push(H.padFor(it,{m}));r.push(H.padFor(it,{m:it.range[1]}));pads=r;}
  let mx=0,cnt=0;
  for(const p of pads){const v=H.voiceOf(it,p);if(p.m==null||v.type==='noise'||v.nopitch)continue;
   const f=H.freqOf(it,p,1);const s=window.MSYNTH.render(v,f,{rate:32000,dur:H.sustains(it,p)?1.1:undefined,vel:0.75});
   let est,rel=1;const harmonic=['pluck','sustain','synth','theremin','piano'].includes(v.type)&&!v.mix;
   if(harmonic)est=yin(s.data,s.rate,f);else{const q=peak(s.data,s.rate,f);est=q.f;rel=q.rel;}
   let c=1200*Math.log2(est/f);
   if(harmonic&&Math.abs(c)>20){const q=peak(s.data,s.rate,f);if(Math.abs(1200*Math.log2(q.f/f))<=20&&q.rel>0.5){c=1200*Math.log2(q.f/f)}}
   n++;cnt++;mx=Math.max(mx,Math.abs(c));worst=Math.max(worst,Math.abs(c));
   const lim=v.type==='piano'?15:v.type==='theremin'?35:18;
   if(Math.abs(c)>lim||rel<0.25)bad.push(`${id} ${p.n||p.m} want ${f.toFixed(1)}Hz got ${est.toFixed(1)} (${c.toFixed(0)} cents, strength ${rel.toFixed(2)})`);
   let pk=0;for(const x of s.data)pk=Math.max(pk,Math.abs(x));if(!(pk>0.03&&pk<=1))errs.push(id+' '+(p.n||p.m)+': peak level '+pk);
  }
  console.log(id.padEnd(16),cnt,'notes, worst',mx.toFixed(1),'cents');
 }
 console.log('checked',n,'notes; worst',worst.toFixed(1),'cents');
 if(bad.length)console.log('PITCH PROBLEMS:\n'+bad.slice(0,40).join('\n'));
 /* noise / unpitched pads must at least make a sound */
 for(const id of ids){const it=H.byId[id];if(!it)continue;for(const p of H.padsOf(it)){const v=H.voiceOf(it,p);if(p.m==null||v.type==='noise'){const s=window.MSYNTH.render(v,H.freqOf(it,p,1),{rate:32000});let pk=0;for(const x of s.data)pk=Math.max(pk,Math.abs(x));if(!(pk>0.03&&pk<=1))errs.push(id+' '+p.k+': silent or broken ('+pk+')');}}}
}
console.log(errs.length?[...new Set(errs)].slice(0,60).join('\n'):'no data errors','|',ids.length,'instruments');
