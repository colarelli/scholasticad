/* AGPL-3.0-or-later. Opt-in normal-command dispatcher; never a kernel fallback. */
(function(root){
 'use strict';
 function enabled(){return root.SCHOLASTICAD_EXACT_BOOLEAN_PILOT===true;}
 // Lifecycle guards remain synchronous. Execution modules are requested only
 // by an explicit exact command, never by ordinary Boolean or SPJ loading.
 var ownScript=root.document && root.document.currentScript;
 var scriptURL=ownScript && ownScript.src;
 var loading=null;
 function loadError(path){return Object.assign(new Error('Cannot load exact integration: '+path),{code:'EXACT_INTEGRATION_LOAD_FAILED'});}
 function ensureLoaded(){
  if(!root.ScholastiCADGeometryAuthority.enabled())return Promise.reject(Object.assign(new Error(),{code:'EXACT_AUTHORITY_DISABLED'}));
  if(loading)return loading;
  var modules=[['ExactBooleanClient.js',function(){return !!root.ScholastiCADExactBoolean;}],['ExactBooleanPublication.js',function(){return !!root.ScholastiCADExactBooleanPublication;}]];
  loading=modules.reduce(function(chain,module){return chain.then(function(){
   if(module[1]())return;
   return new Promise(function(resolve,reject){
    if(!scriptURL){reject(loadError(module[0]));return;}
    var url=new URL(module[0],scriptURL),source=new URL(scriptURL);
    url.search=source.search; // Same release/cache key as the eager facade.
    var script=root.document.createElement('script');script.src=url.href;script.async=false;
    script.onload=function(){if(module[1]())resolve();else reject(loadError(module[0]));};
    script.onerror=function(){reject(loadError(module[0]));};
    root.document.head.appendChild(script);
   });
  });},Promise.resolve());
  // A failed load remains failed for this page. No retries or legacy fallback
  // can silently execute an exact command twice after partial loading.
  return loading;
 }
 function text(code){
  var key=code==='EXACT_OPERATION_UNSUPPORTED'?'boolean.pilot.actionUnsupported':code==='EXACT_WORKER_STALE_RESULT'?'boolean.pilot.changed':code==='EXACT_RESULT_TOO_COMPLEX'?'boolean.pilot.tooComplex':code==='EXACT_BOOLEAN_EMPTY'?'boolean.error.noIntersections':code==='EXACT_HISTORY_CHECKPOINT_REQUIRED'?'boolean.pilot.checkpoint':/UNSUPPORTED|NOT_PERSISTABLE|PROMOTION_INPUT|DISABLED/.test(code)?'boolean.pilot.unsupported':'boolean.error.operationFailed';
  return root.ScholastiCADI18n.t(key);
 }
 function notify(code){if(code==='EXACT_BOOLEAN_CANCELLED'||code==='EXACT_PUBLICATION_BUSY')return;if(root.toastr)root.toastr.warning(text(code));else root.alert(text(code));}
 function Controller(scope){this.scope=scope;this.busy=false;this.events=[];this.last=null;this.completion=null;}
 Controller.prototype.record=function(data){this.last=data;this.events.push(data);if(this.events.length>32)this.events.shift();};
 Controller.prototype.cancel=function(){if(this.busy){this.cancelled=true;if(this.publicationStarted)this.scope.getExactBooleanPublicationExperiment().cancel();}};
 Controller.prototype.run=function(operation,objects,options){
  var self=this,s=self.scope,start=performance.now();
  if(self.busy)return Promise.resolve({ok:false,code:'EXACT_PUBLICATION_BUSY'});
  var entry={pilotEnabled:true,route:'refused',operation:operation,admission:[],promotionCount:0};
  try{
   if(!enabled())throw Object.assign(new Error(),{code:'EXACT_AUTHORITY_DISABLED'});
   if(s.booling||options&&Object.keys(options).length)throw Object.assign(new Error(),{code:'EXACT_PUBLICATION_UNSUPPORTED'});
  }catch(e){entry.code=e.code||'EXACT_PUBLICATION_UNSUPPORTED';entry.admission.push({reason:entry.code});entry.admissionMs=performance.now()-start;self.record(entry);notify(entry.code);self.completion=Promise.resolve({ok:false,code:entry.code});return self.completion;}
  entry.route='exact';self.record(entry);self.busy=true;self.cancelled=false;self.publicationStarted=false;
  s.safeApply(function(){s.booling=true;s.boolMessage=root.ScholastiCADI18n.t(operation==='intersect'?'boolean.progress.intersection':'boolean.progress.union');s.$broadcast('$$rebind::overlaysBurp');});
  // Let the indeterminate modal paint before synchronous ingress/encoding.
  self.completion=new Promise(function(resolve){root.setTimeout(resolve,0);}).then(function(){
   return ensureLoaded();
  }).then(function(){
   if(self.cancelled)throw Object.assign(new Error(),{code:'EXACT_BOOLEAN_CANCELLED'});
   if(!enabled())throw Object.assign(new Error(),{code:'EXACT_AUTHORITY_DISABLED'});
   entry.admission=root.ScholastiCADExactBooleanPublication.admit(s,operation,objects);
   entry.promotionCount=entry.admission.filter(function(a){return a.kind==='legacy-mesh';}).length;
   entry.admissionMs=performance.now()-start;
   self.publicationStarted=true;
   return s.getExactBooleanPublicationExperiment().publish(operation,objects);
  }).then(function(result){entry.resultAuthority=root.ScholastiCADGeometryAuthority.get(result.object).kind;entry.timings=result.diagnostics;entry.totalMs=performance.now()-start;return {ok:true,result:result};},function(e){entry.code=e.code||'EXACT_PUBLICATION_FAILED';entry.totalMs=performance.now()-start;notify(entry.code);return {ok:false,code:entry.code};}).finally(function(){self.busy=false;s.safeApply(function(){s.booling=false;s.$broadcast('$$rebind::overlaysBurp');});entry.busyTotalMs=performance.now()-start;});
  return self.completion;
 };
 root.ScholastiCADExactBooleanPilot=Object.freeze({enabled:enabled,ensureLoaded:ensureLoaded,Controller:Controller,notify:notify});
})(typeof window!=='undefined'?window:globalThis);
