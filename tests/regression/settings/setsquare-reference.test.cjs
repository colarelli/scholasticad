'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const recipes = require('../../../js/helpers/setsquare-beta/SetSquareCSGRecipes.js');
const reference = require('../../../js/helpers/setsquare-beta/SetSquareReference.js');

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
