(function(root){
    'use strict';
    const up=()=>new THREE.Vector3(0,1,0);

    function plane(reference,solidCenter){
        if(!reference||reference.kind==='nominal')return null;
        const points=reference.vertices || (reference.mixed
            ? reference.strokes.flatMap(stroke=>stroke.points).concat(reference.faces?.flat()||[])
            : reference.faces?.flat() || (reference.closed?reference.points:[]));
        if(points.length<3)return null;
        const first=points[0], axis=points.reduce((best,p)=>p.distanceToSquared(first)>best.distanceToSquared(first)?p:best);
        const edge=axis.clone().sub(first), size=edge.length();
        if(size<1e-7)return null;
        const normal=points.reduce((best,p)=>{
            const cross=edge.clone().cross(p.clone().sub(first));
            return cross.lengthSq()>best.lengthSq()?cross:best;
        },new THREE.Vector3());
        if(normal.length()<size*size*1e-8)return null;
        normal.normalize();
        if(points.some(p=>Math.abs(p.clone().sub(first).dot(normal))>size*1e-7))return null;
        const origin=reference.normal || first.clone().sub(solidCenter);
        const internal=reference.location==='volume';
        const outside=!internal&&Math.abs(origin.dot(normal))>size*1e-7;
        if(outside&&origin.dot(normal)<0)normal.negate();
        return {points,normal,outside,internal,triangle:reference.vertices,angle:reference.angle};
    }

    function screen(camera,geometry,width,height){
        const project=p=>{
            const q=p.clone().project(camera);
            return new THREE.Vector2(q.x*width/2,q.y*height/2);
        };
        const points=geometry.points.map(project);
        const safe=points.every(p=>Math.abs(p.x)<width*.42&&Math.abs(p.y)<height*.37);
        if(!geometry.triangle)return {safe,recognizable:safe};
        const [a,b,c]=geometry.triangle.map(project);
        const doubleArea=Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x));
        const lengths=[a.distanceTo(b),b.distanceTo(c),c.distanceTo(a)];
        const angle=geometry.angle?.map(project);
        const squareReadable=!angle||Math.min(angle[0].distanceTo(angle[1]),angle[1].distanceTo(angle[2]))>=5;
        return {safe,recognizable:safe&&Math.min(...lengths)>=28&&doubleArea/Math.max(...lengths)>=18&&squareReadable};
    }

    function pose(reference,mesh,camera,width,height){
        const bounds=new THREE.Box3().setFromObject(mesh), solidCenter=bounds.getCenter(new THREE.Vector3());
        const geometry=plane(reference,solidCenter);
        if(!geometry||width<80||height<80)return null;
        const center=new THREE.Box3().setFromPoints(geometry.points).getCenter(new THREE.Vector3());
        center.addScaledVector(geometry.normal,geometry.points[0].clone().sub(center).dot(geometry.normal));
        const toward=camera.isOrthographicCamera?camera.getWorldDirection(new THREE.Vector3()).negate()
            :camera.position.clone().sub(center).normalize();
        const {normal,outside,internal}=geometry;
        if(!outside&&toward.dot(normal)<0)normal.negate();
        const alignment=normal.dot(toward), view=screen(camera,geometry,width,height);
        if(view.recognizable&&alignment>(internal?.64:.84)&&(!internal||alignment<.985))return null;
        const radius=Math.max(bounds.getSize(new THREE.Vector3()).length()*.46,
            ...geometry.points.map(p=>p.distanceTo(center)));
        const factor=Math.max(1,height/width), perspective=!camera.isOrthographicCamera;
        const distance=perspective ? radius*factor*(1+1.35*camera.zoom/Math.tan(camera.fov*Math.PI/360))
            :Math.max(100,radius*3);
        const zoom=perspective?camera.zoom:Math.max(distance,100)*Math.tan(Math.PI/8)/(radius*1.38*factor);
        const right=up().cross(normal);
        if(right.lengthSq()<1e-12)right.set(1,0,0);
        right.normalize();
        const tangent=normal.clone().cross(right);
        const candidates=internal
            ? [right,tangent,right.clone().negate(),tangent.clone().negate()].map(axis=>normal.clone().addScaledVector(axis,.37).normalize())
            : [normal.clone()];
        const sample=camera.clone();
        sample.zoom=zoom;
        if(!perspective){
            const half=distance*Math.tan(Math.PI/8);
            Object.assign(sample,{top:half,bottom:-half,left:-half*Math.max(1,width/height),right:half*Math.max(1,width/height)});
        }
        sample.updateProjectionMatrix();
        candidates.sort((a,b)=>b.dot(toward)-a.dot(toward));
        for(const candidate of candidates){
            if(Math.abs(candidate.y)>1-1e-12)candidate.addScaledVector(toward.clone().setY(0).normalize(),1e-6).normalize();
            const position=center.clone().addScaledVector(candidate,distance);
            sample.position.copy(position);
            sample.lookAt(center);
            sample.updateMatrixWorld(true);
            if(screen(sample,geometry,width,height).recognizable)return {position,target:center,zoom};
        }
        return null;
    }
    root.ScholastiCADLessonFraming={pose,plane,screen};
})(globalThis);
