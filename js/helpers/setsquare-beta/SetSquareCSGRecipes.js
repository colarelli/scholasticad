/* Geometric admission shared by the V2 client and the Set Square build worker. */
(function(root){
    'use strict';
    const defaults=Object.freeze({
        legA:100,legB:100,thickness:3,type:'isosceles',withWindow:true,showNumbers:false,
        negativeMarks:true,border:15,tickWidth:.4,markDepth:.6,markSide:'A+B',
        roundCorners:0,mmTickExtra:0,enableChamfer:false,chamferDepth:3,baseWall:1
    });
    const bounds=Object.freeze({
        legA:[30,150],legB:[30,150],thickness:[1,10],border:[5,30],
        tickWidth:[.2,.6],markDepth:[.4,1.5],roundCorners:[0,4],mmTickExtra:[0,2],
        chamferDepth:[2,5],baseWall:[.1,1]
    });
    const profileVersion=1;
    const margin=5;
    const root3=Math.sqrt(3);
    function hasOuterProfile(p){return p?.setSquareProfileVersion===profileVersion;}
    function outerLegs(p){
        const extra=hasOuterProfile(p)?0:2*margin;
        return [p.legA+extra,p.legB+extra];
    }
    function legLimits(p,side){
        if(!hasOuterProfile(p)){
            if(side==='legA'&&p.type==='60-30-90')return [30,86.63];
            return bounds[side];
        }
        if(side==='legA'&&p.type==='30-60-90')return [40*root3,160];
        if(side==='legA'&&p.type==='60-30-90')return [40,160/root3];
        return [40,160];
    }
    function parameters(input={}){
        const p={...defaults};
        if(hasOuterProfile(input))p.legA=p.legB=110;
        for(const [key,fallback] of Object.entries(defaults)){
            const value=input[key];
            if(value===undefined)continue;
            p[key]=typeof fallback==='number'&&typeof value==='string'&&/^[+-]?\d+(?:[.,]\d+)?$/.test(value)
                ? Number(value.replace(',','.')):value;
        }
        if(input.setSquareProfileVersion!==undefined)p.setSquareProfileVersion=input.setSquareProfileVersion;
        if(p.type==='isosceles')p.legB=p.legA;
        else if(p.type==='30-60-90'||p.type==='60-30-90'){
            const derived=p.type==='30-60-90'?p.legA/root3:p.legA*root3;
            if(Number.isFinite(p.legA))p.legB=hasOuterProfile(p)?derived:
                Math.max(30,Math.round(p.legA*(p.type==='30-60-90'?1/root3:root3)*10)/10);
        }
        p.setSquareGenerator='csg-v1';
        // Absence is the persisted contract of the earlier pilot.
        if(input.setSquareCutterVersion===1)p.setSquareCutterVersion=1;
        return p;
    }
    function windowFits(p){
        const [a,b]=outerLegs(p),h=Math.hypot(a,b);
        return p.border<=(Math.min(a,b)-2*margin)/2-5 &&
            a-p.border*(a+h)/b>p.border+2 && b-p.border*(b+h)/a>p.border+2;
    }
    function editorLegLimits(input,side){
        const [min,max]=legLimits(input,side);
        if(!input.withWindow || !hasOuterProfile(input))return [min,max];
        const fits=value=>windowFits(parameters({...input,[side]:value}));
        // A too-small fixed leg or excessive border can make every value
        // unavailable. Keep the dimensional controls usable in that case.
        if(fits(min)||!fits(max))return [min,max];
        let lo=min,hi=max;
        for(let i=0;i<40;i++){
            const mid=(lo+hi)/2;
            if(fits(mid))hi=mid;
            else lo=mid;
        }
        return [Math.min(max,Math.ceil(hi*1000)/1000),max];
    }
    function validate(input){
        if(input?.setSquareGenerator!=='csg-v1')return 'GENERATOR';
        if(input.setSquareProfileVersion!==undefined&&!hasOuterProfile(input))return 'PROFILE_VERSION';
        const p=parameters(input);
        if(!['isosceles','custom','30-60-90','60-30-90'].includes(p.type)||
            !['legA','legB','A+B'].includes(p.markSide))return 'PARAMETER';
        for(const key of ['withWindow','showNumbers','negativeMarks','enableChamfer']){
            if(typeof p[key]!=='boolean')return 'PARAMETER';
        }
        for(const [key,range] of Object.entries(bounds)){
            const [lo,hi]=hasOuterProfile(p)&&(key==='legA'||key==='legB')?[40,160]:range;
            if(!Number.isFinite(p[key]))return 'PARAMETER';
            if(p[key]<lo-1e-9||p[key]>hi+1e-9)return 'PILOT_RANGE';
        }
        if(p.negativeMarks&&!p.enableChamfer&&p.markDepth>=p.thickness)return 'CUT_FLOOR';
        if(p.enableChamfer&&p.baseWall>=p.thickness)return 'CHAMFER_WALL';
        if(p.withWindow){
            if(!windowFits(p))return 'WINDOW';
            if(p.border<=p.roundCorners||p.enableChamfer&&p.border<=p.chamferDepth)return 'WINDOW_CLEARANCE';
            if(!p.negativeMarks&&p.border<(p.showNumbers?12:7))return 'RELIEF_CLEARANCE';
        }
        return null;
    }
    function creationParameters(input){
        return parameters({...input,
            setSquareProfileVersion: input?.setSquareGenerator==='csg-v1'?input.setSquareProfileVersion:profileVersion,
            setSquareCutterVersion:1});
    }
    const api={parameters,creationParameters,validate,outerLegs,editorLegLimits,hasOuterProfile,margin,
        admits:input=>validate(input)===null};
    if(typeof module==='object'&&module.exports)module.exports=api;
    else root.ScholastiCADSetSquareCSG=api;
})(typeof globalThis==='undefined'?this:globalThis);
