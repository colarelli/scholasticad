/* Pure measurements and dimension conversions for the Set Square inspector. */
(function(root){
    'use strict';
    function measure(recipe, dimensions){
        if(!recipe || (recipe.setSquareProfileVersion!==undefined && !dimensions.hasOuterProfile(recipe)) || !Number.isFinite(recipe.legA) || !Number.isFinite(recipe.legB))return null;
        const [a,b]=dimensions.outerLegs(recipe);
        if(a<=0 || b<=0)return null;
        const angle=Math.atan2(b,a)*180/Math.PI;
        const outerContract=dimensions.hasOuterProfile(recipe);
        const scale=Math.min(114/a,94/b);
        const width=a*scale, height=b*scale;
        const left=(172-width)/2, right=left+width;
        const base=(134+height)/2, top=base-height;
        const diagram={left,right,base,top,midX:(left+right)/2,midY:(base+top)/2};
        const relation=outerContract && recipe.type!=='custom'?recipe.type:null;
        return {a,b,diagram,relation,hypotenuse:Math.hypot(a,b),angle,otherAngle:90-angle,
            area:a*b/2,outerContract};
    }

    function hypotenuseFactor(type){
        const ratio=type==='30-60-90'?1/Math.sqrt(3):type==='60-30-90'?Math.sqrt(3):1;
        return Math.hypot(1,ratio);
    }

    function hypotenuseDraft(c,recipe,dimensions,limits=dimensions.editorLegLimits(recipe,'legA')){
        const factor=hypotenuseFactor(recipe.type);
        const parameters=dimensions.parameters({...recipe,legA:c/factor});
        const {legA:a,legB:b}=parameters;
        const [min,max]=limits;
        if(c<min*factor)return {state:'below',a,b,limit:min};
        if(c>max*factor)return {state:'above',a,b,limit:max};
        const reason=dimensions.validate(parameters);
        return {state:reason?'construction':'ready',a,b,reason};
    }

    const api={measure,hypotenuseFactor,hypotenuseDraft};
    if(typeof module==='object' && module.exports)module.exports=api;
    else root.ScholastiCADSetSquareReference=api;
})(typeof globalThis==='undefined'?globalThis:this);
