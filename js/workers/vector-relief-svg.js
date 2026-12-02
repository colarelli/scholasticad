'use strict';

// The two pinned engines emit path-only SVG with explicit Bézier commands
// and optional per-path translations when SVG optimization is disabled.
function decodeReliefPaths(svg) {
    if (svg.length > 16 * 1024 * 1024) throw limitError('svgBytes', svg.length, 16 * 1024 * 1024);
    const shapes = [];
    let total = 0;
    for (const [tag] of svg.matchAll(/<path\b[^>]*>/g)) {
        const attr = name => tag.match(new RegExp('\\s' + name + '="([^"]*)"'))?.[1];
        const fill = attr('fill') || '#000000';
        const rgb = fill.match(/^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/);
        const color = rgb ? colorHex(rgb.slice(1).map(Number)) :
            /^#[0-9a-f]{3}$/i.test(fill) ? '#' + [...fill.slice(1)].map(x => x + x).join('') : fill;
        if (!/^#[0-9a-f]{6}$/i.test(color)) throw Error('Colore SVG non riconosciuto.');
        const transform = attr('transform');
        const shift = transform?.match(/^translate\(([-\d.]+)[ ,]+([-\d.]+)\)$/);
        if (transform && !shift) throw Error('Trasformazione SVG non supportata.');
        const rings = [];
        const tokens = (attr('d') || '').match(/[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?|[a-z]/gi) || [];
        let command, x = 0, y = 0, ring, origin;
        const push = (px, py) => {
            const fixed = value => Math.round(value * 1e6) / 1e6;
            const point = [fixed(px + Number(shift?.[1] || 0)), fixed(py + Number(shift?.[2] || 0))];
            if (!point.every(Number.isFinite)) throw Error('Coordinate SVG non valide.');
            const last = ring.at(-1);
            if (last && last[0] === point[0] && last[1] === point[1]) return;
            ring.push(point);
            if (++total > 140000) throw limitError('previewPoints', total, 140000);
        };
        for (let i = 0; i < tokens.length;) {
            if (/^[a-z]$/i.test(tokens[i])) command = tokens[i++];
            const op = command?.toUpperCase(), relative = command !== op;
            const number = () => {
                const value = Number(tokens[i++]);
                if (!Number.isFinite(value)) throw Error('Coordinate SVG non valide.');
                return value;
            };
            const point = () => [number() + (relative ? x : 0), number() + (relative ? y : 0)];
            if (op === 'M') {
                [x, y] = point();
                origin = [x, y];
                ring = [];
                rings.push(ring);
                push(x, y);
                command = relative ? 'l' : 'L';
            } else if (op === 'Z') {
                [x, y] = origin;
                command = null;
            } else if (op === 'L' || op === 'H' || op === 'V') {
                if (op === 'L') [x, y] = point();
                else if (op === 'H') x = number() + (relative ? x : 0);
                else y = number() + (relative ? y : 0);
                push(x, y);
            } else if (op === 'Q' || op === 'C') {
                const polygon = [[x, y], point(), point()];
                if (op === 'C') polygon.push(point());
                const length = polygon.slice(1).reduce((sum, p, j) =>
                    sum + Math.hypot(p[0] - polygon[j][0], p[1] - polygon[j][1]), 0);
                const steps = Math.max(2, Math.min(768, Math.ceil((length - 1e-8) / 2)));
                for (let j = 1; j <= steps; j++) {
                    const t = j / steps, u = 1 - t;
                    const w = op === 'Q' ? [u*u, 2*u*t, t*t] : [u*u*u, 3*u*u*t, 3*u*t*t, t*t*t];
                    push(polygon.reduce((sum, p, k) => sum + p[0]*w[k], 0),
                        polygon.reduce((sum, p, k) => sum + p[1]*w[k], 0));
                }
                [x, y] = polygon.at(-1);
            } else throw Error('Comando SVG non supportato: ' + command);
        }
        for (const loop of rings) {
            const first = loop[0], last = loop.at(-1);
            if (loop.length > 1 && first[0] === last[0] && first[1] === last[1]) loop.pop();
        }
        const valid = rings.filter(loop => loop.length >= 3);
        if (valid.length) shapes.push({color: color.toLowerCase(), rings: valid});
        if (shapes.length > 8000) throw limitError('previewRegions', shapes.length, 8000);
    }
    return shapes;
}

function reliefSection(kernel, rings, rule = 'EvenOdd') {
    return kernel.CrossSection.ofPolygons(rings.map(ring => ring.map(([x,y]) => ({x,y}))), rule);
}

function sectionRings(section) {
    return section.toPolygons().map(ring => ring.map(({x,y}) => [x,y]));
}

function normalizeReliefRegions(kernel, traceData, metrics) {
    const {width, height, regions, engine} = traceData;
    const frame = kernel.CrossSection.square({x: width, y: height});
    let covered = null;
    let inputArea = 0;
    let normalizedPoints = 0;
    const output = [];
    try {
        for (const region of regions.slice().reverse()) {
            const shape = reliefSection(kernel, region.rings);
            let clipped, visible, merged;
            try {
                clipped = shape.intersect(frame);
                if (clipped.isEmpty()) continue;
                inputArea += clipped.area();
                visible = covered ? clipped.subtract(covered) : clipped;
                if (!visible.isEmpty()) {
                    const rings = sectionRings(visible);
                    normalizedPoints += rings.flat().length;
                    output.push({...region, rings});
                    if (normalizedPoints > 32000) throw limitError('points', normalizedPoints, 32000);
                }
                merged = covered ? covered.add(clipped) : clipped;
                covered?.delete();
                covered = merged;
            } finally {
                shape.delete();
                if (visible && visible !== clipped) visible.delete();
                if (clipped && clipped !== covered) clipped.delete();
            }
        }
        const area = covered?.area() || 0;
        metrics.coverage = area / (width * height);
        metrics.overlap = Math.max(0, inputArea - area) / (width * height);
        if (engine === 'vtracer-bw-0.0.3') {
            const light = covered ? frame.subtract(covered) : frame;
            try {
                if (!light.isEmpty()) output.push({id: regions.length, color: 1, rings: sectionRings(light)});
            } finally { if (light !== frame) light.delete(); }
        }
        return output.reverse();
    } finally {
        covered?.delete();
        frame.delete();
    }
}

function sectionLoopArea(ring) {
    let twiceArea = 0;
    for (let index = 0; index < ring.length; index++) {
        const a = ring[index], b = ring[(index+1)%ring.length];
        twiceArea += a[0]*b[1]-b[0]*a[1];
    }
    return twiceArea / 2;
}

function repeatedContactKeys(regions) {
    return regions.flatMap(region => {
        const visited = new Set(), repeated = new Map();
        for (const point of region.rings.flat()) {
            const key = point.join(',');
            if (visited.has(key)) repeated.set(key,point);
            visited.add(key);
        }
        return [...repeated.values()];
    });
}

function separateReliefContacts(kernel, trace, regions, locations, width, radiusMm) {
    const scale = width / trace.width;
    const radius = radiusMm / scale;
    const repeated = repeatedContactKeys(regions);
    const contacts = [];
    for (const {a,vertical} of locations) {
        if (!vertical) return {rejected:'spigolo non verticale'};
        const x = a[0]/scale + trace.width/2, y = trace.height/2 - a[1]/scale;
        const match = repeated.find(([px,py]) => Math.hypot(x-px,y-py) * scale < .001);
        if (!match) return {rejected:'vertice planare non riconosciuto'};
        if (!contacts.some(point => point[0]===match[0] && point[1]===match[1])) contacts.push(match);
    }
    const resources = [];
    const keep = value => {resources.push(value);return value;};
    const countHoles = rings => rings.filter(ring => sectionLoopArea(ring)<0).length;
    try {
        const circles = contacts.map(([x,y]) => keep(keep(kernel.CrossSection.circle(radius,12)).translate({x,y})));
        const patch = circles.length === 1 ? circles[0] : keep(kernel.CrossSection.union(circles));
        let removedPixels = 0, affected = 0;
        const repaired = [];
        for (const region of regions) {
            const original = keep(reliefSection(kernel,region.rings,'NonZero'));
            const intersection = keep(original.intersect(patch));
            if (intersection.isEmpty()) {repaired.push(region);continue;}
            const canonical = sectionRings(original);
            for (const hole of canonical.filter(ring => sectionLoopArea(ring)<0)) {
                const voidSection = keep(reliefSection(kernel,[hole]));
                if (!keep(voidSection.intersect(patch)).isEmpty()) return {rejected:'intersezione con un foro',region:region.id};
            }
            const after = keep(original.subtract(patch));
            if (after.isEmpty()) return {rejected:'regione eliminata',region:region.id};
            const rings = sectionRings(after);
            if (countHoles(rings) !== countHoles(canonical)) return {rejected:'numero di fori cambiato',region:region.id};
            const originalPieces = original.decompose().map(keep);
            const allowedSplits = repeatedContactKeys([{rings:canonical}]).filter(point =>
                contacts.some(contact => Math.hypot(point[0]-contact[0],point[1]-contact[1])<.001/scale)).length;
            const afterPieces = after.decompose().map(keep);
            if (afterPieces.length > originalPieces.length + allowedSplits ||
                originalPieces.some(piece => keep(piece.intersect(after)).isEmpty())) {
                return {rejected:'componente disconnessa alterata',region:region.id};
            }
            removedPixels += original.area()-after.area();
            affected++;
            repaired.push({...region,rings});
        }
        return affected ? {regions:repaired, radiusMm, contacts, affected, removedAreaMm2:removedPixels*scale*scale}
            : {rejected:'nessuna sezione modificata'};
    } finally {resources.reverse().forEach(resource=>resource.delete());}
}
