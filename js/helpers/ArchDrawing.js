(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./ArchGeometry.js'));
    } else {
        root.ScholastiCADArchDrawing = factory(root.ScholastiCADArches);
    }
})(typeof window === 'object' ? window : globalThis, function (arch) {
    'use strict';

    function projection(model, width, height, padding, lower = 0, halfWidth = model.outerWidth / 2) {
        lower = Math.min(lower, -(model.leg || 0));
        const scale = Math.min((width - padding * 2) / (halfWidth * 2),
            (height - padding * 2) / (model.outer.apex - lower));
        const base = (height + (model.outer.apex + lower) * scale) / 2;
        const x = value => width / 2 + value * scale;
        const y = value => base - value * scale;
        const path = points => points.map((point, index) =>
            (index ? 'L' : 'M') + x(point.x) + ',' + y(point.y)).join(' ');
        return {x, y, scale, path, outline: path(model.profile) + ' Z'};
    }

    function references(model) {
        const {inner, outer, outerWidth, innerWidth, f, recipe} = model;
        const width = 440, height = 300;
        const half = outerWidth / 2;
        const verticalFocus = inner.a !== undefined && f > inner.a
            ? -Math.sqrt((f - inner.a) * (f + inner.a)) : 0;
        const lower = Math.min(verticalFocus, Math.max(inner.cy, -Math.max(outerWidth, outer.apex) * 0.24));
        const projectedHalf = Math.max(half, Math.min(inner.cx, half * 1.24));
        const {x, y, scale, outline, path} = projection(model, width, height, 55, lower, projectedHalf);
        const a = recipe.span / 2;
        const pointed = recipe.family === 'pointed';
        const ellipse = recipe.family === 'elliptic';
        const start = {x: -a, y: 0};
        const crown = {x: 0, y: f};
        const compound = inner.segments;
        const junctionAngle = compound ? compound[0].end / 2 : null;
        const radiusPoint = compound ? compound[0].at(junctionAngle) : arch.pointOnArc(inner, (inner.start + inner.end) * 0.48);
        const outerPoint = compound ? outer.segments[0].at(junctionAngle) : arch.pointOnArc(outer, (inner.start + inner.end) * 0.48);
        const rightFoot = {x: a, y: 0};
        const leftCenter = {x: inner.cx, y: inner.cy};
        const rightCenter = {x: -inner.cx, y: inner.cy};
        const screenPoint = (p, label) => ({x: x(p.x), y: y(p.y), label});
        const line = (p, q, feature) => ({x1: x(p.x), y1: y(p.y), x2: x(q.x), y2: y(q.y), feature});
        const horizontal = (x1, x2, level, feature) => line({x: x1, y: level}, {x: x2, y: level}, feature);
        const vertical = (at, y1, y2, feature) => line({x: at, y: y1}, {x: at, y: y2}, feature);
        const guideLines = [
            horizontal(-half - 12 / scale, half + 12 / scale, 0, 'spring'),
            vertical(0, Math.min(lower, -12 / scale), outer.apex + 16 / scale, 'axis'),
            {...line(leftCenter, start, 'radius'), angleSide: true},
            {...line(leftCenter, crown, 'radius'), angleSide: pointed}
        ];
        guideLines.push({...line(rightCenter, rightFoot, 'radius'), angleSide: true});
        if (pointed) guideLines.push({...line(rightCenter, crown, 'radius'), angleSide: true});
        const centers = pointed
            ? [screenPoint(leftCenter, 'O₁'), screenPoint(rightCenter, 'O₂')]
            : [screenPoint(leftCenter, 'O')];
        const circles = ellipse ? [] : centers.map(center => ({...center, radius: inner.radius * scale}));
        const radiusMark = Math.min(21, inner.radius * scale * 0.45);
        const angleMarks = ellipse || compound ? [] : centers.map((center, i) => {
            const sign = i ? -1 : 1;
            const start = sign * inner.start;
            const end = sign * (pointed ? inner.end : -inner.start);
            const at = angle => [center.x + radiusMark * Math.sin(angle), center.y - radiusMark * Math.cos(angle)];
            const svg = 'M' + at(start) + ' A' + radiusMark + ',' + radiusMark + ' 0 ' +
                (model.angle > Math.PI ? 1 : 0) + ',' + (i ? 0 : 1) + ' ' + at(end);
            return {svg, points: Array.from({length: 33}, (_, step) => at(start + (end - start) * step / 32))};
        });
        const angles = angleMarks.map(mark => mark.svg);
        if (ellipse) {
            guideLines.splice(2, guideLines.length - 2,
                horizontal(-a, a, 0, 'axes'), vertical(0, 0, f, 'axes'));
            const c = Math.sqrt((Math.max(a, f) - Math.min(a, f)) * (a + f));
            if (c > 0) {
                for (const sign of [-1, 1]) {
                    centers.push(screenPoint(a >= f ? {x: sign * c, y: 0} : {x: 0, y: sign * c}, sign < 0 ? 'F₁' : 'F₂'));
                }
            }
        }
        const tangentGuides = [];
        const curvatureGroups = [];
        const rightAngles = [];
        const tangentPoints = [];
        const crownGuides = [];
        if (compound) {
            centers.length = circles.length = 0;
            guideLines.splice(2);
            const reflect = (p, side) => ({x: p.x * side, y: p.y});
            for (const side of [1, -1]) {
                compound.forEach((segment, i) => {
                    const center = {x: segment.cx * side, y: segment.cy};
                    if (side === 1 || center.x !== 0) {
                        const marker = {...screenPoint(center, 'O' + ['₁', '₂', '₃', '₄'][centers.length]),
                            curvatureId: i ? 'curvatureUpper' : 'curvatureSide'};
                        centers.push(marker);
                        circles.push({...marker, radius: segment.radius * scale});
                    }
                    guideLines.push(line(center, reflect(i === 0 ? segment.last : segment.first, side), 'radius'));
                });
                const p = reflect(compound[0].last, side);
                tangentPoints.push(screenPoint(p, side === 1 ? 'T₁' : 'T₂'));
                if (recipe.family !== 'tricentric') {
                    const d = compound[1].tangentEnd;
                    crownGuides.push(line(crown, {x: -side * d.x * 17 / scale, y: f - d.y * 17 / scale}, 'cusp'));
                }
                const d = compound[0].tangentEnd;
                const m = 16 / scale;
                tangentGuides.push(line({x: p.x - side * m * d.x, y: p.y - m * d.y},
                    {x: p.x + side * m * d.x, y: p.y + m * d.y}, 'tangency'));
            }
            const junction = compound[0].last;
            const distanceToJoin = p => (p.x - junction.x) ** 2 + (p.y - junction.y) ** 2;
            // The mesh includes the junction sample even for very short side arcs.
            const index = model.intrados.reduce((closest, point, i, profile) =>
                distanceToJoin(point) < distanceToJoin(profile[closest]) ? i : closest, 0);
            const opposite = model.intrados.length - 1 - index;
            for (const [id, pieces] of [
                ['curvatureSide', [model.intrados.slice(0, index + 1), model.intrados.slice(opposite)]],
                ['curvatureUpper', [model.intrados.slice(index, opposite + 1)]]
            ]) curvatureGroups.push({id, pieces, path: pieces.map(path).join(' ')});
            for (const side of [1, -1]) {
                const {x: jx, y: jy} = junction;
                const d = compound[0].tangentEnd;
                const p = {x: jx * side, y: jy};
                const v = {x: side * d.x * 9 / scale, y: d.y * 9 / scale};
                const n = {x: side * d.y * 9 / scale, y: -d.x * 9 / scale};
                rightAngles.push(path([{x: p.x + v.x, y: p.y + v.y},
                    {x: p.x + v.x + n.x, y: p.y + v.y + n.y}, {x: p.x + n.x, y: p.y + n.y}]));
            }
            guideLines.push(...tangentGuides, ...crownGuides);
        }
        const comparisons = (f < a && ['elliptic', 'segmental', 'tricentric'].includes(recipe.family)
            ? ['segmental', 'elliptic', 'tricentric'].filter(id => id !== recipe.family &&
                (recipe.family !== 'elliptic' || id !== 'tricentric')) : [])
            .map(family => {
                const reference = arch.resolve({...recipe, family, mode: 'opening', leg: 0});
                return reference.error ? null : {family, path: path(reference.intrados)};
            }).filter(Boolean);
        const comparison = comparisons.find(entry => entry.family === 'segmental')?.path;
        const centerOutside = centers.some(center => center.x < 14 || center.x > width - 14 ||
            center.y < 14 || center.y > height - 14);
        const spanY = -model.leg - 27 / scale;
        const riseX = half + 18 / scale;
        const dimension = (segment, id, symbol, value, tx, ty, rotate = false) =>
            ({...segment, key: id, symbol, value, tx, ty, rotate});
        const dimensions = [
            dimension(horizontal(-a, a, spanY, 'span'), 'span', 'L', recipe.span, x(0), y(spanY) + 13),
            dimension(vertical(riseX, 0, f, 'rise'), 'rise', 'f', f, x(riseX) - 6, y(f / 2), true)
        ];
        const extension = [vertical(-a, 0, spanY - 5 / scale, 'span'), vertical(a, 0, spanY - 5 / scale, 'span'),
            horizontal(half, riseX + 5 / scale, 0, 'rise'), horizontal(0, riseX + 5 / scale, f, 'rise')];

        const round = recipe.family === 'round';
        const thickness = round ? horizontal(-outer.foot, -a, 0, 'thickness') : line(radiusPoint, outerPoint, 'thickness');
        if (recipe.mode !== 'opening') {
            if (round) {
                const level = -9 / scale;
                dimensions.push(dimension(horizontal(-outer.foot, -a, level, 'thickness'),
                    'thickness', 't', recipe.thickness, x(-(outer.foot + a) / 2), y(level) + 13));
                extension.push(vertical(-outer.foot, 0, level - 3 / scale, 'thickness'),
                    vertical(-a, 0, level - 3 / scale, 'thickness'));
            } else {
                const tx = 104, ty = Math.max(19, y(outer.apex) - 16);
                dimensions.push({...dimension(thickness, 'thickness', 't', recipe.thickness, tx, ty), leader: true});
            }
        }
        if (recipe.family === 'horseshoe') {
            const level = Math.max(outer.apex + 15 / scale, inner.cy + 16 / scale);
            dimensions.push({...horizontal(-innerWidth / 2, innerWidth / 2, level, 'innerWidth'),
                tx: x(0), ty: y(level) - 5, key: 'innerWidth', symbol: '2r', value: innerWidth});
            extension.push(vertical(-innerWidth / 2, inner.cy, level, 'innerWidth'),
                vertical(innerWidth / 2, inner.cy, level, 'innerWidth'));
        }
        const crowded = new Map();
        for (const center of centers) {
            const group = centers.find(other => Math.abs(center.x - other.x) < 14 && Math.abs(center.y - other.y) < 14);
            const index = crowded.get(group) ?? 0;
            crowded.set(group, index + 1);
            center.tx = center.x + (index % 2 ? -13 : 11);
            center.ty = center.y + (index < 2 ? -8 : 13);
        }

        const leg = model.leg > 0 ? vertical(a, -model.leg, 0, 'leg') : null;
        if (leg) dimensions.push(dimension(vertical(riseX, -model.leg, 0, 'leg'), 'leg', 'h', model.leg,
            x(riseX) - 6, y(-model.leg / 2), true));

        const step = (model.intrados.length - 1) / recipe.count;
        const joints = recipe.count && recipe.sector === undefined
            ? Array.from({length: recipe.count - 1}, (_, index) => {
                const at = (index + 1) * step;
                return line(model.intrados[at], model.extrados[at], 'sectorAngle');
            }) : [];
        const parts = joints.length ? Array.from({length: recipe.count}, (_, index) => {
            const start = index * step, stop = start + step + 1;
            return path(model.intrados.slice(start, stop).concat(model.extrados.slice(start, stop).reverse())) + ' Z';
        }) : recipe.sector !== undefined ? [outline] : [];
        const keyIndex = recipe.count % 2 ? Math.floor(recipe.count / 2) : -1;
        const keyOutline = recipe.sector === undefined ? parts[keyIndex] : recipe.sector === keyIndex ? outline : null;
        const exampleSector = Math.max(0, Math.floor((parts.length - 2) / 2));
        const keyPart = keyOutline ? parts.indexOf(keyOutline) : -1;
        const keyJoint = joints.length && recipe.count % 2 === 0 ? joints[recipe.count / 2 - 1] : null;
        const segmentPath = s => `M${s.x1},${s.y1} L${s.x2},${s.y2}`;
        const intrados = path(model.intrados), extrados = path(model.extrados);
        const measureSegments = {
            spring: guideLines[0], span: horizontal(-a, a, 0), rise: vertical(0, 0, f), thickness, leg,
            innerWidth: horizontal(-innerWidth / 2, innerWidth / 2, inner.cy)
        };
        const names = [
            {id: 'intrados', path: intrados, sample: 'inner'},
            {id: 'extrados', path: extrados, sample: 'outer'},
            {id: 'spring', path: segmentPath(measureSegments.spring), sample: 'axis'},
            {id: 'span', path: segmentPath(measureSegments.span), sample: 'measure'},
            {id: 'rise', path: segmentPath(measureSegments.rise), sample: 'vertical'},
            {id: 'thickness', path: recipe.mode === 'opening' ? '' : segmentPath(thickness), sample: round ? 'measure' : 'oblique'},
            {id: 'leg', path: leg && segmentPath(leg), sample: 'vertical'},
            {id: 'tangentPoint', path: tangentPoints.map(p =>
                'M' + (p.x - 3) + ',' + p.y + 'a3,3 0 1,0 6,0a3,3 0 1,0 -6,0').join(' '), sample: 'joint'},
            {id: 'cusp', path: crownGuides.map(segmentPath).join(' '), sample: 'joint'},
            {id: 'curvature', path: compound ? intrados : null, sample: 'curve'},
            ...curvatureGroups.map(group => ({id: group.id, path: group.path, sample: group.id})),
            {id: 'tangency', path: tangentGuides.map(segmentPath).join(' '), sample: 'axis'},
            {id: 'voussoir', path: parts[exampleSector], sample: 'surface', surface: true},
            {id: 'joints', path: joints.map(segmentPath).join(' '), sample: 'joint'},
            {id: 'keySector', path: keyOutline, sample: 'key', surface: true},
            {id: 'crownJoint', path: keyJoint && segmentPath(keyJoint), sample: 'joint'}
        ].filter(entry => entry.path);
        const symbols = compound
            ? [{symbol: centers.map(center => center.label).join(', '), id: 'center'},
                {symbol: 'r', id: 'radius', sample: 'radius'},
                {symbol: 'T₁, T₂', id: 'tangency', sample: 'axis'}]
            : ellipse
            ? [{symbol: 'O', id: 'center'}, ...(centers.length > 1 ? [{symbol: 'F₁, F₂', id: 'foci'}] : []),
                {symbol: 'a, b', id: 'semiaxes', sample: 'axis'}]
            : [{symbol: pointed ? 'O₁, O₂' : 'O', id: 'center'}, {symbol: 'r', id: 'radius', sample: 'radius'}, {symbol: 'α', id: 'angle', sample: 'angle'}];
        return {outline, joints, parts, exampleSector, keyPart, names, symbols, measureSegments, keyOutline, comparison, comparisons, scale, x0: x(0), y0: y(0),
            guideLines, centers, circles, angles, angleMarks, tangentPoints, curvatureGroups, rightAngles, centerOutside, crown: screenPoint(crown),
            feet: [screenPoint(start), screenPoint(rightFoot)], dimensions, extension};

    }

    function properties(model, format) {
        const {inner, outer, f, recipe, angle, innerWidth, outerWidth} = model;
        const {span: L, family} = recipe;
        const a = L / 2;
        const fmt = value => format(value === 0 ? 0 : value);
        const mm = value => fmt(value) + ' mm';
        if (inner.segments) {
            const [p, q] = inner.segments;
            const degrees = value => fmt(value * 180 / Math.PI) + '°';
            const coord = ({x, y}) => '(' + fmt(x) + '; ' + fmt(y) + ')';
            const centers = [1, -1].flatMap(side => [p, q]
                .filter(segment => side === 1 || segment.cx !== 0)
                .map(segment => coord({x: side * segment.cx, y: segment.cy})));
            const centerLabels = ['O₁', 'O₂', 'O₃', 'O₄'];
            const arcLength = segment => segment.radius * Math.abs(segment.end - segment.start);
            const values = [
                {id: 'center', feature: 'center', value: centers.map((point, i) => centerLabels[i] + ' ' + point).join(' · ')},
                {id: 'polyRadii', feature: 'radius', value: mm(p.radius) + ' / ' + mm(q.radius), formula: 'rᵢ = |qᵢ|'},
                {id: 'tangency', feature: 'tangency', value: 'T₁ ' + coord(p.last) + ' · T₂ ' + coord({x: -p.last.x, y: p.last.y}),
                    note: q.q < 0 ? 'tangencyExternal' : 'tangencyInternal',
                    formula: 'û = (sin θ, cos θ), û ⟂ OᵢTⱼ', operand: 'θ = ' + degrees(p.end)},
                {id: 'polySweeps', feature: 'radius',
                    value: degrees(p.end) + ' / ' + degrees(Math.abs(q.end - q.start) * (family === 'tricentric' ? 2 : 1))},
                {id: 'polyCurvature', feature: 'curvature', value: q.q < 0 ? '+ / −' : '+ / +',
                    formula: 'κᵢ = 1 / qᵢ · |κᵢ| = 1 / rᵢ'},
                ...[p, q].map((segment, i) => {
                    const sub = i ? '₂' : '₁';
                    const value = format(segment.curvature, 6);
                    const k = Math.abs(segment.curvature) < 0.000001 ? segment.curvature.toExponential(3) : value;
                    const id = i ? 'curvatureUpper' : 'curvatureSide';
                    return {id, feature: id, value: (segment.curvature > 0 ? '+' : '') + k + ' mm⁻¹',
                        formula: 'r' + sub + ' = ' + mm(segment.radius) + ' · ' +
                            (i ? (family === 'tricentric' ? 'O₂' : 'O₂, O₄') : 'O₁, O₃'),
                        operand: 'q' + sub + ' = ' + mm(segment.q)};
                }),
                {id: 'polyLength', feature: 'intrados', value: mm(2 * (arcLength(p) + arcLength(q))),
                    formula: 's = 2 Σ rᵢ |Δθᵢ [rad]|'},
                {id: 'polyRadiusRatio', feature: 'radius', value: fmt(q.radius / p.radius), formula: 'r₂ / r₁'},
                {id: 'ratio', feature: 'span', value: fmt(f / L), formula: 'f / L'}
            ];
            if (family !== 'tricentric') values.push({id: 'polyCrown', feature: 'cusp',
                value: degrees(2 * q.end), formula: 'β = 2φ'});
            if (recipe.mode !== 'opening') values.push({id: 'thickness', feature: 'thickness',
                value: mm(recipe.thickness), formula: 'qₑ = qᵢ + t'});
            return values;
        }
        if (family === 'elliptic') {
            const A = Math.max(a, f), B = Math.min(a, f);
            const c = Math.sqrt((A - B) * (A + B));
            const coord = (x, y) => '(' + fmt(x) + ', ' + fmt(y) + ')';
            const values = [
                {id: 'axisHorizontal', feature: 'axes', value: mm(a), formula: 'a = L / 2'},
                {id: 'axisVertical', feature: 'axes', value: mm(f), formula: 'b = f'},
                {id: 'axisMajor', feature: 'axes', value: mm(A), formula: 'A = max(a, b)'},
                {id: 'axisMinor', feature: 'axes', value: mm(B), formula: 'B = min(a, b)'},
                {id: 'center', feature: 'center', value: 'O ' + coord(0, 0)},
                {id: 'foci', feature: 'foci', value: (a >= f ? [coord(-c, 0), coord(c, 0)] : [coord(0, -c), coord(0, c)]).join(' · '),
                    formula: 'c = √(A² − B²)', operand: 'c = √(' + fmt(A) + '² − ' + fmt(B) + '²) ≈ ' + mm(c)},
                {id: 'eccentricity', feature: 'foci', value: format(c / A, 4), formula: 'e = c / A'},
                {id: 'ratio', feature: 'axes', value: format(B / A, 4), formula: 'B / A'},
                {id: 'outerSize', feature: 'outerSize', value: mm(outerWidth) + ' × ' + mm(outer.apex + model.leg)}
            ];
            if (recipe.mode !== 'opening') values.push({id: 'thickness', feature: 'thickness',
                value: mm(recipe.thickness), formula: 'Pₑ = Pᵢ + t n̂'});
            return values;
        }
        const r = inner.radius;
        const X = fmt(L), F = fmt(f), A = fmt(a);
        const pointed = family === 'pointed';
        const center = (x, y) => '(' + fmt(x) + '; ' + fmt(y) + ')';
        const radiusFormula = {
            round: ['r = f = L / 2', 'r = ' + X + ' / 2'],
            segmental: ['r = L² / (8f) + f / 2', 'r = ' + X + '² / (8 × ' + F + ') + ' + F + ' / 2'],
            pointed: ['r = (f² + a²) / L', 'r = (' + F + '² + ' + A + '²) / ' + X]
        };
        const [formula, operand] = radiusFormula[family] ?? radiusFormula.segmental;
        const result = [
            {id: 'radius', feature: 'radius', value: mm(r), formula, operand},
            {id: 'rise', feature: 'rise', value: mm(f), formula: family === 'round' ? 'f = L / 2' : null},
            {id: 'center', feature: 'center', value: pointed ? ('O₁ ' + center(inner.cx, 0) + ' · O₂ ' + center(-inner.cx, 0))
                : 'O ' + center(0, inner.cy), formula: pointed ? 'a = L / 2, c = (f² − a²) / (2a)' : 'O = (0; f − r)',
                operand: pointed ? 'c = (' + F + '² − ' + A + '²) / (2 × ' + A + ') ≈ ' + mm(inner.cx) : null},
            {id: pointed ? 'angleHalf' : 'angle', feature: 'angle', value: fmt(angle * 180 / Math.PI) + '°',
                formula: pointed ? 'α = arctan(f / c)' : 'α = 4 arctan(2f / L)'},
            {id: 'ratio', feature: 'span', value: fmt(100 * f / L) + '%', formula: 'f / L = ' + F + ' / ' + X},
            {id: 'outerSize', feature: 'outerSize', value: mm(outerWidth) + ' × ' + mm(outer.apex + model.leg)},
            {id: 'thickness', feature: 'thickness', value: mm(recipe.thickness), formula: 'R = r + t'}
        ];
        if (recipe.count) {
            const alpha = Math.PI / recipe.count;
            const wedge = recipe.sector === undefined
                ? arch.resolve({...recipe, sector: 0}).profile : model.profile;
            const area = Math.abs(wedge.reduce((sum, p, index) => {
                const q = wedge[(index + 1) % wedge.length];
                return sum + p.x * q.y - p.y * q.x;
            }, 0)) / 2;
            result.push(
                {id: 'sectorAngle', feature: 'sectorAngle', value: fmt(180 / recipe.count) + '°',
                    formula: 'α = 180° / ' + recipe.count},
                {id: recipe.count % 2 ? 'keySector' : 'crownJoint', feature: 'sectorAngle',
                    value: 'n = ' + recipe.count, formula: recipe.count % 2 ? 'n = 2k + 1' : 'n = 2k'},
                {id: 'sectorArc', feature: 'sectorAngle', value: mm(r * alpha) + ' / ' + mm(outer.radius * alpha),
                    formula: 'sᵢ = rα · sₑ = Rα'},
                {id: 'sectorArea', feature: 'sectorAngle', value: fmt(area) + ' mm²',
                    formula: 'A ideale = α(R² − r²) / 2'},
                {id: 'sectorVolume', feature: 'sectorAngle', value: fmt(area * recipe.depth) + ' mm³',
                    formula: 'V = A × p'}
            );
        }
        if (family === 'horseshoe') result.push({id: 'innerWidth', feature: 'innerWidth', value: mm(innerWidth),
            formula: '2r = 2 × ' + fmt(r)});
        return recipe.mode === 'opening' ? result.filter(property => property.id !== 'thickness') : result;
    }

    return {projection, references, properties};
});
