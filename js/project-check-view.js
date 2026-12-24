'use strict';

// Marks the result of the print check over the scene. Nothing here enters the model.
(function() {
    const markColor = 0xff6a13;
    const markInk = 0x7a2500;
    const pieceInk = 0x24313a;
    // Easy to tell apart, also for colour-blind people. Neighbours never share a colour.
    const pieceColors = [0x0072b2, 0xe69f00, 0x009e73, 0xcc79a7, 0x56b4e9, 0xd55e00, 0xf0e442, 0x785ef0];
    const numberedPieces = 12;
    const ringPixels = 72;
    let visual, drawn;

    const vector = values => new THREE.Vector3(...values);

    function createSolid({positions, indices}, color) {
        const geometry = new THREE.BufferGeometry();
        geometry.addAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setIndex(new THREE.BufferAttribute(indices, 1));
        return new THREE.Mesh(geometry, new THREE.MeshPhongMaterial({color, shininess: 0, flatShading: true}));
    }

    function createRing(point) {
        const canvas = Object.assign(document.createElement('canvas'), {width: 128, height: 128});
        const paint = canvas.getContext('2d');
        for (const [width, color] of [[14, '#fff'], [8, '#ff6a13']]) {
            paint.beginPath();
            paint.arc(64, 64, 54, 0, Math.PI * 2);
            Object.assign(paint, {lineWidth: width, strokeStyle: color}).stroke();
        }
        const ring = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(canvas), depthTest: false, depthWrite: false, sizeAttenuation: false
        }));
        ring.position.copy(point);
        return ring;
    }

    function clear() {
        visual?.scene.traverse(({geometry, material}) => {
            // Every sprite shares one geometry, which belongs to the library.
            if (material && !material.isSpriteMaterial) geometry.dispose();
            material?.map?.dispose();
            material?.dispose();
        });
        visual = null;
    }

    function show({solids = [], labels = [], ring, valid}) {
        clear();
        const scene = new THREE.Scene(), light = new THREE.DirectionalLight(0xffffff, .5);
        scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, .75), light, ...solids);
        const tags = labels.map(({text, point, color, wide}) => {
            const tag = window.ScholastiCADLessonOverlay.createLabel(text, vector(point), color, false, wide);
            // Beside the ring, or beside the point when there is no ring.
            if (wide) tag.center.set(.5, ring ? -1.05 : .5);
            tag.userData.wide = wide;
            return tag;
        });
        const circle = ring ? createRing(vector(ring)) : null;
        if (circle) scene.add(circle);
        if (tags.length) scene.add(...tags);
        visual = {scene, light, tags, circle, valid};
    }

    window.ScholastiCADPrintCheckView = {
        clear,

        // Every piece with its own colour and, when they are few, with its number.
        showPieces(pieces, valid) {
            show({
                valid,
                solids: pieces.map(({mesh}, index) => createSolid(mesh, pieceColors[index % pieceColors.length])),
                labels: pieces.length > numberedPieces ? [] : pieces.map(({box: {min, max}}, index) => ({
                    text: String(index + 1), color: pieceInk, point: min.map((value, axis) => (value + max[axis]) / 2)
                }))
            });
        },

        showPlace({mesh, point, ring, text}, valid) {
            show({
                valid, solids: mesh ? [createSolid(mesh, markColor)] : [], ring: ring && point,
                labels: text ? [{text, point, color: markInk, wide: true}] : []
            });
        },

        // Frames a box from one direction.
        pose({min, max}, direction, least, camera, {clientWidth, clientHeight}) {
            const target = vector(min).add(vector(max)).multiplyScalar(.5);
            const radius = Math.max(least, target.distanceTo(vector(max)));
            const {distance, zoom} = window.ScholastiCADLessonFraming.reach(radius, camera, clientWidth, clientHeight);
            return {position: target.clone().addScaledVector(direction, distance), target, zoom};
        },

        // Looks across a gap: among the sides with nothing in the way, the closest to the current view.
        across(point, axis, current, solids) {
            const along = vector(axis), upright = Math.abs(along.y) > .9;
            const first = new THREE.Vector3(upright ? 1 : 0, upright ? 0 : 1, 0).cross(along).normalize();
            const second = along.clone().cross(first);
            const sides = Array.from({length: 16}, (_, index) => first.clone().multiplyScalar(Math.cos(index * Math.PI / 8))
                .addScaledVector(second, Math.sin(index * Math.PI / 8)))
                .filter(({y}) => y > -.1).sort((a, b) => b.dot(current) - a.dot(current));
            return sides.find(side => !new THREE.Raycaster(vector(point), side).intersectObjects(solids).length) || sides[0];
        },

        onDraw(listener) { drawn = listener; },

        draw(renderer, camera) {
            drawn?.();
            if (!visual) return;
            if (!visual.valid()) {
                clear();
                return;
            }
            const {clientWidth, clientHeight} = renderer.domElement, {scene, light, tags, circle} = visual;
            light.position.copy(camera.getWorldDirection(new THREE.Vector3())).negate();
            light.position.y += .4;
            window.ScholastiCADLessonOverlay.sizeLabels(tags, camera, Math.max(1, clientWidth), Math.max(1, clientHeight));
            for (const tag of tags) if (tag.userData.wide) tag.scale.set(tag.scale.x * 5.6, tag.scale.y * 1.4, 1);
            // The sprite shader cancels depth attenuation in perspective only.
            const size = ringPixels * 2 / (Math.max(1, clientHeight) * Math.abs(camera.projectionMatrix.elements[5]));
            circle?.scale.set(size, size, 1);
            // What is marked shows also through the solids in front of it.
            const autoClear = renderer.autoClear;
            renderer.autoClear = false;
            renderer.clearDepth();
            try {
                renderer.render(scene, camera);
            } finally {
                renderer.autoClear = autoClear;
            }
        }
    };
})();
