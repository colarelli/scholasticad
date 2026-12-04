/* AGPL-3.0-or-later. Exact authority -> disposable certified export derivative.
 * The serializer owns the binary64 buffers privately; neither THREE nor the
 * scene can acquire or mutate them. No Worker is constructed for legacy export. */
(function(root){
 'use strict';
 var VERSION=1,ID='coordinated-conflict-directed/realizer003;finite-dyadic-global-v1;export-abi2-pilot',TOLERANCE=1e-4;
 var script=root.document&&root.document.currentScript,workerURL=script?new URL('../../../workers/exact-export-worker.js',script.src).href:'js/workers/exact-export-worker.js';
 var meshes=new WeakMap(),clientSequence=0,serializedFiles=0,retainedRealizations=0,identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 function fail(code){var e=new Error(code);e.code=code;return e;}
 function exportMatrix(m){if(!Array.isArray(m)||m.length!==16||!m.every(Number.isFinite))throw fail('EXACT_EXPORT_POSE_UNSUPPORTED');return m.map(function(_,i){var row=i%4,col=i-row,x=row===1?-m[col+2]:row===2?m[col+1]:m[i];return x===0?0:x;});}
 function format(f){if(f!=='obj'&&f!=='stl'&&(f!=='3mf'||!root.ScholastiCADThreeMF))throw fail('EXACT_EXPORT_FORMAT_UNSUPPORTED');}
 function shellCertificate(r,c){
  var s=r.shells,n=c.components;
  if(!s||s.contract!=='oriented-shell-forest-v1'||s.sourceVerified!==true||s.finiteVerified!==true||s.strict!==true||s.components!==n||!Number.isInteger(s.roots)||s.roots<1||s.roots>n)throw fail('EXACT_EXPORT_VALIDATION_FAILED');
  if(!['witnessFaces','parents','depths','orientationSigns','sourceVolume6Bounds','sourceMaterialVolume6LowerBound','finiteVolume6','rootMaterialVolume6'].every(function(k){return Array.isArray(s[k])&&s[k].length===n;})||new Set(s.witnessFaces).size!==n||!s.witnessFaces.every(function(i){return Number.isInteger(i)&&i>=0&&i<c.triangles;}))throw fail('EXACT_EXPORT_VALIDATION_FAILED');
  function sign(v){if(typeof v!=='string'||!/^(-?\d+)\/[1-9]\d*$/.test(v))throw fail('EXACT_EXPORT_VALIDATION_FAILED');var a=BigInt(v.split('/')[0]),zero=BigInt(0);return a>zero?1:a<zero?-1:0;}
  s.sourceVolume6Bounds.forEach(function(b){if(!Array.isArray(b)||b.length!==2)throw fail('EXACT_EXPORT_VALIDATION_FAILED');b.forEach(sign);var lo=b[0].split('/'),hi=b[1].split('/');if(BigInt(lo[0])*BigInt(hi[1])>BigInt(hi[0])*BigInt(lo[1]))throw fail('EXACT_EXPORT_VALIDATION_FAILED');});
  s.parents.forEach(function(p,i){if(!Number.isInteger(s.depths[i])||s.depths[i]<0||s.depths[i]>=n||p!==null&&(!Number.isInteger(p)||p<0||p>=n||p===i)||s.depths[i]!== (p===null?0:s.depths[p]+1))throw fail('EXACT_EXPORT_VALIDATION_FAILED');var expected=s.depths[i]%2?-1:1,b=s.sourceVolume6Bounds[i];if(!Array.isArray(b)||b.length!==2||sign(b[0])!==expected||sign(b[1])!==expected||s.orientationSigns[i]!==expected||sign(s.finiteVolume6[i])!==expected||sign(s.sourceMaterialVolume6LowerBound[i])!==(p===null?1:0)||sign(s.rootMaterialVolume6[i])!==(p===null?1:0))throw fail('EXACT_EXPORT_VALIDATION_FAILED');});
  if(s.parents.filter(function(p){return p===null;}).length!==s.roots||r.componentVolumesPositive!==s.orientationSigns.every(function(v){return v===1;}))throw fail('EXACT_EXPORT_VALIDATION_FAILED');
 }
 function certificate(message,job){
  var r=message.result,v=message.vertices,f=message.indices;
  if(message.protocol!==VERSION||message.kernel!==ID||message.job!==job.id||message.epoch!==job.epoch||message.sourceIdentity!==job.sourceIdentity||JSON.stringify(message.matrix)!==JSON.stringify(job.matrix))throw fail('EXACT_EXPORT_PROTOCOL_INVALID');
  if(!r||r.runtimeStrong!==true||r.validator!=='finite-dyadic-global-v1'||typeof r.componentVolumesPositive!=='boolean'||r.zeroArea!==0||r.forbiddenIntersections!==0||!Number.isFinite(r.errorBoundMM)||r.errorBoundMM<0||r.errorBoundMM>TOLERANCE)throw fail('EXACT_EXPORT_VALIDATION_FAILED');
  var c=r.census;if(!c||!Number.isInteger(c.vertices)||c.vertices<1||!Number.isInteger(c.triangles)||c.triangles<1||!Number.isInteger(c.components)||c.components<1||!Array.isArray(c.euler)||c.euler.length!==c.components||!c.euler.every(Number.isInteger)||!['boundary','overuse','windingDefects','duplicateTriangles','oppositeDuplicates','badVertexLinks'].every(function(k){return c[k]===0;}))throw fail('EXACT_EXPORT_VALIDATION_FAILED');
  shellCertificate(r,c);
  if(!(v instanceof Float64Array)||!(f instanceof Uint32Array)||v.length!==c.vertices*3||f.length!==c.triangles*3||!v.length||!f.length||!v.every(Number.isFinite)||!f.every(function(i){return i<c.vertices;}))throw fail('EXACT_EXPORT_VALIDATION_FAILED');
  if(!Array.isArray(r.accepted)||!r.accepted.every(function(a){return Array.isArray(a)&&a.length===2&&a.every(Number.isInteger);}))throw fail('EXACT_EXPORT_PROTOCOL_INVALID');
  // Copy only small diagnostics. Received buffers remain owned by this module.
  var info=JSON.parse(JSON.stringify(r));delete info.mesh;info=Object.freeze(info);
  var result=Object.freeze({protocol:VERSION,kernel:ID,sourceIdentity:job.sourceIdentity,matrix:Object.freeze(job.matrix.slice()),certificate:info,memoryBytes:message.memoryBytes,timings:Object.freeze(message.timings),meshBytes:v.byteLength+f.byteLength});
  meshes.set(result,{vertices:v,indices:f});retainedRealizations++;return result;
 }
 function Client(options){this.options=options||{};this.id=++clientSequence;this.worker=null;this.pending=null;this.epoch=0;this.nextJob=0;}
 Client.prototype.cancel=function(){var p=this.pending;this.pending=null;if(this.worker)this.worker.terminate();this.worker=null;this.epoch++;if(p)p.reject(fail('EXACT_EXPORT_CANCELLED'));};
 Client.prototype.dispose=Client.prototype.cancel;
 Client.prototype.realize=function(authority,matrix){
  var self=this,A=root.ScholastiCADGeometryAuthority,start=performance.now();
  if(!A||!A.enabled())return Promise.reject(fail('EXACT_AUTHORITY_DISABLED'));
  if(self.pending)return Promise.reject(fail('EXACT_EXPORT_BUSY'));
  try{authority=A.deserialize(authority);if(authority.kind!=='hypermesh-exact')throw fail('EXACT_EXPORT_AUTHORITY_REQUIRED');}catch(e){return Promise.reject(e);}
  matrix=(matrix||identity).slice();if(matrix.length!==16||!matrix.every(Number.isFinite))return Promise.reject(fail('EXACT_EXPORT_POSE_UNSUPPORTED'));
  var validationMs=performance.now()-start,epoch=++self.epoch,id=++self.nextJob,key=self.id+':'+epoch+':'+id;
  return new Promise(function(resolve,reject){
   var job={id:id,epoch:epoch,sourceIdentity:key,matrix:matrix,resolve:resolve,reject:reject};self.pending=job;
   function finish(error,result){if(self.pending!==job)return;self.pending=null;if(self.worker)self.worker.terminate();self.worker=null;error?reject(error):resolve(result);}
   try{
    self.worker=self.options.workerFactory?self.options.workerFactory(workerURL):new root.Worker(workerURL);
    self.worker.onmessage=function(event){if(self.pending!==job)return;var d=event.data;
     try{if(d.phase){if(!['representative-search','coordinated-closure','coordinated-search','global-validation'].includes(d.phase)||d.protocol!==VERSION||d.kernel!==ID||d.job!==id||d.epoch!==epoch||d.sourceIdentity!==key||JSON.stringify(d.matrix)!==JSON.stringify(matrix))throw fail('EXACT_EXPORT_PROTOCOL_INVALID');if(d.searchProgress){var p=d.searchProgress;if(self.options.coordinatedPilot!==true||d.phase!=='coordinated-search'||!['states','iterations','buildPhase','relationEvaluations','auxiliaryVariables','factoredFactors','maxActiveVariables','knownFactors'].every(function(k){return Number.isSafeInteger(p[k])&&p[k]>=0;}))throw fail('EXACT_EXPORT_PROTOCOL_INVALID');if(self.options.onProgress)self.options.onProgress(Object.freeze({...p}));}if(self.options.onPhase)self.options.onPhase(d.phase);return;}if(d.error){var error=fail(d.protocol===VERSION&&d.job===id&&d.epoch===epoch?d.error:'EXACT_EXPORT_PROTOCOL_INVALID');if(/^SHELL_[A-Z_]+$/.test(d.reasonCode)||['KNOWN_CSP_UNSAT','SEARCH_EXHAUSTED','RELATION_BUILD_EXHAUSTED','MONOLITHIC_BUILD_EXHAUSTED','FACTORED_BUILD_EXHAUSTED','VALIDATOR_RELATION_MISMATCH','REPRESENTATIVE_SEARCH_EXHAUSTED','REPRESENTATIVE_NO_CERTIFIED_CANDIDATE','FINAL_GLOBAL_VALIDATION_FAILED','REALIZATION_UNSUPPORTED'].includes(d.reasonCode))error.reasonCode=d.reasonCode;if(self.options.coordinatedPilot===true&&d.searchStats)error.searchStats=d.searchStats;throw error;}d.timings=d.timings||{};d.timings.authorityValidationMs=validationMs;d.timings.roundtripMs=performance.now()-start;finish(null,certificate(d,job));}catch(e){finish(e);}
    };
    self.worker.onerror=function(e){finish(fail(/memory/i.test(e.message||'')?'EXACT_EXPORT_OOM':'EXACT_EXPORT_FAILED'));};
    self.worker.postMessage({protocol:VERSION,kernel:ID,job:id,epoch:epoch,sourceIdentity:key,payload:authority.payload,matrix:matrix,coordinatedPilot:self.options.coordinatedPilot===true});
   }catch(e){finish(fail('EXACT_EXPORT_INIT_FAILED'));}
  });
 };
 function serialize(result,kind,metadata){
  format(kind);var m=meshes.get(result);if(!m)throw fail('EXACT_EXPORT_UNCERTIFIED');serializedFiles++;
  if(kind==='3mf'){
   return root.ScholastiCADThreeMF.create([{vertices:m.vertices,indices:m.indices,
    name:metadata?.name,color:metadata?.color||'#808080'}],metadata?.name);
  }
  var v=m.vertices,f=m.indices,rows=[];function point(i){return [v[i*3],v[i*3+1],v[i*3+2]];}function text(p){return p.map(function(x){return String(x===0?0:x);}).join(' ');}
  if(kind==='obj'){
   rows.push('o model');for(var i=0;i<v.length;i+=3)rows.push('v '+text([v[i],v[i+1],v[i+2]]));for(var j=0;j<f.length;j+=3)rows.push('f '+(f[j]+1)+' '+(f[j+1]+1)+' '+(f[j+2]+1));
  }else{
   rows.push('solid model');for(var k=0;k<f.length;k+=3){var a=point(f[k]),b=point(f[k+1]),c=point(f[k+2]),u=b.map(function(x,i){return x-a[i];}),w=c.map(function(x,i){return x-a[i];}),s=Math.max.apply(null,u.concat(w).map(Math.abs));u=u.map(function(x){return x/s;});w=w.map(function(x){return x/s;});var n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],length=Math.hypot.apply(null,n);n=length>0&&Number.isFinite(length)?n.map(function(x){return x/length;}):[0,0,0];rows.push('facet normal '+text(n),'outer loop','vertex '+text(a),'vertex '+text(b),'vertex '+text(c),'endloop','endfacet');}rows.push('endsolid model');
  }
  return rows.join('\n')+'\n';
 }
 function discard(result){if(meshes.delete(result))retainedRealizations--;}
 function notify(code){if(code==='EXACT_EXPORT_CANCELLED'||code==='EXACT_EXPORT_BUSY')return;var key=code==='EXACT_EXPORT_STALE'?'export.exact.changed':/UNSUPPORTED|NOT_PERSISTABLE|DISABLED|SCOPE|AUTHORITY_REQUIRED/.test(code)?'export.exact.unsupported':'export.exact.failed';var text=root.ScholastiCADI18n.t(key);if(root.toastr)root.toastr.warning(text);else root.alert(text);}
 function attach(scope){
  var client=null,active=null;scope.exactExportBusy=false;
  scope.cancelExactExport=function(){if(active){active.cancelled=true;if(client)client.cancel();}};
  scope.$on('$destroy',function(){scope.cancelExactExport();});
  scope.requestExactMeshExport=function(kind,onlySelected){
   if(active)return Promise.resolve({ok:false,code:'EXACT_EXPORT_BUSY'});
   var A=root.ScholastiCADGeometryAuthority,H=root.ScholastiCADExactPoseCheckpoint,objects=onlySelected?scope.selectedObjects:scope.sceneObjects,job,result,start=performance.now();
   function current(){if(job.cancelled)throw fail('EXACT_EXPORT_CANCELLED');try{if(!scope.sceneObjects.includes(job.object)||scope.selectedObjects.length!==1||scope.selectedObjects[0]!==job.object||A.get(job.object)!==job.authority||!H.equivalent(job.pose,H.capture(job.object)))throw fail('EXACT_EXPORT_STALE');}catch(e){throw fail('EXACT_EXPORT_STALE');}}
   try{format(kind);if(!onlySelected||objects.length!==1||A.get(objects[0]).kind!=='hypermesh-exact'||objects[0].children.length||objects[0].hole)throw fail('EXACT_EXPORT_SCOPE_UNSUPPORTED');if(!A.enabled())throw fail('EXACT_AUTHORITY_DISABLED');var o=objects[0];job={object:o,authority:A.get(o),pose:H.capture(o),cancelled:false,metadata:kind==='3mf'?{name:o.name,color:root.ScholastiCADThreeMF.colorOf(o)}:null};}catch(e){notify(e.code||'EXACT_EXPORT_FAILED');scope.exactExportCompletion=Promise.resolve({ok:false,code:e.code||'EXACT_EXPORT_FAILED'});return scope.exactExportCompletion;}
   active=job;scope.exactExportPhase=null;scope.safeApply(function(){scope.exactExportBusy=true;scope.$broadcast('$$rebind::overlaysBurp');});
   scope.exactExportCompletion=new Promise(function(resolve){root.setTimeout(resolve,0);}).then(function(){current();client=new Client({onPhase:function(phase){scope.exactExportPhase=phase;}});return client.realize(job.authority,exportMatrix(job.pose.matrix));}).then(async function(r){
    result=r;current();var writing=performance.now(),content=serialize(r,kind,job.metadata);
    if(kind==='3mf')content=await content;
    var writerMs=performance.now()-writing;current();var blobStart=performance.now(),blob=kind==='3mf'?content:new root.Blob([content],{type:'text/plain'}),name=scope.modelerSettings.projectName||root.translations[root.currentLanguage].file_name;current();root.saveAs(blob,name+'.'+kind);
    scope.exactExportDiagnostic={format:kind,certificate:r.certificate,timings:r.timings,writerMs:writerMs,fileCreationMs:performance.now()-blobStart,totalMs:performance.now()-start,sourceBytes:job.authority.payload.length,meshBytes:r.meshBytes,fileBytes:blob.size,memoryBytes:r.memoryBytes,sourceUnchanged:A.get(o)===job.authority};return{ok:true,diagnostic:scope.exactExportDiagnostic};
   }).catch(function(e){var code=e.code||'EXACT_EXPORT_FAILED';notify(code);scope.exactExportDiagnostic={code:code,reasonCode:e.reasonCode,totalMs:performance.now()-start};return{ok:false,code:code};}).finally(function(){if(result)discard(result);if(client)client.dispose();client=null;active=null;scope.exactExportPhase=null;scope.safeApply(function(){scope.exactExportBusy=false;scope.$broadcast('$$rebind::overlaysBurp');});});
   return scope.exactExportCompletion;
  };
 }
 root.ScholastiCADExactExport=Object.freeze({protocol:VERSION,kernel:ID,toleranceMM:TOLERANCE,Client:Client,serialize:serialize,discard:discard,exportMatrix:exportMatrix,attach:attach,diagnostics:function(){return Object.freeze({clientsConstructed:clientSequence,serializedFiles:serializedFiles,retainedRealizations:retainedRealizations});}});
})(typeof window!=='undefined'?window:globalThis);
