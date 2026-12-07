(function(root){
    'use strict';
    function measure(p,axes,modified){
        if(modified)return {state:'modified'};
        const {phiStart=0,phiLength=2*Math.PI,thetaStart=0,thetaLength=Math.PI}=p;
        if(!Number.isFinite(phiStart)||Math.abs(phiLength-2*Math.PI)>1e-10||
            Math.abs(thetaStart)>1e-10||Math.abs(thetaLength-Math.PI)>1e-10||
            ![phiLength,thetaStart,thetaLength].every(Number.isFinite))return {state:'partial'};
        const scales=axes.map(axis=>Math.hypot(...axis));
        const [a,b,c]=scales.map(scale=>scale*(p.radius||1));
        if(![a,b,c].every(value=>Number.isFinite(value)&&value>0))return {state:'deformed'};
        for(const [i,j] of [[0,1],[0,2],[1,2]]){
            const dot=axes[i].reduce((sum,value,k)=>sum+value*axes[j][k],0);
            if(Math.abs(dot)>1e-8*scales[i]*scales[j])return {state:'deformed'};
        }
        if(Math.max(a,b,c)-Math.min(a,b,c)>1e-8*Math.max(a,b,c))
            return {state:'ellipsoid',a,b,c,V:4*Math.PI*a*b*c/3};
        const columns=Math.max(3,Math.floor(p.widthSegments)||8);
        const rows=Math.max(2,Math.floor(p.heightSegments)||6);
        const V=4*Math.PI*a**3/3;
        // Each horizontal band is a frustum of similar regular polygons.
        const ratio=volumeRatio(columns,rows);
        return {state:'sphere',r:a,d:2*a,C:2*Math.PI*a,S:4*Math.PI*a*a,V,
            meshV:V*ratio,meshDifference:100*(1-ratio),sectionHeight:a/2,sectionRadius:a*Math.sqrt(3)/2,columns,rows,phiStart};
    }
    function volumeRatio(n,m){
        const sector=2*Math.PI/n;
        return Math.sin(sector)/sector*(1+Math.cos(Math.PI/m))/2;
    }

    const toRadius={r:v=>v,d:v=>v/2,C:v=>v/(2*Math.PI),S:v=>Math.sqrt(v/(4*Math.PI)),V:v=>Math.cbrt(3*v/(4*Math.PI))};
    function radius(mode,value){
        return value>0?toRadius[mode]?.(value):NaN;
    }

    // Orthographic front projection of the generator's triangle grid.
    function grid({columns,rows,phiStart}){
        if(columns>100||rows>100)return '';
        const points=Array.from({length:rows+1},(_,j)=>Array.from({length:columns+1},(_,i)=>{
            const theta=j*Math.PI/rows, phi=phiStart+i*2*Math.PI/columns;
            return [78-46*Math.cos(phi)*Math.sin(theta),57-46*Math.cos(theta),Math.sin(phi)*Math.sin(theta)];
        }));
        const strokes=[];
        function line(a,b){
            if(a[2]+b[2]<-1e-10)return;
            strokes.push('M'+a[0].toFixed(2)+','+a[1].toFixed(2)+'L'+b[0].toFixed(2)+','+b[1].toFixed(2));
        }
        for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
            const a=points[j][i], b=points[j][i+1], c=points[j+1][i], d=points[j+1][i+1];
            line(a,c);
            if(j>0)line(a,b);
            if(j>0&&j<rows-1)line(a,d);
        }
        return strokes.join('');
    }
    const api={measure,radius,grid,volumeRatio};
    if(typeof module==='object'&&module.exports)module.exports=api;
    else root.ScholastiCADSphereLesson=api;
})(typeof window==='object'?window:globalThis);
