'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {measure,edge,evaluateDraft,diagram,net}=require('../../../js/helpers/BoxLesson.js');
const axes=[[1,0,0],[0,1,0],[0,0,1]];
const recipe={width:3,depth:4,height:12,widthSegments:4,heightSegments:2,depthSegments:5};
const settings={gridSize:{w:250,h:260},maxPlaneHeight:280};
// Load the actual controller parser without starting Angular.
const controller=require('node:fs').readFileSync(require.resolve('../../../js/meshproperties-controllers.js'),'utf8');
const scope={};
require('node:vm').runInNewContext(controller.match(/\$scope\.parseLessonNumber=function[\s\S]*?\n    };/)[0],{$scope:scope});
const draft=(mode,text,initial='')=>evaluateDraft(mode,text,initial,scope.parseLessonNumber,settings);
test('Cube draft shares conversion and reports the state of all six modes',()=>{
    const values={l:40,d:40*Math.SQRT2,D:40*Math.sqrt(3),B:1600,S:9600,V:64000};
    for(const [mode,input] of Object.entries(values)){
        for(const text of [String(input),String(input).replace('.',','),input.toExponential()]){
            const result=draft(mode,text);
            assert.equal(result.state,'ready');
            assert.ok(Math.abs(result.side-40)<1e-12);
            assert.equal(result.side,edge(mode,result.value));
        }
        for(const text of ['2','2,123456789','2.123456789','2e1']){
            const result=draft(mode,text);
            assert.equal(result.state,'ready');
            assert.equal(result.side,edge(mode,result.value));
        }
        for(const text of ['0','-1'])assert.equal(draft(mode,text).state,'domain');
        assert.deepEqual(draft(mode,'1,2.3'),{state:'format'});
        assert.equal(draft(mode,'1e-9').state,'below');
        assert.equal(draft(mode,'1e12').state,'above');
        for(const [side,state] of [[0.099999,'below'],[0.100001,'ready'],[249.999,'ready'],[250.001,'above']]){
            const input=measure({width:side,depth:side,height:side},axes,false,false)[mode];
            assert.equal(draft(mode,String(input)).state,state);
        }
    }
    for(const text of [' ','.',',','+','1e','1e+','1e-'])assert.equal(draft('V',text,'64000').state,'incomplete');
    assert.deepEqual(draft('D',' 95,26 ','95,26'),{state:'current'});
    assert.equal(draft('V','1e999').state,'format');
    assert.equal(draft('l','0.099999').state,'below');
    assert.equal(draft('l','0,1').state,'ready');
    assert.equal(draft('l','250').state,'ready');
    assert.deepEqual(draft('l','250.0001'),{state:'above',value:250.0001,side:250.0001,limit:250});
    assert.equal(draft('V','27000000').side,300);
});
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
