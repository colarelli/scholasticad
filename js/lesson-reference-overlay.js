/* Render-only pass. Its objects never enter the modelling scene. */
(function(){
    'use strict';
    let active, visual, currentNet;
    const colorCSS=color=>'#'+color.toString(16).padStart(6,'0');
    function dispose(){
        if(!visual) return;
        visual.resources.forEach(resource=>resource.dispose());
        visual = undefined;
    }
    function createSurfaceMaterial({strength,veil,pitch,base}){
        return new THREE.ShaderMaterial({
                uniforms:{pixelRatio:{value:1},hatch:{value:strength},veil:{value:veil},
                    pitch:{value:pitch},ink:{value:new THREE.Color(0xa04712)}, base:{value:base||new THREE.Color()}},
                vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
                fragmentShader:`
                    uniform float pixelRatio,hatch,veil,pitch;
                    uniform vec3 ink,base;
                    void main(){
                        vec2 pixel=gl_FragCoord.xy/pixelRatio;
                        float lineDistance=abs(fract((pixel.x+pixel.y)/pitch+0.5)-0.5)*pitch;
                        float edge=1.0-smoothstep(1.0,2.2,lineDistance);
                        float stroke=1.0-smoothstep(0.35,1.2,lineDistance);
                        vec3 color=mix(mix(ink,vec3(1.0),edge),ink,stroke);
                        float opacity=max(veil,edge*hatch*.88);
                        gl_FragColor=${base?'vec4(mix(base,color,opacity),1.0)':'vec4(color,opacity)'};
                    }`,
                transparent:!base,depthTest:true,depthWrite:!!base,side:THREE.DoubleSide,
                polygonOffset:true,polygonOffsetFactor:base?1:-1,polygonOffsetUnits:base?1:-2
            });
    }
    function createLabel(symbol,anchor,color,depthTest=false,wide=false){
        const canvas = document.createElement('canvas');
        canvas.height=64;
        canvas.width=wide?256:64;
        const center=canvas.width/2;
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(6,6,canvas.width-12,52);
        context.strokeStyle = colorCSS(color);
        context.lineWidth = 3;
        context.strokeRect(6,6,canvas.width-12,52);
        context.fillStyle = context.strokeStyle;
        context.font = wide?'bold 27px sans-serif':symbol.length>2?'bold 26px sans-serif':'bold 38px sans-serif';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(symbol,center,34,canvas.width-20);
        const label = new THREE.Sprite(new THREE.SpriteMaterial({
            map:new THREE.CanvasTexture(canvas),depthTest,depthWrite:false,sizeAttenuation:false
        }));
        label.position.copy(anchor);
        label.userData.anchor = anchor;
        label.renderOrder = 3;
        return label;
    }
    function build(reference, symbol){
        const scene = new THREE.Scene();
        const resources=new Set(), lines=[], labels=[], markers=[];
        let surfaceMaterial;
        function addLine(points,dashed,color,surfaceEdge=false){
            const geometry = new THREE.LineGeometry().setPositions(points.flatMap(point=>point.toArray()));
            const length = points.reduce((sum,point,index,points) =>
                index ? sum + point.distanceTo(points[index-1]) : sum,0);
            const dash = length / (points.length > 2 ? 40 : 12);
            const material = new THREE.LineMaterial({
                color,linewidth:surfaceEdge?1.8:3,depthTest:surfaceEdge,depthWrite:false,dashSize:dash,gapSize:dash*.55,
                polygonOffset:surfaceEdge,polygonOffsetFactor:-2,polygonOffsetUnits:-2
            });
            const line = new THREE.Line2(geometry,material);
            if(dashed){
                material.defines.USE_DASH = '';
                line.computeLineDistances();
            }
            const outlineMaterial = material.clone();
            outlineMaterial.color.setHex(0xffffff);
            outlineMaterial.linewidth = surfaceEdge?3.5:5.5;
            const outline = new THREE.Line2(geometry,outlineMaterial);
            line.renderOrder = 1;
            if(reference.mixed){ outline.renderOrder=1;line.renderOrder=2; }
            if(reference.mixed){ material.transparent=true;outlineMaterial.transparent=true; }
            scene.add(outline,line);
            lines.push(line,outline);
            for(const resource of [geometry,material,outlineMaterial]) resources.add(resource);
        }
        function addLabel(symbol,anchor,color,depthTest=false){
            const label=createLabel(symbol,anchor,color,depthTest);
            scene.add(label);
            labels.push(label);
            resources.add(label.material);
            resources.add(label.material.map);
        }
        const mainColor=0xa04712;
        if(reference.faces){
            const ideal=reference.kind==='ideal';
            const positions=[];
            for(const face of reference.faces){
                for(let i=1;i<face.length-1;i++){
                    positions.push(...face[0].toArray(),...face[i].toArray(),...face[i+1].toArray());
                }
                if(!reference.mixed&&!reference.boundaries)addLine([...face,face[0]],ideal,mainColor,true);
            }
            for(const loop of reference.boundaries||[])addLine(loop,ideal,mainColor,true);
            const geometry=new THREE.BufferGeometry();
            geometry.addAttribute('position',new THREE.Float32BufferAttribute(positions,3));
            // Screen-space spacing in CSS pixels. The surface triangles clip the
            // pattern and the existing depth buffer hides it behind the solid.
            surfaceMaterial=createSurfaceMaterial({
                strength:ideal?.46:reference.curved?.68:1,veil:ideal?0:reference.curved?.08:.16,pitch:ideal?19:12
            });
            const surface=new THREE.Mesh(geometry,surfaceMaterial);
            surface.name='lesson-surface';
            surface.renderOrder=-1;
            scene.add(surface);
            resources.add(geometry);
            resources.add(surfaceMaterial);
            if(!reference.mixed&&reference.faces.length===1){
                addLabel(symbol,reference.anchor,mainColor,true);
                labels[0].userData.normal=reference.normal;
            }
        }
        if(reference.mixed){
            for(const {points,color,label,awayFrom} of reference.strokes){
                addLine(points,false,color,true);
                if(label){
                    const anchor=points.length===2?points[0].clone().lerp(points[1],.5):points[Math.floor(points.length/2)];
                    addLabel(label,anchor,color,true);
                    labels.at(-1).userData.normal=reference.normal;
                    labels.at(-1).userData.awayFrom=awayFrom;
                }
            }
        }else if(reference.vertices){
            const [corner,a,b]=reference.vertices;
            [[corner,a],[corner,b],[a,b]].forEach((points,i)=>{
                const side=reference.sides[i];
                addLine(points,side.dashed,side.color);
                addLabel(side.label,points[0].clone().lerp(points[1],.5),side.color);
            });
            addLine(reference.angle,false,0x315e8a);
        }else if(!reference.faces){
            addLine(reference.points,reference.dashed,mainColor);
            addLabel(symbol,reference.anchor,mainColor);
        }
        const vertices=reference.marks || reference.vertices || (reference.points?.length===2 ? reference.points : []);
        if(vertices.length){
            const disc = document.createElement('canvas');
            disc.width = disc.height = 32;
            const context = disc.getContext('2d');
            for(const [radius,color] of [[15,'#692b0b'],[12,'#fff'],[7,'#a04712']]){
                context.beginPath();
                context.arc(16,16,radius,0,Math.PI*2);
                context.fillStyle = color;
                context.fill();
            }
            const markerMaterial = new THREE.SpriteMaterial({
                map:new THREE.CanvasTexture(disc),depthTest:!!reference.mixed,depthWrite:false,sizeAttenuation:false
            });
            resources.add(markerMaterial);
            resources.add(markerMaterial.map);
            for(const point of vertices){
                const marker = new THREE.Sprite(markerMaterial);
                marker.position.copy(point);
                marker.renderOrder = 2;
                markers.push(marker);
                scene.add(marker);
            }
        }
        return {scene,lines,labels,markers,resources,reference,symbol,surfaceMaterial};
    }
    function sizeLabels(labels,camera,width,height){
        const labelSize = .07 / Math.abs(camera.projectionMatrix.elements[5]);
        const placed=[];
        for(const label of labels){
            label.scale.set(labelSize,labelSize,1);
            label.position.copy(label.userData.anchor);
            if(label.material.depthTest){
                const towardCamera=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,2);
                let distance=1;
                if(camera.isPerspectiveCamera){
                    towardCamera.setFromMatrixPosition(camera.matrixWorld).sub(label.position);
                    distance=towardCamera.length();
                    towardCamera.normalize();
                }
                label.visible=label.userData.normal.dot(towardCamera)>.18;
                label.position.addScaledVector(towardCamera,.65*labelSize*distance);
            }
            if(labels.length<2) continue;
            const projected=label.position.clone().project(camera);
            if(!projected.toArray().every(Number.isFinite)||Math.abs(projected.z)>1) continue;
            const awayFrom=label.userData.awayFrom;
            if(awayFrom){
                const anchor=label.userData.anchor.clone().project(camera);
                const origin=awayFrom.clone().project(camera);
                const direction=new THREE.Vector2((anchor.x-origin.x)*width/height,anchor.y-origin.y);
                if(direction.lengthSq()>1e-8){
                    direction.setLength(.065);
                    projected.x+=direction.x*height/width;
                    projected.y+=direction.y;
                }
            }
            const step=.08;
            const candidates=[[0,0],[0,-1],[0,1],[1,0],[-1,0]];
            const position=candidates.map(([x,y])=>projected.clone().add(new THREE.Vector3(x*step*height/width,y*step,0)))
                .find(candidate=>placed.every(point=>Math.abs(point.x-candidate.x)*width>=.075*height ||
                    Math.abs(point.y-candidate.y)>=step*.99)) || projected;
            placed.push(position);
            label.position.copy(position.clone().unproject(camera));
        }
    }

    window.ScholastiCADLessonOverlay = {
        createSurfaceMaterial,
        createLabel,
        sizeLabels,
        showNet(read){
            currentNet?.visual.dispose();
            currentNet={read,visual:window.ScholastiCADNetVisual.create(createSurfaceMaterial)};
            return currentNet;
        },
        closeNet(net){
            if(currentNet!==net)return;
            currentNet.visual.dispose();
            currentNet=undefined;
        },
        draw(scope,drawMain,omit){
            const state=!omit&&currentNet?.read();
            if(state){
                currentNet.visual.draw(scope,state,drawMain);
                return;
            }
            drawMain();
            if(!omit)this.render(scope.renderer,scope.camera);
        },
        bind(scope, edit, resolve){
            const read = (mesh,symbol) => {
                if(scope.activeContextualTool !== 'settings' || mesh !== scope.actualObject || !mesh?.parent) return null;
                let ancestor = mesh.parent;
                while(ancestor && ancestor !== scope.scene) ancestor = ancestor.parent;
                if(!ancestor) return null;
                return symbol && resolve(symbol);
            };
            const redraw = () => scope.render?.();
            edit.observe = () => {
                const mesh=scope.actualObject, symbol=edit.highlight, reference=read(mesh,symbol);
                if(reference)scope.frameLessonReference?.(reference,mesh,()=>edit.highlight===symbol&&!!read(mesh,symbol));
                else scope.cancelLessonCameraMotion?.();
            };
            scope.$watch(() => read(scope.actualObject,edit.highlight),reference=>{
                edit.referenceKind = reference?.kind==='effective'
                    ? {base:'base',volume:'internal',surface:'effective'}[reference.location]
                    : reference?.kind;
                edit.constructionStyle = reference?.sides?.map(({color,dashed},i)=>
                    '--side-'+i+':'+colorCSS(color)+';--dash-'+i+':'+(dashed?'4 3':'none')).join(';');
            });
            scope.$watchGroup([() => edit.highlight, () => scope.actualObject, () => scope.activeContextualTool], ([symbol,mesh,tool], old) => {
                if(mesh!==old?.[1]||tool!==old?.[2])scope.cancelLessonCameraMotion?.();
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
            if(reference.location==='base'&&(reference.faces||reference.mixed)){
                const toward=camera.isOrthographicCamera
                    ? camera.getWorldDirection(new THREE.Vector3()).negate()
                    : camera.position.clone().sub(reference.anchor).normalize();
                const visible=reference.normal.dot(toward)>.35;
                if(active.edit.baseVisible!==visible){
                    active.edit.baseVisible=visible;
                    active.scope.$evalAsync();
                }
            }
            if(visual?.reference !== reference || visual.symbol !== symbol){
                dispose();
                visual = build(reference,symbol);
            }
            const autoClear = renderer.autoClear;
            const canvas = renderer.domElement;
            const width = Math.max(1,canvas.clientWidth), height = Math.max(1,canvas.clientHeight);
            for(const line of visual.lines) line.material.resolution.set(width,height);
            if(visual.surfaceMaterial)visual.surfaceMaterial.uniforms.pixelRatio.value=renderer.getPixelRatio();
            // The sprite shader cancels depth attenuation in perspective only.
            sizeLabels(visual.labels,camera,width,height);
            const markerSize = 20 / (height * Math.abs(camera.projectionMatrix.elements[5]));
            for(const marker of visual.markers) marker.scale.set(markerSize,markerSize,1);
            renderer.autoClear = false;
            try { renderer.render(visual.scene,camera); }
            finally { renderer.autoClear = autoClear; }
        }
    };
})();
