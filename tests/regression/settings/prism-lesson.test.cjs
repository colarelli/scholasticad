'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const THREE=require('../../../lib/threejs/three.js');
const lesson=require('../../../js/helpers/PyramidLesson.js');
const p={radiusTop:40,radiusBottom:40,height:30,radialSegments:6,heightSegments:2,
    thetaStart:0.2,thetaLength:2*Math.PI,openEnded:false};
const identity=[[1,0,0],[0,1,0],[0,0,1]];
const close=(a,b,tolerance=1e-8)=>assert(Math.abs(a-b)<tolerance, a+' vs '+b);

test('prism orientation and metrics agree with the vendored cylinder generator',()=>{
    const g=new THREE.CylinderGeometry(p.radiusTop,p.radiusBottom,p.height,p.radialSegments,p.heightSegments,p.openEnded,p.thetaStart,p.thetaLength);
    const profile=lesson.prismProfile(p);
    for(const point of profile.vertices){
        assert(g.vertices.some(v=>Math.abs(v.y+p.height/2)<1e-8 &&
            Math.hypot(v.x-p.radiusBottom*point.x,v.z-p.radiusBottom*point.z)<1e-5));
    }
    const m=lesson.measurePrism(p,identity);
    assert.equal(m.state,'regular');
    assert.equal(m.l,40);
    assert.equal(m.L,7200);
    assert.equal(m.d,50);
    const area=g.faces.reduce((sum,f)=>{
        const a=g.vertices[f.a];
        return sum+g.vertices[f.b].clone().sub(a).cross(g.vertices[f.c].clone().sub(a)).length()/2;
    },0);
    close(m.S,area,0.002);
    for(const mode of ['l','R','r'])close(lesson.radius(6,mode,m[mode]),40);
});

test('prism formulas distinguish the right prism from tapers, sectors and distorted bases',()=>{
    const m=lesson.measurePrism(p,[[-2,0,0],[0,3,0],[0,0,2]]);
    assert.equal(m.state,'regular');
    assert.equal(m.R,80);
    assert.equal(m.h,90);
    assert.equal(lesson.measurePrism({...p,radiusTop:35},identity).state,'tapered');
    assert.equal(lesson.measurePrism({...p,thetaLength:Math.PI},identity).state,'section');
    assert.equal(lesson.measurePrism({...p,openEnded:true},identity).state,'section');
    assert.equal(lesson.measurePrism(p,[[2,0,0],[0,1,0],[0,0,1]]).state,'deformed');
    assert.equal(lesson.measurePrism(p,[[1,0,0],[.1,1,0],[0,0,1]]).state,'deformed');
});
