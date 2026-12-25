'use strict';

// Shows the bed of the printer and marks the result of the print check. Nothing here enters the model.
(function() {
    // Red comes out wrong, yellow is worth a look, and blue is only a forecast.
    const markColors = {wrong: 0xd3302f, look: 0xffb300, support: 0x2f6fed};
    const markInk = 0x5c1a12;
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

    function createRing(point, mark) {
        const canvas = Object.assign(document.createElement('canvas'), {width: 128, height: 128});
        const paint = canvas.getContext('2d');
        for (const [width, color] of [[14, '#fff'], [8, '#' + new THREE.Color(mark).getHexString()]]) {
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
        discard(visual?.veil?.scene);
        discard(visual?.shade);
        visual = null;
    }

    function createLines(points, color, opacity = 1) {
        const geometry = new THREE.BufferGeometry();
        geometry.addAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({color, transparent: opacity < 1, opacity}));
    }

    // Four numbers for each post: X, Z and its two ends.
    const postList = posts => Array.from({length: posts.length / 4}, (_, index) => posts.slice(index * 4, index * 4 + 4));

    function createPosts(posts, width, color) {
        const positions = [], half = width / 2, corners = [[-half, -half], [-half, half], [half, half], [half, -half]];
        for (const [x, z, from, to] of postList(posts)) corners.forEach(([ax, az], corner) => {
            const [bx, bz] = corners[(corner + 1) % 4];
            const [a, b, c, d] = [[x + ax, from, z + az], [x + bx, from, z + bz], [x + bx, to, z + bz], [x + ax, to, z + az]];
            positions.push(...a, ...b, ...c, ...a, ...c, ...d);
        });
        return createSolid({positions: Float32Array.from(positions), indices: Uint32Array.from({length: positions.length / 3}, (_, index) => index)}, color);
    }

    // Shown through the solids as one faint layer, however many posts are one behind the other.
    function createShade(posts, width, color) {
        const {geometry, material} = createPosts(posts, width, color), scene = new THREE.Scene();
        material.dispose();
        scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({colorWrite: false})),
            new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({color, transparent: true, opacity: .25})));
        return scene;
    }

    // Sixteen sides from which to look across a direction, the closest to the current view first.
    function sidesAround(axis, current) {
        const along = vector(axis), upright = Math.abs(along.y) > .9;
        const first = new THREE.Vector3(upright ? 1 : 0, upright ? 0 : 1, 0).cross(along).normalize();
        const second = along.clone().cross(first);
        return Array.from({length: 16}, (_, index) => first.clone().multiplyScalar(Math.cos(index * Math.PI / 8))
            .addScaledVector(second, Math.sin(index * Math.PI / 8)))
            .filter(({y}) => y > -.1).sort((a, b) => b.dot(current) - a.dot(current));
    }

    const inSight = (point, side, solids) => !new THREE.Raycaster(vector(point), side).intersectObjects(solids).length;

    // A white veil over the scene, so that the marked part stands out whatever its colour is.
    function createVeil() {
        const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        scene.add(new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), new THREE.MeshBasicMaterial({transparent: true, opacity: .5, depthTest: false, depthWrite: false})));
        return {scene, camera};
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
        const room = createLines(Array.from(new THREE.EdgesGeometry(outline, 30).attributes.position.array), fits ? bedColors.room : markColors.wrong, .7);
        outline.dispose();
        room.position.y = height / 2;
        const size = createSize(text, width, depth, round);
        [createLines(lines.line, bedColors.line), createLines(lines.strong, bedColors.strong), size]
            .forEach((item, order) => { item.position.y = -.05 + order * .01; group.add(item); });
        group.add(createPlate(width, depth, round), room);
        return group;
    }

    function show({solids = [], labels = [], ring, color, veil, shade, valid}) {
        clear();
        const scene = new THREE.Scene(), light = new THREE.DirectionalLight(0xffffff, .5);
        scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, .75), light, ...solids);
        const tags = labels.map(({text, point, color, wide}) => {
            const tag = window.ScholastiCADLessonOverlay.createLabel(text, vector(point), color, false, wide);
            // Above the ring, or on the right of the posts.
            if (wide) tag.center.set(ring ? .5 : -.1, ring ? -1.05 : .5);
            tag.userData.wide = wide;
            return tag;
        });
        const circle = ring ? createRing(vector(ring), color) : null;
        if (circle) scene.add(circle);
        if (tags.length) scene.add(...tags);
        visual = {scene, light, tags, circle, valid, shade, veil: veil && createVeil()};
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

        showPlace({mesh, wrong, point, posts, width, ring, text}, valid) {
            const color = wrong ? markColors.wrong : markColors.look;
            show({
                valid, color, veil: !!mesh, ring: ring && point, labels: text ? [{text, point, color: markInk, wide: true}] : [],
                solids: [...mesh ? [createSolid(mesh, color)] : [], ...posts ? [createPosts(posts, width, color)] : []]
            });
        },

        // Among the solids, as in a slicer, and faintly also through them.
        showSupports({posts, pitch}, valid) {
            show({valid, solids: [createPosts(posts, pitch / 2, markColors.support)], shade: createShade(posts, pitch / 2, markColors.support)});
        },

        // Looks under a piece in the air, almost level. The point is where to write the gap: at the middle of a
        // post as long as it, in front and on the right. Among the sides with nothing in the way, the closest to the current view.
        under(posts, gap, current, solids) {
            const list = postList(posts), views = sidesAround([0, 1, 0], current).map(side => {
                const off = ([x, z, from, to]) => Math.abs(to - from - gap) * 1000 - x * (side.z + side.x) - z * (side.z - side.x);
                const [x, z, from, to] = list.reduce((best, post) => off(post) < off(best) ? post : best);
                return {side: side.setY(.15).normalize(), point: [x, (from + to) / 2, z]};
            });
            return views.find(({side, point}) => inSight(point, side, solids)) || views[0];
        },

        around(posts) {
            const box = new THREE.Box3().setFromPoints(postList(posts).flatMap(([x, z, from, to]) => [vector([x, from, z]), vector([x, to, z])]));
            return {min: box.min.toArray(), max: box.max.toArray()};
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
            const sides = sidesAround(axis, current);
            return sides.find(side => inSight(point, side, solids)) || sides[0];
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
            const {clientWidth, clientHeight} = renderer.domElement, {scene, light, tags, circle, veil, shade} = visual;
            light.position.copy(camera.getWorldDirection(new THREE.Vector3())).negate();
            light.position.y += .4;
            window.ScholastiCADLessonOverlay.sizeLabels(tags, camera, Math.max(1, clientWidth), Math.max(1, clientHeight));
            for (const tag of tags) if (tag.userData.wide) tag.scale.set(tag.scale.x * 5.6, tag.scale.y * 1.4, 1);
            // The sprite shader cancels depth attenuation in perspective only.
            const size = ringPixels * 2 / (Math.max(1, clientHeight) * Math.abs(camera.projectionMatrix.elements[5]));
            circle?.scale.set(size, size, 1);
            // What is marked shows also through the solids in front of it. Supports stay among them.
            const autoClear = renderer.autoClear;
            renderer.autoClear = false;
            try {
                if (!shade) renderer.clearDepth();
                if (veil) renderer.render(veil.scene, veil.camera);
                renderer.render(scene, camera);
                if (shade) {
                    renderer.clearDepth();
                    renderer.render(shade, camera);
                }
            } finally {
                renderer.autoClear = autoClear;
            }
        }
    };
})();
