(function(root){
    'use strict';
    const lengths = ['width', 'depth', 'height'];
    function measure(parameters, axes, modified, rounded){
        if (modified) return {state:'modified'};
        const scales = axes.map(axis => Math.hypot(...axis));
        const [a,b,h] = lengths.map((name,i) => parameters[name] * scales[[0,2,1][i]]);
        if (![a,b,h].every(value => Number.isFinite(value) && value > 0)) return {state:'deformed'};
        for (const [i,j] of [[0,1],[0,2],[1,2]]) {
            const dot = axes[i].reduce((sum,value,k) => sum + value * axes[j][k],0);
            if (Math.abs(dot) > 1e-8 * scales[i] * scales[j]) return {state:'deformed'};
        }
        const cube = Math.max(a,b,h) - Math.min(a,b,h) <= Math.max(a,b,h) * 1e-8;
        const B = a*b, L = 2*(a+b)*h;
        return {state:rounded?'ideal':'regular',cube,a,b,h,l:a,B,L,S:2*B+L,V:B*h,
            d:Math.hypot(a,b),D:Math.hypot(a,b,h),dh:Math.hypot(a,h),bh:Math.hypot(b,h)};
    }

    const toEdge = {l:v=>v,d:v=>v/Math.SQRT2,D:v=>v/Math.sqrt(3),B:Math.sqrt,S:v=>Math.sqrt(v/6),V:Math.cbrt};
    function edge(mode,value){
        return value > 0 ? toEdge[mode]?.(value) : NaN;
    }

    function evaluateDraft(mode,text,initial,parse,settings){
        text=text.trim();
        if(text===initial)return {state:'current'};
        if(/^[+-]?[.,]?$|^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)[eE][+-]?$/.test(text)){
            return {state:'incomplete'};
        }
        // Recognize negative numbers for feedback while retaining the CAD parser's grammar.
        const negative=text.startsWith('-');
        const value=parse(negative?text.slice(1):text);
        if(!Number.isFinite(value)||(negative&&!/^-[\d.,]/.test(text)))return {state:'format'};
        if(negative||value<=0)return {state:'domain'};
        const side=edge(mode,value);
        const min=0.1, max=Math.min(settings.gridSize.w,settings.gridSize.h,settings.maxPlaneHeight);
        if(side<min)return {state:'below',value,side,limit:min};
        if(side>max)return {state:'above',value,side,limit:max};
        return {state:'ready',value,side};
    }

    function diagram({a,b,h}){
        const scale = Math.min(115/(a+.65*b),82/(h+.48*b));
        const x=a*scale, y=h*scale, dx=.65*b*scale, dy=.48*b*scale;
        const left=(156-x-dx)/2, bottom=(116+y+dy)/2;
        const point=(i,j,k)=>[left+i*x+j*dx,bottom-j*dy-k*y];
        const p=point(0,0,0), q=point(1,0,0), r=point(1,1,0), s=point(0,1,0);
        const t=point(0,0,1), u=point(1,0,1), v=point(1,1,1), w=point(0,1,1);
        const path=(...points)=>'M'+points.join('L');
        const label=(first,second,dx,dy)=>[(first[0]+second[0])/2+dx,(first[1]+second[1])/2+dy];
        return {outline:path(p,q,r,v,w,t,p)+' '+path(t,u,v)+' '+path(q,u),
            hidden:path(p,s,r)+' '+path(s,w), base:path(p,r), diagonal:path(p,v), rise:path(r,v),
            constructionBase:[q,p,r],constructionSpace:[r,p,v],
            constructionBaseLabels:[label(q,p,0,13),label(q,r,10,5),label(p,r,-2,-6)],
            constructionSpaceLabels:[label(r,p,-2,10),label(r,v,9,0),label(p,v,-9,-6)],
            references:{l:path(p,q),a:path(p,q),b:path(q,r),h:path(r,v),d:path(p,r),D:path(p,v),
                dh:path(s,v),bh:path(q,v)},
            labels:[{x:(p[0]+q[0])/2,y:p[1]+12,symbol:'a'},{x:(q[0]+r[0])/2+8,y:(q[1]+r[1])/2+7,symbol:'b'},
                {x:v[0]+9,y:(v[1]+r[1])/2,symbol:'h'}]};
    }

    function net({a,b,h}){
        const scale=Math.min(132/(2*(a+b)),88/(2*b+h));
        const x=a*scale, y=b*scale, z=h*scale;
        const left=(156-2*(x+y))/2, top=(108-2*y-z)/2;
        return [
            [left,top,x,y,0], [left,top+y+z,x,y,0],
            [left,top+y,x,z,1], [left+x+y,top+y,x,z,1],
            [left+x,top+y,y,z,2], [left+2*x+y,top+y,y,z,2]
        ];
    }
    const api={measure,edge,evaluateDraft,diagram,net};
    if(typeof module==='object' && module.exports) module.exports=api;
    else root.ScholastiCADBoxLesson=api;
})(typeof window==='object'?window:globalThis);
