/* Beta execution/lifecycle only. No geometry algorithm, kernel or fallback. */
(function(G){
'use strict';
const api=G.ScholastiCADSetSquareBeta, T=G.THREE;
if(!api || !T) throw Error('SETSQUARE_WORKER_RUNTIME_MISSING');
const CONTRACT='CANONICAL-DIRECT-065', script=new URL(document.currentScript.src);
const workerURL=new URL('SetSquareBuildWorker.js',script);
workerURL.search=script.search;
const publicKeys=['legA','legB','thickness','type','withWindow','showNumbers','negativeMarks','border','tickWidth','markDepth','markSide','roundCorners','mmTickExtra','enableChamfer','chamferDepth','baseWall','canonicalDirectBeta','setSquareGenerator','setSquareCutterVersion','setSquareProfileVersion'];
const copy=x=>JSON.parse(JSON.stringify(x)), signature=x=>JSON.stringify(publicKeys.map(k=>x[k]));
const epoch=()=>performance.timeOrigin+performance.now();
const error=(code,message)=>Object.assign(new Error(message||code),{code});
const syncConstructor=T.SimpleSetSquareGeometry;
const csg=G.ScholastiCADSetSquareCSG;
// New Set Squares use CSG by default. Keep the legacy path available for rollback.
const csgEnabled=new URLSearchParams(location.search).get('setsquareCSG')!=='0';
const isCSG=p=>p?.setSquareGenerator==='csg-v1';
const active=new URLSearchParams(location.search).get('setsquareExecution')!=='sync';
let worker=null, workerReady=false, failure=null, running=null, controller=null, nextRequest=0, nextNamespace=0;
let restorationPreviews=new Map(), sceneGeneration=0;
const states=new Map(), byMesh=new WeakMap(), seeds=new WeakMap(), queue=[], idleWaiters=[];
const telemetry={contract:CONTRACT, strategy:'single-serial-latest-only', staleResults:0, requests:[], events:[], bootstrapMs:null};
function log(type,st,job){telemetry.events.push({type,at:performance.now(),objectId:st&&st.id,requestId:job&&job.requestId,generation:st&&st.generation});if(telemetry.events.length>1000)telemetry.events.shift();}
function fontId(){return G.loadedFonts&&G.loadedFonts['lato-bold']?'lato-bold':'lato-regular';}
function parameters(input){if(isCSG(input))return csg.parameters(input);const p=api.prepareParameters(input),out={};for(const k of publicKeys)if(p[k]!==undefined){if(!['string','number','boolean'].includes(typeof p[k]))throw error('SETSQUARE_WORKER_NON_SERIALIZABLE_PARAMETER');out[k]=p[k];}out.canonicalDirectBeta=true;return out;}
function isDirect(p){return isCSG(p)||active&&api.isDirect(p);}
function notify(st){if(!st)return;const pending=!!st.latest||!!(running&&running.state===st&&running.generation===st.generation);
    st.public={objectId:st.id,generation:st.generation,requestId:st.lastRequestId||null,publishedGeneration:st.publishedGeneration||0,
        pending,queuedLatest:st.latest?st.latest.generation:null,runningGeneration:running&&running.state===st?running.generation:null,
        error:st.error||null,label:st.error|| (pending?'Aggiornamento…':'Pronta'),last:st.last||null,alive:st.alive};
    if(controller){const queuedAt=performance.now();controller.$evalAsync(function(){const at=performance.now();controller.$broadcast('setsquareWorkerStateChanged',{uuid:st.mesh&&st.mesh.uuid});if(st.last){st.last.angularQueueMs=at-queuedAt;st.last.angularPublicationMs=performance.now()-at;}});}
}
function settle(job,status,value){if(job&&job.resolve){job.resolve({status,...(value||{})});job.resolve=null;}}
function drainIdle(){if(!running&&!queue.some(s=>s.alive&&s.latest)){while(idleWaiters.length)idleWaiters.shift()();}}
function failBootstrap(reason){failure=reason instanceof Error?reason:error('SETSQUARE_WORKER_BOOTSTRAP_FAILED',String(reason));workerReady=false;const failedRunning=running;running=null;if(failedRunning)settle(failedRunning,'error',{error:failure});
    for(const st of states.values()){st.error=failure.message;settle(st.latest,'error',{error:failure});st.latest=null;st.queued=false;notify(st);}queue.length=0;
    drainIdle();
}
function ensureWorker(){if(worker||failure)return;if(typeof G.Worker!=='function'){failBootstrap(error('SETSQUARE_WORKER_UNAVAILABLE'));return;}
    try{worker=new Worker(workerURL);worker.onerror=function(e){e.preventDefault();failBootstrap(error('SETSQUARE_WORKER_BOOTSTRAP_FAILED',e.message||'Worker unavailable'));};worker.onmessage=receive;}
    catch(e){failBootstrap(error('SETSQUARE_WORKER_BOOTSTRAP_FAILED',e.message));}
}
function enqueue(st){if(!st.queued&&(!running||running.state!==st)){queue.push(st);st.queued=true;}}
function pump(){if(running||!workerReady||failure)return;let st;while(queue.length){const x=queue.shift();x.queued=false;if(x.alive&&x.latest){st=x;break;}}if(!st){drainIdle();return;}
    const job=st.latest;st.latest=null;running=job;job.started=performance.now();log('started',st,job);notify(st);
    try{worker.postMessage({type:'build',contract:CONTRACT,objectId:st.id,requestId:job.requestId,generation:job.generation,parameters:job.parameters,fontId:job.fontId});}catch(e){failBootstrap(error('SETSQUARE_WORKER_POST_FAILED',e.message));}
}
function refresh(mesh){if(!controller||!mesh)return;for(const key of ['projections','wireframes','outlines']){const h=controller[key]&&controller[key][mesh.name];if(h&&typeof h.update==='function')h.update();}controller.render();}
function preserveCSGIdentity(g,p){
    g.type='SimpleSetSquareGeometry';
    g.parameters=copy(p);
    g.canonicalDirectWorker=true;
    g.clone=function(){
        const cloned=preserveCSGIdentity(T.Geometry.prototype.clone.call(this),this.parameters);
        if(this._measurementSnapshot)cloned._measurementSnapshot=true;
        return cloned;
    };
    return g;
}
function frameMatrix(values){
    if(!Array.isArray(values)||values.length!==16||!values.every(Number.isFinite))throw error('SETSQUARE_CSG_FRAME_INVALID');
    const m=new T.Matrix4().fromArray(values), e=m.elements;
    const axes=[0,4,8].map(i=>new T.Vector3(e[i],e[i+1],e[i+2]));
    if(e[3]!==0||e[7]!==0||e[11]!==0||e[15]!==1||
        axes.some((v,i)=>Math.abs(v.lengthSq()-1)>1e-7||axes.slice(i+1).some(w=>Math.abs(v.dot(w))>1e-7))){
        throw error('SETSQUARE_CSG_FRAME_INVALID');
    }
    return m;
}
function transformedFrame(mesh,baked,keepTransforms){
    const user=mesh.userData;
    if(user.setSquareCSGBakedIsometry&&!user.setSquareCSGLocalFrame)return null;
    const history=new T.Matrix4();
    for(const matrix of mesh.transformations||[])history.premultiply(matrix);
    const result=baked.clone().multiply(history);
    if(user.setSquareCSGLocalFrame)result.multiply(frameMatrix(user.setSquareCSGLocalFrame));
    if(keepTransforms)result.premultiply(new T.Matrix4().getInverse(history));
    return frameMatrix(result.toArray()).toArray();
}
function applyLocalFrame(mesh,g){
    const values=mesh.userData.setSquareCSGLocalFrame;
    if(!values)return;
    const matrix=frameMatrix(values);
    g.applyMatrix(matrix);
    if(matrix.determinant()<0)for(const face of g.faces){
        [face.a,face.c]=[face.c,face.a];
    }
    g.computeFlatVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
}
function cutterFor(mesh){
    const p=mesh.geometry.parameters;
    // Version 1 always cuts with the saved/published material, including for
    // transformed snapshots whose parametric frame cannot be reconstructed.
    if(p.setSquareCutterVersion===1)return mesh;
    // Complex tools use the published, already posed solid as the cutter.
    if(!p.negativeMarks||p.enableChamfer||p.roundCorners||p.showNumbers)return mesh;
    if(!csg.admits(p)||(mesh.userData.setSquareCSGBakedIsometry&&!mesh.userData.setSquareCSGLocalFrame))return mesh;
    // Same unengraved profile used by the public flat negative tool.
    const [a,b]=csg.outerLegs(p),shape=buildTriangleShape(a,b,0);
    if(p.withWindow)shape.holes.push(buildWindowHole(a,b,p.border));
    const g=new T.ExtrudeGeometry(shape,{steps:1,depth:p.thickness,bevelEnabled:false});
    g.applyMatrix(new T.Matrix4().set(1,0,0,-a/2,0,0,1,-p.thickness/2,0,-1,0,b/2,0,0,0,1));
    g.type='SimpleSetSquareGeometry';g.parameters=p;
    applyLocalFrame(mesh,g);
    for(const matrix of mesh.transformations||[])g.applyMatrix(matrix);
    const operand=mesh.clone(false);
    operand.parent=mesh.parent;operand.geometry=g;operand.hole=true;
    return operand;
}
function makeGeometry(data,p){
    if(isCSG(p)){
        const g=new T.Geometry();
        for(let i=0;i<data.positions.length;i+=3)g.vertices.push(new T.Vector3(data.positions[i],data.positions[i+1],data.positions[i+2]));
        for(let i=0;i<data.indices.length;i+=3)g.faces.push(new T.Face3(data.indices[i],data.indices[i+1],data.indices[i+2]));
        g.computeFlatVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
        return preserveCSGIdentity(g,p);
    }
    const g=new T.BufferGeometry(), positions=data?data.positions:new Float32Array(0), indices=data?data.indices:new Uint32Array(0);
    g.addAttribute('position',new T.BufferAttribute(positions,3));g.setIndex(new T.BufferAttribute(indices,1));
    g.addAttribute('color',new T.BufferAttribute(new Float32Array(positions.length).fill(1),3));
    g.vertices=[];for(let i=0;i<positions.length;i+=3)g.vertices.push(new T.Vector3(positions[i],positions[i+1],positions[i+2]));
    g.faces=[];for(let i=0;i<indices.length;i+=3)g.faces.push(new T.Face3(indices[i],indices[i+1],indices[i+2]));g.faceVertexUvs=[[]];
    g.type='SimpleSetSquareGeometry';g.parameters=copy(p);g.canonicalDirectBeta=true;g.canonicalDirectWorker=true;g.workerPendingInitial=!data;
    let shared=true;
    function syncPosition(){if(shared){g.addAttribute('position',new T.BufferAttribute(g.attributes.position.array.slice(),3));shared=false;}const a=g.attributes.position;for(let i=0;i<g.vertices.length;i++)a.setXYZ(i,g.vertices[i].x,g.vertices[i].y,g.vertices[i].z);a.needsUpdate=true;}
    g.computeFaceNormals=function(){T.Geometry.prototype.computeFaceNormals.call(this);};
    g.computeFlatVertexNormals=function(){this.computeFaceNormals();T.Geometry.prototype.computeFlatVertexNormals.call(this);T.BufferGeometry.prototype.computeVertexNormals.call(this);};
    g.computeBoundingBox=function(){if(this.vertices.length){T.Geometry.prototype.computeBoundingBox.call(this);}else{const x=(p.legA+10)/2,z=(p.legB+10)/2;this.boundingBox=new T.Box3(new T.Vector3(-x,-p.thickness/2,-z),new T.Vector3(x,p.thickness/2,z));}};
    g.computeBoundingSphere=function(){if(this.vertices.length)T.Geometry.prototype.computeBoundingSphere.call(this);else this.boundingSphere=new T.Sphere(new T.Vector3(),0);};
    g.applyMatrix=function(m){if(m.equals(new T.Matrix4()))return this;for(const v of this.vertices)v.applyMatrix4(m);syncPosition();this.computeFlatVertexNormals();this.computeBoundingBox();this.computeBoundingSphere();return this;};
    g.clone=function(){const a=new Float32Array(this.vertices.length*3),ix=new Uint32Array(this.faces.length*3);this.vertices.forEach((v,i)=>{a[i*3]=v.x;a[i*3+1]=v.y;a[i*3+2]=v.z;});this.faces.forEach((f,i)=>{ix[i*3]=f.a;ix[i*3+1]=f.b;ix[i*3+2]=f.c;});const c=makeGeometry(this.vertices.length?{positions:a,indices:ix}:null,this.parameters);c.workerPendingInitial=this.workerPendingInitial;for(let i=0;i<this.vertices.length;i++)c.vertices[i].copy(this.vertices[i]);return c;};
    Object.defineProperty(g,'verticesNeedUpdate',{configurable:true,get(){return false;},set(v){if(v)syncPosition();}});
    g.computeFlatVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
function receive(event){const msg=event.data;if(msg.type==='ready'){if(msg.contract!==CONTRACT){failBootstrap(error('SETSQUARE_WORKER_CONTRACT_MISMATCH'));return;}workerReady=true;telemetry.bootstrapMs=msg.bootstrapMs;pump();return;}
    if(msg.type==='bootstrap-error'){failBootstrap(error(msg.error.code,msg.error.message));return;}
    if(msg.type==='transfer-ack'){const r=telemetry.requests.find(x=>x.requestId===msg.requestId);if(r)Object.assign(r,{postMessageMs:msg.postMessageMs,detached:msg.positionDetached&&msg.indexDetached});return;}
    const job=running;if(!['result','build-error'].includes(msg.type)||!job||job.requestId!==msg.requestId||job.state.id!==msg.objectId||job.generation!==msg.generation||msg.contract!==CONTRACT)return;
    const st=job.state, current=st.alive&&st.generation===job.generation&&!st.latest;running=null;
    const record={requestId:job.requestId,objectId:st.id,generation:job.generation,current,fontId:job.fontId,computeMs:msg.computeMs||null,transferMs:msg.sentAt?epoch()-msg.sentAt:null,queueMs:job.started-job.accepted,validationMs:job.validationMs,profile:isCSG(job.parameters)?msg.profile:undefined,packingMs:msg.packingMs||0,publishMs:0,bufferGeometryMs:0};
    telemetry.requests.push(record);if(telemetry.requests.length>500)telemetry.requests.shift();
    if(!current){telemetry.staleResults++;settle(job,'obsolete');log('stale-result',st,job);}
    else if(msg.type==='build-error'){st.error=msg.error.message;settle(job,'error',{error:error(msg.error.code,msg.error.message)});log('build-error',st,job);}
    else{let geometry=null,old=null;try{
        if(st.mesh){const at=performance.now();geometry=makeGeometry(msg,msg.parameters);if(isCSG(msg.parameters))applyLocalFrame(st.mesh,geometry);record.bufferGeometryMs=performance.now()-at;old=st.mesh.geometry;const pub=performance.now();
            if(st.publish)st.publish(geometry);else{for(const m of st.mesh.transformations||[])geometry.applyMatrix(m);st.mesh.geometry=geometry;refresh(st.mesh);}
            old.dispose();
            record.publishMs=performance.now()-pub;
        }
        api.lastBuild=msg.profile;if(msg.profile){api.builds.push(msg.profile);if(api.builds.length>200)api.builds.shift();}
        st.error=null;st.committed=copy(msg.parameters);st.baseData=isCSG(msg.parameters)?null:{positions:msg.positions,indices:msg.indices};st.publishedGeneration=job.generation;st.last=record;
        settle(job,'published',{data:msg,geometry});log('published',st,job);
    }catch(e){if(st.mesh&&old)st.mesh.geometry=old;if(geometry)geometry.dispose();st.error=e.message;settle(job,'error',{error:e});log('publication-error',st,job);}}
    if(!st.mesh&&!st.latest)states.delete(st.id);if(!st.alive)states.delete(st.id);if(st.latest)enqueue(st);notify(st);pump();drainIdle();
}
function createState(mesh,p,font){const st={id:(mesh?mesh.uuid:'data')+':'+(++nextNamespace),mesh,alive:true,generation:0,desired:copy(p),committed:mesh&&!mesh.geometry.workerPendingInitial?copy(mesh.geometry.parameters):null,fontId:font,latest:null,queued:false,error:null,dirty:false};states.set(st.id,st);if(mesh)byMesh.set(mesh,st);notify(st);return st;}
function obsolete(st){if(st.latest){settle(st.latest,'obsolete');st.latest=null;}if(running&&running.state===st)settle(running,'obsolete');st.generation++;}
function request(mesh,input,options){options=options||{};const p=parameters(input),font=options.fontId||fontId();let st=mesh?byMesh.get(mesh):null;if(!st)st=createState(mesh,p,font);
    const validationStarted=performance.now(),csgReason=isCSG(p)?csg.validate(p):null,
        snapshotOnly=mesh?.userData.setSquareCSGBakedIsometry&&!mesh.userData.setSquareCSGLocalFrame,valid=isCSG(p)
        ? {valid:csgEnabled&&!snapshotOnly&&!csgReason,code:'SETSQUARE_CSG_RECIPE_UNSUPPORTED',
            message:!csgEnabled?'Modifica CSG disponibile con ?setsquareCSG=1.'
                :snapshotOnly?'La riflessione di questa snapshot è priva della matrice necessaria per rigenerare la ricetta.'
                :csgReason==='WINDOW'?'La finestra non entra nel profilo con queste dimensioni e questo bordo.'
                :csgReason==='WINDOW_CLEARANCE'?'Aumenta il bordo per lasciare spazio tra la finestra e lo smusso o l’arrotondamento.'
                :csgReason==='RELIEF_CLEARANCE'?'Aumenta il bordo per lasciare spazio alle tacche e ai numeri in rilievo.'
                :'Ricetta CSG non ammessa ('+csgReason+').' }
        : api.validate(p),validationMs=performance.now()-validationStarted;if(!valid.valid){obsolete(st);st.error=valid.message;notify(st);if(!mesh)states.delete(st.id);return Promise.resolve({status:'error',error:error(valid.code,valid.message)});}
    st.publish=options.publish||null;
    if(signature(p)===signature(st.desired)&&font===st.fontId&&!st.error&&(st.latest||running&&running.state===st&&running.generation===st.generation))return st.promise;
    if(st.committed&&signature(p)===signature(st.committed)&&font===st.fontId&&!st.error&&!options.force&&!options.publish){return Promise.resolve({status:'unchanged'});}
    obsolete(st);st.desired=p;st.fontId=font;st.error=null;st.dirty=!options.initial&&!isCSG(p);
    let resolve;const promise=new Promise(r=>{resolve=r;});const job={state:st,parameters:copy(p),fontId:font,generation:st.generation,requestId:++nextRequest,accepted:performance.now(),validationMs,resolve};
    st.promise=promise;st.latest=job;st.lastRequestId=job.requestId;log('requested',st,job);enqueue(st);notify(st);ensureWorker();if(failure){st.error=failure.message;settle(job,'error',{error:failure});st.latest=null;notify(st);if(!mesh)states.delete(st.id);}pump();return promise;
}
function bind(mesh){
    if(isCSG(mesh?.geometry?.parameters)){
        seeds.delete(mesh);
        if(!byMesh.has(mesh)){
            preserveCSGIdentity(mesh.geometry,mesh.geometry.parameters);
            createState(mesh,mesh.geometry.parameters,fontId());
        }
        return;
    }
    if(!mesh||!mesh.geometry||!mesh.geometry.canonicalDirectWorker||byMesh.has(mesh))return;const seed=seeds.get(mesh),p=copy(seed?seed.parameters:mesh.geometry.parameters),preview=restorationPreviews.get(mesh.name);seeds.delete(mesh);
    if(mesh.geometry.workerPendingInitial&&preview){restorationPreviews.delete(mesh.name);const placeholder=mesh.geometry;mesh.geometry=preview;preview.workerPendingInitial=true;placeholder.dispose();}
    request(mesh,p,{initial:true,fontId:seed?seed.fontId:fontId()});if(preview)refresh(mesh);
}
function remove(mesh){const st=byMesh.get(mesh);if(!st)return;obsolete(st);st.alive=false;st.publish=null;st.baseData=null;if(running&&running.state===st)running.publish=null;byMesh.delete(mesh);if(!running||running.state!==st)states.delete(st.id);notify(st);log('deleted',st);drainIdle();}
function invalidateAll(csgOnly=false){sceneGeneration++;for(const st of states.values())if(st.alive&&(st.mesh||isCSG(st.desired))&&(!csgOnly||isCSG(st.desired))){obsolete(st);st.error=null;if(st.mesh)notify(st);else if(running?.state!==st)states.delete(st.id);}pump();}
function duplicate(mesh){const old=byMesh.get(mesh),n=mesh.clone();n.geometry=mesh.geometry.clone();n.material=mesh.material.clone();n.name='';n.transformations=(mesh.transformations||[]).map(m=>m.clone());if(mesh.rawTransform)n.rawTransform={translation:mesh.rawTransform.translation.clone(),rotation:mesh.rawTransform.rotation.clone(),scale:mesh.rawTransform.scale.clone()};seeds.set(n,{parameters:copy(old?old.desired:mesh.geometry.parameters),fontId:old?old.fontId:fontId()});return n;}
function serialize(records){if(!controller)return records;for(const mesh of controller.sceneObjects){const st=byMesh.get(mesh);if(isCSG(mesh.geometry?.parameters)||!st||!st.alive||st.committed&&signature(st.desired)===signature(st.committed))continue;for(const r of records){if(!r.object||r.object.name!==mesh.name)continue;r.simpleSetSquareParams=copy(st.desired);for(const g of r.geometries||[])if(g.uuid===r.object.geometry){g.type='SimpleSetSquareGeometry';g.parameters=copy(st.desired);g.data={vertices:[],normals:[],faces:[],uvs:[]};}}}return records;}
function bindController(scope){if(controller===scope)return;controller=scope;
    const add=scope.addObject;scope.addObject=function(...args){const r=add.apply(this,args);bind(r);return r;};
    const del=scope.deleteObject;scope.deleteObject=function(mesh){mesh.traverse(remove);return del.apply(this,arguments);};
    const save=scope.getMeshesForSave;scope.getMeshesForSave=function(){return serialize(save.apply(this,arguments));};
    const history=scope.initHistory;scope.initHistory=function(){for(const st of states.values())st.dirty=false;return history.apply(this,arguments);};
    const recover=scope.recoverHistory;scope.recoverHistory=function(dir){if(dir==='-'&&[...states.values()].some(s=>s.alive&&s.dirty))scope.initHistory(undefined,undefined,{commitImmediately:true});for(const g of restorationPreviews.values())g.dispose();restorationPreviews=new Map();for(const mesh of scope.sceneObjects)if(byMesh.has(mesh)&&mesh.geometry.vertices.length)restorationPreviews.set(mesh.name,mesh.geometry.clone());
        const previews=restorationPreviews;invalidateAll();const result=recover.apply(this,arguments);setTimeout(()=>{for(const g of previews.values())g.dispose();previews.clear();},1000);return result;};
    const boolean=scope.runBooleanPair;scope.runBooleanPair=function(op,a,b,options){
        if([a,b].some(m=>status(m)?.pending))return Promise.reject(error('SETSQUARE_BUILD_PENDING'));
        if(![a,b].some(m=>m?.hole&&isCSG(m.geometry?.parameters)))return boolean.apply(this,arguments);
        const owned=[];
        const prepare=m=>{
            if(!m?.hole||!isCSG(m.geometry?.parameters))return m;
            const operand=cutterFor(m);
            if(operand!==m)owned.push(operand.geometry);
            return operand;
        };
        return Promise.resolve().then(()=>boolean.call(this,op,prepare(a),prepare(b),options))
            .finally(()=>owned.forEach(g=>g.dispose()));
    };
    for(const mesh of scope.sceneObjects)bind(mesh);
}
function status(mesh){return byMesh.get(mesh)?.public||null;}
function pendingGeometry(input){return makeGeometry(null,parameters(input));}
function WorkerSetSquare(legA,legB,thickness,type,withWindow,showNumbers,negativeMarks,options){options=options||{};if(!isDirect(options))return Reflect.construct(syncConstructor,Array.from(arguments));return pendingGeometry({...options,legA,legB,thickness,type,withWindow,showNumbers,negativeMarks});}
WorkerSetSquare.prototype=syncConstructor.prototype;if(active)T.SimpleSetSquareGeometry=WorkerSetSquare;
let defaultPacket;
async function loadDefaultPacket(p){
    const url=new URL('../../../setsquare-default.php',script);
    url.search=script.search;
    const response=await fetch(url);
    if(!response.ok){
        const reason=response.headers.get('X-Set-Square-Fallback');
        throw Error('HTTP '+response.status+(reason?' ('+reason+')':''));
    }
    if(response.headers.get('X-Set-Square-Recipe')!==JSON.stringify(p))throw Error('recipe mismatch');
    const expected=response.headers.get('X-Set-Square-SHA256');
    const vertexBytes=Number(response.headers.get('X-Set-Square-Position-Bytes'));
    const buffer=await response.arrayBuffer();
    if(!expected||!Number.isInteger(vertexBytes)||vertexBytes<=0||vertexBytes>=buffer.byteLength||
        vertexBytes%12||(buffer.byteLength-vertexBytes)%12)throw Error('invalid buffer layout');
    const hash=await G.crypto.subtle.digest('SHA-256',buffer);
    const actual=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
    if(actual!==expected)throw Error('SHA-256 mismatch');
    return {positions:new Float32Array(buffer,0,vertexBytes/4),indices:new Uint32Array(buffer,vertexBytes)};
}
async function createCSG(input){
    const p=csg.creationParameters(input), generation=sceneGeneration;
    if(input===undefined&&csgEnabled){
        defaultPacket ||= loadDefaultPacket(p).catch(error=>{
            G.console.debug('[ScholastiCAD] Set Square default package unavailable, using CSG:',error.message);
            return null;
        });
        const data=await defaultPacket;
        if(generation!==sceneGeneration)return null;
        if(data)return makeGeometry(data,p);
    }
    const result=await request(null,p,{fontId:'lato-bold',initial:true});
    if(generation!==sceneGeneration)return null;
    if(result.status==='published')return makeGeometry(result.data,result.data.parameters);
    if(result.status==='obsolete')return null;
    throw result.error;
}
const client={active,csgEnabled,isCSG,transformedFrame,invalidateCSG(){invalidateAll(true);},createCSG,contract:CONTRACT,request,bind,remove,duplicate,bindController,status,serialize,parameters,isDirect,telemetry,
    resetDraft(mesh){const st=byMesh.get(mesh);if(st&&st.committed){obsolete(st);st.desired=copy(st.committed);st.error=null;notify(st);}},
    cancel(mesh){const st=byMesh.get(mesh);if(st){obsolete(st);st.error=null;notify(st);pump();}},
    has(mesh){return byMesh.has(mesh);},desiredParameters(mesh){const st=byMesh.get(mesh);return copy(st&&!(st.error&&isCSG(mesh.geometry.parameters))?st.desired:mesh.geometry.parameters);},buildData(p,font){return request(null,p,{fontId:font,initial:true,force:true}).then(r=>{if(r.status!=='published')throw r.error||error('SETSQUARE_WORKER_DATA_CANCELLED');return r.data;});},
    whenIdle(){return new Promise(resolve=>{idleWaiters.push(resolve);drainIdle();});},
    dispose(){if(worker)worker.terminate();worker=null;workerReady=false;failBootstrap(error('SETSQUARE_WORKER_DISPOSED'));},
    snapshot(){return{running:running?{objectId:running.state.id,requestId:running.requestId,generation:running.generation}:null,queued:queue.filter(s=>s.alive&&s.latest).map(s=>({objectId:s.id,generation:s.latest.generation})),staleResults:telemetry.staleResults,failed:failure&&failure.message,states:[...states.values()].map(s=>s.public)};}};
G.ScholastiCADSetSquareWorker=client;
G.addEventListener('beforeunload',()=>{if(worker)worker.terminate();});
})(window);
