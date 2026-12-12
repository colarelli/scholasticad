(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('../../lib/threejs/three.js'));
    } else {
        root.ScholastiCADArches = factory(root.THREE);
    }
})(typeof window === 'object' ? window : globalThis, function (THREE) {
    'use strict';

    const version = 1;
    const limits = {min: 0.1, max: 1000, envelope: 2000};
    const pointedPresets = {low: 0.65, equilateral: Math.sqrt(3) / 2, high: 1.15};
    const defaults = {round: null, segmental: 0.30, pointed: pointedPresets.equilateral, horseshoe: 0.75, elliptic: 0.28};
    const families = Object.keys(defaults);

    function defaultRise(family, span) {
        return defaults[family] === null ? null : span * defaults[family];
    }

    // Measure angles from the upward radius. This expression for y is stable
    // even when a shallow circular arch has a very distant center.
    function pointOnArc(arc, angle) {
        if (arc.a !== undefined) {
            const sin = Math.sin(angle), cos = Math.cos(angle);
            const norm = Math.hypot(arc.b * sin, arc.a * cos);
            return {x: (arc.a + arc.offset * arc.b / norm) * sin,
                y: (arc.b + arc.offset * arc.a / norm) * cos};
        }
        return {
            x: arc.cx + arc.radius * Math.sin(angle),
            y: arc.top - 2 * arc.radius * Math.sin(angle / 2) ** 2
        };
    }

    function circular(a, f, t) {
        const radius = (a * a + f * f) / (2 * f);
        const cy = f - radius;
        const innerAngle = Math.atan2(a, -cy);
        const outerFoot = Math.sqrt(a * a + t * (2 * radius + t));
        const outerAngle = Math.atan2(outerFoot, -cy);
        return {
            inner: {cx: 0, cy, radius, top: f, start: -innerAngle, end: 0, foot: a, apex: f},
            outer: {cx: 0, cy, radius: radius + t, top: f + t, start: -outerAngle, end: 0, foot: outerFoot, apex: f + t},
            angle: 2 * innerAngle
        };
    }

    function pointed(a, f, t) {
        const c = (f - a) * (f + a) / (2 * a);
        const radius = a + c;
        const outerRadius = radius + t;
        const outerApex = Math.sqrt(f * f + t * (2 * radius + t));
        const innerEnd = -Math.atan2(c, f);
        return {
            inner: {cx: c, cy: 0, radius, top: radius, start: -Math.PI / 2, end: innerEnd, foot: a, apex: f},
            outer: {cx: c, cy: 0, radius: outerRadius, top: outerRadius, start: -Math.PI / 2,
                end: -Math.atan2(c, outerApex), foot: a + t, apex: outerApex},
            angle: Math.PI / 2 + innerEnd
        };
    }

    function elliptic(a, b, t) {
        const base = {a, b, cx: 0, cy: 0, start: -Math.PI / 2, end: 0};
        return {inner: {...base, offset: 0, foot: a, apex: b},
            outer: {...base, offset: t, foot: a + t, apex: b + t}, angle: null};
    }

    const constructions = {round: circular, segmental: circular, pointed, horseshoe: circular, elliptic};

    function sample(arc, thickness) {
        // The chord error is at most t/8 and no angular step exceeds 2.5°.
        const step = Math.min(Math.PI / 72, Math.sqrt(thickness / (arc.radius ?? Math.max(arc.a, arc.b))));
        if (arc.a !== undefined) {
            const quarter = [{x: -arc.foot, y: 0}];
            const count = Math.ceil(Math.PI / 2 / step);
            // Bound angular steps both in parameter space and in normal direction.
            const parameters = Array.from({length: count - 1}, (_, i) => (i + 1) * Math.PI / (2 * count));
            const angles = parameters.concat(parameters.map(theta => Math.atan2(arc.a * Math.sin(theta), arc.b * Math.cos(theta))))
                .sort((a, b) => b - a);
            let previous = Math.PI / 2;
            for (const theta of angles) {
                if (previous - theta < 1e-10) continue;
                quarter.push(pointOnArc(arc, -theta));
                previous = theta;
            }
            quarter.push({x: 0, y: arc.apex});
            return quarter.concat(quarter.slice(0, -1).reverse().map(({x, y}) => ({x: -x, y})));
        }
        const angles = arc.start < -Math.PI / 2 - 1e-8 ? [arc.start, -Math.PI / 2, arc.end] : [arc.start, arc.end];
        const half = [{x: -arc.foot, y: 0}];
        for (let i = 1; i < angles.length; i++) {
            const start = angles[i - 1];
            const sweep = angles[i] - start;
            const count = Math.ceil(sweep / step);
            for (let j = 1; j <= count; j++) {
                half.push(pointOnArc(arc, j === count ? angles[i] : start + sweep * j / count));
            }
        }
        half[half.length - 1] = {x: 0, y: arc.apex};
        return half.concat(half.slice(0, -1).reverse().map(({x, y}) => ({x: -x, y})));
    }

    function resolve(input) {
        if (!input || input.version !== version || !Object.hasOwn(constructions, input.family)) return {error: 'recipe'};
        const {family, span, thickness, depth} = input;
        const opening = input.mode === 'opening';
        const leg = opening ? input.leg : 0;
        if (input.mode !== undefined && !['body', 'opening'].includes(input.mode)) return {error: 'recipe'};
        if (!Number.isFinite(leg) || leg < 0 || leg > limits.max) return {error: 'dimensions'};
        const rise = family === 'round' ? null : input.rise;
        const dimensions = [span, depth];
        if (family !== 'round') dimensions.push(rise);
        if (!opening) dimensions.push(thickness);
        if (dimensions.some(value => !Number.isFinite(value) || value < limits.min || value > limits.max)) {
            return {error: 'dimensions'};
        }
        const {count, sector} = input;
        if ((count !== undefined || sector !== undefined) &&
            (opening || family !== 'round' || !Number.isInteger(count) || count < 3 || count > 25 ||
                (sector !== undefined && (!Number.isInteger(sector) || sector < 0 || sector >= count)))) {
            return {error: 'profile'};
        }
        const a = span / 2;
        const f = family === 'round' ? a : rise;
        if (family === 'segmental' && f >= a) return {error: 'segmental'};
        if ((family === 'pointed' || family === 'horseshoe') && f <= a) return {error: family};

        const {inner, outer, angle} = constructions[family](a, f, opening ? 0 : thickness);
        const outerWidth = 2 * (outer.start < -Math.PI / 2 ? outer.radius : outer.foot);
        const innerWidth = 2 * (inner.start < -Math.PI / 2 ? inner.radius : inner.foot);
        if (outerWidth > limits.envelope || outer.apex + leg > limits.envelope) return {error: 'envelope'};

        const divisions = count && 2 * Math.ceil(Math.PI / Math.min(Math.PI / 72, Math.sqrt(thickness / outer.radius)) / (2 * count));
        function roundSamples(radius) {
            const start = (sector ?? 0) * divisions;
            const end = sector === undefined ? count * divisions : start + divisions;
            const total = count * divisions;
            return Array.from({length: end - start + 1}, (_, index) => {
                const i = start + index;
                const angle = Math.PI * i / total;
                return {x: 2 * i === total ? 0 : -radius * Math.cos(angle),
                    y: i === 0 || i === total ? 0 : radius * Math.sin(angle)};
            });
        }
        const intrados = count ? roundSamples(inner.radius) : sample(inner, opening ? 1 : thickness);
        const extrados = opening ? [] : count ? roundSamples(outer.radius) : sample(outer, thickness);
        const profile = opening
            ? intrados.concat(leg > 0 ? [{x: a, y: -leg}, {x: -a, y: -leg}] : [])
            : intrados.concat(extrados.slice().reverse());
        return {
            recipe: opening ? {version, family, span, rise, depth, mode: 'opening', leg}
                : {version, family, span, rise, thickness, depth, ...(count === undefined ? {} : {count}),
                    ...(sector === undefined ? {} : {sector})},
            intrados, extrados, profile, leg,
            inner, outer, angle, f, innerWidth, outerWidth
        };
    }

    function fillGeometry(geometry, model) {
        const {recipe, profile} = model;
        const outline = profile.map(({x, y}) => new THREE.Vector2(x, y));
        if (THREE.ShapeUtils.isClockWise(outline)) outline.reverse();
        const triangles = THREE.ShapeUtils.triangulateShape(outline, []);
        const n = outline.length;
        if (triangles.length !== n - 2) throw new RangeError('Invalid arch profile');

        geometry.type = 'ArchGeometry';
        geometry.parameters = {...recipe};
        geometry.archFrame = new THREE.Matrix4().toArray();
        for (const z of [-recipe.depth / 2, recipe.depth / 2]) {
            outline.forEach(({x, y}) => geometry.vertices.push(new THREE.Vector3(x, y, z)));
        }
        for (const [a, b, c] of triangles) {
            geometry.faces.push(new THREE.Face3(c, b, a), new THREE.Face3(a + n, b + n, c + n));
        }
        for (let i = 0; i < n; i++) {
            const next = (i + 1) % n;
            geometry.faces.push(new THREE.Face3(i, next, i + n), new THREE.Face3(next, next + n, i + n));
        }
        geometry.computeFaceNormals();
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        return geometry;
    }

    function ArchGeometry(version, family, span, rise, thickness, depth, mode, leg, count, sector) {
        const model = resolve({version, family, span, rise, thickness, depth, mode, leg, count, sector});
        if (model.error) throw new RangeError('Invalid arch recipe: ' + model.error);
        THREE.Geometry.call(this);
        fillGeometry(this, model);
    }

    ArchGeometry.prototype = Object.create(THREE.Geometry.prototype);
    ArchGeometry.prototype.constructor = ArchGeometry;
    ArchGeometry.prototype.applyMatrix = function (matrix) {
        THREE.Geometry.prototype.applyMatrix.call(this, matrix);
        this.archFrame = new THREE.Matrix4().fromArray(this.archFrame).premultiply(matrix).toArray();
        if (matrix.determinant() < 0) {
            for (const face of this.faces) [face.a, face.c] = [face.c, face.a];
            this.elementsNeedUpdate = true;
            this.computeFlatVertexNormals();
        }
        return this;
    };
    ArchGeometry.prototype.clone = function () {
        const clone = Object.create(ArchGeometry.prototype);
        THREE.Geometry.call(clone);
        clone.copy(this);
        clone.type = this.type;
        clone.parameters = {...this.parameters};
        clone.archFrame = this.archFrame.slice();
        return clone;
    };
    ArchGeometry.prototype.toJSON = function () {
        const record = THREE.Geometry.prototype.toJSON.call(this);
        record.archFrame = this.archFrame.slice();
        return record;
    };
    ArchGeometry.prototype.applyArchFrame = function (frame) {
        if (!Array.isArray(frame) || frame.length !== 16 || !frame.every(Number.isFinite) ||
            frame[3] !== 0 || frame[7] !== 0 || frame[11] !== 0 || frame[15] !== 1) {
            throw new RangeError('Invalid arch frame');
        }
        const matrix = new THREE.Matrix4().fromArray(frame);
        const determinant = matrix.determinant();
        if (!Number.isFinite(determinant) || determinant === 0) throw new RangeError('Invalid arch frame determinant');
        return this.applyMatrix(matrix);
    };
    THREE.ArchGeometry = ArchGeometry;

    function geometryFromProfile(model) {
        const geometry = Object.create(ArchGeometry.prototype);
        THREE.Geometry.call(geometry);
        return fillGeometry(geometry, model);
    }

    return {version, limits, families, pointedPresets, defaultRise, resolve, geometryFromProfile, pointOnArc};
});
