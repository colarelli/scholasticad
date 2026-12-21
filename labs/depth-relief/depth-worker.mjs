import {loadTransformers} from './inference.mjs';
import {depthCacheHits, depthFileURL, depthFiles, depthModel} from './depth-model.mjs';

let lib = null, estimator = null, signature = '';

self.onmessage = async ({data: m}) => {
    const send = (kind, fields = {}) => self.postMessage({kind, id: m.id, ...fields});
    let stage = 'libraries', loadFailure;
    const phase = (name, fields) => {
        stage = name;
        send('phase', {stage, ...fields});
    };
    try {
        const t0 = performance.now();
        if (!lib) {
            phase('libraries');
            lib = await loadTransformers();
        }
        const sig = m.device + '|' + m.dtype;
        const reused = signature === sig && !!estimator;
        if (!reused) {
            if (estimator) {
                await estimator.dispose();
                estimator = null;
                signature = '';
            }
            const files = depthFiles(m.dtype);
            const useCache = lib.env.useBrowserCache;
            const hits = m.parts ? new Set(files) : useCache ? await depthCacheHits([m.dtype]) : new Set();
            const weights = files.at(-1);
            phase('model', {cached: files.every(file => hits.has(file))});
            const waiting = new Set(files);
            const urls = new Map(files.map(file => [depthFileURL(file), file]));
            const headers = new Map();
            const fetchResource = self.fetch;
            lib.env.useBrowserCache = useCache && !m.parts;
            // Transformers reports the same callback sequence for cached and fetched bodies.
            // Observe only this model's HTTP responses, without changing request options.
            self.fetch = async (input, options) => {
                const file = urls.get(input?.url ?? String(input));
                if (m.parts && file) {
                    const blob = m.parts[file];
                    if (!blob) throw Error('Missing local model asset');
                    return new Response(blob, {headers: {'Content-Length': blob.size}});
                }
                if (m.parts && String(input?.url ?? input).startsWith(lib.env.localModelPath)) {
                    return new Response(null, {status: 404});
                }
                if (!file) return fetchResource.call(self, input, options);
                try {
                    const response = await fetchResource.call(self, input, options);
                    if (!response.ok) loadFailure = response.status === 404 || response.status === 410 ? 'missing' : 'download';
                    const encoded = response.headers.get('Content-Encoding');
                    headers.set(file, encoded && encoded !== 'identity' ? null : Number(response.headers.get('Content-Length')) || null);
                    return response;
                } catch (error) {
                    loadFailure = 'download';
                    throw error;
                }
            };
            try {
                estimator = await lib.pipeline('depth-estimation', depthModel, {
                    device: m.device, dtype: m.dtype,
                    progress_callback(p) {
                        if (p.file === weights && p.status === 'progress') {
                            send('progress', {
                                loaded: p.loaded,
                                total: headers.get(p.file) ?? (hits.has(p.file) ? p.total : null),
                                cached: hits.has(p.file),
                            });
                        }
                        if (p.status === 'done' && waiting.delete(p.file) && !waiting.size) phase('init');
                    },
                });
            } finally {
                self.fetch = fetchResource;
                lib.env.useBrowserCache = useCache;
            }
            signature = sig;
        }
        const t1 = performance.now();
        stage = 'analysis';
        send('running', {reused});
        const input = new lib.RawImage(new Uint8ClampedArray(m.rgb), m.w, m.h, 3);
        const output = await estimator(input);
        const tensor = output.predicted_depth;
        if (!tensor || tensor.dims.length < 2) throw Error('Il modello non ha restituito predicted_depth');
        const w = tensor.dims.at(-1), h = tensor.dims.at(-2), raw = Float32Array.from(tensor.data);
        if (w < 2 || h < 2 || raw.length !== w*h || !raw.every(Number.isFinite)) throw Error('Dimensioni o valori del tensore non validi');
        const info = {device:m.device, dtype:m.dtype, input:[m.w,m.h], tensor:[w,h], modelLoadMs:t1-t0, inferenceMs:performance.now()-t1, reused};
        self.postMessage({kind:'result', id:m.id, w,h,raw,info}, [raw.buffer]);
    } catch (error) {
        const message = String(error?.message || error);
        const gpuUnavailable = m.device === 'webgpu' && (!navigator.gpu ||
            /no (available )?(gpu )?adapter|webgpu.*(?:unavailable|not supported|not available)|requestAdapter/i.test(message));
        const code = loadFailure || (gpuUnavailable ? 'gpu' : stage === 'model'
            ? (/file was not found locally/.test(message) ? 'missing' : 'download')
            : stage);
        send('error', {error: message, code});
    }
};
