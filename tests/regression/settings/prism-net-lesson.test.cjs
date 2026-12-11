'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const THREE=require('../../../lib/threejs/three.js');
const prism=require('../../../js/helpers/PyramidLesson.js');
const box=require('../../../js/helpers/BoxNet.js');
const net=require('../../../js/helpers/PrismNet.js');
const epsilon=1e-7;
const close=(a,b)=>assert.ok(Math.abs(a-b)<epsilon, a+' != '+b);
const segment=(pose,{index,edge})=>[pose[index][edge],pose[index][(edge+1)%pose[index].length]];
function normal(face){
    return face[1].clone().sub(face[0]).cross(face[2].clone().sub(face[0])).normalize();
}
function area(face){
    let result=0;
    for(let i=1;i<face.length-1;i++)result+=new THREE.Triangle(face[0],face[i],face[i+1]).getArea();
    return result;
}
function intersects(a,b){
    const na=normal(a),nb=normal(b), direction=na.clone().cross(nb);
    if(direction.length()<epsilon){
        if(Math.abs(b[0].clone().sub(a[0]).dot(na))>epsilon)return false;
        for(const face of [a,b]){
            for(let i=0;i<face.length;i++){
                const axis=face[(i+1)%face.length].clone().sub(face[i]).cross(na).normalize();
                const aa=a.map(p=>p.dot(axis)),bb=b.map(p=>p.dot(axis));
                if(Math.min(Math.max(...aa),Math.max(...bb))-Math.max(Math.min(...aa),Math.min(...bb))<=epsilon)return false;
            }
        }
        return true;
    }
    function cuts(first,second,n){
        for(let i=0;i<first.length;i++){
            const start=first[i],edge=first[(i+1)%first.length].clone().sub(start);
            const denominator=edge.dot(n);
            if(Math.abs(denominator)<epsilon)continue;
            const t=second[0].clone().sub(start).dot(n)/denominator;
            if(t< -epsilon||t>1+epsilon)continue;
            const point=start.clone().addScaledVector(edge,t);
            if(second.every((p,j)=>second[(j+1)%second.length].clone().sub(p).cross(point.clone().sub(p)).dot(n)>epsilon))return true;
        }
        return false;
    }
    return cuts(a,b,nb)||cuts(b,a,na);
}
const collisions=pose=>pose.flatMap((face,i)=>pose.slice(i+1).flatMap((next,j)=>intersects(face,next)?[[i,i+j+1]]:[]));
for(let n=3;n<=12;n++){
    test(n+' sides unfold into a connected band of width P and height h',()=>{
        for(const height of [3,20,60,160]){
            const p={radialSegments:n,radiusTop:29,radiusBottom:29,height,thetaStart:.37};
            const measured=prism.measurePrism(p,[[1,0,0],[0,1,0],[0,0,1]]);
            const geometry=net.definition(prism.prismProfile(p),29,height);
            const {faces,edges}=geometry;
            assert.equal(faces.length,n+2);
            assert.equal(edges.filter(edge=>edge.hinge).length,n+1);
            assert.equal(faces[n].parent,Math.floor((n-1)/2));
            assert.equal(faces[n+1].parent,faces[n].parent);
            const closed=geometry.points(0),flat=geometry.points(1);
            assert.deepEqual(closed,faces.map(face=>face.corners));
            assert.ok(flat.flat().every(p=>Math.abs(p.clone().sub(flat[0][0]).dot(normal(flat[0])))<epsilon));
            const direction=flat[0][1].clone().sub(flat[0][0]).normalize();
            const band=flat.slice(0,n).flat();
            const extent=band.map(point=>point.dot(direction));
            close(Math.max(...extent)-Math.min(...extent),measured.P);
            const perpendicular=flat[0][3].clone().sub(flat[0][0]).normalize();
            const heights=band.map(point=>point.dot(perpendicular));
            close(Math.max(...heights)-Math.min(...heights),height);
            for(const total of [true,false]){
                const [width,altitude]=geometry.dimensions(flat,total);
                close(width.start.distanceTo(width.end),total?measured.P:measured.l);
                close(altitude.start.distanceTo(altitude.end),height);
            }
            close(flat.reduce((sum,face)=>sum+area(face),0),measured.S);
            for(let step=0;step<=100;step++){
                const pose=geometry.points(step/100);
                pose[n].forEach((point,i)=>close(point.distanceTo(closed[n][i]),0));
                assert.deepEqual(collisions(pose),[],'intersection at '+step+'%');
                for(const {first,second,hinge} of edges){
                    const [a,b]=segment(pose,first),[c,d]=segment(pose,second);
                    if(hinge)close(Math.min(a.distanceTo(c)+b.distanceTo(d),a.distanceTo(d)+b.distanceTo(c)),0);
                    const [p,q]=segment(closed,first);
                    close(a.distanceTo(b),p.distanceTo(q));
                }
                pose.forEach((face,i)=>close(area(face),area(closed[i])));
            }
            const mid=geometry.points(.42);
            geometry.points(1);
            geometry.points(0);
            assert.deepEqual(geometry.points(.42),mid);
        }
    });
}
test('world metric frame follows a reflected, rotated and translated prism',()=>{
    const matrix=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.62,.27,-.55))
        .multiply(new THREE.Matrix4().makeScale(-1.5,2,1.5)).setPosition(new THREE.Vector3(5,40,-12));
    const metric=box.metricFrame(matrix);
    const profile=prism.prismProfile({radialSegments:5,thetaStart:.37});
    const effective=net.definition(profile,45,80), canonical=net.definition(profile,30,40);
    const closed=effective.points(0).map(face=>face.map(point=>point.applyMatrix4(metric)));
    closed.forEach((face,i)=>face.forEach((point,j)=>close(point.distanceTo(canonical.faces[i].corners[j].clone().applyMatrix4(matrix)),0)));
    const world=effective.points(1).map(face=>face.map(point=>point.applyMatrix4(metric)));
    world[5].forEach((point,i)=>close(point.distanceTo(closed[5][i]),0));
    close(world.reduce((s,f)=>s+area(f),0),closed.reduce((s,f)=>s+area(f),0));
});


test('radial nets preserve either selected cap for 3 to 12 sides',()=>{
    for(let n=3;n<=12;n++){
        const profile=prism.prismProfile({radialSegments:n,thetaStart:.37});
        for(const height of [3,20,60,160])for(const base of ['lower','upper']){
            const geometry=net.definition(profile,29,height,'radial',base);
            const closed=geometry.points(0),flat=geometry.points(1);
            assert.equal(geometry.faces[0].id,base);
            assert.equal(geometry.edges.filter(edge=>edge.hinge).length,n+1);
            assert.ok(flat.flat().every(p=>Math.abs(p.y-closed[0][0].y)<epsilon));
            const total=closed.reduce((sum,face)=>sum+area(face),0);
            for(let step=0;step<=100;step++){
                const pose=geometry.points(step/100);
                assert.deepEqual(pose[0],closed[0]);
                assert.deepEqual(collisions(pose),[],'intersection at '+step+'%');
                close(pose.reduce((sum,face)=>sum+area(face),0),total);
                for(const {first,second,hinge} of geometry.edges){
                    const [p,q]=segment(pose,first),[a,b]=segment(closed,first);
                    close(p.distanceTo(q),a.distanceTo(b));
                    if(hinge){
                        const [u,v]=segment(pose,second);
                        close(Math.min(p.distanceTo(u)+q.distanceTo(v),p.distanceTo(v)+q.distanceTo(u)),0);
                    }
                }
            }
        }
    }
});
