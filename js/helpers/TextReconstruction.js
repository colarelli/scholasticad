/* ScholastiCAD — AGPL-3.0-or-later. Text recipe/resource witnesses, not geometry authority. */
(function(root){
 'use strict';
 // Font.generateShapes lazily adds glyph._cachedOutline. It is derived cache,
 // not part of the bundled typeface resource. All other JSON data participates.
 function resourceData(value){
  if(Array.isArray(value))return value.map(resourceData);
  if(value&&typeof value==='object'){var r={};Object.keys(value).sort().forEach(function(k){if(k!=='_cachedOutline')r[k]=resourceData(value[k]);});return r;}
  return value;
 }
 // SHA-256 over UTF-8 canonical resource JSON. Synchronous because the existing
 // ObjectLoader and Text reconstruction contract are synchronous. No network,
 // secure-context dependency, or mutable-font cache is required.
 var K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
 function rr(x,n){return(x>>>n)|(x<<(32-n));}
 function sha256(text){
  var bytes=new TextEncoder().encode(text),len=bytes.length,size=Math.ceil((len+9)/64)*64,b=new Uint8Array(size);b.set(bytes);b[len]=128;
  var d=new DataView(b.buffer);d.setUint32(size-8,Math.floor(len/536870912),false);d.setUint32(size-4,(len*8)>>>0,false);
  var h=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],w=new Uint32Array(64);
  for(var off=0;off<size;off+=64){
   for(var i=0;i<16;i++)w[i]=d.getUint32(off+i*4,false);
   for(i=16;i<64;i++){var x=w[i-15],y=w[i-2];w[i]=(w[i-16]+(rr(x,7)^rr(x,18)^(x>>>3))+w[i-7]+(rr(y,17)^rr(y,19)^(y>>>10)))>>>0;}
   var a=h[0],c=h[2],bb=h[1],e=h[4],f=h[5],g=h[6],hh=h[7],dd=h[3];
   for(i=0;i<64;i++){var t1=(hh+(rr(e,6)^rr(e,11)^rr(e,25))+((e&f)^(~e&g))+K[i]+w[i])>>>0,t2=((rr(a,2)^rr(a,13)^rr(a,22))+((a&bb)^(a&c)^(bb&c)))>>>0;hh=g;g=f;f=e;e=(dd+t1)>>>0;dd=c;c=bb;bb=a;a=(t1+t2)>>>0;}
   [a,bb,c,dd,e,f,g,hh].forEach(function(v,j){h[j]=(h[j]+v)>>>0;});
  }
  return h.map(function(n){return n.toString(16).padStart(8,'0');}).join('');
 }
 var fields=['font','text','size','height','curveSegments','bevelEnabled','bevelThickness','bevelSize','bevelSegments','steps'];
 function identity(font,id){return {id:id,algorithm:'sha256-canonical-typeface-json-v1',digest:'sha256:'+sha256(JSON.stringify(resourceData(font.data)))};}
 function track(g,font){Object.defineProperty(g,'_textRecipeFont',{value:font,configurable:true});return g;}
 function stamp(g,font,id){
  var p=g.textParams;p.bevelSegments=3;p.steps=1;
  p.reconstruction={version:1,generator:'three-r98-text-rotate-center-v1',fontResource:identity(font,id)};
  return track(g,font);
 }
 function edited(g,font,id,previous,explicitEdit){
  if(explicitEdit)return stamp(g,font,id);
  // Merely opening settings (or changing a display/pose field) must not
  // certify an old project against today's font resource.
  if(previous.reconstruction)g.textParams.reconstruction=JSON.parse(JSON.stringify(previous.reconstruction));
  ['bevelSegments','steps'].forEach(function(k){if(Object.prototype.hasOwnProperty.call(previous,k))g.textParams[k]=previous[k];});
  return track(g,font);
 }
 function fail(code){var e=new Error(code);e.code=code;throw e;}
 function verify(g){
  var p=g.textParams,w=p&&p.reconstruction;
  if(!w||w.version!==1||w.generator!=='three-r98-text-rotate-center-v1'||!g._textRecipeFont)fail('TEXT_RECIPE_UNQUALIFIED');
  if(fields.some(function(k){return !Object.prototype.hasOwnProperty.call(p,k);}))fail('TEXT_RECIPE_INCOMPLETE');
  var actual=identity(g._textRecipeFont,p.font),expected=w.fontResource;
  if(!expected||expected.id!==actual.id||expected.algorithm!==actual.algorithm||expected.digest!==actual.digest)fail('TEXT_FONT_RESOURCE_MISMATCH');
  return true;
 }
 function witness(object){
  var g=object.geometry;verify(g);var p=g.textParams;
  // First qualified typography resource/configuration. Missing glyph fallback
  // is normal legacy behavior, but is not part of this lifecycle witness.
  if(p.font!=='lato-regular'||typeof p.text!=='string'||!p.text.trim()||['size','height','curveSegments','bevelThickness','bevelSize','bevelSegments','steps'].some(function(k){return typeof p[k]!=='number'||!Number.isFinite(p[k]);})||typeof p.bevelEnabled!=='boolean'||p.bevelThickness<0||p.bevelSize<0||!(p.size>0)||!(p.height>0)||!Number.isInteger(p.curveSegments)||p.curveSegments<1||p.curveSegments>12||p.bevelSegments!==3||p.steps!==1||
   Array.from(p.text).some(function(c){return c!=='\n'&&!g._textRecipeFont.data.glyphs[c];}))fail('TEXT_CONFIGURATION_UNQUALIFIED');
  var options={font:new root.THREE.Font(resourceData(g._textRecipeFont.data))};
  fields.filter(function(k){return k!=='font'&&k!=='text';}).forEach(function(k){options[k]=p[k];});
  var replay=new root.THREE.TextGeometry(p.text,options);
  try{
   replay.applyMatrix(new root.THREE.Matrix4().compose(new root.THREE.Vector3(),new root.THREE.Quaternion().setFromEuler(new root.THREE.Euler(Math.PI*1.5,0,0,'XYZ')),new root.THREE.Vector3(1,1,1)));replay.center();
   (object.transformations||[]).forEach(function(m){replay.applyMatrix(new root.THREE.Matrix4().fromArray(m.elements||m));});
   if(replay.vertices.length!==g.vertices.length||replay.faces.length!==g.faces.length||!replay.vertices.every(function(v,i){return Object.is(v.x,g.vertices[i].x)&&Object.is(v.y,g.vertices[i].y)&&Object.is(v.z,g.vertices[i].z);})||!replay.faces.every(function(f,i){var t=g.faces[i];return f.a===t.a&&f.b===t.b&&f.c===t.c;}))fail('TEXT_RECONSTRUCTION_MISMATCH');
   return true;
  }finally{replay.dispose();}
 }
 root.ScholastiCADTextReconstruction=Object.freeze({resourceData:resourceData,sha256:sha256,identity:identity,track:track,stamp:stamp,edited:edited,verify:verify,witness:witness,fields:Object.freeze(fields.slice())});
})(typeof window!=='undefined'?window:globalThis);
