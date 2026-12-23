// Reconstruct only the portable surface. Never attach the archive, photo or editing session to a CAD object.
import {readRelief, check, range, dimension} from './srelief.mjs';

export const triangleCount = (w,h) => 2*(w-1)*(h-1) + 6*(w+h-2);

function provenanceOf(info) {
    check(['art','global','multi','graphic'].includes(info.view));
    check(['graphic','sample','ai','import','reference'].includes(info.source));
    const result = {source:info.source, view:info.view};
    if (info.source === 'ai') {
        check(info.model === 'Depth Anything V2 Small' && ['wasm','webgpu'].includes(info.device)
            && ['fp32','q8'].includes(info.precision));
        Object.assign(result,{model:info.model, device:info.device, precision:info.precision});
    }
    return result;
}

// Sample existing grid points and always retain both endpoints.
function reducedGrid({w,h,map}) {
    const ratio = 192/Math.max(w,h);
    const columns = Math.max(2,Math.round(w*ratio));
    const rows = Math.max(2,Math.round(h*ratio));
    const samples = new Float32Array(columns*rows);
    for (let y=0; y<rows; y++) {
        const row = Math.round(y*(h-1)/(rows-1))*w;
        for (let x=0; x<columns; x++) {
            samples[y*columns+x] = map[row + Math.round(x*(w-1)/(columns-1))];
        }
    }
    return {w:columns, h:rows, map:samples};
}

function peakOf(map) {
    let peak = 0;
    for (const value of map) peak = Math.max(peak,value);
    return peak;
}

export async function inspect(file) {
    const {mesh,provenance} = await readRelief(file);
    const {w,h,width,base,relief,map} = mesh;
    range(width,1,2000);
    const height = base + relief*peakOf(map);
    // After centering, the base must remain distinct from the bottom in the Float32 render buffer.
    check(Math.fround(base-height/2) > Math.fround(-height/2));
    const faces = triangleCount(w,h);
    const reduced = faces > 100000 ? reducedGrid(mesh) : null;
    const reducedHeight = reduced ? base + relief*peakOf(reduced.map) : null;
    return {mesh, provenance:provenanceOf(provenance), height, faces, reduced, reducedHeight};
}

// Store the canonical Float32 samples as an immutable, JSON-safe string. Three's object
// clone and the CAD history round trip userData through JSON, losing typed array types.
function encodeMap(map) {
    const bytes = new Uint8Array(map.length*4);
    const view = new DataView(bytes.buffer);
    for (let i=0; i<map.length; i++) view.setFloat32(4*i,map[i],true);
    let binary = '';
    for (let i=0; i<bytes.length; i+=16384) {
        binary += String.fromCharCode(...bytes.subarray(i,i+16384));
    }
    return btoa(binary);
}

// Use the very same construction for validation and rebuilding, without allocating
// a second full Three.js mesh just to compare an existing solid with its source.
function visitSurface({width,depth,base,relief}, {w,h,map}, vertex, tri) {
    const X = i => (i/(w-1)-.5)*width;
    const Z = j => (j/(h-1)-.5)*depth;
    // Laboratory (X,Y,Z) -> CAD (X,Z,-Y). Use the same cell diagonal as mesh.js.
    for (let y=0; y<h; y++) {
        for (let x=0; x<w; x++) {
            const value = map[y*w+x];
            vertex(X(x),base+relief*value,Z(y));
            if (x && y) {
                const d = y*w+x, a = d-w-1;
                tri(a,d-1,d-w);
                tri(d-w,d-1,d);
            }
        }
    }

    const ring = [];
    for (let y=0; y<h; y++) ring.push(y*w);
    for (let x=1; x<w; x++) ring.push((h-1)*w+x);
    for (let y=h-2; y>=0; y--) ring.push(y*w+w-1);
    for (let x=w-2; x>0; x--) ring.push(x);
    const bottom = w*h;
    for (const index of ring) vertex(X(index%w),0,Z(Math.floor(index/w)));
    const center = bottom + ring.length;
    vertex(0,0,0);
    for (let i=0; i<ring.length; i++) {
        const j = (i+1)%ring.length;
        tri(bottom+i,bottom+j,ring[j]);
        tri(bottom+i,ring[j],ring[i]);
        tri(center,bottom+j,bottom+i);
    }
}

function buildGeometry(THREE,mesh,grid) {
    const geometry = new THREE.ImportedGeometry();
    visitSurface(mesh, grid,
        (x,y,z) => geometry.vertices.push(new THREE.Vector3(x,y,z)),
        (a,b,c) => geometry.faces.push(new THREE.Face3(a,b,c)));
    geometry.computeFaceNormals();
    geometry.computeBoundingBox();
    return geometry;
}

export function createObject(THREE, source, light) {
    const {mesh,provenance} = source;
    const {w,h,width,depth,base,relief,map} = mesh;
    const grid = light && source.reduced ? source.reduced : mesh;
    const geometry = buildGeometry(THREE,mesh,grid);
    const center = geometry.boundingBox.getCenter(new THREE.Vector3());
    geometry.center();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const object = new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({color:0x37dbd0,flatShading:true}));
    object.position.copy(center);
    object.castShadow = true;
    object.userData.depthRelief = {
        version:1, units:'mm', construction:'rectangular-heightfield', constructionVersion:1,
        width, depth, base, relief, provenance,
        heightmap:{columns:w, rows:h, encoding:'float32-le-base64', data:encodeMap(map)},
        grid:{columns:grid.w,rows:grid.h}, frameCenter:center.toArray()
    };
    return object;
}

// SPJ preserves the original samples even when the displayed mesh is reduced.
// Validate sizes before decoding any project-supplied Base64.
export function readConstruction(recipe) {
    check(recipe.version === 1 && recipe.units === 'mm' &&
        recipe.construction === 'rectangular-heightfield' && recipe.constructionVersion === 1);
    check(Array.isArray(recipe.frameCenter) && recipe.frameCenter.length === 3 &&
        recipe.frameCenter.every(Number.isFinite));
    for (const key of ['width','depth','base','relief']) range(recipe[key],1e-6,1e7);
    const {columns,rows,encoding,data} = recipe.heightmap;
    const w = dimension(columns), h = dimension(rows);
    check(encoding === 'float32-le-base64' && typeof data === 'string' && data.length === 4*Math.ceil(w*h*4/3));
    const binary = atob(data);
    check(binary.length === w*h*4);
    const view = new DataView(Uint8Array.from(binary,c=>c.charCodeAt(0)).buffer);
    const map = new Float32Array(w*h);
    for (let i=0; i<map.length; i++) map[i] = range(view.getFloat32(i*4,true),0,1);
    const full = {w,h,map,peak:peakOf(map),faces:triangleCount(w,h)};
    const reduced = full.faces > 100000 ? reducedGrid(full) : null;
    if (reduced) reduced.peak = peakOf(reduced.map);
    const current = recipe.grid.columns === w && recipe.grid.rows === h ? full : reduced;
    check(current && current.w === recipe.grid.columns && current.h === recipe.grid.rows);
    return {full,reduced,current};
}

export function matchesConstruction(THREE,object,recipe,grid) {
    const {geometry,transformations} = object;
    if (!Array.isArray(transformations) || transformations.some(matrix =>
        !matrix.elements.every(Number.isFinite) || Math.abs(matrix.determinant()) < 1e-12)) return false;
    const center = new THREE.Vector3().fromArray(recipe.frameCenter);
    const point = new THREE.Vector3();
    let v = 0, f = 0, matches = true;
    visitSurface(recipe,grid,(x,y,z)=>{
        if (!matches) return;
        point.set(x,y,z).sub(center);
        for (const matrix of transformations) point.applyMatrix4(matrix);
        const actual = geometry.vertices[v++];
        matches = actual && point.distanceToSquared(actual) < 1e-10;
    },(a,b,c)=>{
        const face = geometry.faces[f++];
        matches = matches && face && face.a === a && face.b === b && face.c === c;
    });
    return matches && v === geometry.vertices.length && f === geometry.faces.length;
}

export function rebuildGeometry(THREE,recipe,grid,transformations) {
    const geometry = buildGeometry(THREE,recipe,grid);
    // Keep the original local frame so the base centre is stationary even after rotation.
    geometry.translate(...recipe.frameCenter.map(value=>-value));
    for (const matrix of transformations) geometry.applyMatrix(matrix);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
}
