'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const THREE = global.THREE = require('../../../lib/threejs/three.js');
require('../../../js/helpers/PyramidGeometry.js');
const refs = require('../../../js/helpers/LessonReferences.js');
const lesson = require('../../../js/helpers/PyramidLesson.js');

test('pyramid references agree with the generator and lesson under composed transforms',()=>{
    for(let n=3;n<=12;n++){
        const profile = THREE.PyramidGeometry.getRegularBaseProfile(n);
        const g = new THREE.PyramidGeometry(profile.rawWidth*27,45,profile.rawDepth*27,1,1,1,n,true);
        const mesh = new THREE.Mesh(g);
        const baked = new THREE.Matrix4().makeScale(-1.25,1.5,1.25);
        const rotation = new THREE.Matrix4().makeRotationZ(.5);
        for(const matrix of [baked,rotation]) g.applyMatrix(matrix);
        mesh.transformations=[baked,rotation];
        const parent = new THREE.Group();
        parent.position.set(1,2,3);
        parent.rotation.y=.4;
        parent.add(mesh);
        parent.updateMatrixWorld(true);
        const referenceFrame=refs.frame(mesh);
        const axes=[0,4,8].map(i=>referenceFrame.elements.slice(i,i+3));
        const measure=lesson.measure(g.parameters,profile,axes);
        const source={referenceFrame,reference:symbol=>refs.pyramid(g.parameters,profile,symbol)};
        const reference=symbol=>refs.worldReference(source,symbol).points;
        const actual=g.vertices.map(point=>point.clone().applyMatrix4(mesh.matrixWorld));
        const isVertex=point=>actual.some(vertex=>point.distanceTo(vertex)<1e-8);
        const rim=reference('P');
        assert.equal(rim.length,n+1);
        assert.ok(rim.every(isVertex));
        assert.ok(Math.abs(rim.slice(1).reduce((sum,p,i)=>sum+p.distanceTo(rim[i]),0)-measure.P)<1e-8);
        assert.ok(reference('l').every(isVertex));
        assert.ok(reference('e').every(isVertex));
        assert.ok(reference('a')[1].distanceTo(reference('h')[1])<1e-8);
        assert.ok(reference('a')[0].distanceTo(reference('l')[0].clone().lerp(reference('l')[1],.5))<1e-8);
        for(const symbol of ['h','e','a','l','r','R']){
            const [a,b]=reference(symbol);
            assert.ok(Math.abs(a.distanceTo(b)-measure[symbol])<1e-8,`${n} lati, ${symbol}`);
        }
    }
});

test('pyramid base and lateral regions share the published edges and analytic areas',()=>{
    for(let n=3;n<=12;n++){
        const profile=THREE.PyramidGeometry.getRegularBaseProfile(n);
        const p={width:profile.rawWidth*38,depth:profile.rawDepth*38,height:68,regularBase:true};
        const referenceFrame=new THREE.Matrix4().makeRotationZ(.3)
            .multiply(new THREE.Matrix4().makeScale(-1.25,1.5,1.25)).setPosition(new THREE.Vector3(10,55,-7));
        const m=lesson.measure(p,profile,[0,4,8].map(i=>referenceFrame.elements.slice(i,i+3)));
        const source={referenceFrame,reference:symbol=>refs.pyramid(p,profile,symbol,m.state)};
        const read=symbol=>refs.worldReference(source,symbol);
        const area=({faces})=>faces.reduce((sum,[a,b,...rest])=>
            sum+rest.reduce((total,c,i)=>total+new THREE.Triangle(a,i?rest[i-1]:b,c).getArea(),0),0);
        const base=read('B'), side=read('pyramid-area-face'), lateral=read('pyramid-area-lateral'), total=read('S');
        for(const [ref,expected] of [[base,m.B],[side,m.L/n],[lateral,m.L],[total,m.S],
            [read('base-triangle'),m.B/n],[read('base-sum'),m.B],[read('base-right'),m.B/(2*n)]]){
            assert.ok(Math.abs(area(ref)-expected)<1e-8,n);
        }
        assert.equal(lateral.faces.length,n);
        assert.equal(total.faces.length,n+1);
        assert.equal(lateral.strokes.length,n+1);
        const rim=base.faces[0], apex=read('h').points[1];
        lateral.faces.forEach(([a,b,c],i)=>{
            assert.ok(a.equals(rim[i])&&b.equals(rim[(i+1)%n])&&c.equals(apex));
        });
        const [a,b]=base.faces[0], [middle,top]=side.strokes.find(stroke=>stroke.label==='a').points;
        assert.ok(middle.distanceTo(a.clone().lerp(b,.5))<1e-8);
        assert.ok(Math.abs(b.clone().sub(a).dot(top.clone().sub(middle)))<1e-8);
        assert.equal(read('base-equilateral')!==null,n===3);
        assert.equal(read('base-square')!==null,n===4);
        assert.equal(read('base-hexagon')!==null,n===6);
        for(const id of ['B','S','pyramid-area-face','pyramid-area-lateral','base-sum']){
            assert.equal(refs.pyramid(p,profile,id,'nominal'),null);
            assert.equal(refs.pyramid(p,profile,id,'deformed'),null);
        }
    }
});

test('prism perimeter follows every generator vertex on the selected cap',()=>{
    for(let n=3;n<=12;n++){
        const g=new THREE.CylinderGeometry(23,23,42,n,1,false,.37,2*Math.PI);
        const profile=lesson.prismProfile(g.parameters);
        for(const [base,y] of [['upper',21],['lower',-21]]){
            const rim=refs.prism(g.parameters,profile,'P',base);
            assert.equal(rim.points.length,n+1);
            assert.deepEqual(rim.points[0],rim.points.at(-1));
            for(const point of rim.points){
                assert.equal(point[1],y);
                assert.ok(g.vertices.some(vertex=>vertex.distanceTo(new THREE.Vector3(...point))<1e-6));
            }
        }
    }
});

test('prism areas cover exactly their requested canonical faces after reflection and scaling',()=>{
    for(let n=3;n<=12;n++){
        const g=new THREE.CylinderGeometry(23,23,42,n,1,false,.37,2*Math.PI);
        const mesh=new THREE.Mesh(g), matrix=new THREE.Matrix4().makeScale(-1.25,1.5,1.25);
        g.applyMatrix(matrix);
        mesh.transformations=[matrix];
        mesh.rotation.z=.38;
        mesh.position.set(12,-5,9);
        mesh.updateMatrixWorld(true);
        const referenceFrame=refs.frame(mesh), profile=lesson.prismProfile(g.parameters);
        const axes=[0,4,8].map(i=>referenceFrame.elements.slice(i,i+3));
        const m=lesson.measurePrism(g.parameters,axes);
        const source={referenceFrame,reference:(symbol,base)=>refs.prism(g.parameters,profile,symbol,base)};
        const vertices=g.vertices.map(v=>v.clone().applyMatrix4(mesh.matrixWorld));
        for(const [symbol,count,expected] of [
            ['B',1,m.B],['prism-area-face',1,m.l*m.h],['prism-area-lateral',n,m.L],
            ['prism-area-bases',2,2*m.B],['S',n+2,m.S]
        ]){
            for(const base of ['upper','lower']){
                const ref=refs.worldReference(source,symbol,base);
                assert.equal(ref.faces.length,count);
                assert.ok(ref.faces.flat().every(p=>vertices.some(v=>v.distanceTo(p)<1e-5)));
                const area=ref.faces.reduce((sum,face)=>sum+face.slice(2).reduce((area,p,i)=>
                    area+new THREE.Triangle(face[0],face[i+1],p).getArea(),0),0);
                assert.ok(Math.abs(area-expected)<1e-8);
                assert.ok(ref.normal.dot(ref.anchor.clone().sub(mesh.position))>0);
            }
        }
    }
});

test('ideal circles are closed and distinct from a base polygon',()=>{
    const p={radiusTop:15,radiusBottom:15,height:30,radialSegments:13};
    const base=refs.circular(p,{cone:false},'C');
    assert.ok(base.dashed);
    assert.deepEqual(base.points[0],base.points.at(-1));
    for(const [x,y,z] of base.points){
        assert.equal(y,15);
        assert.ok(Math.abs(Math.hypot(x,z)-15)<1e-10);
    }
    const lower=refs.circular(p,{cone:false},'C','lower');
    assert.deepEqual(lower.points,base.points.map(([x,y,z])=>[x,-y,z]));
    assert.deepEqual(refs.circular(p,{cone:false},'h','upper'),refs.circular(p,{cone:false},'h','lower'));
    assert.equal(refs.circular(p,{cone:false},'g'),null);
    assert.deepEqual(refs.circular({...p,radiusBottom:0},{cone:true,inverted:true},'g').points,
        [[15,15,0],[0,-15,0]]);
});

test('prism base references use the canonical upper face without moving the lateral diagonal',()=>{
    const p={radiusTop:15,radiusBottom:15,height:30,radialSegments:6,thetaStart:.37};
    const profile=lesson.prismProfile(p);
    for(const symbol of ['l','R','r']){
        const reference=refs.prism(p,profile,symbol);
        assert.ok(reference.points.every(point=>point[1]===15));
        assert.ok(refs.prism(p,profile,symbol,'lower').points.every(point=>point[1]===-15));
    }
    assert.deepEqual(refs.prism(p,profile,'d').points.map(point=>point[1]),[-15,15]);
    assert.equal(refs.prism(p,profile,'r').location,'base');
    assert.equal(refs.prism(p,profile,'l').kind,'effective');
});

test('box and ellipsoid classification constrain reference semantics',()=>{
    const p={width:10,depth:12,height:20};
    assert.equal(refs.box(p,{cube:false,state:'regular'},'l'),null);
    assert.deepEqual(refs.box(p,{cube:false,state:'regular'},'D').points,[[-5,-10,6],[5,10,-6]]);
    assert.ok(refs.box(p,{cube:false,state:'ideal'},'a').dashed);
    assert.equal(refs.sphere({radius:8},'ellipsoid','C'),undefined);
    assert.deepEqual(refs.sphere({radius:8},'ellipsoid','c').points,[[0,0,0],[0,0,8]]);
    assert.deepEqual(refs.setSquare({a:50,b:30},4,'b').points,[[-25,2,15],[-25,2,-15]]);
});

test('regular box overlays describe one face or all six and exclude rounded references',()=>{
    const p={width:42,height:42,depth:42};
    for(const [symbol,count] of [['B',1],['S',6]]){
        const result=refs.box(p,{cube:true,state:'regular'},symbol);
        assert.equal(result.faces.length,count);
        assert.ok(result.faces.every(face=>face.length===4));
        for(const [a,b,c,d] of result.faces.map(face=>face.map(v=>new THREE.Vector3(...v)))){
            assert.equal(new THREE.Triangle(a,b,c).getArea()+new THREE.Triangle(a,c,d).getArea(),42**2);
        }
        assert.equal(refs.box(p,{cube:true,state:'ideal'},symbol),null);
    }
});

test('box face pairs partition the rectangular surface and the ideal square area stays analytic',()=>{
    const p={width:42,height:31,depth:25};
    const m={cube:false,state:'regular'};
    const area=reference=>reference.faces.reduce((sum,[a,b,...rest])=>{
        const vec=v=>new THREE.Vector3(...v);
        return sum+rest.reduce((total,c,i)=>total+new THREE.Triangle(vec(a),vec(i?rest[i-1]:b),vec(c)).getArea(),0);
    },0);
    for(const [id,value] of [['B',42*25],['box-pair-ab',2*42*25],['box-pair-ah',2*42*31],
        ['box-pair-bh',2*25*31],['box-lateral',2*(42+25)*31],['S',2*(42*25+42*31+25*31)]]){
        assert.equal(area(refs.box(p,m,id)),value);
        assert.equal(refs.box(p,{...m,state:'ideal'},id),null);
    }
    const ideal=refs.setSquare({a:65,b:96},3,'square-area');
    assert.equal(ideal.kind,'ideal');
    assert.equal(area(ideal),65*96/2);
});

test('construction legs, hypotenuse and right-angle mark follow the canonical frame',()=>{
    const profile=THREE.PyramidGeometry.getRegularBaseProfile(5);
    const p={width:profile.rawWidth*27,depth:profile.rawDepth*27,height:45,regularBase:true};
    const prism={height:24,radiusTop:14,radialSegments:6,thetaStart:.34};
    const cone={height:24,radius:14};
    const box={width:10,height:18,depth:22};
    const rotation=new THREE.Matrix4().makeRotationZ(.5);
    const frame=new THREE.Matrix4().makeScale(-2,2,2).premultiply(rotation);
    frame.setPosition(new THREE.Vector3(8,19,-7));
    const at=(id,reference)=>refs.worldReference({referenceFrame:frame,reference},id);
    const pyramid=id=>at(id,symbol=>refs.polygonConstruction(p,profile,{},symbol));
    const apothem=pyramid('pyramid-apothem'), edge=pyramid('pyramid-edge');
    assert.deepEqual(apothem.vertices.slice(0,2),edge.vertices.slice(0,2));
    const axes=[[2,0,0],[0,2,0],[0,0,2]];
    const m=lesson.measure(p,profile,axes);
    const boxReference=id=>at(id,symbol=>refs.box(box,{cube:false,state:'regular'},symbol));
    const flat=boxReference('box-base'), space=boxReference('box-space');
    assert.deepEqual([flat.vertices[2],flat.vertices[1]],space.vertices.slice(0,2));
    for(const [construction,expected] of [
        [apothem,[m.h,m.r,m.a]],[edge,[m.h,m.R,m.e]],
        [at('prism-face',id=>refs.polygonConstruction(prism,lesson.prismProfile(prism),{},id)),[28,48,Math.hypot(28,48)]],
        [at('cone-axis',id=>refs.polygonConstruction(cone,null,{cone:true},id)),[48,28,Math.hypot(28,48)]],
        [flat,[20,44,Math.hypot(20,44)]],[space,[Math.hypot(20,44),36,Math.hypot(20,44,36)]],
        [at('square-pythagoras',id=>refs.setSquare({a:5,b:12},2,id)),[10,24,26]],
        [at('sphere-section',()=>refs.sphereConstruction({radius:8},{r:16,sectionHeight:8,sectionRadius:8*Math.sqrt(3)})),[8,8*Math.sqrt(3),16]]
    ]){
        const [o,a,b]=construction.vertices;
        const sides=[o.distanceTo(a),o.distanceTo(b),a.distanceTo(b)];
        sides.forEach((value,i)=>assert.ok(Math.abs(value-expected[i])<1e-8));
        assert.ok(Math.abs(a.clone().sub(o).dot(b.clone().sub(o)))<1e-8);
        const [left,corner,right]=construction.angle;
        assert.ok(Math.abs(corner.clone().sub(left).dot(right.clone().sub(corner)))<1e-8);
        assert.ok(left.clone().sub(o).cross(a.clone().sub(o)).length()<1e-8);
        assert.ok(right.clone().sub(o).cross(b.clone().sub(o)).length()<1e-8);
    }
});

test('construction strokes preserve individual reference semantics and equal cube sides',()=>{
    const cube={width:55,height:55,depth:55};
    const m={cube:true,state:'regular'};
    const base=refs.box(cube,m,'box-base');
    const space=refs.box(cube,m,'box-space');
    assert.deepEqual(base.sides.slice(0,2).map(side=>side.label),['l','l']);
    assert.equal(base.sides[0].color,base.sides[1].color);
    assert.deepEqual(base.sides[2],space.sides[0]);
    assert.equal(space.sides[2].dashed,refs.box(cube,m,'D').dashed);
    assert.equal(refs.box(cube,{...m,state:'ideal'},'box-space').sides.every(side=>side.dashed),true);
    const profile=THREE.PyramidGeometry.getRegularBaseProfile(5);
    const p={width:32,depth:32,height:60};
    for(const id of ['pyramid-apothem','pyramid-edge']){
        for(const side of refs.polygonConstruction(p,profile,{},id).sides){
            assert.equal(side.dashed,refs.pyramid(p,profile,side.label).dashed);
        }
    }
});

test('prism decompositions reconstruct the base and the half-sector for every admissible polygon',()=>{
    for(let n=3;n<=12;n++){
        const p={radiusTop:33,radiusBottom:33,height:60,radialSegments:n,thetaStart:.37};
        const profile=lesson.prismProfile(p);
        const axes=[[1,0,0],[0,1,0],[0,0,1]];
        const m=lesson.measurePrism(p,axes);
        const mesh=new THREE.Mesh(new THREE.CylinderGeometry(33,33,60,n,1,false,.37,2*Math.PI));
        mesh.geometry.applyMatrix(new THREE.Matrix4().makeScale(-1.25,1.5,1.25));
        mesh.transformations=[new THREE.Matrix4().makeScale(-1.25,1.5,1.25)];
        mesh.rotation.z=.38;
        mesh.position.set(12,-5,9);
        mesh.updateMatrixWorld(true);
        const source={referenceFrame:refs.frame(mesh),reference:(id,base)=>refs.prism(p,profile,id,base)};
        for(const base of ['upper','lower']){
            const fan=refs.worldReference(source,'base-fan',base);
            const [boundary,...rays]=fan.strokes.map(s=>s.points);
            const center=fan.marks[0];
            assert.equal(rays.length,n);
            let area=0;
            for(let i=0;i<n;i++){
                assert.ok(rays[i][0].equals(center)&&rays[i][1].equals(boundary[i]));
                const part=new THREE.Triangle(center,boundary[i],boundary[i+1]).getArea();
                assert.ok(Math.abs(part-m.B*1.25**2/n)<1e-8);
                area+=part;
            }
            assert.ok(Math.abs(area-m.B*1.25**2)<1e-8);
            const sum=refs.worldReference(source,'base-sum',base);
            assert.deepEqual(sum.faces[0],boundary.slice(0,-1));
            const right=refs.worldReference(source,'base-right',base);
            const [o,mid,a]=right.faces[0];
            assert.ok(Math.abs(o.clone().sub(mid).dot(a.clone().sub(mid)))<1e-8);
            const arc=right.strokes.at(-1).points.map(p=>p.clone().sub(o));
            assert.ok(Math.abs(arc[0].angleTo(arc.at(-1))-Math.PI/n)<1e-10);
            assert.ok(Math.abs(new THREE.Triangle(o,mid,a).getArea()-area/(2*n))<1e-8);
            assert.ok(right.normal.dot(mid.clone().sub(mesh.position))>0);
            for(const [id,sides] of [['base-equilateral',3],['base-square',4],['base-hexagon',6]]){
                const result=refs.worldReference(source,id,base);
                if(n!==sides){assert.equal(result,null);continue;}
                assert.ok(Math.abs(new THREE.Triangle(...result.faces[0]).getArea()-area/(n===6?6:2))<1e-8);
            }
        }
    }
});

test('circular regions use published vertices once, with rims and no triangulation edges',()=>{
    for(const n of [12,32,64]){
        const cylinder=new THREE.CylinderGeometry(11,11,23,n,2,false,.37);
        const cone=new THREE.ConeGeometry(11,23,n,2,false,.37);
        const inverted=new THREE.CylinderGeometry(11,0,23,n,2,false,.37);
        for(const [g,m,cap] of [[cylinder,{cone:false},1],[cone,{cone:true},2],[inverted,{cone:true,inverted:true},1]]){
            const mesh=new THREE.Mesh(g);
            const baked=new THREE.Matrix4().makeScale(-1.25,1.5,1.25);
            g.applyMatrix(baked);
            mesh.transformations=[baked];
            mesh.position.set(17,21,-4);
            mesh.rotation.z=.38;
            mesh.updateMatrixWorld(true);
            const referenceFrame=refs.frame(mesh), publishedFrame=mesh.matrixWorld;
            const source={referenceFrame,publishedFrame,reference:(symbol,base)=>refs.circularSurface(g,m,symbol,base)};
            for(const [symbol,base,groups,rims] of [
                ['B','upper',[cap],1],['B','lower',[m.cone?cap:2],1],
                ['round-lateral','upper',[0],m.cone?1:2],['S','upper',m.cone?[0,cap]:[0,1,2],m.cone?1:2]
            ]){
                const result=refs.worldReference(source,symbol,base);
                const expected=g.faces.filter(f=>groups.includes(f.materialIndex));
                assert.equal(result.faces.length,expected.length);
                assert.equal(result.boundaries.length,rims);
                assert.ok(result.boundaries.every(ring=>ring.length===n+1&&ring[0].equals(ring.at(-1))));
                expected.forEach((face,i)=>['a','b','c'].forEach((key,j)=>{
                    assert.ok(result.faces[i][j].equals(g.vertices[face[key]].clone().applyMatrix4(mesh.matrixWorld)));
                }));
                if(symbol==='B'){
                    const outward=new THREE.Vector3(0,groups[0]===1?1:-1,0).transformDirection(referenceFrame);
                    assert.ok(result.normal.dot(outward)>.999);
                }
            }
        }
        const g=new THREE.SphereGeometry(11,n,n/2), shell=refs.sphereSurface(g);
        assert.equal(shell.faces.length,g.faces.length);
        assert.deepEqual(shell.boundaries,[]);
        assert.equal(refs.sphere(g.parameters,'ellipsoid','S'),undefined);
    }
});
