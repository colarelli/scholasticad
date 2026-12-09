'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const THREE=global.THREE=require('../../../lib/threejs/three.js');
require('../../../js/helpers/LessonFraming.js');
const api=global.ScholastiCADLessonFraming;

test('a triangle can fit in the viewport while collapsing into one segment',()=>{
    const vertices=[[0,0,0],[0,55,0],[55,0,0]].map(p=>new THREE.Vector3(...p));
    const ref={vertices,location:'volume',kind:'effective'};
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(55,55,55));
    mesh.updateMatrixWorld(true);
    const camera=new THREE.PerspectiveCamera(45,1024/600,1,1000);
    camera.position.set(160,20,0);
    camera.lookAt(new THREE.Vector3(22,20,0));
    camera.updateMatrixWorld(true);
    const plane=api.plane(ref,new THREE.Vector3());
    const initial=api.screen(camera,plane,1024,600);
    assert.ok(initial.safe);
    assert.ok(!initial.recognizable);
    const frame=api.pose(ref,mesh,camera,1024,600);
    assert.ok(frame);
    camera.position.copy(frame.position);
    camera.lookAt(frame.target);
    camera.updateMatrixWorld(true);
    const result=api.screen(camera,plane,1024,600);
    assert.ok(result.recognizable&&result.altitude>=18);
    const incidence=Math.abs(camera.getWorldDirection(new THREE.Vector3()).dot(plane.normal));
    assert.ok(incidence>.8&&incidence<.99);
});

test('single references and degenerate regions never produce a planar frame',()=>{
    const points=[[0,0,0],[1,0,0],[2,0,0]].map(p=>new THREE.Vector3(...p));
    assert.equal(api.plane({points},new THREE.Vector3()),null);
    assert.equal(api.plane({vertices:points},new THREE.Vector3()),null);
    assert.equal(api.plane({kind:'nominal',closed:true,points},new THREE.Vector3()),null);
});
