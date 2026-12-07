/* Mount the lesson on an inherited Inspector V2 scope. Only Apply edits the construction form. */
sugarcadApp.directive('pyramidLesson', function(){
    return {scope:true, link:function(scope){
        const api=window.ScholastiCADPyramidLesson;
        const drafts=window.ScholastiCADLessonDimensionDraft;
        const references=window.ScholastiCADLessonReferences;
        const locale=window.ScholastiCADI18n.getLocale;
        const edit=scope.pyramidLessonEdit={mode:'l',text:'',highlight:null,error:null,base:'upper'};
        const empty=[];
        let previousMesh, previousFrame, rows=empty;
        scope.getPyramidLesson=function(){
            const mesh=scope.actualObject;
            const type=mesh?.geometry?.type, prism=type==='PrismapoligonaleGeometry';
            const circular=type==='CylinderGeometry'||type==='ConeGeometry';
            if(!prism&&!circular&&type!=='PyramidGeometry')return empty;
            const g=mesh.geometry,p=g.parameters;
            const baked=mesh.transformations||[], world=mesh.matrixWorld;
            const modifier=!!(g.twist||g.bend||g.taper||g.roundSize>0);
            const key=[g.uuid,p.width,p.height,p.depth,p.baseSides,p.regularBase,p.radius,p.radiusTop,p.radiusBottom,p.radialSegments,p.openEnded,p.thetaStart,p.thetaLength,modifier,
                ...world.elements,...baked.flatMap(matrix=>matrix.elements)].join('|');
            if(mesh===previousMesh && key===previousFrame && rows.length)return rows;
            if(mesh!==previousMesh){
                edit.mode=circular?'R':'l';
                edit.highlight=null;
                edit.base='upper';
            }
            previousMesh=mesh;
            previousFrame=key;
            const frame=references.frame(mesh);
            const axes=[0,4,8].map(i=>frame.elements.slice(i,i+3));
            const m=modifier?{state:'modified'}:circular?api.measureCircular(p,axes,type==='ConeGeometry'):prism?api.measurePrism(p,axes):
                api.measure(p,THREE.PyramidGeometry.getRegularBaseProfile(p.baseSides),axes);
            m.prism=prism;
            m.circular=circular;
            if(m.state==='regular'||m.state==='nominal'){
                m.diagram=circular?api.circularDiagram(m):prism?api.prismDiagrams(m,api.prismProfile(p)):
                    api.diagrams(m,THREE.PyramidGeometry.getRegularBaseProfile(p.baseSides));
                m.canBuild=!baked.length && [0,4,8].every(i=>Math.abs(Math.hypot(...world.elements.slice(i,i+3))-1)<1e-8);
                if(m.state==='regular'){
                    const profile=circular?null:prism?api.prismProfile(p):THREE.PyramidGeometry.getRegularBaseProfile(p.baseSides);
                    m.reference=(symbol,base)=>{
                        if(symbol==='cone-axis'&&m.cone || symbol==='prism-face'&&prism ||
                            !circular&&!prism&&['pyramid-apothem','pyramid-edge'].includes(symbol)){
                            return references.polygonConstruction(p,profile,m,symbol);
                        }
                        return circular?references.circular(p,m,symbol,base):
                            prism?references.prism(p,profile,symbol,base):references.pyramid(p,profile,symbol);
                    };
                    m.referenceFrame=frame;
                }
            }
            return rows=[m];
        };
        window.ScholastiCADLessonOverlay.bind(scope,edit,symbol=>{
            const m=scope.getPyramidLesson()[0];
            return references.worldReference(m,symbol,edit.base);
        });
        scope.refreshLessonBase=()=>scope.render();
        scope.updatePyramidDraft=function(){
            edit.draft=drafts.evaluate(edit.text,edit.initial,scope.parseLessonNumber,value=>
                drafts.length(api.circularRadius(edit.mode,value),0.1,scope.getMaxRadiusLimit()));
        };
        function sync(){
            const m=scope.getPyramidLesson()[0],value=m?.[edit.mode];
            edit.initial=Number.isFinite(value)?scope.formatLessonInput(value):'';
            edit.text=edit.initial;
            edit.error=null;
            if(m?.circular)scope.updatePyramidDraft();
        }
        scope.$watchGroup(['getPyramidLesson()[0]',locale],sync);
        scope.$watch(scope.getMaxRadiusLimit,()=>{
            if(scope.getPyramidLesson()[0]?.circular)scope.updatePyramidDraft();
        });
        scope.selectPyramidLessonMode=function(){
            edit.highlight=edit.mode==='B'?null:edit.mode;
            sync();
        };
        scope.highlightPyramidMeasure=function(symbol){
            edit.highlight=edit.highlight===symbol?null:symbol;
        };
        scope.pyramidLessonKey=function(event,symbol){
            if(!symbol)return scope.submitLessonOnEnter(event,scope.applyPyramidLesson);
            const enter=event.key==='Enter'||event.which===13;
            const space=event.key===' '||event.which===32;
            if(!enter&&!space)return;
            event.preventDefault();
            event.stopPropagation();
            scope.highlightPyramidMeasure(symbol);
        };
        scope.applyPyramidLesson=function(){
            const m=scope.getPyramidLesson()[0];
            if(!m?.canBuild)return;
            const p=scope.meshProperties.parameters;
            if(m.circular){
                scope.updatePyramidDraft();
                if(edit.draft.state!=='ready')return;
                const R=edit.draft.result;
                if(scope.actualObject.geometry.type==='ConeGeometry')p.radius=R;
                else angular.extend(p,{radiusTop:p.radiusTop===0?0:R,radiusBottom:p.radiusBottom===0?0:R});
                return;
            }
            const text=(edit.text||'').trim();
            if(text===edit.initial)return;
            const value=scope.parseLessonNumber(text);
            if(m.prism){
                const R=api.radius(m.sides,edit.mode,value);
                if(!Number.isFinite(R)||R<0.1||R>scope.getMaxRadiusLimit()){
                    edit.error='meshProperties.prismLesson.invalidBase';
                    return;
                }
                angular.extend(p,{radiusTop:R,radiusBottom:R});
                return;
            }
            const profile=THREE.PyramidGeometry.getRegularBaseProfile(p.baseSides);
            const sizes=api.dimensions(profile,edit.mode,value);
            const grid=scope.modelerSettings.gridSize;
            if(!Number.isFinite(value)||sizes.width<0.1||sizes.depth<0.1||sizes.width>grid.w||sizes.depth>grid.h){
                edit.error='meshProperties.pyramidLesson.invalidBase';
                return;
            }
            angular.extend(p,sizes,{regularBase:true});
        };
    }};
});

sugarcadApp.directive('lessonConstruction',function(){
    return {link:function(scope,element,attrs){
        const button=element[0];
        const id=attrs.lessonConstruction;
        const toggle=()=>scope.$apply(()=>{
            const edit=scope.$eval(attrs.lessonConstructionEdit);
            edit.highlight=edit.highlight===id?null:id;
        });
        const keydown=event=>{
            if(event.key!=='Enter'&&event.key!==' ') return;
            event.preventDefault();
            event.stopPropagation();
            if(!event.repeat) toggle();
        };
        const close=event=>{
            if(event.target.open) return;
            scope.$evalAsync(()=>{
                const edit=scope.$eval(attrs.lessonConstructionEdit);
                if(edit?.highlight===id) edit.highlight=null;
            });
        };
        const disclosures=[];
        for(let parent=button.parentElement;parent&&!parent.classList.contains('ss-reference');parent=parent.parentElement){
            if(parent.tagName==='DETAILS') disclosures.push(parent);
        }
        button.addEventListener('click',toggle);
        button.addEventListener('keydown',keydown);
        disclosures.forEach(details=>details.addEventListener('toggle',close));
        scope.$on('$destroy',()=>{
            button.removeEventListener('click',toggle);
            button.removeEventListener('keydown',keydown);
            disclosures.forEach(details=>details.removeEventListener('toggle',close));
        });
    }};
});
