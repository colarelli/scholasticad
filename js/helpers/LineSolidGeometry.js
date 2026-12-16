(function () {
    'use strict';

    // Same axis directions as the CAD workplane guides.
    const axes = {
        X: new THREE.Vector3(1, 0, 0),
        Y: new THREE.Vector3(0, 0, 1),
        Z: new THREE.Vector3(0, 1, 0)
    };
    const planes = Object.freeze({XY: 'Z', XZ: 'Y', YZ: 'X'});
    const minimum = 0.001;

    function basis(plane) {
        const [u, v] = plane;
        return {u: axes[u].clone(), v: axes[v].clone(), normal: axes[planes[plane]].clone()};
    }

    function point(plane, u, v, elevation) {
        const frame = basis(plane);
        return frame.u.multiplyScalar(u).addScaledVector(frame.v, v).addScaledVector(frame.normal, elevation);
    }

    function length(a, b) {
        return a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
    }

    function validPoint(value, size) {
        return Array.isArray(value) && value.length === size && value.every(Number.isFinite);
    }

    function validDimensions({elevation, width, height}) {
        return Number.isFinite(elevation) &&
            [width, height].every(value => Number.isFinite(value) && value >= minimum);
    }

    function constrain(raw, anchor, step, orthogonal) {
        const snap = value => step ? Math.round(value / step) * step : value;
        const adjusted = raw.map(snap);
        if (anchor && orthogonal) {
            const horizontal = Math.abs(raw[0] - anchor[0]) >= Math.abs(raw[1] - anchor[1]);
            const fixed = horizontal ? 1 : 0;
            adjusted[fixed] = anchor[fixed];
        }
        return adjusted;
    }

    function LineSolidGeometry(recipe, pivot) {
        const {plane, a, b, width, height, elevation} = recipe;
        const span = length(a, b);
        if (recipe.version !== 1 || !Object.hasOwn(planes, plane) ||
            !validPoint(a, 2) || !validPoint(b, 2) || !validDimensions(recipe) ||
            !Number.isFinite(span) || span < minimum || (pivot !== undefined && !validPoint(pivot, 3))) {
            throw new RangeError('Invalid line recipe');
        }
        const frame = basis(plane);
        const center = point(plane, a[0] + (b[0] - a[0]) / 2, a[1] + (b[1] - a[1]) / 2, elevation + height / 2);
        const direction = frame.u.multiplyScalar((b[0] - a[0]) / span)
            .addScaledVector(frame.v, (b[1] - a[1]) / span);
        const lateral = new THREE.Vector3().crossVectors(direction, frame.normal);
        const origin = pivot ? new THREE.Vector3().fromArray(pivot) : center.clone();
        const offset = center.sub(origin);
        if (![...origin.toArray(), ...offset.toArray()].every(Number.isFinite)) {
            throw new RangeError('Invalid line placement');
        }
        // The unit box preserves exact corner positions before applying the measured dimensions.
        THREE.BoxGeometry.call(this, 1, 1, 1);
        const placement = new THREE.Matrix4().makeBasis(
            direction.multiplyScalar(span), frame.normal.multiplyScalar(height), lateral.multiplyScalar(width)
        ).setPosition(offset);
        THREE.Geometry.prototype.applyMatrix.call(this, placement);
        this.type = 'LineSolidGeometry';
        this.parameters = {version: 1, plane, a: a.slice(), b: b.slice(), width, height, elevation};
        this.linePivot = origin.toArray();
        this.lineFrame = new THREE.Matrix4().toArray();
        this.computeBoundingBox();
        this.computeBoundingSphere();
    }

    LineSolidGeometry.prototype = Object.create(THREE.Geometry.prototype);
    LineSolidGeometry.prototype.constructor = LineSolidGeometry;
    LineSolidGeometry.prototype.applyMatrix = function (matrix) {
        THREE.Geometry.prototype.applyMatrix.call(this, matrix);
        this.lineFrame = new THREE.Matrix4().fromArray(this.lineFrame).premultiply(matrix).toArray();
        if (matrix.determinant() < 0) {
            for (const face of this.faces) [face.a, face.c] = [face.c, face.a];
            this.elementsNeedUpdate = true;
            this.computeFlatVertexNormals();
        }
        return this;
    };
    LineSolidGeometry.prototype.applyLineFrame = function (frame) {
        if (!validPoint(frame, 16) || frame[3] !== 0 || frame[7] !== 0 || frame[11] !== 0 || frame[15] !== 1) {
            throw new RangeError('Invalid line frame');
        }
        const matrix = new THREE.Matrix4().fromArray(frame);
        const determinant = matrix.determinant();
        if (!Number.isFinite(determinant) || determinant === 0) throw new RangeError('Invalid line frame determinant');
        return this.applyMatrix(matrix);
    };
    LineSolidGeometry.prototype.clone = function () {
        const copy = Object.create(LineSolidGeometry.prototype);
        THREE.Geometry.call(copy);
        copy.copy(this);
        copy.type = this.type;
        copy.parameters = {...this.parameters, a: this.parameters.a.slice(), b: this.parameters.b.slice()};
        copy.linePivot = this.linePivot.slice();
        copy.lineFrame = this.lineFrame.slice();
        return copy;
    };
    LineSolidGeometry.prototype.toJSON = function () {
        const record = THREE.Geometry.prototype.toJSON.call(this);
        record.linePivot = this.linePivot.slice();
        record.lineFrame = this.lineFrame.slice();
        return record;
    };

    THREE.LineSolidGeometry = Object.assign(LineSolidGeometry, {planes, minimum, basis, point, lengthOf: length, validDimensions, constrain});
})();
