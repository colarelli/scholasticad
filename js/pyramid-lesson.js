/* Mount the lesson on an inherited Inspector V2 scope. Only Apply edits the construction form. */
sugarcadApp.directive('pyramidLesson', function(lessonNetInteraction){
    return {scope:true, link:function(scope){
        const api=window.ScholastiCADPyramidLesson;
        const drafts=window.ScholastiCADLessonDimensionDraft;
        const references=window.ScholastiCADLessonReferences;
        const locale=window.ScholastiCADI18n.getLocale;
        const edit=scope.pyramidLessonEdit={mode:'l',text:'',highlight:null,base:'upper'};
        const empty=[];
        const prismNet=window.ScholastiCADPrismNet;
        let net;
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
            if(mesh!==previousMesh&&!net?.owns(mesh)){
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
                const profile=circular?null:prism?api.prismProfile(p):THREE.PyramidGeometry.getRegularBaseProfile(p.baseSides);
                if(prism&&m.state==='regular'){
                    const definitions=new Map();
                    m.netDefinition=(topology,base)=>{
                        const variant=topology==='radial'?base:'strip';
                        if(!definitions.has(variant))definitions.set(variant,prismNet.definition(profile,m.R,m.h,topology,base));
                        return definitions.get(variant);
                    };
                }
                if(!circular&&m.state==='regular'){
                    const diagrams=new Map();
                    m.mixedDiagram=symbol=>{
                        if(!diagrams.has(symbol)){
                            const face=symbol==='pyramid-area-face';
                            const ref=face?references.pyramid(p,profile,symbol):references.baseDecomposition(profile,symbol);
                            let point=([x,,z])=>[62+43*x,62-43*z];
                            if(face){
                                const [a,b,apex]=ref.faces[0].map(v=>new THREE.Vector3(...v).applyMatrix4(frame));
                                const middle=a.clone().lerp(b,.5), across=b.clone().sub(a).normalize();
                                const up=apex.clone().sub(middle).normalize();
                                const scale=Math.min(86/m.l,82/m.a);
                                point=v=>{
                                    const delta=new THREE.Vector3(...v).applyMatrix4(frame).sub(middle);
                                    return [62+scale*delta.dot(across),22+scale*delta.dot(up)];
                                };
                            }
                            const points=vertices=>vertices.map(point).join(' ');
                            diagrams.set(symbol,ref&&{
                                faces:ref.faces?.map(points),
                                marks:ref.marks.map(point),
                                strokes:ref.strokes.map(({points:vertices,color,label,awayFrom})=>{
                                    const a=point(vertices[0]),b=point(vertices.at(-1));
                                    const [x,y]=vertices.length===2?[(a[0]+b[0])/2,(a[1]+b[1])/2]:point(vertices[Math.floor(vertices.length/2)]);
                                    const origin=awayFrom?point(awayFrom):[x-5,y+5];
                                    const distance=Math.hypot(x-origin[0],y-origin[1])||1;
                                    const offset=label==='α'?17:12;
                                    return {points:points(vertices),color:'#'+color.toString(16).padStart(6,'0'),label,
                                        x:x+offset*(x-origin[0])/distance,y:y+offset*(y-origin[1])/distance};
                                })
                            });
                        }
                        return diagrams.get(symbol);
                    };
                }
                m.reference=(symbol,base)=>{
                    if(m.state==='nominal')return symbol==='P'?references.pyramid(p,profile,symbol,m.state):null;
                    if(symbol==='cone-axis'&&m.cone || symbol==='prism-face'&&prism ||
                        !circular&&!prism&&['pyramid-apothem','pyramid-edge'].includes(symbol)){
                        return references.polygonConstruction(p,profile,m,symbol);
                    }
                    return circular?(references.circularSurface(g,m,symbol,base)??references.circular(p,m,symbol,base)):
                        prism?references.prism(p,profile,symbol,base):references.pyramid(p,profile,symbol);
                };
                m.referenceFrame=frame;
                m.publishedFrame=world;
            }
            return rows=[m];
        };
        window.ScholastiCADLessonOverlay.bind(scope,edit,symbol=>{
            const m=scope.getPyramidLesson()[0];
            return references.worldReference(m,symbol,edit.base);
        });
        net=lessonNetInteraction(scope,edit,()=>scope.getPyramidLesson()[0],
            lesson=>lesson?.prism&&lesson.state==='regular',prismNet.supports);
        let diagramDefinition,diagram;
        scope.prismNetDiagram=lesson=>{
            if(!lesson.netDefinition)return [];
            const definition=lesson.netDefinition(edit.netTopology,edit.netFixedBase);
            if(definition!==diagramDefinition){
                diagramDefinition=definition;
                diagram=prismNet.diagram(definition);
            }
            return diagram;
        };
        scope.prismNetFaceActive=face=>prismNet.selected(edit.highlight,face,edit.base);
        scope.refreshLessonBase=()=>{edit.observe();scope.render();};
        scope.updatePyramidDraft=function(){
            const m=scope.getPyramidLesson()[0];
            if(!m?.canBuild)return;
            edit.draft=drafts.evaluate(edit.text,edit.initial,scope.parseLessonNumber,value=>{
                if(m.circular)return drafts.length(api.circularRadius(edit.mode,value),0.1,scope.getMaxRadiusLimit());
                const {R,side}=api.polygonDimension(m.sides,edit.mode,value);
                const sized=m.prism ? drafts.length(R,0.1,scope.getMaxRadiusLimit()) :
                    api.pyramidBaseDraft(THREE.PyramidGeometry.getRegularBaseProfile(m.sides),R,scope.modelerSettings.gridSize);
                return {...sized,side:Number.isFinite(side)?side:undefined};
            });
        };
        function sync(){
            const m=scope.getPyramidLesson()[0],value=m?.[edit.mode];
            edit.initial=Number.isFinite(value)?scope.formatLessonInput(value):'';
            edit.text=edit.initial;
            scope.updatePyramidDraft();
        }
        scope.$watchGroup(['getPyramidLesson()[0]',locale],sync);
        scope.$watchGroup([scope.getMaxRadiusLimit,'modelerSettings.gridSize.w','modelerSettings.gridSize.h'],scope.updatePyramidDraft);
        scope.selectPyramidLessonMode=function(){
            const m=scope.getPyramidLesson()[0];
            edit.highlight=edit.mode==='B'&&!m?.prism?null:edit.mode;
            sync();
        };
        scope.highlightPyramidMeasure=function(symbol){
            edit.highlight=edit.highlight===symbol?null:symbol;
            edit.observe();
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
            scope.updatePyramidDraft();
            const {state,result:R,parameters}=edit.draft;
            if(state!=='ready')return;
            const p=scope.meshProperties.parameters;
            if(m.circular){
                if(scope.actualObject.geometry.type==='ConeGeometry')p.radius=R;
                else angular.extend(p,{radiusTop:p.radiusTop===0?0:R,radiusBottom:p.radiusBottom===0?0:R});
                return;
            }
            if(m.prism){
                angular.extend(p,{radiusTop:R,radiusBottom:R});
                return;
            }
            angular.extend(p,parameters);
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
            edit.observe?.();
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
