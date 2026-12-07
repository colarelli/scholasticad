'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const recipes = require('../../../js/helpers/setsquare-beta/SetSquareCSGRecipes.js');
const reference = require('../../../js/helpers/setsquare-beta/SetSquareReference.js');
const drafts = require('../../../js/helpers/LessonDimensionDraft.js');

test('hypotenuse draft follows all three canonical presets and editor bounds',()=>{
    const source=require('node:fs').readFileSync(require.resolve('../../../js/meshproperties-controllers.js'),'utf8');
    const scope={};
    require('node:vm').runInNewContext(source.match(/\$scope\.parseLessonNumber=function[\s\S]*?\n    };/)[0],{$scope:scope});
    for(const [type,alpha] of [['isosceles',45],['30-60-90',30],['60-30-90',60]]){
        const recipe=recipes.creationParameters({type,withWindow:false});
        const evaluate=text=>drafts.evaluate(text,'140,12',scope.parseLessonNumber,
            c=>reference.hypotenuseDraft(c,recipe,recipes));
        for(const [text,state] of [['140,12','current'],['1e-','incomplete'],['1.2,3','format'],['-2','domain'],['0','domain']]){
            assert.equal(evaluate(text).state,state);
        }
        for(const [text,c] of [['140,123456789',140.123456789],['140.123456789',140.123456789],['1.4e2',140]]){
            const result=evaluate(text);
            assert.equal(result.state,'ready');
            const rebuilt=recipes.parameters({...recipe,legA:result.a});
            assert.equal(rebuilt.legB,result.b);
            const measured=reference.measure(rebuilt,recipes);
            assert.ok(Math.abs(measured.hypotenuse-c)<1e-12);
            assert.ok(Math.abs(measured.angle-alpha)<1e-12);
            assert.ok(Math.abs(measured.otherAngle-(90-alpha))<1e-12);
        }
        const [min,max]=recipes.editorLegLimits(recipe,'legA');
        const factor=reference.hypotenuseFactor(type);
        for(const [a,state] of [[min-1e-5,'below'],[min,'ready'],[max,'ready'],[max+1e-5,'above']]){
            assert.equal(evaluate(String(a*factor)).state,state);
        }
    }
});

test('recipe validation catches constraints beyond the dimensional interval',()=>{
    const evaluate=(options,a)=>reference.hypotenuseDraft(a*reference.hypotenuseFactor(options.type),
        recipes.creationParameters(options),recipes);
    for(const [options,reason] of [
        [{type:'isosceles',thickness:1,markDepth:1},'CUT_FLOOR'],
        [{type:'isosceles',thickness:1,baseWall:1,enableChamfer:true},'CHAMFER_WALL'],
        [{type:'isosceles',border:10,negativeMarks:false,showNumbers:true},'RELIEF_CLEARANCE']
    ]){
        const result=evaluate(options,options.type==='isosceles'?110:120);
        assert.equal(result.state,'construction');
        assert.equal(result.reason,reason);
    }
    assert.equal(evaluate({type:'30-60-90',border:30},120).state,'below');
    for(const options of [{withWindow:false,thickness:2},{border:18,thickness:4},{negativeMarks:false,showNumbers:true},
        {enableChamfer:true,chamferDepth:2,baseWall:.5,roundCorners:1}]){
        assert.equal(evaluate({type:'isosceles',...options},110).state,'ready');
    }
});

test('reference geometry uses published outer measurements and preserves diagram proportions', () => {
    const recipe=recipes.creationParameters({type:'30-60-90',legA:120});
    const result=reference.measure(recipe,recipes);
    assert.equal(result.relation,'30-60-90');
    assert(Math.abs(result.angle-30)<1e-12);
    assert.equal(result.area,result.a*result.b/2);
    const {left,right,base,top}=result.diagram;
    assert(Math.abs((right-left)/(base-top)-result.a/result.b)<1e-12);
    assert(Math.abs(result.hypotenuse/reference.hypotenuseFactor(recipe.type)-recipe.legA)<1e-12);
});

test('historical measurements use the historical outer profile and omit preset identities', () => {
    const recipe=recipes.parameters({type:'30-60-90',legA:100});
    const result=reference.measure(recipe,recipes);
    assert.deepEqual([result.a,result.b],[110,67.7]);
    assert(result.angle>31 && result.angle<32);
    assert.equal(result.relation,null);
    assert.equal(reference.measure({...recipe,setSquareProfileVersion:2},recipes),null);
});
