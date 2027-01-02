(function () {
    'use strict';

    const distance = 400000; // From the camera to the drawing.

    // The flat view of Linea and of Hi-Storia: the scene seen straight on, a grid in millimetres and a canvas to draw on.
    // "frame" has the two axes of the drawing, u and v. "signs" tells which way they go on the screen: right and up, or the opposite.
    // "inset" is the room, in pixels, that buttons and words take above, on the right, below and on the left.
    class PlanView {
        constructor(viewport, {frame, signs, step, paint, inset = [0, 0, 0, 0]}) {
            this.renderer = new THREE.WebGLRenderer({alpha: true, antialias: true});
            Object.assign(this, {viewport, frame, signs, step, paint, inset, canvas: viewport.querySelector('canvas'), previews: []});
            this.context = this.canvas.getContext('2d');
            this.host = viewport.querySelector('.line-projection');
            this.host.append(this.renderer.domElement);
            this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 2 * distance);
            this.solids = new THREE.Group();
            this.solids.matrixAutoUpdate = false;
            this.scene = new THREE.Scene();
            this.scene.add(new THREE.AmbientLight(0xffffff, 1), this.solids);
        }

        // From the coordinates of the drawing to the scene of the CAD.
        place(move) {
            this.solids.matrix.getInverse(move);
            this.solids.updateMatrixWorld(true);
        }

        addSolids(solids, opacity) {
            const preview = new SceneReferencePreview({getScene: () => this.solids, getSceneObjects: () => solids, solidOpacity: opacity});
            this.previews.push(preview);
            preview.show();
            this.solids.updateMatrixWorld(true);
            return preview;
        }

        // Seen straight on, a hollow has the same colour as what is around it: only its edges tell where it is.
        // They are those the scene has already. In a large solid, finding them again would take seconds.
        addEdges({references: [solid]}, outline) {
            const points = new THREE.BufferAttribute(outline.geometry.attributes.instanceStart.data.array, 3);
            const edges = new THREE.LineSegments(new THREE.BufferGeometry().addAttribute('position', points), new THREE.LineBasicMaterial({color: 0x17313b, transparent: true, opacity: 0.55}));
            // This one has no colour. It hides the edges that are behind.
            const front = new THREE.Mesh(solid.geometry, new THREE.MeshBasicMaterial({colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1}));
            front.renderOrder = 2;
            edges.renderOrder = 3;
            outline.updateMatrixWorld(true);
            edges.applyMatrix(outline.matrixWorld);
            solid.add(front);
            this.solids.add(edges);
            this.solids.updateMatrixWorld(true);
        }

        toggle(preview, visible) {
            if (visible) preview.show();
            else preview.hide();
            this.render();
        }

        toScreen([x, y]) {
            const {center, scale, width, height, signs: [u, v]} = this;
            return [width / 2 + (x - center[0]) * scale * u, height / 2 - (y - center[1]) * scale * v];
        }

        fromScreen([x, y]) {
            const {center, scale, width, height, signs: [u, v]} = this;
            return [center[0] + (x - width / 2) / scale * u, center[1] - (y - height / 2) / scale * v];
        }

        positionOf(event) {
            const bounds = this.viewport.getBoundingClientRect();
            return [event.clientX - bounds.left - this.viewport.clientLeft, event.clientY - bounds.top - this.viewport.clientTop];
        }

        // Shows these points and the solids, all of them or only some, with some room around.
        fit(points, padding = 0, previews = this.previews) {
            const {width, height, frame, signs: [right, up], inset: [above, after, below, before]} = this, bounds = new THREE.Box2();
            for (const solid of previews.flatMap(({references}) => references)) {
                const box = new THREE.Box3().setFromObject(solid);
                if (box.isEmpty()) continue;
                const u = [box.min.dot(frame.u), box.max.dot(frame.u)];
                const v = [box.min.dot(frame.v), box.max.dot(frame.v)];
                bounds.expandByPoint(new THREE.Vector2(Math.min(...u), Math.min(...v)));
                bounds.expandByPoint(new THREE.Vector2(Math.max(...u), Math.max(...v)));
            }
            for (const [x, y] of points) {
                bounds.expandByPoint(new THREE.Vector2(x - padding, y - padding));
                bounds.expandByPoint(new THREE.Vector2(x + padding, y + padding));
            }
            const size = bounds.getSize(new THREE.Vector2());
            this.scale = Math.min((width - before - after) / Math.max(80, size.x + 24), (height - above - below) / Math.max(58, size.y + 24), 64);
            const {x, y} = bounds.getCenter(new THREE.Vector2()), half = 2 * this.scale;
            this.center = [x - (before - after) / half * right, y + (above - below) / half * up];
            this.render();
        }

        // The point of the drawing in the middle of the room that is left.
        middle() {
            const {width, height, inset: [above, after, below, before]} = this;
            return this.fromScreen([(width + before - after) / 2, (height + above - below) / 2]);
        }

        zoom(factor, point) {
            const before = point && this.fromScreen(point);
            this.scale = Math.max(0.02, Math.min(256, this.scale * factor));
            if (point) {
                const after = this.fromScreen(point);
                this.center = this.center.map((value, i) => value + before[i] - after[i]);
            }
            this.render();
        }

        pan(dx, dy) {
            const {scale, signs: [u, v]} = this;
            this.center[0] -= dx / scale * u;
            this.center[1] += dy / scale * v;
            this.render();
        }

        render() {
            const {viewport, frame, camera, scale, width, height, center, signs: [u, v], pixelRatio} = this;
            const [originX, originY] = this.toScreen([0, 0]);
            const minor = this.step * scale;
            let major = minor * 10;
            while (major < 18) major *= 10;
            viewport.style.setProperty('--line-major', major + 'px');
            viewport.style.setProperty('--line-minor', minor + 'px');
            viewport.style.setProperty('--line-grid-position', originX + 'px ' + originY + 'px');
            viewport.classList.toggle('line-grid-detailed', minor >= 5);

            const focus = frame.u.clone().multiplyScalar(center[0]).addScaledVector(frame.v, center[1]);
            camera.position.copy(focus).addScaledVector(frame.u.clone().cross(frame.v), distance * u * v);
            camera.up.copy(frame.v).multiplyScalar(v);
            camera.lookAt(focus);
            camera.left = -width / (2 * scale);
            camera.right = -camera.left;
            camera.top = height / (2 * scale);
            camera.bottom = -camera.top;
            camera.updateProjectionMatrix();
            this.renderer.render(this.scene, camera);
            this.context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
            this.paint();
        }

        // True the first time, when there is nothing in view yet.
        resize() {
            const {clientWidth: width, clientHeight: height} = this.viewport;
            if (!width || !height) return false;
            const first = !this.width, pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
            Object.assign(this, {width, height, pixelRatio});
            this.canvas.width = width * pixelRatio;
            this.canvas.height = height * pixelRatio;
            this.renderer.setPixelRatio(pixelRatio);
            this.renderer.setSize(width, height, false);
            if (!first) this.render();
            return first;
        }

        dispose() {
            this.previews.forEach(preview => preview.dispose());
            this.renderer.dispose();
            this.renderer.forceContextLoss();
            this.host.replaceChildren();
        }
    }

    THREE.PlanView = PlanView;
})();
