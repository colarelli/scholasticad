'use strict';

// Hi-Storia: joins the pieces of a plan in one hole, and tells what they leave of the solid they are dug in.
// Here the plan lies at height 0 and the digging goes down, in millimetres. Needs print-check.js.
(() => {
    const SKIN = .01; // A section this far from a face does not lie on it.

    // How much material is left under the areas of a piece. Null when it is out of the solid, zero when it comes out below.
    function floorUnder(solid, taken, areas, CrossSection, own) {
        const bottom = solid.boundingBox().min[2], floors = [];
        for (const {rings, depth} of areas) {
            // What the piece takes away, seen from above. On a curved or slanted side it begins lower than the opening.
            const dug = own(own(taken.trimByPlane([0, 0, 1], -depth)).project());
            const over = own(own(new CrossSection(rings, 'Positive')).intersect(dug)), low = own(solid.slice(-depth - SKIN));
            if (over.isEmpty()) continue;
            if (!own(own(over.subtract(low)).offset(-.3, 'Square')).isEmpty()) return 0;
            // The edges do not count: where a piece goes out of a slanted side there is always less and less.
            const inner = [.6, .1].map(edge => own(own(over.intersect(low)).offset(-edge, 'Square'))).find(area => !area.isEmpty());
            if (!inner) continue;
            const height = 1 - depth - bottom, column = own(own(inner.extrude(height)).translate([0, 0, -depth - height]));
            floors.push(-depth - own(column.subtract(solid)).boundingBox().max[2]);
        }
        return floors.length ? Math.min(...floors) : null;
    }

    // Walls narrower than the limit beside a piece. Every piece is upright, so one section tells about all of them.
    function thinWalls(solid, hole, level, limit, CrossSection, own) {
        const dug = own(hole.slice(level)), around = own(dug.offset(.1, 'Round'));
        return checkSection(own(own(solid.slice(level)).subtract(dug)), limit).map(({rings}) => rings)
            .filter(rings => !own(own(new CrossSection(rings, 'Positive')).intersect(around)).isEmpty());
    }

    // What the other holes of the scene leave of a solid: two drawings on two sides of it can meet before anything is dug.
    function withoutOthers(solid, others, closed, own) {
        // An opening level with the solid could leave a film, which would count as material.
        const rest = others.reduce((rest, other) => {
            try {
                return own(rest.subtract(closed(other)));
            } catch (error) {
                return rest; // A hole with a defect.
            }
        }, own(solid.trimByPlane([0, 0, -1], SKIN)));
        return rest.isEmpty() ? solid : rest; // The engine stops on an empty solid.
    }

    // The CAD lifts what goes under the workplane, and the hole would lose its place: it ends there, unless its solid goes further down.
    // "cut" tells where, or null.
    function overGround(hole, {up, level}, base, own) {
        const lowest = positions => {
            let low = Infinity;
            for (let i = 0; i < positions.length; i += 3) low = Math.min(low, up[0] * positions[i] + up[1] * positions[i + 1] + up[2] * positions[i + 2]);
            return low;
        };
        const end = Math.min(level, base ? lowest(base.positions) : level) - 1e-5; // Or the rounding of a Float32 could leave it above.
        const left = lowest(hole.getMesh().vertProperties) < end && own(hole.trimByPlane(up, end));
        return left && !left.isEmpty() ? {left, cut: {up, level: end}} : {left: hole, cut: null};
    }

    function join({Manifold, Mesh, CrossSection}, {pieces, base, others = [], wall, ground}) {
        return withSections(own => {
            const closed = ({positions, triVerts}) => {
                const mesh = new Mesh({numProp: 3, vertProperties: positions, triVerts});
                mesh.merge();
                return own(new Manifold(mesh));
            };
            const upright = ({rings, depth}) => own(own(own(new CrossSection(rings, 'Positive')).extrude(depth)).translate([0, 0, -depth]));
            const hole = own(Manifold.union(pieces.flatMap(({solids}) => solids).map(solid => solid.rings ? upright(solid) : closed(solid))));
            const {left, cut} = ground ? overGround(hole, ground, base, own) : {left: hole, cut: null}, {vertProperties, triVerts} = left.getMesh();
            const joined = {positions: Float32Array.from(vertProperties), triVerts: Uint32Array.from(triVerts), cut, floors: null, walls: []};
            let solid;
            try {
                solid = base && closed(base);
            } catch (error) {
                // A solid with a defect cannot be measured. The union, which mends some of them, has its own trial.
            }
            if (!solid) return joined;
            const floorsIn = where => {
                const taken = own(where.intersect(hole));
                return pieces.map(({areas}) => floorUnder(where, taken, areas, CrossSection, own));
            };
            const rest = others.length ? withoutOthers(solid, others, closed, own) : solid, depths = pieces.flatMap(({areas}) => areas).map(({depth}) => depth);
            joined.floors = floorsIn(rest);
            if (rest !== solid && joined.floors.includes(null)) { // Where another hole digs already, a piece takes nothing: it is told as if it were alone.
                const alone = floorsIn(solid);
                joined.floors = joined.floors.map((floor, index) => floor ?? alone[index]);
            }
            joined.walls = thinWalls(rest, hole, -Math.min(...depths) / 2, wall, CrossSection, own);
            return joined;
        });
    }

    self.Wiring = {join};
})();
