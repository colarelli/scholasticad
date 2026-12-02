(function (root, factory) {
    var api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.SetSquareConformingEvents = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    // Extended-precision scalar evaluation only. No geometry predicates, rational
    // library, coordinate lookup or scene transform enters this helper.
    var split = 134217729;
    function sum(a, b) { var s = a + b, v = s - a; return [s, (a - (s - v)) + (b - v)]; }
    function normalize(a, b) { return sum(a, b); }
    function product(a, b) {
        var p = a * b, ca = split * a, cb = split * b;
        var ah = ca - (ca - a), al = a - ah, bh = cb - (cb - b), bl = b - bh;
        return [p, ((ah * bh - p) + ah * bl + al * bh) + al * bl];
    }
    function add(a, b) { var s = sum(a[0], b[0]), t = sum(a[1], b[1]), u = sum(s[1], t[0]), v = sum(s[0], u[0]); return normalize(v[0], v[1] + u[1] + t[1]); }
    function neg(a) { return [-a[0], -a[1]]; }
    function sub(a, b) { return add(a, neg(b)); }
    function mul(a, b) { var p = product(a[0], b[0]); return normalize(p[0], p[1] + a[0] * b[1] + a[1] * b[0] + a[1] * b[1]); }
    function div(a, b) {
        var q1 = a[0] / b[0], r = sub(a, mul(b, [q1, 0])), q2 = r[0] / b[0];
        r = sub(r, mul(b, [q2, 0]));
        return add([q1, 0], add([q2, 0], [r[0] / b[0], 0]));
    }
    function decimal(value) {
        var text = String(value).toLowerCase(), parts = text.split('e'), exponent = Number(parts[1] || 0), negative = parts[0][0] === '-';
        var fixed = parts[0].replace('-', '').split('.'), digits = fixed.join(''), result = [0, 0], scale = exponent - (fixed[1] || '').length;
        for (var i = 0; i < digits.length; i++) result = add(mul(result, [10, 0]), [Number(digits[i]), 0]);
        while (scale > 0) { result = mul(result, [10, 0]); scale--; }
        while (scale < 0) { result = div(result, [10, 0]); scale++; }
        return negative ? neg(result) : result;
    }
    function number(a) { return a[0] + a[1]; }
    var sqrt2 = add([Math.SQRT2, 0], div(sub([2, 0], product(Math.SQRT2, Math.SQRT2)), [2 * Math.SQRT2, 0]));
    // Named recipe registry: aliases are declarations, never discovered by
    // rewriting algebra or by comparing geometric coordinates.
    function createScalarContext(params) {
        var definitions = new Map(), expressions = new Map(), serial = 0;
        function Scalar(value, id) { this.value = value; this.id = id; }
        Scalar.prototype.num = function () { return number(this.value); };
        Scalar.prototype.cmp = function (other) {
            other = q(other); var d = sub(this.value, other.value);
            return d[0] < 0 ? -1 : d[0] > 0 ? 1 : d[1] < 0 ? -1 : d[1] > 0 ? 1 : 0;
        };
        var operators = {add:add, sub:sub, mul:mul, div:div};
        Object.keys(operators).forEach(function (operation) {
            Scalar.prototype[operation] = function (other) {
                other = q(other);
                var key = operation + ':' + this.id + ':' + other.id;
                if (!expressions.has(key)) expressions.set(key, new Scalar(operators[operation](this.value, other.value), 'derived:' + serial++));
                return expressions.get(key);
            };
        });
        function q(value) {
            if (value instanceof Scalar) return value;
            var key = 'recipe.literal:' + String(value);
            if (!definitions.has(key)) definitions.set(key, new Scalar(decimal(value), key));
            return definitions.get(key);
        }
        function define(name, expression) {
            if (definitions.has(name)) throw new Error('Duplicate SetSquare event: ' + name);
            var value = expression(); definitions.set(name, value); return value;
        }
        function alias(name, target) {
            if (!definitions.has(target)) throw new Error('Unknown SetSquare event: ' + target);
            return define(name, function () { return definitions.get(target); });
        }
        var origin = define('body.origin', function () { return q(0); }),
            T = define('body.totalLeg', function () { return q(params.legA).add(10); }),
            center = define('body.halfLeg', function () { return T.div(2); }),
            halfWidth = define('tick.halfWidth', function () { return q(params.tickWidth).div(2); }),
            halfHeight = define('body.halfHeight', function () { return q(params.thickness).div(2); }),
            sqrt = new Scalar(sqrt2, 'recipe.sqrt2'),
            longitudinal = new Map();
        for (var i = 0; i <= Math.floor(params.legA); i++) {
            var tickCenter = define('tick[' + i + '].center', function () { return q(5 + i); });
            var lo = define('tick[' + i + '].start', function () { return tickCenter.sub(halfWidth); });
            var hi = define('tick[' + i + '].end', function () { return tickCenter.add(halfWidth); });
            // Integer public-domain identity, not a test on the computed coordinate.
            // This is the direct101 semantic resolution of the origin tick.
            if (2 * (5 + i) === params.legA + 10) {
                alias('tick[' + i + '].center.localLongitudinal', 'body.origin');
                longitudinal.set(lo.id, origin.sub(halfWidth));
                longitudinal.set(hi.id, halfWidth);
            } else {
                define('tick[' + i + '].center.localLongitudinal', function () { return tickCenter.sub(center); });
                longitudinal.set(lo.id, lo.sub(center));
                longitudinal.set(hi.id, hi.sub(center));
            }
        }
        function localPoint(u, v, height, side) {
            var along = longitudinal.has(v.id) ? longitudinal.get(v.id) : v.sub(center);
            return side === 'legA' ? [along, height, center.sub(u)] : [u.sub(center), height, origin.sub(along)];
        }
        return {q:q, sqrt2:sqrt, define:define, alias:alias, event:function(name){return definitions.get(name);}, localPoint:localPoint, origin:origin, T:T, center:center, halfHeight:halfHeight};
    }
    function createNamedContext(params) {
 const ctx=createScalarContext(params),byScalar=new Map(),named=new Map(),supports=new Map();let serial=0;
 function bind(name,scalar){if(named.has(name))throw Error('Repeated semantic event '+name);let handle=byScalar.get(scalar);if(!handle){handle=Object.freeze({eventId:name,scalar});byScalar.set(scalar,handle);}named.set(name,handle);return scalar;}
 function alias(name,target){if(!named.has(target))throw Error('Unknown semantic event '+target);return bind(name,named.get(target).scalar);}
 function handle(scalar){if(!byScalar.has(scalar))bind('section.expression['+(serial++)+']',scalar);return byScalar.get(scalar);}
 function setAt(plane,v,u){if(!supports.has(v))supports.set(v,new Map());const map=supports.get(v);if(map.has(plane)&&map.get(plane)!==u)throw Error('Conflicting support ownership');map.set(plane,u);}
 function sectionEvents({T,W,front,D,B,depths,marks}){
  bind('body.origin',ctx.origin);bind('body.total',T);bind('window.left',B);bind('chamfer.floor',front);bind('chamfer.top',D);
  setAt('outer',ctx.origin,T);setAt('outer',T,ctx.origin);
  function outerPair(name,u){bind(name+'.transverse',u);const v=bind(name+'.longitudinal',T.sub(u));setAt('outer',v,u);setAt('outer',u,v);return v;}
  const windowOther=bind('window.longitudinalEnd',W.sub(B));setAt('window',B,windowOther);setAt('window',windowOther,B);
  return[ctx.origin,T,B,windowOther,outerPair('chamfer.floorTip',front),outerPair('chamfer.topTip',D),outerPair('window.outerComplement',B),...depths.map((d,i)=>outerPair('notchDepth['+i+'].outerComplement',d)),...marks.flatMap(m=>[bind('tick['+m.index+'].sectionStart',m.lo),bind('tick['+m.index+'].sectionEnd',m.hi)])];
 }
 function supportAt(plane,v,T,W){let map=supports.get(v);if(map&&map.has(plane))return map.get(plane);const u=(plane==='outer'?T:W).sub(v);bind(plane+'.at('+handle(v).eventId+')',u);setAt(plane,v,u);return u;}
 return{...ctx,bind,alias,handle,sectionEvents,supportAt,pointKey:(u,v,h)=>[handle(u).eventId,handle(v).eventId,handle(h).eventId].join('|')};

    }
    return {create:createNamedContext};
}));
