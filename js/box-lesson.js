sugarcadApp.directive('boxLesson', function(){
    return {scope:true,link:function(scope){
        const api=window.ScholastiCADBoxLesson;
        const locale=window.ScholastiCADI18n.getLocale;
        const edit=scope.boxEdit={mode:'l',text:'',highlight:null};
        const references=window.ScholastiCADLessonReferences;
        const netEngine=window.ScholastiCADBoxNet;
        const overlay=window.ScholastiCADLessonOverlay;
        let net, owner, trigger;
        const disclosures=[];
        function closeNet(){
            if(!net)return;
            for(const details of disclosures)details.removeEventListener('toggle',onTopicToggle);
            disclosures.length=0;
            overlay.closeNet(net);
            net=undefined;
            owner=undefined;
            edit.netOpen=false;
            scope.cancelLessonCameraMotion?.();
        }
        function view(){
            const canvas=scope.renderer.domElement.getBoundingClientRect();
            const sidebar=document.querySelector('#mesh-properties-box').getBoundingClientRect();
            return {left:canvas.left,top:canvas.top,width:Math.min(canvas.right,sidebar.left)-canvas.left,
                height:canvas.height,canvasWidth:canvas.width};
        }
        scope.netControlStyle=()=>{
            const bounds=view();
            return {right:Math.max(12,innerWidth-bounds.left-bounds.width+12)+'px',
                top:bounds.top+16+'px',width:Math.min(236,Math.max(140,bounds.width-100))+'px'};
        };
        scope.toggleBoxNet=event=>{
            if(net){scope.closeBoxNet();return;}
            const lesson=scope.getBoxLesson();
            if(lesson?.state!=='regular'||!scope.actualObject?.parent)return;
            owner=scope.actualObject.name;
            trigger=event.currentTarget;
            for(let parent=trigger.parentElement;parent;parent=parent.parentElement){
                if(parent.tagName!=='DETAILS')continue;
                disclosures.push(parent);
                parent.addEventListener('toggle',onTopicToggle);
            }
            if(!netEngine.supports(edit.highlight))edit.highlight=null;
            edit.netOpen=true;
            edit.netPercent=0;
            net=overlay.showNet(()=>{
                const mesh=scope.actualObject;
                const current=scope.getBoxLesson();
                if(!mesh?.parent||mesh.name!==owner||!scope.scene.getObjectById(mesh.id)||
                    scope.activeContextualTool!=='settings'||current?.state!=='regular'){
                    closeNet();
                    trigger=undefined;
                    scope.$evalAsync();
                    return null;
                }
                return {mesh,lesson:current,percent:edit.netPercent,highlight:edit.highlight};
            });
            scope.moveLessonCamera?.(window.ScholastiCADNetFraming.pose(lesson,scope.camera,view()),()=>edit.netOpen);
            scope.render();
        };
        scope.boxNetKey=event=>{
            if(event.key!=='Enter'&&event.key!==' ')return;
            event.preventDefault();
            event.stopPropagation();
            if(!event.repeat)scope.toggleBoxNet(event);
        };
        function onTopicToggle(event){
            if(event.currentTarget.open)return;
            scope.$evalAsync(scope.closeBoxNet);
        }
        scope.closeBoxNet=event=>{
            const focus=event&&trigger?.isConnected;
            closeNet();
            if(focus)trigger.focus();
            trigger=undefined;
            scope.render();
        };
        scope.$on('$destroy',closeNet);
        scope.highlightBoxMeasure=symbol=>{ edit.highlight=edit.highlight===symbol?null:symbol; edit.observe(); };
        let previousMesh, previousKey, lesson;
        scope.getBoxLesson=function(){
            const mesh=scope.actualObject, g=mesh?.geometry;
            if(g?.type!=='BoxGeometry')return null;
            const baked=mesh.transformations||[], world=mesh.matrixWorld;
            const modified=!!(g.twist||g.bend||g.taper);
            const key=[g.uuid,modified,g.roundSize,...world.elements,...baked.flatMap(matrix=>matrix.elements)].join('|');
            if(mesh===previousMesh&&key===previousKey)return lesson;
            if(mesh!==previousMesh&&(!net||mesh.name!==owner)){ edit.mode='l'; edit.highlight=null; }
            previousMesh=mesh;
            previousKey=key;
            const frame=references.frame(mesh);
            const axes=[0,4,8].map(i=>frame.elements.slice(i,i+3));
            lesson=api.measure(g.parameters,axes,modified,g.roundSize>0);
            if(net&&lesson.cube&&netEngine.supports(edit.highlight)&&!['B','S'].includes(edit.highlight)){
                edit.highlight=null;
            }
            if(lesson.state==='regular'||lesson.state==='ideal'){
                lesson.diagram=api.diagram(lesson);
                lesson.reference=symbol=>references.box(g.parameters,lesson,symbol);
                lesson.referenceFrame=frame;
                lesson.net=netEngine.diagram(lesson.a,lesson.b,lesson.h);
                lesson.canBuild=lesson.cube&&lesson.state==='regular'&&!baked.length&&
                    axes.every(axis=>Math.abs(Math.hypot(...axis)-1)<1e-8);
            }
            return lesson;
        };
        overlay.bind(scope,edit,symbol=>references.worldReference(scope.getBoxLesson(),symbol));
        const observe=edit.observe;
        edit.observe=()=>{
            if(net){
                if(!edit.highlight||netEngine.supports(edit.highlight)){scope.render();return;}
                scope.closeBoxNet();
            }
            observe();
        };
        scope.boxNetFaceActive=face=>netEngine.selected(edit.highlight,face);
        scope.$watchGroup(['activeContextualTool','getBoxLesson().state'],([tool,state])=>{
            if(net&&(tool!=='settings'||state!=='regular'))scope.closeBoxNet();
        });
        const evaluate=()=>api.evaluateDraft(edit.mode,edit.text,edit.initial,scope.parseLessonNumber,scope.modelerSettings);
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

sugarcadApp.directive('lessonNetControl',function(){
    return {link(scope,element){
        const panel=element[0].firstElementChild;
        document.body.appendChild(panel);
        const stop=event=>event.stopPropagation();
        const events=['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','wheel','keydown','keyup'];
        events.forEach(type=>panel.addEventListener(type,stop));
        const layout=()=>Object.assign(panel.style,scope.netControlStyle());
        const observer=new ResizeObserver(layout);
        observer.observe(document.querySelector('#mesh-properties-box'));
        observer.observe(scope.renderer.domElement);
        scope.$on('$destroy',()=>{
            events.forEach(type=>panel.removeEventListener(type,stop));
            observer.disconnect();
            panel.remove();
        });
    }};
});
