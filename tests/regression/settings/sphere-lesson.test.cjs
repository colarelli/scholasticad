'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {measure,radius,grid}=require('../../../js/helpers/SphereLesson.js');
const axes=[[1,0,0],[0,1,0],[0,0,1]];
const p={radius:3,widthSegments:24,heightSegments:24};
const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-12);

test('Sphere formulas and all five inverse conversions preserve the canonical radius',()=>{
    const m=measure(p,axes);
    assert.equal(m.d,6);
    near(m.C,6*Math.PI);
    near(m.S,36*Math.PI);
    near(m.V,36*Math.PI);
    for(const mode of ['r','d','C','S','V'])near(radius(mode,m[mode]),3);
    assert(Number.isNaN(radius('V',-1)));
});

test('Uniform reflections preserve the sphere and unequal orthogonal scales give an ellipsoid',()=>{
    const sphere=measure(p,[[0,-2,0],[2,0,0],[0,0,-2]]);
    assert.deepEqual([sphere.state,sphere.r],['sphere',6]);
    const ellipsoid=measure(p,[[0,-2,0],[1,0,0],[0,0,-3]]);
    assert.deepEqual([ellipsoid.state,ellipsoid.a,ellipsoid.b,ellipsoid.c],['ellipsoid',6,3,9]);
    near(ellipsoid.V,216*Math.PI);
    assert.equal(measure({...p,thetaLength:Math.PI/2},axes).state,'partial');
    assert.equal(measure({...p,phiStart:.75,phiLength:2*Math.PI},axes).state,'sphere');
    assert.equal(measure(p,[[1,0,0],[1,1,0],[0,0,1]]).state,'deformed');
    assert.equal(measure(p,axes,true).state,'modified');
});

test('The grid follows the effective generator resolution in both directions',()=>{
    const low=measure({...p,widthSegments:1,heightSegments:1},axes);
    assert.deepEqual([low.columns,low.rows],[3,2]);
    const defaults=measure({radius:3},axes);
    assert.deepEqual([defaults.columns,defaults.rows],[8,6]);
    assert.notEqual(grid(low),grid({...low,columns:4}));
    assert.notEqual(grid(low),grid({...low,rows:3}));
    assert.notEqual(grid(low),grid({...low,phiStart:.4}));
    assert.equal(grid({...low,columns:101}),'');
});

test('Vendor mesh uses two polar fans and two triangles per interior cell',()=>{
    const THREE=require('../../../lib/threejs/three.js');
    for(const [columns,rows] of [[3,2],[8,6],[24,24]]){
        const geometry=new THREE.SphereGeometry(p.radius,columns,rows);
        assert.equal(geometry.faces.length,2*columns*(rows-1));
        assert.equal(geometry.vertices.length,columns*(rows-1)+2);
        assert(geometry.vertices.every(v=>Math.abs(v.length()-p.radius)<3e-7));
    }
});

test('Analytic volume agrees with signed tetrahedra from the shipped generator',()=>{
    const THREE=require('../../../lib/threejs/three.js');
    for(const [n,m] of [[3,2],[4,3],[8,6],[24,24],[48,12],[100,100]]){
        const g=new THREE.SphereGeometry(3,n,m,.37,2*Math.PI,0,Math.PI);
        const fromMesh=Math.abs(g.faces.reduce((sum,{a,b,c})=>
            sum+g.vertices[a].dot(g.vertices[b].clone().cross(g.vertices[c]))/6,0));
        const measured=measure(g.parameters,axes);
        const ideal=4*Math.PI*27/3;
        assert(Math.abs(fromMesh-measured.meshV)<ideal*8e-8);
        assert(measured.meshDifference>0);
    }
    const legacy=measure({radius:3},axes);
    assert.equal(legacy.meshV,measure({radius:3,widthSegments:8,heightSegments:6},axes).meshV);
    assert.equal(measure({...p,phiLength:Math.PI},axes).meshV,undefined);
    assert.equal(measure(p,[[1,0,0],[0,2,0],[0,0,1]]).meshV,undefined);
});
