'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const test = require('node:test');
const THREE = require('../../../lib/threejs/three.js');
const recipes = require('../../../js/helpers/setsquare-beta/SetSquareCSGRecipes.js');
const root = path.resolve(__dirname,'../../..');
const source = file=>fs.readFileSync(path.join(root,file),'utf8');

function heightsAt({positions,indices},x,z){
    const hits=[];
    for(let i=0;i<indices.length;i+=3){
        const points=Array.from(indices.subarray(i,i+3),j=>positions.subarray(3*j,3*j+3));
        const [[ax,ay,az],[bx,by,bz],[cx,cy,cz]]=points;
        const u=bx-ax,v=bz-az,w=cx-ax,q=cz-az,den=u*q-w*v;
        if(!den)continue;
        const s=((x-ax)*q-(z-az)*w)/den,t=((z-az)*u-(x-ax)*v)/den;
        if(s>=0&&t>=0&&s+t<=1)hits.push(ay+s*(by-ay)+t*(cy-ay));
    }
    return hits.sort((a,b)=>a-b).filter((y,i)=>!i||y-hits[i-1]>1e-7);
}

async function builder(){
    const script=path.join(root,'lib/manifold/manifold.js');
    const factory=new Function('require','__dirname',fs.readFileSync(script,'utf8')
        .replaceAll('import.meta.url',JSON.stringify(pathToFileURL(script).href))
        .replace('export default Module;','return Module;'))(require,path.dirname(script));
    const kernel=await factory({wasmBinary:fs.readFileSync(path.join(root,'lib/manifold/manifold.wasm'))});
    kernel.setup();
    const buildTriangleShape=new Function('THREE',source('js/helpers/SetSquareGeometry.js')
        +'\nreturn buildTriangleShape;')({...THREE,Geometry:class extends THREE.Geometry {}});
    const worker={ScholastiCADSetSquareCSG:recipes};
    new Function('self',source('js/helpers/booleans/boolean-output-safety.js'))(worker);
    new Function('self','THREE','buildTriangleShape',source('js/helpers/setsquare-beta/SetSquareCSGGeometry.js'))(worker,THREE,buildTriangleShape);
    return (recipe,font)=>worker.buildSetSquareCSG(kernel,recipe,font);
}

test('engraved single-leg bevel preserves the nominal thin wall, window and 1 mm pitch',async()=>{
    const build=await builder();
    const recipe=recipes.parameters({legA:118,thickness:1,border:17,markDepth:.8,tickWidth:.6,
        markSide:'legB',roundCorners:2,mmTickExtra:.7,enableChamfer:true,chamferDepth:2,baseWall:.2});
    assert.equal(recipes.validate(recipe),null);
    const result=build(recipe,null);
    const section=(x,z)=>heightsAt(result,x-64,64-z).map(h=>h+.5);
    const top=(x,z,expected)=>{
        const hits=section(x,z);
        assert.equal(hits.length,2,JSON.stringify({x,z,hits}));
        assert(Math.abs(hits[0])<1e-6);
        assert(Math.abs(hits[1]-expected)<1e-6,JSON.stringify({x,z,hits,expected}));
    };
    top(1.6,26,.2);
    top(1.6,27,.2);
    top(1.6,26.5,.84);
    top(.5,26.5,.4);
    assert.deepEqual(section(19,19),[]);
    top(19,15,1);
});

test('rounded solid relief keeps tick pitch, numeral height and full plate material',async()=>{
    const build=await builder();
    const font=new THREE.Font(JSON.parse(source('fonts/modeler/lato/lato-bold.json')));
    const recipe=recipes.parameters({negativeMarks:false,showNumbers:true,roundCorners:2,withWindow:false});
    assert.equal(recipes.validate(recipe),null);
    const solid=build(recipe,font);
    const section=(x,z)=>heightsAt(solid,x-55,55-z).map(h=>h+1.5);
    const top=(x,z)=>section(x,z).at(-1);
    assert(Math.abs(top(25,2)-3.35)<1e-6);
    assert(Math.abs(top(26,2)-3.35)<1e-6);
    assert(Math.abs(top(25.5,2)-3)<1e-6);
    assert.deepEqual(section(20,20),[0,3]);
    const heights=[];
    for(let i=0;i<7;i++)for(let j=0;j<9;j++)heights.push(top(24+i*.31,8.1+j*.29));
    assert(heights.some(h=>Math.abs(h-3.25)<1e-6),'numeral relief present above the plate');
    assert(heights.some(h=>Math.abs(h-3)<1e-6),'background retained between strokes');
    const seedOne=build(recipes.parameters({legA:118,thickness:8,negativeMarks:false,
        withWindow:false,tickWidth:.6,roundCorners:4,mmTickExtra:1.3}));
    assert(Math.abs(heightsAt(seedOne,25-64,64-2).at(-1)-4.35)<1e-6);
});

test('positive bevel raises the marked support vertically without moving the projected tick',async()=>{
    const build=await builder();
    const p=recipes.parameters({legA:99,thickness:10,baseWall:.5,chamferDepth:5,
        negativeMarks:false,enableChamfer:true,withWindow:false,roundCorners:1.4,
        showNumbers:true,tickWidth:.55});
    const font=new THREE.Font(JSON.parse(source('fonts/modeler/lato/lato-bold.json')));
    const solid=build(p,font);
    const section=(x,z)=>heightsAt(solid,x-54.5,54.5-z).map(h=>h+5);
    const check=(x,z,expected)=>{
        const hits=section(x,z);
        assert.equal(hits.length,2,JSON.stringify({x,z,hits}));
        assert(Math.abs(hits[0])<1e-6);
        assert(Math.abs(hits[1]-expected)<2e-6,JSON.stringify({x,z,hits,expected}));
    };
    const ramp=d=>.5+9.5*d/5;
    check(25,1.3,ramp(1.3)+.35);
    check(26,1.3,ramp(1.3)+.35);
    check(25.5,1.3,ramp(1.3));
    check(25,5.4,10.35);
    check(1.3,25,ramp(1.3)+.35);
    check(2,3,ramp(2));
    const scan=[];
    for(let i=0;i<7;i++)for(let j=0;j<9;j++)scan.push(section(24+i*.31,8.1+j*.29).at(-1));
    assert(scan.some(h=>Math.abs(h-10.25)<2e-6));
    assert(scan.some(h=>Math.abs(h-10)<2e-6));
    const eight=font.generateShapes('8',3.5)[0].extractPoints(3);
    const bounds=new THREE.Box2().setFromPoints(eight.shape);
    assert.equal(eight.holes.length,2);
    for(const hole of eight.holes){
        const center=new THREE.Box2().setFromPoints(hole).getCenter(new THREE.Vector2());
        check(85+center.x-bounds.getCenter(new THREE.Vector2()).x,8+center.y-bounds.min.y,10);
    }
});

test('historical positive bevels keep the projected 1 mm pitch on their ramp',async()=>{
    const build=await builder();
    const font=new THREE.Font(JSON.parse(source('fonts/modeler/lato/lato-bold.json')));
    const cases=[
        {},
        {type:'30-60-90',legA:99,thickness:4.5,withWindow:false,
            showNumbers:true,border:9,tickWidth:.6,markSide:'legA',mmTickExtra:2,chamferDepth:2},
        {type:'30-60-90',legA:62.5,thickness:2.3,border:12,tickWidth:.55,
            roundCorners:4,mmTickExtra:2,chamferDepth:5,baseWall:.5},
        {type:'custom',legA:82,legB:73,thickness:3.5,border:14,chamferDepth:4,baseWall:.6,markSide:'legB'}
    ];
    for(const shape of cases){
        const p=recipes.parameters({negativeMarks:false,enableChamfer:true,...shape});
        const solid=build(p,font);
        const onB=p.markSide==='legB';
        const top=along=>{
            const [x,z]=onB?[.7,along]:[along,.7];
            return heightsAt(solid,x-(p.legA+10)/2,(p.legB+10)/2-z).at(-1)+p.thickness/2;
        };
        const ramp=p.baseWall+(p.thickness-p.baseWall)*.7/p.chamferDepth;
        assert(Math.abs(top(15)-ramp-.35)<2e-6);
        assert(Math.abs(top(16)-ramp-.35)<2e-6);
        assert(Math.abs(top(15.5)-ramp)<2e-6);
    }
});

test('positive residual floor below half a millimetre retains nominal depth',async()=>{
    const build=await builder();
    const p=recipes.parameters({thickness:1,markDepth:.9});
    const solid=build(p);
    const section=heightsAt(solid,25-55,55-2);
    assert.equal(section.length,2);
    assert(Math.abs(section[0]+.5)<1e-6);
    assert(Math.abs(section[1]+.4)<1e-6);
});

test('an ordinary set square is not refused when the kernel folds one of its flat faces',async()=>{
    const build=await builder();
    const font=new THREE.Font(JSON.parse(source('fonts/modeler/lato/lato-bold.json')));
    const p=recipes.creationParameters({legA:55,markSide:'legB',enableChamfer:true,showNumbers:true,
        negativeMarks:false,withWindow:false});
    assert.equal(recipes.validate(p),null);
    const solid=build(p,font);
    const section=(x,z)=>heightsAt(solid,x-p.legA/2,p.legB/2-z).map(h=>+(h+p.thickness/2).toFixed(5));
    // The fold is less than a micrometre high and crosses the plate between these two points.
    assert.deepEqual(section(7,12),[0,3]);
    assert.deepEqual(section(7,12.4),[0,3]);
    assert.deepEqual(section(.7,15),[0,1.81667]);
    assert.deepEqual(section(.7,15.5),[0,1.46667]);
});

test('the set square with most marks is verified within the time limit of the exact gate',async()=>{
    const build=await builder();
    const font=new THREE.Font(JSON.parse(source('fonts/modeler/lato/lato-bold.json')));
    const p=recipes.creationParameters({legA:160,showNumbers:true,negativeMarks:false,withWindow:false});
    assert.equal(recipes.validate(p),null);
    const solid=build(p,font);
    assert(solid.profile.faces>15000);
    assert.deepEqual(heightsAt(solid,60-80,80-20).map(h=>h+1.5),[0,3]);
});
