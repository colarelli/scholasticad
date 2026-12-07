'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const THREE = global.THREE = require('../../../lib/threejs/three.js');
require('../../../js/helpers/PyramidGeometry.js');
const refs = require('../../../js/helpers/LessonReferences.js');
const lesson = require('../../../js/helpers/PyramidLesson.js');

test('pyramid references agree with the generator and lesson under composed transforms',()=>{
    for(let n=3;n<=12;n++){
        const profile = THREE.PyramidGeometry.getRegularBaseProfile(n);
        const g = new THREE.PyramidGeometry(profile.rawWidth*27,45,profile.rawDepth*27,1,1,1,n,true);
        const mesh = new THREE.Mesh(g);
        const baked = new THREE.Matrix4().makeScale(-1.25,1.5,1.25);
        const rotation = new THREE.Matrix4().makeRotationZ(.5);
        for(const matrix of [baked,rotation]) g.applyMatrix(matrix);
        mesh.transformations=[baked,rotation];
        const parent = new THREE.Group();
        parent.position.set(1,2,3);
        parent.rotation.y=.4;
        parent.add(mesh);
        parent.updateMatrixWorld(true);
        const referenceFrame=refs.frame(mesh);
        const axes=[0,4,8].map(i=>referenceFrame.elements.slice(i,i+3));
        const measure=lesson.measure(g.parameters,profile,axes);
        const source={referenceFrame,reference:symbol=>refs.pyramid(g.parameters,profile,symbol)};
        const reference=symbol=>refs.worldReference(source,symbol).points;
        const actual=g.vertices.map(point=>point.clone().applyMatrix4(mesh.matrixWorld));
        const isVertex=point=>actual.some(vertex=>point.distanceTo(vertex)<1e-8);
        assert.ok(reference('l').every(isVertex));
        assert.ok(reference('e').every(isVertex));
        assert.ok(reference('a')[1].distanceTo(reference('h')[1])<1e-8);
        assert.ok(reference('a')[0].distanceTo(reference('l')[0].clone().lerp(reference('l')[1],.5))<1e-8);
        for(const symbol of ['h','e','a','l','r','R']){
            const [a,b]=reference(symbol);
            assert.ok(Math.abs(a.distanceTo(b)-measure[symbol])<1e-8,`${n} lati, ${symbol}`);
        }
    }
});

test('ideal circles are closed and distinct from a base polygon',()=>{
    const p={radiusTop:15,radiusBottom:15,height:30,radialSegments:13};
    const base=refs.circular(p,{cone:false},'C');
    assert.ok(base.dashed);
    assert.deepEqual(base.points[0],base.points.at(-1));
    for(const [x,y,z] of base.points){
        assert.equal(y,15);
        assert.ok(Math.abs(Math.hypot(x,z)-15)<1e-10);
    }
    assert.equal(refs.circular(p,{cone:false},'g'),null);
    assert.deepEqual(refs.circular({...p,radiusBottom:0},{cone:true,inverted:true},'g').points,
        [[15,15,0],[0,-15,0]]);
});

test('prism base references use the canonical upper face without moving the lateral diagonal',()=>{
    const p={radiusTop:15,radiusBottom:15,height:30,radialSegments:6,thetaStart:.37};
    const profile=lesson.prismProfile(p);
    for(const symbol of ['l','R','r']){
        const reference=refs.prism(p,profile,symbol);
        assert.ok(reference.points.every(point=>point[1]===15));
        assert.ok(refs.prism(p,profile,symbol,'lower').points.every(point=>point[1]===-15));
    }
    assert.deepEqual(refs.prism(p,profile,'d').points.map(point=>point[1]),[-15,15]);
    assert.equal(refs.prism(p,profile,'r').location,'base');
    assert.equal(refs.prism(p,profile,'l').kind,'effective');
});

test('box and ellipsoid classification constrain reference semantics',()=>{
    const p={width:10,depth:12,height:20};
    assert.equal(refs.box(p,{cube:false,state:'regular'},'l'),null);
    assert.deepEqual(refs.box(p,{cube:false,state:'regular'},'D').points,[[-5,-10,6],[5,10,-6]]);
    assert.ok(refs.box(p,{cube:false,state:'ideal'},'a').dashed);
    assert.equal(refs.sphere({radius:8},'ellipsoid','C'),undefined);
    assert.deepEqual(refs.sphere({radius:8},'ellipsoid','c').points,[[0,0,0],[0,0,8]]);
    assert.deepEqual(refs.setSquare({a:50,b:30},4,'b').points,[[-25,2,15],[-25,2,-15]]);
});
