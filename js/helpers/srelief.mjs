// Portable .srelief v1 core. No browser UI, renderer or AI dependency.
// ZIP32 STORE only, single disk, ASCII paths, no extra fields or descriptors.
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', {fatal:true});
const maxBytes = 192 * 1024 * 1024;
const maxFiles = 80;
export function check(ok, code = 'invalid') {
    if (!ok) throw new Error(code);
}
export function range(n, min, max) {
    check(Number.isFinite(n) && n >= min && n <= max);
    return n;
}
export function dimension(n, max = 1024) {
    check(Number.isInteger(n));
    return range(n, 2, max);
}

const crcTable = Uint32Array.from({length:256}, (_, n) => {
    for (let i=0; i<8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
    return n;
});
function crc32(data) {
    let n = 0xffffffff;
    for (let i=0; i<data.length; i++) n = (n >>> 8) ^ crcTable[(n ^ data[i]) & 255];
    return ~n >>> 0;
}

function record(size, signature) {
    const view = new DataView(new ArrayBuffer(size));
    view.setUint32(0, signature, true);
    return view;
}
function validPath(name) {
    check(/^[a-z0-9-]+(?:\/[a-z0-9-]+)*\.[a-z0-9]+$/.test(name) && name.length < 100);
}

export function pack(files) {
    const body = [], directory = [];
    let offset = 0, length = 0;
    check(files.size <= maxFiles, 'large');
    for (const [name, data] of files) {
        validPath(name);
        const path = encoder.encode(name);
        const local = record(30, 0x04034b50);
        local.setUint16(4, 20, true);
        local.setUint16(12, 33, true); // 1980-01-01
        local.setUint32(14, crc32(data), true);
        local.setUint32(18, data.length, true);
        local.setUint32(22, data.length, true);
        local.setUint16(26, path.length, true);
        body.push(local, path, data);

        const central = record(46, 0x02014b50);
        central.setUint16(4, 20, true);
        new Uint8Array(central.buffer, 6, 26).set(new Uint8Array(local.buffer, 4));
        central.setUint32(42, offset, true);
        directory.push(central, path);
        offset += 30 + path.length + data.length;
        length += 46 + path.length;
    }
    const end = record(22, 0x06054b50);
    end.setUint16(8, files.size, true);
    end.setUint16(10, files.size, true);
    end.setUint32(12, length, true);
    end.setUint32(16, offset, true);
    check(offset + length + 22 <= maxBytes, 'large');
    return new Blob([...body, ...directory, end], {type:'application/zip'});
}

async function unpack(blob) {
    check(blob.size <= maxBytes, 'large');
    const data = new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(data.buffer);
    const u16 = i => view.getUint16(i, true);
    const u32 = i => view.getUint32(i, true);
    const end = blob.size - 22;
    check(end >= 0 && u32(end) === 0x06054b50 && !u32(end+4) && !u16(end+20));
    const count = u16(end+10), start = u32(end+16);
    check(count <= maxFiles && count === u16(end+8) && start + u32(end+12) === end);
    const files = new Map();
    let local = 0, central = start;
    for (let i=0; i<count; i++) {
        check(u32(central) === 0x02014b50 && u32(central+42) === local && u32(local) === 0x04034b50);
        check(!u32(central+8) && !u32(local+6) && !u32(central+30) && !u16(central+34) && !u16(local+28));
        const size = u32(local+18), len = u16(local+26);
        check(size === u32(local+22) && size === u32(central+20) && size === u32(central+24) && len === u16(central+28));
        const pos = local + 30 + len;
        check(pos + size <= start && central + 46 + len <= end);
        const name = decoder.decode(data.subarray(local+30, pos));
        validPath(name);
        check(!files.has(name) && name === decoder.decode(data.subarray(central+46, central+46+len)));
        const bytes = data.subarray(pos, pos+size);
        check(u32(local+14) === u32(central+16) && crc32(bytes) === u32(local+14));
        files.set(name, bytes);
        local = pos + size;
        central += 46 + len;
    }
    check(central === end && local === start);
    return files;
}

export function putJSON(files, name, value) {
    const data = encoder.encode(JSON.stringify(value));
    check(data.length <= 1048576, 'large');
    files.set(name, data);
}
export function take(files, name) {
    const data = files.get(name);
    check(data);
    files.delete(name);
    return data;
}
export function takeJSON(files, name) {
    const data = take(files, name);
    check(data.length <= 1048576);
    return JSON.parse(decoder.decode(data));
}
export function putGrid(files, name, {data,w,h}) {
    const view = new DataView(new ArrayBuffer(w*h*4));
    check(data.length === w*h);
    for (let i=0; i<data.length; i++) view.setFloat32(i*4, range(data[i],0,1), true);
    files.set(name, new Uint8Array(view.buffer));
    return {file:name, columns:w, rows:h, encoding:'float32-le'};
}
export function takeGrid(files, name, spec, max=1024) {
    check(spec.file === name && spec.encoding === 'float32-le');
    const w = dimension(spec.columns,max), h = dimension(spec.rows,max);
    const bytes = take(files, name);
    check(bytes.length === w*h*4);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    const data = new Float32Array(w*h);
    for (let i=0; i<data.length; i++) data[i] = range(view.getFloat32(i*4, true),0,1);
    return {w,h,data};
}

export function putRelief(files, mesh, provenance) {
    for (const key of ['width','depth','base','relief']) range(mesh[key], 1e-6, 1e7);
    putJSON(files, 'manifest.json', {format:'scholasticad-relief', version:1, profile:'complete', units:'mm'});
    const {width,depth,base,relief} = mesh;
    putJSON(files, 'relief.json', {
        geometry:{type:'heightfield', width, depth, base, relief},
        construction:{algorithm:'rectangular-heightfield', version:1},
        heightmap:putGrid(files,'heightmap.f32',{w:mesh.w,h:mesh.h,data:mesh.map}),
        provenance
    });
}

// A CAD reader only needs manifest, geometry and the final heightfield.
export async function readRelief(blob) {
    const files = await unpack(blob);
    const manifest = takeJSON(files,'manifest.json');
    check(manifest.format === 'scholasticad-relief' && manifest.units === 'mm');
    check(manifest.version === 1 && manifest.profile === 'complete', 'version');
    const {geometry, construction, heightmap, provenance} = takeJSON(files,'relief.json');
    check(geometry.type === 'heightfield' && construction.algorithm === 'rectangular-heightfield' && construction.version === 1, 'version');
    for (const key of ['width','depth','base','relief']) range(geometry[key], 1e-6, 1e7);
    const {w,h,data} = takeGrid(files,'heightmap.f32',heightmap);
    return {mesh:{w,h,map:data,width:geometry.width,depth:geometry.depth,base:geometry.base,relief:geometry.relief}, provenance, files};
}
