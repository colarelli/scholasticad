import {modelsURL, runtimeURL} from './asset-urls.mjs';

export async function loadTransformers() {
    const library = new URL('transformers.min.js', runtimeURL);
    let transformers;
    try {
        transformers = await import(library);
    } catch (error) {
        throw new Error('Runtime AI locale non disponibile. Verifica l’installazione degli asset.', {cause: error});
    }
    const {env} = transformers;
    env.allowLocalModels = true;
    env.allowRemoteModels = false;
    env.localModelPath = modelsURL;
    // Portable launches use ephemeral origins. Avoid storing another copy at every launch.
    env.useBrowserCache = !new URL(self.location.href).searchParams.has('offline');
    env.backends.onnx.wasm.wasmPaths = runtimeURL;
    env.backends.onnx.wasm.numThreads = 1;
    env.backends.onnx.wasm.proxy = false;
    return transformers;
}
