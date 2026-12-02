(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./SetSquareConformingEvents.js'));
    else root.SetSquareConformingNegativeGeometry = factory(root.SetSquareConformingEvents);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (events) {
    'use strict';
    function tenthIndex(value, lo, hi) {
        for (var k = lo; k <= hi; k++) if (value === k / 10) return k;
        return -1;
    }
    function eligible(p) {
        if (!p || p.type !== 'isosceles' || p.negativeMarks !== true || p.showNumbers !== false ||
            (p.markSide !== 'legA' && p.markSide !== 'legB') || p.roundCorners !== 0 ||
            p.tickWidth !== .4 || p.mmTickExtra !== 0 || p.enableChamfer !== true || typeof p.withWindow !== 'boolean') return false;
        var L = p.legA, B = p.border;
        if (!Number.isInteger(L) || L < 30 || L > 300 || p.legB !== L ||
            !Number.isInteger(B) || B < 5 || B > 30 || 2 * B > L - 10) return false;
        var H = tenthIndex(p.thickness, 10, 100), C = tenthIndex(p.chamferDepth, 20, 50),
            base = tenthIndex(p.baseWall, 1, 10), depth = tenthIndex(p.markDepth, 4, 15);
        if (H < 0 || H % 5 !== 0 || C < 0 || C % 5 !== 0 || base < 0 || depth < 0 || depth > H - 5 || base >= H) return false;
        var T = L + 10;
        // sqrt(2)<2: T>4B+2 proves that CURRENT actually creates the window.
        // B>c and all F<B then prove its separation without evaluating sqrt(2).
        if (p.withWindow && (T <= 4 * B + 2 || 10 * B <= C)) return false;
        for (var i = 0; i <= L; i++) {
            var hi10 = 52 + 10 * i, M10 = 10 * T - hi10 - 10,
                nominal10 = i === 0 || i === L ? 30 : i % 10 === 0 ? 70 : i % 5 === 0 ? 50 : 30;
            if (5 * M10 <= 14) continue; // M<=.08+.2, exact recipe branch
            var n = Math.min(nominal10, M10), d = 10;
            if (p.markSide === 'legA' && M10 < 3 * C) { n *= M10; d = 30 * C; }
            if (1000 * n <= 81 * d) continue; // depth<=.081, exact recipe branch
            var gap10 = 10 * T - hi10;
            if (p.markSide === 'legB' && 10 * n < C * d) return false;
            if (10 * n >= gap10 * d || (p.markSide === 'legA' && C >= gap10)) return false;
            if (p.withWindow && (n >= B * d || C >= 10 * B)) return false;
        }
        return true;
    }
    // One boundary of the qualified single-leg material. No overlapping solids,
    // geometry cleanup, coordinate search or scene pose participates here.
    function build(params) {
        if (!eligible(params)) throw new Error('Unsupported conforming SetSquare recipe');
        var ctx = events.create(params), q = ctx.q, isA = params.markSide === 'legA';
        var T = ctx.T, D = q(params.chamferDepth), B = q(params.border), H = q(params.thickness);
        var overlap = q(isA ? '.002' : '.02'), half = ctx.halfHeight;
        var h0 = q(0).sub(half), h1 = q(params.baseWall).sub(overlap).sub(half);
        var h2 = q(params.baseWall).sub(half), h3 = H.sub(overlap).sub(half);
        var W = T.sub(B.mul(ctx.sqrt2)), phase = h2.sub(h1).div(h3.sub(h1));
        var front = D.mul(phase), marks = [], count = params.legA;
        for (var i = 0; i <= count; i++) {
            var lo = ctx.event('tick[' + i + '].start'), hi = ctx.event('tick[' + i + '].end');
            var nominal = q(i === 0 || i === count ? 3 : i % 10 === 0 ? 7 : i % 5 === 0 ? 5 : 3);
            var clearance = T.sub(hi).sub(1), depth = nominal.cmp(clearance) < 0 ? nominal : clearance;
            if (isA && clearance.cmp(D.mul(3)) < 0) depth = depth.mul(clearance).div(D.mul(3));
            marks.push({index:i, lo:lo, hi:hi, depth:depth});
        }
        function unique(list) {
            return Array.from(new Map(list.map(function (x) { return [x.id, x]; })).values()).sort(function (a, b) { return a.cmp(b); });
        }
        var depths = unique(marks.map(function (m) { return m.depth; }));
        var ve = unique(ctx.sectionEvents({T:T, W:W, front:front, D:D, B:B, depths:depths, marks:marks})), cells = [];
        function constant(x) { return {at:function () { return x; }}; }
        var outer = {at:function (v) { return ctx.supportAt('outer', v, T, W); }};
        var inner = {at:function (v) { return ctx.supportAt('window', v, T, W); }};
        for (var vi = 0; vi + 1 < ve.length; vi++) {
            var a = ve[vi], b = ve[vi + 1], mid = a.add(b).div(2);
            var mark = marks.find(function (m) { return mid.cmp(m.lo) > 0 && mid.cmp(m.hi) < 0; });
            var windowHere = params.withWindow && mid.cmp(B) > 0 && mid.cmp(W.sub(B)) < 0;
            var intervals = windowHere ? [[constant(q(0)), constant(B)], [inner, outer]] : [[constant(q(0)), outer]];
            intervals.forEach(function (interval) {
                var left = interval[0], right = interval[1], leftU = left.at(mid), rightU = right.at(mid);
                if (leftU.cmp(rightU) >= 0) return;
                var extra = mark ? [mark.depth] : [];
                if (isA && mark) extra.push(mark.depth.cmp(D) < 0 ? mark.depth.add(D.sub(mark.depth).mul(phase)) : front);
                var cuts = [left].concat(unique([front,D,B].concat(extra)).filter(function (u) {
                    return u.cmp(leftU) > 0 && u.cmp(rightU) < 0;
                }).map(constant), [right]);
                for (var j = 0; j + 1 < cuts.length; j++) {
                    var l = cuts[j], r = cuts[j + 1], um = l.at(mid).add(r.at(mid)).div(2);
                    var shallow = isA && mark && mark.depth.cmp(D) < 0, base = shallow ? mark.depth : q(0);
                    var activeFront = isA ? base.add(D.sub(base).mul(phase)) : front;
                    var floor = (mark && !shallow && um.cmp(mark.depth) < 0) || um.cmp(activeFront) < 0;
                    var ramp = !floor && um.cmp(D) < 0;
                    var roof = makeRoof(floor, ramp, base, activeFront);
                    var contour = [[l.at(a),a],[r.at(a),a],[r.at(b),b],[l.at(b),b]].filter(function (p,k,all) {
                        return k === 0 || p.some(function (x,axis) { return x.cmp(all[k-1][axis]) !== 0; });
                    });
                    if (contour.length > 1 && contour[0].every(function (x,axis) { return x.cmp(contour[contour.length-1][axis]) === 0; })) contour.pop();
                    cells.push({id:cells.length, roof:roof, contour:contour});
                }
            });
        }
        function makeRoof(floor, ramp, base, activeFront) {
            if (floor) return function () { return h2; };
            if (!ramp) return function () { return h3; };
            return function (u) {
                if (u.cmp(D) === 0) return h3;
                if (u.cmp(isA ? activeFront : front) === 0) return h2;
                return isA ? h1.add(h3.sub(h1).mul(u.sub(base)).div(D.sub(base))) : h1.add(h3.sub(h1).mul(u).div(D));
            };
        }
        // These are declared parameter sections, not discovered intersections.
        var eventU = new Map();
        cells.forEach(function (c) { c.contour.forEach(function (p) { if (!eventU.has(p[1].id)) eventU.set(p[1].id,[]); eventU.get(p[1].id).push(p[0]); }); });
        eventU.forEach(function (list,key) { eventU.set(key,unique(list)); });
        cells.forEach(function (c) {
            var ring=[];
            for (var k=0;k<c.contour.length;k++) {
                var a=c.contour[k],b=c.contour[(k+1)%c.contour.length];ring.push(a);
                if (a[1].cmp(b[1])===0) {
                    var extra=eventU.get(a[1].id).filter(function(u){return u.cmp(a[0])>0&&u.cmp(b[0])<0||u.cmp(b[0])>0&&u.cmp(a[0])<0;});
                    if(a[0].cmp(b[0])>0)extra.reverse();
                    extra.forEach(function(u){ring.push([u,a[1]]);});
                }
            }
            c.contour=ring;
        });
        var points=[],faces=[],registry=new Map(),uses=new Map();
        function point(u,v,h) {
            var id=ctx.pointKey(u,v,h);
            if(!registry.has(id)){registry.set(id,points.length);points.push(ctx.localPoint(u,v,h,params.markSide));}
            return registry.get(id);
        }
        function face(a,b,c) { faces.push([a,b,c]); }
        function fan(poly,reverse) {
            var p=poly.map(function(i){return points[i];}),center=[0,1,2].map(function(k){return p.reduce(function(s,P){return s.add(P[k]);},q(0)).div(p.length);});
            var id=center.map(function(x){return x.id;}).join('|'),ci=registry.get(id);
            if(ci===undefined){ci=points.length;points.push(center);registry.set(id,ci);}
            for(var k=0;k<poly.length;k++)reverse?face(ci,poly[(k+1)%poly.length],poly[k]):face(ci,poly[k],poly[(k+1)%poly.length]);
        }
        cells.forEach(function(c){
            fan(c.contour.map(function(p){return point(p[0],p[1],c.roof(p[0]));}),false);
            fan(c.contour.map(function(p){return point(p[0],p[1],h0);}),true);
            for(var k=0;k<c.contour.length;k++){
                var a=c.contour[k],b=c.contour[(k+1)%c.contour.length],ka=a.map(function(x){return x.id;}).join('|'),kb=b.map(function(x){return x.id;}).join('|'),edge=[ka,kb].sort().join('::');
                if(!uses.has(edge))uses.set(edge,[]);uses.get(edge).push({a:a,b:b,cell:c});
            }
        });
        uses.forEach(function(list){
            var high=list[0],low=list[1];
            function height(x,p){return x?x.cell.roof(p[0]):h0;}
            if(low&&height(high,high.a).add(height(high,high.b)).cmp(height(low,high.a).add(height(low,high.b)))<0){var swap=high;high=low;low=swap;}
            var a=high.a,b=high.b,ha=height(high,a),hb=height(high,b),la=height(low,a),lb=height(low,b);
            if(ha.cmp(la)===0&&hb.cmp(lb)===0)return;
            var poly=[point(a[0],a[1],la),point(b[0],b[1],lb),point(b[0],b[1],hb),point(a[0],a[1],ha)].filter(function(x,k,all){return k===0||x!==all[k-1];});
            if(poly[0]===poly[poly.length-1])poly.pop();
            fan(poly,false);
        });
        if(isA)faces.forEach(function(f){var swap=f[1];f[1]=f[2];f[2]=swap;});
        return {positions:points.flatMap(function(P){return P.map(function(x){return x.num();});}),indices:faces.flat()};
    }
    // Flat engraved boundary, with explicit recipe event ownership.
    function eligibleFlat(params) {
      return !!params &&
        params.type === 'isosceles' &&
        params.negativeMarks === true &&
        params.enableChamfer === false &&
        params.showNumbers === false &&
        typeof params.withWindow === 'boolean' &&
        params.roundCorners === 0 &&
        params.mmTickExtra === 0 &&
        ['legA', 'legB', 'A+B'].includes(params.markSide) &&
        Number.isInteger(params.legA) &&
        params.legA % 10 === 0 &&
        params.legA >= 30 &&
        params.legA <= 300 &&
        params.legB === params.legA &&
        Number.isInteger(params.border) &&
        params.border >= 5 &&
        params.border <= 30 &&
        (!params.withWindow || params.border >= 8 &&
        params.legA + 10 > 4 * params.border + 2) &&
        [.2, .4, .6, .8].includes(params.tickWidth) &&
        Number.isInteger(params.thickness * 2) &&
        params.thickness >= 1 &&
        params.thickness <= 10 &&
        Number.isInteger(params.markDepth * 10) &&
        params.markDepth >= .4 &&
        params.markDepth <= 1.5 &&
        params.markDepth <= params.thickness - .5 &&
        (params.markSide !== 'A+B' || params.border >= 8);
    }
    function buildFlat(params) {
      if (!eligibleFlat(params)) throw Error('Unsupported no-chamfer SetSquare recipe');
      const context = events.create(params),
        q = context.q,
        T = context.T,
        B = q(params.border),
        W = T.sub(B.mul(context.sqrt2));
      // Preserve the stored vertical levels of the legacy extrusion buffers.
      // Their exact dyadic values are inputs, not proximity corrections.
      function storedHeight(value) {
        const scale = Math.pow(2, 52 - Math.floor(Math.log2(value)));
        return q(value * scale).div(scale);
      }
      const zero = context.origin,
        h0 = zero.sub(context.halfHeight),
        floor = storedHeight(Math.fround(params.thickness - params.markDepth)).sub(context.halfHeight),
        top = storedHeight(params.thickness - params.markDepth - .02 + Math.fround(params.markDepth)).sub(context.halfHeight);
      const marks = [];
      for (let i = 0; i <= params.legA; i++) {
        const lo = context.event('tick[' + i + '].start'),
          hi = context.event('tick[' + i + '].end');
        const nominal = q(i === 0 || i === params.legA ? 3 : i % 10 === 0 ? 7 : i % 5 === 0 ? 5 : 3),
          limit = T.sub(hi).sub(1);
        marks.push({
          index: i,
          lo,
          hi,
          depth: nominal.cmp(limit) < 0 ? nominal : limit
        });
      }
      const both = params.markSide === 'A+B',
        isA = params.markSide === 'legA';
      function unique(values) {
        return [...new Map(values.map(v => [v.id, v])).values()].sort((a, b) => a.cmp(b));
      }
      // Exact recipe identities establish shared events before cell construction.
      // T - tick[i].start = tick[L-i].end, with the corresponding end/start law.
      const outerSupport = new Map();
      function pair(a, b) {
        outerSupport.set(a, b);
        outerSupport.set(b, a);
      }
      pair(zero, T);
      pair(B, T.sub(B));
      if (both) for (const m of marks) {
        pair(m.lo, marks[params.legA - m.index].hi);
        pair(m.hi, marks[params.legA - m.index].lo);
      }
      const depths = unique(marks.map(m => m.depth));
      for (const d of depths) if (!outerSupport.has(d)) pair(d, T.sub(d));
      const windowEnd = W.sub(B),
        sections = unique([zero, T, B, ...(params.withWindow ? [windowEnd] : []), outerSupport.get(B), ...depths.map(d => outerSupport.get(d)), ...marks.flatMap(m => [m.lo, m.hi]), ...(both ? depths : [])]);
      const constant = x => ({
          at: () => x
        }),
        outer = {
          at: v => outerSupport.get(v) || T.sub(v)
        },
        inner = {
          at: v => v === B ? windowEnd : v === windowEnd ? B : W.sub(v)
        },
        cells = [];
      for (let i = 0; i + 1 < sections.length; i++) {
        const a = sections[i],
          b = sections[i + 1],
          v = a.add(b).div(2);
        const markB = marks.find(m => v.cmp(m.lo) > 0 && v.cmp(m.hi) < 0);
        const markA = both ? marks.filter(m => v.cmp(m.depth) < 0) : [];
        const windowHere = params.withWindow && v.cmp(B) > 0 && v.cmp(W.sub(B)) < 0;
        const intervals = windowHere ? [[constant(zero), constant(B)], [inner, outer]] : [[constant(zero), outer]];
        for (const [left, right] of intervals) {
          const l = left.at(v),
            r = right.at(v);
          if (l.cmp(r) >= 0) continue;
          const cuts = unique((markB ? [markB.depth] : []).concat(markA.flatMap(m => [m.lo, m.hi]))).filter(u => u.cmp(l) > 0 && u.cmp(r) < 0);
          const boundaries = [left, ...cuts.map(constant), right];
          for (let j = 0; j + 1 < boundaries.length; j++) {
            const low = boundaries[j],
              high = boundaries[j + 1],
              u = low.at(v).add(high.at(v)).div(2);
            const engraved = markB && u.cmp(markB.depth) < 0 || markA.some(m => u.cmp(m.lo) > 0 && u.cmp(m.hi) < 0);
            const ring = [[low.at(a), a], [high.at(a), a], [high.at(b), b], [low.at(b), b]].filter((P, k, all) => k === 0 || P.some((x, axis) => x.cmp(all[k - 1][axis]) !== 0));
            if (ring.length > 1 && ring[0].every((x, axis) => x.cmp(ring[ring.length - 1][axis]) === 0)) ring.pop();
            cells.push({
              ring,
              height: engraved ? floor : top
            });
          }
        }
      }
      const sectionU = new Map();
      for (const cell of cells) for (const P of cell.ring) {
        if (!sectionU.has(P[1].id)) sectionU.set(P[1].id, []);
        sectionU.get(P[1].id).push(P[0]);
      }
      for (const [id, values] of sectionU) sectionU.set(id, unique(values));
      for (const cell of cells) {
        const ring = [];
        for (let k = 0; k < cell.ring.length; k++) {
          const a = cell.ring[k],
            b = cell.ring[(k + 1) % cell.ring.length];
          ring.push(a);
          if (a[1].cmp(b[1]) !== 0) continue;
          const extra = sectionU.get(a[1].id).filter(u => u.cmp(a[0]) > 0 && u.cmp(b[0]) < 0 || u.cmp(b[0]) > 0 && u.cmp(a[0]) < 0);
          if (a[0].cmp(b[0]) > 0) extra.reverse();
          for (const u of extra) ring.push([u, a[1]]);
        }
        cell.ring = ring;
      }
      const points = [],
        faces = [],
        registry = new Map(),
        edges = new Map();
      function point(u, v, h) {
        const id = context.pointKey(u, v, h);
        if (!registry.has(id)) {
          registry.set(id, points.length);
          points.push(context.localPoint(u, v, h, isA ? 'legA' : 'legB'));
        }
        return registry.get(id);
      }
      function fan(ids, reverse) {
        const center = [0, 1, 2].map(k => ids.reduce((sum, id) => sum.add(points[id][k]), q(0)).div(ids.length)),
          id = points.length;
        points.push(center);
        for (let k = 0; k < ids.length; k++) faces.push(reverse ? [id, ids[(k + 1) % ids.length], ids[k]] : [id, ids[k], ids[(k + 1) % ids.length]]);
      }
      for (const cell of cells) {
        fan(cell.ring.map(P => point(P[0], P[1], cell.height)), false);
        fan(cell.ring.map(P => point(P[0], P[1], h0)), true);
        for (let k = 0; k < cell.ring.length; k++) {
          const a = cell.ring[k],
            b = cell.ring[(k + 1) % cell.ring.length],
            key = [a.map(x => x.id).join('|'), b.map(x => x.id).join('|')].sort().join('::');
          if (!edges.has(key)) edges.set(key, []);
          edges.get(key).push({
            a,
            b,
            height: cell.height
          });
        }
      }
      for (const uses of edges.values()) {
        let high = uses[0],
          low = uses[1];
        if (low && high.height.cmp(low.height) < 0) [high, low] = [low, high];
        const bottom = low ? low.height : h0;
        if (high.height.cmp(bottom) === 0) continue;
        const a = high.a,
          b = high.b,
          levels = [bottom];
        if (floor.cmp(bottom) > 0 && floor.cmp(high.height) < 0) levels.push(floor);
        levels.push(high.height);
        const ids = [point(a[0], a[1], bottom), ...levels.map(h => point(b[0], b[1], h)), ...levels.slice(1).reverse().map(h => point(a[0], a[1], h))];
        fan(ids, false);
      }
      if (isA) for (const f of faces) [f[1], f[2]] = [f[2], f[1]];
      return {
        positions: points.flatMap(P => P.map(x => x.num())),
        indices: faces.flat()
      };
    }
    return {canUseConformingNegativeSingleLeg:eligible,build:build,canUseNoChamferNegative:eligibleFlat,buildNoChamfer:buildFlat};
}));
