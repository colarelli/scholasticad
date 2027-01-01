(function () {
    'use strict';

    // What Hi-Storia digs in a solid, all in one hole: rooms for boards and breadboards, and channels for the wires.
    // The recipe stays in userData.wiring. Millimetres, seen from outside the chosen side: x right, y up, from its centre.
    const Room = THREE.BoardRoom;
    const SCALE = 1e4; // Clipper works with whole numbers.
    const SLACK = 1; // How much wider and deeper than its wire a channel starts.
    const TOLERANCE = 0.01; // Farther than this from its recipe, the shape was changed.
    const BEYOND = 0.1; // How much further than its solid a hole goes where it comes out of it.
    const FINE = 0.005; // A corner of a contour this close to another one, or to the line between those beside it, is one too many.
    const limits = Object.freeze({
        at: {min: -2000, max: 2000}, turn: {min: -360, max: 360}, reach: {min: 1, max: 5000},
        wire: {min: 0.2, max: 20}, width: {min: 0.5, max: 50}, depth: {min: 0.5, max: 60}, points: {min: 2, max: 200}, pieces: 200
    });
    // Which way is right and which way is up, seen from outside: the same as on the cube of the CAD.
    const sides = Object.freeze({
        top: [[1, 0, 0], [0, 0, -1]], bottom: [[1, 0, 0], [0, 0, 1]], front: [[1, 0, 0], [0, 1, 0]],
        back: [[-1, 0, 0], [0, 1, 0]], left: [[0, 0, 1], [0, 1, 0]], right: [[0, 0, -1], [0, 1, 0]]
    });

    const copy = value => JSON.parse(JSON.stringify(value));
    const inside = (value, {min, max}) => Number.isFinite(value) && value >= min && value <= max;
    const isPoint = point => Array.isArray(point) && point.length === 2 && point.every(value => inside(value, limits.at));
    const apart = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);

    function board(model, at = [0, 0]) {
        return {kind: 'board', at, turn: 0, ...Room.recipe(model)};
    }

    // The same wire as the last channel, or one of a millimetre and a half.
    function channel(points, wire = {value: 1.5, from: 'start'}) {
        return {kind: 'channel', wire: {...wire}, width: wire.value + SLACK, depth: wire.value + SLACK, points, through: [false, false]};
    }

    // Null when the piece can be dug, otherwise the name of what does not fit.
    function pieceProblem(piece) {
        if (piece?.kind === 'board') return isPoint(piece.at) && inside(piece.turn, limits.turn) ? Room.problem(piece) : 'invalid';
        return piece?.kind === 'channel' && inside(piece.wire?.value, limits.wire) && ['yours', 'start'].includes(piece.wire.from) &&
            inside(piece.width, limits.width) && inside(piece.depth, limits.depth) &&
            Array.isArray(piece.points) && inside(piece.points.length, limits.points) && piece.points.every(isPoint) &&
            piece.points.every((point, index) => !index || apart(point, piece.points[index - 1]) > 1e-3) &&
            Array.isArray(piece.through) && piece.through.length === 2 && piece.through.every(end => typeof end === 'boolean') ? null : 'invalid';
    }

    // A copy of the recipe, or null when it is damaged or comes from a newer version.
    function read(value) {
        const {version, units, reach, cut, pieces, points, marks} = value || {}, numbers = (list, count) => Array.isArray(list) && list.length === count && list.every(Number.isFinite);
        return version === 1 && units === 'mm' && inside(reach, limits.reach) && Array.isArray(pieces) && inside(pieces.length, {min: 1, max: limits.pieces}) &&
            pieces.every(piece => pieceProblem(piece) === null) && Number.isInteger(points) && Array.isArray(marks) && marks.length === 4 &&
            marks.every(mark => numbers(mark, 4) && Number.isInteger(mark[0])) && (cut === null || numbers(cut?.up, 3) && Number.isFinite(cut.level)) ? copy(value) : null;
    }

    // From a room to the plan, and back.
    function turned({at: [left, low], turn}) {
        const angle = turn * Math.PI / 180;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)].map(value => turn % 90 ? value : Math.round(value));
        return {
            out: ([x, y]) => [left + x * cos - y * sin, low + x * sin + y * cos],
            back: ([x, y]) => [(x - left) * cos + (y - low) * sin, (y - low) * cos - (x - left) * sin]
        };
    }

    function toSegment([x, y], [ax, ay], [bx, by]) {
        const along = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
        return Math.hypot(ax + along * (bx - ax) - x, ay + along * (by - ay) - y);
    }

    // Whether a point of the plan is on a piece, or closer to it than the slack.
    function holds(piece, point, slack = 0) {
        if (piece.kind === 'channel') {
            return piece.points.some((end, index) => index && toSegment(point, piece.points[index - 1], end) <= Math.max(piece.width / 2, slack));
        }
        const [x, y] = turned(piece).back(point);
        return Room.outline(piece).areas.some(({ring: [[left, low], , [right, high]]}) => x >= left && x <= right && y >= low && y <= high);
    }

    // Where a channel goes back over the same line it ends, and another one starts from there.
    // Drawn whole, its outline would lose a stretch.
    function lines(points) {
        const list = [[points[0]]];
        points.slice(1).forEach(([x, y], index) => {
            const [bx, by] = points[index], [ax, ay] = points[index - 1] || [bx, by];
            const [ux, uy, vx, vy] = [bx - ax, by - ay, x - bx, y - by];
            if (index && (ux * vx + uy * vy) / Math.hypot(ux, uy) / Math.hypot(vx, vy) < -0.999) list.push([[bx, by]]);
            list[list.length - 1].push([x, y]);
        });
        return list;
    }

    // The contour of a channel: as wide at the corners as along the way, and round at its ends. A single point makes a disc.
    // It is drawn a little wider and then brought back: a wedge of material too thin to be printed, left where two stretches
    // part from each other, would make the union fail. So would sides of a few thousandths: the engine rounds more than that.
    function band(paths, width, attempt = 0) {
        const {JoinType: {jtRound}, EndType: {etOpenRound, etClosedPolygon}} = ClipperLib, wedge = 0.05;
        const offset = (from, ends, by) => {
            const tool = new ClipperLib.ClipperOffset(4, 0.02 * SCALE / (1 + 0.35 * attempt)), rings = new ClipperLib.Paths();
            tool.AddPaths(from, jtRound, ends);
            tool.Execute(rings, by * SCALE);
            return rings;
        };
        const lines = paths.map(path => path.map(([x, y]) => ({X: Math.round(x * SCALE), Y: Math.round(y * SCALE)})));
        const rings = offset(offset(lines, etOpenRound, width / 2 + wedge), etClosedPolygon, -wedge);
        return ClipperLib.Clipper.CleanPolygons(rings, FINE * SCALE).filter(ring => ring.length).map(ring => ring.map(({X, Y}) => [X / SCALE, Y / SCALE]));
    }

    // What a piece digs, seen in the plan: its areas with their depth, the centres of its pins, the holes that go through the solid.
    function outline(piece, attempt = 0) {
        if (piece.kind === 'channel') {
            const {points, width, depth, through} = piece;
            // A hole is just narrower than its channel, as in Magenta: with the same edge the two would meet in many points.
            const holes = [points[0], points[points.length - 1]].filter((_, end) => through[end]).map(point => band([[point]], width - 0.1, attempt));
            return {areas: [{rings: band(lines(points), width, attempt), depth}], pins: [], holes};
        }
        const {areas, pins} = Room.outline(piece), {out} = turned(piece);
        return {areas: areas.map(({ring, depth}) => ({rings: [ring.map(out)], depth})), pins: pins.map(out), holes: []};
    }

    // The closed shapes of each piece: js/workers/wiring.js joins them. Drawn all together, many plans could not be dug.
    // Where the union fails, a further attempt draws the plan a little differently: each piece a hundredth of a millimetre aside and up to two
    // deeper, on its own way, the curves with shorter sides, the pins thinner. Only moved, it would mostly fail again in the same point.
    // An outlet, and a piece with no floor under it, go a little further than they were drawn: level with the solid, a film could close them.
    function shapes({pieces, reach, floors}, attempt = 0) {
        return pieces.map((piece, index) => {
            const way = attempt * (index + 1), own = way ? [Math.sin(way), Math.cos(1.7 * way), 1 + Math.sin(2.3 * way)] : [0, 0, 0];
            const [right, up, down] = own.map(part => 0.01 * part), move = ([x, y]) => [x + right, y + up];
            const deeper = down + (floors?.[index] === 0 ? BEYOND : 0), {pins} = piece;
            if (piece.kind === 'channel') {
                const {areas, holes} = outline({...piece, points: piece.points.map(move), width: piece.width + right, depth: piece.depth + deeper}, attempt);
                return {areas, solids: areas.concat(holes.map(rings => ({rings, depth: reach})))};
            }
            const moved = {
                ...piece, at: move(piece.at), depth: {...piece.depth, value: piece.depth.value + deeper},
                pins: pins && {...pins, diameter: pins.diameter - 0.01 * attempt, post: pins.post - 0.01 * attempt},
                outlets: piece.outlets.map(outlet => ({...outlet, height: outlet.height + deeper, length: outlet.length + BEYOND}))
            };
            const {vertices, faces} = Room.shape(moved), {out} = turned(moved);
            return {
                areas: outline(moved).areas,
                solids: [{
                    positions: Float32Array.from(vertices.flatMap(({x, y, z}) => [...out([x, -z]), y])),
                    triVerts: Uint32Array.from(faces.flat())
                }]
            };
        });
    }

    // The joined pieces as a solid of the CAD, still in the plan.
    function geometry({positions, triVerts}) {
        const result = new THREE.ImportedGeometry();
        for (let i = 0; i < positions.length; i += 3) result.vertices.push(new THREE.Vector3(positions[i], positions[i + 2], -positions[i + 1]));
        for (let i = 0; i < triVerts.length; i += 3) result.faces.push(new THREE.Face3(triVerts[i], triVerts[i + 1], triVerts[i + 2]));
        THREE.BooleanGeometryUtils.splitFlatFaces(result);
        result.computeFaceNormals();
        return result;
    }

    const normalOf = (a, b, c) => b.clone().sub(a).cross(c.clone().sub(a));

    // Four points far from each other and not on a plane. The CAD forgets how much an imported solid was turned,
    // and another version of the engine could put its points in another order: these tell where the plan is.
    function marks({vertices}) {
        const chosen = [];
        const add = distance => chosen.push(vertices.reduce((best, point) => distance(point) > distance(best) ? point : best));
        add(({x}) => x);
        add(point => point.distanceTo(chosen[0]));
        add(point => normalOf(chosen[0], chosen[1], point).length());
        add(point => Math.abs(normalOf(...chosen).dot(point.clone().sub(chosen[0]))));
        return chosen.map(point => [vertices.indexOf(point), point.x, -point.z, point.y]);
    }

    // The recipe of a hole as the CAD keeps it. "cut" is the workplane, if the hole ends there.
    function recipe({pieces, reach, cut = null}, shape) {
        return {version: 1, units: 'mm', reach, cut, pieces: copy(pieces), points: shape.vertices.length, marks: marks(shape)};
    }

    // The hole of a plan, still in the plan, with its recipe and what it leaves of its solid, where the others dig too. The engine is the one of the unions.
    async function join(engine, {pieces, reach}, {move, solid, others = [], wall}, attempt = 0) {
        const shape = ({positions, triVerts}) => ({positions, triVerts});
        const ask = floors => engine.joinWiring({
            pieces: shapes({pieces, reach, floors}, attempt), base: solid && shape(solid), others: others.map(shape), wall, ground: ground(move)
        });
        let made = await ask();
        if (made.floors?.includes(0)) made = await ask(made.floors);
        const {cut, floors, walls} = made, hole = geometry(made);
        return {hole, wiring: recipe({pieces, reach, cut}, hole), floors, walls};
    }

    // Whether a hole that was just made is the one in the scene. A further attempt moves it by about a hundredth of a millimetre.
    function isSame(hole, shape, move) {
        return hole.vertices.length === shape.vertices.length &&
            hole.vertices.every((point, index) => point.clone().applyMatrix4(move).distanceTo(shape.vertices[index]) < 0.001);
    }

    // How the plan was moved and turned inside its solid. One that was stretched, mirrored or cut does not match.
    function place({points, marks}, {vertices}) {
        const plan = marks.map(([, x, y, z]) => new THREE.Vector3(x, z, -y)), real = marks.map(([index]) => vertices[index]);
        if (vertices.length !== points || !real.every(Boolean)) return {matches: false, move: null};
        const [from, to] = [plan, real].map(([a, b, c]) => {
            const right = b.clone().sub(a).normalize(), up = normalOf(a, b, c).normalize();
            return new THREE.Matrix4().makeBasis(right, up, right.clone().cross(up)).setPosition(a);
        });
        // Mirrored, the drawing no longer opens, but its place still serves the union.
        for (const hand of [1, -1]) {
            const move = to.clone().scale(new THREE.Vector3(1, hand, 1)).multiply(new THREE.Matrix4().getInverse(from));
            if (plan.every((point, index) => point.clone().applyMatrix4(move).distanceTo(real[index]) <= TOLERANCE)) return {matches: hand > 0, move};
        }
        return {matches: false, move: null};
    }

    // For a union the hole goes a little beyond its opening, and beyond the workplane if it ends there. The CAD moves an imported solid
    // by half of that before cutting it, and a turned one is off by a rounding: level with them, the hole would stay closed by a film.
    // Its corners stay where they are, and what is added has straight walls of its own: corners that move bend the thin triangles
    // beside them, and the more they move the more unions fail.
    function lengthen(shape, wiring) {
        const own = read(wiring), {move} = own ? place(own, shape) : {};
        if (!move) return;
        const back = new THREE.Matrix4().getInverse(move), points = shape.vertices.map(vertex => vertex.clone().applyMatrix4(back));
        const exits = [[new THREE.Vector3(0, 1, 0), 0]]; // Which way the hole goes on, and from where.
        if (own.cut) {
            const {up: [x, y, height], level} = own.cut;
            exits.push([new THREE.Vector3(-x, -height, y), -level]);
        }
        for (const [way, from] of exits) {
            const step = way.clone().multiplyScalar(BEYOND), turnedStep = way.clone().transformDirection(move).multiplyScalar(BEYOND), added = new Map();
            const beyond = index => {
                if (!added.has(index)) {
                    added.set(index, points.push(points[index].clone().add(step)) - 1);
                    shape.vertices.push(shape.vertices[index].clone().add(turnedStep));
                }
                return added.get(index);
            };
            // What lies flat there. The side of a pin that ends just before is a strip of a wall: it stays where it is.
            const ends = shape.faces.filter(({a, b, c}) => [a, b, c].every(index => points[index].dot(way) > from - TOLERANCE) &&
                Math.abs(normalOf(points[a], points[b], points[c]).normalize().dot(way)) > 0.9);
            const edges = ends.flatMap(({a, b, c}) => [[a, b], [b, c], [c, a]]), all = new Set(edges.map(String));
            for (const [a, b] of edges) if (!all.has(`${b},${a}`)) shape.faces.push(new THREE.Face3(a, b, beyond(b)), new THREE.Face3(a, beyond(b), beyond(a)));
            for (const face of ends) for (const corner of ['a', 'b', 'c']) face[corner] = beyond(face[corner]);
        }
    }

    function axesOf(side) {
        const [right, up] = sides[side].map(axis => new THREE.Vector3(...axis));
        return {right, up, out: right.clone().cross(up)};
    }

    // From the plan, with the opening level and the digging below it, to a side in the scene.
    function pose(side, centre) {
        const {right, up, out} = axesOf(side);
        return new THREE.Matrix4().makeBasis(right, out, up.negate()).setPosition(centre);
    }

    // The workplane as js/workers/wiring.js wants it: the way up in the plan, and the level.
    const ground = ({elements}) => ({up: [elements[1], -elements[9], elements[5]], level: -elements[13]});

    // The side that looks that way, or the closest one if the solid was tilted.
    function facing(way) {
        const faced = side => axesOf(side).out.dot(way);
        return Object.keys(sides).reduce((best, side) => faced(side) > faced(best) + 1e-6 ? side : best);
    }

    // The side where a plan lies, and those at its right, above it, at its left and below it.
    const sideOf = move => facing(new THREE.Vector3().setFromMatrixColumn(move, 1));
    const around = move => [[0, 1], [2, -1], [0, -1], [2, 1]].map(([column, sign]) =>
        facing(new THREE.Vector3().setFromMatrixColumn(move, column).multiplyScalar(sign)));

    // The corners of a solid in the scene and its triangles, which look outwards: in some files they look inwards, and the unions turn them.
    function surface(solid) {
        solid.updateWorldMatrix(true, false);
        const points = solid.geometry.vertices.map(point => point.clone().applyMatrix4(solid.matrixWorld));
        const triangles = solid.geometry.faces.map(({a, b, c}) => ({corners: [a, b, c], normal: normalOf(points[a], points[b], points[c])}));
        const centre = new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
        const volume = triangles.reduce((sum, {corners: [a], normal}) => sum + normal.dot(points[a]) - normal.dot(centre), 0);
        if (volume < 0) triangles.forEach(({corners, normal}) => { corners.reverse(); normal.negate(); });
        return {points, triangles};
    }

    // Where the plan opens on a side of a solid: on its widest flat face that looks that way, or else on the whole of it.
    // The level is the one of the farthest point: a face that leans a little would cover a part of the hole.
    function opening(solid, side) {
        const {out} = axesOf(side), {points, triangles} = surface(solid), faces = [];
        const flat = triangles.filter(({normal}) => normal.length() > 0 && normal.dot(out) > 0.9999 * normal.length()).map(({corners, normal}) => {
            const own = corners.map(index => points[index]), levels = own.map(point => point.dot(out));
            return {own, area: normal.length() / 2, low: Math.min(...levels), high: Math.max(...levels)};
        }).sort((a, b) => a.low - b.low);
        for (const {own, area, low, high} of flat) {
            const last = faces[faces.length - 1], face = last && low - last.high < 0.01 ? last : {area: 0, high, points: []};
            if (face !== last) faces.push(face);
            face.area += area;
            face.high = Math.max(face.high, high);
            face.points.push(...own);
        }
        const widest = faces.reduce((best, face) => face.area > best.area ? face : best, {area: 0, points}).points;
        const centre = new THREE.Box3().setFromPoints(widest).getCenter(new THREE.Vector3());
        return centre.addScaledVector(out, widest.reduce((high, point) => Math.max(high, point.dot(out)), -Infinity) - centre.dot(out));
    }

    // A solid of the scene as js/workers/wiring.js wants it, and its box, both in the plan.
    // "reach" is how deep a hole goes to come out on the other side.
    function seen(solid, move) {
        const back = new THREE.Matrix4().getInverse(move), {points, triangles} = surface(solid);
        const positions = new Float32Array(3 * points.length), triVerts = new Uint32Array(3 * triangles.length), box = new THREE.Box3();
        points.forEach((point, index) => {
            const {x, y, z} = point.applyMatrix4(back), place = new THREE.Vector3(x, -z, y);
            box.expandByPoint(place);
            place.toArray(positions, 3 * index);
        });
        triangles.forEach(({corners}, index) => triVerts.set(corners, 3 * index));
        return {positions, triVerts, box, reach: Math.max(1, 1 - box.min.z)};
    }

    THREE.WiringPlan = {
        limits, sides, floor: 1.2, board, channel, pieceProblem, read, outline, holds, shapes, recipe, join, isSame, place, lengthen, pose, sideOf, around, opening, seen
    };
})();
