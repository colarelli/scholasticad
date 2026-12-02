/* ScholastiCAD — AGPL-3.0-or-later. Transient finite authority ingress only. */
(function(root){
 'use strict';
 var view=new DataView(new ArrayBuffer(8));
 function fail(code,message){var e=new Error(message||code);e.code=code;throw e;}
 function dyadic(value){
  if(typeof value!=='number'||!Number.isFinite(value))fail('EXACT_PROMOTION_INPUT_INVALID','Finite binary64 coordinate required');
  if(value===0)return '0/1';
  if(typeof BigInt!=='function')fail('EXACT_CODEC_UNAVAILABLE','Exact dyadic integer arithmetic unavailable');
  var one=BigInt(1),zero=BigInt(0);
  view.setFloat64(0,value,false);var hi=view.getUint32(0,false),lo=view.getUint32(4,false),exp=(hi>>>20)&2047;
  var n=(BigInt(hi&1048575)<<BigInt(32))|BigInt(lo),power=exp===0?-1074:exp-1023-52;
  if(exp!==0)n|=one<<BigInt(52);
  while(power<0&&(n&one)===zero){n>>=one;power++;}
  var d=one;if(power>=0)n<<=BigInt(power);else d<<=BigInt(-power);
  if(hi>>>31)n=-n;return n.toString()+'/'+d.toString();
 }
 // Explicit lifecycle witnesses, not a claim that every triangular primitive
 // has ordinary persistence. Constructors here mirror ObjectLoader's recipes.
 // Replays are admission proofs only; payloads always use the owned vertices.
 var recipes=Object.freeze({
  BoxGeometry:{constructor:'BoxGeometry',args:['width','height','depth','widthSegments','heightSegments','depthSegments']},
  CylinderGeometry:{constructor:'CylinderGeometry',args:['radiusTop','radiusBottom','height','radialSegments','heightSegments','openEnded','thetaStart','thetaLength']},
  PrismapoligonaleGeometry:{constructor:'CylinderGeometry',args:['radiusTop','radiusBottom','height','radialSegments','heightSegments','openEnded','thetaStart','thetaLength'],fallbacks:{radiusTop:10,radiusBottom:10,height:20,radialSegments:6,heightSegments:1,openEnded:false,thetaStart:0,thetaLength:Math.PI*2},preserveZero:['radiusTop','radiusBottom']},
  ConeGeometry:{constructor:'ConeGeometry',args:['radius','height','radialSegments','heightSegments','openEnded','thetaStart','thetaLength']},
  SphereGeometry:{constructor:'SphereGeometry',args:['radius','widthSegments','heightSegments','phiStart','phiLength','thetaStart','thetaLength']},
  TorusGeometry:{constructor:'TorusGeometry',args:['radius','tube','radialSegments','tubularSegments','arc'],baseRotation:true},
  ScholafabraLogoGeometry:{constructor:'ScholafabraLogoGeometry',args:['size','height','segments','bevelEnabled','bevelThickness','bevelSize','bevelSegments','heightSegments','showPittogramma','showLettering']},
  SimpleRulerGeometry:{constructor:'SimpleRulerGeometry',args:['length','width','height','units','showNumbers','reversed','roundCorners'],configuration:{length:100,width:25,height:2.5,units:'centimeters',showNumbers:false,reversed:false,roundCorners:0,negativeMarks:false,tickWidth:0.4,enableChamfer:false,chamferDepth:3,negativeDepth:0.8,mmTickExtra:0,baseWall:1},options:['negativeMarks','tickWidth','enableChamfer','chamferDepth','negativeDepth','mmTickExtra','baseWall']}
 });
 // Existing Text resource/recipe witness proves reconstruction only. The
 // transient authority still comes from this object's owned vertices/faces.
 function textWitness(o){try{return root.ScholastiCADTextReconstruction.witness(o);}catch(e){return false;}}
 function supports(o){
  var g=o&&o.geometry,recipe=g&&recipes[g.type];
  if(recipe&&recipe.configuration&&(!g.parameters||Object.keys(recipe.configuration).some(function(k){return g.parameters[k]!==recipe.configuration[k];})||Object.keys(g.parameters).some(function(k){return !Object.prototype.hasOwnProperty.call(recipe.configuration,k);})))return false;
  if(g&&g.type==='ScholafabraLogoGeometry'){
   var p=g.parameters;
   var logoArgs=recipes.ScholafabraLogoGeometry.args;
   if(!p||Object.keys(p).length!==logoArgs.length||logoArgs.some(function(k){return !Object.prototype.hasOwnProperty.call(p,k);})||p.size!==40||p.height!==10||p.segments!==10||p.bevelEnabled!==false||p.bevelThickness!==0||p.bevelSize!==0||p.bevelSegments!==0||p.heightSegments!==1||p.showPittogramma!==true||(p.showLettering!==false&&p.showLettering!==true))return false;
  }
  return !!g&&o.isMesh&&o.material&&!Array.isArray(o.material)&&root.ScholastiCADGeometryAuthority.get(o).kind==='legacy-mesh'&&(Object.prototype.hasOwnProperty.call(recipes,g.type)||g.type==='ImportedGeometry'||g.type==='TextGeometry'&&textWitness(o))&&
   !o.children.length&&!o.hole&&!o.replicaOf&&!o.replicaMaster&&!o._isometrieMerge&&!o._fromIsometrie&&!o.modifierStack&&
   !g.twist&&!g.bend&&!g.taper&&!g.modifierGeometryRepresentation&&!g.roundSize&&!(g.type==='ImportedGeometry'&&g.parameters);
 }
 function stable(value){if(Array.isArray(value))return value.map(stable);if(value&&typeof value==='object'){var r={};Object.keys(value).sort().forEach(function(k){r[k]=stable(value[k]);});return r;}return value;}
 function inspect(o){
  if(!supports(o))fail('EXACT_PROMOTION_UNSUPPORTED','No qualified stable-leaf lifecycle witness');
  // The legacy loader replays recorded vertex transforms, not arbitrary root
  // quaternion/scale setters. Do not publish a job whose Undo loses its pose.
  // Normal APP gizmo commit already bakes/replays legacy R/S before this layer;
  // promotion itself never performs that bake.
  if(o.quaternion.x!==0||o.quaternion.y!==0||o.quaternion.z!==0||Math.abs(o.quaternion.w)!==1||o.scale.x!==1||o.scale.y!==1||o.scale.z!==1)fail('EXACT_TRANSFORM_NOT_PERSISTABLE','Legacy external rotation/scale requires a qualified APP transform commit');
  var g=o.geometry;if(!Array.isArray(g.vertices)||!Array.isArray(g.faces)||!g.vertices.length||!g.faces.length||g.vertices.length>200000||g.faces.length>400000)fail('EXACT_PROMOTION_INPUT_INVALID','Indexed Geometry triangles required');
  var vertices=g.vertices.map(function(v){return [v.x,v.y,v.z].map(function(x){if(typeof x!=='number'||!Number.isFinite(x))fail('EXACT_PROMOTION_INPUT_INVALID','Non-finite vertex');return x===0?0:x;});});
  var faces=g.faces.map(function(f){var a=[f.a,f.b,f.c];if(f.d!==undefined||!a.every(function(i){return Number.isInteger(i)&&i>=0&&i<vertices.length;}))fail('EXACT_PROMOTION_INPUT_INVALID','Invalid Face3 index');return a;});
  if(o.parent&&root.ScholastiCADExactPoseCheckpoint){
   var matrix=new root.THREE.Matrix4().fromArray(root.ScholastiCADExactPoseCheckpoint.capture(o).matrix);
   if(vertices.some(function(v){return new root.THREE.Vector3().fromArray(v).applyMatrix4(matrix).y<0;}))fail('EXACT_TRANSFORM_NOT_PERSISTABLE','Legacy below-workplane state is not Undo-qualified by the current floor policy');
  }
  if(g.type==='TextGeometry'){
   // supports() already verified font identity, complete qualified recipe,
   // glyph coverage and strict ordered binary64 reconstruction.
  }else if(Object.prototype.hasOwnProperty.call(recipes,g.type)){
   // Admission only: current legacy History regenerates parameterized leaves.
   // The actual source below remains the owned vertices/indices, never this
   // temporary reconstruction. Refuse unrecorded finite edits instead of
   // promising an Undo that the existing serializer cannot reproduce.
   var p=g.parameters,recipe=recipes[g.type];if(!p)fail('EXACT_PROMOTION_UNSUPPORTED','Primitive parameter snapshot missing');
   var args=recipe.args.map(function(k){var value=p[k];if(recipe.fallbacks&&!value&&!(value===0&&recipe.preserveZero.includes(k)))return recipe.fallbacks[k];return value;});
   if(recipe.options){var options={};recipe.options.forEach(function(k){options[k]=p[k];});args.push(options);}
   var replay=new (Function.prototype.bind.apply(root.THREE[recipe.constructor],[null].concat(args)))();
   if(recipe.baseRotation){var rotation=new root.THREE.Quaternion().setFromEuler(new root.THREE.Euler(Math.PI*1.5,0,0,'XYZ'));replay.applyMatrix(new root.THREE.Matrix4().compose(new root.THREE.Vector3(),rotation,new root.THREE.Vector3(1,1,1)));}
   (o.transformations||[]).forEach(function(m){replay.applyMatrix(new root.THREE.Matrix4().fromArray(m.elements||m));});
   var same=replay.vertices.length===vertices.length&&replay.faces.length===faces.length&&replay.vertices.every(function(v,i){return v.x===vertices[i][0]&&v.y===vertices[i][1]&&v.z===vertices[i][2];})&&replay.faces.every(function(f,i){return f.a===faces[i][0]&&f.b===faces[i][1]&&f.c===faces[i][2];});replay.dispose();
   if(!same)fail('EXACT_PROMOTION_UNSUPPORTED','Finite edits are not reproduced by the qualified legacy History recipe');
  }else{
   for(var axis=0;axis<3;axis++){var lo=Infinity,hi=-Infinity;vertices.forEach(function(v){lo=Math.min(lo,v[axis]);hi=Math.max(hi,v[axis]);});if(lo+hi!==0)fail('EXACT_PROMOTION_UNSUPPORTED','ImportedGeometry must already be centered for the existing loader');}
  }
  // Collision-free structural fingerprint (not a probabilistic hash). Every
  // binary64 bit and index participates; zero sign alone is canonicalized.
  var bits=[];vertices.forEach(function(v){v.forEach(function(x){view.setFloat64(0,x,false);bits.push(view.getUint32(0,false).toString(16).padStart(8,'0')+view.getUint32(4,false).toString(16).padStart(8,'0'));});});
  var metadata=JSON.stringify(stable({type:g.type,parameters:g.type==='TextGeometry'?g.textParams:g.parameters||null,transformations:(o.transformations||[]).map(function(m){return m.elements||m;})}));
  return {geometry:g,vertices:vertices,faces:faces,fingerprint:metadata+'|'+bits.join('')+'|'+faces.map(function(f){return f.join(',');}).join(';')};
 }
 function fingerprint(o){return inspect(o).fingerprint;}
 function capture(o){
  if(!root.ScholastiCADGeometryAuthority.enabled())fail('EXACT_AUTHORITY_DISABLED');
  var start=performance.now(),data=inspect(o),traversed=performance.now();
  var budget=0,coordinates=data.vertices.map(function(v){var row=v.map(dyadic).join(' ');budget+=row.length+1;if(budget>32*1024*1024)fail('EXACT_PROMOTION_INPUT_INVALID','Canonical payload exceeds existing codec byte bound');return row;}),converted=performance.now();
  var payload='HYPER-RATIONAL-001\n'+data.vertices.length+' '+data.faces.length+'\n'+coordinates.concat(data.faces.map(function(f){return f.join(' ');})).join('\n')+'\n',encoded=performance.now();
  if(payload.length>32*1024*1024)fail('EXACT_PROMOTION_INPUT_INVALID','Canonical payload exceeds existing codec byte bound');
  var authority=root.ScholastiCADGeometryAuthority.createExact({payload:payload});
  return {authority:authority,geometry:data.geometry,fingerprint:data.fingerprint,diagnostics:{vertices:data.vertices.length,triangles:data.faces.length,finiteBytes:data.vertices.length*24+data.faces.length*12,payloadBytes:payload.length,traversalMs:traversed-start,dyadicMs:converted-traversed,encodingMs:encoded-converted,totalMs:performance.now()-start}};
 }
 function unchanged(o,capture){var start=performance.now();try{return o.geometry===capture.geometry&&fingerprint(o)===capture.fingerprint;}catch(e){return false;}finally{capture.diagnostics.verifyMs=(capture.diagnostics.verifyMs||0)+performance.now()-start;}}
 function normalize(o,client,id,revision){
  if(root.ScholastiCADGeometryAuthority.get(o).kind==='hypermesh-exact')return{operand:client.operandFromObject(o,id,revision),promoted:null};
  var promoted=capture(o),pose=root.ScholastiCADExactPoseCheckpoint.capture(o);
  return{operand:client.operand(promoted.authority,id,revision,pose.matrix),promoted:promoted};
 }
 root.ScholastiCADLegacyExactPromotion=Object.freeze({dyadic:dyadic,supports:supports,fingerprint:fingerprint,capture:capture,unchanged:unchanged,normalize:normalize});
})(typeof window!=='undefined'?window:globalThis);
