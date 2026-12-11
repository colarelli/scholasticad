(function(root,factory){
    if(typeof module==='object')module.exports=factory(require('../../lib/threejs/three.js'),require('./BoxNet.js'));
    else root.ScholastiCADPrismNet=factory(root.THREE,root.ScholastiCADBoxNet);
})(globalThis,function(THREE,boxNet){
    'use strict';
    function definition(profile,radius,height,topology='strip',base='lower'){
        const lower=profile.vertices.map(({x,z})=>new THREE.Vector3(x*radius,-height/2,z*radius));
        const upper=lower.map(point=>point.clone().setY(height/2));
        const count=lower.length;
        const vertical=new THREE.Vector3(0,1,0);
        const sides=lower.map((point,index)=>{
            const next=(index+1)%count;
            return {id:'side-'+index,kind:'side',corners:[point,lower[next],upper[next],upper[index]]};
        });
        function hinge(face,parent,ring,index,from,to){
            const pivot=ring[index];
            const direction=ring[(index+1)%count].clone().sub(pivot).normalize();
            const angle=Math.sign(direction.clone().cross(from).dot(to))*Math.PI/2;
            return {...face,parent,pivot,direction,angle};
        }
        const inward=(ring,index)=>ring[index].clone().lerp(ring[(index+1)%count],.5).setY(0).negate().normalize();
        const caps=[{id:'lower',kind:'base',corners:lower},{id:'upper',kind:'base',corners:upper}];
        let faces, direction, anchor;
        if(topology==='radial'){
            const fixed=base==='upper'?1:0;
            const root=caps[fixed], opposite=caps[1-fixed];
            const toward=vertical.clone().multiplyScalar(fixed?-1:1);
            faces=[root,...sides.map((face,index)=>hinge(face,0,root.corners,index,toward,inward(root.corners,index).negate())),
                hinge(opposite,1,opposite.corners,0,inward(opposite.corners,0),toward)];
            direction=new THREE.Vector3(.36,toward.y,.45);
        }else{
            const attachment=Math.floor((count-1)/2);
            faces=sides.map((face,index)=>index?{...face,parent:index-1,pivot:lower[index],
                direction:vertical,angle:-2*Math.PI/count}:face);
            faces.push(...caps.map((face,index)=>hinge(face,attachment,face.corners,attachment,
                inward(face.corners,attachment),vertical.clone().multiplyScalar(index?1:-1))));
            // Express the existing strip in the moving lower cap's frame.
            // Applying one common inverse preserves the entire relative motion.
            anchor=count;
            const tangent=lower[(attachment+1)%count].clone().sub(lower[attachment]).normalize();
            direction=vertical.clone().addScaledVector(tangent,.16).addScaledVector(inward(lower,attachment),-.44);
        }
        return {faces,edges:boxNet.edges(faces),direction,selected,topology,
            dimensions:topology==='strip'?(points,total)=>dimensions(points,total,count,radius,height):null,
            points:opening=>evaluate(faces,opening,anchor)};
    }

    function evaluate(faces,opening,anchor){
        const angleFraction=THREE.Math.clamp(opening,0,1);
        const transforms=[];
        for(const face of faces){
            const transform=new THREE.Matrix4();
            if(face.parent!==undefined){
                const {x,y,z}=face.pivot;
                transform.makeTranslation(x,y,z)
                    .multiply(new THREE.Matrix4().makeRotationAxis(face.direction,angleFraction*face.angle))
                    .multiply(new THREE.Matrix4().makeTranslation(-x,-y,-z))
                    .premultiply(transforms[face.parent]);
            }
            transforms.push(transform);
        }
        const fixed=anchor===undefined?null:new THREE.Matrix4().getInverse(transforms[anchor]);
        return faces.map((face,index)=>face.corners.map(point=>{
            const moved=point.clone().applyMatrix4(transforms[index]);
            return fixed?moved.applyMatrix4(fixed):moved;
        }));
    }

    function diagram(net){
        const flat=net.points(1), origin=flat[0][0];
        const horizontal=net.topology==='strip'?flat[0][1].clone().sub(origin).normalize():new THREE.Vector3(1,0,0);
        const vertical=net.topology==='strip'?origin.clone().sub(flat[0][3]).normalize():new THREE.Vector3(0,0,1);
        const planar=flat.map(face=>face.map(point=>{
            const offset=point.clone().sub(origin);
            return [offset.dot(horizontal),offset.dot(vertical)];
        }));
        const xs=planar.flat().map(point=>point[0]), ys=planar.flat().map(point=>point[1]);
        const x=Math.min(...xs), y=Math.min(...ys);
        const width=Math.max(...xs)-x, height=Math.max(...ys)-y;
        const scale=Math.min(132/width,92/height);
        return planar.map((face,index)=>({
            id:net.faces[index].id,kind:net.faces[index].kind,
            points:face.map(([u,v])=>[(156-width*scale)/2+(u-x)*scale,(112-height*scale)/2+(v-y)*scale].join(',')).join(' ')
        }));
    }

    function dimensions(points,total,count,radius,height){
        const origin=points[0][0];
        const horizontal=points[0][1].clone().sub(origin).normalize();
        const vertical=points[0][3].clone().sub(origin).normalize();
        const positions=points.flat().map(point=>point.clone().sub(origin));
        const upper=total?Math.max(...positions.map(point=>point.dot(vertical))):height;
        const left=Math.min(0,...positions.map(point=>point.dot(horizontal)));
        const side=2*radius*Math.sin(Math.PI/count);
        const margin=Math.max(2,Math.min(height,side)*.18);
        const at=(x,y)=>origin.clone().addScaledVector(horizontal,x).addScaledVector(vertical,y);
        const width=total?count*side:side;
        return [
            {start:at(0,upper+margin),end:at(width,upper+margin),anchor:at(width/2,upper+2*margin),
                tick:vertical.clone().multiplyScalar(margin*.25)},
            {start:at(left-margin,0),end:at(left-margin,height),anchor:at(left-2*margin,height/2),
                tick:horizontal.clone().multiplyScalar(margin*.25)}
        ];
    }

    function selected(symbol,face,base){
        return symbol==='S'||symbol==='B'&&face.id===base||
            symbol==='prism-area-bases'&&face.kind==='base'||
            symbol==='prism-area-lateral'&&face.kind==='side'||
            symbol==='prism-area-face'&&face.id==='side-0';
    }

    function supports(symbol){
        return ['B','S','prism-area-bases','prism-area-lateral','prism-area-face'].includes(symbol);
    }
    return {definition,diagram,selected,supports};
});
