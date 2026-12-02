'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const pilot = require('../../../js/helpers/setsquare-beta/SetSquareCSGRecipes.js');
const admit=p=>pilot.validate(pilot.parameters(p));

test('admits intermediate values and derives dependent catets without rewriting custom dimensions', () => {
    assert.equal(admit({legA:83.5,thickness:4.5,border:13,tickWidth:.35,markDepth:.8}),null);
    assert.equal(pilot.parameters({legA:83.5,legB:110}).legB,83.5);
    assert.equal(pilot.parameters({type:'custom',legA:83.5,legB:110}).legB,110);
    assert.equal(pilot.parameters({type:'30-60-90',legA:95}).legB,54.8);
    assert.equal(pilot.parameters({type:'60-30-90',legA:67}).legB,116);
    assert.equal(pilot.validate({setSquareGenerator:'csg-v2'}),'GENERATOR');
});

test('distinguishes an impossible section from a combination outside the pilot', () => {
    assert.equal(admit({legA:30,border:15}),'WINDOW');
    assert.equal(admit({thickness:1,markDepth:.9}),null);
    assert.equal(admit({thickness:1,markDepth:1}),'CUT_FLOOR');
    assert.equal(admit({thickness:1,enableChamfer:true,baseWall:1}),'CHAMFER_WALL');
    assert.equal(admit({legA:160}),'PILOT_RANGE');
    assert.equal(admit({enableChamfer:true,negativeMarks:false}),null);
    assert.equal(admit({withWindow:false,roundCorners:2,showNumbers:true,negativeMarks:false}),null);
});

test('normalizes decimal fields while rejecting malformed recipes', () => {
    assert.equal(admit({markDepth:'0,6',legA:'100'}),null);
    for(const value of [null,'0.6junk',' 0.6 ','.6','',false,Infinity]){
        assert.equal(admit({markDepth:value}),'PARAMETER',String(value));
    }
    assert.equal(admit({withWindow:'false'}),'PARAMETER');
    assert.equal(admit({markSide:'left'}),'PARAMETER');
});

test('keeps cutter semantics in a regenerated recipe without upgrading older recipes', () => {
    const published = pilot.parameters({setSquareCutterVersion:1,legA:90});
    assert.equal(pilot.parameters({...published,legA:91}).setSquareCutterVersion,1);
    assert.equal(pilot.parameters({setSquareGenerator:'csg-v1',legA:91}).setSquareCutterVersion,undefined);
});

test('new presets derive the outer catets without changing historical recipes', () => {
    const initial = pilot.creationParameters();
    assert.equal(initial.setSquareProfileVersion,1);
    assert.deepEqual(pilot.outerLegs(initial),[110,110]);
    for(const [type,legA,legB] of [
        ['30-60-90',120,120/Math.sqrt(3)],['60-30-90',75,75*Math.sqrt(3)]
    ]){
        const recipe=pilot.creationParameters({type,legA});
        assert.deepEqual(pilot.outerLegs(recipe),[legA,legB]);
        assert.equal(pilot.validate(recipe),null);
    }
    const historical=pilot.creationParameters({setSquareGenerator:'csg-v1',type:'30-60-90',legA:100});
    assert.equal(historical.setSquareProfileVersion,undefined);
    assert.deepEqual(pilot.outerLegs(historical),[110,67.7]);
    assert.equal(pilot.validate({...initial,setSquareProfileVersion:2}),'PROFILE_VERSION');
});
