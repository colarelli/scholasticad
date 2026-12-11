/* The net is part of the lesson render pass and never joins the model scene. */
(function(){
    'use strict';
    function create(surfaceMaterial){
        const engine=window.ScholastiCADBoxNet;
        const scene=new THREE.Scene();
        scene.name='lesson-box-net';
        const panels=Array.from({length:6},()=>{
            const geometry=new THREE.BufferGeometry();
            geometry.addAttribute('position',new THREE.BufferAttribute(new Float32Array(12),3));
            geometry.setIndex([0,1,2,0,2,3]);
            const material=surfaceMaterial({strength:0,veil:0,pitch:12,base:new THREE.Color()});
            const panel=new THREE.Mesh(geometry,material);
            panel.frustumCulled=false;
            scene.add(panel);
            return panel;
        });
        function line(dashed,count){
            const geometry=new THREE.BufferGeometry();
            geometry.addAttribute('position',new THREE.BufferAttribute(new Float32Array(count*6),3));
            geometry.addAttribute('lineDistance',new THREE.BufferAttribute(new Float32Array(count*2),1));
            const material=dashed?new THREE.LineDashedMaterial({color:0x274159,dashSize:2,gapSize:1})
                :new THREE.LineBasicMaterial({color:0x252f35});
            const line=new THREE.LineSegments(geometry,material);
            line.frustumCulled=false;
            scene.add(line);
            return geometry;
        }
        const border=line(false,14), fold=line(true,5);
        let definition, opening, faces, edges, points;
        function update(lesson,value){
            if(lesson===definition && value===opening)return;
            if(lesson!==definition){
                faces=engine.layout(lesson.a,lesson.b,lesson.h,'base');
                edges=engine.edges(faces);
            }
            definition=lesson;
            opening=value;
            const frame=engine.metricFrame(lesson.referenceFrame);
            points=engine.evaluate(faces,value/100).map(face=>face.map(point=>point.applyMatrix4(frame)));
            points.forEach((face,index)=>{
                const position=panels[index].geometry.attributes.position;
                face.forEach((point,i)=>position.setXYZ(i,point.x,point.y,point.z));
                position.needsUpdate=true;
            });
            let cutIndex=0, foldIndex=0;
            function append(geometry,index,edge){
                const p=points[edge.index][edge.edge], q=points[edge.index][(edge.edge+1)%4];
                const {position,lineDistance}=geometry.attributes;
                position.setXYZ(index,p.x,p.y,p.z);
                position.setXYZ(index+1,q.x,q.y,q.z);
                lineDistance.setX(index,0);
                lineDistance.setX(index+1,p.distanceTo(q));
            }
            for(const edge of edges){
                if(edge.hinge){append(fold,foldIndex,edge.first);foldIndex+=2;}
                else{
                    append(border,cutIndex,edge.first);
                    cutIndex+=2;
                    if(value>0){append(border,cutIndex,edge.second);cutIndex+=2;}
                }
            }
            for(const [geometry,count] of [[border,cutIndex],[fold,foldIndex]]){
                geometry.setDrawRange(0,count);
                geometry.attributes.position.needsUpdate=true;
                geometry.attributes.lineDistance.needsUpdate=true;
            }
        }
        function workplaneMaterials(scope){
            if(!scope.plane2?.visible || !scope.grid?.visible)return [];
            const plane=scope.plane2;
            const normal=new THREE.Vector3(0,0,1).transformDirection(plane.matrixWorld);
            const origin=plane.getWorldPosition(new THREE.Vector3());
            const distances=points.flat().map(point=>point.clone().sub(origin).dot(normal));
            const low=Math.min(...distances), high=Math.max(...distances);
            if(low>1e-5 || high< -1e-5)return [];
            const materials=new Set([plane.material]);
            scope.grid.traverse(object=>{
                if(object.material)for(const material of [].concat(object.material))materials.add(material);
            });
            return [...materials].map(material=>[material,material.depthWrite,material.opacity,material.transparent]);
        }
        return {
            draw(scope,{mesh,lesson,percent,highlight},drawMain){
                update(lesson,percent);
                const {renderer,camera}=scope;
                for(const [index,panel] of panels.entries()){
                    const uniforms=panel.material.uniforms;
                    uniforms.base.value.copy(mesh.originalHex||mesh.material.color);
                    uniforms.hatch.value=engine.selected(highlight,faces[index])?.74:0;
                    uniforms.pixelRatio.value=renderer.getPixelRatio();
                }
                const masks=new Map();
                const hide=object=>{
                    if(!masks.has(object))masks.set(object,object.layers.mask);
                    object.layers.mask=0;
                };
                const targets=scope.outlinePass?.selectedObjects;
                const ground=workplaneMaterials(scope);
                const autoClear=renderer.autoClear;
                mesh.traverse(hide);
                scope.outlines?.[mesh.name]?.traverse(hide);
                scope.selectionEdgeHelpers?.[mesh.uuid]?.traverse(hide);
                if(targets)scope.outlinePass.selectedObjects=targets.filter(object=>object!==mesh);
                try{
                    for(const [material] of ground){
                        material.depthWrite=false;
                        material.opacity*=.55;
                        material.transparent=true;
                    }
                    drawMain();
                    renderer.autoClear=false;
                    renderer.render(scene,camera);
                }finally{
                    for(const [object,mask] of masks)object.layers.mask=mask;
                    if(targets)scope.outlinePass.selectedObjects=targets;
                    for(const [material,depthWrite,opacity,transparent] of ground){
                        Object.assign(material,{depthWrite,opacity,transparent});
                    }
                    renderer.autoClear=autoClear;
                }
            },
            dispose(){
                for(const object of scene.children){
                    object.geometry.dispose();
                    object.material.dispose();
                }
                scene.children.length=0;
            }
        };
    }
    window.ScholastiCADNetVisual={create};
})();
