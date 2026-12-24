'use strict';

// Width check for a flat section that will be extruded and printed. A part is wide
// enough where a disc as large as the minimum width fits. Lengths share the unit of the
// section, so a caller can work in pixels or in millimetres.

const printCheckArc = 24;
const printCheckTolerance = .97;
const thickeningSteps = 6;
const thickeningPasses = 5;

function withSections(run) {
    const owned = [];
    const own = section => { owned.push(section); return section; };
    try {
        return run(own);
    } finally {
        owned.reverse().forEach(section => section.delete());
    }
}

const thinSectionRings = section => section.toPolygons().map(ring => ring.map(({x, y}) => [x, y]));
const thinSectionPolygons = rings => rings.map(ring => ring.map(([x, y]) => ({x, y})));

function measureRing(ring) {
    let area = 0, perimeter = 0, left = Infinity, right = -Infinity, low = Infinity, high = -Infinity;
    ring.forEach(([x, y], index) => {
        const [nextX, nextY] = ring[(index + 1) % ring.length];
        area += (x * nextY - nextX * y) / 2;
        perimeter += Math.hypot(nextX - x, nextY - y);
        left = Math.min(left, x); right = Math.max(right, x);
        low = Math.min(low, y); high = Math.max(high, y);
    });
    return {ring, area, perimeter, left, right, low, high, length: Math.hypot(right - left, high - low)};
}

function insideRing([x, y], ring) {
    let inside = false;
    ring.forEach(([ax, ay], index) => {
        const [bx, by] = ring[(index + 1) % ring.length];
        if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
    });
    return inside;
}

// Outer rings with their own holes, without creating one kernel object for each piece.
function sectionPieces(section) {
    const measured = thinSectionRings(section).map(measureRing);
    const pieces = measured.filter(({area}) => area > 0).map(outer => ({...outer, rings: [outer.ring]}));
    for (const hole of measured.filter(({area}) => area < 0)) {
        const [owner] = pieces.filter(piece => piece.left <= hole.left && piece.right >= hole.right &&
            piece.low <= hole.low && piece.high >= hole.high && insideRing(hole.ring[0], piece.ring))
            .sort((a, b) => a.length - b.length);
        if (!owner) continue;
        owner.rings.push(hole.ring);
        owner.area += hole.area;
        owner.perimeter += hole.perimeter;
    }
    return pieces;
}

// Short side of the rectangle with the same area and perimeter. On a long stroke, even a
// bent or closed one, it is close to the mean width.
function estimatedWidth({area, perimeter}) {
    const half = perimeter / 2;
    return (half - Math.sqrt(Math.max(0, half * half - 4 * area))) / 2;
}

// Tells which bodies a piece touches. Edges are stored by square cell, so the cost does
// not grow with the number of pieces multiplied by the number of bodies.
function bodyContacts(bodies, cell) {
    const cells = new Map();
    const near = cell * .02;
    const slot = value => Math.floor(value / cell);
    bodies.forEach((body, id) => {
        for (const ring of thinSectionRings(body)) ring.forEach(([ax, ay], index) => {
            const [bx, by] = ring[(index + 1) % ring.length];
            const edge = {ax, ay, dx: bx - ax, dy: by - ay, id};
            const steps = Math.max(1, Math.ceil(Math.hypot(edge.dx, edge.dy) / cell));
            const used = new Set();
            for (let step = 0; step < steps; step++) {
                const xs = [ax + edge.dx * step / steps, ax + edge.dx * (step + 1) / steps];
                const ys = [ay + edge.dy * step / steps, ay + edge.dy * (step + 1) / steps];
                for (let x = slot(Math.min(...xs) - near); x <= slot(Math.max(...xs) + near); x++)
                    for (let y = slot(Math.min(...ys) - near); y <= slot(Math.max(...ys) + near); y++) used.add(x + ',' + y);
            }
            for (const key of used) {
                if (!cells.has(key)) cells.set(key, []);
                cells.get(key).push(edge);
            }
        });
    });
    return rings => {
        const touched = new Set();
        for (const [x, y] of rings.flat()) {
            for (const {ax, ay, dx, dy, id} of cells.get(slot(x) + ',' + slot(y)) || []) {
                if (touched.has(id)) continue;
                const along = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
                if (Math.hypot(x - ax - along * dx, y - ay - along * dy) <= near) touched.add(id);
            }
        }
        return touched;
    };
}

// The excess covers the arcs, which are drawn as inscribed polygons. Shrinking a small, very
// smooth contour by more than its own radius turns it inside out instead of removing it, and
// a tiny dot would pass as wide. With fewer points on its curves the kernel removes it.
function reachableSection(section, minWidth, own, arc = printCheckArc) {
    const radius = minWidth * printCheckTolerance / 2;
    const excess = 1 + 2.4 * (1 - Math.cos(Math.PI / arc));
    const outline = own(section.simplify(minWidth * .01));
    return own(own(outline.offset(-radius, 'Round', 2, arc)).offset(radius * excess, 'Round', 2, arc));
}

// Sharp corners always leave a small rest beside the disc. Report a rest when it is long,
// when the whole part would vanish, or when it is the only link between two bodies.
// Dots and links are compact: every bit of them counts, however short.
// Sharp corners leave short rests beside a body: shorter than this, they are not parts.
function checkSection(section, minWidth, shortest = 2 * minWidth) {
    return withSections(own => {
        const reach = reachableSection(section, minWidth, own);
        const pieces = sectionPieces(own(section.subtract(reach)))
            .map(piece => ({...piece, width: estimatedWidth(piece)}))
            .filter(piece => piece.width > minWidth * .02);
        if (!pieces.length) return [];
        const bodies = reach.isEmpty() ? [] : reach.decompose();
        bodies.forEach(own);
        const contacts = bodyContacts(bodies, minWidth);
        return pieces.flatMap(({rings, area, width, length}) => {
            const touched = contacts(rings);
            const long = length >= 2 * minWidth;
            if (touched.size === 1 && length < shortest) return [];
            // How much wide material is beside the part, to know whether it can hold it.
            const held = [...touched].reduce((sum, id) => sum + bodies[id].area(), 0);
            return [{rings, area, width, length, held, touched: touched.size, compact: touched.size ? !long : length < minWidth}];
        });
    });
}

// Widen only what the check reports. Narrower bands grow more, so a stroke that is almost
// wide enough stays close to its drawing.
function widenOnce(kernel, section, minWidth) {
    const thin = checkSection(section, minWidth);
    if (!thin.length) return null;
    const {CrossSection} = kernel;
    const tolerance = minWidth * .035;
    return withSections(own => {
        const filled = pieces => own(CrossSection.ofPolygons(thinSectionPolygons(pieces.flatMap(piece => piece.rings)), 'Positive'));
        // Corners along a stroke leave short rests, which must not grow.
        const groups = [[thin.filter(({compact}) => !compact), (piece, limit) => piece.length >= limit],
            [thin.filter(({compact}) => compact), (piece, limit) => estimatedWidth(piece) > limit * .02]]
            .filter(([pieces]) => pieces.length).map(([pieces, counts]) => ({section: filled(pieces), counts}));
        // A disc only depends on what lies within its own size, so the rest can stay out.
        const around = own(own(filled(thin).offset(minWidth * 1.1, 'Square')).intersect(section));
        const additions = [];
        for (let step = 1; step <= thickeningSteps; step++) {
            const limit = minWidth * step / thickeningSteps;
            const growth = (minWidth - minWidth * (step - 1) / thickeningSteps) / 2 + tolerance;
            const reach = step < thickeningSteps && reachableSection(around, limit, own, 16);
            for (const group of groups) {
                let band = group.section;
                if (reach) {
                    const narrow = sectionPieces(own(band.subtract(reach))).filter(piece => group.counts(piece, limit));
                    if (!narrow.length) continue;
                    band = filled(narrow);
                }
                additions.push(own(band.offset(growth, 'Round', 2, printCheckArc)));
            }
        }
        // Only the added material is simplified: shapes that are already wide keep their points.
        const added = own(own(CrossSection.union(additions)).simplify(tolerance));
        return own(section.add(added)).simplify(minWidth * .002);
    });
}

// Wider strokes can meet and leave a new narrow link, and the frame can cut what has just
// grown, so the result is checked again. Returns null when the section is already wide enough.
function thickenSection(kernel, section, minWidth, frame) {
    let result = null;
    for (let pass = 0; pass < thickeningPasses; pass++) {
        let wider = widenOnce(kernel, result || section, minWidth);
        if (!wider) break;
        if (frame) {
            const grown = wider;
            wider = grown.intersect(frame);
            grown.delete();
        }
        result?.delete();
        result = wider;
    }
    return result;
}
