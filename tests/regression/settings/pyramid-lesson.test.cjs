'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const lesson=require('../../../js/helpers/PyramidLesson.js');
const root=global.THREE=require('../../../lib/threejs/three.js');
require('../../../js/helpers/PyramidGeometry.js');
const profile=root.PyramidGeometry.getRegularBaseProfile(6);
const axes=[[1,0,0],[0,1,0],[0,0,1]];
const measure=(p,frame=axes)=>lesson.measure(p,profile,frame);
const canonical={width:80,depth:40*profile.rawDepth,height:65,regularBase:true};

test('the regular hexagon lesson preserves the exact relationship between side and radius',()=>{
    const result=measure(canonical);
    assert.equal(result.state,'regular');
    assert.equal(result.l,result.R);
    assert.equal(result.P,240);
    assert.equal(result.V,result.B*65/3);
    for(const mode of ['l','r','R']){
        assert.deepEqual(lesson.dimensions(profile,mode,result[mode]),
            {width:80,depth:profile.rawDepth*40});
    }
});

test('planar proportional scale and reflections preserve a right regular pyramid',()=>{
    const result=measure(canonical,[[-1.5,0,0],[0,2,0],[0,0,1.5]]);
    assert.equal(result.state,'regular');
    assert.equal(result.R,60);
    assert.equal(result.h,130);
    assert.equal(measure(canonical,[[2,0,0],[0,1,0],[0,0,1]]).state,'deformed');
    assert.equal(measure(canonical,[[1,0,0],[0.1,1,0],[0,0,1]]).state,'deformed');
});

test('historical rounding has a nominal label and does not admit a significant deformation',()=>{
    const historical={...canonical,width:90,depth:77.9};
    assert.equal(measure(historical).state,'nominal');
    assert.equal(measure({...historical,regularBase:false}).state,'deformed');
    assert.equal(measure({...historical,depth:77.5}).state,'deformed');
    assert.equal(measure(historical,[[1.001,0,0],[0,1,0],[0,0,1]]).state,'deformed');
});
