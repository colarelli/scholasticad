/* Exact Boolean output pair checks. No material-correctness certificate. */
(function (root) {
    'use strict';
    function gcd(a,b) {
        a=a<0n?-a:a;
        while(b) {
            const r=a%b;
            a=b;
            b=r;
        }
        return a||1n;
    }
    class Q {
        constructor(n,d=1n) {
            if(d<0n) {
                n=-n;
                d=-d;
            }
            const g=gcd(n,d);
            this.n=n/g;
            this.d=d/g;
            this.id=this.n+'/'+this.d;
        }
        static of(x) {
            if(x instanceof Q)return x;
            if(typeof x==='bigint')return new Q(x);
            if(x===0)return new Q(0n);
            const v=new DataView(new ArrayBuffer(8));
            v.setFloat64(0,x);
            const bits=v.getBigUint64(0);
            const e=Number((bits>>52n)&2047n);
            const m=(bits&((1n<<52n)-1n))+(e?1n<<52n:0n);
            const p=(e||1)-1075;
            const n=(bits>>63n?-1n:1n)*m;
            return p>=0?new Q(n<<BigInt(p)):new Q(n,1n<<BigInt(-p));
        }
        add(x) {
            x=Q.of(x);
            return new Q(this.n*x.d+x.n*this.d,this.d*x.d);
        }
        sub(x) {
            x=Q.of(x);
            return new Q(this.n*x.d-x.n*this.d,this.d*x.d);
        }
        mul(x) {
            x=Q.of(x);
            return new Q(this.n*x.n,this.d*x.d);
        }
        div(x) {
            x=Q.of(x);
            if(!x.n)throw Error('zero divisor');
            return new Q(this.n*x.d,this.d*x.n);
        }
        cmp(x) {
            x=Q.of(x);
            const t=this.n*x.d-x.n*this.d;
            return t<0n?-1:t>0n?1:0;
        }
        num() {
            return Number(this.n)/Number(this.d);
        }
    }
    const q = Q.of;
    const vsub=(a,b)=>a.map((x,i)=>x.sub(b[i]));
    const vcross=(a,b)=>[a[1].mul(b[2]).sub(a[2].mul(b[1])),a[2].mul(b[0]).sub(a[0].mul(b[2])),a[0].mul(b[1]).sub(a[1].mul(b[0]))];
    const vdot=(a,b)=>a.reduce((s,x,i)=>s.add(x.mul(b[i])),q(0));
    function pkey(p) {
        return p.map(x=>q(x).id).join(',');
    }
    function exactPointOnTriangle(point,tri) {
        const [a,b,c]=tri.map(t=>t.map(q));
        const n=vcross(vsub(b,a),vsub(c,a));
        const abs=x=>x.cmp(0)<0?x.mul(-1):x;
        if(vdot(vsub(point,a),n).n!==0n)return false;
        let axis=0;
        for(let i=1;i<3;i++)if(abs(n[i]).cmp(abs(n[axis]))>0)axis=i;
        const keep=[0,1,2].filter(i=>i!==axis);
        const p=keep.map(i=>point[i]);
        const ps=[a,b,c].map(t=>keep.map(i=>t[i]));
        const s=ps.map((x,i)=>ps[(i+1)%3][0].sub(x[0]).mul(p[1].sub(x[1])).sub(ps[(i+1)%3][1].sub(x[1]).mul(p[0].sub(x[0]))).cmp(0));
        return s.every(x=>x>=0)||s.every(x=>x<=0);
    }
    function orient2(a,b,c) {
        return b[0].sub(a[0]).mul(c[1].sub(a[1])).sub(b[1].sub(a[1]).mul(c[0].sub(a[0])));
    }
    function pointOnSeg2(p,a,b) {
        return orient2(a,b,p).n===0n&&p[0].cmp(a[0].cmp(b[0])<0?a[0]:b[0])>=0&&p[0].cmp(a[0].cmp(b[0])>0?a[0]:b[0])<=0&&p[1].cmp(a[1].cmp(b[1])<0?a[1]:b[1])>=0&&p[1].cmp(a[1].cmp(b[1])>0?a[1]:b[1])<=0;
    }
    function pointOnSeg3(p,a,b) {
        const d=vsub(b,a);
        const r=vsub(p,a);
        if(vcross(d,r).some(x=>x.n!==0n))return false;
        const dd=vdot(d,d);
        const t=vdot(r,d);
        return t.cmp(0)>=0&&t.cmp(dd)<=0;
    }
    function pointInTri2(p,t) {
        const s=[orient2(t[0],t[1],p).cmp(0),orient2(t[1],t[2],p).cmp(0),orient2(t[2],t[0],p).cmp(0)];
        return s.every(x=>x>=0)||s.every(x=>x<=0);
    }
    function segInt2(a,b,c,d) {
        const r=vsub(b,a);
        const s=vsub(d,c);
        const den=r[0].mul(s[1]).sub(r[1].mul(s[0]));
        const ca=vsub(c,a);
        const out=[];
        if(den.n!==0n) {
            const t=ca[0].mul(s[1]).sub(ca[1].mul(s[0])).div(den);
            const u=ca[0].mul(r[1]).sub(ca[1].mul(r[0])).div(den);
            if(t.cmp(0)>=0&&t.cmp(1)<=0&&u.cmp(0)>=0&&u.cmp(1)<=0)out.push(a.map((x,i)=>x.add(r[i].mul(t))));
            return out;
        }
        if(ca[0].mul(r[1]).sub(ca[1].mul(r[0])).n!==0n)return out;
        for(const p of[a,b,c,d])if(pointOnSeg2(p,a,b)&&pointOnSeg2(p,c,d)&&!out.some(x=>pkey(x)===pkey(p)))out.push(p);
        return out;
    }
    function triIntersectPoints(t1,t2) {
        const n1=vcross(vsub(t1[1],t1[0]),vsub(t1[2],t1[0]));
        const n2=vcross(vsub(t2[1],t2[0]),vsub(t2[2],t2[0]));
        const parallel=vcross(n1,n2).every(x=>x.n===0n);
        const dist=vdot(vsub(t2[0],t1[0]),n1);
        const out=new Map();
        const put=p=>out.set(pkey(p),p);
        if(parallel&&dist.n===0n) {
            const abs=x=>x.cmp(0)<0?x.mul(-1):x;
            let axis=0;
            for(let i=1;i<3;i++)if(abs(n1[i]).cmp(abs(n1[axis]))>0)axis=i;
            const keep=[0,1,2].filter(i=>i!==axis);
            const p2=t=>t.map(p=>keep.map(k=>p[k]));
            const a=p2(t1);
            const b=p2(t2);
            for(let i=0;i<3;i++) {
                if(pointInTri2(a[i],b))put(t1[i]);
                if(pointInTri2(b[i],a))put(t2[i]);
                for(let j=0;j<3;j++) {
                    for(const p of segInt2(a[i],a[(i+1)%3],b[j],b[(j+1)%3])) {
                        const segA=t1[i];
                        const segB=t1[(i+1)%3];
                        const d3=vsub(segB,segA);
                        const delta=p[0].sub(a[i][0]);
                        const param=d3[keep[0]].n!==0n?delta.div(d3[keep[0]]):p[1].sub(a[i][1]).div(d3[keep[1]]);
                        put(segA.map((x,k)=>x.add(d3[k].mul(param))));
                    }
                }
            }
            return {
                kind:'coplanar',points:[...out.values()]
            }
            ;
        }
        const cuts=(tri,other,n)=> {
            const plane=vdot(n,other[0]);
            for(let i=0;i<3;i++) {
                const a=tri[i];
                const b=tri[(i+1)%3];
                const da=vdot(n,a).sub(plane);
                const db=vdot(n,b).sub(plane);
                if(da.n===0n&&exactPointOnTriangle(a,other))put(a);
                if(db.n===0n&&exactPointOnTriangle(b,other))put(b);
                if(da.cmp(0)*db.cmp(0)<0) {
                    const t=da.div(da.sub(db));
                    const p=a.map((x,k)=>x.add(b[k].sub(x).mul(t)));
                    if(exactPointOnTriangle(p,other))put(p);
                }
            }
        }
        ;
        cuts(t1,t2,n2);
        cuts(t2,t1,n1);
        return {
            kind:'transverse',points:[...out.values()]
        }
        ;
    }

    const subtractInt = (a, b) => a.map((value, axis) => value - b[axis]);
    const crossInt = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const dotInt = (a, b) => a.reduce((sum, value, axis) => sum + value * b[axis], 0n);
    const clock = () => performance.now();

    function disjoint(a, b) {
        return a.hi[0] < b.lo[0] || b.hi[0] < a.lo[0] ||
            a.hi[1] < b.lo[1] || b.hi[1] < a.lo[1] ||
            a.hi[2] < b.lo[2] || b.hi[2] < a.lo[2];
    }

    function tree(rows) {
        const node = {
            lo: [0, 1, 2].map(axis => rows.reduce((bound, row) => Math.min(bound, row.lo[axis]), Infinity)),
            hi: [0, 1, 2].map(axis => rows.reduce((bound, row) => Math.max(bound, row.hi[axis]), -Infinity)),
            size: rows.length
        };
        if (rows.length <= 8) {
            node.rows = rows;
            return node;
        }
        const extents = node.hi.map((value, axis) => value - node.lo[axis]);
        const axis = extents.indexOf(Math.max(...extents));
        rows.sort((a, b) => (a.lo[axis] + a.hi[axis]) - (b.lo[axis] + b.hi[axis]) || a.face - b.face);
        const middle = Math.floor(rows.length / 2);
        node.left = tree(rows.slice(0, middle));
        node.right = tree(rows.slice(middle));
        return node;
    }

    // Screen in double precision, ahead of the exact predicates. It settles a pair
    // only when a plane certainly keeps the two triangles apart, save for a corner
    // or an edge they share. classify answers DISJOINT or LEGAL to every such pair,
    // so skipping it cannot change a verdict. All other pairs still go through it.
    //
    // ROUNDING is no geometric tolerance: it bounds the error of the computed signs.
    // They are sums of products of coordinate differences. With Float32 coordinates
    // nothing overflows or underflows, and no product meets more than 11 roundings,
    // which keeps the result within 1.3e-15 times the sum of the absolute products.
    const ROUNDING = 1e-14;

    function doubleScreen(positions, indices) {
        const corners = new Float64Array(3 * indices.length);
        const planes = new Float64Array(8 * indices.length);
        const axis = new Float64Array(6);
        // Next to each component a vector carries the sum of its absolute products.
        const edge = (from, to) => {
            const x = corners[to] - corners[from];
            const y = corners[to + 1] - corners[from + 1];
            const z = corners[to + 2] - corners[from + 2];
            return [x, y, z, Math.abs(x), Math.abs(y), Math.abs(z)];
        };
        const cross = (u, v) => [
            u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0],
            u[4] * v[5] + u[5] * v[4], u[5] * v[3] + u[3] * v[5], u[3] * v[4] + u[4] * v[3]
        ];
        // Side of the plane through corner `from` where corner `to` certainly lies, or 0.
        const side = (normals, at, from, to) => {
            const x = corners[to] - corners[from];
            const y = corners[to + 1] - corners[from + 1];
            const z = corners[to + 2] - corners[from + 2];
            const value = normals[at] * x + normals[at + 1] * y + normals[at + 2] * z;
            const error = ROUNDING * (normals[at + 3] * Math.abs(x) + normals[at + 4] * Math.abs(y) + normals[at + 5] * Math.abs(z));
            return value > error ? 1 : value < -error ? -1 : 0;
        };
        indices.forEach((vertex, index) => {
            for (let k = 0; k < 3; k++) corners[3 * index + k] = positions[3 * vertex + k];
        });
        // The planes of integerScreen: 0 is the face, k the one through the edge that
        // faces corner k - 1. The latter are square to the face and point inwards.
        for (let face = 0; 3 * face < indices.length; face++) {
            const start = 9 * face;
            const normal = cross(edge(start, start + 3), edge(start, start + 6));
            planes.set(normal, 24 * face);
            for (let k = 1; k <= 3; k++) {
                planes.set(cross(normal, edge(start + 3 * (k % 3), start + 3 * ((k + 1) % 3))), 24 * face + 6 * k);
            }
        }

        // The rule of integerScreen for one plane of `source`. A shared corner lies
        // exactly on every plane of `source` but the one through the edge facing it.
        function planeSeparates(source, plane, target) {
            let positive = false;
            let negative = false;
            for (let i = 0; i < 3; i++) {
                const sign = side(planes, 24 * source.face + 6 * plane, 9 * source.face + 3 * (plane % 3), 9 * target.face + 3 * i);
                if (sign === 0) {
                    const corner = source.ids.indexOf(target.ids[i]);
                    if (corner < 0 || corner === plane - 1) return false;
                } else if (sign < 0) negative = true;
                else positive = true;
                if (positive && (negative || plane > 0)) return false;
            }
            return positive || negative;
        }

        // The axes of classify, square to an edge of each triangle. When both third
        // corners lie beyond their edge, away from the other triangle, the triangles
        // are apart if the edges are, and edges that share a corner meet only there.
        function edgesSeparate(a, b) {
            for (let i = 0; i < 3; i++) {
                for (let j = 0; j < 3; j++) {
                    const fromA = 9 * a.face + 3 * ((i + 1) % 3);
                    const fromB = 9 * b.face + 3 * ((j + 1) % 3);
                    axis.set(cross(edge(fromA, 9 * a.face + 3 * ((i + 2) % 3)), edge(fromB, 9 * b.face + 3 * ((j + 2) % 3))));
                    const behind = side(axis, 0, fromA, 9 * a.face + 3 * i);
                    if (behind === 0 || side(axis, 0, fromB, 9 * b.face + 3 * j) !== -behind) continue;
                    if (side(axis, 0, fromA, fromB) === -behind) return true;
                    if (a.ids.some((id, k) => k !== i && id !== b.ids[j] && b.ids.includes(id))) return true;
                }
            }
            return false;
        }

        return (a, b) => {
            for (let plane = 0; plane <= 3; plane++) {
                if (planeSeparates(a, plane, b) || planeSeparates(b, plane, a)) return true;
            }
            return edgesSeparate(a, b);
        };
    }

    function integerScreen(a, b, shared) {
        for (const [source, target] of [[a, b], [b, a]]) {
            for (const plane of source.planes) {
                const signs = target.integerPoints.map(point => dotInt(plane.n, point) - plane.c);
                const positive = signs.some(value => value > 0n);
                const negative = signs.some(value => value < 0n);
                const zeroIndices = signs.map((value, index) => value === 0n ? index : -1).filter(index => index >= 0);
                if ((positive && negative) || zeroIndices.length === 3 || (!plane.twoSided && positive)) continue;
                if (!zeroIndices.length) return 'DISJOINT';
                if (zeroIndices.every(index => shared.includes(target.ids[index]))) return 'LEGAL';
            }
        }
        return null;
    }

    function classify(a, b, metrics) {
        const shared = a.ids.filter(id => b.ids.includes(id));
        // Two non-coplanar triangles with the same complete edge cannot meet
        // anywhere else: their plane intersection is precisely that edge line.
        if (shared.length === 2) {
            const opposite = b.integerPoints[b.ids.findIndex(id => !shared.includes(id))];
            if (dotInt(a.planes[0].n, opposite) !== a.planes[0].c) return {kind: 'LEGAL'};
        }
        const screen = integerScreen(a, b, shared);
        metrics.integerPredicates++;
        if (screen) return {kind: screen};
        // Remaining edge-cross-edge separating axes exclude skew disjoint
        // triangles exactly. They are filters only, never proof of invalidity.
        for (let first = 0; first < 3; first++) {
            for (let second = 0; second < 3; second++) {
                const axis = crossInt(subtractInt(a.integerPoints[(first + 1) % 3], a.integerPoints[first]),
                    subtractInt(b.integerPoints[(second + 1) % 3], b.integerPoints[second]));
                if (axis.every(value => value === 0n)) continue;
                const projectA = a.integerPoints.map(point => dotInt(axis, point));
                const projectB = b.integerPoints.map(point => dotInt(axis, point));
                const min = values => values.reduce((bound, value) => value < bound ? value : bound);
                const max = values => values.reduce((bound, value) => value > bound ? value : bound);
                if (max(projectA) < min(projectB) || max(projectB) < min(projectA)) return {kind: 'DISJOINT'};
            }
        }
        metrics.rationalPredicates++;
        const intersection = triIntersectPoints(a.points, b.points);
        if (!intersection.points.length) return {kind: 'DISJOINT'};
        const allowed = point => shared.length === 1 && pkey(point) === pkey(a.points[a.ids.indexOf(shared[0])])
            || shared.length === 2 && pointOnSeg3(point, a.points[a.ids.indexOf(shared[0])], a.points[a.ids.indexOf(shared[1])]);
        if (intersection.points.every(allowed)) return {kind: 'LEGAL'};
        const points = intersection.points;
        const positiveLength = points.some(point => pkey(point) !== pkey(points[0]));
        const positiveArea = points.length >= 3 && points.slice(2).some(point => vcross(vsub(points[1], points[0]), vsub(point, points[0])).some(value => value.n !== 0n));
        const middle = positiveLength ? points[0].map((value, axis) => value.add(points[1][axis]).div(2)) : null;
        const strictlyInside = triangle => {
            const normal = vcross(vsub(triangle[1], triangle[0]), vsub(triangle[2], triangle[0]));
            return triangle.every((point, index) => vdot(vcross(vsub(triangle[(index + 1) % 3], point), vsub(middle, point)), normal).cmp(0) > 0);
        };
        const penetratesFace = middle && (strictlyInside(a.points) || strictlyInside(b.points));
        if ((intersection.kind === 'coplanar' && positiveArea) || (intersection.kind === 'transverse' && positiveLength && penetratesFace)) {
            return {kind: 'DEFINITE_INVALID', relation: intersection.kind, faces: [a.face, b.face],
                shared, points: points.map(point => point.map(value => value.id))};
        }
        return {kind: 'INDETERMINATE', relation: intersection.kind, faces: [a.face, b.face],
            shared, points: points.map(point => point.map(value => value.id))};
    }

    function inspect(raw, options = {}) {
        const started = clock();
        const budgetMs = options.budgetMs === undefined ? 5000 : options.budgetMs;
        const metrics = {candidatePairs: 0, integerPredicates: 0, rationalPredicates: 0, nodePairs: 0,
            buildMs: 0, broadphaseMs: 0, narrowphaseMs: 0};
        const positions = raw.positions;
        const indices = raw.triVerts;
        const incomplete = reason => ({outcome: 'INDETERMINATE', reason, metrics, totalMs: clock() - started});
        // A budget limit means incomplete verification, never a geometric proof.
        if (budgetMs <= 0) return incomplete('RESOURCE_BUDGET');
        if (!positions || !indices || positions.length % 3 || indices.length % 3 || !indices.length) return incomplete('UNSUPPORTED_LAYOUT');
        if (Array.from(positions).some(value => !Number.isFinite(value) || Math.fround(value) !== value)) return incomplete('REQUIRES_FINITE_FLOAT32');
        if (Array.from(indices).some(value => !Number.isInteger(value) || value < 0 || value * 3 >= positions.length)) return incomplete('INVALID_INDEX_DEFER_TO_118');
        const points = [];
        const ids = [];
        const coordinateIds = new Map();
        let scale = 1n;
        for (let offset = 0; offset < positions.length; offset += 3) {
            if (offset % 768 === 0 && clock() - started > budgetMs) return incomplete('RESOURCE_BUDGET');
            const numeric = Array.from(positions.slice(offset, offset + 3));
            const key = numeric.join(',');
            if (!coordinateIds.has(key)) coordinateIds.set(key, coordinateIds.size);
            ids.push(coordinateIds.get(key));
            const point = numeric.map(q);
            points.push(point);
            for (const value of point) if (value.d > scale) scale = value.d;
        }
        const integerPoints = points.map(point => point.map(value => value.n * (scale / value.d)));
        const rows = [];
        for (let offset = 0; offset < indices.length; offset += 3) {
            if (offset % 768 === 0 && clock() - started > budgetMs) return incomplete('RESOURCE_BUDGET');
            const vertexIndices = Array.from(indices.slice(offset, offset + 3));
            const integer = vertexIndices.map(index => integerPoints[index]);
            const n = crossInt(subtractInt(integer[1], integer[0]), subtractInt(integer[2], integer[0]));
            if (n.every(value => value === 0n)) return incomplete('DEGENERATE_DEFER_TO_118');
            const planes = [{n, c: dotInt(n, integer[0]), twoSided: true}];
            integer.forEach((point, index) => {
                const inward = crossInt(n, subtractInt(integer[(index + 1) % 3], point));
                planes.push({n: inward, c: dotInt(inward, point), twoSided: false});
            });
            rows.push({face: offset / 3, ids: vertexIndices.map(index => ids[index]),
                points: vertexIndices.map(index => points[index]), integerPoints: integer, planes,
                lo: [0, 1, 2].map(axis => Math.min(...vertexIndices.map(index => positions[index * 3 + axis]))),
                hi: [0, 1, 2].map(axis => Math.max(...vertexIndices.map(index => positions[index * 3 + axis]))) });
        }
        const settled = doubleScreen(positions, indices);
        const bvh = tree(rows.slice());
        metrics.buildMs = clock() - started;
        const witnesses = [];
        const ambiguousWitnesses = [];
        let ambiguous = 0;
        let stopped = false;
        let budgetExceeded = false;
        const pair = (a, b) => {
            if (disjoint(a, b)) return;
            metrics.candidatePairs++;
            if (metrics.candidatePairs % 256 === 0 && clock() - started > budgetMs) {
                budgetExceeded = true;
                stopped = true;
                return;
            }
            if (settled(a, b)) return;
            const before = clock();
            const result = classify(a, b, metrics);
            metrics.narrowphaseMs += clock() - before;
            if (result.kind === 'INDETERMINATE') {
                ambiguous++;
                if (options.collectAll) ambiguousWitnesses.push(result);
            }
            if (result.kind === 'DEFINITE_INVALID') {
                witnesses.push(result);
                stopped = !options.collectAll;
            }
        };
        const visit = (a, b) => {
            if (stopped || disjoint(a, b)) return;
            metrics.nodePairs++;
            if (metrics.nodePairs % 256 === 0 && clock() - started > budgetMs) {
                budgetExceeded = true;
                stopped = true;
                return;
            }
            if (a === b) {
                if (a.rows) {
                    for (let i = 0; i < a.rows.length && !stopped; i++) {
                        for (let j = i + 1; j < a.rows.length && !stopped; j++) pair(a.rows[i], a.rows[j]);
                    }
                } else {
                    visit(a.left, a.left);
                    visit(a.left, a.right);
                    visit(a.right, a.right);
                }
            } else if (a.rows && b.rows) {
                for (const first of a.rows) {
                    for (const second of b.rows) {
                        if (stopped) return;
                        pair(first, second);
                    }
                }
            } else if (!a.rows && (b.rows || a.size >= b.size)) {
                visit(a.left, b);
                visit(a.right, b);
            } else {
                visit(a, b.left);
                visit(a, b.right);
            }
        };
        const searching = clock();
        visit(bvh, bvh);
        metrics.broadphaseMs = clock() - searching - metrics.narrowphaseMs;
        if (budgetExceeded) return incomplete('RESOURCE_BUDGET');
        return {outcome: witnesses.length ? 'DEFINITE_INVALID' : ambiguous ? 'INDETERMINATE' : 'NO_DEFINITE_DEFECT_FOUND',
            witnesses, ambiguousPairs: ambiguous, ambiguousWitnesses, triangles: rows.length, vertices: points.length,
            theoreticalPairs: rows.length * (rows.length - 1) / 2, metrics, totalMs: clock() - started};
    }
    const api = {inspect};
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.BooleanOutputSafetyGate = api;
})(typeof self !== 'undefined' ? self : globalThis);
