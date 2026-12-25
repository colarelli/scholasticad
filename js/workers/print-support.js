'use strict';

// Where a print starts in mid-air. A grid of upright lines crosses the work: every line knows the
// stretches of material it meets, and so how much empty space is under each of them.
// Lengths are in millimetres and Y points up. Angles start from an upright wall: 0 is a wall, 90 a ceiling.

const supportLines = 120000;
const finestCell = .2;
// Measured on Bambu Studio: a ledge of 0.8 mm holds by itself, one of 1 mm gets a support.
const ledgeReach = .9;
// Between two walls the plastic holds by itself for about one centimetre.
const bridgeReach = 10;
const smallestSupport = 1;
// Each one is followed both ways. Between two of them the length is never more than 3% wrong.
const bridgeWays = [[1, 0], [2, 1], [1, 1], [1, 2], [0, 1], [-1, 2], [-1, 1], [-2, 1]];

const cellOf = ({min, max}, lines, finest) => Math.max(finest, Math.sqrt((max[0] - min[0]) * (max[2] - min[2]) / lines));

// The stretches of material on every line, from the lowest: where they start and end, how much their
// lower face leans, and which solids the two ends belong to. Gaps up to “closed” do not count.
function columnsOf({positions, indices, sources}, {min: [left, , back], max: [right, , front]}, closed, cell) {
    const wide = Math.max(1, Math.ceil((right - left) / cell)), deep = Math.max(1, Math.ceil((front - back) / cell)), count = wide * deep;
    const lean = new Float32Array(indices.length / 3);
    // Two faces that share a side must find the same point on it, or a line could slip between them.
    const crossing = (a, b, z) => {
        const swap = positions[a + 2] > positions[b + 2] || positions[a + 2] === positions[b + 2] && positions[a] > positions[b];
        const low = swap ? b : a, high = swap ? a : b;
        return positions[low] + (positions[high] - positions[low]) * (z - positions[low + 2]) / (positions[high + 2] - positions[low + 2]);
    };
    const scan = visit => {
        for (let face = 0; face < lean.length; face++) {
            const a = indices[face * 3] * 3, b = indices[face * 3 + 1] * 3, c = indices[face * 3 + 2] * 3;
            const x = positions[a], y = positions[a + 1], z = positions[a + 2];
            const ux = positions[b] - x, uy = positions[b + 1] - y, uz = positions[b + 2] - z;
            const vx = positions[c] - x, vy = positions[c + 1] - y, vz = positions[c + 2] - z;
            const across = uy * vz - uz * vy, up = uz * vx - ux * vz, along = ux * vy - uy * vx;
            if (!up) continue;
            const low = y + Math.min(0, uy, vy), high = y + Math.max(0, uy, vy);
            lean[face] = Math.asin(Math.max(-1, -up / Math.hypot(across, up, along))) * 180 / Math.PI;
            const first = Math.max(0, Math.ceil((z + Math.min(0, uz, vz) - back) / cell - .5)), last = Math.min(deep - 1, Math.floor((z + Math.max(0, uz, vz) - back) / cell - .5));
            for (let row = first; row <= last; row++) {
                const level = back + (row + .5) * cell, sideA = positions[a + 2] <= level, sideB = positions[b + 2] <= level, sideC = positions[c + 2] <= level;
                if (sideA === sideB && sideB === sideC) continue;
                // Two of the three sides cross the row.
                const one = sideA !== sideB ? crossing(a, b, level) : crossing(b, c, level), two = sideA !== sideC ? crossing(a, c, level) : crossing(b, c, level);
                const from = Math.max(0, Math.ceil((Math.min(one, two) - left) / cell - .5)), to = Math.min(wide, Math.ceil((Math.max(one, two) - left) / cell - .5));
                for (let column = from; column < to; column++) {
                    const height = y - (across * (left + (column + .5) * cell - x) + along * (level - z)) / up;
                    visit(row * wide + column, Math.min(high, Math.max(low, height)), face);
                }
            }
        }
    };
    const met = new Uint32Array(count + 1);
    scan(line => { met[line + 1]++; });
    for (let line = 0; line < count; line++) met[line + 1] += met[line];
    const heights = new Float32Array(met[count]), faces = new Uint32Array(met[count]), next = met.slice();
    // Sorted while they come in. At the same height a lower face goes first, so two solids that touch are one stretch.
    scan((line, value, face) => {
        const height = Math.fround(value);
        let place = next[line]++;
        for (; place > met[line] && (heights[place - 1] > height || heights[place - 1] === height && lean[faces[place - 1]] < lean[face]); place--) {
            heights[place] = heights[place - 1];
            faces[place] = faces[place - 1];
        }
        heights[place] = height;
        faces[place] = face;
    });

    const start = new Uint32Array(count + 1), low = new Float32Array(heights.length), top = low.slice(), leans = low.slice();
    const under = new Uint32Array(heights.length), over = under.slice(), owner = face => sources ? sources[face] : 0;
    let total = 0;
    for (let line = 0; line < count; line++) {
        let inside = 0;
        for (let index = met[line]; index < met[line + 1]; index++) {
            const height = heights[index], face = faces[index];
            if (lean[face] > 0) {
                if (inside++ || total > start[line] && height - top[total - 1] <= closed) continue;
                low[total] = height;
                leans[total] = lean[face];
                under[total++] = owner(face);
            } else {
                inside--;
                if (total === start[line]) continue;
                top[total - 1] = height;
                over[total - 1] = owner(face);
            }
        }
        start[line + 1] = total;
    }
    return {wide, deep, cell, left, back, start, low: low.slice(0, total), top: top.slice(0, total), lean: leans.slice(0, total), under: under.slice(0, total), over: over.slice(0, total)};
}

// Every face with the solid it comes from.
function facesFrom(pieces) {
    const sources = new Uint32Array(pieces.reduce((sum, piece) => sum + piece.sources.length, 0));
    let face = 0;
    for (const piece of pieces) {
        sources.set(piece.sources, face);
        face += piece.sources.length;
    }
    return {...joinMeshes(pieces.map(({mesh}) => mesh)), sources};
}

// How far some pieces have to go down to rest on something, and on what: -1 is the bed.
function fallOf(pieces, others, box, floor) {
    const cell = cellOf(box, 20000, .05), own = columnsOf(facesFrom(pieces), box, 0, cell);
    const near = others.filter(other => [0, 2].every(axis => other.box.min[axis] < box.max[axis] && other.box.max[axis] > box.min[axis]));
    const below = columnsOf(facesFrom(near), box, 0, cell), lines = [], gaps = new Map();
    let flat = 0;
    for (let line = 0; line < own.wide * own.deep; line++) for (let index = own.start[line]; index < own.start[line + 1]; index++) {
        let other = below.start[line + 1] - 1;
        while (other >= below.start[line] && below.top[other] > own.low[index]) other--;
        const found = other >= below.start[line], level = found ? below.top[other] : floor, onto = found ? below.over[other] : -1;
        // Another part of the same piece is in between.
        if (index > own.start[line] && own.top[index - 1] >= level) continue;
        if (own.low[index] - box.min[1] < sameLevel) flat++;
        lines.push([line, level, own.low[index]]);
        if (!gaps.has(onto)) gaps.set(onto, []);
        gaps.get(onto).push(own.low[index] - level);
    }
    const most = box.min[1] - floor;
    if (!lines.length) return {drop: most, onto: -1, posts: Float32Array.of((box.min[0] + box.max[0]) / 2, (box.min[2] + box.max[2]) / 2, floor, box.min[1])};
    const [[onto, list]] = [...gaps].sort((a, b) => b[1].length - a[1].length);
    list.sort((a, b) => a - b);
    // A flat piece goes down to the face below, past the ticks on it. A round one only until it touches.
    const middle = onto >= 0 && flat > lines.length / 2;
    const pitch = Math.max(.4, (box.max[0] - box.min[0]) / 14, (box.max[2] - box.min[2]) / 14);
    return {drop: Math.min(most, list[middle ? Math.floor(list.length / 2) : 0]), onto, posts: postsOf(own, [...outerLines(own, lines), ...lines], pitch)};
}

// The lines closest to the outline, one for each side: under a wide piece the empty space shows only there.
function outerLines({wide}, lines) {
    const ways = Array.from({length: 16}, (_, index) => [Math.cos(index * Math.PI / 8), Math.sin(index * Math.PI / 8)]);
    const far = ways.map(() => -Infinity), outer = ways.map(() => lines[0]);
    for (const entry of lines) {
        const column = entry[0] % wide, row = Math.floor(entry[0] / wide);
        ways.forEach(([across, along], index) => {
            const reach = column * across + row * along;
            if (reach > far[index]) [far[index], outer[index]] = [reach, entry];
        });
    }
    return outer;
}

// The lower faces that nothing holds, once the parts that hold by themselves are left out: what
// leans less than the angle, short ledges and short bridges.
function supportsOf(columns, angle) {
    const {wide, deep, cell, start, low, top, lean, under, floor, layer} = columns, count = low.length, lines = new Uint32Array(count);
    for (let line = 0; line < wide * deep; line++) lines.fill(line, start[line], start[line + 1]);
    const leaning = Uint8Array.from(lean, (value, index) => value > angle + .5 && low[index] > floor + layer / 2 ? 1 : 0);
    const slope = cell / Math.tan(angle * Math.PI / 180);
    // The line beside this one, or -1 out of the grid.
    const beside = (line, across, along) => {
        const column = line % wide + across, row = Math.floor(line / wide) + along;
        return column < 0 || column >= wide || row < 0 || row >= deep ? -1 : row * wide + column;
    };
    // The same face on another line: its place, -1 where the face ends in the air, -2 where some material is just under it.
    const follow = (index, line, length) => {
        if (line < 0) return -1;
        const height = low[index], step = slope * length + layer / 2;
        let held = -1;
        for (let other = start[line]; other < start[line + 1] && low[other] <= height + step; other++) {
            if (leaning[other] && Math.abs(low[other] - height) <= step) return other;
            if (low[other] < height && top[other] >= height - layer / 2) held = -2;
        }
        return held;
    };
    const nearest = new Float32Array(count).fill(Infinity), bridged = new Uint8Array(count);
    for (const [across, along] of bridgeWays) {
        const length = Math.hypot(across, along);
        // One pass for each way: the next line is always already known.
        const [forward, backward] = [1, -1].map(way => {
            const far = new Float32Array(count).fill(Infinity);
            for (let step = 0; step < count; step++) {
                const index = way > 0 ? count - 1 - step : step;
                if (!leaning[index]) continue;
                const other = follow(index, beside(lines[index], across * way, along * way), length);
                if (other !== -1) far[index] = other === -2 ? length * cell / 2 : far[other] + length * cell;
                nearest[index] = Math.min(nearest[index], far[index]);
            }
            return far;
        });
        for (let index = 0; index < count; index++) if (forward[index] + backward[index] <= bridgeReach) bridged[index] = 1;
    }

    // Small remains, like the corner of a letter, do not need anything.
    const loose = leaning.map((value, index) => value && !bridged[index] && nearest[index] > ledgeReach ? 1 : 0), least = smallestSupport / cell ** 2;
    const held = [], owners = new Map(), sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let seed = 0; seed < count; seed++) {
        if (loose[seed] !== 1) continue;
        const area = [seed];
        loose[seed] = 2;
        for (let read = 0; read < area.length; read++) for (const [across, along] of sides) {
            const other = follow(area[read], beside(lines[area[read]], across, along), 1);
            if (other < 0 || loose[other] !== 1) continue;
            loose[other] = 2;
            area.push(other);
        }
        if (area.length < least) continue;
        for (const index of area) {
            held.push(index);
            owners.set(under[index], (owners.get(under[index]) || 0) + 1);
        }
    }
    const area = held.length * cell ** 2, pitch = Math.max(1.5, Math.sqrt(area / 1200));
    return {
        area, pitch, objects: [...owners].filter(([, cells]) => cells >= least).sort((a, b) => b[1] - a[1]).map(([source]) => source),
        posts: postsOf(columns, held.map(index => [lines[index], index > start[lines[index]] ? top[index - 1] : floor, low[index]]), pitch)
    };
}

// Some of the lines, at a regular distance. For each one: X, Z and its two ends.
function postsOf({wide, cell, left, back}, lines, pitch) {
    const taken = new Map(), posts = [], width = Math.ceil(wide * cell / pitch) + 3;
    for (const [line, from, to] of lines) {
        const x = left + (line % wide + .5) * cell, z = back + (Math.floor(line / wide) + .5) * cell;
        const place = Math.floor((x - left) / pitch) + 1 + (Math.floor((z - back) / pitch) + 1) * width;
        let near = false;
        for (let square = 0; square < 9 && !near; square++) {
            const others = taken.get(place + square % 3 - 1 + (Math.floor(square / 3) - 1) * width) || [];
            near = others.some(([otherX, otherZ, end]) => Math.hypot(otherX - x, otherZ - z) < pitch && Math.abs(end - to) < pitch);
        }
        if (near) continue;
        if (!taken.has(place)) taken.set(place, []);
        taken.get(place).push([x, z, to]);
        posts.push(x, z, from, to);
    }
    return Float32Array.from(posts);
}
