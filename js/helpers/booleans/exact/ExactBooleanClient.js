/* Lazy exact-only service. No scene, render, History or legacy backend imports. */
(function(root){
 'use strict';
 var VERSION=1,ID='hypermesh/0.1.0@55cc20ada8bc502f1b3c1651b422f0a040239060;STRICT;HYPER-RATIONAL-001;abi1';
 var script=root.document && root.document.currentScript;
 var defaultURL=script ? new URL('../../../workers/exact-boolean-worker.js',script.src).href : 'js/workers/exact-boolean-worker.js';
 function error(code,message){var e=new Error(message||code);e.code=code;return e;}
 var identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 function Client(options){this.options=options||{};this.worker=null;this.epoch=0;this.nextJob=0;this.pending=new Map();this.revisions=new Map();this.closed=false;this.ready=null;}
 Client.prototype.init=function(){
  var self=this,A=root.ScholastiCADGeometryAuthority;
  if(!A || !A.enabled())return Promise.reject(error('EXACT_AUTHORITY_DISABLED'));
  if(self.closed)return Promise.reject(error('EXACT_WORKER_INIT_FAILED','Client disposed'));
  if(self.ready)return self.ready;
  self.epoch++;
  try{self.worker=self.options.workerFactory ? self.options.workerFactory(self.options.workerURL||defaultURL) : new root.Worker(self.options.workerURL||defaultURL);}
  catch(e){return Promise.reject(error('EXACT_WORKER_INIT_FAILED',e.message));}
  var initEpoch=self.epoch,initWorker=self.worker;
  self.worker.onmessage=function(event){self.receive(event.data);};
  self.worker.onerror=function(event){
   if(self.epoch!==initEpoch || self.worker!==initWorker)return;
   var initialized=self.pending.size && Array.from(self.pending.values()).some(function(p){return p.type!=='INIT';});
   self.restart(error(/out of memory/i.test(event.message||'')?'EXACT_WORKER_OOM':initialized?'EXACT_BOOLEAN_FAILED':'EXACT_WORKER_INIT_FAILED',event.message));
  };
  self.ready=self.request('INIT',{}).catch(function(e){
   if(self.epoch===initEpoch && self.worker===initWorker)self.restart(e);
   throw e;
  });return self.ready;
 };
 Client.prototype.request=function(type,body){
  var self=this,jobId=++self.nextJob;
  return new Promise(function(resolve,reject){
   self.pending.set(jobId,{resolve:resolve,reject:reject,type:type,body:body,epoch:self.epoch});
   try{self.worker.postMessage(Object.assign({protocol:VERSION,type:type,jobId:jobId,epoch:self.epoch},body));}
   catch(e){self.pending.delete(jobId);reject(error('EXACT_PAYLOAD_INVALID',e.message));}
  });
 };
 Client.prototype.receive=function(data){
  if(!data || data.epoch!==this.epoch)return;
  var p=this.pending.get(data.jobId);if(!p)return;this.pending.delete(data.jobId);
  if(data.protocol!==VERSION || data.kernel!==ID || data.requestType!==p.type || !['RESULT','ERROR'].includes(data.type)){p.reject(error('EXACT_WORKER_STALE_RESULT','Protocol/kernel mismatch'));return;}
  if(data.type==='ERROR'){p.reject(error(data.code,data.message));return;}
  if(p.type==='BOOLEAN'){
   var inputs=p.body.operands;
   if(data.operation!==p.body.operation || JSON.stringify(data.identities)!==JSON.stringify(inputs.map(function(o){return [o.identity,o.revision];})) || inputs.some(function(o){return this.revisions.get(o.identity)!==o.revision;},this)){
    p.reject(error('EXACT_WORKER_STALE_RESULT'));return;
   }
  }
  if(p.type==='BOOLEAN' || p.type==='REGISTER'){
   try{data.authority=root.ScholastiCADGeometryAuthority.deserialize(data.authority);}catch(e){p.reject(error('EXACT_PAYLOAD_INVALID',e.message));return;}
  }
  p.resolve(data);
 };
 Client.prototype.setRevision=function(id,revision){this.revisions.set(id,revision);};
 Client.prototype.dispatch=function(type,body){
  var self=this,initializing=self.init(),epoch=self.epoch;
  return initializing.then(function(){
   if(self.epoch!==epoch || !self.worker)throw error('EXACT_BOOLEAN_CANCELLED');
   return self.request(type,body);
  });
 };
 Client.prototype.operand=function(authority,id,revision,matrix){
  var record=root.ScholastiCADGeometryAuthority.deserialize(authority);
  if(typeof id!=='string'||!id||!Number.isSafeInteger(revision)||revision<0)throw error('EXACT_PAYLOAD_INVALID','Operand identity/revision');
  matrix=matrix||identity;
  if(matrix.length!==16||!Array.from(matrix).every(Number.isFinite))throw error('EXACT_TRANSFORM_UNSUPPORTED','Finite matrix required');
  return {authority:record,identity:id,revision:revision,matrix:Array.from(matrix)};
 };
 Client.prototype.operandFromObject=function(object,id,revision){
  var A=root.ScholastiCADGeometryAuthority;A.assertCurrentProxy(object);
  var record=A.get(object);if(record.kind!=='hypermesh-exact')throw error('EXACT_PAYLOAD_INVALID','Legacy promotion is out of scope');
  var top=object;while(top.parent)top=top.parent;top.updateMatrixWorld(true);
  return this.operand(record,id,revision,object.matrixWorld.elements);
 };
 Client.prototype.boolean=function(operation,lhs,rhs){
  var self=this;if(!['union','subtract','intersect'].includes(operation))return Promise.reject(error('EXACT_BOOLEAN_FAILED','Unknown operation'));
  var operands;
  try{operands=[lhs,rhs].map(function(o){return self.operand(o.authority,o.identity,o.revision,o.matrix);});}catch(e){return Promise.reject(e);}
  operands.forEach(function(o){if(!self.revisions.has(o.identity))self.setRevision(o.identity,o.revision);});
  return self.dispatch('BOOLEAN',{operation:operation,operands:operands});
 };
 Client.prototype.register=function(authority){var record;try{record=root.ScholastiCADGeometryAuthority.deserialize(authority);}catch(e){return Promise.reject(e);}return this.dispatch('REGISTER',{authority:record});};
 Client.prototype.release=function(){return this.dispatch('RELEASE',{});};
 Client.prototype.restart=function(reason){
  if(this.worker)this.worker.terminate();this.worker=null;this.ready=null;this.epoch++;
  this.pending.forEach(function(p){p.reject(reason);});this.pending.clear();
 };
 // Kernel is synchronous: cancellation terminates the epoch, including queued jobs.
 Client.prototype.cancel=function(){this.restart(error('EXACT_BOOLEAN_CANCELLED'));};
 Client.prototype.dispose=function(){this.cancel();this.closed=true;};
 root.ScholastiCADExactBoolean=Object.freeze({Client:Client,protocol:VERSION,kernel:ID});
})(typeof window!=='undefined'?window:globalThis);
