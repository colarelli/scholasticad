'use strict';

// Looks at the whole work as a printer would: how many pieces come out, which ones almost
// join, and what can fail. Lengths are in millimetres and Y points up, as in the workspace.
// Needs print-check.js, which measures flat sections.

const printLayer = .2;
const nearGap = 1;
// Measured on CuraEngine: two solids 0.02 mm apart come out joined, 0.05 mm apart do not.
const closedGap = .03;
// A narrower contact is only a line or a point, and the two pieces come apart.
const firmContact = .1;
const contactDepth = .005;
const sameLevel = .02;
const smallestVolume = 1e-6;
const smallestCut = 1e-3;
const partLimit = 60;
// Equal measures can differ in the last digits after a rotation. Rounding them to one step
// keeps two touching faces in touch. The finer step is for tiny solids, the wider one for
// imported files with open seams.
const weldSteps = [2 ** -10, 2 ** -17, 2 ** -7];

const axes = [0, 1, 2];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scaled = (vector, factor) => vector.map(value => value * factor);
const volumeOf = solid => solid.getProperties().volume;
const flat = (kernel, rings) => kernel.CrossSection.ofPolygons(thinSectionPolygons(rings), 'Positive');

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

// Null when the surface is open and nobody can tell the inside from the outside.
function closedSolid({Manifold, status}, object, id, own) {
    for (const step of weldSteps) {
        const mesh = weldedMesh(object, step, id);
        if (!mesh.triVerts.length) continue;
        let solid;
        try {
            solid = own(new Manifold(mesh));
        } catch {
            continue;
        }
        if (solid.status() === status.NoError && volumeOf(solid) > smallestVolume) return solid;
    }
    return null;
}

// Separate shells, with every inner cavity kept in the shell around it.
function shellsOf({Manifold}, solid, own) {
    const shells = solid.decompose().map(own).map(shell => ({solid: shell, volume: volumeOf(shell), box: boxOf(shell), cavities: []}));
    const outer = shells.filter(({volume}) => volume > smallestVolume);
    for (const cavity of shells.filter(({volume}) => volume < -smallestVolume)) {
        const [owner] = outer.filter(({box}) => axes.every(axis => box.min[axis] <= cavity.box.min[axis] && box.max[axis] >= cavity.box.max[axis]))
            .sort((a, b) => a.volume - b.volume);
        owner?.cavities.push(cavity.solid);
    }
    return outer.map(({solid: shell, box, cavities}) => ({
        solid: cavities.length ? own(Manifold.compose([shell, ...cavities])) : shell, box
    }));
}

// Where two pieces are closest. The way the distance changes when one of them moves gives the
// direction; then the piece moves until it just enters the other, and what they share is the contact.
function closestContact(a, b, gap, own) {
    const probe = gap > 0 ? Math.min(gap / 5, .02) : .01;
    const change = axes.map(axis => [probe, -probe].map(step => {
        const moved = own(b.translate(...axes.map(other => other === axis ? step : 0)));
        return (a.minGap(moved, nearGap * 2) - gap) / probe;
    }));
    let direction = change.map(([more, less]) => (more - less) / 2);
    const length = Math.hypot(...direction);
    if (length > (gap > 0 ? .9 : .2)) {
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

// A drawing raised to one height, like a text or a star, in whatever way it was turned: every
// corner lies on one of its two ends, and the walls between them run along the axis.
function extrusionOf({positions, indices}) {
    const normalOf = index => {
        const [a, b, c] = [indices[index] * 3, indices[index + 1] * 3, indices[index + 2] * 3];
        const u = [positions[b] - positions[a], positions[b + 1] - positions[a + 1], positions[b + 2] - positions[a + 2]];
        const v = [positions[c] - positions[a], positions[c + 1] - positions[a + 1], positions[c + 2] - positions[a + 2]];
        const normal = cross(u, v), size = Math.hypot(...normal);
        // Rounded corners turn a sliver around: it says nothing about the shape.
        return size < Math.max(Math.hypot(...u), Math.hypot(...v)) * sameLevel ? null : scaled(normal, 1 / size);
    };
    const endsAlong = ([x, y, z]) => {
        let first, second;
        for (let index = 0; index < positions.length; index += 3) {
            const level = positions[index] * x + positions[index + 1] * y + positions[index + 2] * z;
            if (first === undefined || Math.abs(level - first) < sameLevel) first ??= level;
            else if (second === undefined || Math.abs(level - second) < sameLevel) second ??= level;
            else return null;
        }
        return second === undefined ? null : {axis: [x, y, z], low: Math.min(first, second), high: Math.max(first, second)};
    };
    // The two ends hold at least a quarter of the triangles, so a sample always meets one.
    const samples = Math.min(indices.length / 3, 64);
    for (let sample = -1; sample < samples; sample++) {
        const axis = sample < 0 ? [0, 1, 0] : normalOf(Math.floor(sample * indices.length / 3 / samples) * 3);
        const ends = axis && endsAlong(axis);
        if (!ends) continue;
        let straight = true;
        for (let index = 0; straight && index < indices.length; index += 3) {
            const normal = normalOf(index), along = normal ? Math.abs(dot(normal, axis)) : 0;
            straight = along < .01 || along > .999;
        }
        if (straight) return ends;
    }
    return null;
}

// Turns the axis upright, because the kernel cuts sections across Z.
function framesOf(axis) {
    const side = Math.abs(axis[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    const u = cross(side, axis), first = scaled(u, 1 / Math.hypot(...u)), second = cross(axis, first);
    const rows = [first, second, axis];
    const matrix = columns => [...columns.flatMap(column => [...column, 0]), 0, 0, 0, 1];
    return {upright: matrix(axes.map(column => rows.map(row => row[column]))), back: matrix(rows)};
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

// Letters that already pass are left out, so a long text takes little more than a short one.
function strokeWidth(section, minWidth, steps) {
    return withSections(own => {
        let narrow = section.decompose().map(own);
        return passingWidth(minWidth, width => {
            const failing = narrow.filter(part => checkSection(part, width).length);
            if (failing.length) narrow = failing;
            return !failing.length;
        }, steps);
    });
}

// Thin from bottom to top, like a pin, a sheet standing on its edge or a vase with thin walls.
function thinSolid({solid, box}, minWidth, own, merged) {
    const {upright} = framesOf([0, 1, 0]);
    const turned = own(solid.transform(upright));
    let widest = 0;
    for (const part of [.5, .25, .75, .1, .9]) {
        const level = box.min[1] + (box.max[1] - box.min[1]) * part;
        const section = own(turned.slice(level));
        if (section.isEmpty()) continue;
        if (holdsDisc(section, minWidth) || merged(upright, [level], section, thinSectionRings(section))) return null;
        widest = Math.max(widest, passingWidth(minWidth, width => holdsDisc(section, width)));
    }
    return widest ? {type: 'small', width: widest * printCheckTolerance, mesh: meshOf(solid), box} : null;
}

// A drawing raised to one height is measured in its own plane, so every single stroke counts.
function thinStrokes(kernel, solid, {axis, low, high}, minWidth, own, merged) {
    const {upright, back} = framesOf(axis);
    const turned = own(solid.transform(upright));
    const section = own(turned.slice((low + high) / 2));
    const thin = checkSection(section, minWidth);
    if (!thin.length) return null;
    const rings = thin.flatMap(piece => piece.rings);
    if (merged(upright, [.15, .5, .85].map(part => low + (high - low) * part), section, rings)) return null;
    const strokes = own(own(own(own(flat(kernel, rings)).extrude(high - low)).translate(0, 0, low)).transform(back));
    const {min, max} = boxOf(turned);
    // The drawing passes with this minimum. The growth it needs must hold also after rounding its corners.
    const enough = strokeWidth(section, minWidth) - 2 * weldSteps[0];
    return {
        type: 'thin', count: thin.length, width: Math.min(...thin.map(piece => piece.width)), enough, stroke: enough * printCheckTolerance,
        span: Math.max(max[0] - min[0], max[1] - min[1]), mesh: meshOf(strokes), box: boxOf(strokes)
    };
}

function thinParts(kernel, {solid, box, extrusion}, minWidth, own, merged) {
    const height = box.max[1] - box.min[1];
    if (height < printLayer - sameLevel / 2) return {type: 'low', height, mesh: meshOf(solid), box};
    if (!extrusion) return thinSolid({solid, box}, minWidth, own, merged);
    // A slanted sheet shows its thickness along the plane of the printer.
    const {axis, low, high} = extrusion, across = (high - low) / Math.hypot(axis[0], axis[2]);
    const {upright} = framesOf(axis);
    const section = own(own(solid.transform(upright)).slice((low + high) / 2));
    const plain = section.numContour() === 1 && section.area() > own(section.hull()).area() * .95;
    return across < minWidth * printCheckTolerance || plain ? thinSolid({solid, box}, minWidth, own, merged) :
        thinStrokes(kernel, solid, extrusion, minWidth, own, merged);
}

// A thin part can lean on another solid and be thick enough together with it.
function mergedWithin(kernel, work, minWidth, own) {
    return (upright, levels, section, rings) => {
        const thin = own(flat(kernel, rings));
        const around = own(section.offset(minWidth * 1.5, 'Square'));
        const turned = own(work.transform(upright));
        return levels.every(level => {
            const still = checkSection(own(around.intersect(own(turned.slice(level)))), minWidth).flatMap(piece => piece.rings);
            return !still.length || own(own(flat(kernel, still)).intersect(thin)).area() < thin.area() / 4;
        });
    };
}

function groupsOf(count, links) {
    const owner = Array.from({length: count}, (_, index) => index);
    const find = index => owner[index] === index ? index : owner[index] = find(owner[index]);
    for (const [a, b] of links) owner[find(a)] = find(b);
    return owner.map((_, index) => find(index));
}

function checkProject(kernel, objects, {minWidth, bed}) {
    const {Manifold} = kernel;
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
        for (const item of full) item.shells = shellsOf(kernel, item.solid, own);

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

        const work = own(Manifold.union(full.flatMap(({shells}) => shells.map(({solid}) => solid))));
        const pieces = shellsOf(kernel, work, own).map(({solid, box}) => {
            const {vertProperties, triVerts, runIndex, runOriginalID} = solid.getMesh();
            const sources = [...runOriginalID].filter((_, run) => runIndex[run + 1] > runIndex[run]).map(id => id - first);
            return {solid, box, mesh: {positions: vertProperties, indices: triVerts}, objects: [...new Set(sources)]};
        });

        // Letters and drawings leave small gaps on purpose. A union that leaves one, instead,
        // looks like a single solid and is not.
        const letters = piece => piece.objects.every(index => objects[index].letters);
        const drawn = (a, b) => letters(a) && letters(b) ||
            a.objects.some(index => !objects[index].assembled && b.objects.includes(index));
        const contacts = [];
        pieces.forEach((a, index) => {
            for (let other = 0; other < index; other++) {
                const b = pieces[other];
                if (!boxesWithin(a.box, b.box, nearGap) || drawn(a, b)) continue;
                const gap = a.solid.minGap(b.solid, nearGap);
                if (gap < nearGap) contacts.push({between: [index, other], gap, ...closestContact(a.solid, b.solid, gap, own)});
            }
        });
        const firm = ({gap, width}) => gap <= closedGap && width >= firmContact;
        const group = groupsOf(pieces.length, contacts.filter(firm).map(({between}) => between));
        const groups = [...new Set(group)].map(id => {
            const members = pieces.filter((_, index) => group[index] === id);
            return {id, box: boxUnion(members.map(({box}) => box)), mesh: joinMeshes(members.map(({mesh}) => mesh)),
                solids: members.map(({solid}) => solid), volume: members.reduce((sum, {solid}) => sum + volumeOf(solid), 0),
                objects: [...new Set(members.flatMap(piece => piece.objects))]};
        });
        const linked = new Set(), closest = new Map();
        for (const contact of contacts) {
            const ids = contact.between.map(index => group[index]).sort((a, b) => a - b);
            if (ids[0] === ids[1]) continue;
            ids.forEach(id => linked.add(id));
            const key = ids.join(), known = closest.get(key);
            if (!known || contact.gap < known.gap) closest.set(key, contact);
        }
        for (const {between, gap, direction, point} of [...closest.values()].sort((a, b) => a.gap - b.gap)) {
            // Of the two, the smaller piece is the one to move.
            const [{objects: movable, mesh, box}] = between.map(index => groups.find(({id}) => id === group[index]))
                .sort((a, b) => a.volume - b.volume);
            report(gap > closedGap ? 'near' : 'touch', {objects: movable, gap, direction, point, mesh, box});
        }

        // The lowest point rests on the printer. A solid that sinks under the plane is not cut:
        // it comes out whole and lifts everything else.
        const sunk = groups.filter(({box}) => box.min[1] < -printLayer / 2);
        const floor = sunk.length ? 0 : Math.min(...groups.map(({box}) => box.min[1]));
        for (const piece of sunk) {
            const under = piece.solids.map(solid => own(solid.trimByPlane({x: 0, y: -1, z: 0}, 0))).filter(solid => !solid.isEmpty());
            report('below', {objects: piece.objects, depth: -piece.box.min[1], lifts: sunk.length < groups.length,
                mesh: joinMeshes(under.map(meshOf)), box: boxUnion(under.map(boxOf))});
        }
        for (const piece of groups) {
            const {box, mesh} = piece, size = axes.map(axis => box.max[axis] - box.min[axis]);
            const height = box.min[1] - floor;
            if (height > printLayer / 2 && !linked.has(piece.id)) report('floating', {objects: piece.objects, height, mesh, box});
            const fits = size[1] <= bed[1] + sameLevel && [[size[0], size[2]], [size[2], size[0]]]
                .some(([width, depth]) => width <= bed[0] + sameLevel && depth <= bed[2] + sameLevel);
            if (!fits) report('large', {objects: piece.objects, size, mesh, box});
            else if ([0, 2].some(axis => -box.min[axis] > bed[axis] / 2 + sameLevel || box.max[axis] > bed[axis] / 2 + sameLevel)) {
                report('outside', {objects: piece.objects, mesh, box});
            }
        }

        for (const {index, solid, box, shells} of full) {
            const beside = full.some(other => other.index !== index && boxesWithin(box, other.box, sameLevel));
            const merged = beside ? mergedWithin(kernel, work, minWidth, own) : () => false;
            const extrusion = extrusionOf(meshOf(solid));
            const parts = extrusion || shells.length === 1 || shells.length > partLimit ? [{solid, box, extrusion}] :
                shells.map(shell => ({...shell, extrusion: extrusionOf(meshOf(shell.solid))}));
            parts.map(part => thinParts(kernel, part, minWidth, own, merged)).filter(Boolean)
                .forEach(({type, ...place}) => report(type, {objects: [index], ...place}));
        }
        return {pieces: groups.map(({box, mesh, objects: sources}) => ({box, mesh, objects: sources})), notices: listed(notices)};
    });
}

const noticeOrder = ['hole', 'near', 'touch', 'floating', 'below', 'large', 'outside', 'small', 'low', 'thin', 'loose', 'unchecked'];

// Strokes need a different remedy for each drawing, so every solid has its own line.
function listed(notices) {
    return noticeOrder.filter(type => notices.has(type)).flatMap(type => {
        const places = notices.get(type);
        if (type !== 'thin') return [{type, places}];
        return [...new Set(places.map(({objects}) => objects[0]))].map(index => ({type, places: places.filter(({objects}) => objects[0] === index)}));
    });
}

// Narrowest stroke of the same text in different weights, to compare the sizes they need.
// The limit is far from the strokes, so the search is finer.
function compareStrokes(kernel, drawings, limit) {
    return drawings.map(rings => withSections(own =>
        strokeWidth(own(kernel.CrossSection.ofPolygons(thinSectionPolygons(rings), 'NonZero')), limit, 12)));
}
