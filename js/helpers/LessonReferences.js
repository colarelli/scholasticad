(function(root){
    'use strict';
    function frame(mesh){
        const result = mesh.matrixWorld.clone().identity();
        (mesh.transformations || []).forEach(matrix => result.premultiply(matrix));
        return result.premultiply(mesh.matrixWorld);
    }

    function contour(vertices,dashed=false,kind='effective'){
        const [a,b]=vertices;
        return {points:[...vertices,a],anchor:a.map((x,i)=>(x+b[i])/2),closed:true,dashed,kind,location:'base'};
    }

    function surface(faces,label,location='surface'){
        const face=faces[0];
        const anchor=face[0].map((_,axis)=>face.reduce((sum,p)=>sum+p[axis],0)/face.length);
        return {faces,anchor,label,kind:'effective',location};
    }

    function surfaceSet(bottom,top){
        return bottom.map((p,i)=>{
            const j=(i+1)%bottom.length;
            return [p,bottom[j],top[j],top[i]];
        });
    }

    const midpoint=(a,b)=>a.map((x,i)=>(x+b[i])/2);
    const segment=(a,b,color,label,awayFrom)=>({points:[a,b],color,label,awayFrom});
    const colors={rim:0xa04712,radial:0x315e8a,side:0x315e8a,apothem:0x246c57,diagonal:0xa04712};
    function rightAngle(corner,a,b){
        const unit=p=>{
            const v=p.map((x,i)=>x-corner[i]), length=Math.hypot(...v);
            return v.map(x=>x/length);
        };
        const u=unit(a),v=unit(b), size=.17*Math.min(Math.hypot(...a.map((x,i)=>x-corner[i])),Math.hypot(...b.map((x,i)=>x-corner[i])));
        const at=(s,t)=>corner.map((x,i)=>x+size*(s*u[i]+t*v[i]));
        return {points:[at(1,0),at(1,1),at(0,1)],color:colors.radial};
    }

    function baseDecomposition(profile,symbol,y=0,radiusX=1,radiusZ=radiusX){
        const elementary={ 'base-equilateral':3, 'base-square':4, 'base-hexagon':6 };
        if(!['base-triangle','base-fan','base-sum','base-right'].includes(symbol)&&elementary[symbol]!==profile.vertices.length)return null;
        const rim=profile.vertices.map(v=>[radiusX*v.x,y,radiusZ*v.z]);
        const center=[0,y,0], [a,b]=rim, middle=midpoint(a,b);
        const boundary={points:symbol==='base-triangle'?[...rim.slice(1),a]:[...rim,a],color:colors.rim};
        const radials=rim.map(vertex=>segment(center,vertex,colors.radial));
        const reference={mixed:true,kind:'effective',location:'base',anchor:center,marks:[center],strokes:[boundary,...radials]};
        if(symbol==='base-fan')return reference;
        if(symbol==='base-sum')return {...reference,faces:[rim]};
        if(symbol==='base-equilateral'){
            const apex=rim[2];
            return {...reference,faces:[[apex,a,middle]],marks:[middle],
                strokes:[segment(b,apex,colors.side,'l'),segment(apex,a,colors.rim),segment(b,middle,colors.side),
                    segment(a,middle,colors.side,'l/2',apex),segment(apex,middle,colors.apothem,'H',a),rightAngle(middle,a,apex)]};
        }
        if(symbol==='base-square'){
            const c=rim[2];
            return {...reference,faces:[[a,b,c]],
                strokes:[{points:[c,rim[3],a],color:colors.rim},segment(a,b,colors.side,'l'),segment(b,c,colors.side,'l'),
                    segment(a,c,colors.diagonal,'d',b),rightAngle(b,a,c)]};
        }
        if(symbol==='base-hexagon'){
            return {...reference,faces:[[center,a,b]],marks:[center,middle],
                strokes:[{points:[...rim.slice(1),a],color:colors.rim},...radials.slice(2),
                    segment(a,b,colors.side,'l',center),segment(center,a,colors.side,'R',middle),segment(center,b,colors.side),
                    segment(center,middle,colors.apothem,'r'),rightAngle(middle,b,center)]};
        }
        if(symbol==='base-right'){
            const start=Math.atan2(middle[2]/radiusZ,middle[0]/radiusX), end=Math.atan2(a[2]/radiusZ,a[0]/radiusX);
            const angle=Math.atan2(Math.sin(end-start),Math.cos(end-start));
            const arc=Array.from({length:13},(_,i)=>{
                const t=start+angle*i/12;
                return [.34*radiusX*Math.cos(t),y,.34*radiusZ*Math.sin(t)];
            });
            return {...reference,faces:[[center,middle,a]],marks:[center,middle],
                strokes:[{points:[...rim.slice(1),a],color:colors.rim},segment(b,middle,colors.rim),
                    radials[1],segment(center,a,colors.diagonal,'R',middle),segment(center,middle,colors.apothem,'r',a),
                    segment(a,middle,colors.side,'l/2',center),rightAngle(middle,a,center),
                    {points:arc,color:colors.radial,label:'α',awayFrom:middle}]};
        }
        return {...reference,
            faces:[[center,a,b]],marks:[center,middle],
            strokes:[boundary,...radials,segment(a,b,colors.side,'l',center),
                segment(center,middle,colors.apothem,'r'),rightAngle(middle,b,center)]};
    }

    function pyramid(parameters, profile, symbol, state='regular'){
        const {width, height, depth} = parameters;
        const y = -height / 2;
        const point = vertex => [vertex.x * width / profile.rawWidth, y, vertex.z * depth / profile.rawDepth];
        if(symbol==='P'){
            if(state==='nominal'){
                const radius=(width/profile.rawWidth+depth/profile.rawDepth)/2;
                return contour(profile.vertices.map(v=>[radius*v.x,y,radius*v.z]),true,'nominal');
            }
            return contour(profile.vertices.map(point),true);
        }
        if(symbol.startsWith('base-'))return state==='regular'?
            baseDecomposition(profile,symbol,y,width/profile.rawWidth,depth/profile.rawDepth):null;
        const center = [0,y,0], top = [0,-y,0];
        if(['B','pyramid-area-face','pyramid-area-lateral','S'].includes(symbol)){
            if(state!=='regular')return null;
            const rim=profile.vertices.map(point);
            if(symbol==='B')return surface([rim],'B','base');
            const faces=rim.map((vertex,i)=>[vertex,rim[(i+1)%rim.length],top]);
            if(symbol!=='pyramid-area-face')return {
                ...surface(symbol==='S'?[rim,...faces]:faces,symbol==='S'?'S':'L'),
                mixed:true,marks:[],strokes:[{points:[...rim,rim[0]],color:colors.rim},
                    ...rim.map(vertex=>segment(vertex,top,colors.rim))]
            };
            const [a,b]=rim, middle=midpoint(a,b);
            return {...surface([faces[0]],'A△'),mixed:true,marks:[middle],strokes:[
                {points:[a,top,b],color:colors.rim},
                segment(a,b,colors.side,'l',top),segment(middle,top,colors.rim,'a',a),rightAngle(middle,b,top)
            ]};
        }
        const first = point(profile.vertices[0]), second = point(profile.vertices[1]);
        const middle = first.map((value,i) => (value + second[i]) / 2);
        const segments = {l:[first,second], R:[center,first], r:[center,middle],
            h:[center,top], a:[middle,top], e:[first,top]};
        const location = symbol==='h'?'volume':['l','R','r'].includes(symbol)?'base':'surface';
        return segments[symbol] && {points:segments[symbol],dashed:['R','r','h'].includes(symbol),kind:'effective',location};
    }

    // Geometry vertices already include baked CAD transforms. Material groups
    // are the native CylinderGeometry groups (mantle 0, upper 1, lower 2).
    function publishedSurface(geometry,groups,label,location,rims){
        const point=index=>geometry.vertices[index].toArray();
        const indices=face=>[face.a,face.b,face.c];
        const selected=geometry.faces.filter(face=>groups.includes(face.materialIndex));
        if(!selected.length)return null;
        const boundaries=[];
        for(const group of rims){
            const edges=new Map();
            for(const face of geometry.faces.filter(face=>face.materialIndex===group)){
                const ids=indices(face);
                for(let i=0;i<3;i++){
                    const a=ids[i], b=ids[(i+1)%3];
                    const key=a<b?a+':'+b:b+':'+a;
                    edges.set(key,edges.has(key)?null:[a,b]);
                }
            }
            const next=new Map([...edges.values()].filter(Boolean));
            const start=next.keys().next().value;
            if(start===undefined)continue;
            const loop=[point(start)];
            let index=start;
            while(next.has(index)){
                const end=next.get(index);
                next.delete(index);
                loop.push(point(end));
                index=end;
            }
            if(index===start)boundaries.push(loop);
        }
        const faces=selected.map(face=>indices(face).map(point));
        return {...surface(faces,label,location),boundaries,meshSpace:true};
    }

    function circularSurface(geometry,lesson,symbol,base){
        const group=(lesson.cone?lesson.inverted:base!=='lower')?1:2;
        const caps=lesson.cone?[group]:[1,2];
        if(symbol==='B')return publishedSurface(geometry,[group],symbol,'base',[group]);
        if(symbol==='round-bases'&&!lesson.cone)return publishedSurface(geometry,caps,'2B','surface',caps);
        if(symbol!=='round-lateral'&&symbol!=='S')return null;
        const region=publishedSurface(geometry,symbol==='S'?[0,...caps]:[0],symbol==='S'?'S':'L','surface',caps);
        return region&&{...region,curved:true,axis:[0,1,0]};
    }

    function sphereSurface(geometry){
        const reference=publishedSurface(geometry,[0],'S','surface',[]);
        return reference&&{...reference,curved:true};
    }

    function worldReference(lesson,symbol,base){
        if(!lesson?.reference) return null;
        if(lesson.cachedReference?.symbol === symbol && lesson.cachedReference.base === base) return lesson.cachedReference;
        const reference = lesson.reference(symbol,base);
        if(!reference) return null;
        const matrix=reference.meshSpace?lesson.publishedFrame:lesson.referenceFrame;
        const toWorld=point=>new THREE.Vector3(...point).applyMatrix4(matrix);
        if(reference.faces||reference.mixed){
            const faces=reference.faces?.map(face=>face.map(toWorld));
            const anchor=toWorld(reference.anchor), [a,b,c]=faces?.[0]??reference.strokes[0].points.map(toWorld);
            const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
            const outward=anchor.clone().sub(new THREE.Vector3().applyMatrix4(lesson.referenceFrame));
            if(normal.dot(outward)<0)normal.negate();
            const mixed=reference.mixed?{
                strokes:reference.strokes.map(stroke=>({...stroke,points:stroke.points.map(toWorld),
                    awayFrom:stroke.awayFrom&&toWorld(stroke.awayFrom)})),
                marks:reference.marks.map(toWorld)
            }:{};
            const boundaries=reference.boundaries?.map(loop=>loop.map(toWorld));
            const axis=reference.axis&&new THREE.Vector3(...reference.axis).transformDirection(lesson.referenceFrame);
            return lesson.cachedReference={...reference,...mixed,faces,boundaries,anchor,normal,axis,symbol,base};
        }
        if(reference.vertices){
            const vertices=reference.vertices.map(toWorld);
            const [corner,a,b]=vertices;
            const first=a.clone().sub(corner), second=b.clone().sub(corner);
            const size=Math.min(first.length(),second.length())*.14;
            first.setLength(size);
            second.setLength(size);
            const angle=[corner.clone().add(first),corner.clone().add(first).add(second),corner.clone().add(second)];
            return lesson.cachedReference={...reference,vertices,angle,symbol,base};
        }
        const points = reference.points.map(toWorld);
        const anchor = (reference.anchor
            ? new THREE.Vector3(...reference.anchor).applyMatrix4(lesson.referenceFrame)
            : points[0].clone().lerp(points[points.length - 1],.5));
        return lesson.cachedReference = {...reference,points,anchor,symbol,base};
    }

    function prism(p,profile,symbol,base='upper'){
        if(symbol.startsWith('base-'))return baseDecomposition(profile,symbol,(base==='lower'?-1:1)*p.height/2,p.radiusTop);
        if(['B','prism-area-face','prism-area-lateral','prism-area-bases','S'].includes(symbol)){
            const top=profile.vertices.map(v=>[v.x*p.radiusTop,p.height/2,v.z*p.radiusTop]);
            const bottom=top.map(([x,y,z])=>[x,-y,z]);
            const sides=surfaceSet(bottom,top);
            if(symbol==='B')return surface([base==='lower'?bottom:top],'B','base');
            if(symbol==='prism-area-face')return surface([sides[0]],'S_f');
            if(symbol==='prism-area-lateral')return surface(sides,'L');
            if(symbol==='prism-area-bases')return surface([top,bottom],'2B','base');
            return surface([top,bottom,...sides],'S');
        }
        const onBase=['l','R','r','P'].includes(symbol);
        const y = p.height / 2 * (onBase&&base==='lower'?-1:1);
        const point = v => [v.x * p.radiusTop,y,v.z * p.radiusTop];
        if(symbol==='P')return contour(profile.vertices.map(point),base==='lower');
        const first = point(profile.vertices[0]), second = point(profile.vertices[1]);
        const center = [0,y,0], middle = first.map((value,i)=>(value+second[i])/2);
        const lower = vertex => [vertex[0],-y,vertex[2]];
        const segments = {l:[first,second],R:[center,first],r:[center,middle],h:[lower(second),second],d:[lower(first),second]};
        return segments[symbol] && {points:segments[symbol],dashed:['R','r'].includes(symbol),kind:'effective',
            location:onBase?'base':'surface'};
    }

    function circle(radius,y){
        const points = Array.from({length:96},(_,i)=>{
            const angle = 2*Math.PI*i/96;
            return [radius*Math.cos(angle),y,radius*Math.sin(angle)];
        });
        points.push(points[0]);
        return {points,closed:true,dashed:true,kind:'ideal',location:'base',anchor:[radius,y,0]};
    }

    function circular(p,m,symbol,base='upper'){
        const radius = p.radius ?? Math.max(p.radiusTop,p.radiusBottom);
        const y = p.height/2 * ((m.cone?m.inverted:base!=='lower') ? 1 : -1);
        const center = [0,y,0], rim = [radius,y,0], top = [0,-y,0];
        const height = m.cone ? [center,top] : [[0,-p.height/2,0],[0,p.height/2,0]];
        const segments = {R:[center,rim],D:[[-radius,y,0],rim],h:height,g:[rim,top]};
        if(symbol === 'C') return circle(radius,y);
        if(symbol === 'g' && !m.cone) return null;
        return segments[symbol] && {
            points:segments[symbol],dashed:true,label:{R:'r',D:'d'}[symbol],
            kind:symbol==='h'?'effective':'ideal',
            location:symbol==='h'?'volume':symbol==='g'?'surface':'base'
        };
    }

    function box(p,m,symbol){
        if(symbol==='box-base'||symbol==='box-space'){
            const regularBox={...m,cube:false};
            const at=name=>box(p,regularBox,name).points;
            const [start,corner]=at('d');
            const kind=m.state==='ideal'?'ideal':'effective';
            return symbol==='box-base'
                ? triangle(at('a')[1],start,corner,[m.cube?'l':'a',m.cube?'l':'b','d'],kind,'base',
                    [0x315e8a,m.cube?0x315e8a:0x92506a,0x246c57])
                : triangle(corner,start,at('h')[1],['d',m.cube?'l':'h','D'],kind,'volume',
                    [0x246c57,m.cube?0x315e8a:0x92506a,0xa04712],[false,false,true]);
        }
        const x=p.width/2,y=p.height/2,z=p.depth/2;
        if(['B','S','box-pair-ab','box-pair-ah','box-pair-bh','box-lateral'].includes(symbol)){
            if(m.state!=='regular'||(m.cube&&symbol!=='B'&&symbol!=='S'))return null;
            const bottom=[[-x,-y,z],[x,-y,z],[x,-y,-z],[-x,-y,-z]];
            const top=bottom.map(([x,y,z])=>[x,-y,z]);
            const lateral=surfaceSet(bottom,top);
            if(symbol==='B')return surface([top],'B','base');
            const faces={S:[top,bottom,...lateral],'box-lateral':lateral,'box-pair-ab':[top,bottom],
                'box-pair-ah':[lateral[0],lateral[2]],'box-pair-bh':[lateral[1],lateral[3]]};
            return surface(faces[symbol],symbol==='S'?'S':'');
        }
        const start=[-x,-y,z], right=[x,-y,z], corner=[x,-y,-z], upper=[x,y,-z];
        if(symbol==='l' && !m.cube || m.cube && ['a','b','h','dh','bh'].includes(symbol)) return null;
        const segments={l:[start,right],a:[start,right],b:[right,corner],h:[corner,upper],
            d:[start,corner],D:[start,upper],dh:[[-x,-y,-z],upper],bh:[right,upper]};
        const kind=m.state==='ideal'?'ideal':'effective';
        const location=symbol==='D'?'volume':['l','a','b','d'].includes(symbol)?'base':'surface';
        return segments[symbol] && {points:segments[symbol],dashed:kind==='ideal'||location==='volume',kind,location};
    }

    function sphere(p,state,symbol){
        const r=p.radius||1;
        const center=[0,0,0];
        if(state==='ellipsoid'){
            const end={a:[r,0,0],b:[0,r,0],c:[0,0,r]}[symbol];
            return end && {points:[center,end],dashed:true,kind:'ideal',location:'volume'};
        }
        if(symbol==='C') return {...circle(r,0),location:'surface'};
        const segments={r:[center,[.8*r,.6*r,0]],d:[[0,-r,0],[0,r,0]]};
        return segments[symbol] && {points:segments[symbol],dashed:true,kind:'ideal',location:'volume'};
    }

    function setSquare(m,thickness,symbol){
        const y=thickness/2;
        const origin=[-m.a/2,y,m.b/2], endA=[m.a/2,y,m.b/2], endB=[-m.a/2,y,-m.b/2];
        if(symbol==='square-area')return {...surface([[origin,endA,endB]],'S','base'),kind:'ideal'};
        if(symbol==='square-pythagoras') return triangle(origin,endA,endB,['a','b','c'],'ideal','base',
            [0x315e8a,0x246c57,0xa04712]);
        const segments={a:[origin,endA],b:[origin,endB],c:[endA,endB]};
        return segments[symbol] && {points:segments[symbol],dashed:true,kind:'ideal',location:'base'};
    }

    function triangle(corner,a,b,labels,kind,location,colors,dashed=[]){
        const sides=labels.map((label,i)=>({label,color:colors[i],dashed:kind==='ideal'||!!dashed[i]}));
        return {vertices:[corner,a,b],sides,kind,location};
    }

    function polygonConstruction(p,profile,m,symbol){
        if(symbol==='pyramid-apothem'||symbol==='pyramid-edge'){
            const [center,apex]=pyramid(p,profile,'h').points;
            const apothem=symbol==='pyramid-apothem';
            const [,foot]=pyramid(p,profile,apothem?'r':'R').points;
            return triangle(center,apex,foot,apothem?['h','r','a']:['h','R','e'],'effective','volume',
                [0x92506a,apothem?0x246c57:0x315e8a,0xa04712],[true,true,false]);
        }
        if(symbol==='prism-face'){
            const [first,second]=prism(p,profile,'l','lower').points;
            return triangle(second,first,prism(p,profile,'h').points[1],['l','h','d'],'effective','surface',
                [0x315e8a,0x92506a,0xa04712]);
        }
        if(symbol==='cone-axis'){
            const [center,apex]=circular(p,m,'h').points;
            return triangle(center,apex,circular(p,m,'R').points[1],['h','r','g'],'ideal','volume',
                [0x92506a,0x246c57,0xa04712]);
        }
    }

    function sphereConstruction(p,m){
        // The spherical lesson already derives the section radius from the fixed z = r/2.
        const toCanonical=(p.radius||1)/m.r;
        const sectionY=m.sectionHeight*toCanonical, sectionRadius=m.sectionRadius*toCanonical;
        return triangle([0,sectionY,0],[0,0,0],[sectionRadius,sectionY,0],['z','ρ','r'],'ideal','volume',
            [0x92506a,0x246c57,0xa04712]);
    }

    const api = {frame,baseDecomposition,pyramid,prism,circular,circularSurface,box,sphere,sphereSurface,setSquare,polygonConstruction,sphereConstruction,worldReference};
    if(typeof module === 'object' && module.exports) module.exports = api;
    else root.ScholastiCADLessonReferences = api;
})(globalThis);
