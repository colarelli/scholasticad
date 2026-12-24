'use strict';

const kernelUrl = new URL('../../lib/manifold/manifold.js', self.location);
let kernelPromise;
let currentTrace;
let currentRelief, thickenedRelief;

function getKernel() {
    if (!kernelPromise) {
        kernelPromise = import(kernelUrl.href).then(async ({default: factory}) => {
            const kernel = await factory({locateFile: name => new URL(name, kernelUrl).href});
            kernel.setup();
            return kernel;
        });
    }
    return kernelPromise;
}

const luminance = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;
const distance = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const colorHex = rgb => '#' + rgb.map(value => value.toString(16).padStart(2, '0')).join('');

const reliefVoid = 255;

function classify(pixels, mode, count, threshold) {
    if (mode === 'bw') {
        return {
            palette: [[0, 0, 0], [255, 255, 255]],
            labels: Uint8Array.from(pixels, pixel => pixel ? Number(luminance(pixel) >= threshold) : reliefVoid)
        };
    }
    const bins = new Map();
    for (const pixel of pixels) {
        if (!pixel) continue;
        const key = pixel.map(value => value >> 3).join(',');
        if (!bins.has(key)) bins.set(key, {sum: [0, 0, 0], count: 0});
        const bin = bins.get(key);
        pixel.forEach((value, channel) => { bin.sum[channel] += value; });
        bin.count++;
    }
    const samples = [...bins.values()].map(bin => ({
        rgb: bin.sum.map(sum => Math.round(sum / bin.count)), count: bin.count
    })).sort((a, b) => b.count - a.count);
    if (!samples.length) return {palette:[],labels:new Uint8Array(pixels.length).fill(reliefVoid)};
    let palette = [samples[0].rgb];
    while (palette.length < Math.min(count, samples.length)) {
        let best = samples[0], score = -1;
        for (const sample of samples) {
            const separation = Math.min(...palette.map(rgb => distance(rgb, sample.rgb)));
            const weight = separation * Math.sqrt(sample.count);
            if (weight > score) { best = sample; score = weight; }
        }
        palette.push(best.rgb);
    }
    function nearest(pixel) {
        let best = 0;
        for (let index = 1; index < palette.length; index++) {
            if (distance(pixel, palette[index]) < distance(pixel, palette[best])) best = index;
        }
        return best;
    }
    for (let iteration = 0; iteration < 5; iteration++) {
        const sums = palette.map(() => [0, 0, 0, 0]);
        for (const sample of samples) {
            const sum = sums[nearest(sample.rgb)];
            sample.rgb.forEach((value, channel) => { sum[channel] += value * sample.count; });
            sum[3] += sample.count;
        }
        palette = palette.map((rgb, index) => {
            const sum = sums[index];
            return sum[3] ? sum.slice(0, 3).map(value => Math.round(value / sum[3])) : rgb;
        });
    }
    palette.sort((a, b) => luminance(a) - luminance(b));
    return {palette, labels: Uint8Array.from(pixels,pixel=>pixel ? nearest(pixel) : reliefVoid)};
}

function neighbors(index, width, length) {
    const out = [];
    if (index % width) out.push(index - 1);
    if (index % width < width - 1) out.push(index + 1);
    if (index >= width) out.push(index - width);
    if (index + width < length) out.push(index + width);
    return out;
}

function components(labels, width, visit) {
    const ids = new Int32Array(labels.length).fill(-1);
    let id = 0;
    for (let start = 0; start < labels.length; start++) {
        if (ids[start] >= 0) continue;
        const cells = [start];
        ids[start] = id;
        for (let cursor = 0; cursor < cells.length; cursor++) {
            for (const next of neighbors(cells[cursor], width, labels.length)) {
                if (ids[next] >= 0 || labels[next] !== labels[start]) continue;
                ids[next] = id;
                cells.push(next);
            }
        }
        visit(cells, labels[start], id++);
    }
    return ids;
}

// Simplify each boundary chain once. Its two incident regions reuse the same
// retained points. Junctions and the fractional vertices of the saddle remain fixed.
function simplifySharedBoundaries(regions, tolerance) {
    const graph = new Map();
    const key = ([x, y]) => x + ',' + y;
    function node(point) {
        const id = key(point);
        if (!graph.has(id)) graph.set(id, {point, neighbors: new Set(), keep: false});
        return graph.get(id);
    }
    const rings = [];
    for (const region of regions) {
        region.rings.forEach((ring, index) => {
            const expanded = [];
            for (let i = 0; i < ring.length; i++) {
                const a = ring[i], b = ring[(i + 1) % ring.length];
                expanded.push(node(a));
                const axis = a[0] === b[0] ? 1 : 0;
                if (a[1 - axis] !== b[1 - axis]) continue;
                const step = Math.sign(b[axis] - a[axis]);
                for (let value = step > 0 ? Math.floor(a[axis]) + 1 : Math.ceil(a[axis]) - 1;
                    step * (b[axis] - value) > 0; value += step) {
                    const point = [...a];
                    point[axis] = value;
                    expanded.push(node(point));
                }
            }
            for (let i = 0; i < expanded.length; i++) {
                const a = expanded[i], b = expanded[(i + 1) % expanded.length];
                a.neighbors.add(b);
                b.neighbors.add(a);
            }
            if (region.color===reliefVoid) expanded.forEach(vertex=>{ vertex.fixed=true; });
            rings.push({region, index, expanded});
        });
    }
    const anchored = vertex => vertex.fixed || vertex.neighbors.size !== 2 || vertex.point.some(value => !Number.isInteger(value));
    const visited = new Set();
    function simplify(chain, start, end) {
        const pending = [[start, end]];
        chain[start].keep = chain[end].keep = true;
        while (pending.length) {
            const [left, right] = pending.pop();
            const [ax, ay] = chain[left].point, [bx, by] = chain[right].point;
            const dx = bx - ax, dy = by - ay, length = dx * dx + dy * dy;
            let farthest = -1, error = tolerance * tolerance;
            for (let i = left + 1; i < right; i++) {
                const [x, y] = chain[i].point;
                const t = length ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length)) : 0;
                const square = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2;
                if (square > error) { error = square; farthest = i; }
            }
            if (farthest < 0) continue;
            chain[farthest].keep = true;
            pending.push([left, farthest], [farthest, right]);
        }
    }
    function follow(start, next) {
        const chain = [start];
        let previous = start, current = next;
        while (!anchored(current) && current !== start && !visited.has(current)) {
            chain.push(current);
            visited.add(current);
            const continuation = [...current.neighbors].find(neighbor => neighbor !== previous);
            previous = current;
            current = continuation;
        }
        chain.push(current);
        if (current === start) {
            const midpoint = Math.floor(chain.length / 2);
            simplify(chain, 0, midpoint);
            simplify(chain, midpoint, chain.length - 1);
        } else {
            simplify(chain, 0, chain.length - 1);
        }
    }
    for (const vertex of graph.values()) {
        if (!anchored(vertex)) continue;
        vertex.keep = true;
        for (const neighbor of vertex.neighbors) {
            if (!anchored(neighbor) && !visited.has(neighbor)) follow(vertex, neighbor);
        }
    }
    for (const vertex of graph.values()) {
        if (anchored(vertex) || visited.has(vertex)) continue;
        visited.add(vertex);
        follow(vertex, vertex.neighbors.values().next().value);
    }
    for (const {region, index, expanded} of rings) {
        const points = expanded.filter(vertex => vertex.keep).map(vertex => vertex.point);
        if (points.length >= 3) region.rings[index] = points;
    }
}

function traceBinary(kernel, tracer, labels, width, height, fitting = .5, rightAngle = true, metrics = {}) {
    const frameRings = [[[0, 0], [width, 0], [width, height], [0, height]]];
    if (labels.every(label => label === labels[0])) return [{id: 0, color: labels[0], rings: frameRings}];
    const data = new Uint8ClampedArray(labels.length * 4);
    labels.forEach((label, index) => {
        const offset = index * 4;
        data.fill(label * 255, offset, offset + 3);
        data[offset + 3] = 255;
    });
    const palette = [0, 255].map(value => ({r: value, g: value, b: value, a: 255}));
    metrics.tracePhase = 'image-tracing';
    const start = performance.now();
    const traced = tracer.imagedataToTracedata({data, width, height}, {
        pal: palette, colorquantcycles: 1, ltres: fitting, qtres: fitting, pathomit: 0, rightangleenhance: rightAngle
    });
    metrics.imageTracerMs = performance.now() - start;
    metrics.imagePaths = traced.layers[0].length;
    metrics.imageHolePaths = traced.layers[0].filter(path => path.isholepath).length;
    metrics.tracePhase = 'image-contours';
    const rings = [];
    for (const {segments} of traced.layers[0]) {
        if (!segments.length) continue;
        const points = [{x: segments[0].x1, y: segments[0].y1}];
        for (const segment of segments) {
            const {type, x1, y1, x2, y2, x3, y3} = segment;
            if (type !== 'Q') {
                points.push({x: x2, y: y2});
                continue;
            }
            const length = Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
            const steps = Math.max(2, Math.ceil(length / 2));
            for (let step = 1; step <= steps; step++) {
                const t = step / steps, u = 1 - t;
                points.push({x: u * u * x1 + 2 * u * t * x2 + t * t * x3,
                    y: u * u * y1 + 2 * u * t * y2 + t * t * y3});
            }
        }
        if (points.length > 3) rings.push(points);
    }
    const resources = [];
    const keep = resource => { resources.push(resource); return resource; };
    try {
        if (!rings.length) return [{id: 0, color: 1, rings: frameRings}];
        metrics.planarRings = rings.length;
        metrics.planarPoints = rings.reduce((sum, ring) => sum + ring.length, 0);
        metrics.tracePhase = 'image-planar-frame';
        const frame = keep(kernel.CrossSection.square({x: width, y: height}));
        metrics.tracePhase = 'image-planar-fill';
        const raw = keep(kernel.CrossSection.ofPolygons(rings, 'EvenOdd'));
        metrics.tracePhase = 'image-planar-intersection';
        const dark = keep(raw.intersect(frame));
        metrics.tracePhase = 'image-planar-complement';
        const light = keep(frame.subtract(dark));
        const regions = [];
        for (const [color, section] of [dark, light].entries()) {
            metrics.tracePhase = color ? 'image-planar-decompose-light' : 'image-planar-decompose-dark';
            const components = section.decompose();
            for (const component of components) keep(component);
            metrics.tracePhase = 'image-planar-polygons';
            for (const component of components) {
                const loops = component.toPolygons().map(ring => ring.map(({x, y}) => [x, y]));
                regions.push({id: regions.length, color, rings: loops});
            }
        }
        return regions;
    } finally {
        resources.reverse().forEach(resource => resource.delete());
    }
}

function complexity(message) {
    return Object.assign(Error(message), {code: 'RELIEF_COMPLEXITY'});
}

const limitNames = {
    svgBytes: ['byte SVG', 'anteprima vettoriale', 'Riduci la risoluzione o aumenta la semplificazione dei contorni.'],
    previewRegions: ['regioni', 'anteprima vettoriale', 'Aumenta la rimozione dei dettagli minuti o riduci la risoluzione.'],
    previewPoints: ['punti di contorno', 'anteprima vettoriale', 'Aumenta la semplificazione dei contorni o riduci la risoluzione.'],
    regions: ['regioni', 'costruzione 3D', 'Aumenta la rimozione dei dettagli minuti o riduci la risoluzione.'],
    points: ['punti di contorno', 'costruzione 3D', 'Aumenta la semplificazione dei contorni o riduci la risoluzione.'],
    triangles: ['triangoli', 'costruzione 3D', 'Aumenta la semplificazione dei contorni o riduci la risoluzione.']
};

function limitError(kind, actual, maximum) {
    const [name, phase, advice] = limitNames[kind];
    return Object.assign(complexity(`${actual.toLocaleString('it-IT')} ${name} · limite ${maximum.toLocaleString('it-IT')} per ${phase}. ${advice}`),
        {limit: {kind, actual, maximum}});
}

function mergeReliefDetails(labels,width,minimum) {
    const ids = new Int32Array(labels.length);
    const regions = [];
    components(labels,width,(cells,color)=>{
        const id = regions.length;
        regions.push({size:cells.length,color});
        cells.forEach(cell=>{ ids[cell]=id; });
    });
    const borders = new Map();
    function countBorder(first,second) {
        const small = ids[first], large = ids[second];
        if (small===large || regions[small].color===reliefVoid || regions[large].color===reliefVoid ||
            regions[small].size>=minimum || regions[large].size<minimum) return;
        if (!borders.has(small)) borders.set(small,new Map());
        const counts=borders.get(small);
        counts.set(large,(counts.get(large)||0)+1);
    }
    for (let i=0;i<labels.length;i++) {
        if (i%width+1<width) { countBorder(i,i+1);countBorder(i+1,i); }
        if (i+width<labels.length) { countBorder(i,i+width);countBorder(i+width,i); }
    }
    const replacement = new Map();
    for (const [small,counts] of borders) {
        let target=-1,longest=0;
        for (const [large,length] of counts) {
            if (length>longest || (length===longest && large<target)) {
                target=large;longest=length;
            }
        }
        replacement.set(small,regions[target].color);
    }
    return labels.map((color,index)=>replacement.get(ids[index]) ?? color);
}

function classifyRaster({width, height, rgba, mode, count, threshold, smoothing, minimum, mergeDetails, observe}) {
    const pixels = Array.from({length: width * height}, (_, index) => {
        const offset = index * 4;
        return rgba[offset+3]>=128 ? [rgba[offset],rgba[offset+1],rgba[offset+2]] : null;
    });
    let {palette, labels} = classify(pixels, mode, count, threshold);
    observe?.('threshold',labels);
    for (let pass = 0; pass < smoothing; pass++) {
        labels = labels.map((label, index) => {
            if (label===reliefVoid) return label;
            const votes = new Uint8Array(palette.length);
            for (const next of neighbors(index, width, labels.length))
                if (labels[next]!==reliefVoid) votes[labels[next]]++;
            const majority = votes.findIndex(value => value >= 3);
            return majority < 0 ? label : majority;
        });
    }
    observe?.('smoothing',labels);
    if (mergeDetails) {
        const filtered=mergeReliefDetails(labels,width,minimum);
        observe?.('merge',filtered);
        return {palette,filtered};
    }
    const filtered = labels.slice();
    components(labels, width, (cells, color) => {
        if (color===reliefVoid || cells.length >= minimum) return;
        const votes = new Uint16Array(palette.length);
        for (const cell of cells) {
            for (const next of neighbors(cell, width, labels.length)) {
                if (labels[next] !== color && labels[next]!==reliefVoid) votes[labels[next]]++;
            }
        }
        const best = votes.indexOf(Math.max(...votes));
        if (votes[best]) cells.forEach(cell => { filtered[cell] = best; });
    });

    observe?.('merge',filtered);
    return {palette, filtered};
}

function clipReliefTransparency(kernel,regions,labels,width,height,rule='NonZero') {
    if (!labels.includes(reliefVoid)) return regions;
    const runs=[];
    for(let y=0;y<height;y++) for(let x=0;x<width;) {
        if(labels[y*width+x]===reliefVoid){x++;continue;}
        const start=x++;
        while(x<width&&labels[y*width+x]!==reliefVoid)x++;
        runs.push([{x:start,y},{x,y},{x,y:y+1},{x:start,y:y+1}]);
    }
    if(!runs.length)return [];
    const mask=kernel.CrossSection.ofPolygons(runs,'NonZero');
    try {
        return regions.flatMap(region=>{
            const section=kernel.CrossSection.ofPolygons(region.rings.map(ring=>ring.map(([x,y])=>({x,y}))),rule);
            try{
                const clipped=section.intersect(mask);
                try{
                    if(clipped.isEmpty())return [];
                    return [{...region,rings:clipped.toPolygons().map(ring=>ring.map(({x,y})=>[x,y]))}];
                }finally{clipped.delete();}
            }finally{section.delete();}
        });
    }finally{mask.delete();}
}

function trace(kernel, options, imageTracer, metrics = {}) {
    const {width, height, mode, detail = 0, fitting, benchmark = false, engine} = options;
    const started = performance.now();
    metrics.tracePhase = 'classification';
    const {palette, filtered} = classifyRaster(options);
    metrics.transparentPixels = filtered.reduce((total,label)=>total+Number(label===reliefVoid),0);
    metrics.alphaCutoff = 128;
    metrics.classificationMs = performance.now() - started;
    const tracingStart = performance.now();
    if ((detail || engine === 'image') && mode === 'bw' && imageTracer) {
        const labels=filtered.includes(reliefVoid) ? filtered.map(label=>label===reliefVoid ? 0 : label) : filtered;
        const regions = clipReliefTransparency(kernel,
            traceBinary(kernel,imageTracer,labels,width,height,fitting,options.rightAngle,metrics),filtered,width,height);
        metrics.tracerMs = performance.now() - tracingStart;
        return {version: engine ? 3 : 2, engine: 'imagetracer-bw-1.2.6', width, height, palette: palette.map(colorHex), regions,
            configuration:{ltres:fitting ?? .5,qtres:fitting ?? .5,rightangleenhance:options.rightAngle ?? true,
                pathomit:0,colorquantcycles:1}};
    }
    const regions = [];
    metrics.tracePhase = 'grid-contours';
    const ids = components(filtered, width, (_, color, id) => {
        regions.push({id, color, rings: []});
    });
    const regionLimit = benchmark || engine ? 8000 : detail ? 1200 : 700;
    const visibleRegions=regions.filter(region=>region.color!==reliefVoid);
    if (regions.length > regionLimit) throw limitError('previewRegions', regions.length, regionLimit);
    if (!visibleRegions.length) return {version:3,engine:'shared-grid',width,height,palette:palette.map(colorHex),regions:[]};
    const cornerWidth = width + 1;
    const saddles = new Uint8Array(cornerWidth * (height + 1));
    const chamfer = .125;
    for (let y = 1; y < height; y++) {
        for (let x = 1; x < width; x++) {
            const corner = y * width + x;
            const nw = ids[corner - width - 1], ne = ids[corner - width];
            const sw = ids[corner - 1], se = ids[corner];
            if (nw === ne || nw === sw || se === ne || se === sw) continue;
            saddles[y * cornerWidth + x] = 1;
            // Four-way junctions can turn into coincident vertical edges after extrusion.
            // Assign the small shared diamond to the northwest region.
            const owner=[nw,ne,sw,se].find(id=>regions[id].color===reliefVoid) ?? nw;
            regions[owner].rings.push([
                {x, y: y - chamfer}, {x: x + chamfer, y},
                {x, y: y + chamfer}, {x: x - chamfer, y}
            ]);
        }
    }
    // Form horizontal runs, then union each component in the CAD's existing planar kernel.
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width;) {
            const start = x;
            const id = ids[y * width + x++];
            while (x < width && ids[y * width + x] === id) x++;
            const top = y * cornerWidth;
            const bottom = top + cornerWidth;
            const nw = saddles[top + start] * chamfer, ne = saddles[top + x] * chamfer;
            const sw = saddles[bottom + start] * chamfer, se = saddles[bottom + x] * chamfer;
            const polygon = [{x: start + nw, y}, {x: x - ne, y}];
            if (ne) polygon.push({x, y: y + ne});
            polygon.push({x, y: y + 1 - se});
            if (se) polygon.push({x: x - se, y: y + 1});
            polygon.push({x: start + sw, y: y + 1});
            if (sw) polygon.push({x: start, y: y + 1 - sw});
            if (nw) polygon.push({x: start, y: y + nw});
            regions[id].rings.push(polygon);
        }
    }
    let points = 0;
    for (const region of regions) {
        const section = kernel.CrossSection.ofPolygons(region.rings, 'NonZero');
        try {
            region.rings = section.toPolygons().map(ring => ring.map(({x, y}) => [x, y]));
        } finally {
            section.delete();
        }
    }
    if (detail > 0) simplifySharedBoundaries(regions, detail);
    for (const region of visibleRegions) for (const ring of region.rings) points += ring.length;
    metrics.tracerMs = performance.now() - tracingStart;
    const pointLimit = benchmark || engine ? 140000 : detail ? 32000 : 16000;
    if (points > pointLimit) throw limitError('previewPoints', points, pointLimit);
    return {version: engine ? 3 : detail ? 2 : 1, ...(detail || engine ? {engine: 'shared-grid'} : {}),
        width, height, palette: palette.map(colorHex), regions:visibleRegions};
}

async function traceExternal(options, metrics, researchTracer, kernel) {
    const {width, height, mode, fitting, engine} = options;
    let svg, palette, key, tracerStarted, configuration, labels;
    if (engine === 'image') {
        const start = performance.now();
        metrics.tracePhase = 'classification';
        const classification = classifyRaster(options);
        labels=classification.filtered;
        metrics.transparentPixels=labels.reduce((total,label)=>total+Number(label===reliefVoid),0);
        metrics.alphaCutoff=128;
        palette = classification.palette.map(colorHex);
        if(!palette.length)return {version:3,engine:'imagetracer-color-1.2.6',width,height,palette,regions:[]};
        const data = new Uint8ClampedArray(width * height * 4);
        labels.forEach((label, index) => data.set([...classification.palette[label===reliefVoid?0:label], 255], index * 4));
        metrics.classificationMs = performance.now() - start;
        tracerStarted = performance.now();
        configuration = {colorquantcycles: 1,
            ltres: fitting, qtres: fitting, pathomit: 0, roundcoords: 4, strokewidth: 0, viewbox: true,
            rightangleenhance: options.rightAngle !== false
        };
        metrics.tracePhase = 'image-svg';
        svg = self.ImageTracer.imagedataToSVG({data, width, height}, {
            ...configuration, pal: classification.palette.map(([r,g,b]) => ({r,g,b,a:255}))
        });
        key = 'imagetracer-color-1.2.6';
    } else {
        if (!researchTracer) throw Error('Motore di ricerca non disponibile.');
        tracerStarted = performance.now();
        ({svg,palette,key,configuration} = await researchTracer(options));
    }
    const start = performance.now();
    metrics.tracerMs = start - tracerStarted;
    metrics.tracePhase = 'image-contours';
    const shapes = decodeReliefPaths(svg);
    palette ||= [...new Set(shapes.map(shape => shape.color))].sort((a,b) =>
        luminance(a.slice(1).match(/../g).map(c => parseInt(c,16))) -
        luminance(b.slice(1).match(/../g).map(c => parseInt(c,16))));
    const regions = shapes.map(({color, rings}, id) => ({id, color: mode === 'bw' ? 0 : palette.indexOf(color), rings}));
    metrics.flattenMs = performance.now() - start;
    return {version: 3, engine: key, width, height, palette,
        regions:labels ? clipReliefTransparency(kernel,regions,labels,width,height,'EvenOdd') : regions,
        configuration, experimentalPlanar: true};
}

function reliefEdgeReport(positions, indices, locations) {
    const coordinateIds = new Map();
    const planarKeys = [];
    const coordinateOffsets = [];
    const ids = new Uint32Array(positions.length / 3);
    for (let index = 0; index < ids.length; index++) {
        const offset = index * 3;
        const key = positions[offset] + ',' + positions[offset + 1] + ',' + positions[offset + 2];
        if (!coordinateIds.has(key)) {
            coordinateIds.set(key, coordinateIds.size);
            planarKeys.push(positions[offset] + ',' + positions[offset + 1]);
            if (locations) coordinateOffsets.push(offset);
        }
        ids[index] = coordinateIds.get(key);
    }
    const edges = new Map();
    let collapsedEdges = 0;
    for (let index = 0; index < indices.length; index += 3) {
        for (let edge = 0; edge < 3; edge++) {
            const a = ids[indices[index + edge]], b = ids[indices[index + (edge + 1) % 3]];
            if (a === b) { collapsedEdges++; continue; }
            const key = Math.min(a, b) * ids.length + Math.max(a, b);
            const direction = a < b ? 1 : 2;
            const used = edges.get(key) || [0, 0];
            used[direction - 1]++;
            edges.set(key, used);
        }
    }
    let boundaryEdges = 0, irregularEdges = 0, verticalIrregularEdges = 0;
    for (const [key, [forward, backward]] of edges) {
        if (forward + backward === 1) boundaryEdges++;
        else if (forward !== 1 || backward !== 1) {
            irregularEdges++;
            const a = Math.floor(key / ids.length), b = key % ids.length;
            const vertical = planarKeys[a] === planarKeys[b];
            if (vertical) verticalIrregularEdges++;
            if (locations && locations.length < 64) {
                const point = index => Array.from(positions.slice(coordinateOffsets[index],coordinateOffsets[index]+3));
                locations.push({a:point(a),b:point(b),vertical,forward,backward});
            }
        }
    }
    return {boundaryEdges, irregularEdges, verticalIrregularEdges, collapsedEdges};
}

const planarPolygons = rings => rings.map(ring => ring.map(([x, y]) => ({x, y})));

// Black and white only: the raised strokes take room from the flat areas around them.
// Changing a height does not change the drawing, so the last result is kept.
function thickenRelief(kernel, traceData, regions, {width, heights, invert, minWidth}, metrics) {
    const start = performance.now();
    const {width: pixels, height} = traceData;
    const isRaised = region => heights[invert ? 1 - region.color : region.color] > 0;
    const raised = regions.filter(isRaised);
    const flat = regions.filter(region => !isRaised(region));
    if (!raised.length) return null;
    const key = [minWidth * pixels / width, raised[0].color].join();
    if (thickenedRelief?.traceData === traceData && thickenedRelief.key === key) return thickenedRelief.regions;
    const resources = [];
    const keep = resource => { resources.push(resource); return resource; };
    const sectionOf = group => keep(kernel.CrossSection.ofPolygons(planarPolygons(group.flatMap(region => region.rings)), 'NonZero'));
    let result = null;
    try {
        const frame = keep(kernel.CrossSection.square({x: pixels, y: height}));
        const shape = thickenSection(kernel, sectionOf(raised), minWidth * pixels / width, frame);
        if (shape) {
            keep(shape);
            const layers = [[raised[0].color, shape]];
            if (flat.length) layers.push([flat[0].color, keep(sectionOf(flat).subtract(shape))]);
            result = [];
            for (const [color, layer] of layers) {
                if (layer.isEmpty()) continue;
                for (const component of layer.decompose()) result.push({id: result.length, color,
                    rings: keep(component).toPolygons().map(ring => ring.map(({x, y}) => [x, y]))});
            }
        }
    } finally {
        resources.reverse().forEach(resource => resource.delete());
    }
    metrics.thickenMs = performance.now() - start;
    thickenedRelief = {traceData, key, regions: result};
    return result;
}

// Sections met by the printer going up. One solid keeps everything at least as high as the
// level, while separate parts keep one colour each.
function reliefLevels({regions, heights, invert, split}) {
    const heightOf = region => heights[invert ? 1 - region.color : region.color] || 0;
    if (split) return heights.map((top, color) => ({bottom: 0, top, regions: regions.filter(region => region.color === color)}))
        .filter(level => level.top > 0 && level.regions.length);
    const tops = [...new Set(regions.map(heightOf))].filter(Boolean).sort((a, b) => a - b);
    return tops.map((top, index) => ({bottom: tops[index - 1] || 0, top, regions: regions.filter(region => heightOf(region) >= top)}));
}

function checkRelief(kernel, relief, minWidth) {
    const {base, width, pixels, height} = relief;
    const scale = width / pixels;
    const parts = [], positions = [], indices = [], resources = [];
    const keep = resource => { resources.push(resource); return resource; };
    try {
        let reported;
        for (const level of reliefLevels(relief).reverse()) {
            const section = keep(kernel.CrossSection.ofPolygons(planarPolygons(level.regions.flatMap(region => region.rings)), 'NonZero'));
            const thin = checkSection(section, minWidth / scale).filter(part => {
                // A stroke seen on a higher level continues below it: count it once.
                if (!reported || relief.split) return true;
                const shape = keep(kernel.CrossSection.ofPolygons(planarPolygons(part.rings), 'NonZero'));
                return keep(shape.intersect(reported)).area() < part.area * .8;
            });
            if (!thin.length) continue;
            parts.push(...thin);
            const shapes = keep(kernel.CrossSection.ofPolygons(planarPolygons(thin.flatMap(part => part.rings)), 'NonZero'));
            reported = reported ? keep(reported.add(shapes)) : shapes;
            const placed = keep(kernel.CrossSection.ofPolygons(thin.flatMap(part => part.rings).map(ring => ring.map(([x, y]) =>
                ({x: (x - pixels / 2) * scale, y: (height / 2 - y) * scale}))), 'NonZero'));
            // The marker stands just outside the walls and the top of the part it covers.
            const marker = keep(keep(placed.offset(.03, 'Miter')).extrude(level.top - level.bottom + .03));
            const mesh = marker.getMesh();
            const offset = positions.length / 3;
            for (let i = 0; i < mesh.vertProperties.length; i += 3)
                positions.push(mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2] + base + level.bottom);
            for (const index of mesh.triVerts) indices.push(index + offset);
        }
        return {minWidth, count: parts.length, rings: parts.flatMap(part => part.rings),
            narrowest: parts.length ? Math.min(...parts.map(part => part.width)) * scale : null,
            positions: Float32Array.from(positions), indices: Uint32Array.from(indices)};
    } finally {
        resources.reverse().forEach(resource => resource.delete());
    }
}

function build(kernel, traceData, {width, base, heights, invert, split, minWidth, repair = true}, metrics = {}) {
    let {regions} = traceData;
    const {palette, width: pixels, height} = traceData;
    const checkSize = () => {
        if (traceData.version < 3) return;
        if (regions.length > 1200) throw limitError('regions', regions.length, 1200);
        const points = regions.reduce((sum, region) => sum + region.rings.flat().length, 0);
        if (points > 32000) throw limitError('points', points, 32000);
    };
    checkSize();
    if (split) return buildReliefParts(kernel, traceData, {width,base,heights}, metrics);
    if (traceData.experimentalPlanar) {
        const start = performance.now();
        try { regions = normalizeReliefRegions(kernel, traceData, metrics); }
        finally { metrics.planarMs = performance.now() - start; }
    }
    const thickened = minWidth ? thickenRelief(kernel, traceData, regions, {width, heights, invert, minWidth}, metrics) : null;
    if (thickened) {
        regions = thickened;
        checkSize();
    }
    const scale = width / pixels;
    const placedRings = rings => rings.map(ring => ring.map(([x, y]) =>
        ({x: (x - pixels / 2) * scale, y: (height / 2 - y) * scale})));
    const resources = [];
    const keep = resource => { resources.push(resource); return resource; };
    try {
        const bodies = [];
        const sourceColors = new Map();
        function add(rings, top, color) {
            const section = keep(kernel.CrossSection.ofPolygons(placedRings(rings), 'NonZero'));
            const body = keep(section.extrude(top));
            sourceColors.set(body.originalID(), color);
            bodies.push(body);
        }
        const extrusionStart = performance.now();
        if (base) add([[[0, 0], [pixels, 0], [pixels, height], [0, height]]], base, palette.length);
        for (const region of regions) {
            const color = invert ? 1 - region.color : region.color;
            if (heights[color] > 0) add(region.rings, base + heights[color], region.color);
        }
        if (!bodies.length) throw Object.assign(Error('Imposta una quota positiva o aggiungi una base.'), {messageKey:'relief.workerPositiveHeight'});
        metrics.extrusionMs = performance.now() - extrusionStart;
        const unionStart = performance.now();
        const solid = bodies.length === 1 ? bodies[0] : keep(kernel.Manifold.union(bodies));
        if (solid.status() !== kernel.status.NoError || solid.isEmpty()) throw Object.assign(Error('Impossibile costruire un rilievo valido.'), {code: 'RELIEF_TOPOLOGY', messageKey:'relief.workerInvalidSolid'});
        const mesh = solid.getMesh();
        metrics.unionMs = performance.now() - unionStart;
        metrics.triangles = mesh.numTri;
        if (mesh.numTri > 40000) throw limitError('triangles', mesh.numTri, 40000);
        if (traceData.version >= 2) {
            const validationStart = performance.now();
            const locations = [];
            const edges = reliefEdgeReport(mesh.vertProperties, mesh.triVerts, locations);
            Object.assign(metrics, edges, {validationMs: performance.now() - validationStart});
            if (Object.values(edges).some(Boolean)) {
                if (locations.length) metrics.irregularLocationsMm = locations;
                if (repair && (traceData.experimentalPlanar || traceData.engine === 'imagetracer-bw-1.2.6') &&
                    !edges.boundaryEdges && !edges.collapsedEdges &&
                    edges.irregularEdges > 0 && edges.irregularEdges <= 4 && edges.irregularEdges === edges.verticalIrregularEdges) {
                    const activeRegions = traceData.experimentalPlanar ? regions :
                        regions.filter(region=>heights[invert ? 1-region.color : region.color]>0);
                    const corrected = tryReliefContactRepair(kernel,traceData,activeRegions,{width,base,heights,invert},metrics,locations);
                    if (corrected) return corrected;
                }
                throw Object.assign(Error('Il solido ha spigoli irregolari. Prova a ridurre la risoluzione, rimuovere dettagli minuti o cambiare motore.'),
                    {code: 'RELIEF_TOPOLOGY', messageKey: 'relief.workerInvalidEdges'});
            }
        }
        const colors = new Uint8Array(mesh.numTri).fill(palette.length);
        mesh.runOriginalID.forEach((id, index) => {
            colors.fill(sourceColors.get(id) ?? palette.length,
                mesh.runIndex[index] / 3, mesh.runIndex[index + 1] / 3);
        });
        return {positions: mesh.vertProperties, indices: mesh.triVerts, colors,
            ...(traceData.experimentalPlanar || thickened ? {constructionRegions: regions} : {})};
    } finally {
        resources.reverse().forEach(resource => resource.delete());
    }
}

function tryReliefContactRepair(kernel, trace, regions, options, metrics, locations) {
    const maxRadius = Math.min(.05,.10 * options.width / trace.width);
    metrics.regularization = {initialEdges:metrics.irregularEdges,attempts:[]};
    for (const factor of [.2,.4,.7,1]) {
        const radiusMm = maxRadius * factor;
        const attempt = {radiusMm};
        metrics.regularization.attempts.push(attempt);
        try {
            const correction = separateReliefContacts(kernel,trace,regions,locations,options.width,radiusMm);
            if (correction.rejected) {Object.assign(attempt,correction);continue;}
            const {regions:patched,...details} = correction;
            const checked = {};
            const mesh = build(kernel,{...trace,regions:patched,experimentalPlanar:false},{...options,repair:false},checked);
            Object.assign(attempt,details,{accepted:true});
            Object.assign(metrics,checked);
            return {...mesh,constructionRegions:patched,regularization:details};
        } catch (error) {
            attempt.rejected = error?.message || 'Errore Manifold durante la ricostruzione.';
        }
    }
    return null;
}

function buildReliefParts(kernel, traceData, {width,base,heights}, metrics) {
    const start = performance.now();
    const regions = normalizeReliefRegions(kernel, traceData, metrics);
    metrics.planarMs = performance.now() - start;
    const parts = [];
    const {palette} = traceData;
    const piece = (color, group, isBase) => {
        const measures = {};
        try {
            const mesh = build(kernel, {...traceData, regions:group, experimentalPlanar:false}, {
                width, base:isBase ? base : 0, heights
            }, measures);
            if (!isBase && base) {
                for (let i=2; i<mesh.positions.length; i+=3) mesh.positions[i] += base;
                const placedEdges = reliefEdgeReport(mesh.positions,mesh.indices);
                if (Object.values(placedEdges).some(Boolean)) {
                    Object.assign(measures,placedEdges);
                    throw Object.assign(Error('La quota è troppo piccola per posizionare un solido valido sopra la base.'),
                        {code: 'RELIEF_TOPOLOGY', messageKey: 'relief.workerLowHeight'});
                }
            }
            mesh.colors.fill(color);
            parts.push({...mesh,color});
        } catch (error) {
            metrics.failedPiece = {color, ...measures};
            if (error?.message) error.message = (isBase ? 'Base: ' : `Colore ${color+1}: `) + error.message;
            throw error;
        }
    };
    const solidsStart = performance.now();
    if (base) piece(palette.length, [], true);
    for (const [color,height] of heights.entries()) {
        if (height <= 0) continue;
        const group = regions.filter(region => region.color === color);
        if (group.length) piece(color, group, false);
    }
    if (!parts.length) throw Object.assign(Error('Imposta una quota positiva o aggiungi una base.'), {messageKey:'relief.workerPositiveHeight'});
    metrics.partsMs = performance.now() - solidsStart;
    metrics.parts = parts.map(part => ({color:part.color, triangles:part.indices.length / 3}));
    const triangleCount = parts.reduce((sum,part) => sum + part.indices.length / 3,0);
    metrics.triangles = triangleCount;
    if (triangleCount > 40000) throw limitError('triangles', triangleCount, 40000);
    const positions = new Float32Array(parts.reduce((sum,part)=>sum+part.positions.length,0));
    const indices = new Uint32Array(triangleCount * 3);
    const colors = new Uint8Array(triangleCount);
    let vertexOffset = 0, faceOffset = 0;
    for (const part of parts) {
        positions.set(part.positions,vertexOffset*3);
        indices.set(part.indices.map(index=>index+vertexOffset),faceOffset*3);
        colors.set(part.colors,faceOffset);
        vertexOffset += part.positions.length/3;
        faceOffset += part.colors.length;
    }
    return {positions,indices,colors,parts,constructionRegions:regions};
}

self.onmessage = async ({data}) => {
    const {request, type} = data;
    const start = performance.now();
    const metrics = {};
    let phase = 'kernel';
    try {
        const kernel = await getKernel();
        metrics.kernelMs = performance.now() - start;
        // Saved construction regions already include the thickening made for that width.
        const thickening = data.minWidth && (type === 'build' || data.renew);
        if ((type === 'check' || thickening) && typeof checkSection === 'undefined')
            importScripts('print-check.js' + self.location.search);
        if (type === 'check') {
            phase = 'check';
            const check = checkRelief(kernel, currentRelief, data.minWidth);
            self.postMessage({request, type, sequence: data.sequence, check, metrics: {...metrics, totalMs: performance.now() - start}},
                [check.positions.buffer, check.indices.buffer]);
        } else if (type === 'trace') {
            currentTrace = currentRelief = thickenedRelief = null;
            phase = 'preparation';
            if (data.preparedCached) metrics.preparationCached = true;
            else if (data.preparation?.texture) {
                if (typeof prepareRaster === 'undefined') importScripts('raster-preparation.js' + self.location.search);
                const preparationStart = performance.now();
                data.rgba = prepareRaster(data,data.preparation);
                metrics.preparationMs = performance.now()-preparationStart;
            }
            const prepared = data.rgba.slice();
            self.postMessage({request,type:'prepared',width:data.width,height:data.height,rgba:prepared},[prepared.buffer]);
            phase = 'engine-load';
            if ((data.engine === 'image' || (!data.engine && data.detail && data.mode === 'bw')) && !self.ImageTracer) {
                importScripts('../../lib/imagetracerjs/imagetracer_v1.2.6.js' + self.location.search);
            }
            if (data.engine === 'image' && data.mode === 'color') {
                if (typeof decodeReliefPaths === 'undefined') importScripts('vector-relief-svg.js' + self.location.search);
                phase = 'trace';
                currentTrace = await traceExternal(data, metrics, undefined, kernel);
            } else {
                phase = 'trace';
                currentTrace = trace(kernel, data, data.engine === 'grid' ? null : self.ImageTracer, metrics);
            }
            if (!currentTrace.regions.length) {
                currentTrace = null;
                throw Object.assign(Error('No visible regions'), {
                    code: 'RELIEF_NO_REGIONS', messageKey: 'relief.noRegions'
                });
            }
            self.postMessage({request, type, phase: 'trace', trace: currentTrace, metrics: {...metrics, totalMs: performance.now() - start}});
        } else {
            phase = 'build';
            if (typeof normalizeReliefRegions === 'undefined') {
                importScripts('vector-relief-svg.js' + self.location.search);
            }
            const saved = data.type === 'rebuild' ? data.recipe : null;
            const traceData = saved ? {...saved,version:Math.max(2,saved.version),
                regions:!data.renew && saved.constructionRegions || saved.regions,
                experimentalPlanar:!saved.constructionRegions && saved.experimentalPlanar} : currentTrace;
            const mesh = build(kernel, traceData, thickening ? data : {...data,minWidth:0}, metrics);
            if (!saved) currentRelief = {width:data.width, base:data.base, heights:data.heights, invert:data.invert, split:data.split,
                pixels:traceData.width, height:traceData.height, regions:mesh.constructionRegions || traceData.regions};
            const transfer = [mesh,...(mesh.parts || [])].flatMap(item =>
                [item.positions.buffer, item.indices.buffer, item.colors.buffer]);
            self.postMessage({request, type, phase, mesh, metrics: {...metrics, totalMs: performance.now() - start}},
                transfer);
        }
    } catch (error) {
        if (!error?.code) console.error('Vector relief worker', error);
        const engineError = !error?.code && (phase === 'engine-load' ||
            (phase === 'trace' && metrics.tracePhase !== 'classification'));
        self.postMessage({request, type, sequence: data.sequence, phase: phase === 'trace' ? metrics.tracePhase || phase : phase,
            code: error?.code || (engineError ? 'RELIEF_ENGINE' : 'RELIEF_INTERNAL'),
            messageKey: error?.messageKey || (engineError ? 'relief.workerStopped' : undefined), limit: error?.limit,
            stack: error?.code ? undefined : error?.stack,
            metrics: {...metrics, totalMs: performance.now() - start},
            error: error?.message || `Errore ${type === 'trace' ? 'del tracciatore' : 'di Manifold'} (${String(error)}).`});
    }
};
