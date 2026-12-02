'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {measure,edge,diagram,net}=require('../../../js/helpers/BoxLesson.js');
const axes=[[1,0,0],[0,1,0],[0,0,1]];
const recipe={width:3,depth:4,height:12,widthSegments:4,heightSegments:2,depthSegments:5};
test('Box dimensions and all face diagonals agree with the solid diagonal',()=>{
    const m=measure(recipe,axes,false,false);
    assert.deepEqual([m.state,m.cube,m.B,m.L,m.S,m.V,m.d,m.D],['regular',false,12,168,192,144,5,13]);
    assert.equal(m.dh,Math.sqrt(153));
    assert.equal(m.bh,Math.sqrt(160));
    assert.notEqual(diagram(m).outline,diagram({...m,h:3}).outline);
});
test('Orthogonal scales, reflections and rounding preserve the reference dimensions',()=>{
    const m=measure(recipe,[[0,-4,0],[1,0,0],[0,0,3]],false,true);
    assert.deepEqual([m.state,m.cube,m.a,m.b,m.h],['ideal',true,12,12,12]);
    assert.equal(measure(recipe,[[1,0,0],[.5,1,0],[0,0,1]],false,false).state,'deformed');
    assert.equal(measure(recipe,axes,true,false).state,'modified');
});
test('Six inverse cube measurements return the edge and the net preserves all face proportions',()=>{
    const m=measure({width:7.125,depth:7.125,height:7.125},axes,false,false);
    for(const mode of ['l','d','D','B','S','V']) assert(Math.abs(edge(mode,m[mode])-m.l)<1e-12);
    assert(Number.isNaN(edge('V',-1)));
    const faces=net({a:3,b:4,h:12});
    const [x,y,w,b]=faces[0];
    const scale=w/3;
    assert.equal(b/scale,4);
    assert.equal(faces[2][3]/scale,12);
    assert.equal(faces[2][1],y+b);
    assert.equal(faces[1][1],faces[2][1]+faces[2][3]);
    assert.equal(faces[4][0],x+w);
});
