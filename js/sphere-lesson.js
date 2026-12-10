sugarcadApp.directive('sphereLesson', function(){
    return {scope:true,link:function(scope){
        const api=window.ScholastiCADSphereLesson;
        const drafts=window.ScholastiCADLessonDimensionDraft;
        const locale=window.ScholastiCADI18n.getLocale;
        const edit=scope.sphereEdit={mode:'r',text:'',highlight:null};
        const references=window.ScholastiCADLessonReferences;
        scope.highlightSphereMeasure=symbol=>{ edit.highlight=edit.highlight===symbol?null:symbol; edit.observe(); };
        let previousMesh, previousKey, lesson, previousGridKey, grid;
        scope.getSphereLesson=function(){
            const mesh=scope.actualObject, g=mesh?.geometry;
            if(g?.type!=='SphereGeometry')return null;
            const baked=mesh.transformations||[], world=mesh.matrixWorld;
            const modified=!!(g.twist||g.bend||g.taper||g.roundSize>0);
            const key=[g.uuid,modified,g.roundSize,...world.elements,...baked.flatMap(matrix=>matrix.elements)].join('|');
            if(mesh===previousMesh&&key===previousKey)return lesson;
            if(mesh!==previousMesh){ edit.mode='r'; edit.highlight=null; }
            previousMesh=mesh;
            previousKey=key;
            const frame=references.frame(mesh);
            const axes=[0,4,8].map(i=>frame.elements.slice(i,i+3));
            lesson=api.measure(g.parameters,axes,modified);
            if(lesson.state==='sphere'||lesson.state==='ellipsoid'){
                lesson.reference=symbol=>{
                    if(lesson.state==='sphere'){
                        if(symbol==='sphere-section')return references.sphereConstruction(g.parameters,lesson);
                        if(symbol==='S')return references.sphereSurface(g);
                    }
                    return references.sphere(g.parameters,lesson.state,symbol);
                };
                lesson.referenceFrame=frame;
                lesson.publishedFrame=world;
            }
            lesson.canRestore=lesson.state==='ellipsoid'&&
                (!mesh.parent||mesh.parent.matrixWorld.equals(new THREE.Matrix4()));
            if(lesson.state==='sphere'){
                const gridKey=[lesson.columns,lesson.rows,lesson.phiStart].join('|');
                if(gridKey!==previousGridKey){
                    previousGridKey=gridKey;
                    grid=api.grid(lesson);
                }
                lesson.grid=grid;
                lesson.canBuild=!baked.length&&axes.every(axis=>Math.abs(Math.hypot(...axis)-1)<1e-8);
            }
            return lesson;
        };
        window.ScholastiCADLessonOverlay.bind(scope,edit,symbol=>references.worldReference(scope.getSphereLesson(),symbol));
        scope.restoreSphereLesson=function(){
            if(!scope.getSphereLesson()?.canRestore)return;
            const mesh=scope.actualObject;
            const frame=new THREE.Matrix4();
            (mesh.transformations||[]).forEach(matrix=>frame.premultiply(matrix));
            // Move any live rotation/scale into the same replayable recipe frame.
            const linear=mesh.matrixWorld.clone().setPosition(new THREE.Vector3());
            scope.restoreRegularSphere(mesh,frame.premultiply(linear));
        };
        scope.updateSphereDraft=function(){
            edit.draft=drafts.evaluate(edit.text,edit.initial,scope.parseLessonNumber,value=>
                drafts.length(api.radius(edit.mode,value),0.1,scope.getMaxRadiusLimit()));
        };
        scope.syncSphereMode=function(){
            const value=scope.getSphereLesson()?.[edit.mode];
            edit.initial=Number.isFinite(value)?scope.formatLessonInput(value):'';
            edit.text=edit.initial;
            scope.updateSphereDraft();
        };
        scope.$watchGroup(['getSphereLesson()',locale],scope.syncSphereMode);
        scope.$watch(scope.getMaxRadiusLimit,scope.updateSphereDraft);
        scope.applySphereLesson=function(){
            if(!scope.getSphereLesson()?.canBuild)return;
            scope.updateSphereDraft();
            if(edit.draft.state==='ready')scope.meshProperties.parameters.radius=edit.draft.result;
        };
    }};
});
