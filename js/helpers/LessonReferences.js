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
        return segments[symbol] && {points:segments[symbol], dashed:['R','r','h'].includes(symbol)};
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

    const api = {frame,pyramid,worldReference};
    if(typeof module === 'object' && module.exports) module.exports = api;
    else root.ScholastiCADLessonReferences = api;
})(globalThis);
