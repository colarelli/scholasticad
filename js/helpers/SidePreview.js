(function () {
    'use strict';

    // The solid that Hi-Storia digs, in three dimensions beside the flat drawing: the side where one works stands out,
    // and what is dug is seen at once. Points are those of the plan: millimetres from the middle of the side, x right, y up, z out.
    const SHARP = Math.cos(THREE.Math.degToRad(28)); // From here on two faces make an edge, as in the CAD.
    const WELD = 1e3; // Points closer than a thousandth of a millimetre are the same one.
    const NEAR = 0.15; // The union may dig some hundredths of a millimetre aside, and an outlet goes a tenth further than it was drawn.
    const kinds = ['rest', 'side', 'board', 'channel'];
    const colors = {line: '#f8448f', ink: '#17313b', side: 0xe3d5f5, board: 0x3f8f9b, channel: 0xe67e22};
    const upright = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1); // From the plan to the axes of Three.js.
    const axis = new THREE.Vector3(0, 1, 0);

    // What the pieces dig, each area with the box around it.
    function zonesOf(pieces) {
        return pieces.flatMap(piece => {
            const {areas, holes} = THREE.WiringPlan.outline(piece);
            return [...areas, ...holes.map(rings => ({rings, depth: Infinity}))].map(({rings, depth}) => ({
                kind: kinds.indexOf(piece.kind), rings, depth,
                box: new THREE.Box2().setFromPoints(rings.flat().map(([x, y]) => new THREE.Vector2(x, y))).expandByScalar(NEAR)
            }));
        });
    }

    // Inside the contour of an area, or on it.
    function isOn({rings, box: {min, max}}, x, y) {
        if (x < min.x || x > max.x || y < min.y || y > max.y) return false;
        let inside = false;
        for (const ring of rings) {
            for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
                const [ax, ay] = ring[i], [bx, by] = ring[j], [dx, dy] = [bx - ax, by - ay];
                const along = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
                if (Math.hypot(ax + along * dx - x, ay + along * dy - y) < NEAR) return true;
                if (ay > y !== by > y && x < ax + (y - ay) * dx / dy) inside = !inside;
            }
        }
        return inside;
    }

    // The triangles of a solid, told apart by what they are, its edges and the border of the side.
    // The side is what is level with the plan and what goes on from there with no edge: a round one goes down all around.
    // "range" is how far up and down it goes, in the plan. Once the solid is dug, that tells what is left of it.
    function sort({positions, triVerts}, {zones = [], range} = {}) {
        const count = triVerts.length / 3, normals = new Float32Array(3 * count), heights = new Float32Array(count), kind = new Uint8Array(count), out = new Uint8Array(count);
        const [a, b, c, normal, middle] = Array.from({length: 5}, () => new THREE.Vector3());
        const corners = face => [a, b, c].forEach((corner, index) => corner.fromArray(positions, 3 * triVerts[3 * face + index]));
        for (let face = 0; face < count; face++) {
            corners(face);
            middle.copy(a).add(b).add(c).divideScalar(3);
            normal.subVectors(c, b).cross(a.sub(b)).normalize().toArray(normals, 3 * face);
            heights[face] = middle.z;
            out[face] = normal.z > Math.max(Math.abs(normal.x), Math.abs(normal.y)) - 1e-6;
            if (middle.z < NEAR) kind[face] = zones.find(zone => -middle.z < zone.depth + 2 * NEAR && isOn(zone, middle.x, middle.y))?.kind || 0;
        }

        // The triangle across each edge. Points in the same place are the same one.
        const places = new Map(), weld = Int32Array.from({length: positions.length / 3}, (_, index) => {
            const [x, y, z] = [0, 1, 2].map(part => Math.round(positions[3 * index + part] * WELD)), key = `${x},${y},${z}`;
            return places.get(key) ?? (places.set(key, index), index);
        });
        const open = new Map(), near = new Int32Array(3 * count).fill(-1), faceOf = corner => (corner - corner % 3) / 3, next = corner => corner % 3 === 2 ? corner - 2 : corner + 1;
        for (let corner = 0; corner < triVerts.length; corner++) {
            const from = weld[triVerts[corner]], to = weld[triVerts[next(corner)]], key = Math.min(from, to) * weld.length + Math.max(from, to), other = open.get(key);
            if (from === to) continue;
            if (other === undefined) open.set(key, corner);
            else [near[corner], near[other]] = [faceOf(other), faceOf(corner)];
        }
        const isSharp = (one, other) => [0, 1, 2].reduce((sum, part) => sum + normals[3 * one + part] * normals[3 * other + part], 0) <= SHARP;

        const isSide = face => range ? out[face] && heights[face] > range[0] - NEAR && heights[face] < range[1] + NEAR : Math.abs(heights[face]) < NEAR && normals[3 * face + 2] > 0.9999;
        const found = [], take = face => { kind[face] = 1; found.push(face); };
        for (let face = 0; face < count; face++) if (!kind[face] && isSide(face)) take(face);
        if (!range) {
            if (!found.length) for (let face = 0; face < count; face++) if (out[face]) take(face);
            for (let index = 0; index < found.length; index++) {
                for (let corner = 3 * found[index]; corner < 3 * found[index] + 3; corner++) {
                    const other = near[corner];
                    if (other >= 0 && !kind[other] && out[other] && !isSharp(found[index], other)) take(other);
                }
            }
            const levels = found.flatMap(face => [0, 1, 2].map(corner => positions[3 * triVerts[3 * face + corner] + 2]));
            range = [levels.reduce((low, level) => Math.min(low, level), 0), levels.reduce((high, level) => Math.max(high, level), 0)];
        }

        const edges = [], border = [];
        for (let corner = 0; corner < triVerts.length; corner++) {
            const face = faceOf(corner), other = near[corner];
            if (other < face) continue;
            const edge = kind[face] + kind[other] === 1 ? border : isSharp(face, other) ? edges : null; // One is the side, the other is outside it.
            if (edge) for (const point of [triVerts[corner], triVerts[next(corner)]]) edge.push(...positions.subarray(3 * point, 3 * point + 3));
        }

        const geometry = new THREE.BufferGeometry(), place = new Float32Array(9 * count), look = new Float32Array(9 * count);
        let filled = 0;
        kinds.forEach((_, index) => {
            const first = filled;
            for (let face = 0; face < count; face++) {
                if (kind[face] !== index) continue;
                corners(face);
                for (const point of [a, b, c]) {
                    point.toArray(place, filled);
                    look.set(normals.subarray(3 * face, 3 * face + 3), filled);
                    filled += 3;
                }
            }
            if (filled > first) geometry.addGroup(first / 3, (filled - first) / 3, index);
        });
        geometry.addAttribute('position', new THREE.BufferAttribute(place, 3));
        geometry.addAttribute('normal', new THREE.BufferAttribute(look, 3));
        return {geometry, edges, border, range};
    }

    // The triangles of a solid, or some of them.
    function partOf({positions}, corners) {
        const geometry = new THREE.BufferGeometry().addAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setIndex(new THREE.BufferAttribute(corners, 1));
        return geometry;
    }

    class SidePreview {
        // "pick" is told which side was clicked, and where in the plan. "name" gives the name of a side.
        constructor(host, {color, plane, name, pick}) {
            const view = new Preview3D({...plane, containerSelector: host.querySelector('div'), maxPlaneVisible: false, onRender: () => this.paint()});
            const canvas = host.querySelector('canvas'), render = view.render.bind(view);
            if (!view.init()) throw new Error('No room for the solid');
            view.stopRenderLoop();
            // Most of the light comes from who looks: every side can be read, and the colours stay those of the drawing.
            view.ambientLight.color.setScalar(0.6);
            view.directionalLights.forEach(light => { light.intensity = 0.15; });
            view.steadyLight.intensity = 0.4;
            // From below the workplane would hide the solid.
            view.render = () => {
                const {y} = view.camera.position;
                view.steadyLight.position.copy(view.camera.position);
                for (const plane of [view.gridHelper, view.backgroundPlane]) if (plane) plane.visible = y > 0;
                render();
            };
            const face = color => new THREE.MeshLambertMaterial({color, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1});
            const line = (color, linewidth) => Object.assign(
                new THREE.LineSegments2(new THREE.LineSegmentsGeometry(), new THREE.LineMaterial({color: new THREE.Color(color), linewidth, side: THREE.DoubleSide})), {visible: false});
            Object.assign(this, {
                host, view, canvas, name, pick, context: canvas.getContext('2d'), plan: new THREE.Group(), marks: [], pointer: null, hovered: null, caster: new THREE.Raycaster(),
                solid: new THREE.Mesh(new THREE.BufferGeometry(), [face(color), ...kinds.slice(1).map(kind => face(colors[kind]))]),
                edges: line(colors.ink, 1.5), border: line(colors.line, 4), events: new AbortController(),
                glow: new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
                    color: colors.line, transparent: true, opacity: 0.25, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
                }))
            });
            this.glow.visible = this.plan.matrixAutoUpdate = false;
            this.plan.add(this.solid, this.edges, this.border, this.glow);
            view.scene.add(this.plan);
            this.bind();
            this.observer = new ResizeObserver(() => this.resize());
            this.observer.observe(host);
            this.resize();
        }

        // ---- What is shown

        // Another side: "solid" is what WiringPlan.seen gives, before it is dug, and "sorted" the same told apart by sort.
        place(place, still) {
            const {move, solid, sorted, others} = place;
            this.hover(null);
            if (this.hollows) this.plan.remove(this.hollows);
            this.plan.add(this.hollows = place.hollows ||= hollowsOf(others));
            Object.assign(this, {move, outside: solid, whole: sorted, looks: null, moved: false});
            this.plan.matrix.copy(move).multiply(upright);
            this.plan.updateMatrixWorld(true);
            this.anchor = this.farCorner();
            this.show(null);
            this.turn(still);
        }

        // What is left of the solid once the pieces are dug, or the solid as it is. Without a solid, the hole by itself.
        show(dug, pieces) {
            const {geometry, edges, border} = dug ? sort(dug, {zones: zonesOf(pieces), range: this.whole?.range || [0, 0]}) :
                this.whole || {geometry: new THREE.BufferGeometry(), edges: [], border: []};
            this.solid.geometry.dispose();
            this.solid.geometry = geometry;
            this.solid.visible = !!(dug || this.whole);
            [[this.edges, edges], [this.border, border]].forEach(([line, points]) => {
                line.geometry.dispose();
                line.geometry = new THREE.LineSegmentsGeometry().setPositions(points);
                line.visible = points.length > 0;
            });
            if (dug && !this.outside && !this.moved) this.turn(true);
            else this.view.render();
        }

        // The pieces that are still to be dug, or that are chosen, and where the pointer is in the drawing.
        mark(marks, pointer) {
            Object.assign(this, {marks, pointer});
            this.paint();
        }

        // ---- From where it is seen

        // Right enough in front of a side to read it, and from a corner, so that two more are in view.
        way() {
            const [out, down] = [1, 2].map(column => new THREE.Vector3().setFromMatrixColumn(this.move, column)), level = Math.abs(out.y) < 0.7;
            const ahead = (level ? out.clone() : down.multiplyScalar(Math.sign(out.y))).setY(0).normalize();
            const [one, two] = [28, -28].map(turn => ahead.clone().applyAxisAngle(axis, THREE.Math.degToRad(turn)));
            const rise = THREE.Math.degToRad(level ? 24 : out.y > 0 ? 40 : -36);
            return (two.z > one.z + 1e-6 ? two : one).multiplyScalar(Math.cos(rise)).setY(Math.sin(rise));
        }

        // The corners of the solid, and the far end of the arrow.
        corners() {
            const {min, max} = this.box(), points = [min, max].flatMap(x => [min, max].flatMap(y => [min, max].map(z => new THREE.Vector3(x.x, y.y, z.z))));
            return points.map(point => point.applyMatrix4(this.plan.matrix));
        }

        box() {
            if (this.outside) return this.outside.box;
            const {geometry, visible} = this.solid;
            if (!visible) return new THREE.Box3(new THREE.Vector3(-30, -30, -10), new THREE.Vector3(30, 30, 0));
            geometry.computeBoundingBox();
            return geometry.boundingBox;
        }

        turn(still) {
            const {camera, controls} = this.view, way = this.way(), corners = this.corners(), target = new THREE.Box3().setFromPoints(corners).getCenter(new THREE.Vector3());
            const right = axis.clone().cross(way).normalize(), up = way.clone().cross(right), high = 0.8 * Math.tan(THREE.Math.degToRad(camera.fov / 2));
            const tip = new THREE.Vector3(...this.anchor, this.reach()).applyMatrix4(this.plan.matrix);
            const distance = Math.max(...[...corners, tip].map(corner => {
                const from = corner.sub(target);
                return from.dot(way) + Math.max(Math.abs(from.dot(right)) / high / camera.aspect, Math.abs(from.dot(up)) / high);
            }));
            const [from, to] = [camera.position.clone().sub(controls.target), way].map(offset => new THREE.Spherical().setFromVector3(offset));
            const start = controls.target.clone(), began = performance.now(), turned = Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
            const quick = still || matchMedia('(prefers-reduced-motion: reduce)').matches;
            const step = now => {
                const part = quick ? 1 : Math.max(0, Math.min(1, (now - began) / 500)), ease = part * part * (3 - 2 * part), between = (one, other) => one + (other - one) * ease;
                controls.target.lerpVectors(start, target, ease);
                camera.position.setFromSpherical(new THREE.Spherical(between(from.radius, distance), between(from.phi, to.phi), from.theta + turned * ease)).add(controls.target);
                controls.update();
                this.view.render();
                this.frame = part < 1 ? requestAnimationFrame(step) : null;
            };
            cancelAnimationFrame(this.frame);
            step(began);
        }

        resize() {
            const {clientWidth: width, clientHeight: height} = this.host, ratio = Math.min(window.devicePixelRatio || 1, 2);
            if (!width || !height) return;
            const first = !this.width;
            Object.assign(this, {width, height, ratio});
            Object.assign(this.canvas, {width: width * ratio, height: height * ratio});
            for (const line of [this.edges, this.border]) line.material.resolution.set(width, height);
            this.view.resizeCanvas();
            if (!first && this.move && !this.moved) this.turn(true);
        }

        // ---- Mouse, finger and pen

        bind() {
            const {signal} = this.events, listen = (type, handler) => this.host.addEventListener(type, handler, {signal});
            let start = null;
            const placeOf = ({clientX, clientY}) => {
                const {left, top} = this.host.getBoundingClientRect();
                return [clientX - left, clientY - top];
            };
            listen('pointerdown', event => {
                cancelAnimationFrame(this.frame);
                start = event.button === 0 ? placeOf(event) : null;
                this.hover(null);
            });
            listen('pointermove', event => {
                const at = placeOf(event);
                if (event.buttons) {
                    if (start && Math.hypot(at[0] - start[0], at[1] - start[1]) > 5) { start = null; this.moved = true; }
                } else if (event.pointerType !== 'touch') {
                    this.hover(this.under(at), at);
                }
            });
            listen('pointerup', event => {
                const found = start && this.under(placeOf(event));
                start = null;
                if (found) this.pick(found);
            });
            listen('pointerleave', () => this.hover(null));
            listen('wheel', () => { this.moved = true; });
        }

        // The side of the solid at a point of the view, and the place in the plan.
        under([x, y]) {
            const {ray} = this.caster;
            this.caster.setFromCamera(new THREE.Vector2(2 * x / this.width - 1, 1 - 2 * y / this.height), this.view.camera);
            const hit = this.hit(ray.applyMatrix4(new THREE.Matrix4().getInverse(this.plan.matrix)));
            return hit && {side: this.facing(hit.face.normal), point: [hit.point.x, hit.point.y]};
        }

        // Where a ray of the plan meets the solid before it is dug: inside a hole the walls look elsewhere.
        hit({origin, direction}) {
            if (!this.outside) return null;
            this.looks ||= new THREE.Mesh(partOf(this.outside, this.outside.triVerts));
            return new THREE.Raycaster(origin, direction).intersectObject(this.looks)[0] || null;
        }

        // The name of the side that looks as a normal of the plan does.
        facing(normal) {
            const way = normal.clone().transformDirection(this.plan.matrix);
            return THREE.WiringPlan.sideOf(new THREE.Matrix4().makeBasis(way, way, way));
        }

        // The side under the pointer lights up, if it is another one.
        hover(found, at) {
            const side = found && found.side !== this.facing(new THREE.Vector3(0, 0, 1)) ? found.side : null;
            this.host.style.cursor = found ? 'pointer' : '';
            if (!side && !this.hovered) return;
            const changed = side !== this.hovered?.side;
            this.hovered = side && {side, at};
            if (!changed) return this.paint();
            this.glow.visible = !!side;
            if (side) this.light(side);
            this.view.render();
        }

        // All that looks the same way as a side.
        light(side) {
            const {positions, triVerts} = this.outside, index = [], [a, b, c] = Array.from({length: 3}, () => new THREE.Vector3());
            const [right, up] = THREE.WiringPlan.sides[side].map(way => new THREE.Vector3(...way)), out = right.cross(up);
            for (let corner = 0; corner < triVerts.length; corner += 3) {
                [a, b, c].forEach((point, place) => point.fromArray(positions, 3 * triVerts[corner + place]));
                const {x, y, z} = b.sub(a).cross(c.sub(a)).transformDirection(this.plan.matrix);
                if (out.x * x + out.y * y + out.z * z > Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) - 1e-6) index.push(...triVerts.subarray(corner, corner + 3));
            }
            this.glow.geometry.dispose();
            this.glow.geometry = partOf(this.outside, Uint32Array.from(index));
        }

        // ---- What is written over it

        toView(point) {
            const {x, y} = point.clone().applyMatrix4(this.plan.matrix).project(this.view.camera);
            return [(x + 1) * this.width / 2, (1 - y) * this.height / 2];
        }

        // Where the arrow points: near the corner of the side that is farthest from the eye, away from what is being dug.
        // On a round side there is nothing there, and it points to the middle.
        farCorner() {
            if (!this.outside) return [0, 0];
            const {min, max} = this.outside.box, way = this.way(), corners = [0.12, 0.88].flatMap(x => [0.12, 0.88].map(y => [x, y].map((part, axis) => {
                const [low, high] = [min, max].map(point => point.getComponent(axis));
                return low + (high - low) * part;
            })));
            const far = ([x, y]) => new THREE.Vector3(x, y, 0).applyMatrix4(this.plan.matrix).dot(way);
            const isLevel = ([x, y]) => Math.abs(this.hit(new THREE.Ray(new THREE.Vector3(x, y, max.z + 1), new THREE.Vector3(0, 0, -1)))?.point.z) < NEAR;
            return corners.sort((a, b) => far(a) - far(b)).find(isLevel) || [0, 0];
        }

        // How long the arrow is that tells from where one digs.
        reach() {
            const size = this.box().getSize(new THREE.Vector3());
            return 0.3 * Math.max(size.x, size.y, size.z);
        }

        chip(words, [x, y], fill, ink) {
            const {context} = this;
            context.font = '700 14px Lato, sans-serif';
            const wide = context.measureText(words).width + 18, left = Math.max(4, Math.min(this.width - wide - 4, x - wide / 2)), top = Math.max(4, Math.min(this.height - 28, y - 12));
            context.beginPath();
            context.rect(left, top, wide, 24);
            context.fillStyle = fill;
            context.fill();
            context.strokeStyle = colors.line;
            context.lineWidth = 2;
            context.stroke();
            context.fillStyle = ink;
            context.textAlign = 'left';
            context.textBaseline = 'middle';
            context.fillText(words, left + 9, top + 12.5);
        }

        paint() {
            const {context, view, width, height, ratio, move} = this;
            if (!width || !move) return;
            context.setTransform(ratio, 0, 0, ratio, 0, 0);
            context.clearRect(0, 0, width, height);
            context.lineJoin = 'round';
            const out = new THREE.Vector3().setFromMatrixColumn(move, 1), faced = view.camera.position.clone().sub(new THREE.Vector3().setFromMatrixPosition(move)).dot(out) > 0;
            if (faced) for (const {rings, color, wide} of this.marks) {
                context.beginPath();
                for (const ring of rings) {
                    ring.forEach(([x, y], index) => context[index ? 'lineTo' : 'moveTo'](...this.toView(new THREE.Vector3(x, y, 0))));
                    context.closePath();
                }
                context.strokeStyle = color;
                context.lineWidth = wide;
                context.stroke();
            }

            // The arrow comes from outside and stops just before the side. From behind it is dashed, as a hidden line.
            const long = this.reach(), [tail, head] = [long, 0.1 * long].map(z => this.toView(new THREE.Vector3(...this.anchor, z)));
            const [dx, dy] = [head[0] - tail[0], head[1] - tail[1]], size = Math.hypot(dx, dy) || 1, [u, v] = [dx / size, dy / size];
            context.strokeStyle = context.fillStyle = colors.line;
            context.lineWidth = 4;
            context.setLineDash(faced ? [] : [6, 5]);
            context.beginPath();
            context.moveTo(...tail);
            context.lineTo(head[0] - 10 * u, head[1] - 10 * v);
            context.stroke();
            context.setLineDash([]);
            context.beginPath();
            context.moveTo(...head);
            context.lineTo(head[0] - 14 * u - 7 * v, head[1] - 14 * v + 7 * u);
            context.lineTo(head[0] - 14 * u + 7 * v, head[1] - 14 * v - 7 * u);
            context.fill();
            this.chip(this.name(this.facing(new THREE.Vector3(0, 0, 1))), tail, '#fff', colors.ink);

            if (this.pointer && faced) {
                context.beginPath();
                context.arc(...this.toView(new THREE.Vector3(...this.pointer, 0)), 5, 0, 2 * Math.PI);
                context.fillStyle = '#fff';
                context.fill();
                context.strokeStyle = colors.ink;
                context.lineWidth = 2;
                context.stroke();
            }
            if (this.hovered) this.chip(this.name(this.hovered.side), [this.hovered.at[0], this.hovered.at[1] - 24], colors.ink, '#fff');
        }

        dispose() {
            cancelAnimationFrame(this.frame);
            this.events.abort();
            this.observer.disconnect();
            for (const part of [this.solid, this.edges, this.border, this.glow]) {
                part.geometry.dispose();
                [].concat(part.material).forEach(material => material.dispose());
            }
            const {view} = this, renderer = view.getRenderer();
            view.getControls()?.dispose();
            view.dispose();
            renderer.forceContextLoss();
            this.host.querySelector('div').replaceChildren();
        }
    }

    // The holes that are already in the solid, dark as they are in the CAD.
    function hollowsOf(others, look) {
        const group = new THREE.Group(), own = {color: colors.ink, transparent: true, depthWrite: false, ...look};
        for (const hole of others) {
            const {geometry, edges, border} = hole.sorted ||= sort(hole), lines = new THREE.BufferGeometry();
            lines.addAttribute('position', new THREE.Float32BufferAttribute(edges.concat(border), 3));
            group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({...own, opacity: 0.25, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1})),
                new THREE.LineSegments(lines, new THREE.LineBasicMaterial({...own, opacity: 0.7})));
        }
        return group;
    }

    // In the flat drawing they are seen also where they are hidden inside the solid: a hole for the wires may have to reach them.
    function flatHollowsOf(others) {
        const group = hollowsOf(others, {depthTest: false});
        group.applyMatrix(upright);
        group.children.forEach(part => { part.renderOrder = 4; });
        return group;
    }

    // The flat drawing shows the same side in the same colour, whatever the colour of the solid is, with the grid in sight.
    function faceOf({geometry}) {
        const face = new THREE.Mesh(geometry, [, new THREE.MeshBasicMaterial({
            color: colors.side, transparent: true, opacity: 0.75, premultipliedAlpha: true, blending: THREE.NoBlending, depthWrite: false
        })]);
        face.applyMatrix(upright);
        face.renderOrder = 1;
        return face;
    }

    THREE.SidePreview = Object.assign(SidePreview, {zonesOf, sort, faceOf, flatHollowsOf});
})();
