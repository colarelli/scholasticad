/* ScholastiCAD — AGPL-3.0-or-later.
 * Developer-only publication. Deliberately separate from legacy boolObjects. */
(function(root){
 'use strict';
 function fail(code,message){var e=new Error(message||code);e.code=code;throw e;}
 function same(a,b){return a.length===b.length && a.every(function(v,i){return v===b[i];});}
 function frame(object){return {object:object,parent:object.parent,position:object.position.clone(),quaternion:object.quaternion.clone(),scale:object.scale.clone(),matrix:object.matrix.clone(),world:object.matrixWorld.clone(),visible:object.visible,raw:object.rawTransform,geometry:object.geometry,color:object.material && object.material.color && object.material.color.clone()};}
 function restoreFrame(f){var o=f.object;if(o.parent!==f.parent){if(o.parent)o.parent.remove(o);if(f.parent)f.parent.add(o);}o.position.copy(f.position);o.quaternion.copy(f.quaternion);o.scale.copy(f.scale);o.matrix.copy(f.matrix);o.matrixWorld.copy(f.world);o.visible=f.visible;o.rawTransform=f.raw;o.geometry=f.geometry;if(f.color)o.material.color.copy(f.color);}
 function Controller(scope){
  this.scope=scope;this.client=new root.ScholastiCADExactBoolean.Client();this.sequence=0;this.busy=false;
  this.createProxy=function(authority,material){return THREE.ScholastiCADExactGeometryProxy.createMesh(authority,material);};
 }
 Controller.prototype.cancel=function(){this.sequence++;this.client.cancel();};
 Controller.prototype.dispose=function(){this.cancel();this.client.dispose();};
 function admit(s,operation,objects){
  var A=root.ScholastiCADGeometryAuthority,H=root.ScholastiCADExactPoseCheckpoint,P=root.ScholastiCADLegacyExactPromotion;
  if(!A.enabled())fail('EXACT_AUTHORITY_DISABLED');
  if(!['union','subtract','intersect'].includes(operation))fail('EXACT_PUBLICATION_UNSUPPORTED');
  if(!Array.isArray(objects)||objects.length!==2||objects[0]===objects[1])fail('EXACT_PUBLICATION_UNSUPPORTED','Two distinct qualified leaves required');
  return objects.map(function(o){
   A.assertCurrentProxy(o);var kind=A.get(o).kind;
   if(kind==='hypermesh-exact'&&!A.isActive(o))fail('EXACT_PUBLICATION_UNSUPPORTED');
   if(kind==='legacy-mesh'&&!P.supports(o))fail('EXACT_PROMOTION_UNSUPPORTED');
   if(!s.sceneObjects.includes(o)||o.children.length||o.hole||o.replicaMaster||o.replicaOf||s.isModifier(o)||!o.parent||(o.parent!==s.scene&&o.parent!==s.selectionGroup)||!o.material||Array.isArray(o.material))fail('EXACT_PUBLICATION_UNSUPPORTED');
   if(o.matrixAutoUpdate===false||o.parent.matrixAutoUpdate===false)fail('EXACT_TRANSFORM_NOT_PERSISTABLE');
   if(kind==='legacy-mesh')P.fingerprint(o); // Complete lifecycle witness, no payload, cache or Worker.
   H.capture(o);
   return {kind:kind,type:o.geometry.type,reason:'qualified-lifecycle'};
  });
 }
 Controller.prototype.publish=async function(operation,objects){
  var self=this,s=self.scope,A=root.ScholastiCADGeometryAuthority,H=root.ScholastiCADExactPoseCheckpoint,P=root.ScholastiCADLegacyExactPromotion;
  if(!A.enabled())fail('EXACT_AUTHORITY_DISABLED');
  if(self.busy)fail('EXACT_PUBLICATION_BUSY');
  admit(s,operation,objects);
  objects=objects.slice();
  if(s.selectedObjects.some(function(o){return !objects.includes(o);}))fail('EXACT_PUBLICATION_UNSUPPORTED','Unrelated selection');
  if(!Number.isSafeInteger(s.meshesIndex)||s.meshesIndex<0)fail('EXACT_PUBLICATION_UNSUPPORTED','Invalid APP mesh naming counter');
  if(s.history.actualState<0||!s.history.states[s.history.actualState])fail('EXACT_HISTORY_CHECKPOINT_REQUIRED');
  var token=++self.sequence,scene=s.sceneObjects.slice(),selected=s.selectedObjects.slice(),history=s.history,states=history.states,historyLength=states.length,historyIndex=history.actualState;
  var historyCheckpoint=states.slice(); // Preserve the complete redo branch for transaction rollback.
  var normalized=objects.map(function(o){self.client.setRevision(o.uuid,token);return P.normalize(o,self.client,o.uuid,token);}),operands=normalized.map(function(n){return n.operand;});
  var poses=objects.map(H.capture),historyState=states[historyIndex],historyRecords=[];
  // Existing History must already cover the operands. Do not add an extra snapshot.
  objects.forEach(function(o,i){
   var record=H.findRecord(historyState,o),geometry=record && record.geometries && record.geometries.find(function(g){return g.uuid===record.object.geometry;});
   if(!geometry||(!normalized[i].promoted&&(!geometry.exactAuthority||geometry.exactAuthority.kind!==operands[i].authority.kind||geometry.exactAuthority.payload!==operands[i].authority.payload))||!H.checkpoint(record,o))fail('EXACT_HISTORY_CHECKPOINT_REQUIRED','Snapshot operand authority/pose differs from current scene');
   historyRecords.push(record);
  });
  function current(){
   if(token!==self.sequence)fail('EXACT_BOOLEAN_CANCELLED');
   if(!A.enabled()||s.history!==history||s.history.states!==states||states[historyIndex]!==historyState||states.length!==historyLength||history.actualState!==historyIndex||!same(s.sceneObjects,scene)||!same(s.selectedObjects,selected))fail('EXACT_WORKER_STALE_RESULT');
   objects.forEach(function(o,i){A.assertCurrentProxy(o);if(normalized[i].promoted&&!P.unchanged(o,normalized[i].promoted))fail('EXACT_WORKER_STALE_RESULT');if(!H.equivalent(poses[i],H.capture(o))||!H.checkpoint(historyRecords[i],o))fail('EXACT_WORKER_STALE_RESULT');});
  }
  self.busy=true;var mesh=null,checkpoint=null,committed=false,start=performance.now();
  try{
   var result=await self.client.boolean(operation,operands[0],operands[1]),workerEnd=performance.now();current();
   if(result.epoch!==self.client.epoch)fail('EXACT_WORKER_STALE_RESULT');
   if(result.certainty!=='Certified'||result.resultFrame!=='common-world')fail('EXACT_RESULT_METADATA_INVALID');
   var authority=A.deserialize(result.authority),counts=authority.payload.split('\n',2)[1].split(' ').map(Number);
   if(counts[1]!==result.triangles)fail('EXACT_RESULT_METADATA_INVALID');
   // Same admission threshold as legacy sugarcad.js, authoritative triangles, no proxy.
   if(counts[1]>80000)fail('EXACT_RESULT_TOO_COMPLEX');
   var wrapped=performance.now();mesh=self.createProxy(authority,objects[0].material.clone());
   var nextName=s.meshesIndex;
   do{nextName++;mesh.name='mesh'+nextName;}while(s.scene.getObjectByName(mesh.name,true));
   mesh.hole=false;mesh.booled=true;mesh.geometry.booled=true;mesh.castShadow=true;
   mesh.originalHex=objects[0].originalHex.clone();mesh.userData.exactBoolean={schema:1,operation:operation,frame:'world-identity',kernel:result.kernel,operandNames:objects.map(function(o){return o.name;})};
   // Option A: canonical world coordinates and identity external pose. Never center/bake.
   mesh.position.set(0,0,0);mesh.quaternion.set(0,0,0,1);mesh.scale.set(1,1,1);mesh.updateMatrixWorld(true);
   var proxyEnd=performance.now();current();
   var maps=['projections','wireframes','outlines'];
   checkpoint={sceneObjects:s.sceneObjects,sceneChildren:s.scene.children.slice(),groupChildren:s.selectionGroup.children.slice(),frames:scene.concat([s.selectionGroup]).map(frame),maps:maps.map(function(k){return Object.assign({},s[k]);}),groupBB:s.selectionGroup.bb.clone(),groupSizes:s.selectionGroup.sizes.clone(),selection:s.selectedObjects,mode:s.transformer.getMode(),attached:s.transformer.object,index:s.meshesIndex,notSaved:s.notSaved,disabled:s.disableRender,suppressNext:s._suppressGroundClampOnNextModeSwitch,suppressOnce:s._suppressGroundClampOnce};
   s.disableRender=true;
   s.meshesIndex=nextName;
   // Candidate is fully constructible before source detachment. Nothing disposed yet.
   s.addObject(mesh,{translation:mesh.position.clone(),rotation:mesh.rotation.clone(),scale:mesh.scale.clone()});
   objects.forEach(function(o){if(o.parent)o.parent.remove(o);maps.forEach(function(k){if(s[k][o.name])s.scene.remove(s[k][o.name]);delete s[k][o.name];});});
   s.sceneObjects=s.sceneObjects.filter(function(o){return !objects.includes(o);});s.selectedObjects=[];s.deselectAll();
   var snapshotStart=performance.now(),rawSnapshot=s.getMeshesForSave(),snapshot=JSON.parse(JSON.stringify(rawSnapshot));H.copyRecords(rawSnapshot,snapshot);
   var prepared=performance.now();
   s.selectedObjects=[mesh];s._suppressGroundClampOnNextModeSwitch=true;
   try{s.selectObjects();}finally{s._suppressGroundClampOnNextModeSwitch=checkpoint.suppressNext;}
   s.updateProjections();s.updateWireframes();
   var selectionEnd=performance.now();
   s.initHistory(undefined,snapshot); // Same History writer; prepared snapshot commits synchronously.
   var historyEnd=performance.now();s.disableRender=checkpoint.disabled;s.render();committed=true;
   // Irreversible resource retirement occurs only after successful transaction.
   var retirementWarnings=[];
   result.timings.promotion=normalized.map(function(n){return n.promoted?n.promoted.diagnostics:null;});
   objects.forEach(function(o){try{s.deleteObject(o);}catch(e){retirementWarnings.push(e.message);}});
   return {object:mesh,authority:A.get(mesh),diagnostics:{worker:result.timings,workerRoundtripMs:workerEnd-start,canonicalWrapMs:wrapped-workerEnd,proxyMs:proxyEnd-wrapped,scenePublicationMs:snapshotStart-proxyEnd+selectionEnd-prepared,historySerializeMs:prepared-snapshotStart,historyCommitMs:historyEnd-selectionEnd,totalMs:performance.now()-start,workerMemoryBytes:result.memoryBytes,payloadBytes:authority.payload.length,proxyVertices:counts[0],proxyFaces:counts[1],proxyIndexedBufferBytes:counts[0]*3*8+counts[1]*3*4,historySnapshotBytes:JSON.stringify(snapshot).length,retirementWarnings:retirementWarnings}};
  }catch(e){
   if(checkpoint&&!committed){
    if(mesh.parent)mesh.parent.remove(mesh);
    ['projections','wireframes','outlines'].forEach(function(k,i){var helper=s[k][mesh.name];if(helper)s.scene.remove(helper);s[k]=checkpoint.maps[i];});
    checkpoint.frames.forEach(restoreFrame);
    checkpoint.sceneChildren.forEach(function(o){if(o.parent!==s.scene){if(o.parent)o.parent.remove(o);s.scene.add(o);}});
    s.scene.children=checkpoint.sceneChildren;s.selectionGroup.children=checkpoint.groupChildren;
    s.sceneObjects=checkpoint.sceneObjects;s.selectedObjects=checkpoint.selection;s.meshesIndex=checkpoint.index;s.notSaved=checkpoint.notSaved;
    history.states=historyCheckpoint;history.actualState=historyIndex;s.selectionGroup.bb.copy(checkpoint.groupBB);s.selectionGroup.sizes.copy(checkpoint.groupSizes);
    s._suppressGroundClampOnNextModeSwitch=checkpoint.suppressNext;s._suppressGroundClampOnce=checkpoint.suppressOnce;
    s.transformer.detach();if(checkpoint.attached)s.transformer.attach(checkpoint.attached);s.transformer.setMode(checkpoint.mode);s.ruler.setObj(selected.length?s.selectionGroup:null);
    s.disableRender=checkpoint.disabled;s.render();
   }
   if(mesh&&!committed){A.release(mesh);mesh.geometry.dispose();mesh.material.dispose();}
   if(e.code)throw e;fail('EXACT_PUBLICATION_FAILED',e.message);
  }finally{self.busy=false;}
 };
 root.ScholastiCADExactBooleanPublication=Object.freeze({Controller:Controller,admit:admit});
})(typeof window!=='undefined'?window:globalThis);
