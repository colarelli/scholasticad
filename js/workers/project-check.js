'use strict';

// Looks at the whole work as a printer would: how many pieces come out, which ones almost
// join, and what can fail. Lengths are in millimetres and Y points up, as in the workspace.
// Needs print-check.js, which measures flat sections, and print-support.js, which looks for empty space.

const nearGap = 1;
// Measured on CuraEngine: two solids 0.02 mm apart come out joined, 0.05 mm apart do not.
const closedGap = .03;
// A narrower contact is only a line or a point, and the two pieces come apart.
const firmContact = .1;
const contactDepth = .005;
const sameLevel = .02;
const flatFace = .002;
const smallestVolume = 1e-6;
const smallestCut = 1e-3;
// Sections for each piece and for the whole work.
const sectionLimit = 60;
const sectionBudget = 1500;
// A part that sticks out more than this many times its width breaks easily.
const slender = 5;
// Equal measures can differ in the last digits after a rotation. Rounding them to one step
// keeps two touching faces in touch. The finer step is for tiny solids, the wider one for
// imported files with open seams.
const weldSteps = [2 ** -10, 2 ** -17, 2 ** -7];

// On the plane counts the nozzle: slicers can drop what is narrower than a pass, and a slender
// part needs two of them. A low line on a base holds with one, but in Bambu Studio it gets a full
// pass only from one and a half. Upwards counts the layer.
const printerLimits = nozzle => ({line: nozzle, detail: nozzle * 1.5, wall: nozzle * 2, layer: nozzle / 2});

const axes = [0, 1, 2];
const scaled = (vector, factor) => vector.map(value => value * factor);
const minus = (a, b) => a.map((value, axis) => value - b[axis]);
const dot = ([ax, ay, az], [bx, by, bz]) => ax * bx + ay * by + az * bz;
const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
const volumeOf = solid => solid.getProperties().volume;

function meshOf(solid) {
    const {vertProperties, triVerts} = solid.getMesh();
    return {positions: vertProperties, indices: triVerts};
}

function boxOf(solid) {
    const {min, max} = solid.boundingBox();
    return {min: [...min], max: [...max]};
}

const boxUnion = boxes => ({
    min: axes.map(axis => Math.min(...boxes.map(({min}) => min[axis]))),
    max: axes.map(axis => Math.max(...boxes.map(({max}) => max[axis])))
});

function boxesWithin(a, b, reach) {
    for (const axis of axes) {
        if (a.min[axis] - b.max[axis] > reach || b.min[axis] - a.max[axis] > reach) return false;
    }
    return true;
}

function joinMeshes(meshes) {
    if (meshes.length === 1) return meshes[0];
    const positions = new Float32Array(meshes.reduce((sum, mesh) => sum + mesh.positions.length, 0));
    const indices = new Uint32Array(meshes.reduce((sum, mesh) => sum + mesh.indices.length, 0));
    let vertex = 0, corner = 0;
    for (const mesh of meshes) {
        positions.set(mesh.positions, vertex * 3);
        mesh.indices.forEach((value, index) => { indices[corner + index] = value + vertex; });
        vertex += mesh.positions.length / 3;
        corner += mesh.indices.length;
    }
    return {positions, indices};
}

function weldedMesh({positions, indices}, step, id) {
    const known = new Map(), vertices = [], corners = new Uint32Array(positions.length / 3);
    for (let index = 0; index < corners.length; index++) {
        const x = Math.round(positions[index * 3] / step), y = Math.round(positions[index * 3 + 1] / step),
            z = Math.round(positions[index * 3 + 2] / step);
        const key = x + ',' + y + ',' + z;
        let corner = known.get(key);
        if (corner === undefined) {
            corner = known.size;
            known.set(key, corner);
            vertices.push(x * step, y * step, z * step);
        }
        corners[index] = corner;
    }
    const triangles = [];
    let volume = 0;
    for (let index = 0; index < indices.length; index += 3) {
        const a = corners[indices[index]], b = corners[indices[index + 1]], c = corners[indices[index + 2]];
        if (a === b || b === c || c === a) continue;
        triangles.push(a, b, c);
        const [i, j, k] = [a * 3, b * 3, c * 3];
        volume += vertices[i] * (vertices[j + 1] * vertices[k + 2] - vertices[j + 2] * vertices[k + 1]) +
            vertices[i + 1] * (vertices[j + 2] * vertices[k] - vertices[j] * vertices[k + 2]) +
            vertices[i + 2] * (vertices[j] * vertices[k + 1] - vertices[j + 1] * vertices[k]);
    }
    // Some imported files list every face from the inside.
    if (volume < 0) for (let index = 0; index < triangles.length; index += 3) {
        [triangles[index + 1], triangles[index + 2]] = [triangles[index + 2], triangles[index + 1]];
    }
    return {
        numProp: 3, vertProperties: Float32Array.from(vertices), triVerts: Uint32Array.from(triangles),
        runIndex: Uint32Array.of(0, triangles.length), runOriginalID: Uint32Array.of(id)
    };
}

// A flat face can skip a point in the middle of a straight side, like the sign “#” of most fonts, and leave a slit there.
// Letters can miss a whole triangle too, like many Bengali ones, but only on their two faces: it is safe to add it.
// Null when any other solid has an opening wider than a slit: then a face is missing.
function closedSlits(mesh, letters) {
    const {vertProperties: points, triVerts: corners} = mesh, total = points.length / 3;
    const open = new Map(), ways = new Map(), added = [];
    // Two faces share every side of a closed surface, once each way. The sides left over go around the openings.
    corners.forEach((from, index) => {
        const to = corners[index % 3 < 2 ? index + 1 : index - 2], side = from * total + to, back = to * total + from;
        const [key, times] = open.has(back) ? [back, open.get(back) - 1] : [side, (open.get(side) || 0) + 1];
        if (times) open.set(key, times);
        else open.delete(key);
    });
    for (const [side, times] of open) {
        const from = Math.floor(side / total), to = side % total;
        ways.set(to, [...ways.get(to) || [], ...Array(times).fill(from)]);
    }
    const edge = (from, to) => axes.map(axis => points[to * 3 + axis] - points[from * 3 + axis]);
    // Openings can share a corner. The way back along a slit is the sharpest turn.
    const wayOn = (before, corner) => {
        const straight = to => dot(edge(before, corner), edge(corner, to)) / Math.hypot(...edge(corner, to));
        return ways.get(corner).sort((a, b) => straight(b) - straight(a)).pop();
    };
    for (const [first, next] of ways) while (next.length) {
        const loop = [first];
        for (let corner = next.pop(); corner !== first; corner = wayOn(loop.at(-2), corner)) loop.push(corner);
        let area = 0, around = 0;
        loop.forEach((corner, index) => {
            const after = loop[(index + 1) % loop.length];
            area += Math.hypot(...cross(edge(first, corner), edge(first, after))) / 2;
            around += Math.hypot(...edge(corner, after));
            if (corner !== first && after !== first) added.push(first, corner, after);
        });
        if (!letters && area > around * around / 160) return null;
    }
    const triVerts = new Uint32Array(corners.length + added.length);
    triVerts.set(corners);
    triVerts.set(added, corners.length);
    return {...mesh, triVerts, runIndex: Uint32Array.of(0, triVerts.length)};
}

// The two flat faces of a text: where they look and how far they are along that direction.
// Null for any other shape, like a text that was tilted and then stretched.
function facesOf({positions, indices}) {
    const points = Array.from({length: positions.length / 3}, (_, corner) => axes.map(axis => positions[corner * 3 + axis]));
    for (let index = 0; index < indices.length; index += 3) {
        const [first, second, third] = [0, 1, 2].map(corner => points[indices[index + corner]]);
        const across = cross(minus(second, first), minus(third, first)), normal = scaled(across, 1 / Math.hypot(...across));
        const on = level => point => Math.abs(dot(point, normal) - level) < flatFace;
        const near = dot(first, normal), other = points.find(point => !on(near)(point));
        const far = other && dot(other, normal);
        if (!other || !points.every(point => on(near)(point) || on(far)(point))) continue;
        const opposite = first.map((value, axis) => value + normal[axis] * (far - near));
        return points.some(point => Math.hypot(...minus(point, opposite)) < flatFace) ?
            {normal, low: Math.min(near, far), high: Math.max(near, far)} : null;
    }
    return null;
}

// A letter can cross its own outline, like “&” in Roboto, and then it loses some parts when it joins another solid.
// Drawn again from its section it is the same letter, without crossings.
function redrawnText({Manifold}, solid, object, id, own) {
    const faces = facesOf(object);
    if (!faces) return solid;
    // The kernel cuts across Z, so the faces are turned upwards, and back.
    const {normal, low, high} = faces, [x, y, z] = normal.map(Math.abs);
    const beside = cross(normal, x <= y && x <= z ? [1, 0, 0] : y <= z ? [0, 1, 0] : [0, 0, 1]);
    const right = scaled(beside, 1 / Math.hypot(...beside)), up = cross(normal, right);
    const turned = own(solid.transform([...axes.flatMap(axis => [right[axis], up[axis], normal[axis], 0]), 0, 0, 0, 1]));
    // On a turned solid the last digits differ. A hair more on each face keeps every letter on its base.
    const drawn = own(own(own(turned.slice((low + high) / 2)).extrude(high - low + 2 * flatFace)).translate(0, 0, low - flatFace));
    const {vertProperties, triVerts} = own(drawn.transform([...right, 0, ...up, 0, ...normal, 0, 0, 0, 0, 1])).getMesh();
    return own(new Manifold({numProp: 3, vertProperties, triVerts, runIndex: Uint32Array.of(0, triVerts.length), runOriginalID: Uint32Array.of(id)}));
}

// Null when the surface is open and nobody can tell the inside from the outside.
function closedSolid(kernel, object, id, own) {
    const {Manifold, status} = kernel;
    for (const step of weldSteps) {
        const welded = weldedMesh(object, step, id);
        for (const repair of [mesh => mesh, closedSlits]) {
            const mesh = repair(welded, object.letters);
            if (!mesh?.triVerts.length) continue;
            let solid;
            try {
                solid = own(new Manifold(mesh));
            } catch {
                continue;
            }
            if (solid.status() !== status.NoError || volumeOf(solid) <= smallestVolume) continue;
            return object.letters ? redrawnText(kernel, solid, object, id, own) : solid;
        }
    }
    return null;
}

// Whether a cavity is inside a shell, and not only in the box around it. The middle of one face would tell, but a cut
// flush with a turned face can leave a wall as thin as nothing, and there nobody can tell: so three faces are asked.
function encloses(shell, cavity) {
    const {positions, indices} = meshOf(cavity), count = indices.length / 3;
    return withSections(own => [0, count >> 1, count - 1].some(face => {
        const corners = indices.subarray(face * 3, face * 3 + 3);
        const [x, y, z] = axes.map(axis => corners.reduce((sum, corner) => sum + positions[corner * 3 + axis], 0) / 3);
        // The kernel cuts across Z.
        return thinSectionRings(own(shell.slice(z))).filter(ring => insideRing([x, y], ring)).length % 2 === 1;
    }));
}

// Separate shells, with every inner cavity kept in the shell around it.
function shellsOf({Manifold}, solid, own) {
    const shells = solid.decompose().map(own).map(shell => ({solid: shell, volume: volumeOf(shell), box: boxOf(shell), cavities: []}));
    const outer = shells.filter(({volume}) => volume > smallestVolume);
    for (const cavity of shells.filter(({volume}) => volume < -smallestVolume)) {
        const around = outer.filter(({box}) => axes.every(axis => box.min[axis] <= cavity.box.min[axis] && box.max[axis] >= cavity.box.max[axis]))
            .sort((a, b) => a.volume - b.volume);
        // A frame that goes around the solid has the cavity in its box too.
        const owner = around.length > 1 && around.find(shell => encloses(shell.solid, cavity.solid)) || around[0];
        owner?.cavities.push(cavity.solid);
    }
    return outer.map(({solid: shell, box, cavities}) => ({
        solid: cavities.length ? own(Manifold.compose([shell, ...cavities])) : shell, box
    }));
}

// Where two pieces are closest. The way the distance changes when one of them moves gives the
// direction; then the piece moves until it just enters the other, and what they share is the contact.
function closestContact(a, b, gap, own) {
    // Two faces that touch can be some thousandths apart after a turn, and shorter steps would measure only the rounding.
    const apart = gap > contactDepth, probe = apart ? Math.min(gap / 5, .02) : .01;
    const change = axes.map(axis => [probe, -probe].map(step => {
        const moved = own(b.translate(...axes.map(other => other === axis ? step : 0)));
        return (a.minGap(moved, nearGap * 2) - gap) / probe;
    }));
    let direction = change.map(([more, less]) => (more - less) / 2);
    const length = Math.hypot(...direction);
    if (length > (apart ? .9 : .2)) {
        direction = scaled(direction, 1 / length);
    } else {
        // Equally close on more sides: one of them is enough.
        const [axis, away] = axes.flatMap(axis => [[axis, -1, change[axis][0]], [axis, 1, change[axis][1]]])
            .sort((first, second) => first[2] - second[2])[0];
        direction = axes.map(other => other === axis ? away : 0);
    }
    const shared = own(a.intersect(own(b.translate(...scaled(direction, -gap - contactDepth)))));
    if (shared.isEmpty()) return {width: 0};
    const {min, max} = boxOf(shared);
    const longest = Math.max(...axes.map(axis => max[axis] - min[axis]));
    return {
        direction, width: volumeOf(shared) / (contactDepth * longest),
        point: axes.map(axis => (min[axis] + max[axis]) / 2 + direction[axis] * gap / 2)
    };
}

// The heights where a piece changes. Between two flat faces with upright walls one section tells
// everything. Slanted walls need more of them, down to one every two layers.
function slabsOf({positions, indices}, {min: [, bottom], max: [, top]}, layer, most) {
    const count = Math.max(1, Math.ceil((top - bottom) / layer - 1e-6));
    const leaning = new Int32Array(count + 1), faces = new Map(), waists = new Map();
    const cell = steps => Math.min(count - 1, Math.max(0, steps));
    const mark = (level, side) => waists.set(Math.round(level / sameLevel), waists.get(Math.round(level / sameLevel)) | side);
    for (let index = 0; index < indices.length; index += 3) {
        const a = indices[index] * 3, b = indices[index + 1] * 3, c = indices[index + 2] * 3, y = positions[a + 1];
        const ux = positions[b] - positions[a], uy = positions[b + 1] - y, uz = positions[b + 2] - positions[a + 2];
        const vx = positions[c] - positions[a], vy = positions[c + 1] - y, vz = positions[c + 2] - positions[a + 2];
        const up = uz * vx - ux * vz, size = Math.hypot(uy * vz - uz * vy, up, ux * vy - uy * vx);
        const low = y + Math.min(0, uy, vy), high = y + Math.max(0, uy, vy);
        if (high - low < flatFace) {
            const key = Math.round(y / sameLevel), face = faces.get(key) || {area: 0, sum: 0};
            face.area += size;
            face.sum += size * y;
            faces.set(key, face);
        } else if (Math.abs(up) > size * .01) {
            leaning[cell(Math.floor((low - bottom) / layer + 1e-6))]++;
            leaning[cell(Math.ceil((high - bottom) / layer - 1e-6) - 1) + 1]--;
            // Walls that lean inwards below a level and outwards above it leave a neck there.
            mark(up > 0 ? high : low, up > 0 ? 1 : 2);
        }
    }
    let total = 0;
    for (let index = 0; index < count; index++) {
        leaning[index] += index ? leaning[index - 1] : 0;
        if (leaning[index]) total++;
    }
    const leans = level => leaning[cell(Math.floor((level - bottom) / layer))] > 0;
    const levels = [...faces.values()].sort((first, second) => second.area - first.area).slice(0, most)
        .map(({area, sum}) => ({level: sum / area, step: true}));
    const apart = level => levels.every(face => Math.abs(face.level - level) >= layer);
    // The section of a neck falls on its narrowest point.
    const necks = [...waists].filter(([, sides]) => sides === 3).map(([key]) => key * sameLevel)
        .filter(level => level - bottom > layer && top - level > layer && apart(level));
    for (const level of necks.length > most / 4 ? [] : necks) {
        if (apart(level - layer / 2) && apart(level + layer / 2)) levels.push({level: level - layer / 2, step: false}, {level: level + layer / 2, step: false});
    }
    for (let index = 1; index < count; index++) {
        const level = bottom + index * layer;
        if (leaning[index - 1] > 0 !== leaning[index] > 0 && apart(level)) levels.push({level, step: false});
    }
    const edges = [{level: bottom, step: true}];
    for (const edge of [...levels, {level: top, step: true}].sort((first, second) => first.level - second.level)) {
        if (edge.level - edges.at(-1).level >= sameLevel) edges.push(edge);
    }
    const pitch = Math.max(2, total / most) * layer;
    return edges.slice(1).flatMap(({level: high, step}, index) => {
        const {level: low} = edges[index];
        const slanted = leans((low + high) / 2), parts = slanted ? Math.ceil((high - low) / pitch - 1e-6) : 1;
        return Array.from({length: parts}, (_, part) => {
            const from = low + (high - low) * part / parts, to = low + (high - low) * (part + 1) / parts;
            // True where a flat face ends the slab. Elsewhere the walls go on.
            return {low: from, high: to, level: (from + to) / 2, slanted, step: part + 1 === parts && step};
        });
    });
}

// The part in the middle, when parts are sorted by width and each one has its weight.
function byWidth(parts, weight, share) {
    const sorted = [...parts].sort((a, b) => a.width - b.width), total = sorted.reduce((sum, part) => sum + weight(part), 0);
    let reached = 0;
    return sorted.find(part => (reached += weight(part)) >= total * share) || sorted.at(-1);
}

// Wider on every side. A small letter can come back from the kernel with a hole in it, so its own shape is added again.
const widened = (shape, reach, own) => own(own(shape.offset(reach, 'Square')).add(shape));

// Narrow parts of the sections, each one followed upwards as long as it goes on.
function narrowRuns({CrossSection}, slabs, narrow, limit, own) {
    const parts = narrow.flatMap((list, index) => list.map(part => {
        const shape = own(CrossSection.ofPolygons(thinSectionPolygons(part.rings), 'Positive'));
        return {...part, index, shape, bounds: shape.bounds()};
    }));
    // Leaning walls move aside from one section to the next.
    const shift = index => slabs[index].step ? 0 : Math.min(2, (slabs[index + 1].level - slabs[index].level) * 3);
    const wider = new Map();
    const shared = (section, {shape}, aside) => {
        const key = aside && wider.get(section)?.get(aside);
        const reach = !aside ? section : key || widened(section, aside, own);
        if (aside && !key) wider.set(section, new Map(wider.get(section)).set(aside, reach));
        return own(shape.intersect(reach)).area();
    };
    const rows = slabs.map(() => []);
    parts.forEach((part, position) => rows[part.index].push(position));
    const links = parts.flatMap((part, position) => (rows[part.index - 1] || []).filter(below => {
        const {bounds, shape, area} = parts[below], aside = shift(part.index - 1);
        const apart = [0, 1].some(axis => bounds.min[axis] - part.bounds.max[axis] > aside || part.bounds.min[axis] - bounds.max[axis] > aside);
        return !apart && shared(shape, part, aside) > Math.min(area, part.area) / 2;
    }).map(below => [position, below]));
    const runs = new Map();
    groupsOf(parts.length, links).forEach((id, position) => runs.set(id, [...runs.get(id) || [], parts[position]]));
    return [...runs.values()].map(members => {
        const first = members[0].index, last = members.at(-1).index;
        const tall = index => slabs[index].high - slabs[index].low;
        // What holds the run at one end: a flat face, walls that go on, or nothing.
        const heldBy = (index, edge, next, still) => {
            if (!slabs[next]) return next < 0 && slabs[0].based ? 'face' : null;
            const row = members.filter(part => part.index === index), aside = still ? 0 : shift(edge);
            const covered = row.reduce((sum, part) => sum + shared(slabs[next].section, part, aside), 0);
            return covered < row.reduce((sum, {area}) => sum + area, 0) / 2 ? null : slabs[edge].step ? 'face' : 'slope';
        };
        const main = new Map();
        for (const part of members) if (!(main.get(part.index)?.area >= part.area)) main.set(part.index, part);
        const ends = [heldBy(first, first - 1, first - 1), heldBy(last, last, last + 1)], sloping = ends.includes('slope');
        const span = slabs[last].high - slabs[first].low, core = byWidth(members, part => part.area * tall(part.index), .5);
        // True when the run stops and the wide body beside it goes on, like a notch in the outline of a standing letter.
        const passed = (index, next) => slabs[next] && members.some(part => {
            if (part.index !== index || !part.touched) return false;
            const beside = own(own(slabs[index].section.intersect(widened(part.shape, limit / 2, own))).subtract(part.shape));
            return own(beside.intersect(slabs[next].section)).area() > beside.area() / 2;
        });
        return {
            members, core, ends, span,
            ledge: () => !ends[0] && passed(first, first - 1) || !ends[1] && passed(last, last + 1),
            // True when what holds it is right under and right above it, and not only near.
            neck: () => !!heldBy(first, first - 1, first - 1, true) && !!heldBy(last, last, last + 1, true),
            // The tip of a needle has no width of its own.
            tapered: byWidth(main.values(), part => tall(part.index), .15).width < core.width / 2,
            // Where walls narrow little by little, the run starts as wide as the limit, somewhere in the slab.
            // The width of a whole letter is an average, and says nothing about its thinnest stroke.
            widest: sloping ? limit : core.touched || slabs[core.index].slanted ? Math.max(...members.map(({width}) => width)) : 0,
            height: span - (ends[0] === 'slope' ? tall(first) / 2 : 0) - (ends[1] === 'slope' ? tall(last) / 2 : 0),
            // How far it goes from the wide body beside it. The crossing of two strokes holds nothing.
            side: core.held >= core.area * slender ? core.length : Infinity
        };
    });
}

const holdsDisc = (section, width) => withSections(own => !reachableSection(section, width, own).isEmpty());

// Largest value below the minimum that still passes the test.
function passingWidth(minWidth, passes, steps = 8) {
    let low = 0, high = minWidth;
    for (let step = 0; step < steps; step++) {
        const middle = (low + high) / 2;
        if (passes(middle)) low = middle; else high = middle;
    }
    return low;
}

const strokesOnly = rests => (part, width) => !rests || !isJoint(part, width);

// Equal shapes, like the ticks of a ruler, have equal strokes: one answer is enough for all.
function sizesOf(shape) {
    const {min: [left, back], max: [right, front]} = shape.bounds();
    return [shape.area(), right - left, front - back, shape.numVert()].map(value => value.toFixed(3)).join();
}

// Letters that already pass are left out, so a long text takes little more than a short one.
function strokeWidth(section, minWidth, steps, counts = () => true) {
    return withSections(own => {
        let narrow = [...new Map(section.decompose().map(own).map(shape => [sizesOf(shape), shape])).values()];
        return passingWidth(minWidth, width => {
            const failing = narrow.filter(shape => checkSection(shape, width).some(part => counts(part, width)));
            if (failing.length) narrow = failing;
            return !failing.length;
        }, steps);
    });
}

function groupsOf(count, links) {
    const owner = Array.from({length: count}, (_, index) => index);
    const find = index => owner[index] === index ? index : owner[index] = find(owner[index]);
    for (const [a, b] of links) owner[find(a)] = find(b);
    return owner.map((_, index) => find(index));
}

// A sharp corner narrows down to nothing: half the limit leaves a smaller copy of it, while a
// stroke stays whole or goes away.
const isCorner = ({CrossSection}, section, {shape, area, touched, compact}, limit) => touched === 1 && !compact && withSections(own => {
    const around = own(section.intersect(widened(shape, limit, own)));
    const rest = checkSection(around, limit / 2).reduce((sum, {rings}) =>
        sum + own(own(CrossSection.ofPolygons(thinSectionPolygons(rings), 'Positive')).intersect(shape)).area(), 0);
    return rest > area * .05 && rest < area / 2;
});

// Where two strokes meet at a point, like the arm and the stem of a “K”. With a base below, each of them stands by itself.
const isJoint = ({touched, area}, width) => touched > 1 && area < width * width / 4;

// Strokes, walls and necks that the nozzle cannot draw, or draws too weak.
function weakRuns(kernel, turned, slabs, {line, detail, wall, layer}, own) {
    // What a wall would call short can be long enough for a line, like a letter on a front face.
    const all = slabs.map(({section}) => checkSection(section, wall, 2 * line)), found = [];
    if (!all.some(({length}) => length)) return found;
    const narrow = all.map(parts => parts.filter(({touched, length}) => touched !== 1 || length >= 2 * wall));
    const answers = new Map(), narrower = ({ends, core: {shape, index}}, width) => {
        const rests = ends.some(Boolean), key = [index, width, rests, sizesOf(shape)].join();
        if (!answers.has(key)) answers.set(key, narrowerThan(kernel, slabs[index].section, shape, width, strokesOnly(rests)));
        return answers.get(key);
    };
    // Not a stroke, but a sharp corner or the edge of a stroke that is almost wide enough.
    const rest = (run, limit) => run.core.length <= slender * limit && isCorner(kernel, slabs[run.core.index].section, run.core, limit) ||
        run.core.width < limit / 3 && !narrower(run, limit * .75);
    // Like a tick or a letter drawn on a base.
    const raised = ({ends: [below, above]}) => below === 'face' && !above;
    // On the side of a taller body a layer or two do not show.
    const hidden = run => run.span <= layer * 2.9 && run.ledge();
    const runs = narrowRuns(kernel, slabs, narrow, wall, own);
    for (const run of runs) {
        const enough = Math.min(run.ends.some(Boolean) ? run.height : Infinity, run.side) / slender;
        // Up to one pass the next rule tells.
        if (enough > Math.max(line, run.widest) && (enough >= wall || narrower(run, enough)) && !hidden(run) && !rest(run, wall)) found.push({...run, limit: wall, goal: wall});
    }
    // True when it is wider at the end that holds it, like the tip of a letter seen from the side.
    const narrows = ({members, ends}) => {
        const held = ends[0] ? members[0].index : members.at(-1).index, {low, high, slanted, section} = slabs[held];
        if (!slanted) return false;
        const [part] = members.filter(({index}) => index === held).sort((a, b) => b.area - a.area);
        const window = widened(part.shape, line, own), base = own(turned.slice(ends[0] ? low + (high - low) * .02 : high - (high - low) * .02));
        return own(base.intersect(window)).area() - own(section.intersect(window)).area() > part.area / 3;
    };
    const thinner = all.map((parts, index) => parts.length ? checkSection(slabs[index].section, line) : parts);
    for (const run of narrowRuns(kernel, slabs, thinner, line, own)) {
        const {core, span, height, ends, widest} = run;
        // Between two wide parts even one layer counts, unless wide parts beside it hold them
        // together. The tip of a cone narrows little by little, and only its very end is missing.
        const missing = ends.every(Boolean) ? span > layer * 2.9 || span > layer * .95 && !(core.touched && core.compact) && run.neck() :
            height > (ends.includes('slope') ? slender * widest : layer * .95) &&
            (!ends.some(Boolean) || height > slender * widest || !narrows(run)) && !hidden(run);
        // As wide as one pass, a tall stroke would still be too slender, and a low one uneven.
        const goal = height > slender * line && !isJoint(core, line) ? wall : raised(run) ? detail : line;
        if (missing && !rest(run, line)) found.push({...run, limit: line, goal});
    }
    // What is slender or narrower than a pass already is among the others.
    const known = ({core: {index, shape, area}}) => found.some(({members}) => members.some(part => part.index === index && own(part.shape.intersect(shape)).area() > area / 2));
    const fine = runs.filter(run => raised(run) && run.height > layer * .95 && !hidden(run) && !known(run) && narrower(run, detail) &&
        !(thinner[run.core.index].length && narrower(run, line)) && !rest(run, detail));
    return [...found, ...fine.map(run => ({...run, limit: detail, goal: detail, fine: true}))];
}

// Flat reliefs lower than a layer. Each one has upright walls, and the face under it goes on around it: a stroke
// or a block that ends a hair higher than the one beside it is not a relief.
function lowReliefs(turned, slabs, layer, own) {
    return slabs.flatMap(({section, low, high, step}, index) => {
        const under = slabs[index - 1], above = slabs[index + 1];
        if (!step || !under?.step || high - low > layer * .95) return [];
        const face = own(own(turned.slice(low - sameLevel)).subtract(section)), top = own(turned.slice(high - (high - low) / 10));
        const around = shape => widened(shape, layer, own);
        return section.decompose().map(own).map(shape => ({index, shape, area: shape.area(), bounds: shape.bounds()}))
            .filter(({shape, area}) => !(above && own(shape.intersect(above.section)).area() > area * .05) &&
                own(shape.intersect(under.section)).area() > area / 2 && area < under.section.area() * .9 &&
                own(shape.intersect(top)).area() > area * .9 && own(face.intersect(around(shape))).area() > (around(shape).area() - area) * .4)
            .map(part => ({height: high - low, members: [part]}));
    });
}

// A union keeps the texts it was made of, and each one has its own size.
function textAt({texts = []}, {min, max}) {
    const middle = min.map((value, axis) => (value + max[axis]) / 2), volume = box => axes.reduce((product, axis) => product * (box.max[axis] - box.min[axis]), 1);
    const inside = texts.map((box, text) => ({box, text}))
        .filter(({box}) => axes.every(axis => middle[axis] > box.min[axis] - .05 && middle[axis] < box.max[axis] + .05));
    return inside.sort((a, b) => volume(a.box) - volume(b.box))[0]?.text;
}

// What does not print well in one piece of the work, for each solid and each text.
function weakPlaces(kernel, piece, sources, objects, limits, most) {
    const {CrossSection} = kernel, {line, wall, layer} = limits;
    // The kernel cuts across Z, so everything is turned upright.
    const upright = solid => solid.rotate(90, 0, 0);
    return withSections(own => {
        const turned = own(upright(piece.solid));
        const slabs = slabsOf(piece.mesh, piece.box, layer, most).map(slab => ({...slab, section: own(turned.slice(slab.level))}));
        // What hangs in the air with a flat face below is meant to stand on something.
        slabs[0].based = piece.flying && !slabs[0].slanted;
        const solids = sources.map(source => ({...source, turned: own(upright(source.solid)), cuts: new Map()}));
        // A long text has many strokes on the same level.
        const cutOf = ({turned: solid, cuts}, index) => {
            if (!cuts.has(index)) cuts.set(index, own(solid.slice(slabs[index].level)));
            return cuts.get(index);
        };
        const ownerOf = ({shape, index, bounds}) => {
            const {level} = slabs[index];
            const [first, ...others] = solids.filter(({box: {min, max}}) => min[1] < level && max[1] > level &&
                min[0] < bounds.max[0] && max[0] > bounds.min[0] && min[2] < -bounds.min[1] && max[2] > -bounds.max[1]);
            if (!others.length) return first || solids[0];
            return [first, ...others].map(solid => [own(shape.intersect(cutOf(solid, index))).area(), solid]).sort((a, b) => b[0] - a[0])[0][1];
        };
        const boxesOf = members => boxUnion(members.map(({index, bounds: {min, max}}) => (
            {min: [min[0], slabs[index].low, -max[1]], max: [max[0], slabs[index].high, -min[1]]})));
        const meshOfAll = members => {
            const shapes = new Map();
            for (const {index, shape} of members) shapes.set(index, [...shapes.get(index) || [], shape]);
            return joinMeshes([...shapes].map(([index, list]) => {
                const {low, high} = slabs[index];
                return meshOf(own(own(own(own(CrossSection.union(list)).extrude(high - low)).translate(0, 0, low)).rotate(-90, 0, 0)));
            }));
        };
        // A stroke can be too short to count now, and count when its letter grows.
        const grownText = (runs, growth, {min, max}) => {
            const levels = runs.flatMap(({members}) => members.map(({index}) => index));
            const around = slabs.slice(Math.max(0, Math.min(...levels) - 1), Math.max(...levels) + 2);
            for (let turn = 0; turn < 3; turn++) {
                const grown = around.map(slab => ({...slab, section: own(slab.section.scale(growth))}));
                const left = weakRuns(kernel, own(turned.transform([growth, 0, 0, 0, 0, growth, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])), grown, limits, own).filter(({core: {bounds}}) => {
                    const [x, y] = [0, 1].map(axis => (bounds.min[axis] + bounds.max[axis]) / 2 / growth);
                    return x > min[0] && x < max[0] && -y > min[2] && -y < max[2];
                });
                if (!left.length) break;
                growth *= strokesOf(kernel, grown, left).growth || 1;
            }
            return growth;
        };
        const places = new Map();
        for (const run of [...weakRuns(kernel, turned, slabs, limits, own), ...lowReliefs(turned, slabs, layer, own)]) {
            const owner = ownerOf(run.core || run.members[0]), object = objects[owner.index], text = textAt(object, boxesOf(run.members));
            // One size fits a whole text. Elsewhere the ticks that come out uneven are not the parts that go missing.
            const apart = !!run.fine && !object.letters && text === undefined, key = [!run.core, owner.index, text, apart].join();
            if (!places.has(key)) places.set(key, {owner, text, apart, relief: !run.core, runs: []});
            places.get(key).runs.push(run);
        }
        return [...places.values()].map(({owner, text, apart, relief, runs}) => {
            const members = runs.flatMap(run => run.members);
            const place = {objects: [owner.index], text, apart, mesh: meshOfAll(members), box: boxesOf(members)};
            if (relief) return {type: 'shallow', ...place, height: Math.min(...runs.map(({height}) => height))};

            const {box: {min, max}} = owner, [{core: part}] = runs;
            const drawn = cutOf(owner, part.index);
            // A pin or a sheet, thin from bottom to top: only making it wider helps.
            const plain = !objects[owner.index].letters && drawn.numContour() === 1 && drawn.area() > own(drawn.hull()).area() * .95 &&
                part.area > drawn.area() * .8 && runs.some(({span}) => span > (max[1] - min[1]) * .9);
            const limit = Math.max(...runs.map(run => run.limit)), lost = runs.some(run => run.limit === line);
            if (plain) return {type: 'small', ...place, limit, lost, width: passingWidth(limit, width => holdsDisc(part.shape, width)) * printCheckTolerance};
            const strokes = strokesOf(kernel, slabs, runs), {letters, texts} = objects[owner.index];
            // Up to two passes there is room to spare, up to less there is none.
            if (strokes.growth && strokes.limit < wall && (letters || text !== undefined)) {
                strokes.growth = grownText(runs, strokes.growth, letters ? owner.box : texts[text]);
            }
            return {type: 'thin', ...place, ...strokes, lost, fine: runs.every(run => run.fine), rests: runs.every(({ends}) => ends.some(Boolean)), span: Math.max(max[0] - min[0], max[2] - min[2])};
        });
    });
}

// Keeps the narrow parts that lie on some shapes.
const partOf = ({CrossSection}, shapes) => ({rings, area}) => withSections(own =>
    own(own(CrossSection.ofPolygons(thinSectionPolygons(rings), 'Positive')).intersect(shapes)).area() > area / 4);

const narrowerThan = (kernel, section, shape, width, counts) => withSections(own => {
    const inside = partOf(kernel, shape);
    return checkSection(own(section.intersect(widened(shape, width * 1.5, own))), width).some(part => counts(part, width) && inside(part));
});

// How wide the strokes are and how much they have to grow, so that the notice goes away at the
// size it asks for.
function strokesOf(kernel, slabs, runs) {
    const levels = new Map(), sizes = [];
    for (const run of runs) {
        if (run.tapered) continue;
        const key = [run.core.index, run.goal, run.ends.some(Boolean)].join();
        levels.set(key, [...levels.get(key) || [], run]);
    }
    for (const group of levels.values()) withSections(own => {
        const [{goal: limit, ends, core: {index}}] = group, counts = strokesOnly(ends.some(Boolean));
        const shapes = own(kernel.CrossSection.union(group.map(({core}) => core.shape)));
        const around = own(slabs[index].section.intersect(widened(shapes, limit * 1.5, own)));
        const inside = partOf(kernel, shapes);
        const enough = strokeWidth(around, limit, 8, (part, width) => counts(part, width) && inside(part));
        if (enough > limit * .05) sizes.push({limit, enough: enough - 2 * weldSteps[0]});
    });
    if (!sizes.length) return {width: Math.min(...runs.map(({core}) => core.width)), limit: Math.max(...runs.map(({goal}) => goal))};
    const [{limit, enough}] = sizes.sort((a, b) => b.limit / b.enough - a.limit / a.enough);
    return {width: Math.min(...sizes.map(size => size.enough)) * printCheckTolerance, limit, growth: limit / enough};
}

// The pieces of one text or one solid go together: its remedy is one.
function mergedPlaces(places) {
    const merged = new Map();
    for (const place of places) {
        const key = [place.type, place.objects[0], place.text, place.apart].join(), known = merged.get(key);
        merged.set(key, !known ? place : {
            ...((place.growth || 0) > (known.growth || 0) ? place : known), lost: known.lost || place.lost, fine: known.fine && place.fine,
            width: Math.min(known.width, place.width), height: Math.min(known.height, place.height),
            mesh: joinMeshes([known.mesh, place.mesh]), box: boxUnion([known.box, place.box])
        });
    }
    return [...merged.values()];
}

// The smallest circle that holds the points: two or three of them are on it.
function smallestCircle(points) {
    const holds = ({x, z, radius}, [px, pz]) => Math.hypot(px - x, pz - z) <= radius + 1e-6;
    const through = ([ax, az], [bx, bz], [cx, cz]) => {
        const area = 2 * ((bx - ax) * (cz - az) - (cx - ax) * (bz - az));
        const first = (bx - ax) ** 2 + (bz - az) ** 2, second = (cx - ax) ** 2 + (cz - az) ** 2;
        const x = ((cz - az) * first - (bz - az) * second) / area, z = ((bx - ax) * second - (cx - ax) * first) / area;
        return {x: ax + x, z: az + z, radius: Math.hypot(x, z)};
    };
    let circle = {x: 0, z: 0, radius: -1};
    points.forEach(([ax, az], last) => {
        if (holds(circle, [ax, az])) return;
        circle = {x: ax, z: az, radius: 0};
        points.slice(0, last).forEach(([bx, bz], middle) => {
            if (holds(circle, [bx, bz])) return;
            circle = {x: (ax + bx) / 2, z: (az + bz) / 2, radius: Math.hypot(ax - bx, az - bz) / 2};
            for (const point of points.slice(0, middle)) if (!holds(circle, point)) circle = through([ax, az], [bx, bz], point);
        });
    });
    return circle;
}

// Gives the place of the bed around the work, or null when there is no room. The work can be
// turned, as a person would do in the slicer: a long ruler fits along the diagonal.
function roomOnBed(points, [width, , depth], round) {
    if (round) {
        const farthest = Array.from({length: 360}, (_, degree) => {
            const cos = Math.cos(degree * Math.PI / 180), sin = Math.sin(degree * Math.PI / 180);
            let best = 0, most = -Infinity;
            for (let index = 0; index < points.length; index += 3) {
                const along = points[index] * cos + points[index + 2] * sin;
                if (along > most) [best, most] = [index, along];
            }
            return [points[best], points[best + 2]];
        });
        if (farthest.every(([x, z]) => Math.hypot(x, z) <= width / 2 + sameLevel)) return {turn: 0, center: [0, 0]};
        const {x, z, radius} = smallestCircle(farthest);
        return radius <= width / 2 + sameLevel ? {turn: 0, center: [x, z]} : null;
    }
    for (const turn of [0, 90, ...Array.from({length: 180}, (_, degree) => degree)]) {
        const cos = Math.cos(turn * Math.PI / 180), sin = Math.sin(turn * Math.PI / 180);
        let left = Infinity, right = -Infinity, back = Infinity, front = -Infinity;
        for (let index = 0; index < points.length; index += 3) {
            const along = points[index] * cos - points[index + 2] * sin, across = points[index] * sin + points[index + 2] * cos;
            left = Math.min(left, along); right = Math.max(right, along);
            back = Math.min(back, across); front = Math.max(front, across);
        }
        if (right - left > width + sameLevel || front - back > depth + sameLevel) continue;
        // As close to the middle of the workplane as the work allows.
        const near = (low, high, size) => Math.min(Math.max(0, high - size / 2), low + size / 2);
        const along = near(left, right, width), across = near(back, front, depth);
        return {turn, center: [along * cos + across * sin, across * cos - along * sin]};
    }
    return null;
}

// Width, height and depth of the bed, in this order. A round bed is as wide as its diameter.
// Past the angle, counted from an upright wall, a face needs something under it.
function checkProject(kernel, objects, {nozzle, bed, round, angle}) {
    const {Manifold} = kernel, limits = printerLimits(nozzle), {layer} = limits;
    return withSections(own => {
        const notices = new Map();
        const report = (type, place) => notices.set(type, [...notices.get(type) || [], place]);
        const first = Manifold.reserveIDs(objects.length + 1);
        const solids = objects.map((object, index) => {
            const solid = closedSolid(kernel, object, first + index, own);
            if (!solid) report('unchecked', {objects: [index]});
            return solid && {index, solid, box: boxOf(solid)};
        }).filter(Boolean);
        const full = solids.filter(({index}) => !objects[index].hole);

        // Holes that cut the same solid go together: one union applies them all.
        const cuts = solids.filter(({index}) => objects[index].hole).map(hole => ({
            box: hole.box, objects: [hole.index, ...full.filter(({solid, box}) => boxesWithin(hole.box, box, 0) &&
                volumeOf(own(hole.solid.intersect(solid))) > smallestCut).map(({index}) => index)]
        }));
        cuts.filter(cut => cut.objects.length === 1).forEach(cut => report('loose', cut));
        const useful = cuts.filter(cut => cut.objects.length > 1);
        const shared = groupsOf(useful.length, useful.flatMap((cut, index) => useful.slice(0, index).flatMap((other, before) =>
            cut.objects.some(object => other.objects.includes(object)) ? [[index, before]] : [])));
        for (const group of new Set(shared)) {
            const together = useful.filter((_, index) => shared[index] === group);
            const members = [...new Set(together.flatMap(cut => cut.objects))];
            report('hole', {objects: members, holes: together.length, box: boxUnion(together.map(({box}) => box))});
        }
        if (!full.length) return {pieces: [], notices: listed(notices)};

        const work = own(Manifold.union(full.flatMap(({solid}) => shellsOf(kernel, solid, own).map(shell => shell.solid))));
        const pieces = shellsOf(kernel, work, own).map(({solid, box}) => {
            const {vertProperties, triVerts, runIndex, runOriginalID} = solid.getMesh(), sources = new Uint32Array(triVerts.length / 3);
            runOriginalID.forEach((id, run) => sources.fill(id - first, runIndex[run] / 3, runIndex[run + 1] / 3));
            return {solid, box, mesh: {positions: vertProperties, indices: triVerts}, sources, objects: [...new Set(sources)].sort((a, b) => a - b)};
        });

        // Letters and drawings leave small gaps on purpose, so only a true contact counts between
        // them. A union that leaves a gap, instead, looks like a single solid and is not.
        const letters = piece => piece.objects.every(index => objects[index].letters);
        const drawn = (a, b) => letters(a) && letters(b) ||
            a.objects.some(index => !objects[index].assembled && b.objects.includes(index));
        const contacts = [];
        pieces.forEach((a, index) => {
            for (let other = 0; other < index; other++) {
                const b = pieces[other], meant = drawn(a, b), reach = meant ? closedGap : nearGap;
                if (!boxesWithin(a.box, b.box, reach)) continue;
                const gap = a.solid.minGap(b.solid, reach);
                // Farther apart the kernel answers with the reach itself, in single precision.
                if (gap < Math.fround(reach)) contacts.push({between: [index, other], gap, meant, ...closestContact(a.solid, b.solid, gap, own)});
            }
        });
        const firm = ({gap, width}) => gap <= closedGap && width >= firmContact;
        const group = groupsOf(pieces.length, contacts.filter(firm).map(({between}) => between));
        const groups = [...new Set(group)].map(id => {
            const members = pieces.filter((_, index) => group[index] === id);
            return {id, members, box: boxUnion(members.map(({box}) => box)), mesh: joinMeshes(members.map(({mesh}) => mesh)),
                solids: members.map(({solid}) => solid), volume: members.reduce((sum, {solid}) => sum + volumeOf(solid), 0),
                objects: [...new Set(members.flatMap(piece => piece.objects))].sort((a, b) => a - b)};
        });

        // The lowest point rests on the printer. A solid that sinks under the plane is not cut:
        // it comes out whole and lifts everything else.
        const sunk = groups.filter(({box}) => box.min[1] < -layer / 2);
        const floor = sunk.length ? 0 : Math.min(...groups.map(({box}) => box.min[1]));
        // What neither rests there nor touches something that does is in the air.
        const chain = groupsOf(pieces.length, contacts.filter(({gap}) => gap <= closedGap).map(({between}) => between));
        const held = new Set(chain.filter((_, index) => pieces[index].box.min[1] - floor <= layer / 2));
        pieces.forEach((piece, index) => { piece.flying = !held.has(chain[index]); });
        const flying = groups.filter(({members: [piece]}) => piece.flying);

        const closest = new Map();
        for (const contact of contacts) {
            const ids = contact.between.map(index => group[index]).sort((a, b) => a - b);
            if (ids[0] === ids[1] || contact.meant) continue;
            const key = ids.join(), known = closest.get(key);
            if (!known || contact.gap < known.gap) closest.set(key, contact);
        }
        for (const {between, gap, direction, point} of [...closest.values()].sort((a, b) => a.gap - b.gap)) {
            // Of the two, the smaller piece is the one to move.
            const pair = between.map(index => groups.find(({id}) => id === group[index])).sort((a, b) => a.volume - b.volume);
            const [{objects: movable, mesh, box}] = pair;
            // In the air it matters more what is missing under a piece.
            if (gap > closedGap && pair.some(piece => flying.includes(piece))) continue;
            report(gap > closedGap ? 'near' : 'touch', {objects: movable, gap, direction, point, mesh, box});
        }
        const apart = new Map();
        for (const piece of flying) {
            const text = piece.objects.length > 1 ? undefined : textAt(objects[piece.objects[0]], piece.box), key = [...piece.objects, 'text', text].join();
            apart.set(key, [...apart.get(key) || [], {...piece, text}]);
        }
        for (const list of apart.values()) {
            const [{objects: members, text}] = list, box = boxUnion(list.map(piece => piece.box)), ids = list.map(({id}) => id);
            const others = groups.filter(({id}) => !ids.includes(id)).flatMap(piece => piece.members);
            const fall = fallOf(list.flatMap(piece => piece.members), others, box, floor);
            // A whole solid can go down. What hangs over a part of its own solid would take it along.
            const whole = !members.includes(fall.onto) &&
                groups.every(({objects: sources, members: [{flying: up}]}) => up || !sources.some(index => members.includes(index)));
            // It could also belong to a solid at its side.
            const [beside] = !whole ? [] : [...closest.values()].flatMap(({between, gap, direction}) => {
                const pair = between.map(index => groups.find(({id}) => id === group[index])), other = pair.find(piece => !flying.includes(piece));
                return other && pair.some(({id}) => ids.includes(id)) && gap > closedGap && Math.abs(direction[1]) < .7 ? [{gap, objects: other.objects}] : [];
            }).sort((a, b) => a.gap - b.gap);
            report(whole ? 'floating' : 'hanging', {
                objects: members, text, box, mesh: joinMeshes(list.map(({mesh}) => mesh)), beside, ...fall
            });
        }
        for (const piece of sunk) {
            const under = piece.solids.map(solid => own(solid.trimByPlane({x: 0, y: -1, z: 0}, 0))).filter(solid => !solid.isEmpty());
            report('below', {objects: piece.objects, depth: -piece.box.min[1], lifts: sunk.length < groups.length,
                mesh: joinMeshes(under.map(meshOf)), box: boxUnion(under.map(boxOf))});
        }
        const roomFor = list => roomOnBed(own(Manifold.hull(list)).getMesh().vertProperties, bed, round);
        const sizeOf = ({min, max}) => axes.map(axis => max[axis] - min[axis]);
        for (const {box, mesh, solids: list, objects: members} of groups) {
            const size = sizeOf(box);
            if (size[1] > bed[1] + sameLevel || !roomFor(list)) report('large', {objects: members, size, mesh, box});
            if (size[1] < layer - sameLevel / 2) report('low', {objects: members, height: size[1], mesh, box});
        }
        // Slicers put the whole file in the middle of the bed, so only its size matters.
        const box = boxUnion(groups.map(piece => piece.box)), room = roomFor(groups.flatMap(piece => piece.solids));
        if (!room && !notices.has('large')) report('spread', {objects: [], size: sizeOf(box), box});

        const most = Math.max(6, Math.min(sectionLimit, Math.floor(sectionBudget / pieces.length)));
        const weak = pieces.filter(({box: {min, max}}) => max[1] - min[1] >= layer - sameLevel / 2).flatMap(piece =>
            weakPlaces(kernel, piece, full.filter(({index}) => piece.objects.includes(index)), objects, limits, most));
        for (const {type, ...place} of mergedPlaces(weak)) report(type, place);
        const columns = {...columnsOf(facesFrom(pieces), box, closedGap, cellOf(box, supportLines, finestCell)), floor, layer};
        return {
            columns, supports: supportsOf(columns, angle),
            pieces: groups.map(({box: around, mesh, objects: sources}) => ({box: around, mesh, objects: sources})),
            size: sizeOf(box), bed: {...room || {turn: 0, center: [0, 2].map(axis => (box.min[axis] + box.max[axis]) / 2)}, floor, fits: !!room && !notices.has('large')},
            notices: listed(notices)
        };
    });
}

const noticeOrder = ['hole', 'floating', 'hanging', 'below', 'large', 'spread', 'near', 'touch', 'small', 'low', 'thin', 'shallow', 'loose', 'unchecked'];
// These come out wrong, or not at all. Everything else can be printed, and is only worth a look.
const alwaysWrong = ['hole', 'floating', 'hanging', 'large', 'low', 'shallow'];

// Strokes need a different remedy for each drawing, so every solid and every text has its own line.
function listed(notices) {
    const rows = noticeOrder.filter(type => notices.has(type)).flatMap(type => [true, false].flatMap(wrong => {
        const places = notices.get(type).filter(({lost, lifts}) => (alwaysWrong.includes(type) || !!lost || !!lifts) === wrong);
        return type === 'thin' ? places.map(place => ({type, wrong, places: [place]})) : places.length ? [{type, wrong, places}] : [];
    }));
    return rows.sort((a, b) => b.wrong - a.wrong);
}

// Narrowest stroke of the same text in different weights, to compare the sizes they need.
// The limit is far from the strokes, so the search is finer.
function compareStrokes(kernel, drawings, limit, rests) {
    return drawings.map(rings => withSections(own =>
        strokeWidth(own(kernel.CrossSection.ofPolygons(thinSectionPolygons(rings), 'NonZero')), limit, 12, strokesOnly(rests))));
}
