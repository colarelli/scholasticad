(function(root,factory){
    if(typeof module==='object')module.exports=factory(require('../../lib/threejs/three.js'));
    else root.ScholastiCADBoxNet=factory(root.THREE);
})(globalThis,function(THREE){
    'use strict';
    const vector=coords=>new THREE.Vector3(...coords);
    function layout(a,b,h,topology){
        const x=a/2,y=h/2,z=b/2;
        const face=(id,pair,corners,parent,pivot,axis,sign)=>({id,pair,corners:corners.map(vector),parent,pivot,axis,sign});
        const strip=[
            face('front',1,[[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]]),
            face('right',2,[[x,-y,z],[x,-y,-z],[x,y,-z],[x,y,z]],0,[x,-y,z],[0,1,0],-1),
            face('back',1,[[x,-y,-z],[-x,-y,-z],[-x,y,-z],[x,y,-z]],1,[x,-y,-z],[0,1,0],-1),
            face('left',2,[[-x,-y,-z],[-x,-y,z],[-x,y,z],[-x,y,-z]],2,[-x,-y,-z],[0,1,0],-1),
            face('top',0,[[-x,y,z],[x,y,z],[x,y,-z],[-x,y,-z]],0,[-x,y,z],[1,0,0],1),
            face('bottom',0,[[-x,-y,-z],[x,-y,-z],[x,-y,z],[-x,-y,z]],0,[-x,-y,z],[1,0,0],-1)
        ];
        if(topology!=='base')return strip;
        const hinge=(index,parent,pivot,axis,sign)=>({...strip[index],parent,pivot,axis,sign});
        return [
            {...strip[5],parent:undefined},
            hinge(0,0,[-x,-y,z],[1,0,0],1),
            hinge(1,0,[x,-y,z],[0,0,1],-1),
            hinge(2,0,[x,-y,-z],[1,0,0],-1),
            hinge(3,0,[-x,-y,-z],[0,0,1],1),
            hinge(4,1,[-x,y,z],[1,0,0],1)
        ];
    }
    function metricFrame(frame){
        const result=frame.clone();
        for(const column of [0,4,8]){
            const length=Math.hypot(...result.elements.slice(column,column+3));
            for(let i=0;i<3;i++)result.elements[column+i]/=length;
        }
        return result;
    }
    function evaluate(faces,opening,strategy){
        const matrices=[];
        return faces.map((face,index)=>{
            const transform=new THREE.Matrix4();
            if(index){
                const phase=strategy==='coordinated'
                    ? THREE.Math.clamp((opening-(index>=2&&index<=3?.35:0))/.65,0,1)
                    : THREE.Math.clamp(opening,0,1);
                const [x,y,z]=face.pivot;
                transform.makeTranslation(x,y,z)
                    .multiply(new THREE.Matrix4().makeRotationAxis(vector(face.axis),face.sign*phase*Math.PI/2))
                    .multiply(new THREE.Matrix4().makeTranslation(-x,-y,-z))
                    .premultiply(matrices[face.parent]);
            }
            matrices.push(transform);
            return face.corners.map(point=>point.clone().applyMatrix4(transform));
        });
    }
    function edges(faces){
        const ids=new Map();
        for(const [index,face] of faces.entries()){
            face.corners.forEach((start,edge)=>{
                const end=face.corners[(edge+1)%face.corners.length];
                const key=[start.toArray().join(','),end.toArray().join(',')].sort().join('|');
                if(!ids.has(key))ids.set(key,[]);
                ids.get(key).push({index,edge});
            });
        }
        return [...ids.values()].map(([first,second])=>({
            first,second,hinge:faces[second.index].parent===first.index
        }));
    }
    function diagram(a,b,h){
        const faces=layout(a,b,h,'base');
        const flat=evaluate(faces,1);
        const bounds=new THREE.Box3().setFromPoints(flat.flat());
        const size=bounds.getSize(new THREE.Vector3());
        const scale=Math.min(132/size.x,88/size.z);
        const left=(156-size.x*scale)/2, top=(108-size.z*scale)/2;
        return flat.map((points,index)=>({
            id:faces[index].id,pair:faces[index].pair,
            points:points.map(p=>[left+(p.x-bounds.min.x)*scale,top+(p.z-bounds.min.z)*scale].join(',')).join(' ')
        }));
    }
    function selected(symbol,face){
        return symbol==='S'||symbol==='B'&&face.id==='top'||
            symbol==='box-lateral'&&face.pair>0||
            ['box-pair-ab','box-pair-ah','box-pair-bh'][face.pair]===symbol;
    }
    function supports(symbol){
        return ['B','S','box-lateral','box-pair-ab','box-pair-ah','box-pair-bh'].includes(symbol);
    }
    function definition(a,b,h){
        const faces=layout(a,b,h,'base');
        return {faces,edges:edges(faces),direction:new THREE.Vector3(.47,1,.54),selected,
            points:opening=>evaluate(faces,opening)};
    }
    return {layout,evaluate,edges,metricFrame,diagram,selected,supports,definition};
});
