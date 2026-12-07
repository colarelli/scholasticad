/* Render-only pass. Its objects never enter the modelling scene. */
(function(){
    'use strict';
    let active, visual;
    function dispose(){
        if(!visual) return;
        visual.line.geometry.dispose();
        visual.line.material.dispose();
        visual.label.material.map.dispose();
        visual.label.material.dispose();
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
        scene.add(line);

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
        label.renderOrder = 1;
        scene.add(label);
        return {scene,line,label,reference,symbol};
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
            visual.line.material.resolution.set(Math.max(1,canvas.clientWidth),Math.max(1,canvas.clientHeight));
            // The sprite shader cancels depth attenuation in perspective only.
            const labelSize = .07 / Math.abs(camera.projectionMatrix.elements[5]);
            visual.label.scale.set(labelSize,labelSize,1);
            renderer.autoClear = false;
            try { renderer.render(visual.scene,camera); }
            finally { renderer.autoClear = autoClear; }
        }
    };
})();
