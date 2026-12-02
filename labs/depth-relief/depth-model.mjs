import {modelsURL} from './asset-urls.mjs';

export const depthModel = 'onnx-community/depth-anything-v2-small';

export function depthFiles(dtype) {
    return ['config.json', 'preprocessor_config.json',
        dtype === 'q8' ? 'onnx/model_quantized.onnx' : 'onnx/model.onnx'];
}

export function depthFileURL(file) {
    return new URL(depthModel + '/' + file, modelsURL).href;
}

export async function depthCacheHits(dtypes) {
    try {
        const files = new Set(dtypes.flatMap(depthFiles));
        const matches = await Promise.all([...files].map(async file =>
            [file, await globalThis.caches.match(depthFileURL(file), {cacheName: 'transformers-cache'})]));
        return new Set(matches.filter(([, response]) => response?.ok).map(([file]) => file));
    } catch {
        return new Set();
    }
}
