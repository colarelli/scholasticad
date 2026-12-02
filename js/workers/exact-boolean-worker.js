'use strict';
// Stateless, single-threaded worker. Raw linear-memory pointers stay here.
importScripts('../helpers/GeometryAuthority.js');
self.SCHOLASTICAD_EXACT_GEOMETRY_EXPERIMENT=true;
const VERSION=1,KERNEL='hypermesh/0.1.0@55cc20ada8bc502f1b3c1651b422f0a040239060;STRICT;HYPER-RATIONAL-001;abi1';
let instance=null,initializing=null,queue=Promise.resolve();
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
async function init(){
 if(instance)return;
 if(!initializing)initializing=(async()=>{
  const response=await fetch('../../assets/wasm/scholasticad-hypermesh.wasm');if(!response.ok)throw new Error('WASM HTTP '+response.status);
  instance=(await WebAssembly.instantiate(await response.arrayBuffer(),{env:{now:()=>performance.now()}})).instance.exports;
  const id=decoder.decode(new Uint8Array(instance.memory.buffer,instance.kernel_id_ptr(),instance.kernel_id_len()));
  if(instance.abi_version()!==VERSION||id!==KERNEL)throw new Error('Pinned ABI/kernel mismatch');
 })();
 await initializing;
}
function invoke(operation,operands){
 const started=performance.now(),texts=operands.map(o=>encoder.encode(o.authority.payload)),length=268+texts[0].length+(texts[1]?texts[1].length:0);
 const request=new Uint8Array(length),view=new DataView(request.buffer);
 view.setUint32(0,operation,true);view.setUint32(4,texts[0].length,true);view.setUint32(8,texts[1]?texts[1].length:0,true);
 operands.forEach((o,i)=>o.matrix.forEach((x,j)=>view.setFloat64(12+i*128+j*8,x,true)));
 request.set(texts[0],268);if(texts[1])request.set(texts[1],268+texts[0].length);
 let input=0,output=0,outputLength=0;
 try{
  input=instance.allocate(length);if(!input)throw Object.assign(new Error('Allocation refused'),{code:'EXACT_WORKER_OOM'});
  new Uint8Array(instance.memory.buffer,input,length).set(request);
  const transferred=performance.now();output=instance.execute(input,length);outputLength=instance.output_len();
  const text=decoder.decode(new Uint8Array(instance.memory.buffer,output,outputLength));
  if(text.startsWith('ERROR\n')){const lines=text.split('\n');throw Object.assign(new Error(lines.slice(2).join('\n')),{code:lines[1]});}
  if(!text.startsWith('OK\n'))throw new Error('Invalid ABI result');
  const authority=ScholastiCADGeometryAuthority.createExact({payload:text.slice(3)}),counts=authority.payload.split('\n',2)[1].split(' ').map(Number);
  return {authority,certainty:operation===0?'IMPORT_ONLY':'Certified',resultFrame:operation===0?'canonical-local':'common-world',vertices:counts[0],triangles:counts[1],memoryBytes:instance.memory.buffer.byteLength,timings:{marshal:transferred-started,decode:instance.phase_ms(0),transform:instance.phase_ms(1),kernel:instance.phase_ms(2),encode:instance.phase_ms(3),workerTotal:performance.now()-started}};
 }finally{if(output)instance.deallocate(output,outputLength);if(input)instance.deallocate(input,length);}
}
self.onmessage=function(event){
 const m=event.data;
 queue=queue.then(async()=>{
  const envelope={protocol:VERSION,epoch:m&&m.epoch,jobId:m&&m.jobId,requestType:m&&m.type,kernel:KERNEL};
  try{
   if(!m||m.protocol!==VERSION||!Number.isSafeInteger(m.jobId)||!Number.isSafeInteger(m.epoch))throw Object.assign(new Error('Protocol'),{code:'EXACT_PAYLOAD_INVALID'});
   const start=performance.now();await init();let result={};
   if(m.type==='INIT')result={startupMs:performance.now()-start,memoryBytes:instance.memory.buffer.byteLength};
   else if(m.type==='RELEASE')result={retainedAuthorities:0,memoryBytes:instance.memory.buffer.byteLength};
   else if(m.type==='REGISTER')result=invoke(0,[{authority:ScholastiCADGeometryAuthority.deserialize(m.authority),matrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}]);
   else if(m.type==='BOOLEAN'){
    if(!['union','subtract','intersect'].includes(m.operation)||!Array.isArray(m.operands)||m.operands.length!==2)throw Object.assign(new Error('Operation/operands'),{code:'EXACT_PAYLOAD_INVALID'});
    const operands=m.operands.map(o=>{
     if(typeof o.identity!=='string'||!o.identity||!Number.isSafeInteger(o.revision)||o.revision<0||!Array.isArray(o.matrix)||o.matrix.length!==16||!o.matrix.every(Number.isFinite))throw Object.assign(new Error('Operand/matrix'),{code:'EXACT_PAYLOAD_INVALID'});
     return Object.assign({},o,{authority:ScholastiCADGeometryAuthority.deserialize(o.authority)});
    });
    result=invoke({union:1,subtract:2,intersect:3}[m.operation],operands);result.operation=m.operation;result.identities=operands.map(o=>[o.identity,o.revision]);
   }else throw Object.assign(new Error('Unknown request'),{code:'EXACT_PAYLOAD_INVALID'});
   self.postMessage(Object.assign(envelope,{type:'RESULT'},result));
  }catch(e){self.postMessage(Object.assign(envelope,{type:'ERROR',code:e.code||(/out of memory/i.test(e.message||'')?'EXACT_WORKER_OOM':m&&m.type==='INIT'?'EXACT_WORKER_INIT_FAILED':'EXACT_BOOLEAN_FAILED'),message:e.message}));}
 });
};
