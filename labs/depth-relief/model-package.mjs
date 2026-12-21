import {depthFiles, depthFileURL, depthModel} from './depth-model.mjs';

const license = 'assets/licenses/Transformers-LICENSE';
const cacheName = 'transformers-cache';
const url = file => file === license ? new URL(file, import.meta.url).href : depthFileURL(file);

async function layout(dtype, signal) {
    const response = await fetch(new URL('assets.lock.json', import.meta.url), {signal, cache: 'no-cache'});
    if (!response.ok) throw Error('Manifest unavailable');
    const lock = await response.json();
    const entries = [...lock.downloads, ...lock.packages.flatMap(pkg => pkg.files)];
    const files = [...depthFiles(dtype), license].map(file => {
        const path = file === license ? file : 'assets/models/' + depthModel + '/' + file;
        const {bytes, sha256} = entries.find(entry => entry.path === path);
        return {file, bytes, sha256};
    });
    const {repository, revision, license: terms} = lock.downloads.find(entry => entry.repository.endsWith('/' + depthModel));
    // One canonical UTF-8 line followed by unmodified binary files in manifest order.
    const header = JSON.stringify({format:'scaimodel-1', repository, revision, license:terms, dtype, files}) + '\n';
    return {header, files, dtype};
}

async function verify(blob, entry) {
    if (blob.size !== entry.bytes) throw Error('Size mismatch');
    const buffer = await blob.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    if (hex !== entry.sha256) throw Error('Digest mismatch');
    // Keep an immutable snapshot even if a shared drive is disconnected or the file changes.
    return new Blob([buffer]);
}

export async function prepare(dtype, source, signal) {
    const {header, files} = await layout(dtype, signal);
    let offset = new Blob([header]).size;
    if (source && (source.size !== files.reduce((size, entry) => size + entry.bytes, offset)
        || await source.slice(0, offset).text() !== header)) throw Error('Invalid package');
    const parts = {};
    for (const entry of files) {
        signal.throwIfAborted();
        const key = url(entry.file);
        let blob;
        if (source) {
            blob = source.slice(offset, offset + entry.bytes);
            offset += entry.bytes;
        } else {
            let response;
            try { response = await caches.match(key, {cacheName}); } catch {}
            if (!response?.ok) response = await fetch(key, {signal});
            if (!response.ok) throw Error('Asset unavailable');
            blob = await response.blob();
        }
        parts[entry.file] = await verify(blob, entry);
    }
    return {dtype, parts, bundle: new Blob([header, ...Object.values(parts)])};
}

export async function importPackage(file, signal) {
    const line = (await file.slice(0, 4096).text()).split('\n', 1)[0];
    const {dtype} = JSON.parse(line);
    if (!['q8', 'fp32'].includes(dtype)) throw Error('Unsupported variant');
    return prepare(dtype, file, signal);
}

export async function remember(model) {
    const cache = await caches.open(cacheName);
    for (const file of depthFiles(model.dtype)) {
        const blob = model.parts[file];
        await cache.put(url(file), new Response(blob, {headers: {'Content-Length': blob.size}}));
    }
}

export async function forget(dtype) {
    const cache = await caches.open(cacheName);
    // Configurations are shared by both variants.
    await cache.delete(url(depthFiles(dtype).at(-1)));
}
