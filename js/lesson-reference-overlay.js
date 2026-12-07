/* Render-only pass. Its objects never enter the modelling scene. */
(function(){
    'use strict';
    let active, visual;
    function dispose(){
        if(!visual) return;
        visual.resources.forEach(resource=>resource.dispose());
        visual = undefined;
    }
    function build(reference, symbol){
        const scene = new THREE.Scene();
        const resources=new Set(), lines=[], labels=[], markers=[];
        function addLine(points,dashed,color){
            const geometry = new THREE.LineGeometry().setPositions(points.flatMap(point=>point.toArray()));
            const length = points.reduce((sum,point,index,points) =>
                index ? sum + point.distanceTo(points[index-1]) : sum,0);
            const dash = length / (points.length > 2 ? 40 : 12);
            const material = new THREE.LineMaterial({
                color,linewidth:3,depthTest:false,depthWrite:false,dashSize:dash,gapSize:dash*.55
            });
            const line = new THREE.Line2(geometry,material);
            if(dashed){
                material.defines.USE_DASH = '';
                line.computeLineDistances();
        }
        const outlineMaterial = material.clone();
        outlineMaterial.color.setHex(0xffffff);
        outlineMaterial.linewidth = 5.5;
        const outline = new THREE.Line2(geometry,outlineMaterial);
        line.renderOrder = 1;
        scene.add(outline,line);
        lines.push(line,outline);
        for(const resource of [geometry,material,outlineMaterial]) resources.add(resource);
        }
        function addLabel(symbol,anchor,color){
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 64;
            const context = canvas.getContext('2d');
            context.fillStyle = '#fff';
            context.fillRect(6,6,52,52);
            context.strokeStyle = '#'+color.toString(16).padStart(6,'0');
            context.lineWidth = 3;
            context.strokeRect(6,6,52,52);
            context.fillStyle = context.strokeStyle;
            context.font = 'bold 38px sans-serif';
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.fillText(symbol,32,34);
            const label = new THREE.Sprite(new THREE.SpriteMaterial({
                map:new THREE.CanvasTexture(canvas),depthTest:false,depthWrite:false,sizeAttenuation:false
            }));
            label.position.copy(anchor);
            label.userData.anchor = anchor;
            label.renderOrder = 3;
            scene.add(label);
            labels.push(label);
            resources.add(label.material);
            resources.add(label.material.map);
        }
        const mainColor=0xa04712;
        if(reference.vertices){
            const [corner,a,b]=reference.vertices;
            const sides=[[corner,a],[corner,b],[a,b]];
            const colors=reference.labels.map((label,i)=>i===2?mainColor:label==='h'||label==='z'?0x92506a:
                label==='r'||label==='ρ'?0x246c57:0x315e8a);
            if(reference.labels[0]===reference.labels[1]) colors[1]=0x246c57;
            sides.forEach((points,i)=>{
                addLine(points,reference.kind==='ideal'||reference.location==='volume'&&i<2,colors[i]);
                addLabel(reference.labels[i],points[0].clone().lerp(points[1],.5),colors[i]);
            });
            addLine(reference.angle,false,0x315e8a);
        }else{
            addLine(reference.points,reference.dashed,mainColor);
            addLabel(symbol,reference.anchor,mainColor);
        }
        const vertices=reference.vertices || (reference.points.length===2 ? reference.points : []);
        if(vertices.length){
            const disc = document.createElement('canvas');
            disc.width = disc.height = 32;
            const context = disc.getContext('2d');
            for(const [radius,color] of [[15,'#692b0b'],[12,'#fff'],[7,'#a04712']]){
                context.beginPath();
                context.arc(16,16,radius,0,Math.PI*2);
                context.fillStyle = color;
                context.fill();
            }
            const markerMaterial = new THREE.SpriteMaterial({
                map:new THREE.CanvasTexture(disc),depthTest:false,depthWrite:false,sizeAttenuation:false
            });
            resources.add(markerMaterial);
            resources.add(markerMaterial.map);
            for(const point of vertices){
                const marker = new THREE.Sprite(markerMaterial);
                marker.position.copy(point);
                marker.renderOrder = 2;
                markers.push(marker);
                scene.add(marker);
            }
        }
        return {scene,lines,labels,markers,resources,reference,symbol};
    }
    function sizeLabels(labels,camera,width,height){
        const labelSize = .07 / Math.abs(camera.projectionMatrix.elements[5]);
        const placed=[];
        for(const label of labels){
            label.scale.set(labelSize,labelSize,1);
            label.position.copy(label.userData.anchor);
            if(labels.length<2) continue;
            const projected=label.position.clone().project(camera);
            if(!projected.toArray().every(Number.isFinite)||Math.abs(projected.z)>1) continue;
            const step=.08;
            const candidates=[[0,0],[0,-1],[0,1],[1,0],[-1,0]];
            const position=candidates.map(([x,y])=>projected.clone().add(new THREE.Vector3(x*step*height/width,y*step,0)))
                .find(candidate=>placed.every(point=>Math.abs(point.x-candidate.x)*width>=.075*height ||
                    Math.abs(point.y-candidate.y)>=step*.99)) || projected;
            placed.push(position);
            label.position.copy(position.clone().unproject(camera));
        }
    }

    window.ScholastiCADLessonOverlay = {
        bind(scope, edit, resolve){
            const read = (mesh,symbol) => {
                if(scope.activeContextualTool !== 'settings' || mesh !== scope.actualObject || !mesh?.parent) return null;
                let ancestor = mesh.parent;
                while(ancestor && ancestor !== scope.scene) ancestor = ancestor.parent;
                if(!ancestor) return null;
                return symbol && resolve(symbol);
            };
            const redraw = () => scope.render?.();
            scope.$watch(() => read(scope.actualObject,edit.highlight),reference=>{
                edit.referenceKind = reference?.kind==='effective'
                    ? {base:'base',volume:'internal',surface:'effective'}[reference.location]
                    : reference?.kind;
            });
            scope.$watchGroup([() => edit.highlight, () => scope.actualObject, () => scope.activeContextualTool], ([symbol,mesh,tool]) => {
                if(tool !== 'settings') edit.highlight = null;
                if(symbol && read(mesh,symbol)){
                    active = {scope,edit,read:()=>read(mesh,edit.highlight)};
                    redraw();
                }else if(active?.scope === scope){
                    active = undefined;
                    dispose();
                    redraw();
                }
            });
            scope.$on('$destroy', () => {
                if(active?.scope !== scope) return;
                active = undefined;
                dispose();
                redraw();
            });
        },
        render(renderer,camera){
            if(!active){ dispose(); return; }
            const reference = active.read();
            if(!reference){
                active.edit.highlight = null;
                active = undefined;
                dispose();
                return;
            }
            const symbol = reference.label || active.edit.highlight;
            if(visual?.reference !== reference || visual.symbol !== symbol){
                dispose();
                visual = build(reference,symbol);
            }
            const autoClear = renderer.autoClear;
            const canvas = renderer.domElement;
            const width = Math.max(1,canvas.clientWidth), height = Math.max(1,canvas.clientHeight);
            for(const line of visual.lines) line.material.resolution.set(width,height);
            // The sprite shader cancels depth attenuation in perspective only.
            sizeLabels(visual.labels,camera,width,height);
            const markerSize = 20 / (height * Math.abs(camera.projectionMatrix.elements[5]));
            for(const marker of visual.markers) marker.scale.set(markerSize,markerSize,1);
            renderer.autoClear = false;
            try { renderer.render(visual.scene,camera); }
            finally { renderer.autoClear = autoClear; }
        }
    };
})();
