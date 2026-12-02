'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '..');
const folder = 'js/helpers/setsquare-beta/';
const read = file => fs.readFileSync(path.join(root, file));
const sha256 = data => createHash('sha256').update(data).digest('hex');

async function main() {
    const recipesFile = folder + 'SetSquareCSGRecipes.js';
    const geometryFile = folder + 'SetSquareCSGGeometry.js';
    const helperFile = 'js/helpers/SetSquareGeometry.js';
    const validatorFile = 'js/helpers/booleans/boolean-output-safety.js';
    const threeFile = 'lib/threejs/three.js';
    const kernelFile = 'lib/manifold/manifold.js';
    const wasmFile = 'lib/manifold/manifold.wasm';
    const fontFile = 'fonts/modeler/lato/lato-bold.json';
    const files = [recipesFile, geometryFile, helperFile, validatorFile, threeFile, kernelFile, wasmFile, fontFile,
        folder + 'SetSquareBuildWorker.js'];
    const dependencies = Object.fromEntries(files.map(file => {
        const source = read(file);
        return [file, sha256(file.endsWith('.wasm') ? source : source.toString().replaceAll('\r\n', '\n'))];
    }));

    const recipes = require(path.join(root, recipesFile));
    const THREE = require(path.join(root, threeFile));
    const runtime = { ScholastiCADSetSquareCSG: recipes };
    const buildTriangleShape = new Function('THREE', read(helperFile) + '\nreturn buildTriangleShape;')(THREE);
    new Function('self', read(validatorFile).toString())(runtime);
    new Function('self', 'THREE', 'buildTriangleShape', read(geometryFile).toString())(runtime, THREE, buildTriangleShape);
    const factory = new Function('require','__dirname',read(kernelFile).toString()
        .replaceAll('import.meta.url', JSON.stringify(pathToFileURL(path.join(root, kernelFile)).href))
        .replace('export default Module;', 'return Module;'))(require,path.join(root,'lib/manifold'));
    const kernel = await factory({ wasmBinary: read(wasmFile) });
    kernel.setup();

    const recipe = recipes.creationParameters();
    if (!recipes.admits(recipe)) throw new Error('Default Set Square recipe is outside the CSG domain');
    const mesh = runtime.buildSetSquareCSG(kernel, recipe, new THREE.Font(JSON.parse(read(fontFile))));
    const packet = Buffer.alloc(mesh.positions.byteLength + mesh.indices.byteLength);
    mesh.positions.forEach((value, index) => packet.writeFloatLE(value, index * 4));
    mesh.indices.forEach((value, index) => packet.writeUInt32LE(value, mesh.positions.byteLength + index * 4));
    const manifest = {
        format: 1,
        recipe: JSON.stringify(recipe),
        bytes: packet.length,
        positionBytes: mesh.positions.byteLength,
        sha256: sha256(packet),
        dependencies
    };
    const target = path.join(root, 'assets/setsquare');
    fs.mkdirSync(target, { recursive: true });
    fs.writeFileSync(path.join(target, 'default.bin'), packet);
    fs.writeFileSync(path.join(target, 'default.json'), JSON.stringify(manifest, null, 2) + '\n');
    console.log(manifest.sha256);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
