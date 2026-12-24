'use strict';

// Shows the bed of the printer and marks the result of the print check. Nothing here enters the model.
(function() {
    const markColor = 0xff6a13;
    const markInk = 0x7a2500;
    const pieceInk = 0x24313a;
    const bedColors = {plate: 0x46525a, line: 0x5a6870, strong: 0x82919a, room: 0x7f8e97};
    // Easy to tell apart, also for colour-blind people. Neighbours never share a colour.
    const pieceColors = [0x0072b2, 0xe69f00, 0x009e73, 0xcc79a7, 0x56b4e9, 0xd55e00, 0xf0e442, 0x785ef0];
    const numberedPieces = 12;
    const ringPixels = 72;
    let visual, drawn, bed;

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

    function discard(group) {
        group?.traverse(({geometry, material}) => {
            // Every sprite shares one geometry, which belongs to the library.
            if (material && !material.isSpriteMaterial) geometry.dispose();
            material?.map?.dispose();
            material?.dispose();
        });
    }

    function clear() {
        discard(visual?.scene);
        visual = null;
    }

    function createLines(points, color, opacity = 1) {
        const geometry = new THREE.BufferGeometry();
        geometry.addAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({color, transparent: opacity < 1, opacity}));
    }

    // Seen from above, with the front of the printer towards the reader.
    function createPlate(width, depth, round) {
        const shape = new THREE.Shape();
        if (round) shape.absarc(0, 0, width / 2, 0, Math.PI * 2);
        else {
            const corner = Math.min(width, depth) * .04, x = width / 2 - corner, y = depth / 2 - corner, tab = Math.min(30, width / 5);
            shape.absarc(-x, -y, corner, Math.PI, Math.PI * 1.5);
            // A tab at the front, as on the sheets that come off the printer.
            for (const [side, out] of [[-1, 0], [-.8, .25], [.8, .25], [1, 0]]) shape.lineTo(tab * side, -depth / 2 - tab * out);
            shape.absarc(x, -y, corner, Math.PI * 1.5, Math.PI * 2);
            shape.absarc(x, y, corner, 0, Math.PI / 2);
            shape.absarc(-x, y, corner, Math.PI / 2, Math.PI);
        }
        const plate = new THREE.Mesh(new THREE.ShapeBufferGeometry(shape, 32), new THREE.MeshBasicMaterial({color: bedColors.plate}));
        plate.rotation.x = -Math.PI / 2;
        plate.position.y = -.08;
        return plate;
    }

    // The size lies on the plate, near the front.
    function createSize(text, width, depth, round) {
        const canvas = Object.assign(document.createElement('canvas'), {width: 1024, height: 96}), paint = canvas.getContext('2d');
        Object.assign(paint, {font: '600 60px Lato, Arial, sans-serif', fillStyle: '#d5dde1', textBaseline: 'middle', textAlign: round ? 'center' : 'left'});
        paint.fillText(text, round ? 512 : 8, 50);
        const length = Math.min(width, depth) * .8, size = new THREE.Mesh(new THREE.PlaneBufferGeometry(length, length * 96 / 1024),
            new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false}));
        size.rotation.x = -Math.PI / 2;
        size.position.set(round ? 0 : length / 2 - width / 2 + width * .03, 0, depth / 2 - length * (round ? .2 : .07));
        return size;
    }

    function createBed({bed: [width, height, depth], round, text, fits}) {
        const group = new THREE.Group(), lines = {line: [], strong: []};
        const reach = (offset, half) => round ? Math.sqrt(Math.max(0, half * half - offset * offset)) : half;
        for (const [size, other, point] of [[width, depth, (a, b) => [a, 0, b]], [depth, width, (a, b) => [b, 0, a]]]) {
            for (let step = -Math.ceil(size / 20) + 1; step * 10 < size / 2; step++) {
                const half = reach(step * 10, other / 2);
                lines[step % 5 ? 'line' : 'strong'].push(...point(step * 10, -half), ...point(step * 10, half));
            }
        }
        const outline = round ? new THREE.CylinderBufferGeometry(width / 2, width / 2, height, 48, 1, true) : new THREE.BoxBufferGeometry(width, height, depth);
        const room = createLines(Array.from(new THREE.EdgesGeometry(outline, 30).attributes.position.array), fits ? bedColors.room : markColor, .7);
        outline.dispose();
        room.position.y = height / 2;
        const size = createSize(text, width, depth, round);
        [createLines(lines.line, bedColors.line), createLines(lines.strong, bedColors.strong), size]
            .forEach((item, order) => { item.position.y = -.05 + order * .01; group.add(item); });
        group.add(createPlate(width, depth, round), room);
        return group;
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

        // The bed goes under the work, turned when this is the only way to make room.
        setBed(printer, {turn = 0, center: [x, z] = [0, 0], floor = 0, fits = true} = {}) {
            discard(bed);
            bed = printer && createBed({...printer, fits});
            if (!bed) return;
            bed.position.set(x, floor, z);
            bed.rotation.y = turn * Math.PI / 180;
        },

        // While the panel is open, the bed takes the place of the workplane. It joins the scene only
        // while it is drawn, so pictures, files and tools never meet it.
        drawOnBed({scene, grid, plane2, workplaneGuides, maxHeightPlane, imagePlane, verticalImagePlane}, draw) {
            if (!bed) return false;
            const hidden = [grid, plane2, workplaneGuides, maxHeightPlane, imagePlane, verticalImagePlane].filter(item => item?.visible);
            hidden.forEach(item => { item.visible = false; });
            scene.add(bed);
            try {
                draw();
            } finally {
                scene.remove(bed);
                hidden.forEach(item => { item.visible = true; });
            }
            return true;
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
