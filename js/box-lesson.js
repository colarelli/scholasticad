sugarcadApp.directive('boxLesson', function(){
    return {scope:true,link:function(scope){
        const api=window.ScholastiCADBoxLesson;
        const locale=window.ScholastiCADI18n.getLocale;
        const edit=scope.boxEdit={mode:'l',text:'',highlight:null};
        const references=window.ScholastiCADLessonReferences;
        scope.highlightBoxMeasure=symbol=>{ edit.highlight=edit.highlight===symbol?null:symbol; };
        let previousMesh, previousKey, lesson;
        scope.getBoxLesson=function(){
            const mesh=scope.actualObject, g=mesh?.geometry;
            if(g?.type!=='BoxGeometry')return null;
            const baked=mesh.transformations||[], world=mesh.matrixWorld;
            const modified=!!(g.twist||g.bend||g.taper);
            const key=[g.uuid,modified,g.roundSize,...world.elements,...baked.flatMap(matrix=>matrix.elements)].join('|');
            if(mesh===previousMesh&&key===previousKey)return lesson;
            if(mesh!==previousMesh){ edit.mode='l'; edit.highlight=null; }
            previousMesh=mesh;
            previousKey=key;
            const frame=references.frame(mesh);
            const axes=[0,4,8].map(i=>frame.elements.slice(i,i+3));
            lesson=api.measure(g.parameters,axes,modified,g.roundSize>0);
            if(lesson.state==='regular'||lesson.state==='ideal'){
                lesson.diagram=api.diagram(lesson);
                lesson.reference=symbol=>references.box(g.parameters,lesson,symbol);
                lesson.referenceFrame=frame;
                lesson.net=api.net(lesson);
                lesson.canBuild=lesson.cube&&lesson.state==='regular'&&!baked.length&&
                    axes.every(axis=>Math.abs(Math.hypot(...axis)-1)<1e-8);
            }
            return lesson;
        };
        window.ScholastiCADLessonOverlay.bind(scope,edit,symbol=>references.worldReference(scope.getBoxLesson(),symbol));
        const evaluate=()=>api.evaluateDraft(edit.mode,edit.text,edit.initial,scope.parseLessonNumber,scope.modelerSettings);
        scope.formatBoxOperand=value=>value>=1e9?scope.formatLessonInput(value,true):scope.formatLessonOperand(value);
        scope.boxOperandExact=number=>number>=1e9||(number>0&&number<0.005)
            ? Number(number.toExponential(2))===number
            : scope.referenceEquality(number)==='=';
        scope.updateBoxDraft=function(){
            edit.draft=evaluate();
            edit.invalid=['format','domain','below','above'].includes(edit.draft.state);
        };
        scope.syncBoxMode=function(){
            const value=scope.getBoxLesson()?.[edit.mode];
            edit.initial=Number.isFinite(value)?scope.formatLessonInput(value):'';
            edit.text=edit.initial;
            scope.updateBoxDraft();
        };
        scope.$watchGroup(['getBoxLesson()',locale],scope.syncBoxMode);
        scope.$watchGroup(['modelerSettings.gridSize.w','modelerSettings.gridSize.h','modelerSettings.maxPlaneHeight'],scope.updateBoxDraft);
        scope.applyBoxLesson=function(){
            if(!scope.getBoxLesson()?.canBuild)return;
            scope.updateBoxDraft();
            const {state,side}=edit.draft;
            if(state!=='ready')return;
            angular.extend(scope.meshProperties.parameters,{width:side,depth:side,height:side});
        };
    }};
});
