/* Nominal CSG construction in the existing beta build worker. */
(function(root){
'use strict';
function oriented(points,ccw){
    const ring=points.map(p=>[p.x,p.y]);
    if(ring.length>1&&ring[0].every((x,i)=>x===ring.at(-1)[i]))ring.pop();
    const a=ring.reduce((s,p,i)=>{const q=ring[(i+1)%ring.length];return s+p[0]*q[1]-q[0]*p[1];},0);
    return (a>0)===ccw?ring:ring.reverse();
}
function containsFootprint(contour,points){
    return points.every(([x,y])=>contour.every(([a,b],i)=>{
        const [c,d]=contour[(i+1)%contour.length];
        return (c-a)*(y-b)-(d-b)*(x-a)>=0;
    }));
}
function lettering(p,A,B,font){
    const shapes=[];
    const sides=p.markSide==='A+B'?['legA','legB']:[p.markSide];
    const offset=p.negativeMarks?Math.max(10,9+Math.max(.08,.2*p.tickWidth)):8;
    for(const side of sides){
        const a=side==='legA',along=a?A:B,across=a?B:A;
        for(let i=1;i<=Math.floor((along-10)/10);i++){
            const center=5+10*i;
            if(across*(1-center/along)-1<offset+4.5)continue;
            const glyph=font.generateShapes(String(i),3.5).map(s=>s.extractPoints(3));
            const pts=glyph.flatMap(g=>g.shape);
            const box=new THREE.Box2().setFromPoints(pts), mid=box.getCenter(new THREE.Vector2());
            const f=point=>{
                const u=point.x-mid.x,v=point.y-(p.negativeMarks?mid.y:box.min.y);
                return a?{x:center+u,y:offset+v}:{x:offset+(p.negativeMarks?-v:box.max.y-box.min.y-v),y:center+u};
            };
            for(const g of glyph)shapes.push({side,text:String(i),profiles:[oriented(g.shape.map(f),true),...g.holes.map(h=>oriented(h.map(f),false))]});
        }
    }
    return shapes;
}

function build(M,p,font){
    const started=performance.now();

    const [A,B]=root.ScholastiCADSetSquareCSG.outerLegs(p);
    const K=M.Manifold,T=p.thickness;
    const d=Math.max(2,Math.min(p.chamferDepth,Math.min(A,B)/4));
    const wall=Math.max(.05,Math.min(p.baseWall,T-.05));
    const chamfer=p.enableChamfer&&p.baseWall<T;
    const raisedChamfer=chamfer&&!p.negativeMarks;
    const tickRelief=.35, numeralRelief=.25;
    const floor=chamfer?wall:T-p.markDepth;
    const top=T;
    const sides=p.markSide==='A+B'?['legA','legB']:[p.markSide];
    const handles=new Set();
    const keep=x=>(handles.add(x),x);
    const make=(poly,length)=>keep(K.extrude([poly],length));
    const shift=(body,vec)=>keep(body.translate(vec));
    const operation=(name,list)=>keep(K[name](list));
    const profiles=[oriented(buildTriangleShape(A,B,p.roundCorners).extractPoints(12).shape,true)];
    const stockCandidate=!p.negativeMarks&&!p.withWindow&&!chamfer&&p.roundCorners>0;
    let stockSupported=stockCandidate;
    const b=p.border,h=Math.hypot(A,B), X=A-b*(A+h)/B,Y=B-b*(B+h)/A;
    if(p.withWindow&&X>b+2&&Y>b+2)profiles.push([[b,b],[b,Y],[X,b]]);
    try {
        let body=stockCandidate||raisedChamfer?null:keep(K.extrude(profiles,top));
        let bevelCutters=[];
        if(chamfer){
            const poly=[[-1,wall], [0,wall], [d,T], [d,T+1], [-1,T+1]];
            const wedge=make(poly,A+B+2);
            const transform=side=>side==='legA'
                ? [0,1,0,0, 0,0,1,0, 1,0,0,0, -1,0,0,1]
                : [1,0,0,0, 0,0,1,0, 0,-1,0,0, 0,A+B+1,0,1];
            bevelCutters=sides.map(side=>keep(wedge.transform(transform(side))));
        }
        const cutters=[];
        for(const side of sides){
            const along=side==='legA'?A:B, across=side==='legA'?B:A;
            const n=Math.floor(along-10+(root.ScholastiCADSetSquareCSG.hasOuterProfile(p)?1e-9:0)),width=p.tickWidth;
            for(let i=0;i<=n;i++){

                const center=5+i,start=center-width/2;
                const limit=across*(1-(center+(p.negativeMarks?width/2:0))/along)-1;
                let len=Math.min(i===0||i===n?3+p.mmTickExtra:i%10===0?7:i%5===0?5:3+p.mmTickExtra,limit);
                if(chamfer&&side==='legA')len*=Math.min(1,limit/(3*p.chamferDepth));
                if(len<=.2)continue;
                const sideA=side==='legA';
                if(stockSupported){
                    const end=start+width;
                    const corners=sideA?[[start,0],[end,0],[end,len],[start,len]]:
                        [[0,start],[0,end],[len,end],[len,start]];
                    stockSupported=containsFootprint(profiles[0],corners);
                }
                const low=p.negativeMarks?floor:raisedChamfer?0:T-.05;
                const high=p.negativeMarks?T+1:T+tickRelief;
                const edge=p.negativeMarks?-1:0;
                const dims=sideA?[width,len-edge,high-low]:[len-edge,width,high-low];
                cutters.push(shift(keep(K.cube(dims)),sideA?[start,edge,low]:[edge,start,low]));

            }
        }
        const glyphs=p.showNumbers?lettering(p,A,B,font):[];
        if(stockSupported)stockSupported=glyphs.every(g=>containsFootprint(profiles[0],g.profiles[0]));
        const glyphHeight=p.negativeMarks?T+1-floor:raisedChamfer?T+numeralRelief:.3;
        const glyphBase=p.negativeMarks?floor:raisedChamfer?0:T-.05;
        const glyphBodies=glyphs.map(g=>shift(keep(K.extrude(g.profiles,glyphHeight)),[0,0,glyphBase]));
        if(raisedChamfer){
            // At each point the plate ceiling is the lowest of the flat top
            // and the selected ramps. Carve successive ceilings, masking
            // only the footprints entitled to keep the corresponding relief.
            const above=height=>operation('union',[
                ...bevelCutters.map(cutter=>shift(cutter,[0,0,height])),
                shift(keep(K.cube([A,B,1])),[0,0,T+height])
            ]);
            const stock=keep(K.extrude(profiles,T+tickRelief));
            const cuts=[above(tickRelief)];
            const bare=above(0);
            const protectedFootprints=[];
            if(cutters.length){
                const tickColumns=operation('union',cutters);
                protectedFootprints.push(tickColumns);
                cuts.push(operation('difference',[above(numeralRelief),tickColumns]));
            }else{
                cuts.push(above(numeralRelief));
            }
            if(glyphBodies.length)protectedFootprints.push(operation('union',glyphBodies));
            cuts.push(protectedFootprints.length?operation('difference',[bare,...protectedFootprints]):bare);
            body=operation('difference',[stock,...cuts]);
        }else if(!p.negativeMarks){
            // When all relief footprints lie inside the outline, trimming the
            // stock last preserves their material and avoids coplanar splits
            // along the rounded body's straight edges during relief union.
            if(stockCandidate)body=stockSupported?keep(K.cube([A,B,T])):keep(K.extrude(profiles,top));
            if(cutters.length)body=operation('union',[body,operation('union',cutters)]);
            if(glyphBodies.length)body=operation('union',[body,operation('union',glyphBodies)]);
            if(stockSupported)body=operation('intersection',[body,keep(K.extrude(profiles,T+tickRelief))]);
        }else{
            cutters.push(...glyphBodies);
            if(cutters.length)body=operation('difference',[body,...cutters]);
            // Trim the engraved body last. Both operations remove the same sets,
            // and cutting the ramp last avoids subdividing it at every engraving.
            if(bevelCutters.length)body=operation('difference',[body,...bevelCutters]);
        }
        const status=body.status().value;
        if(status!==0||body.isEmpty())throw Error("SETSQUARE_CSG_KERNEL_REJECTED");
        const mesh=body.getMesh(), positions=[];
        for(let i=0;i<mesh.vertProperties.length;i+=mesh.numProp){
            const [x,z,y]=mesh.vertProperties.slice(i,i+3);
            positions.push(x-A/2,y-T/2,B/2-z);
        }
        const constructionMs=performance.now()-started;
        const result=validate(positions,mesh.triVerts,p);
        result.profile.constructionMs=constructionMs;
        return result;
    }finally{for(const body of [...handles].reverse())body.delete();}
}


// The kernel only keeps its faces valid within a tolerance of a few micrometres.
// Between nearly aligned vertices it can return a level face without area, or
// folded back over its neighbour, which the exact gate rightly refuses. Carry
// the vertex facing the longest side across it, exchanging the diagonal of the
// two faces, until both look the way their level does. No vertex moves and the
// material does not change; a fold that resists is still refused by the gate.
function unfoldLevelFaces(positions,indices){
    const at=(i,axis)=>positions[3*i+axis], key=(a,b)=>a+':'+b;
    const face=f=>[...indices.subarray(3*f,3*f+3)];
    const area=(a,b,c)=>(at(b,2)-at(a,2))*(at(c,0)-at(a,0))-(at(b,0)-at(a,0))*(at(c,2)-at(a,2));
    const length=(a,b)=>Math.hypot(at(b,0)-at(a,0),at(b,2)-at(a,2));
    const faces=[...Array(indices.length/3).keys()], facing=new Map();
    const level=faces.filter(f=>{const [a,b,c]=face(f);return at(a,1)===at(b,1)&&at(b,1)===at(c,1);});
    for(const f of level){
        const [a,b,c]=face(f);
        facing.set(at(a,1),(facing.get(at(a,1))||0)+area(a,b,c));
    }
    const folded=(a,b,c)=>area(a,b,c)*facing.get(at(a,1))<=0;
    let pending=level.filter(f=>folded(...face(f)));
    if(!pending.length)return;
    const owner=new Map();
    const claim=(f,v)=>{indices.set(v,3*f);v.forEach((a,k)=>owner.set(key(a,v[(k+1)%3]),f));};
    for(const f of faces)claim(f,face(f));
    for(let pass=0;pending.length&&pass<8;pass++){
        for(let f of pending){
            let [a,b,c]=face(f);
            if(!folded(a,b,c))continue;
            while(length(a,b)<Math.max(length(b,c),length(c,a)))[a,b,c]=[b,c,a];
            for(let step=0;step<64;step++){
                const g=owner.get(key(b,a)), d=face(g).find(i=>i!==a&&i!==b);
                if(at(d,1)!==at(c,1)||owner.has(key(c,d))||owner.has(key(d,c)))break;
                owner.delete(key(a,b));
                owner.delete(key(b,a));
                claim(f,[c,a,d]);
                claim(g,[d,b,c]);
                if(folded(c,a,d))b=d;
                else if(folded(d,b,c)){a=d;f=g;}
                else break;
            }
        }
        pending=level.filter(f=>folded(...face(f)));
    }
}

function validate(raw,triangles,parameters){
    const started=performance.now();
    const positions=new Float32Array(raw), indices=new Uint32Array(triangles);
    unfoldLevelFaces(positions,indices);
    const edges=new Map();
    for(let i=0;i<indices.length;i+=3){
        for(let j=0;j<3;j++){
            const a=indices[i+j], b=indices[i+(j+1)%3];
            const key=Math.min(a,b)+':'+Math.max(a,b);
            const edge=edges.get(key)||[0,0];
            edge[0]++;
            edge[1]+=a<b?1:-1;
            edges.set(key,edge);
        }
    }
    for(const [count,winding] of edges.values()){
        if(count!==2||winding!==0)throw Error('SETSQUARE_CSG_SOURCE_TOPOLOGY');
    }
    const gate=root.BooleanOutputSafetyGate.inspect({positions,triVerts:indices});
    if(gate.outcome!=='NO_DEFINITE_DEFECT_FOUND')throw Error('SETSQUARE_CSG_SOURCE_'+(gate.reason||gate.outcome));
    return {positions,indices,parameters,profile:{generator:'csg-v1',faces:indices.length/3,validationMs:performance.now()-started,geometricGateMs:gate.totalMs}};
}
root.buildSetSquareCSG=build;
})(self);
