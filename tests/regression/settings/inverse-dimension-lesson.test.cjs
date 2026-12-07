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
        const fromRadius=R=>{
            const l=sides===6?R:2*R*Math.sin(Math.PI/sides);
            return {R,l,r:R*Math.cos(Math.PI/sides),P:sides*l,B:sides*R*R*Math.sin(2*Math.PI/sides)/2};
        };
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
        const side=sides===3?20:30, R=bases.radius(sides,'l',side);
        const area=({3:side**2*Math.sqrt(3)/4,4:side**2,6:3*Math.sqrt(3)*side**2/2})[sides]??fromRadius(R).B;
        const fromArea=bases.polygonDimension(sides,'B',area);
        const fromPerimeter=bases.polygonDimension(sides,'P',sides*side);
        for(const candidate of [fromArea,fromPerimeter]){
            close(candidate.side,side);
            close(candidate.R,R);
        }
        close(bases.polygonDimension(sides,'r',sides===3?10:fromRadius(R).r).R,sides===3?20:R);
        const published=lessonMeasures(profile,pyramid('B',area),sides,area);
        close(published.l,side);
        close(published.P,sides*side);
    });
}

function lessonMeasures(profile,candidate,sides,area){
    const axes=[[1,0,0],[0,1,0],[0,0,1]];
    const pyramid=bases.measure({...candidate.parameters,height:68},profile,axes);
    const prism=bases.measurePrism({radiusTop:candidate.result,radiusBottom:candidate.result,radialSegments:sides,height:60},axes);
    for(const [lesson,height] of [[pyramid,68],[prism,60]]){
        assert.equal(lesson.state,'regular');
        assert.equal(lesson.sides,sides);
        assert.equal(lesson.h,height);
        close(lesson.B,area);
    }
    return pyramid;
}
