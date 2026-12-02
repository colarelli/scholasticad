/* Exact source-outline normalization, before THREE.Font sampling. */
(function (root) {
    'use strict';
    function decimal(token) {
        var m = String(token).match(/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i);
        if (!m || !(m[2] || m[3])) throw new Error('Invalid outline coordinate');
        var exponent = Number(m[4] || 0) - (m[3] || '').length;
        if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 10000) throw new Error('Invalid outline exponent');
        var n = BigInt((m[2] || '0') + (m[3] || '')) * (m[1] === '-' ? -1n : 1n);
        return exponent >= 0 ? { n: n * 10n ** BigInt(exponent), d: 1n } : { n: n, d: 10n ** BigInt(-exponent) };
    }
    function isStraight(p0, control, p1) {
        // Exact source decimals, before size scaling and binary64 sampling.
        // Collinearity plus (C-P0).(C-P1) <= 0 is membership in the closed segment.
        var q = [p0, control, p1].map(function (p) { return p.map(decimal); });
        var denominator = q.reduce(function (d, p) { return p.reduce(function (d, v) { return d * v.d; }, d); }, 1n);
        var p = q.map(function (p) { return p.map(function (v) { return v.n * (denominator / v.d); }); });
        var a = p[0], c = p[1], b = p[2];
        return (c[0] - a[0]) * (b[1] - a[1]) === (c[1] - a[1]) * (b[0] - a[0]) &&
            (c[0] - a[0]) * (c[0] - b[0]) + (c[1] - a[1]) * (c[1] - b[1]) <= 0n;
    }
    function normalizeOutline(raw) {
        if (!raw) return raw;
        var tokens = raw.trim().split(/\s+/), result = [], point = null, start = null, changed = false;
        try {
            for (var i = 0; i < tokens.length;) {
                var op = tokens[i++], count = { m: 2, l: 2, q: 4, b: 6, z: 0 }[op];
                if (count === undefined || i + count > tokens.length) return raw;
                var args = tokens.slice(i, i + count); i += count;
                var end = op === 'z' ? start : args.slice(0, 2);
                // Typeface JSON stores the endpoint before the quadratic control.
                if (op === 'q' && point && isStraight(point, args.slice(2, 4), end)) {
                    result.push('l', end[0], end[1]); changed = true;
                } else result.push.apply(result, [op].concat(args));
                if (op === 'm') start = end;
                point = end;
            }
        } catch (_) { return raw; } // Unsupported source stays on the original THREE path.
        return changed ? result.join(' ') : raw;
    }
    var cache = new WeakMap();
    function glyphView(glyph) {
        if (!glyph || !glyph.o) return glyph;
        var hit = cache.get(glyph);
        if (hit && hit.source === glyph.o) return hit.view;
        var outline = normalizeOutline(glyph.o), view = glyph;
        if (outline !== glyph.o) {
            // Keep advances/metadata live, but never reuse the source outline cache.
            view = Object.create(glyph);
            view.o = outline;
            view._cachedOutline = undefined;
        }
        cache.set(glyph, { source: glyph.o, view: view });
        return view;
    }
    function install(THREE) {
        if (!THREE || !THREE.Font || THREE.Font.prototype.generateShapes._straightQuadratic) return;
        var original = THREE.Font.prototype.generateShapes;
        function generateShapes(text, size) {
            var glyphs = this.data.glyphs, views = Object.create(glyphs);
            Array.from(new Set(Array.from(String(text)).concat('?'))).forEach(function (key) {
                if (glyphs[key]) views[key] = glyphView(glyphs[key]);
            });
            // A private view keeps source resource identity and serialized Text recipe intact.
            var font = Object.create(this);
            font.data = Object.assign({}, this.data, { glyphs: views });
            return original.call(font, text, size);
        }
        generateShapes._straightQuadratic = true;
        THREE.Font.prototype.generateShapes = generateShapes;
    }
    var api = { isStraight: isStraight, normalizeOutline: normalizeOutline, install: install };
    root.ScholastiCADStraightQuadraticNormalization = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root.THREE) install(root.THREE);
}(typeof window !== 'undefined' ? window : globalThis));
