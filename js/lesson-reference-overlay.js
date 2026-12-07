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
        const geometry = new THREE.BufferGeometry().setFromPoints(reference.points);
        const options = {color:0xa04712, depthTest:false, depthWrite:false};
        const dash = reference.points[0].distanceTo(reference.points[1]) / 12;
        const material = reference.dashed
            ? new THREE.LineDashedMaterial({...options,dashSize:dash,gapSize:dash * .55})
            : new THREE.LineBasicMaterial(options);
        const line = new THREE.Line(geometry,material);
        line.computeLineDistances();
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
        label.scale.set(.045,.045,1);
        label.renderOrder = 1;
        scene.add(label);
        return {scene,line,label,reference,symbol};
    }
    window.ScholastiCADLessonOverlay = {
        bind(scope, edit, resolve){
            const read = () => {
                if(scope.activeContextualTool !== 'settings' || !scope.actualObject?.parent) return null;
                return edit.highlight && resolve(edit.highlight);
            };
            const redraw = () => scope.render?.();
            scope.$watchGroup([() => edit.highlight, () => scope.actualObject, () => scope.activeContextualTool], () => {
                if(edit.highlight && read()) active = {scope,edit,read};
                else if(active?.scope === scope) active = undefined;
                redraw();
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
            renderer.autoClear = false;
            try { renderer.render(visual.scene,camera); }
            finally { renderer.autoClear = autoClear; }
        }
    };
})();
