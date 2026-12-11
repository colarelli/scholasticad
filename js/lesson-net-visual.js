/* The net is part of the lesson render pass and never joins the model scene. */
(function(){
    'use strict';
    function create(surfaceMaterial){
        const engine=window.ScholastiCADBoxNet;
        const scene=new THREE.Scene();
        let panels, border, fold, previousLesson, definition, opening, points, shape;
        function dispose(){
            for(const object of [...scene.children]){
                scene.remove(object);
                object.geometry.dispose();
                object.material.dispose();
            }
        }
        function allocate(net){
            dispose();
            panels=net.faces.map(face=>{
                const count=face.corners.length;
                const geometry=new THREE.BufferGeometry();
                geometry.addAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));
                const triangles=[];
                for(let i=1;i<count-1;i++)triangles.push(0,i,i+1);
                geometry.setIndex(triangles);
                const material=surfaceMaterial({strength:0,veil:0,pitch:12,base:new THREE.Color()});
                const panel=new THREE.Mesh(geometry,material);
                panel.frustumCulled=false;
                scene.add(panel);
                return panel;
            });
            const hinges=net.edges.filter(edge=>edge.hinge).length;
            border=line(false,2*(net.edges.length-hinges));
            fold=line(true,hinges);
        }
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
        function update(lesson,net,value){
            if(lesson===previousLesson&&net===definition&&value===opening)return;
            if(net!==definition){
                const nextShape=net.faces.map(face=>face.corners.length).join(',');
                if(shape!==nextShape)allocate(net);
                shape=nextShape;
                scene.name=lesson.prism?'lesson-prism-net':'lesson-box-net';
            }
            previousLesson=lesson;
            definition=net;
            opening=value;
            const frame=engine.metricFrame(lesson.referenceFrame);
            points=net.points(value/100).map(face=>face.map(point=>point.applyMatrix4(frame)));
            points.forEach((face,index)=>{
                const position=panels[index].geometry.attributes.position;
                face.forEach((point,i)=>position.setXYZ(i,point.x,point.y,point.z));
                position.needsUpdate=true;
            });
            let cutIndex=0, foldIndex=0;
            function append(geometry,index,edge){
                const p=points[edge.index][edge.edge], q=points[edge.index][(edge.edge+1)%points[edge.index].length];
                const {position,lineDistance}=geometry.attributes;
                position.setXYZ(index,p.x,p.y,p.z);
                position.setXYZ(index+1,q.x,q.y,q.z);
                lineDistance.setX(index,0);
                lineDistance.setX(index+1,p.distanceTo(q));
            }
            for(const edge of net.edges){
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
            if(!scope.grid?.visible&&!scope.plane2?.visible)return [];
            const plane=scope.plane2;
            if(!plane)return [];
            const normal=new THREE.Vector3(0,0,1).transformDirection(plane.matrixWorld);
            const origin=plane.getWorldPosition(new THREE.Vector3());
            const distances=points.flat().map(point=>point.clone().sub(origin).dot(normal));
            const low=Math.min(...distances), high=Math.max(...distances);
            if(low>1e-5 || high< -1e-5)return [];
            const materials=new Set(plane.visible?[plane.material]:[]);
            scope.grid?.traverse(object=>{
                if(object.material)for(const material of [].concat(object.material))materials.add(material);
            });
            return [...materials].map(material=>[material,material.depthWrite,material.opacity,material.transparent]);
        }
        return {
            draw(scope,{mesh,lesson,definition:net,percent,highlight,base},drawMain){
                update(lesson,net,percent);
                const {renderer,camera}=scope;
                for(const [index,panel] of panels.entries()){
                    const uniforms=panel.material.uniforms;
                    uniforms.base.value.copy(mesh.originalHex||mesh.material.color);
                    uniforms.hatch.value=net.selected(highlight,net.faces[index],base)?.74:0;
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
            dispose
        };
    }
    window.ScholastiCADNetVisual={create};
})();
