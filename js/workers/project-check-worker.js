'use strict';

importScripts(...['print-check.js', 'print-support.js', 'project-check.js'].map(name => name + self.location.search));

const kernelUrl = new URL('../../lib/manifold/manifold.js', self.location);
const kernelReady = import(kernelUrl.href).then(async ({default: factory}) => {
    const kernel = await factory({locateFile: name => new URL(name, kernelUrl).href});
    kernel.setup();
    return kernel;
});

// Another angle only needs the empty spaces found by the last check.
let empty;

self.onmessage = async ({data: {request, objects, row, drawings, limit, rests, printer, angle}}) => {
    try {
        if (angle) {
            self.postMessage({request, angle, supports: supportsOf(empty, angle)});
            return;
        }
        const kernel = await kernelReady;
        if (drawings) {
            self.postMessage({request, row, strokes: compareStrokes(kernel, drawings, limit, rests)});
            return;
        }
        const {columns, ...result} = checkProject(kernel, objects, printer);
        empty = columns;
        const meshes = [result, ...result.notices].flatMap(({pieces, places}) => pieces || places).map(({mesh}) => mesh).filter(Boolean);
        self.postMessage({request, ...result}, [...new Set(meshes.flatMap(({positions, indices}) => [positions.buffer, indices.buffer]))]);
    } catch (error) {
        console.error('Project check', error);
        self.postMessage({request, failed: true});
    }
};
