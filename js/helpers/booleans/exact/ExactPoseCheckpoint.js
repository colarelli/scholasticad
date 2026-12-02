/* ScholastiCAD — AGPL-3.0-or-later. Experimental, observational pose witnesses.
 * No geometric epsilon and no pose mutation. SelectionGroup frame changes are
 * accepted only by exact replay of the APP's multiply/decompose/compose path.
 * A numeric neighbourhood cannot distinguish a one-ULP edit from roundoff. */
(function(root){
 'use strict';
 var T=root.THREE,states=new WeakMap(),records=new WeakMap(),identities=new WeakMap();
 function identity(o){if(!identities.has(o))identities.set(o,{});return identities.get(o);}
 function same(a,b){return a.length===b.length&&a.every(function(v,i){return v===b[i];});}
 function zero(v){return v===0?0:v;}
 function fail(code){var e=new Error('Operand frame is not qualified by APP positive TRS persistence');e.code=code||'EXACT_TRANSFORM_NOT_PERSISTABLE';throw e;}
 function refusal(e){return ['EXACT_TRANSFORM_NOT_PERSISTABLE','EXACT_TRANSFORM_UNSUPPORTED','EXACT_PROMOTION_UNSUPPORTED','EXACT_PROMOTION_INPUT_INVALID'].includes(e.code);}
 function quaternion(q){
  var a=[q.x,q.y,q.z,q.w].map(zero),order=[3,0,1,2],sign=1;
  for(var i=0;i<4;i++){if(a[order[i]]!==0){sign=a[order[i]]<0?-1:1;break;}}
  return a.map(function(v){return zero(sign*v);}); // no renormalization
 }
 function trs(o){return o.position.toArray().concat(quaternion(o.quaternion),o.scale.toArray()).map(zero);}
 function parts(m){var p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();m.decompose(p,q,s);return p.toArray().concat(quaternion(q),s.toArray()).map(zero);}
 function world(o){
  var chain=[],m=new T.Matrix4();for(var p=o;p;p=p.parent)chain.unshift(p);
  chain.forEach(function(p){var local=p.matrixAutoUpdate===false?p.matrix:new T.Matrix4().compose(p.position,p.quaternion,p.scale);m.multiply(local);});
  return m; // comparison never writes even the scene's matrix caches
 }
 function qualified(o,m){
  for(var p=o;p;p=p.parent){
   if(p.matrixAutoUpdate===false)fail();
   if(![p.scale.x,p.scale.y,p.scale.z].every(function(v){return Number.isFinite(v)&&v>0;}))fail('EXACT_TRANSFORM_UNSUPPORTED');
   if(p!==o&&p.type==='SelectionGroup'&&(p.scale.x!==p.scale.y||p.scale.y!==p.scale.z))fail();
   if(p.type==='Scene'&&!same(trs(p),[0,0,0,0,0,0,1,1,1,1]))fail();
  }
  if(!m.elements.every(Number.isFinite)||!(m.determinant()>0))fail();
  var a=parts(m);if(!a.every(Number.isFinite)||!a.slice(7).every(function(v){return v>0;}))fail();
  var rebuilt=new T.Matrix4().compose(new T.Vector3().fromArray(a),new T.Quaternion().fromArray(a,3),new T.Vector3().fromArray(a,7));
  // Consistency test only, never equality/identity. Scale each linear column:
  // 64 binary64 roundoff units budget the fixed decompose/compose operation.
  // Translation and affine row must reconstruct exactly. No near-singular or
  // arbitrary affine equivalence is inferred from passing this residual test.
  for(var col=0;col<4;col++)for(var row=0;row<4;row++){
   var k=col*4+row,d=Math.abs(m.elements[k]-rebuilt.elements[k]);
   var bound=col<3&&row<3?64*Number.EPSILON*a[7+col]:0;
   if(d>bound)fail();
  }
 }
 function signature(o){var a=trs(o),parent=o.parent,ancestors=[];for(var p=parent;p;p=p.parent)ancestors=ancestors.concat(trs(p));return{local:a,parent:parent,parentWorld:parent?world(parent).toArray():[],ancestors:ancestors};}
 function equalSignature(a,b){return a.parent===b.parent&&same(a.local,b.local)&&same(a.parentWorld,b.parentWorld)&&same(a.ancestors,b.ancestors);}
 function active(o){return root.ScholastiCADGeometryAuthority.enabled()&&(root.ScholastiCADGeometryAuthority.isActive(o)||root.ScholastiCADLegacyExactPromotion&&root.ScholastiCADLegacyExactPromotion.supports(o));}
 function capture(o){
  var matrix=world(o);qualified(o,matrix);var sig=signature(o),A=root.ScholastiCADGeometryAuthority,record=A.get(o),legacy=record.kind==='legacy-mesh',authority=legacy?identity(o.geometry):record,binding=legacy?authority:A.getBindingIdentity?A.getBindingIdentity(o):authority,old=states.get(o);
  if(!old||old.authority!==authority||old.binding!==binding||!equalSignature(old.signature,sig))old={key:{},authority:authority,binding:binding,signature:sig};
  states.set(o,old);return Object.freeze({object:o,authority:authority,binding:binding,key:old.key,matrix:matrix.toArray(),trs:parts(matrix)});
 }
 function equivalent(a,b){return a.object===b.object&&a.authority===b.authority&&a.binding===b.binding&&a.key===b.key;}
 function begin(objects){return objects.filter(active).map(function(o){return{state:capture(o)};});}
 function end(witnesses,mode,group){
  witnesses.forEach(function(w){var o=w.state.object,m;
   try{
    var afterWorld=world(o);
    if(mode==='add'){
     if(o.parent!==group)return;
     m=new T.Matrix4().multiplyMatrices(new T.Matrix4().getInverse(world(group)),new T.Matrix4().fromArray(w.state.matrix));
    }else{
     if(!o.parent||o.parent.type!=='Scene')return;
     m=new T.Matrix4().fromArray(w.state.matrix);
    }
    // Exact output of the known APP frame conversion. A callback/floor clamp/
    // intentional edit not equal to this replay cannot inherit the witness.
    if(!same(parts(m),trs(o)))return;
    qualified(o,afterWorld);
    var current=capture(o);
    if(current.authority!==w.state.authority||current.binding!==w.state.binding)return;
    states.set(o,{key:w.state.key,authority:w.state.authority,binding:w.state.binding,signature:signature(o)});
   }catch(e){if(!refusal(e))throw e;}
  });
 }
 function bindRecord(o,record){if(active(o)){try{
  var s=capture(o);
  // Snapshot witnesses retain no Object3D/proxy reference. Old History states
  // must not keep retired scene objects alive through this side table.
  var legacy=root.ScholastiCADGeometryAuthority.get(o).kind==='legacy-mesh';
  records.set(record,{identity:identity(o),authority:s.authority,binding:s.binding,key:s.key,matrix:record.object.matrix.slice(),legacy:legacy,fingerprint:legacy?root.ScholastiCADLegacyExactPromotion.fingerprint(o):null,recordJSON:legacy?JSON.stringify(record):null});
 }catch(e){if(!refusal(e))throw e;}}}
 function copyRecords(from,to){if(!root.ScholastiCADGeometryAuthority.enabled())return;from.forEach(function(r,i){if(records.has(r))records.set(to[i],records.get(r));});}
 function checkpoint(record,o){
  var r=records.get(record);if(!r||!same(record.object.matrix||[],r.matrix))return false;
  var g=(record.geometries||[]).find(function(g){return g.uuid===record.object.geometry;}),a=g&&g.exactAuthority,b=r.authority;
  if(r.legacy){try{if(JSON.stringify(record)!==r.recordJSON||root.ScholastiCADLegacyExactPromotion.fingerprint(o)!==r.fingerprint)return false;}catch(e){return false;}}
  else if(!a||a.schema!==b.schema||a.kind!==b.kind||a.codec!==b.codec||a.payload!==b.payload||!a.geometryFrame||a.geometryFrame.kind!==b.geometryFrame.kind)return false;
  var s=capture(o);return r.identity===identity(o)&&r.authority===s.authority&&r.binding===s.binding&&r.key===s.key;
 }
 function findRecord(snapshot,o){return snapshot.find(function(r){return records.has(r)&&records.get(r).identity===identity(o);});}
 function restoreRecord(record,o){
  if(!active(o))return;
  if(root.ScholastiCADGeometryAuthority.get(o).kind==='legacy-mesh'){
   // Do not associate a legacy load that changed the persisted pose (e.g.
   // ordinary floor clamp or unsupported direct root R/S) with that checkpoint.
   if(same(parts(new T.Matrix4().fromArray(record.object.matrix)),trs(o)))bindRecord(o,record);
   return;
  }
  // ObjectLoader's actual matrix.decompose path; no approximate reconstruction.
  var m=new T.Matrix4().fromArray(record.object.matrix);qualified(o,world(o));
  if(!same(parts(m),trs(o)))fail();bindRecord(o,record);
 }
 // Existing frame conversions only. OFF delegates directly, no object wrapping.
 ['addObjects','flush','deselect'].forEach(function(name){
  var original=T.SelectionGroup.prototype[name];
  T.SelectionGroup.prototype[name]=function(){
   if(!root.ScholastiCADGeometryAuthority.enabled())return original.apply(this,arguments);
   var objects=name==='addObjects'?arguments[0]:this.children.slice(),w;
   // Unsupported objects still use the original UI lifecycle; publication is
   // responsible for the typed refusal. Never block legacy editing here.
   try{w=begin(objects);}catch(e){if(!refusal(e))throw e;w=[];}
   var value=original.apply(this,arguments);end(w,name==='addObjects'?'add':'remove',this);return value;
  };
 });
 root.ScholastiCADExactPoseCheckpoint=Object.freeze({canonicalizeQuaternion:quaternion,capture:capture,equivalent:equivalent,begin:begin,end:end,bindRecord:bindRecord,copyRecords:copyRecords,checkpoint:checkpoint,findRecord:findRecord,restoreRecord:restoreRecord});
})(typeof window!=='undefined'?window:globalThis);
