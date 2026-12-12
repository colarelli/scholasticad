(function(root){
    'use strict';
    function parse(text){
        const normalized=typeof text==='string'?text.trim():'';
        return /^[+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(normalized)
            ? Number(normalized.replace(',','.')) : NaN;
    }

    function evaluate(text,initial,parse,resolve){
        text=(text||'').trim();
        if(text===initial)return {state:'current'};
        if(/^[+-]?[.,]?$|^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)[eE][+-]?$/.test(text)){
            return {state:'incomplete'};
        }
        // Classify negative numbers without accepting them in the shared parser.
        const negative=text.startsWith('-');
        const value=parse(negative?text.slice(1):text);
        if(!Number.isFinite(value)||(negative&&!/^-[\d.,]/.test(text)))return {state:'format'};
        if(negative||value<=0)return {state:'domain'};
        return {...resolve(value),value};
    }

    function length(result,min,max){
        if(result<min)return {state:'below',result,limit:min};
        if(result>max)return {state:'above',result:Number.isFinite(result)?result:undefined,limit:max};
        if(!Number.isFinite(result))return {state:'format'};
        return {state:'ready',result};
    }

    function invalid(draft){
        return ['format','domain','below','above'].includes(draft?.state);
    }

    const api={parse,evaluate,length,invalid};
    if(typeof module==='object'&&module.exports)module.exports=api;
    else root.ScholastiCADLessonDimensionDraft=api;
})(typeof window==='object'?window:globalThis);
