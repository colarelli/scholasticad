/* Geometry lessons for polygonal and circular solids, using their construction profiles. */
(function(root){
    'use strict';
    const precision=1e-8;
    function rightScale(axes){
        const [x,y,z]=axes;
        const sx=Math.hypot(...x),sy=Math.hypot(...y),sz=Math.hypot(...z);
        if(![sx,sy,sz].every(v=>Number.isFinite(v)&&v>0))return null;
        const dot=(u,v)=>u.reduce((sum,value,i)=>sum+value*v[i],0);
        if(Math.abs(dot(x,z))>precision*sx*sz || Math.abs(dot(x,y))>precision*sx*sy ||
            Math.abs(dot(y,z))>precision*sy*sz)return null;
        return [sx,sy,sz];
    }
    function polygon(sides,R){
        const k=Math.PI/sides,l=sides===6?R:2*R*Math.sin(k),r=R*Math.cos(k),P=sides*l;
        return {sides,R,l,r,P,B:P*r/2};
    }
    function measure(p,profile,axes){
        const scale=rightScale(axes);
        if(!scale||![p.width,p.depth,p.height].every(v=>Number.isFinite(v)&&v>0))return {state:'deformed'};
        const [sx,sy,sz]=scale;
        const radiusX=p.width*sx/profile.rawWidth,radiusZ=p.depth*sz/profile.rawDepth;
        const gap=Math.abs(radiusX-radiusZ);
        let state='regular';
        if(gap>precision*Math.max(radiusX,radiusZ)){
            // Legacy V2 rounded each local ingombro to 0.1 mm independently.
            const rounding=0.05/profile.rawWidth+0.05/profile.rawDepth;
            const localGap=Math.abs(p.width/profile.rawWidth-p.depth/profile.rawDepth);
            if(!p.regularBase || localGap>rounding+precision ||
                Math.abs(sx-sz)>precision*Math.max(sx,sz))return {state:'deformed'};
            state='nominal';
        }
        const h=p.height*sy,base=polygon(profile.baseSides,(radiusX+radiusZ)/2);
        const a=Math.hypot(h,base.r),e=Math.hypot(h,base.R),L=base.P*a/2;
        return {...base,state,h,a,e,L,S:base.B+L,V:base.B*h/3};
    }
    function prismProfile(p){
        const n=p.radialSegments,theta=p.thetaStart??0;
        return {baseSides:n,vertices:Array.from({length:n},(_,i)=>{
            const angle=theta+i*Math.PI*2/n;
            return {x:Math.sin(angle),z:Math.cos(angle)};
        })};
    }
    function measurePrism(p,axes){
        if(p.openEnded||Math.abs((p.thetaLength??Math.PI*2)-Math.PI*2)>precision||
            !Number.isInteger(p.radialSegments)||p.radialSegments<3||p.radialSegments>12)return {state:'section'};
        if(p.radiusTop!==p.radiusBottom)return {state:'tapered'};
        const scale=rightScale(axes);
        if(!scale||![p.radiusTop,p.height].every(v=>Number.isFinite(v)&&v>0))return {state:'deformed'};
        const [sx,sy,sz]=scale;
        if(Math.abs(sx-sz)>precision*Math.max(sx,sz))return {state:'deformed'};
        const h=p.height*sy,base=polygon(p.radialSegments,p.radiusTop*(sx+sz)/2);
        const L=base.P*h;
        return {...base,state:'regular',h,L,S:2*base.B+L,V:base.B*h,d:Math.hypot(base.l,h)};
    }
    function polygonDimension(sides,mode,value){
        const k=Math.PI/sides;
        const unit=polygon(sides,1);
        if(mode==='P'||mode==='l'){
            const side=mode==='P'?value/sides:value;
            return {R:side/unit.l,side};
        }
        if(mode==='B'){
            // Invert the area of the same regular polygon used by the lesson.
            const R=Math.sqrt(value)/Math.sqrt(unit.B);
            return {R,side:R*unit.l};
        }
        return {R:mode==='r'?value/Math.cos(k):value};
    }
    function radius(sides,mode,value){
        return polygonDimension(sides,mode,value).R;
    }
    function dimensions(profile,mode,value){
        return baseDimensions(profile,radius(profile.baseSides,mode,value));
    }
    function baseDimensions(profile,R){
        return {width:R*profile.rawWidth,depth:R*profile.rawDepth};
    }
    function pyramidBaseDraft(profile,R,grid){
        const sizes=baseDimensions(profile,R);
        if(sizes.width<0.1||sizes.depth<0.1){
            return {state:'below',result:R,limit:Math.max(0.1/profile.rawWidth,0.1/profile.rawDepth)};
        }
        if(sizes.width>grid.w||sizes.depth>grid.h){
            const widthLimited=grid.w/profile.rawWidth<=grid.h/profile.rawDepth;
            const axis=widthLimited?'width':'depth';
            return {state:'above',result:Number.isFinite(R)?R:undefined,limit:Math.min(grid.w/profile.rawWidth,grid.h/profile.rawDepth),
                footprintLimit:{axis,max:widthLimited?grid.w:grid.h}};
        }
        return {state:'ready',result:R,parameters:{...sizes,regularBase:true}};
    }
    const points=ps=>ps.map(p=>p.join(',')).join(' ');
    function baseDiagram(profile){
        const base=profile.vertices.map(v=>[79+43*v.x,57-43*v.z]);
        const mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2];
        const center=[79,57],vertex=base[0],edge=mid(vertex,base[1]);
        return {base:points(base),center,vertex,edge,first:base[0],second:base[1],
            perimeterLabel:edge.map((v,i)=>center[i]+1.29*(v-center[i])),
            baseLabels:{l:[edge[0],edge[1]-5],r:[edge[0]-9,mid(edge,center)[1]],R:[mid(vertex,center)[0]+5,mid(vertex,center)[1]+2]}};
    }
    function diagrams(m,profile){
        const mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2];
        const scale=Math.min(47/m.R,68/m.h);
        const footprint=profile.vertices.map(v=>[75+scale*m.R*(v.x+v.z*.25),91+scale*m.R*v.z*.44]);
        const top=[75,91-m.h*scale],floor=[75,91];
        const end=footprint[0],side=mid(end,footprint[1]);
        const wire=footprint.map(p=>'M '+top.join(' ')+' L '+p.join(' ')).join(' ');
        function section(width){
            const s=Math.min(54/m.h,64/width),top=[22,70-m.h*s],end=[22+width*s,70];
            return {shape:points([[22,70],top,end]),construction:[[22,70],top,end],top,end,h:[13,(top[1]+70)/2],base:[(22+end[0])/2,84],
                slope:[(22+end[0])/2+6,(top[1]+70)/2-2]};
        }
        return {...baseDiagram(profile),
            footprint:points(footprint),wire,top,floor,end,side,
            solidLabels:{h:[57,(top[1]+91)/2],a:[side[0]+18,(top[1]+side[1])/2+18],e:[mid(top,end)[0]+(end[0]>=top[0]?7:-9),mid(top,end)[1]-4]},
            apothem:section(m.r),spigolo:section(m.R)};
    }
    function prismDiagrams(m,profile){
        const scale=Math.min(41/m.R,63/m.h);
        const bottom=profile.vertices.map(v=>[77+scale*m.R*(v.x+v.z*.3),91+scale*m.R*v.z*.4]);
        const top=bottom.map(p=>[p[0],p[1]-m.h*scale]);
        const wires=bottom.map((p,i)=>'M '+p.join(' ')+' L '+top[i].join(' ')).join(' ');
        const a=bottom[0],b=bottom[1],c=top[1];
        const k=Math.min(64/m.l,55/m.h),w=m.l*k,h=m.h*k;
        const diagram=baseDiagram(profile);
        const offset=(p,sign)=>{
            const dx=p[0]-diagram.center[0],dy=p[1]-diagram.center[1],length=Math.hypot(dx,dy);
            return [(p[0]+diagram.center[0])/2+sign*dy/length*9,
                (p[1]+diagram.center[1])/2-sign*dx/length*9+3];
        };
        diagram.baseLabels.R=offset(diagram.vertex,1);
        diagram.baseLabels.r=offset(diagram.edge,-1);
        const front=bottom.flatMap((p,i)=>{
            const j=(i+1)%bottom.length;
            return bottom[j][0]>p[0]?[points([p,bottom[j],top[j],top[i]])]:[];
        });
        return {...diagram,bottom:points(bottom),upper:points(top),front,wires,diagonal:[a,c],
            netX:bottom.map((_,i)=>12+i*132/bottom.length),
            height:[[31,91],[31,91-m.h*scale]],heightLabel:[23,94-m.h*scale/2],
            diagonalLabel:[(a[0]+c[0])/2+8,(a[1]+c[1])/2-4],
            face:{points:points([[21,72],[21+w,72],[21+w,72-h],[21,72-h]]),
                construction:[[21+w,72],[21,72],[21+w,72-h]],
                diagonal:[[21,72],[21+w,72-h]],heightLabel:[29+w,75-h/2],sideLabel:[21+w/2,87],
                diagonalLabel:[27+w/2,68-h/2]}};
    }
    function measureCircular(p,axes,nativeCone){
        const segments=Math.floor(p.radialSegments)||8;
        const theta=p.thetaLength??2*Math.PI;
        if(p.openEnded||!Number.isFinite(theta)||Math.abs(theta-2*Math.PI)>precision||segments<3)return {state:'section'};
        const top=nativeCone?0:p.radiusTop,bottom=nativeCone?p.radius:p.radiusBottom;
        if(![top,bottom].every(v=>Number.isFinite(v)&&v>=0)||Math.max(top,bottom)===0)return {state:'deformed'};
        if(top!==bottom&&Math.min(top,bottom)>0)return {state:'tapered'};
        const scale=rightScale(axes);
        if(!scale||!Number.isFinite(p.height)||p.height<=0)return {state:'deformed'};
        const [sx,sy,sz]=scale;
        if(Math.abs(sx-sz)>precision*Math.max(sx,sz))return {state:'deformed'};
        const cone=top!==bottom, R=Math.max(top,bottom)*(sx+sz)/2,h=p.height*sy;
        const D=2*R,C=2*Math.PI*R,B=Math.PI*R*R,g=Math.hypot(R,h);
        const L=cone?Math.PI*R*g:C*h,S=L+(cone?B:2*B),V=B*h/(cone?3:1);
        const angle=2*Math.PI/segments,ratio=Math.sin(angle)/angle;
        const polygonP=D*segments*Math.sin(angle/2),polygonB=B*ratio;
        return {state:'regular',cone,inverted:cone&&bottom===0,R,D,C,B,h,g,L,S,V,segments,
            polygonP,polygonB,meshV:polygonB*h/(cone?3:1),meshDifference:(1-ratio)*100,thetaStart:p.thetaStart??0};
    }
    function circularRadius(mode,value){
        if(mode==='D')return value/2;
        if(mode==='C')return value/(2*Math.PI);
        if(mode==='B')return Math.sqrt(value/Math.PI);
        return value;
    }
    function circularDiagram(m){
        const scale=Math.min(40/m.R,65/m.h);
        const radius=m.R*scale,dy=radius*.24, height=m.h*scale;
        const bottom=67+(height+dy)/2,top=bottom-height;
        const base=m.inverted?top:bottom,apex=m.inverted?bottom:top;
        const x=80,x1=x-radius,x2=x+radius;
        const arc=' A '+radius+' '+dy+' 0 0 0 ';
        const body=m.cone?'M '+x+' '+apex+' L '+x1+' '+base+arc+x2+' '+base+' Z':
            'M '+x1+' '+top+' V '+bottom+arc+x2+' '+bottom+' V '+top+' Z';
        const k=Math.min(61/m.h,68/m.R),w=m.R*k,h=m.h*k;
        const polygon=Array.from({length:m.segments},(_,i)=>{
            const theta=m.thetaStart+i*2*Math.PI/m.segments;
            return [62+42*Math.sin(theta),53-42*Math.cos(theta)];
        });
        return {meshPolygon:points(polygon),radius,dy,bottom,top,base,apex,body,x1,x2,heightX:Math.max(13,x1-13),heightY:(top+bottom)/2,
            slopeLabel:[(x+x2)/2+8,(base+apex)/2],section:points([[26,78],[26,78-h],[26+w,78]]),
            sectionX:26+w,sectionY:78-h,net:circularNet(m)};
    }
    function circularNet(m){
        // Fit the whole drawing to a 156 × 144 view box, with a small visual gap.
        // The gap is layout spacing; all geometric dimensions use one scale.
        const gap=5,centerX=78;
        if(!m.cone){
            const scale=Math.min(132/m.C,116/(m.h+4*m.R));
            const w=m.C*scale,h=m.h*scale,r=m.R*scale;
            const top=(144-h-4*r-2*gap)/2;
            return {r,x:centerX-w/2,y:top+2*r+gap,w,h,upper:top+r,lower:top+3*r+2*gap+h,
                thin:Math.min(h,2*r)<1};
        }

        const angle=2*Math.PI*m.R/m.g,from=-Math.PI/2-angle/2,to=from+angle;
        const at=theta=>[Math.cos(theta),Math.sin(theta)];
        const first=at(from),last=at(to);
        // Cardinal points inside the sector give its exact bounding box.
        const extremes=[[0,0],first,last,...[-Math.PI*1.5,-Math.PI,-Math.PI/2,0,Math.PI/2]
            .filter(theta=>theta>=from&&theta<=to).map(at)];
        const minX=Math.min(...extremes.map(p=>p[0])),maxX=Math.max(...extremes.map(p=>p[0]));
        const minY=Math.min(...extremes.map(p=>p[1])),maxY=Math.max(...extremes.map(p=>p[1]));
        const w=(maxX-minX)*m.g,h=(maxY-minY)*m.g;
        const scale=Math.min(132/Math.max(w,2*m.R),121/(h+2*m.R));
        const g=m.g*scale,r=m.R*scale;
        const top=(144-h*scale-2*r-gap)/2;
        const x=centerX-(minX+maxX)*g/2,y=top-minY*g;
        const point=p=>[x+p[0]*g,y+p[1]*g].join(' ');
        // Two arcs also work when the sector fills a circle at display precision.
        const arc=' A '+g+' '+g+' 0 0 1 ';
        const sector='M '+x+' '+y+' L '+point(first)+arc+point(at(-Math.PI/2))+arc+point(last)+' Z';
        return {r,g,sector,baseY:top+h*scale+gap+r,angleDegrees:angle*180/Math.PI,
            thin:Math.min(w*scale,2*r)<1};
    }
    const api={measure,dimensions,pyramidBaseDraft,diagrams,measurePrism,prismProfile,prismDiagrams,radius,polygonDimension,measureCircular,circularRadius,circularDiagram,circularNet,rightScale};
    if(typeof module==='object'&&module.exports)module.exports=api;
    else root.ScholastiCADPyramidLesson=api;
})(typeof globalThis==='undefined'?globalThis:this);
