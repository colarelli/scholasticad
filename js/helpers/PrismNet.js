(function(root,factory){
    if(typeof module==='object')module.exports=factory(require('../../lib/threejs/three.js'),require('./BoxNet.js'));
    else root.ScholastiCADPrismNet=factory(root.THREE,root.ScholastiCADBoxNet);
})(globalThis,function(THREE,boxNet){
    'use strict';
    function definition(profile,radius,height){
        const lower=profile.vertices.map(({x,z})=>new THREE.Vector3(x*radius,-height/2,z*radius));
        const upper=lower.map(point=>point.clone().setY(height/2));
        const count=lower.length;
        const vertical=new THREE.Vector3(0,1,0);
        const faces=lower.map((point,index)=>{
            const next=(index+1)%count;
            return {id:'side-'+index,kind:'side',corners:[point,lower[next],upper[next],upper[index]],
                parent:index?index-1:undefined,pivot:point,direction:vertical,angle:-2*Math.PI/count};
        });
        const attachment=Math.floor((count-1)/2);
        for(const [id,ring] of [['lower',lower],['upper',upper]]){
            const pivot=ring[attachment];
            const next=ring[(attachment+1)%count];
            const direction=next.clone().sub(pivot).normalize();
            const inward=pivot.clone().lerp(next,.5).setY(0).negate().normalize();
            const outward=vertical.clone().multiplyScalar(id==='upper'?1:-1);
            const angle=Math.sign(direction.clone().cross(inward).dot(outward))*Math.PI/2;
            faces.push({id,kind:'base',corners:ring,parent:attachment,pivot,direction,angle});
        }
        const axis=lower[1].clone().sub(lower[0]).normalize();
        const outward=lower[0].clone().lerp(lower[1],.5).setY(0).normalize();
        const direction=outward.addScaledVector(axis,-.26).add(new THREE.Vector3(0,.27,0));
        return {faces,edges:boxNet.edges(faces),direction,selected,points:opening=>evaluate(faces,opening)};
    }

    function evaluate(faces,opening){
        const angleFraction=THREE.Math.clamp(opening,0,1);
        const transforms=[];
        return faces.map(face=>{
            const transform=new THREE.Matrix4();
            if(face.parent!==undefined){
                const {x,y,z}=face.pivot;
                transform.makeTranslation(x,y,z)
                    .multiply(new THREE.Matrix4().makeRotationAxis(face.direction,angleFraction*face.angle))
                    .multiply(new THREE.Matrix4().makeTranslation(-x,-y,-z))
                    .premultiply(transforms[face.parent]);
            }
            transforms.push(transform);
            return face.corners.map(point=>point.clone().applyMatrix4(transform));
        });
    }

    function diagram(net){
        const flat=net.points(1), origin=flat[0][0];
        const horizontal=flat[0][1].clone().sub(origin).normalize();
        const planar=flat.map(face=>face.map(point=>[point.clone().sub(origin).dot(horizontal),origin.y-point.y]));
        const xs=planar.flat().map(point=>point[0]), ys=planar.flat().map(point=>point[1]);
        const x=Math.min(...xs), y=Math.min(...ys);
        const width=Math.max(...xs)-x, height=Math.max(...ys)-y;
        const scale=Math.min(132/width,92/height);
        return planar.map((face,index)=>({
            id:net.faces[index].id,kind:net.faces[index].kind,
            points:face.map(([u,v])=>[(156-width*scale)/2+(u-x)*scale,(112-height*scale)/2+(v-y)*scale].join(',')).join(' ')
        }));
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
