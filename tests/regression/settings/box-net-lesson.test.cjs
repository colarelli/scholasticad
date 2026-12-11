'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {layout,evaluate,edges}=require('../../../js/helpers/BoxNet.js');
const box=require('../../../js/helpers/BoxLesson.js');
const eps=1e-7;
const close=(a,b)=>assert.ok(Math.abs(a-b)<eps,a+' compared with '+b);
const segment=(poses,{index,edge})=>[poses[index][edge],poses[index][(edge+1)%4]];
const extent=(points,axis)=>[Math.min(...points.map(p=>p[axis])),Math.max(...points.map(p=>p[axis]))];
const overlap=([a,b],[c,d])=>Math.min(b,d)-Math.max(a,c);
function crosses(start,end,corners){
    const u=corners[1].clone().sub(corners[0]), v=corners[3].clone().sub(corners[0]);
    const n=u.clone().cross(v).normalize(), delta=end.clone().sub(start);
    const denominator=n.dot(delta);
    if(Math.abs(denominator)<eps)return false;
    const t=n.dot(corners[0].clone().sub(start))/denominator;
    if(t<-eps||t>1+eps)return false;
    const p=start.clone().addScaledVector(delta,t).sub(corners[0]);
    const x=p.dot(u)/u.lengthSq(),y=p.dot(v)/v.lengthSq();
    return x>eps&&x<1-eps&&y>eps&&y<1-eps;
}
for(const [a,b,h] of [[55,55,55],[62,38,45],[120,11,24],[110,38,1.5]]){
    for(const strategy of ['simultaneous','coordinated']){
        test([a,b,h,strategy].join(' / '),()=>{
            const faces=layout(a,b,h), topology=edges(faces);
            assert.equal(topology.length,12);
            assert.equal(topology.filter(edge=>edge.hinge).length,5);
            const closed=evaluate(faces,0,strategy), flat=evaluate(faces,1,strategy);
            closed.forEach((face,i)=>face.forEach((p,j)=>close(p.distanceTo(faces[i].corners[j]),0)));
            const area=pose=>pose.reduce((sum,c)=>sum+c[1].distanceTo(c[0])*c[3].distanceTo(c[0]),0);
            const expected=box.measure({width:a,depth:b,height:h},[[1,0,0],[0,1,0],[0,0,1]],false,false).S;
            close(area(flat),expected);
            const svg=box.net({a,b,h});
            for(const [index,other] of [2,4,3,5,0,1].entries()){
                const scale=svg[2][2]/a;
                const x=extent(flat[index],'x'),y=extent(flat[index],'y');
                close((x[0]+a/2)*scale+svg[2][0],svg[other][0]);
                close((h/2+b-y[1])*scale+svg[0][1],svg[other][1]);
            }
            for(let step=0;step<=100;step++){
                const t=step/100,pose=evaluate(faces,t,strategy);
                close(area(pose),expected);
                for(const [index,face] of pose.entries()){
                    for(let edge=0;edge<4;edge++){
                        const [p,q]=segment(pose,{index,edge});
                        const [r,s]=segment(closed,{index,edge});
                        close(p.distanceTo(q),r.distanceTo(s));
                        for(let next=0;next<pose.length;next++){
                            if(next!==index)assert.ok(!crosses(p,q,pose[next]),'penetration at '+t);
                        }
                    }
                }
                for(const {first,second,hinge} of topology){
                    const [p,q]=segment(pose,first),[r,s]=segment(pose,second);
                    const gap=Math.min(p.distanceTo(r)+q.distanceTo(s),p.distanceTo(s)+q.distanceTo(r));
                    if(hinge||step===0)close(gap,0);
                    else if(step===100)assert.ok(gap>eps);
                }
            }
            for(const [i,face] of flat.entries()){
                face.forEach(p=>close(p.z,b/2));
                for(const next of flat.slice(i+1)){
                    assert.ok(overlap(extent(face,'x'),extent(next,'x'))<eps||overlap(extent(face,'y'),extent(next,'y'))<eps);
                }
            }
            const mid=evaluate(faces,.42,strategy);
            evaluate(faces,.95,strategy);
            evaluate(faces,.01,strategy);
            assert.deepEqual(evaluate(faces,.42,strategy),mid);
        });
    }
}


test('fixed-base cross preserves its root and geometry in transformed space',()=>{
    const THREE=require('../../../../../scholasticad/lib/threejs/three.js');
    const {metricFrame}=require('../../../js/helpers/BoxNet.js');
    for(const [a,b,h] of [[55,55,55],[62,38,45],[120,11,24],[110,38,1.5]]){
        const faces=layout(a,b,h,'base');
        const topology=edges(faces);
        assert.equal(topology.length,12);
        assert.equal(topology.filter(edge=>edge.hinge).length,5);
        for(const [angle,sx,sy,sz] of [[0,1,1,1],[.6,1,1,1],[Math.PI,1,1,1],[.9,-1.7,1.2,2]]){
            const frame=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(angle,angle/3,angle/4))
                .multiply(new THREE.Matrix4().makeScale(sx,sy,sz)).setPosition(new THREE.Vector3(12,75,-18));
            const metric=metricFrame(frame);
            const world=pose=>pose.map(face=>face.map(point=>point.clone().applyMatrix4(metric)));
            const closed=world(evaluate(faces,0));
            const canonical=layout(a/Math.abs(sx),b/Math.abs(sz),h/Math.abs(sy),'base');
            canonical.forEach((face,i)=>face.corners.forEach((corner,j)=>close(corner.clone().applyMatrix4(frame).distanceTo(closed[i][j]),0)));
            for(let step=0;step<=100;step++){
                const pose=world(evaluate(faces,step/100));
                pose[0].forEach((point,index)=>close(point.distanceTo(closed[0][index]),0));
                if(step===100)for(const point of pose.flat())close(point.clone().sub(pose[0][0]).dot(new THREE.Vector3(0,1,0).transformDirection(metric)),0);
                for(const [i,face] of pose.entries()){
                    close(face[1].distanceTo(face[0])*face[3].distanceTo(face[0]),
                        closed[i][1].distanceTo(closed[i][0])*closed[i][3].distanceTo(closed[i][0]));
                    for(let edge=0;edge<4;edge++){
                        const [p,q]=segment(pose,{index:i,edge});
                        const [r,s]=segment(closed,{index:i,edge});
                        close(p.distanceTo(q),r.distanceTo(s));
                        pose.forEach((other,j)=>{
                            if(i!==j)assert.ok(!crosses(p,q,other),'intersection at '+step);
                        });
                    }
                }
                for(const {first,second,hinge} of topology){
                    if(!hinge)continue;
                    const [p,q]=segment(pose,first),[r,s]=segment(pose,second);
                    close(Math.min(p.distanceTo(r)+q.distanceTo(s),p.distanceTo(s)+q.distanceTo(r)),0);
                }
            }
        }
        const flat=evaluate(faces,1);
        for(const [index,face] of flat.entries()){
            for(const other of flat.slice(index+1)){
                assert.ok(overlap(extent(face,'x'),extent(other,'x'))<eps||overlap(extent(face,'z'),extent(other,'z'))<eps);
            }
        }
        const mid=evaluate(faces,.42);
        evaluate(faces,0);
        evaluate(faces,1);
        assert.deepEqual(evaluate(faces,.42),mid);
    }
});
