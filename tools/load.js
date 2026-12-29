/* load the app's scripts into Node (no browser). Returns H. */
const fs=require('fs'),vm=require('vm'),path=require('path');
const DEPS='/home/user/deps/node_modules/';
const {createCanvas}=require(DEPS+'@napi-rs/canvas');
const SRC=path.resolve(__dirname,'../src');
module.exports=function(files){
 const T=require(SRC+'/lib/three.min.js');
 global.window=global;global.self=global;global.THREE=T;global.devicePixelRatio=1;
 const noop={addEventListener(){},removeEventListener(){}};
 global.document={createElement:()=>createCanvas(1,1),createElementNS:()=>createCanvas(1,1),addEventListener(){},hidden:false,...{}};
 window.MSYNTH=require(SRC+'/js/synth.js');
 const all=fs.readdirSync(SRC+'/js').filter(f=>/^i-.*\.js$/.test(f)).sort();
 const want=files&&files.length?files:all;
 for(const f of ['kit.js','core.js','fam.js','mk.js','engine.js',...want]){
  vm.runInThisContext(fs.readFileSync(SRC+'/js/'+f,'utf8'),{filename:f});
 }
 return {H:window.H360,T,createCanvas,SRC,DEPS};
};
