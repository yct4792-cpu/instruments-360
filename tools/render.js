/* Render scenes to PNG with headless-gl (no browser):
   xvfb-run -a -s "-ac -screen 0 1280x1024x24" node tools/render.js --file i-xx.js [--ids a,b] [--steps] [--thumbs]
   -> test/shots/<id>-real.png, -xray.png, -s0.png ...   Environment reflections are approximated with extra lights. */
const fs=require('fs'),path=require('path');
const args=process.argv.slice(2);const fi=args.indexOf('--file');const files=fi>=0?[args[fi+1]]:null;
const L=require('./load.js')(files);const {H,T,createCanvas}=L;const createGL=require(L.DEPS+'gl');
const steps=args.includes('--steps'),thumbs=args.includes('--thumbs');
const OUT=thumbs?path.join(L.SRC,'img'):path.resolve(__dirname,'../test/shots');fs.mkdirSync(OUT,{recursive:true});
const idi=args.indexOf('--ids');const ids=idi>=0?args[idi+1].split(','):H.items.map(i=>i.id);
const W=thumbs?344:390,HH=thumbs?344:430,SS=2;
const gl=createGL(W*SS,HH*SS,{preserveDrawingBuffer:true});
const canvas={width:W*SS,height:HH*SS,style:{},addEventListener(){},removeEventListener(){},getContext:()=>gl};
const R=new T.WebGLRenderer({canvas,context:gl});R.setSize(W*SS,HH*SS,false);
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=0.92;
function prepare(scene){scene.traverse(o=>{const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];for(const m of ms){
 const t=m.map;if(t){if(t.image&&t.image.getContext)t.userData.cv=t.image;const c=t.userData.cv;if(c&&(t.image===c||t.userData.ver!==t.version)){t.image=c.getContext('2d').getImageData(0,0,c.width,c.height);t.needsUpdate=true;t.userData.ver=t.version;}}
 /* no environment map here: tone metals down a little so they do not render black */
 if(m.isMeshStandardMaterial&&!m.userData.adj){m.userData.adj=1;if(m.metalness>0.55){m.metalness=0.55;m.roughness=Math.max(m.roughness,0.28);}}}});}
const up=createCanvas(W*SS,HH*SS),ug=up.getContext('2d'),down=createCanvas(W,HH),dg=down.getContext('2d');
const buf=new Uint8Array(W*SS*HH*SS*4);
function shot(w,cam,file,jpg){prepare(w.scene);R.render(w.scene,cam);gl.readPixels(0,0,W*SS,HH*SS,gl.RGBA,gl.UNSIGNED_BYTE,buf);
 const id=ug.createImageData(W*SS,HH*SS);const n=W*SS*4;for(let y=0;y<HH*SS;y++)id.data.set(buf.subarray((HH*SS-1-y)*n,(HH*SS-y)*n),y*n);
 ug.putImageData(id,0,0);dg.drawImage(up,0,0,W,HH);fs.writeFileSync(file,jpg?down.toBuffer('image/jpeg',80):down.toBuffer('image/png'));}
const errs=[];const cam=new T.PerspectiveCamera(36,W/HH,0.1,80);
for(const id of ids){const it=H.byId[id];if(!it){errs.push(id+': not registered');continue;}
 try{
  const n=it.steps.length;
  const one=(i,view,name)=>{
   const S=H.newState(it);const w=H.makeWorld(it,S,null);
   const e1=new T.DirectionalLight('#ffffff',0.35);e1.position.set(0,2,9);const e2=new T.DirectionalLight('#fff2dd',0.3);e2.position.set(8,3,-1);w.scene.add(e1,e2,new T.AmbientLight('#ffffff',0.08));
   S.step=i;S.on=i>=1;S.k=S.on?1:0;const x=view==='xray'||(view==='auto'&&!!it.steps[i].xray);S.xray=x;H.setXray(w,x);
   const pads=H.padsOf(it);const run=(dt,c)=>{for(let q=0;q<c;q++){H.advance(S,dt);S.force=true;for(const u of w.K.updates)u(S);}};
   run(0.2,8);
   if(S.on){const p=pads[Math.floor(pads.length/2)];H.strike(it,w,S,{i:p.i,k:p.k,m:p.m,v:p.v,n:p.n,dur:1},0.8);run(1/60,10);}
   const c=H.camFor(it,i,W/HH);if(thumbs){c.r*=0.93;}
   cam.position.set(c.at.x+c.r*Math.sin(c.ph)*Math.sin(c.th),c.at.y+c.r*Math.cos(c.ph),c.at.z+c.r*Math.sin(c.ph)*Math.cos(c.th));cam.lookAt(c.at);cam.updateMatrixWorld();
   shot(w,cam,path.join(OUT,name),thumbs);
   if(name.endsWith('-real.png')){ /* every tap target must lead to a pad */
     if(!w.K.plays.length)errs.push(id+': nothing in the model can be tapped (K.play)');
     for(const p of w.K.plays)if(!H.padFor(it,p.pad))errs.push(id+': tap target refers to unknown pad '+JSON.stringify(p.pad));
     for(const l of w.K.labels)if(String(l.text).indexOf('|')<0)errs.push(id+': label not bilingual');
     if(!w.K.labels.length)errs.push(id+': no labels');
     for(const p of pads){H.strike(it,w,S,{i:p.i,k:p.k,m:p.m,v:p.v,n:p.n,dur:0.2},0.8);run(1/30,2);}
   }
   H.disposeWorld(w);
  };
  if(thumbs)one(n-1,'real',id+'.jpg');
  else{one(n-1,'real',id+'-real.png');one(Math.min(2,n-1),'xray',id+'-xray.png');if(steps)for(let s=0;s<n;s++)one(s,'auto',id+'-s'+s+'.png');}
  process.stdout.write(id+' ');
 }catch(e){errs.push(id+': '+e.stack.split('\n').slice(0,4).join(' | '))}
}
console.log('\n'+(errs.length?[...new Set(errs)].slice(0,40).join('\n'):'no errors'),'|',ids.length,'instruments');
process.exit(0);
