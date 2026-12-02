'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=path.resolve(__dirname,'../../..');
const THREE=require(path.join(app,'lib/threejs/three.js'));
const scope={THREE,_:require(path.join(app,'lib/underscore.js')),console:{...console,warn() {}}};
scope.window=scope;
scope.DOMParser=class {
    parseFromString(svg) {
        const paths=Array.from(svg.matchAll(/<path ([^>]+)\/>/g),m=>Object.fromEntries(
            Array.from(m[1].matchAll(/(\w+)="([^"]+)"/g),a=>[a[1],a[2]])));
        return {querySelectorAll:()=>paths.map(attrs=>({getAttribute:key=>attrs[key]}))};
    }
};
vm.createContext(scope);
for(const file of ['lib/svgMesh3d/bundle.js','js/helpers/ScholafabraLogoGeometry.js']){
    const source=fs.readFileSync(path.join(app,file),'utf8');
    // The optional standalone contour export has no entry-module mapping in the browser bundle.
    vm.runInContext(source.replace("window.svgGetContours = require('svg-path-contours')",''),scope);
}
const Logo=THREE.ScholafabraLogoGeometry;
const make=(symbol,lettering,mode,size=40,height=10,bevel=false)=>
    new Logo(size,height,10,bevel,.1,.1,bevel?1:0,1,symbol,lettering,mode);
function edges(mesh){
    const usage=new Map();
    for(const {a,b,c} of mesh.faces){
        for(const [u,v] of [[a,b],[b,c],[c,a]]){
            const key=u<v?u+':'+v:v+':'+u;
            const record=usage.get(key)??[0,0];
            record[0]++;
            record[1]+=u<v?1:-1;
            usage.set(key,record);
        }
    }
    return [...usage.values()].filter(([count,winding])=>count!==2||winding!==0);
}
test('CAD profiles retain the qualified face counts and shared cap/wall boundaries',()=>{
    for(const [symbol,lettering,faces] of [[true,false,236],[false,true,2008],[true,true,2244]]){
        const mesh=make(symbol,lettering,Logo.CAD_GENERATOR);
        assert.equal(mesh.faces.length,faces);
        assert.equal(mesh.parameters.logoGenerator,'cad-v1');
        assert.equal(edges(mesh).length,0);
        mesh.computeBoundingBox();
        assert(Math.abs(mesh.boundingBox.max.y-mesh.boundingBox.min.y-10)<1e-10);
    }
    const wide=make(true,true,Logo.CAD_GENERATOR,80,4);
    wide.computeBoundingBox();
    assert(Math.abs(wide.boundingBox.max.x-wide.boundingBox.min.x-78.2100837094472)<1e-10);
});
test('native legacy constructor and bevel path keep their separate profiles',()=>{
    assert.equal(make(true,false).faces.length,1120);
    assert.equal(make(true,true).parameters.logoGenerator,undefined);
    const a=make(true,false,undefined,40,10,true),b=make(true,false,Logo.CAD_GENERATOR,40,10,true);
    assert(a.faces.length>0);
    assert.equal(a.faces.length,b.faces.length);
    assert.deepEqual(a.vertices,b.vertices);
});
test('CAD clone owns its recipe and baked coordinates',()=>{
    const a=make(true,true,Logo.CAD_GENERATOR);
    a.applyMatrix(new THREE.Matrix4().makeRotationY(.23));
    const b=a.clone();
    assert.equal(b.type,'ScholafabraLogoGeometry');
    assert.equal(b.parameters.logoGenerator,Logo.CAD_GENERATOR);
    assert.notEqual(a.parameters,b.parameters);
    assert.notEqual(a.vertices[0],b.vertices[0]);
    assert.deepEqual(a.vertices,b.vertices);
});



test('CAD caps are exactly planar before and after placement and Float32',()=>{
    const mesh=make(true,true,Logo.CAD_GENERATOR,40,10);
    assert.deepEqual([...new Set(mesh.vertices.map(v=>v.y))].sort((a,b)=>a-b),[-5,5]);
    mesh.applyMatrix(new THREE.Matrix4().makeTranslation(8,5,17));
    assert.deepEqual([...new Set(mesh.vertices.map(v=>Math.fround(v.y)))].sort((a,b)=>a-b),[0,10]);

    const tilt=new THREE.Matrix4().makeRotationX(.23);
    const expected=mesh.vertices.map(v=>v.clone().applyMatrix4(tilt));
    mesh.applyMatrix(tilt);
    assert.deepEqual(mesh.vertices,expected);
    assert(new Set(mesh.vertices.map(v=>v.y)).size>2);
});
