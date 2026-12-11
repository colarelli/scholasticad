sugarcadApp.factory('lessonNetInteraction',function(){
    return function(scope,edit,readLesson,admitted,supports){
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
            const panel=document.querySelector('.lesson-net-control')?.getBoundingClientRect();
            return {left:canvas.left,top:canvas.top,width:Math.min(canvas.right,sidebar.left)-canvas.left,
                panelBottom:panel?panel.bottom-canvas.top:0,
                height:canvas.height,canvasWidth:canvas.width};
        }
        scope.netControlStyle=()=>{
            const bounds=view();
            return {right:Math.max(12,innerWidth-bounds.left-bounds.width+12)+'px',
                top:bounds.top+16+'px',width:Math.min(236,Math.max(140,bounds.width-100))+'px'};
        };
        scope.toggleLessonNet=event=>{
            if(net){scope.closeLessonNet();return;}
            const lesson=readLesson();
            if(!admitted(lesson)||!scope.actualObject?.parent)return;
            owner=scope.actualObject.name;
            trigger=event.currentTarget;
            for(let parent=trigger.parentElement;parent;parent=parent.parentElement){
                if(parent.tagName!=='DETAILS')continue;
                disclosures.push(parent);
                parent.addEventListener('toggle',onTopicToggle);
            }
            if(!supports(edit.highlight))edit.highlight=null;
            edit.netOpen=true;
            edit.netPercent=0;
            edit.netTopology='strip';
            edit.netFixedBase='lower';
            net=overlay.showNet(()=>{
                const mesh=scope.actualObject;
                const current=readLesson();
                if(!mesh?.parent||mesh.name!==owner||!scope.scene.getObjectById(mesh.id)||
                    scope.activeContextualTool!=='settings'||!admitted(current)){
                    closeNet();
                    trigger=undefined;
                    scope.$evalAsync();
                    return null;
                }
                return {mesh,lesson:current,definition:current.netDefinition(edit.netTopology,edit.netFixedBase),
                    percent:Number(edit.netPercent),highlight:edit.highlight,base:edit.base,formatLength:scope.formatLessonResult};
            });
            frame(lesson);
            scope.render();
        };
        function frame(lesson,percent){
            const definition=lesson.netDefinition(edit.netTopology,edit.netFixedBase);
            const pose=window.ScholastiCADNetFraming.pose(lesson,scope.camera,view(),definition,percent);
            scope.moveLessonCamera?.(pose,()=>edit.netOpen);
        }
        scope.frameLessonNet=()=>{
            const lesson=readLesson();
            if(net&&admitted(lesson))frame(lesson,Number(edit.netPercent));
        };
        scope.updateLessonNet=()=>{
            scope.cancelLessonCameraMotion?.();
            scope.render();
        };
        scope.lessonNetKey=event=>{
            if(event.key!=='Enter'&&event.key!==' ')return;
            event.preventDefault();
            event.stopPropagation();
            if(!event.repeat)scope.toggleLessonNet(event);
        };
        function onTopicToggle(event){
            if(event.currentTarget.open)return;
            scope.$evalAsync(scope.closeLessonNet);
        }
        scope.closeLessonNet=event=>{
            const focus=event&&trigger?.isConnected;
            closeNet();
            if(focus)trigger.focus();
            trigger=undefined;
            scope.render();
        };
        scope.$on('$destroy',closeNet);
        const observe=edit.observe;
        edit.observe=()=>{
            if(net){
                if(!edit.highlight||supports(edit.highlight)){scope.render();return;}
                scope.closeLessonNet();
            }
            observe();
        };
        scope.$watchGroup(['activeContextualTool',()=>admitted(readLesson())],([tool,valid])=>{
            if(net&&(tool!=='settings'||!valid))scope.closeLessonNet();
        });
        return {owns:mesh=>!!net&&mesh?.name===owner};
    };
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
