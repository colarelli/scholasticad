'use strict';

function prepareRaster({rgba,width,height}, {texture=0,filter='bilateral',strength=35} = {}) {
    if (!texture) return rgba;
    const passes = Math.max(1,Math.min(4,Math.round(texture)));
    const output = new Uint8ClampedArray(rgba.length);
    const intermediate = new Uint8ClampedArray(rgba.length);
    const sigma = Math.max(5,Math.min(100,Number(strength) || 35));
    const radius = Math.max(1,Math.min(10,Math.round(passes * Math.max(width,height)/512)));
    const range = Float32Array.from({length:195076},(_,i)=>Math.exp(-i/(2*sigma*sigma)));
    const space = Float32Array.from({length:radius+1},(_,i)=>Math.exp(-i*i/(2*Math.max(1,radius*.7)**2)));
    function bilateral(source,target,horizontal) {
        for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
            const i=(y*width+x)*4;
            target[i+3]=source[i+3];
            if(!source[i+3])continue;
            const before=Math.min(radius,horizontal?x:y);
            const after=Math.min(radius,horizontal?width-1-x:height-1-y);
            const stride=horizontal?4:width*4;
            let red=0,green=0,blue=0,sum=0;
            for(let step=-before;step<=after;step++) {
                const j=i+step*stride;
                const dr=source[j]-source[i],dg=source[j+1]-source[i+1],db=source[j+2]-source[i+2];
                const weight=space[Math.abs(step)]*range[dr*dr+dg*dg+db*db]*source[j+3];
                red+=weight*source[j];green+=weight*source[j+1];blue+=weight*source[j+2];sum+=weight;
            }
            target[i]=red/sum;target[i+1]=green/sum;target[i+2]=blue/sum;
        }
    }
    if (filter!=='median') {
        bilateral(rgba,intermediate,true);
        bilateral(intermediate,output,false);
        return output;
    }
    // Median of visible samples in a small neighbourhood. Keep the alpha of the centre.
    const samples=new Float64Array(9);
    let source=rgba;
    for(let pass=0;pass<passes;pass++) {
        const target=pass%2===0?output:intermediate;
        for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
            const i=(y*width+x)*4;
            target[i+3]=source[i+3];
            if(!source[i+3])continue;
            for(let channel=0;channel<3;channel++) {
                let count=0;
                for(let dy=Math.max(-1,-y);dy<=Math.min(1,height-1-y);dy++)
                    for(let dx=Math.max(-1,-x);dx<=Math.min(1,width-1-x);dx++) {
                        const j=i+(dy*width+dx)*4;
                        if(source[j+3])samples[count++]=source[j+channel];
                    }
                const window=samples.subarray(0,count);
                window.sort();
                target[i+channel]=window[count>>1];
            }
        }
        source=target;
    }
    return source;
}
