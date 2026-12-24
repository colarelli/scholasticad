'use strict';

importScripts('print-check.js' + self.location.search, 'project-check.js' + self.location.search);

const kernelUrl = new URL('../../lib/manifold/manifold.js', self.location);
const kernelReady = import(kernelUrl.href).then(async ({default: factory}) => {
    const kernel = await factory({locateFile: name => new URL(name, kernelUrl).href});
    kernel.setup();
    return kernel;
});

self.onmessage = async ({data: {request, objects, row, drawings, limit, minWidth, bed}}) => {
    try {
        const kernel = await kernelReady;
        if (drawings) {
            self.postMessage({request, row, strokes: compareStrokes(kernel, drawings, limit)});
            return;
        }
        const result = checkProject(kernel, objects, {minWidth, bed});
        const meshes = [result, ...result.notices].flatMap(({pieces, places}) => pieces || places).map(({mesh}) => mesh).filter(Boolean);
        self.postMessage({request, ...result}, [...new Set(meshes.flatMap(({positions, indices}) => [positions.buffer, indices.buffer]))]);
    } catch (error) {
        console.error('Project check', error);
        self.postMessage({request, failed: true});
    }
};
