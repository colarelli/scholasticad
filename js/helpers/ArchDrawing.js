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
        const radiusPoint = arch.pointOnArc(inner, (inner.start + inner.end) * 0.48);
        const outerPoint = arch.pointOnArc(outer, (inner.start + inner.end) * 0.48);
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
            line(leftCenter, start, 'radius'),
            line(leftCenter, crown, 'radius')
        ];
        guideLines.push(line(rightCenter, rightFoot, 'radius'));
        if (pointed) guideLines.push(line(rightCenter, crown, 'radius'));
        const centers = pointed
            ? [screenPoint(leftCenter, 'O₁'), screenPoint(rightCenter, 'O₂')]
            : [screenPoint(leftCenter, 'O')];
        const circles = ellipse ? [] : centers.map(center => ({...center, radius: inner.radius * scale}));
        const radiusMark = Math.min(21, inner.radius * scale * 0.45);
        const angles = ellipse ? [] : centers.map((center, i) => {
            const sign = i ? -1 : 1;
            const start = sign * inner.start;
            const end = sign * (pointed ? inner.end : -inner.start);
            const at = angle => [center.x + radiusMark * Math.sin(angle), center.y - radiusMark * Math.cos(angle)].join(',');
            return 'M' + at(start) + ' A' + radiusMark + ',' + radiusMark + ' 0 ' +
                (model.angle > Math.PI ? 1 : 0) + ',' + (i ? 0 : 1) + ' ' + at(end);
        });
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
        const comparison = ellipse && f < a ? path(arch.resolve({...recipe, family: 'segmental', mode: 'opening', leg: 0}).intrados) : null;
        const centerOutside = centers.some(center => center.x < 14 || center.x > width - 14 ||
            center.y < 14 || center.y > height - 14);
        const spanY = -27 / scale;
        const riseX = half + 18 / scale;
        const dimensions = [
            {...horizontal(-a, a, spanY, 'span'), tx: x(0), ty: y(spanY) + 13, key: 'span', symbol: 'L', value: recipe.span},
            {...vertical(riseX, 0, f, 'rise'), tx: x(riseX) - 6, ty: y(f / 2), key: 'rise', rotate: true, symbol: 'f', value: f},
            {...line(radiusPoint, outerPoint, 'thickness'), tx: 104,
                ty: Math.max(19, y(outer.apex) - 16), leader: true, key: 'thickness', symbol: 't', value: recipe.thickness}
        ];
        const extension = [vertical(-a, 0, spanY - 5 / scale, 'span'), vertical(a, 0, spanY - 5 / scale, 'span'),
            horizontal(half, riseX + 5 / scale, 0, 'rise'), horizontal(0, riseX + 5 / scale, f, 'rise')];
        if (recipe.family === 'horseshoe') {
            const level = Math.max(outer.apex + 15 / scale, inner.cy + 16 / scale);
            dimensions.push({...horizontal(-innerWidth / 2, innerWidth / 2, level, 'innerWidth'),
                tx: x(0), ty: y(level) - 5, key: 'innerWidth', symbol: '2r', value: innerWidth});
            extension.push(vertical(-innerWidth / 2, inner.cy, level, 'innerWidth'),
                vertical(innerWidth / 2, inner.cy, level, 'innerWidth'));
        }
        const topLabel = Math.max(19, y(outer.apex) - 16);
        const outerLabelPoint = arch.pointOnArc(outer, (outer.end + outer.start) * 0.34);
        const labels = [
            {id: 'intrados', tx: 72, ty: topLabel + 17, target: radiusPoint},
            {id: 'extrados', tx: 326, ty: topLabel, target: {x: -outerLabelPoint.x, y: outerLabelPoint.y}},
            {id: 'spring', tx: 82, ty: y(0) + 13, target: {x: -a, y: 0}},
            {id: 'span', tx: x(0), ty: y(spanY) + 13, target: {x: 0, y: spanY}},
            {id: 'rise', tx: Math.min(405, x(riseX) + 26), ty: y(f / 2) + 4, target: {x: riseX, y: f / 2}},
            {id: 'thickness', tx: 104, ty: topLabel, target: outerPoint}
        ].map(label => ({...label, x: x(label.target.x), y: y(label.target.y)}));
        const crowded = new Map();
        for (const center of centers) {
            const group = centers.find(other => Math.abs(center.x - other.x) < 14 && Math.abs(center.y - other.y) < 14);
            const index = crowded.get(group) ?? 0;
            crowded.set(group, index + 1);
            center.tx = center.x + (index % 2 ? -13 : 11);
            center.ty = center.y + (index < 2 ? -8 : 13);
        }

        if (recipe.mode === 'opening') {
            const index = dimensions.findIndex(dim => dim.key === 'thickness');
            dimensions.splice(index, 1);
            if (model.leg > 0) dimensions.push({...vertical(riseX, -model.leg, 0, 'leg'), tx: x(riseX) - 6,
                ty: y(-model.leg / 2), key: 'leg', rotate: true, symbol: 'h', value: model.leg});
        }
        const joints = recipe.count && recipe.sector === undefined
            ? Array.from({length: recipe.count - 1}, (_, index) => {
                const at = (index + 1) * (model.intrados.length - 1) / recipe.count;
                return line(model.intrados[at], model.extrados[at], 'sectorAngle');
            }) : [];
        let keyOutline = null;
        if (joints.length && recipe.count % 2) {
            const step = (model.intrados.length - 1) / recipe.count;
            const start = Math.floor(recipe.count / 2) * step;
            const end = start + step + 1;
            keyOutline = path(model.intrados.slice(start, end).concat(model.extrados.slice(start, end).reverse())) + ' Z';
        }
        return {outline, joints, keyOutline, comparison, scale, x0: x(0), y0: y(0), intrados: path(model.intrados), extrados: path(model.extrados),
            guideLines, centers, circles, angles, centerOutside, crown: screenPoint(crown),
            feet: [screenPoint(start), screenPoint(rightFoot)], dimensions, extension,
            labels: recipe.mode === 'opening' ? labels.filter(label => !['extrados', 'thickness'].includes(label.id)) : labels};
    }

    function properties(model, format) {
        const {inner, outer, f, recipe, angle, innerWidth, outerWidth} = model;
        const {span: L, family} = recipe;
        const a = L / 2;
        const fmt = value => format(value === 0 ? 0 : value);
        const mm = value => fmt(value) + ' mm';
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
                {id: 'foci', feature: 'center', value: (a >= f ? [coord(-c, 0), coord(c, 0)] : [coord(0, -c), coord(0, c)]).join(' · '),
                    formula: 'c = √(A² − B²)', operand: 'c = √(' + fmt(A) + '² − ' + fmt(B) + '²) ≈ ' + mm(c)},
                {id: 'eccentricity', feature: 'center', value: format(c / A, 4), formula: 'e = c / A'},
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
