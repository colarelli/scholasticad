'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const drafts=require('../../../js/helpers/LessonDimensionDraft.js');
const sphere=require('../../../js/helpers/SphereLesson.js');
const bases=require('../../../js/helpers/PyramidLesson.js');
const THREE=global.THREE=require('../../../lib/threejs/three.js');
require('../../../js/helpers/PyramidGeometry.js');

const controller=fs.readFileSync(require.resolve('../../../js/meshproperties-controllers.js'),'utf8');
const scope={};
vm.runInNewContext(controller.match(/\$scope\.parseLessonNumber=function[\s\S]*?\n    };/)[0],{$scope:scope});
const evaluate=(text,resolve)=>drafts.evaluate(text,'original',scope.parseLessonNumber,resolve);
const close=(result,value)=>assert.ok(Math.abs(result-value)<=Math.max(value,1)*1e-12);
const range=[0.1,125];
const grid={w:220,h:250};

function checkModes(inputsFor,resolve,limits){
    for(const mode of Object.keys(inputsFor(40))){
        const draft=(text)=>evaluate(text,value=>resolve(mode,value));
        const expected=inputsFor(40)[mode];
        for(const text of [String(expected),String(expected).replace('.',','),expected.toExponential()]){
            const result=draft(text);
            assert.equal(result.state,'ready');
            close(result.result,40);
        }
        for(const [text,state] of [['original','current'],['','incomplete'],[',','incomplete'],['1e-','incomplete'],
            ['1,2.3','format'],['- 1','format'],['-2','domain'],['0','domain'],['1e999','format']]){
            assert.equal(draft(text).state,state,text);
        }
        const [min,max]=limits;
        for(const [size,state] of [[min*.999999,'below'],[min*1.000001,'ready'],[max*.999999,'ready'],[max*1.000001,'above']]){
            assert.equal(draft(String(inputsFor(size)[mode])).state,state,mode);
        }
    }
}

test('sphere and circular base drafts return the same radius used by the geometry',()=>{
    checkModes(r=>({r,d:2*r,C:2*Math.PI*r,S:4*Math.PI*r*r,V:4/3*Math.PI*r**3}),
        (mode,value)=>drafts.length(sphere.radius(mode,value),...range),range);
    checkModes(R=>({R,D:2*R,C:2*Math.PI*R,B:Math.PI*R*R}),
        (mode,value)=>drafts.length(bases.circularRadius(mode,value),...range),range);
    close(evaluate('1250',value=>drafts.length(bases.circularRadius('B',value),...range)).result,Math.sqrt(1250/Math.PI));
});

for(let sides=3;sides<=12;sides++){
    test('polygon draft and base limits for '+sides+' sides',()=>{
        const profile=THREE.PyramidGeometry.getRegularBaseProfile(sides);
        const fromRadius=R=>({R,l:sides===6?R:2*R*Math.sin(Math.PI/sides),r:R*Math.cos(Math.PI/sides)});
        const min=Math.max(0.1/profile.rawWidth,0.1/profile.rawDepth);
        const max=Math.min(grid.w/profile.rawWidth,grid.h/profile.rawDepth);
        const prism=(mode,value)=>drafts.length(bases.radius(sides,mode,value),...range);
        const pyramid=(mode,value)=>bases.pyramidBaseDraft(profile,bases.radius(sides,mode,value),grid);
        checkModes(fromRadius,prism,range);
        checkModes(fromRadius,pyramid,[min,max]);
        const result=pyramid('l',30);
        const {width,depth}=bases.dimensions(profile,'l',30);
        assert.deepEqual(result.parameters,{width,depth,regularBase:true});
        if(sides===6)assert.equal(result.result,30);
    });
}
