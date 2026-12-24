'use strict';

sugarcadApp.directive('vectorReliefSettings', function() {
    return {scope:true,link(scope) {
        let worker, request = 0;
        const stop = () => { worker?.terminate(); worker = null; };
        const readRecipe = mesh => {
            const recipe = mesh?.userData?.vectorRelief;
            return mesh?.geometry?.type === 'ImportedGeometry' && !mesh.replicaMaster && !mesh.isReplica &&
                !recipe?.parameters?.split && !recipe?.batch && recipe?.parameters?.heights?.length &&
                [1,2,3].includes(recipe.version) && Array.isArray(recipe.regions) ? recipe : null;
        };
        scope.$watch(()=>scope.actualObject?.geometry,()=>{
            stop();
            const recipe = readRecipe(scope.actualObject);
            scope.reliefSettings = recipe && {
                width:recipe.parameters.width,base:recipe.parameters.base,
                maxWidth:Math.max(recipe.parameters.width,Math.floor(100*Math.min(
                    scope.gridSize.w,scope.gridSize.h*recipe.width/recipe.height))/100),
                heights:recipe.parameters.heights.slice(),palette:recipe.palette,
                mono:recipe.conversion?.mode === 'bw'
            };
        });
        scope.$on('$destroy',stop);
        scope.reliefSettingsChanged = () => {};
        scope.applyReliefSettings = function(){
            const mesh = scope.actualObject;
            const recipe = readRecipe(mesh);
            const draft = scope.reliefSettings;
            if (!recipe || draft.busy || !Number.isFinite(draft.width) || draft.width <= 0 || draft.width > draft.maxWidth ||
                !Number.isFinite(draft.base) || draft.base < 0 ||
                draft.heights.some(height=>!Number.isFinite(height)||height<0)) return;
            const original = mesh.geometry;
            const matrices = (mesh.transformations || []).map(matrix=>matrix.clone());
            const parameters = {...recipe.parameters,width:draft.width,base:draft.base,heights:draft.heights.slice()};
            // A thickened relief keeps its minimum in millimetres, so another width needs a new drawing.
            const renew = !!parameters.minWidth && parameters.width !== recipe.parameters.width;
            const requested = ++request;
            draft.busy = true;
            draft.error = '';
            worker = new Worker(vectorReliefWorkerUrl);
            let frame;
            function finish(error) {
                draft.busy = false;
                draft.error = error || '';
                stop();
            }
            const send = (values,renew)=>worker.postMessage({...values,recipe,type:'rebuild',request:requested,renew,repair:renew});
            function placed(payload,anchor) {
                const geometry = reliefGeometry(payload,true);
                const center = anchor || geometry.boundingBox.getCenter(new THREE.Vector3()).toArray();
                geometry.translate(...center.map(value=>-value));
                matrices.forEach(matrix=>geometry.applyMatrix(matrix));
                geometry.computeBoundingBox();
                geometry.computeBoundingSphere();
                return {geometry,center};
            }
            worker.onerror = ()=>scope.$evalAsync(()=>finish(ScholastiCADI18n.t('relief.rebuildStopped')));
            worker.onmessage = ({data})=>scope.$evalAsync(()=>{
                if (data.request !== requested || !worker) return;
                if (scope.actualObject !== mesh || mesh.geometry !== original ||
                    !scope.sceneObjects.includes(mesh) ||
                    !angular.equals(matrices.map(m=>m.elements), (mesh.transformations || []).map(m=>m.elements))) {
                    finish(ScholastiCADI18n.t('relief.rebuildChanged'));
                    return;
                }
                if (data.error) { finish(ScholastiCADI18n.t(data.messageKey || 'relief.rebuildStopped')); return; }
                const {geometry,center} = placed(data.mesh,frame || recipe.frameCenter);
                if (!frame) {
                    const matches = original.vertices.length === geometry.vertices.length &&
                        original.faces.length === geometry.faces.length &&
                        geometry.vertices.every((vertex,index)=>vertex.distanceToSquared(original.vertices[index]) < 1e-10) &&
                        geometry.faces.every(({a,b,c},index)=>{
                            const face = original.faces[index]; return a===face.a && b===face.b && c===face.c;
                        });
                    geometry.dispose();
                    if (!matches) { finish(ScholastiCADI18n.t('relief.rebuildMismatch')); return; }
                    frame = center;
                    send(parameters,renew);
                    return;
                }
                const {constructionRegions:savedRegions,regularization:savedRepair,...source} = recipe;
                const {constructionRegions,regularization} = renew ? data.mesh : recipe;
                try {
                    if (typeof ScholastiCADGeometryAuthority !== 'undefined')
                        ScholastiCADGeometryAuthority.assertLegacyMutation(mesh,'Vector relief settings');
                    scope.replaceDrawingGeometry(mesh,geometry,{...mesh.userData,vectorRelief:{...source,
                        ...(constructionRegions ? {constructionRegions} : {}),...(regularization ? {regularization} : {}),
                        frameCenter:frame,parameters}});
                    finish();
                } catch (error) {
                    geometry.dispose();
                    console.error('Vector relief settings', error);
                    finish(ScholastiCADI18n.t('relief.rebuildKept'));
                    return;
                }
                scope.render();
            });
            send(recipe.parameters,false);
        };
    }};
});
