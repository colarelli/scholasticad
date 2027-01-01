(function () {
    'use strict';

    // The room that Hi-Storia digs for a board: the space around it, the pins that hold it and the outlets for its plugs.
    // Millimetres. The centre of the board is the origin, at the height of the opening: x right, y back, z up.
    const ROUND = 32; // Sides of a round post.
    const GAP = 0.4; // Least material beside a post or between two outlets. A post that only touches a wall makes the union fail.
    const LEDGE = 0.15; // What is left of a post around its pin.
    const LINE = 1e-6; // A point closer than this to a line lies on it.

    const sides = Object.freeze(['front', 'right', 'back', 'left']);
    // Who gave a measure: the maker of the board, the user, or nobody yet. In that case it is only a value to start from.
    const origins = ['maker', 'yours', 'start'];
    // The least and the greatest value of each measure. A hole keeps its distance from the edge of the board and from the others.
    const limits = Object.freeze({
        length: {min: 10, max: 200}, width: {min: 10, max: 200}, depth: {min: 3, max: 60}, clearance: {min: 0, max: 5},
        pins: {
            diameter: {min: 0.5, max: 5}, height: {min: 0.5, max: 10}, post: {min: 1, max: 12}, postHeight: {min: 0.2, max: 10},
            edge: 1, apart: 2, count: 12
        },
        outlets: {width: {min: 2, max: 80}, height: {min: 1, max: 60}, length: {min: 1, max: 100}, count: 12}
    });
    const maker = value => ({value, from: 'maker'});
    const start = value => ({value, from: 'start'});
    // Pins, clearance and outlet come from the trial block of Magenta. Holes are measured from the lower left corner.
    // Breadboards differ by about a millimetre from a brand to another: these are the sizes of a shop.
    const breadboard = (length, width, depth) => ({
        length: start(length), width: start(width), depth: start(depth), clearance: start(1), pins: null, outlets: []
    });
    const boards = Object.freeze({
        'nano-r4': {
            name: 'Nano R4',
            length: maker(43.18), width: maker(17.78), depth: start(9), clearance: start(1),
            pins: {
                from: 'start', diameter: 1.4, height: 1.7, post: 3, postHeight: 1.3,
                at: [[1.27, 1.27], [41.91, 1.27], [1.27, 16.51], [41.91, 16.51]]
            },
            outlets: [{from: 'start', side: 'right', centre: 8.89, width: 13, height: 8, length: 41}]
        },
        'breadboard-mini': breadboard(45.7, 35.6, 10),
        'breadboard-400': breadboard(84, 54.3, 9)
    });

    const copy = value => JSON.parse(JSON.stringify(value));
    const along = side => side === 'front' || side === 'back' ? 'length' : 'width';
    const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
    const inside = (value, {min, max}) => Number.isFinite(value) && value >= min && value <= max;

    function recipe(model) {
        const {name, ...measures} = boards[model];
        return {model, ...copy(measures)};
    }

    // Another board starts from the measures in view. Its maker is not the same, and its holes are not known.
    function other(from) {
        const next = {...copy(from), model: 'other', pins: null};
        for (const key of ['length', 'width']) {
            if (next[key].from === 'maker') next[key].from = 'start';
        }
        return next;
    }

    // Where the outlets of a side begin and end, from the lower left corner of the room.
    function spans({outlets, clearance}, side) {
        return outlets.filter(outlet => outlet.side === side).map(({centre, width, height, length}) => {
            const from = centre + clearance.value - width / 2;
            return {from, to: from + width, height, length};
        }).sort((a, b) => a.from - b.from);
    }

    // On a smaller board an outlet gets narrower, or moves as far as its side asks.
    function fitOutlets(next) {
        const slack = next.clearance.value - GAP;
        for (const outlet of next.outlets) {
            const size = next[along(outlet.side)].value, half = Math.min(outlet.width / 2, size / 2 + slack);
            outlet.width = 2 * half;
            outlet.centre = Math.max(half - slack, Math.min(size - half + slack, outlet.centre));
        }
        return next;
    }

    // Null when the recipe makes a room, otherwise the name of what does not fit.
    function problem(value) {
        if (!isObject(value) || typeof value.model !== 'string' || value.model.length > 40 || !Array.isArray(value.outlets) ||
            value.outlets.length > limits.outlets.count ||
            !['length', 'width', 'depth', 'clearance'].every(key => isObject(value[key]) &&
                inside(value[key].value, limits[key]) && origins.includes(value[key].from))) return 'invalid';
        const {pins, outlets} = value;
        if (!outlets.every(outlet => isObject(outlet) && origins.includes(outlet.from) && sides.includes(outlet.side) &&
            Number.isFinite(outlet.centre) && ['width', 'height', 'length'].every(key => inside(outlet[key], limits.outlets[key])))) {
            return 'invalid';
        }
        for (const side of sides) {
            const own = spans(value, side);
            const end = value[along(side)].value + 2 * value.clearance.value - GAP;
            // A value written on the limit may be off by a rounding of the computer.
            if (own.some(({from, to}) => from < GAP - 1e-9 || to > end + 1e-9)) return 'outletOutside';
            if (own.some(({from}, index) => index && from < own[index - 1].to + GAP - 1e-9)) return 'outletsTouch';
        }
        if (pins === null) return null;
        if (!isObject(pins) || !origins.includes(pins.from) || !Array.isArray(pins.at) ||
            !pins.at.length || pins.at.length > limits.pins.count ||
            !['diameter', 'height', 'post', 'postHeight'].every(key => inside(pins[key], limits.pins[key])) ||
            !pins.at.every(hole => Array.isArray(hole) && hole.length === 2 && hole.every(Number.isFinite))) return 'invalid';
        const {edge, apart} = limits.pins;
        const board = [value.length.value, value.width.value];
        if (pins.at.some(hole => hole.some((place, axis) => place < edge - 1e-9 || place > board[axis] - edge + 1e-9))) return 'pinOutside';
        if (pins.at.some((hole, index) => pins.at.slice(0, index).some(([x, y]) =>
            Math.hypot(hole[0] - x, hole[1] - y) < apart - 1e-9))) return 'pinsTouch';
        return null;
    }

    // One more pin, in the first free corner of the board or in the first free place. Null when there is none.
    function withPin(from) {
        const {length, width} = from;
        const next = copy(from);
        if (!next.pins) next.pins = {...copy(boards['nano-r4'].pins), at: []};
        const [right, back] = [length.value - 2.5, width.value - 2.5];
        const places = [[2.5, 2.5], [right, 2.5], [2.5, back], [right, back]];
        for (let y = 2.5; y <= back; y += 2.5) for (let x = 2.5; x <= right; x += 2.5) places.push([x, y]);
        const {at} = next.pins;
        return places.some(place => { next.pins.at = [...at, place]; return problem(next) === null; }) ? next : null;
    }

    function withoutPin(from, index) {
        const next = copy(from);
        next.pins.at.splice(index, 1);
        if (!next.pins.at.length) next.pins = null;
        return next;
    }

    // One more outlet, like the last one, in the middle of the first free side or in the first free place.
    function withOutlet(from) {
        const {width, height, length} = from.outlets[from.outlets.length - 1] || boards['nano-r4'].outlets[0];
        const sizes = ['right', 'left', 'front', 'back'].map(side => [side, from[along(side)].value]);
        const places = sizes.map(([side, size]) => [side, size, size / 2]);
        for (const [side, size] of sizes) for (let centre = 0; centre <= size; centre++) places.push([side, size, centre]);
        for (const [side, size, centre] of places) {
            const next = copy(from);
            next.outlets.push({from: 'start', side, centre, width: Math.min(width, size / 2), height, length});
            if (problem(next) === null) return next;
        }
        return null;
    }

    function withoutOutlet(from, index) {
        const next = copy(from);
        next.outlets.splice(index, 1);
        return next;
    }

    // What the user changed by hand is the user's own measure. Put back as it was, it is again of who gave it.
    function claim(next, before) {
        const mark = (own, old) => {
            if (own && old) own.from = JSON.stringify({...own, from: ''}) === JSON.stringify({...old, from: ''}) ? old.from : 'yours';
        };
        for (const key of ['length', 'width', 'depth', 'clearance', 'pins']) mark(next[key], before[key]);
        next.outlets.forEach((outlet, index) => mark(outlet, before.outlets[index]));
        return next;
    }

    const centres = ({pins, length, width}) => (pins ? pins.at : []).map(([x, y]) => [x - length.value / 2, y - width.value / 2]);

    // The room and its outlets seen from above, each with its depth, and the centres of the pins.
    function outline(own) {
        const [X, Y] = ['length', 'width'].map(key => own[key].value / 2 + own.clearance.value), depth = own.depth.value;
        const area = (left, low, right, high, depth) => ({ring: [[left, low], [right, low], [right, high], [left, high]], depth});
        const outlets = sides.flatMap(side => spans(own, side).map(({from, to, height, length}) => {
            const [a, b] = [from, to].map(value => value - (along(side) === 'length' ? X : Y));
            return area(...{front: [a, -Y - length, b, -Y], back: [a, Y, b, Y + length],
                right: [X, a, X + length, b], left: [-X - length, a, -X, b]}[side], Math.min(height, depth));
        }));
        return {areas: [area(-X, -Y, X, Y, depth), ...outlets], pins: centres(own)};
    }

    // The points and the triangles of the room, computed from the recipe alone, without unions.
    function shape(own) {
        const X = own.length.value / 2 + own.clearance.value;
        const Y = own.width.value / 2 + own.clearance.value;
        const bottom = -own.depth.value;
        const vertices = [];
        const faces = [];
        const known = new Map();

        function at([x, y], z) {
            const key = x + ',' + y + ',' + z;
            if (!known.has(key)) {
                known.set(key, vertices.length);
                vertices.push(new THREE.Vector3(x, z, -y));
            }
            return known.get(key);
        }

        // The point that lies on the side from a to b, away from its ends.
        function between(points, a, b) {
            const x = points[b][0] - points[a][0];
            const y = points[b][1] - points[a][1];
            const size = Math.hypot(x, y);
            return points.findIndex(point => {
                const right = point[0] - points[a][0];
                const back = point[1] - points[a][1];
                if (Math.abs(x * back - y * right) > LINE * size) return false;
                const forward = (right * x + back * y) / size;
                return forward > LINE && forward < size - LINE;
            });
        }

        function isFlat(p, q, r) {
            const longest = Math.max(Math.hypot(q[0] - p[0], q[1] - p[1]), Math.hypot(r[0] - q[0], r[1] - q[1]), Math.hypot(p[0] - r[0], p[1] - r[1]));
            return Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) <= LINE * longest;
        }

        // A flat face, looking up or down.
        function cap(contour, holes, z, up) {
            const points = contour.concat(...holes);
            const flat = list => list.map(([x, y]) => new THREE.Vector2(x, y));
            // Three.js makes a flat triangle with three points in a line, or skips the one in the middle.
            // That point splits the side it lies on, or the walls stay open there.
            const triangles = THREE.ShapeUtils.triangulateShape(flat(contour), holes.map(flat))
                .filter(triangle => !isFlat(...triangle.map(corner => points[corner])));
            for (let index = 0; index < triangles.length; index++) {
                for (let turn = 0; turn < 3; turn++) {
                    const [a, b, c] = [0, 1, 2].map(corner => triangles[index][(turn + corner) % 3]);
                    const middle = between(points, a, b);
                    if (middle < 0) continue;
                    triangles.splice(index, 1, [a, middle, c], [middle, b, c]);
                    turn = -1;
                }
            }
            for (const triangle of triangles) {
                const [p, q, r] = triangle.map(corner => points[corner]);
                const left = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0;
                const face = [p, q, r].map(point => at(point, z));
                faces.push(left === up ? face : face.reverse());
            }
        }

        // An upright face from p to q, with the empty space on its left. Each end lists the heights where other faces meet it.
        function wall(p, q, first, last = first) {
            for (let i = 0, j = 0; i < first.length - 1 || j < last.length - 1;) {
                if (j < last.length - 1 && (i === first.length - 1 || last[j + 1] <= first[i + 1])) {
                    faces.push([at(p, first[i]), at(q, last[j]), at(q, last[++j])]);
                } else {
                    faces.push([at(p, first[i]), at(q, last[j]), at(p, first[++i])]);
                }
            }
        }

        const opening = [];
        const foot = [];
        const walk = [
            ['front', [-X, -Y], [1, 0], [0, -1]], ['right', [X, -Y], [0, 1], [1, 0]],
            ['back', [X, Y], [-1, 0], [0, 1]], ['left', [-X, Y], [0, -1], [-1, 0]]
        ];
        for (const [side, corner, forward, out] of walk) {
            const point = (u, v) => [corner[0] + forward[0] * u + out[0] * v, corner[1] + forward[1] * u + out[1] * v];
            const size = 2 * (along(side) === 'length' ? X : Y);
            const back = side === 'back' || side === 'left';
            const mouths = spans(own, side).map(({from, to, ...rest}) => back ? {from: size - to, to: size - from, ...rest} : {from, to, ...rest});
            if (back) mouths.reverse();
            opening.push(corner);
            foot.push({point: corner, heights: [bottom, 0]});
            for (const {from, to, height, length} of mouths) {
                // An outlet cannot be deeper than the room.
                const low = Math.max(bottom, -height);
                const heights = low > bottom ? [bottom, low, 0] : [bottom, 0];
                const corners = [point(from, 0), point(from, length), point(to, length), point(to, 0)];
                opening.push(...corners);
                foot.push({point: corners[0], heights, mouth: true}, {point: corners[3], heights});
                if (low > bottom) wall(corners[0], corners[3], [bottom, low]);
                for (let index = 0; index < 3; index++) wall(corners[index], corners[index + 1], [low, 0]);
                cap(corners, [], low, false);
            }
        }
        foot.forEach(({point, heights, mouth}, index) => {
            const next = foot[(index + 1) % foot.length];
            if (!mouth) wall(point, next.point, heights, next.heights);
        });
        cap(opening, [], 0, true);

        const posts = [];
        const holes = centres(own);
        holes.forEach(([x, y], index) => {
            const {diameter, height, post, postHeight} = own.pins;
            const others = holes.filter((_, place) => place !== index).map(hole => (Math.hypot(hole[0] - x, hole[1] - y) - GAP) / 2);
            // A post gets narrower rather than touch a wall or another post, and stays under the opening.
            const wide = Math.min(post / 2, X - Math.abs(x) - GAP, Y - Math.abs(y) - GAP, ...others);
            const thin = Math.min(diameter / 2, wide - LEDGE);
            const shoulder = Math.min(bottom + postHeight, -2 * GAP);
            const tip = Math.min(shoulder + height, -GAP);
            const [ring, rod] = [wide, thin].map(radius => Array.from({length: ROUND}, (_, step) => {
                // Half a side on. With a corner at the start, in a Nano R4 a side of a post points straight at a corner of another: some unions fail.
                const angle = 2 * Math.PI * (step + 0.5) / ROUND;
                return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
            }));
            posts.push(ring);
            cap(ring, [rod], shoulder, false);
            cap(rod, [], tip, false);
            ring.forEach((point, step) => {
                const next = (step + 1) % ROUND;
                wall(ring[next], point, [bottom, shoulder]);
                wall(rod[next], rod[step], [shoulder, tip]);
            });
        });
        cap(foot.map(({point}) => point), posts, bottom, false);
        return {vertices, faces};
    }

    THREE.BoardRoom = {
        boards, limits, sides, along, recipe, other, problem, outline, shape, withPin, withoutPin, withOutlet, withoutOutlet, fitOutlets, claim
    };
})();
