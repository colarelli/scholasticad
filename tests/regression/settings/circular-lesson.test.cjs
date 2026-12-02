'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const api=require('../../../js/helpers/PyramidLesson.js');
const axes=[[1,0,0],[0,1,0],[0,0,1]];
const cylinder={radiusTop:10,radiusBottom:10,height:20,radialSegments:48,thetaStart:.3,thetaLength:2*Math.PI,openEnded:false};
const close=(a,b)=>assert(Math.abs(a-b)<1e-10);
test('circle constructions and ideal cylinder and cone measures agree',()=>{
    const c=api.measureCircular(cylinder,axes,false);
    const k=api.measureCircular({...cylinder,radius:10},axes,true);
    assert.equal(c.cone,false);
    assert.equal(k.cone,true);
    close(c.V,3*k.V);
    close(c.L,400*Math.PI);
    close(k.g,Math.hypot(10,20));
    for(const mode of ['R','D','C','B'])close(api.circularRadius(mode,c[mode]),10);
});
test('the cylinder family admits either apex and excludes frusta, sectors and open bases',()=>{
    assert.equal(api.measureCircular({...cylinder,radiusTop:0},axes,false).cone,true);
    assert.equal(api.measureCircular({...cylinder,radiusBottom:0},axes,false).inverted,true);
    assert.equal(api.measureCircular({...cylinder,radiusTop:4},axes,false).state,'tapered');
    assert.equal(api.measureCircular({...cylinder,thetaLength:Math.PI},axes,false).state,'section');
    assert.equal(api.measureCircular({...cylinder,openEnded:true},axes,false).state,'section');
});
test('the polygon estimate approaches the ideal and a proportional planar scale preserves it',()=>{
    const eight=api.measureCircular({...cylinder,radialSegments:8},axes,false);
    const fortyEight=api.measureCircular(cylinder,axes,false);
    assert(eight.meshV<fortyEight.meshV&&fortyEight.meshV<fortyEight.V);
    close(eight.meshDifference,100*(1-eight.meshV/eight.V));
    assert.equal(api.circularDiagram(eight).meshPolygon.split(' ').length,8);
    assert.equal(api.circularDiagram(fortyEight).meshPolygon.split(' ').length,48);
    const reflected=api.measureCircular(cylinder,[[-2,0,0],[0,3,0],[0,0,2]],false);
    close(reflected.V,12*fortyEight.V);
    assert.equal(api.measureCircular(cylinder,[[2,0,0],[0,1,0],[0,0,1]],false).state,'deformed');
});

test('illustrated nets retain one scale across short, tall and very slender solids',()=>{
    for(const height of [0.1,5,20,60,500]){
        const cylinderModel=api.measureCircular({...cylinder,height},axes,false);
        const c=api.circularNet(cylinderModel);
        close(c.w/c.r,2*Math.PI);
        close(c.h/c.r,height/cylinderModel.R);
        assert(c.upper+c.r<c.y && c.y+c.h<c.lower-c.r);
        assert(c.x>=0 && c.x+c.w<=156 && c.upper-c.r>=0 && c.lower+c.r<=144);
        const coneModel=api.measureCircular({...cylinder,radius:10,height},axes,true);
        const k=api.circularNet(coneModel);
        close(k.g/k.r,coneModel.g/coneModel.R);
        close(k.g*k.angleDegrees*Math.PI/180,2*Math.PI*k.r);
        assert(k.baseY+k.r<=144 && !k.sector.includes('NaN'));
    }
});

test('polygon measures are the perimeter and area of the inscribed base',()=>{
    for(const n of [3,4,6,8,12,24,48]){
        const m=api.measureCircular({...cylinder,radialSegments:n},axes,false);
        close(m.polygonP,2*n*m.R*Math.sin(Math.PI/n));
        close(m.polygonB,n*m.R**2*Math.sin(2*Math.PI/n)/2);
        close(m.meshV,m.polygonB*m.h);
    }
});
