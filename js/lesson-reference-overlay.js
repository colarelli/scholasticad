/* Render-only pass. Its objects never enter the modelling scene. */
(function(){
    'use strict';
    let active, visual;
    function dispose(){
        if(!visual) return;
        visual.line.geometry.dispose();
        visual.line.material.dispose();
        visual.outline.material.dispose();
        visual.label.material.map.dispose();
        visual.label.material.dispose();
        if(visual.markerMaterial){
            visual.markerMaterial.map.dispose();
            visual.markerMaterial.dispose();
        }
        visual = undefined;
    }
    function build(reference, symbol){
        const scene = new THREE.Scene();
        const geometry = new THREE.LineGeometry().setPositions(reference.points.flatMap(point=>point.toArray()));
        const length = reference.points.reduce((sum,point,index,points) =>
            index ? sum + point.distanceTo(points[index-1]) : sum,0);
        const dash = length / (reference.points.length > 2 ? 40 : 12);
        const material = new THREE.LineMaterial({
            color:0xa04712,linewidth:3,depthTest:false,depthWrite:false,dashSize:dash,gapSize:dash*.55
        });
        const line = new THREE.Line2(geometry,material);
        if(reference.dashed){
            material.defines.USE_DASH = '';
            line.computeLineDistances();
        }
        const outlineMaterial = material.clone();
        outlineMaterial.color.setHex(0xffffff);
        outlineMaterial.linewidth = 5.5;
        const outline = new THREE.Line2(geometry,outlineMaterial);
        line.renderOrder = 1;
        scene.add(outline,line);

        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 64;
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(6,6,52,52);
        context.strokeStyle = '#a04712';
        context.lineWidth = 3;
        context.strokeRect(6,6,52,52);
        context.fillStyle = '#763009';
        context.font = 'bold 38px sans-serif';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(symbol,32,34);
        const label = new THREE.Sprite(new THREE.SpriteMaterial({
            map:new THREE.CanvasTexture(canvas),depthTest:false,depthWrite:false,sizeAttenuation:false
        }));
        label.position.copy(reference.anchor);
        label.renderOrder = 3;
        scene.add(label);

        const markers = [];
        let markerMaterial;
        if(reference.points.length === 2){
            const disc = document.createElement('canvas');
            disc.width = disc.height = 32;
            const context = disc.getContext('2d');
            for(const [radius,color] of [[15,'#692b0b'],[12,'#fff'],[7,'#a04712']]){
                context.beginPath();
                context.arc(16,16,radius,0,Math.PI*2);
                context.fillStyle = color;
                context.fill();
            }
            markerMaterial = new THREE.SpriteMaterial({
                map:new THREE.CanvasTexture(disc),depthTest:false,depthWrite:false,sizeAttenuation:false
            });
            for(const point of reference.points){
                const marker = new THREE.Sprite(markerMaterial);
                marker.position.copy(point);
                marker.renderOrder = 2;
                markers.push(marker);
                scene.add(marker);
            }
        }
        return {scene,line,outline,label,markers,markerMaterial,reference,symbol};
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
            visual.line.material.resolution.set(width,height);
            visual.outline.material.resolution.set(width,height);
            // The sprite shader cancels depth attenuation in perspective only.
            const labelSize = .07 / Math.abs(camera.projectionMatrix.elements[5]);
            visual.label.scale.set(labelSize,labelSize,1);
            const markerSize = 20 / (height * Math.abs(camera.projectionMatrix.elements[5]));
            for(const marker of visual.markers) marker.scale.set(markerSize,markerSize,1);
            renderer.autoClear = false;
            try { renderer.render(visual.scene,camera); }
            finally { renderer.autoClear = autoClear; }
        }
    };
})();
