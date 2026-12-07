(function(root){
    'use strict';
    function frame(mesh){
        const result = mesh.matrixWorld.clone().identity();
        (mesh.transformations || []).forEach(matrix => result.premultiply(matrix));
        return result.premultiply(mesh.matrixWorld);
    }

    function pyramid(parameters, profile, symbol){
        const {width, height, depth} = parameters;
        const y = -height / 2;
        const point = vertex => [vertex.x * width / profile.rawWidth, y, vertex.z * depth / profile.rawDepth];
        const first = point(profile.vertices[0]), second = point(profile.vertices[1]);
        const center = [0,y,0], top = [0,-y,0];
        const middle = first.map((value,i) => (value + second[i]) / 2);
        const segments = {l:[first,second], R:[center,first], r:[center,middle],
            h:[center,top], a:[middle,top], e:[first,top]};
        const internal = ['R','r','h'].includes(symbol);
        return segments[symbol] && {points:segments[symbol], dashed:internal, kind:internal?'internal':'effective'};
    }

    function worldReference(lesson,symbol){
        if(!lesson?.reference) return null;
        if(lesson.cachedReference?.symbol === symbol) return lesson.cachedReference;
        const reference = lesson.reference(symbol);
        if(!reference) return null;
        const points = reference.points.map(point =>
            new THREE.Vector3(...point).applyMatrix4(lesson.referenceFrame));
        const anchor = (reference.anchor
            ? new THREE.Vector3(...reference.anchor).applyMatrix4(lesson.referenceFrame)
            : points[0].clone().lerp(points[points.length - 1],.5));
        return lesson.cachedReference = {...reference,points,anchor,symbol};
    }

    function prism(p,profile,symbol){
        const y = p.height / 2;
        const point = v => [v.x * p.radiusTop,y,v.z * p.radiusTop];
        const first = point(profile.vertices[0]), second = point(profile.vertices[1]);
        const center = [0,y,0], middle = first.map((value,i)=>(value+second[i])/2);
        const lower = vertex => [vertex[0],-y,vertex[2]];
        const segments = {l:[first,second],R:[center,first],r:[center,middle],h:[lower(second),second],d:[lower(first),second]};
        const internal = ['R','r'].includes(symbol);
        return segments[symbol] && {points:segments[symbol],dashed:internal,kind:internal?'internal':'effective',
            upperBase:['l','R','r'].includes(symbol)};
    }

    function circle(radius,y){
        const points = Array.from({length:96},(_,i)=>{
            const angle = 2*Math.PI*i/96;
            return [radius*Math.cos(angle),y,radius*Math.sin(angle)];
        });
        points.push(points[0]);
        return {points,dashed:true,kind:'ideal',anchor:[radius,y,0]};
    }

    function circular(p,m,symbol){
        const radius = p.radius ?? Math.max(p.radiusTop,p.radiusBottom);
        const y = p.height/2 * (!m.cone || m.inverted ? 1 : -1);
        const center = [0,y,0], rim = [radius,y,0], top = [0,-y,0];
        const segments = {R:[center,rim],D:[[-radius,y,0],rim],h:[center,top],g:[rim,top]};
        if(symbol === 'C') return {...circle(radius,y),upperBase:!m.cone};
        if(symbol === 'g' && !m.cone) return null;
        return segments[symbol] && {
            points:segments[symbol],dashed:true,label:{R:'r',D:'d'}[symbol],
            kind:symbol==='h'?'internal':'ideal',upperBase:!m.cone&&['R','D'].includes(symbol)
        };
    }

    function box(p,m,symbol){
        const x=p.width/2,y=p.height/2,z=p.depth/2;
        const start=[-x,-y,z], right=[x,-y,z], corner=[x,-y,-z], upper=[x,y,-z];
        if(symbol==='l' && !m.cube || m.cube && ['a','b','h','dh','bh'].includes(symbol)) return null;
        const segments={l:[start,right],a:[start,right],b:[right,corner],h:[corner,upper],
            d:[start,corner],D:[start,upper],dh:[[-x,-y,-z],upper],bh:[right,upper]};
        const kind=m.state==='ideal'?'ideal':symbol==='D'?'internal':'effective';
        return segments[symbol] && {points:segments[symbol],dashed:kind!=='effective',kind};
    }

    function sphere(p,state,symbol){
        const r=p.radius||1;
        const center=[0,0,0];
        if(state==='ellipsoid'){
            const end={a:[r,0,0],b:[0,r,0],c:[0,0,r]}[symbol];
            return end && {points:[center,end],dashed:true,kind:'ideal'};
        }
        if(symbol==='C') return circle(r,0);
        const segments={r:[center,[.8*r,.6*r,0]],d:[[0,-r,0],[0,r,0]]};
        return segments[symbol] && {points:segments[symbol],dashed:true,kind:'ideal'};
    }

    function setSquare(m,thickness,symbol){
        const y=thickness/2;
        const origin=[-m.a/2,y,m.b/2], endA=[m.a/2,y,m.b/2], endB=[-m.a/2,y,-m.b/2];
        const segments={a:[origin,endA],b:[origin,endB],c:[endA,endB]};
        return segments[symbol] && {points:segments[symbol],dashed:true,kind:'ideal'};
    }

    const api = {frame,pyramid,prism,circular,box,sphere,setSquare,worldReference};
    if(typeof module === 'object' && module.exports) module.exports = api;
    else root.ScholastiCADLessonReferences = api;
})(globalThis);
