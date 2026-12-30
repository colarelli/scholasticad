/* Dedicated build worker for the opt-in Set Square generators. */
'use strict';
self.window = self;
const CONTRACT = 'CANONICAL-DIRECT-065';
const epoch = () => performance.timeOrigin + performance.now();
let api, ready = false, csgKernel;
function getCSGKernel(){
    if(!csgKernel){
        const version=self.location.search;
        importScripts('SetSquareCSGRecipes.js'+version,'SetSquareCSGGeometry.js'+version,'../booleans/boolean-output-safety.js'+version);
        const url=new URL('../../../lib/manifold/manifold.js',self.location.href);
        csgKernel=import(url.href).then(async ({default:factory})=>{
            const kernel=await factory({locateFile:name=>new URL(name,url).href});
            kernel.setup();
            return kernel;
        });
    }
    return csgKernel;
}
const fonts = Object.create(null);
const csgCache = new Map();
const maxCacheBytes = 1024 * 1024;
let csgCacheBytes = 0;

function buildCSG(kernel, parameters){
    const {setSquareCutterVersion,...geometryParameters}=parameters;
    const key=JSON.stringify(geometryParameters);
    const previous=csgCache.get(key);
    if(previous){
        csgCache.delete(key);
        csgCache.set(key,previous);
        return {
            positions:previous.positions.slice(),indices:previous.indices.slice(),parameters,
            profile:{...previous.profile,cacheHit:true,constructionMs:0,validationMs:0,geometricGateMs:0,cacheBytes:csgCacheBytes}
        };
    }

    const built=self.buildSetSquareCSG(kernel,parameters,fonts['lato-bold']);
    const bytes=built.positions.byteLength+built.indices.byteLength;
    if(bytes<=maxCacheBytes){
        while(csgCache.size>=4||csgCacheBytes+bytes>maxCacheBytes){
            const oldest=csgCache.keys().next().value;
            csgCacheBytes-=csgCache.get(oldest).bytes;
            csgCache.delete(oldest);
        }
        csgCache.set(key,{positions:built.positions.slice(),indices:built.indices.slice(),profile:{...built.profile},bytes});
        csgCacheBytes+=bytes;
    }
    built.profile.cacheHit=false;
    built.profile.cacheBytes=csgCacheBytes;
    return built;
}
async function bootstrap() {
    const started = performance.now();
    try {
        importScripts(...['../../../lib/threejs/three.js', '../SetSquareGeometry.js', 'CanonicalSetSquareRuntime.js'].map(file => file + self.location.search));
        api = self.ScholastiCADSetSquareBeta;
        if (api.runtimeContract !== CONTRACT) throw Error('SETSQUARE_WORKER_CONTRACT_MISMATCH');
        for (const id of ['lato-regular', 'lato-bold']) {
            const response = await fetch('../../../fonts/modeler/lato/' + id + '.json');
            if (!response.ok) throw Error('SETSQUARE_WORKER_FONT_UNAVAILABLE: ' + id);
            fonts[id] = new THREE.Font(await response.json());
        }
        ready = true;
        self.postMessage({type:'ready', contract:CONTRACT, bootstrapMs:performance.now()-started, fonts:Object.keys(fonts)});
    } catch (error) {
        self.postMessage({type:'bootstrap-error', error:{code:'SETSQUARE_WORKER_BOOTSTRAP_FAILED', message:String(error.message || error)}});
    }
}
self.onmessage = async function(event) {
    const request = event.data;
    if (!request || request.type !== 'build') return;
    const header = {objectId:request.objectId, requestId:request.requestId, generation:request.generation, contract:CONTRACT};
    try {
        if (!ready) throw Error('SETSQUARE_WORKER_NOT_READY');
        if (request.contract !== CONTRACT) throw Error('SETSQUARE_WORKER_CONTRACT_MISMATCH');
        if (!fonts[request.fontId]) throw Error('SETSQUARE_WORKER_FONT_UNAVAILABLE');
        self.loadedFonts = {'lato-regular':fonts['lato-regular']};
        if (request.fontId === 'lato-bold') self.loadedFonts['lato-bold'] = fonts['lato-bold'];
        const startedAt = epoch(), started = performance.now();
        let built;
        if(request.parameters.setSquareGenerator==='csg-v1'){
            const cold=!csgKernel, initStart=performance.now();
            const kernel=await getCSGKernel();
            const kernelInitMs=cold?performance.now()-initStart:0;
            if(!self.ScholastiCADSetSquareCSG.admits(request.parameters))throw Error('SETSQUARE_CSG_RECIPE_UNSUPPORTED');
            built=buildCSG(kernel,self.ScholastiCADSetSquareCSG.parameters(request.parameters));
            built.profile.kernelInitMs=kernelInitMs;
            built.profile.wasmHeapCapacity=kernel.HEAPU8?.byteLength;
        }else built=api.build(request.parameters);
        // Consume only source diagnostics already computed by the qualified runtime.
        // An invalid source must never replace the last valid main-thread geometry.
        const invalid = Array.isArray(built.invalid) ? built.invalid.length : Number(built.invalid || 0);
        const source = built.summary || {}, topology = built.topology || {};
        const failed = invalid || Number(source.invalid || 0) ||
            ['boundary', 'nonManifold', 'winding'].some(key => Number(source[key] || 0) || Number(topology[key] || 0));
        if (failed) {
            const error = Error('SETSQUARE_SOURCE_INVALID: Direct source rejected: invalid=' + invalid + ', topology=' +
                JSON.stringify({boundary:source.boundary || topology.boundary || 0,
                    nonManifold:source.nonManifold || topology.nonManifold || 0,
                    winding:source.winding || topology.winding || 0}));
            error.code = 'SETSQUARE_SOURCE_INVALID';
            throw error;
        }
        const computeMs = performance.now()-started, packing = performance.now();
        if (!(built.positions instanceof Float32Array) || !(built.indices instanceof Uint32Array)) throw Error('SETSQUARE_WORKER_BUFFER_FORMAT');
        const result = {...header, type:'result', positions:built.positions, indices:built.indices,
            parameters:built.parameters, profile:built.profile, computeMs, startedAt, sentAt:epoch(), packingMs:performance.now()-packing};
        const posted = performance.now();
        self.postMessage(result, [built.positions.buffer, built.indices.buffer]);
        self.postMessage({...header, type:'transfer-ack', postMessageMs:performance.now()-posted,
            positionDetached:built.positions.byteLength===0, indexDetached:built.indices.byteLength===0});
    } catch (error) {
        self.postMessage({...header, type:'build-error', error:{code:String(error.code || 'SETSQUARE_WORKER_BUILD_FAILED'), message:String(error.message || error)}});
    }
};
bootstrap();
