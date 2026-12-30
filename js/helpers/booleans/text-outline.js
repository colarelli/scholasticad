/* Draws a text again when its letters are made of overlapping strokes. */
(function (root) {
    'use strict';

    // Equal points of the two faces can differ by this much after a rotation.
    const nearby = 1e-4;
    // Closer points than this would fold a face when the coordinates become Float32.
    const shortest = 2e-5;
    // A point one micron away from the line between its neighbours changes nothing, and can fold a face too.
    const straight = 1e-3;
    // Smaller differences between two areas are only rounding.
    const sameArea = 1e-6;

    const axes = [0, 1, 2];
    const minus = (a, b) => a.map((value, axis) => value - b[axis]);
    const dot = (a, b) => a.reduce((sum, value, axis) => sum + value * b[axis], 0);
    const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
    const signedArea = ring => ring.reduce((sum, {x, y}, index) => {
        const next = ring[(index + 1) % ring.length];
        return sum + (x * next.y - next.x * y) / 2;
    }, 0);
    const totalArea = rings => rings.reduce((sum, ring) => sum + signedArea(ring), 0);

    // Stops at the third level: a text with rounded edges has thousands of triangles to try.
    function hasThreeLevels(points, normal, level) {
        let other;
        return points.some(point => {
            const height = dot(point, normal) - level;
            if (Math.abs(height) < 2 * nearby) return false;
            other ??= height;
            return Math.abs(height - other) >= 2 * nearby;
        });
    }

    // The two flat faces of a text and the way from one to the other, which is slanted when a tilted text was stretched.
    // Null for any other shape, like a text with rounded edges.
    function facesOf(points, triangles) {
        for (const [first, second, third] of triangles) {
            const across = cross(minus(points[second], points[first]), minus(points[third], points[first]));
            const size = Math.hypot(...across);
            if (!size) continue;
            const normal = across.map(value => value / size), level = dot(points[first], normal);
            if (hasThreeLevels(points, normal, level)) continue;
            const heights = points.map(point => dot(point, normal) - level);
            const height = heights.reduce((most, value) => Math.abs(value) > Math.abs(most) ? value : most, 0);
            if (Math.abs(height) < nearby || !heights.every(value => Math.min(Math.abs(value), Math.abs(value - height)) < nearby)) continue;
            const far = heights.map(value => Math.abs(value - height) < nearby);
            const way = wayAcross(points, triangles, far);
            if (way) return {normal, far, way};
        }
        return null;
    }

    // Every wall goes from a point of one face to the same point of the other.
    function wayAcross(points, triangles, far) {
        const near = points.filter((_, index) => !far[index]), other = points.filter((_, index) => far[index]);
        if (near.length !== other.length) return null;
        const middle = list => axes.map(axis => list.reduce((sum, point) => sum + point[axis], 0) / list.length);
        const way = minus(middle(other), middle(near)), cell = point => point.map(value => Math.round(value / nearby / 4));
        const known = new Set(other.map(point => cell(point).join()));
        const around = [-1, 0, 1].flatMap(x => [-1, 0, 1].flatMap(y => [-1, 0, 1].map(z => [x, y, z])));
        return near.every(point => {
            const place = cell(point.map((value, axis) => value + way[axis]));
            return around.some(step => known.has(place.map((value, axis) => value + step[axis]).join()));
        }) ? way : null;
    }

    // The outlines come from the walls: the two faces can miss a triangle, the walls cannot.
    function outlinesOf(triangles, far) {
        const next = new Map();
        for (const triangle of triangles) {
            const corner = axes.find(index => far[triangle[(index + 2) % 3]] && !far[triangle[index]] && !far[triangle[(index + 1) % 3]]);
            if (corner === undefined) continue;
            const from = triangle[corner], to = triangle[(corner + 1) % 3];
            next.set(from, [...next.get(from) || [], to]);
        }
        const outlines = [];
        for (const [first, ways] of next) while (ways.length) {
            const outline = [first];
            for (let corner = ways.pop(); corner !== first; corner = next.get(corner).pop()) {
                if (!next.get(corner)?.length) return null;
                outline.push(corner);
            }
            outlines.push(outline);
        }
        return outlines;
    }

    function isClosed(triangles) {
        const sides = new Map();
        for (const triangle of triangles) for (const index of axes) {
            const from = triangle[index], to = triangle[(index + 1) % 3], key = Math.min(from, to) + ',' + Math.max(from, to);
            sides.set(key, (sides.get(key) || 0) + (from < to ? 1 : -1));
        }
        return [...sides.values()].every(balance => balance === 0);
    }

    // Without the points that say nothing: too close to the one before, or in the middle of a straight side.
    function simplified(ring) {
        const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), kept = [], sides = [];
        for (const point of ring) if (!kept.length || apart(point, kept.at(-1)) > shortest) kept.push(point);
        while (kept.length > 1 && apart(kept[0], kept.at(-1)) <= shortest) kept.pop();
        // Never two in a row, or a fine curve would become flat.
        let dropped = true;
        kept.forEach((point, index) => {
            const before = kept.at(index - 1), after = kept[(index + 1) % kept.length], length = apart(before, after);
            const aside = Math.abs((after.x - before.x) * (point.y - before.y) - (after.y - before.y) * (point.x - before.x));
            dropped = !dropped && index < kept.length - 1 && aside < straight * length;
            if (!dropped) sides.push(point);
        });
        return sides;
    }

    // The same text without crossings. `needed` tells whether the text crosses itself or has an open face:
    // the others can enter a Boolean operation as they are. Null when the shape is not a flat text.
    function redraw({CrossSection}, {positions, triVerts}) {
        const points = Array.from({length: positions.length / 3}, (_, index) => axes.map(axis => positions[index * 3 + axis]));
        const triangles = Array.from({length: triVerts.length / 3}, (_, index) => [...triVerts.subarray(index * 3, index * 3 + 3)]);
        const faces = facesOf(points, triangles), outlines = faces && outlinesOf(triangles, faces.far);
        if (!outlines?.length) return null;

        // Seen along the axis closest to its normal, the face keeps the coordinates it already has.
        const {normal, way} = faces, sizes = normal.map(Math.abs), up = sizes.indexOf(Math.max(...sizes));
        const [right, ahead] = [(up + 1) % 3, (up + 2) % 3];
        let rings = outlines.map(outline => outline.map(index => ({x: points[index][right], y: points[index][ahead]})));
        const mirrored = totalArea(rings) < 0;
        if (mirrored) rings = rings.map(ring => ring.reverse());

        const owned = [];
        const own = shape => (owned.push(shape), shape);
        try {
            const drawn = own(new CrossSection(rings, 'Positive'));
            const crossed = Math.abs(drawn.area() - totalArea(rings)) > sameArea * Math.max(1, drawn.area());
            const clean = own(new CrossSection(drawn.toPolygons().map(simplified).filter(ring => ring.length > 2), 'Positive'));
            const mesh = own(clean.extrude(1)).getMesh(), {numProp, vertProperties, triVerts: corners} = mesh;
            if (!corners.length) return null;
            const origin = points[outlines[0][0]], place = new Map();
            const key = (x, y) => Math.round(x / shortest) + ',' + Math.round(y / shortest);
            for (const index of outlines.flat()) place.set(key(points[index][right], points[index][ahead]), points[index]);
            const redrawn = new Float32Array(vertProperties.length / numProp * 3);
            for (let index = 0; index < redrawn.length / 3; index++) {
                const [x, y, level] = vertProperties.subarray(index * numProp, index * numProp + 3);
                let point = place.get(key(x, y));
                if (!point) {
                    point = [0, 0, 0];
                    point[right] = x;
                    point[ahead] = y;
                    point[up] = origin[up] - (normal[right] * (x - origin[right]) + normal[ahead] * (y - origin[ahead])) / normal[up];
                }
                redrawn.set(point.map((value, axis) => value + level * way[axis]), index * 3);
            }
            const indices = Uint32Array.from(corners);
            // The way from the first face to the second can go against the direction of the outlines.
            if (way[up] < 0) for (let index = 0; index < indices.length; index += 3) {
                [indices[index + 1], indices[index + 2]] = [indices[index + 2], indices[index + 1]];
            }
            return {positions: redrawn, triVerts: indices, needed: crossed || !isClosed(triangles)};
        } finally {
            for (const shape of owned) shape.delete();
        }
    }

    const api = {redraw};
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.TextOutline = api;
})(typeof self !== 'undefined' ? self : globalThis);
