(function(){
    'use strict';
    function pose(lesson,camera,viewport,net,percent){
        const engine=window.ScholastiCADBoxNet;
        const frame=engine.metricFrame(lesson.referenceFrame);
        const samples=percent===undefined?Array.from({length:41},(_,i)=>i/40):[percent/100];
        const points=samples.map(opening=>net.points(opening).flat()
            .map(point=>point.applyMatrix4(frame))).flat();
        if(net.dimensions&&(percent===undefined||percent===100)){
            const flat=net.points(1);
            for(const total of [true,false]){
                for(const {start,end,anchor} of net.dimensions(flat,total)){
                    points.push(...[start,end,anchor].map(point=>point.applyMatrix4(frame)));
                }
            }
        }
        const width=viewport.width, height=viewport.height;
        if(width<220||height<200)return null;
        const direction=net.direction.clone().transformDirection(frame);
        if(Math.abs(direction.dot(camera.up))>.98)direction.add(new THREE.Vector3(.35,0,0)).normalize();
        const right=camera.up.clone().cross(direction).normalize();
        const up=direction.clone().cross(right);
        const center=new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
        const target=center.clone();
        const range=(axis)=>{
            const values=points.map(point=>point.clone().sub(center).dot(axis));
            return [Math.min(...values),Math.max(...values)];
        };
        for(const axis of [right,up]){
            const [low,high]=range(axis);
            target.addScaledVector(axis,(low+high)/2);
        }
        const sample=camera.clone();
        const size=new THREE.Box3().setFromPoints(points).getSize(new THREE.Vector3()).length();
        const orthographic=camera.isOrthographicCamera;
        const canvasWidth=viewport.canvasWidth||width;
        const aspect=canvasWidth/height;
        const safe={left:-1+128/canvasWidth,right:-1+2*(width-(net.dimensions?58:22))/canvasWidth,
            top:1-Math.max(lesson.prism?286:230,2*(viewport.panelBottom+8))/height,bottom:-1+126/height};
        // Offset the interest point into the actual visible rectangle when the canvas also runs behind the sidebar.
        const origin=target.clone();
        function test(distance){
            target.copy(origin);
            const halfHeight=distance*Math.tan(Math.PI/8)/(orthographic?1:sample.zoom);
            target.addScaledVector(right,-(safe.left+safe.right)/2*halfHeight*aspect);
            target.addScaledVector(up,-(safe.top+safe.bottom)/2*halfHeight);
            sample.position.copy(target).addScaledVector(direction,distance);
            if(orthographic){
                const half=Math.max(100,distance)*Math.tan(Math.PI/8);
                sample.zoom=half/halfHeight;
                Object.assign(sample,{top:half,bottom:-half,left:-half*aspect,right:half*aspect});
            }
            sample.lookAt(target);
            sample.updateProjectionMatrix();
            sample.updateMatrixWorld(true);
            return points.every(point=>{
                const q=point.clone().project(sample);
                return q.x>=safe.left&&q.x<=safe.right&&q.y>=safe.bottom&&q.y<=safe.top&&Math.abs(q.z)<1;
            });
        }
        let low=Math.max(size*.25,camera.near*2), high=size*8;
        if(!test(high))return null;
        for(let i=0;i<18;i++){
            const mid=(low+high)/2;
            if(test(mid))high=mid;
            else low=mid;
        }
        test(high*1.04);
        return {position:sample.position.clone(),target:target.clone(),zoom:sample.zoom};
    }
    window.ScholastiCADNetFraming={pose};
})();
