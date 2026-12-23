const labScript = new URL(document.currentScript.src);
function labAsset(file) {
    const url = new URL(file, labScript);
    url.search = labScript.search;
    return url;
}
window.addEventListener('pagehide', () => { disposeWorker(); releaseSAM09(); });

const CAP=12, fmt=x=>(+x).toLocaleString('it-IT',{maximumFractionDigits:2});
const names={flat:labSource("flat"),dome:labSource("domed"),volume:labSource("depth.shape"),line:labSource("engraved"),erase:labSource("flat.background"),smooth:labSource("smoothing"),boost:labSource("enhanced.marks"),repair:labSource("local.reconstruction"),plane:labSource("flatten.to.plane"),fillplane:labSource("fill.to.plane"),shadow:labSource("correct.shadow"),protect:labSource("protect.from.cleanup")};
let key='acanto',original=null,initial=null,sourceName='',W=0,H=0,tex=null,lum=null,graphicMap=null,signs=null,grainMap=null,globalNative=null,multiNative=null,raw=null,multi=null,depthKind='',state=[],selected=-1,mode='art',tool='select',sourceZoom=1,sourcePan=[0,0],sourceRect=null,history=[],raf=0,epoch=0,busy=false,worker=null,pending=null,job=0,attempts=[],duration=0,rectPoints=[],gesture=null,draft=null,draftOverlay=null,samPoints=[],samCandidates=[],samIndex=0,editIndex=-1,brush=0;
function status(s,error=false){labPresent($('aiStatus'),"textContent",s);$('aiStatus').classList.toggle('error',error)}
function prep(savedRaster){[W,H]=sizeFor(original.width,original.height,+val('resolution'));tex=savedRaster ?? readRaster(original,W,H);lum=Float32Array.from({length:W*H},(_,i)=>(.2126*tex[i*4]+.7152*tex[i*4+1]+.0722*tex[i*4+2])/255);let scale=Math.max(W,H)/384,small=boxMean(lum,W,H,Math.max(1,Math.round(scale))),medium=boxMean(lum,W,H,Math.max(2,Math.round(3*scale))),large=boxMean(lum,W,H,Math.max(4,Math.round(12*scale)));signs=signedNorm(Float32Array.from(lum,(_,i)=>small[i]-large[i]));grainMap=signedNorm(Float32Array.from(lum,(_,i)=>lum[i]-small[i]));graphicMap=norm(medium);raw=globalNative?Float32Array.from(resample(globalNative.data,globalNative.w,globalNative.h,W,H)):null;multi=multiNative?Float32Array.from(resample(multiNative.data,multiNative.w,multiNative.h,W,H)):null;state.forEach(cacheEl);}
function snapshot(){return {state:state.map(({name,form,height,detail,edge,dark,enabled,sourceMask,anchors,samPrompt})=>({name,form,height,detail,edge,dark,enabled,sourceMask,samPrompt:samPrompt?.map(p=>p.slice()),anchors:anchors?.map(p=>p.slice())})),selected,mode}}
const redoHistory = [];
function historyButtons(){
    $('undo').disabled = busy || !history.length;
    $('redo').disabled = busy || !redoHistory.length;
}
function resetHistory(){
    history.length = redoHistory.length = 0;
    historyButtons();
}
function push(previous = snapshot()){
    history.push(previous);
    if(history.length > 30) history.shift();
    redoHistory.length = 0;
    historyButtons();
}
function restore(from, to){
    if (busy || !from.length) return;
    to.push(snapshot());
    const previous = from.pop();
    state = previous.state;
    selected = previous.selected;
    mode = previous.mode;
    state.forEach(cacheEl);
    clearDraft();
    ui();
    drawSource();
    schedule();
}
function preset(p,renderNow=true){$('preset').value=p;let v={relief:[7,1,1.3,0,100,false,false],mural:[5,1,1.5,0,0,false,true],drawing:[2,0,3,0,100,false,true],architecture:[7,1,.7,0,100,false,false]}[p];if(p==='mural'&&key==='custom'&&!state.length)v[4]=100;['vol','local','graphic','grain','bg'].forEach((id,i)=>$(id).value=v[i]);$('invert').checked=v[5];$('darkSigns').checked=v[6];mode='art';if(p==='architecture')setCleaning07('architecture',false);else if(!renderNow)setCleaning07('original',false);if(renderNow){ui();schedule()}}
function resetSourceView(){scaleY=1;scaleZ=1;$('printAngle').value=0;sourceZoom=1;sourcePan=[0,0];view={az:-.25,el:1.11,zoom:1.12};}
function disposeWorker(){if(worker)worker.terminate();worker=null;if(pending){let p=pending;pending=null;p.reject(Error(labSource("interrupted.2")))}}
function stop(){epoch++;depthLoader.end();disposeWorker();releaseSAM09();if(activeClock09===lastTiming09.sam&&samRuns09.length){let r=samRuns09.at(-1);r.cancelled=true;r.elapsedMs=performance.now()-activeClock09.start}finishClock09(labSource("interrupted"));busy=false;setBusy(false);status(labSource("processing.stopped.the.previous.result.was"));}
function setBusy(on){busy=on;$('reference07').disabled=on;$('infer').disabled=on;$('stop').hidden=!on;$('progress').hidden=!on||depthLoader.active();$('samRun').disabled=on;$('finish').disabled=on;$('importDepth').disabled=on;for(let id of ['sample','upload','reset','fullPhoto','preset','backend','dtype','inputRes','samBackend09','resolution','undo','releaseSam09','newSAM09','refineSAM09','clearEls','deleteEl','editMask','multiscale','profile10','quickProfile10','previewRes10'])$(id).disabled=on;modelPanel.setRunning(on);document.querySelectorAll('[data-tool]').forEach(b=>b.disabled=on);historyButtons();$('newProject').disabled=on;if(!on){$('clearEls').disabled=!state.length;$('deleteEl').disabled=selected<0;$('editMask').disabled=selected<0;$('refineSAM09').disabled=selected<0;} }
async function load(k,src=null,name=''){if(original && labJournal.hasWork() && !confirm(labText('journal.replace'))){$('sample').value=key;return}
let token=++epoch;disposeWorker();releaseSAM09();if(busy){releaseSAM09();finishClock09(labSource("interrupted"))}setBusy(false);clearDraft();let d=DATA[k];$('saveSTL').disabled=true;$('saveMap').disabled=true;$('saveDepth').disabled=true;try{let [im,de]=await Promise.all([imageFrom(src||d.image),!src&&d.depth?imageFrom(d.depth):null]);if(token!==epoch)return;if(original)labJournal.replace([]);key=k;sourceName=name||d?.name||k;$('projectName').value='';initial=im;original=im;globalNative=de?{data:Float32Array.from({length:de.width*de.height},(_,i)=>0),w:de.width,h:de.height}:null;if(de){let a=readRaster(de,de.width,de.height);globalNative.data=Float32Array.from({length:de.width*de.height},(_,i)=>a[i*4]/255)}multiNative=null;depthKind=de?labSource("sample.map.from.screenshot"):'';attempts=[];duration=0;state=[];resetHistory();selected=-1;resetSourceView();preset(k==='tor'||k==='bank'?'mural':k==='facciata'?'architecture':'relief',false);$('reference07').hidden=k!=='facciata';$('sample').value=k;$('fullPhoto').hidden=!d?.full;tool='select';prep();if(!src&&d.elements?.length){state=d.elements.map(e=>{let p=e.p.map(([x,y])=>[x/d.w,y/d.h]);return {...e,edge:1.2,sourceMask:{w:W,h:H,data:polyMask(p)}}});state.forEach(cacheEl);selected=0}status('');ui();drawSource();schedule()}catch(e){if(token===epoch){$('sample').value=original?key:'';$('saveSTL').disabled=!mesh;status(labText('start.invalid'),true)}}}
function baseHeight(i,kind=mode){let inv=checked('invert'),dark=checked('darkSigns')?-1:1;const g=raw?(inv?1-raw[i]:raw[i]):0;const m=multi?(inv?1-multi[i]:multi[i]):g;let vol=+val('vol'),local=+val('local'),detail=+val('graphic'),grain=+val('grain');if(kind==='global')return (raw?g:0)*vol;if(kind==='multi')return clamp((g+(m-g)*local)*vol,0,CAP);if(kind==='graphic'||!raw){let heuristic=dark<0?1-graphicMap[i]:graphicMap[i];let z=clamp(heuristic*vol+Math.max(0,signs[i]*dark)*detail+grain*grainMap[i]*dark,0,CAP);return z*(kind==='graphic'?1:+val('bg')/100)}let v=clamp((g+(m-g)*local)*vol,0,CAP);return clamp(v+signs[i]*detail*dark+grain*grainMap[i]*dark,0,CAP)*(+val('bg')/100)}
function render(){if(!original||!tex)return;let renderStart10=performance.now();let width=clamp(+val('width')||200,1,2000),base=clamp(+val('base')||3,1,10),depth=width*original.height/original.width*scaleY,map=new Float32Array(W*H);for(let i=0;i<map.length;i++)map[i]=baseHeight(i);correction08=null;if(mode==='art'&&checked('cleanOn')){let before=map;map=cleanSurface(map);map=architectureClean08(map,width,before);}if(mode==='art'){for(let e of state){if(!e.enabled||e.form==='protect')continue;if(['smooth','boost','repair','plane','fillplane','shadow','erase'].includes(e.form)){map=localCorrection13(map,e,width);continue}let er=Math.max(.5,e.edge*(W-1)/width),range=e.hi-e.lo;for(let i=0;i<map.length;i++){if(!e.mask[i])continue;let dist=e.dist[i],edge=clamp(dist/er,0,1),dome=Math.sin(Math.PI/2*clamp(dist/e.dmax,0,1))**.65,ai=raw&&range>.015?clamp(((multi||raw)[i]-e.lo)/range,0,1):dome;if(checked('invert')&&raw)ai=1-ai;let shape=e.form==='flat'||e.form==='line'?1:e.form==='dome'?.18+.82*dome:.20+.35*dome+.45*ai,ink=(e.dark?-signs[i]:signs[i]),det=e.form==='line'?-Math.max(0,ink)*e.detail/100*2.5:ink*e.detail/100*2;let z=clamp(e.height*shape+det,0,CAP);if(e.form==='erase'){map[i]*=1-edge}else{map[i]=map[i]*(1-edge)+z*edge}}}}let max=0,min=CAP;for(let i=0;i<map.length;i++){max=Math.max(max,map[i]);min=Math.min(min,map[i]);map[i]/=CAP}mesh={map,w:W,h:H,width,depth,base:base*scaleZ,relief:CAP*scaleZ,min:(base+min)*scaleZ,max:(base+max)*scaleZ,triangles:2*(W-1)*(H-1)+6*(W+H-2)};previewMesh10=makePreview10(mesh,tex);safeDraw09();let c=$('map');c.width=W;c.height=H;let g=c.getContext('2d'),im=g.createImageData(W,H);for(let i=0;i<map.length;i++){let v=Math.round(map[i]*255);im.data.set([v,v,v,255],i*4)}g.putImageData(im,0,0);labPresent($('mapRange'),"textContent",'0–'+fmt(CAP*scaleZ)+labSource("mm.min")+fmt(min*scaleZ)+' / max '+fmt(max*scaleZ)+' mm');labPresent($('meshInfo'),"textContent",fmt(width)+' × '+fmt(depth)+' × '+fmt(mesh.max)+' mm · '+mesh.triangles.toLocaleString('it-IT')+labSource("stl.faces.preview")+(gl?previewMesh10.w:softwareMesh(previewMesh10).w)+'×'+(gl?previewMesh10.h:softwareMesh(previewMesh10).h));labPresent($('mapDesc'),"textContent",mode==='art'?labSource("current.composite.used.for.stl.export"):labSource("comparison.exportable.without.corrections")+({global:labSource("global.ai"),multi:labSource("multiscale.ai"),graphic:labSource("artwork.processing")}[mode]));$('saveSTL').disabled=false;$('saveMap').disabled=false;$('saveDepth').disabled=!raw;labPresent($('viewInfo'),"textContent",mode==='graphic'||!raw?labSource("artwork.processing.uses.graphic.detail.only"):depthKind+(mode==='multi'?labSource("aligned.crops"):mode==='art'?labSource("height.and.mask.composite"):labSource("depth.only")));updatePrint();correctionUI08();localInfo13();renderMs10=performance.now()-renderStart10;perfUI10();}
function schedule(){cancelAnimationFrame(raf);raf=requestAnimationFrame(render)}
function outputs(){for(let id of ['vol','graphic','grain'])labPresent($(id+'V'),"textContent",fmt(val(id))+' mm');labPresent($('localV'),"textContent",fmt(val('local'))+'×');labPresent($('bgV'),"textContent",val('bg')+'%');if(state[selected]){let e=state[selected];labPresent($('heightV'),"textContent",fmt(e.height)+' mm');labPresent($('detailV'),"textContent",e.detail+'%');labPresent($('edgeV'),"textContent",fmt(e.edge)+' mm')}}
function ui(){let list=$('elements');list.replaceChildren();labPresent($('count'),"textContent",state.filter(e=>e.enabled).length+' / '+state.length);state.forEach((e,i)=>{let row=document.createElement('div');row.className='element'+(selected===i?' selected':'');let b=document.createElement('button');b.style.cssText='display:flex;align-items:center;gap:8px;flex:1;min-width:0;text-align:left;background:transparent;border:none;padding:0';let img=new Image();img.src=e.thumb;img.alt='';let t=document.createElement('span');t.className='name';let strong=document.createElement('strong');strong.textContent=e.name;let small=document.createElement('small');labPresent(small,"textContent",e.enabled?names[e.form]+(['plane','fillplane','shadow','erase','smooth','repair','boost','protect'].includes(e.form)?labSource("correction"):' · '+fmt(e.height)+' mm'):labSource("excluded"));t.append(strong,small);b.append(img,t);b.onclick=()=>{clearDraft();selected=i;setTool('select');ui();drawSource()};let vis=document.createElement('button');vis.className='vis';labPresent(vis,"textContent",e.enabled?'●':'○');labPresent(vis,"aria-label",e.enabled?labSource("exclude"):labSource("include"),e.name);vis.onclick=()=>{push();e.enabled=!e.enabled;ui();drawSource();schedule()};row.append(b,vis);list.append(row)});let e=state[selected];$('controls').hidden=!e;labPresent($('selectedName'),"textContent",e?"":labSource("no.element.selected"),e?.name||"");$('deleteEl').disabled=!e;$('editMask').disabled=!e;$('clearEls').disabled=!state.length;historyButtons();if(e){$('elName').value=e.name;for(let id of ['height','detail','edge'])$(id).value=e[id];$('dark').checked=e.dark;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===e.form));labPresent($('modeHelp'),"textContent",{flat:labSource("uniform.height.with.blended.edges"),dome:labSource("rounded.shape.based.on.distance.to"),volume:labSource("combines.shape.and.local.depth.uses"),line:labSource("engraves.marks.using.local.contrast"),erase:labSource("sets.the.height.inside.this.mask"),smooth:labSource("smooths.local.irregularities.use.detail.to"),boost:labSource("enhances.local.marks.use.detail.to"),repair:labSource("interpolates.height.from.the.mask.edge"),plane:labSource("flattens.toward.a.plane.estimated.from"),fillplane:labSource("raises.only.heights.below.the.plane"),shadow:labSource("roughly.select.the.shadow.the.tool"),protect:labSource("excludes.this.mask.from.global.cleanup")}[e.form]);let planeMode=['plane','fillplane','shadow','protect'].includes(e.form),correction=planeMode||['smooth','erase','repair','boost'].includes(e.form);$('height').disabled=correction;$('dark').disabled=correction&&e.form!=='boost';$('detail').disabled=['protect','repair'].includes(e.form);labPresent(document.querySelector('label[for=detail]'),"textContent",correction?labSource("strength"):labSource("graphic.detail"));$('height').hidden=correction;document.querySelector('label[for=height]').parentElement.hidden=correction;localInfo13();};document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===mode);b.disabled=b.dataset.view==='global'&&!raw||b.dataset.view==='multi'&&!multi});$('local').disabled=!multi;$('cleanAdaptive').disabled=!raw;labPresent($('cleanAdaptive'),"title",raw?labSource("reduces.detail.where.the.ai.map"):labSource("available.after.ai.inference.or.after"));outputs();toolUI();anchorUI08()}
function clearDraft(){draft=null;draftOverlay=null;rectPoints=[];samPoints=[];samCandidates=[];samIndex=0;editIndex=-1;brush=0;gesture=null}
function setTool(t){clearDraft();tool=t;toolUI();drawSource()}
function toolUI(){document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===tool));labPresent($('sourceHint'),"textContent",{select:labSource("click.a.mask.drag.to.pan"),sam:labSource("click.inside.shift.click.outside.then"),poly:labSource("click.the.mask.vertices.then.select"),rect:labSource("drag.a.rectangle.and.confirm"),wand:labSource("click.a.connected.area.of.color"),crop:labSource("click.the.four.corners.top.left"),edit:labSource("paint.to.add.or.remove.areas"),anchors:labSource("click.at.least.three.points.on")}[tool]);$('finish').hidden=!(tool==='anchors'||draft||tool==='poly'&&rectPoints.length>=3||tool==='crop'&&rectPoints.length===4);labPresent($('finish'),"textContent",tool==='anchors'?labSource("done"):tool==='crop'?labSource("straighten.image"):editIndex>=0?labSource("save.mask"):labSource("create.element"));$('cancelSelection').hidden=tool==='select';$('samRun').hidden=tool!=='sam';$('samRun').disabled=busy||!samPoints.some(p=>p[2]===1);$('samNext').hidden=!samCandidates.length;$('brushPlus').hidden=!draft;$('brushMinus').hidden=!draft;$('brushWrap').hidden=!draft;$('tolWrap').hidden=tool!=='wand';$('brushPlus').classList.toggle('active',brush===1);$('brushMinus').classList.toggle('active',brush===-1);$('finish').disabled=busy;}
function setDraft(m){draft=m;draftOverlay=overlayOf(m,true);toolUI();drawSource()}
function drawSource(){if(!original||!$('source').clientWidth)return;let c=$('source'),[cw,ch]=fitCanvas(c),g=c.getContext('2d');g.clearRect(0,0,cw,ch);let scale=Math.min((cw-16)/original.width,(ch-16)/original.height)*sourceZoom,w=original.width*scale,h=original.height*scale,x=(cw-w)/2+sourcePan[0]*cw,y=(ch-h)/2+sourcePan[1]*ch;sourceRect={x,y,w,h,cw,ch};g.drawImage(original,x,y,w,h);if(checked('showCorrection')&&correction08?.overlay)g.drawImage(correction08.overlay,x,y,w,h);if(checked('masks'))state.forEach((e,i)=>{if(e.enabled||i===selected)g.drawImage(i===selected?e.highlight:e.overlay,x,y,w,h)});if(draftOverlay)g.drawImage(draftOverlay,x,y,w,h);if(rectPoints.length){g.beginPath();rectPoints.forEach(([a,b],i)=>i?g.lineTo(x+a*w,y+b*h):g.moveTo(x+a*w,y+b*h));if(tool==='crop'&&rectPoints.length===4||tool==='rect')g.closePath();g.strokeStyle='#f43887';g.lineWidth=2;g.stroke();rectPoints.forEach(([a,b],i)=>{g.fillStyle='#f43887';g.beginPath();g.arc(x+a*w,y+b*h,5,0,Math.PI*2);g.fill();g.fillStyle='#fff';g.font='12px system-ui';g.fillText(i+1,x+a*w+7,y+b*h-5)})}for(let [a,b,l] of samPoints){g.fillStyle=l?'#1f9a69':'#d54246';g.beginPath();g.arc(x+a*w,y+b*h,6,0,Math.PI*2);g.fill();g.fillStyle='white';g.font='12px system-ui';g.fillText(l?'+':'−',x+a*w-3,y+b*h+4)}drawAnchors08(g,x,y,w,h);labPresent($('zoomLabel'),"textContent",Math.round(sourceZoom*100)+'%')}
function sourceZoomTo(next,px=.5,py=.5){let prev=sourceZoom;sourceZoom=clamp(next,1,6);let f=sourceZoom/prev;sourcePan=[(sourcePan[0]+.5-px)*f+px-.5,(sourcePan[1]+.5-py)*f+py-.5];if(sourceZoom===1)sourcePan=[0,0];drawSource()}
function point(e,clip=false){if(!sourceRect)return null;let r=$('source').getBoundingClientRect(),q=sourceRect,x=((e.clientX-r.left)*q.cw/r.width-q.x)/q.w,y=((e.clientY-r.top)*q.ch/r.height-q.y)/q.h;if(!clip&&(x<0||x>1||y<0||y>1))return null;return [clamp(x,0,1),clamp(y,0,1)]}
function stamp(a,b){if(!draft||!brush)return;let x=a[0]*(W-1),y=a[1]*(H-1),X=b[0]*(W-1),Y=b[1]*(H-1),rad=+val('brushSize')*W/384/2,steps=Math.max(1,Math.ceil(Math.hypot(X-x,Y-y)/Math.max(1,rad/2)));for(let s=0;s<=steps;s++){let cx=x+(X-x)*s/steps,cy=y+(Y-y)*s/steps;for(let j=Math.max(0,Math.floor(cy-rad));j<=Math.min(H-1,Math.ceil(cy+rad));j++)for(let i=Math.max(0,Math.floor(cx-rad));i<=Math.min(W-1,Math.ceil(cx+rad));i++)if(Math.hypot(i-cx,j-cy)<=rad)draft[j*W+i]=brush===1?1:0}draftOverlay=overlayOf(draft,true);drawSource()}
function flood(p){let x=Math.round(p[0]*(W-1)),y=Math.round(p[1]*(H-1)),seed=y*W+x,target=Array.from(tex.slice(seed*4,seed*4+3)),tol=+val('tol')*Math.sqrt(3),mask=new Uint8Array(W*H),seen=new Uint8Array(W*H),queue=new Int32Array(W*H),head=0,tail=0;function add(i){if(!seen[i]){seen[i]=1;queue[tail++]=i}}add(seed);while(head<tail){let i=queue[head++];if(Math.hypot(tex[i*4]-target[0],tex[i*4+1]-target[1],tex[i*4+2]-target[2])>tol)continue;mask[i]=1;let x=i%W,y=(i/W)|0;if(x)add(i-1);if(x<W-1)add(i+1);if(y)add(i-W);if(y<H-1)add(i+W)}return mask}
function addDraft(){if(!draft||!draft.some(Boolean)){status(labSource("the.mask.is.empty"),true);return}push();let sourceMask={w:W,h:H,data:draft.slice()};if(editIndex>=0&&state[editIndex]){state[editIndex].sourceMask=sourceMask;if(tool==='sam')state[editIndex].samPrompt=samPoints.map(p=>p.slice());selected=editIndex;cacheEl(state[selected])}else{let e={name:labSource("element")+(state.length+1),form:'volume',height:5,detail:45,edge:1,dark:true,enabled:true,sourceMask,samPrompt:tool==='sam'?samPoints.map(p=>p.slice()):undefined};cacheEl(e);state.push(e);selected=state.length-1}mode='art';let wasSAM=tool==='sam';setTool('select');ui();drawSource();schedule();if(wasSAM)status(labSource("element.confirmed")+state[selected].name+'. Puoi creare un nuovo soggetto.') }
// Rectify a quadrilateral via the homography mapping unit square to source coordinates.
function rectify(){let p=rectPoints.map(([x,y])=>[x*original.width,y*original.height]),cross=p.map((a,i)=>{let b=p[(i+1)%4],c=p[(i+2)%4];return(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])});if(!cross.every(v=>v>1)){status(labSource("invalid.corners.follow.the.indicated.order"),true);return}let [a,b,c,d]=p,dx1=b[0]-c[0],dx2=d[0]-c[0],dx3=a[0]-b[0]+c[0]-d[0],dy1=b[1]-c[1],dy2=d[1]-c[1],dy3=a[1]-b[1]+c[1]-d[1],den=dx1*dy2-dx2*dy1;if(Math.abs(den)<1e-8){status(labSource("the.crop.has.no.usable.area"),true);return}let g=(dx3*dy2-dx2*dy3)/den,h=(dx1*dy3-dx3*dy1)/den,A=b[0]-a[0]+g*b[0],B=d[0]-a[0]+h*d[0],D=b[1]-a[1]+g*b[1],E=d[1]-a[1]+h*d[1],w=Math.max(2,Math.round((Math.hypot(b[0]-a[0],b[1]-a[1])+Math.hypot(c[0]-d[0],c[1]-d[1]))/2)),hh=Math.max(2,Math.round((Math.hypot(d[0]-a[0],d[1]-a[1])+Math.hypot(c[0]-b[0],c[1]-b[1]))/2));[w,hh]=sizeFor(w,hh,Math.min(1600,Math.max(w,hh)));let [sw,sh]=sizeFor(original.width,original.height,Math.min(2000,Math.max(original.width,original.height))),src=readRaster(original,sw,sh),out=canvasOf(w,hh),ctx=out.getContext('2d'),im=ctx.createImageData(w,hh);for(let y=0;y<hh;y++)for(let x=0;x<w;x++){let u=x/(w-1),v=y/(hh-1),z=g*u+h*v+1,sx=clamp(((A*u+B*v+a[0])/z)/original.width*(sw-1),0,sw-1),sy=clamp(((D*u+E*v+a[1])/z)/original.height*(sh-1),0,sh-1),x0=Math.floor(sx),y0=Math.floor(sy),x1=Math.min(sw-1,x0+1),y1=Math.min(sh-1,y0+1),fx=sx-x0,fy=sy-y0;for(let k=0;k<3;k++)im.data[(y*w+x)*4+k]=(src[(y0*sw+x0)*4+k]*(1-fx)+src[(y0*sw+x1)*4+k]*fx)*(1-fy)+(src[(y1*sw+x0)*4+k]*(1-fx)+src[(y1*sw+x1)*4+k]*fx)*fy;im.data[(y*w+x)*4+3]=255}ctx.putImageData(im,0,0);if(state.length&&!confirm(labDisplay(labSource("straightening.the.photo.will.clear.the"))))return;epoch++;disposeWorker();original=out;globalNative=multiNative=null;depthKind='';state=[];selected=-1;resetHistory();clearDraft();tool='select';resetSourceView();prep();ui();drawSource();schedule();status(labSource("image.straightened.recalculate.ai.depth.select"));}
// Inference engine from the original lab, running in a dedicated module worker.
function requestDepth(device, dtype, rgb, w, h, part) {
    if (!worker) worker = new Worker(labAsset('depth-worker.mjs'), {type:'module'});
    const id = ++job;
    return new Promise((resolve, reject) => {
        let timer;
        const done = (fn, value) => {
            clearTimeout(timer);
            if (pending?.id === id) pending = null;
            fn(value);
        };
        const fail = (message, code) => done(reject, Object.assign(Error(message), {code}));
        pending = {id, reject: error => done(reject, error)};
        worker.onmessage = ({data: message}) => {
            if (message.id !== id) return;
            switch (message.kind) {
                case 'phase':
                    if (message.stage === 'model') depthLoader.model(message.cached);
                    else depthLoader.phase(message.stage);
                    break;
                case 'progress':
                    depthLoader.progress(message);
                    break;
                case 'running':
                    depthLoader.phase('analysis', part ? 'crop' : 'analysis', {part});
                    // The existing inference guard starts after model retrieval.
                    timer = setTimeout(() => fail(labSource("inference.timed.out.180.s"), 'analysis'), 180000);
                    break;
                case 'result':
                    done(resolve, message);
                    break;
                case 'error':
                    fail(message.error, message.code);
            }
        };
        worker.onerror = event => fail(event.message || labSource("worker.error"), 'libraries');
        worker.postMessage({id, device, dtype, rgb, w, h, parts: modelPanel.current()?.parts}, [rgb.buffer]);
    });
}
function rasterCrop(rect){let [x,y,w,h]=rect,iw=original.width,ih=original.height,[rw,rh]=sizeFor(iw*w,ih*h,+val('inputRes')),c=canvasOf(rw,rh),g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,rw,rh);g.drawImage(original,x*iw,y*ih,w*iw,h*ih,0,0,rw,rh);let a=g.getImageData(0,0,rw,rh).data,rgb=new Uint8ClampedArray(rw*rh*3);for(let i=0;i<rw*rh;i++){rgb[i*3]=a[i*4];rgb[i*3+1]=a[i*4+1];rgb[i*3+2]=a[i*4+2]}return {rgb,w:rw,h:rh}}
async function runDepth(rect,token,part){depthLabel09=rect[2]===1?labSource("global"):labSource("crop.2")+(attempts.filter(x=>x.ok).length)+' / 4';phase09(labSource("preparing")+depthLabel09);let dev=val('backend'),q=modelPanel.current()?.dtype || val('dtype'),devices=dev==='auto'?(navigator.gpu?['webgpu','wasm']:['wasm']):[dev],err;for(let device of devices){if(token!==epoch)throw Error(labSource("interrupted.2"));let dtype=q==='auto'?(device==='webgpu'?'fp32':'q8'):q;try{let {rgb,w,h}=rasterCrop(rect),r=await requestDepth(device,dtype,rgb,w,h,part);if(token!==epoch)throw Error(labSource("interrupted.2"));attempts.push({rect,ok:true,...r.info});return r}catch(e){err=e;if(token!==epoch)throw e;attempts.push({rect,ok:false,device,dtype,error:e.message});log09('Depth '+device+' / '+dtype+': '+e.message);disposeWorker();if(device==='webgpu'&&devices.includes('wasm'))depthLoader.fallback()}}throw err}
// Align each tile using a positive affine fit against the normalized global field.
function sampleAt(a,w,h,u,v){let x=clamp(u,0,1)*(w-1),y=clamp(v,0,1)*(h-1),i=Math.floor(x),j=Math.floor(y),X=Math.min(i+1,w-1),Y=Math.min(j+1,h-1),f=x-i,t=y-j;return (a[j*w+i]*(1-f)+a[j*w+X]*f)*(1-t)+(a[Y*w+i]*(1-f)+a[Y*w+X]*f)*t}
function mergeTiles(global,tiles,w,h){let g=Float32Array.from(resample(global.data,global.w,global.h,w,h)),sum=new Float32Array(w*h),weight=new Float32Array(w*h);for(let {rect,r} of tiles){let [x,y,tw,th]=rect,loc=norm(r.raw),pairs=[];for(let j=0;j<20;j++)for(let i=0;i<20;i++){let u=(i+.5)/20,v=(j+.5)/20;pairs.push([sampleAt(loc,r.w,r.h,u,v),sampleAt(g,w,h,x+tw*u,y+th*v)])}let mx=0,my=0;for(let [a,b] of pairs){mx+=a;my+=b}mx/=pairs.length;my/=pairs.length;let cov=0,variance=0;for(let [a,b] of pairs){cov+=(a-mx)*(b-my);variance+=(a-mx)**2}let slope=clamp(cov/Math.max(variance,1e-6),.12,1.4),offset=my-slope*mx;for(let j=Math.ceil(y*(h-1));j<=Math.floor((y+th)*(h-1));j++)for(let i=Math.ceil(x*(w-1));i<=Math.floor((x+tw)*(w-1));i++){let u=(i/(w-1)-x)/tw,v=(j/(h-1)-y)/th,edge=1;for(let t of [x>0?u:1,x+tw<.999?1-u:1,y>0?v:1,y+th<.999?1-v:1])edge*=Math.sin(Math.PI/2*clamp(t/.22,0,1))**2;let index=j*w+i,aligned=clamp(sampleAt(loc,r.w,r.h,u,v)*slope+offset,0,1);sum[index]+=(aligned-g[index])*edge;weight[index]+=edge}}return Float32Array.from(g,(v,i)=>clamp(v+sum[i]/Math.max(1,weight[i]),0,1))}
async function infer(target = 'art', force = true) {
    if (!original || busy || loadingSource12 || modelPanel.pending()) return;
    if (!['art', 'global', 'multi'].includes(target)) target = 'art';
    const wantMulti = target === 'multi' || (target === 'art' && checked('multiscale'));
    const reuse = !force && isNeural12() && !!globalNative;
    const previousMode = mode;
    if (depthKind.startsWith('Quote STL v0.6')) {
        $('vol').value = 7;
        $('local').value = 1;
        $('graphic').value = val('preset') === 'architecture' ? .7 : 1.3;
        $('grain').value = 0;
    }
    const token = ++epoch, start = performance.now();
    pendingView12 = target;
    startClock09('depth');
    depthLoader.begin(reuse && (!wantMulti || !!multiNative) ? 'build' : 'libraries');
    setBusy(true);
    ui();
    status('');
    attempts = [];
    let globalReady = reuse;
    try {
        if (!reuse) {
            const global = await runDepth([0, 0, 1, 1], token);
            if (token !== epoch) return;
            globalNative = {data: norm(global.raw), w: global.w, h: global.h};
            multiNative = null;
            depthKind = 'Depth Anything V2 Small · ' + global.info.device + ' / ' + global.info.dtype;
            globalReady = true;
            prep();
        } else {
            phase09(labSource("reusing.global.depth"));
        }
        if (wantMulti && (!reuse || !multiNative)) {
            if (target !== 'multi') {
                mode = target;
                ui();
                schedule();
            }
            const tiles = [], rects = [[0, 0, .62, .62], [.38, 0, .62, .62], [0, .38, .62, .62], [.38, .38, .62, .62]];
            for (const [i, rect] of rects.entries()) {
                const result = await runDepth(rect, token, i + 1);
                tiles.push({rect, r: result});
                if (token !== epoch) return;
            }
            depthLoader.phase('analysis', 'merge');
            phase09(labSource("blending.multiscale.estimates"));
            const [w, h] = sizeFor(original.width, original.height, 1024);
            multiNative = {data: mergeTiles(globalNative, tiles, w, h), w, h};
            prep();
        }
        depthLoader.phase('build');
        // Give the browser a frame to show the new phase before synchronous construction.
        if (!document.hidden) await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (token !== epoch) return;
        mode = target;
        cancelAnimationFrame(raf);
        try {
            render();
        } catch (error) {
            throw Object.assign(error, {code: 'build'});
        }
        duration = performance.now() - start;
        finishClock09(labSource("complete"));
        status(labSource("ai.ready") + fmt(duration / 1000) + ' s · ' +
            (multiNative ? labSource('loader.multiscale.ready') : labSource("global")));
    } catch (error) {
        if (token !== epoch) return;
        mode = globalReady ? (target === 'multi' ? 'global' : target) : previousMode;
        const buildFailed = error.code === 'build';
        finishClock09(globalReady && !buildFailed ? labSource("partial") : labSource("error.2"));
        if (buildFailed) log09(error.message);
        const explanation = labSource('loader.error.' + (error.code || 'analysis'));
        status((globalReady && !buildFailed ? labSource('loader.partial') + ' ' : '') + explanation, true);
        if (!buildFailed) schedule();
    } finally {
        if (token === epoch) {
            pendingView12 = null;
            depthLoader.end();
            disposeWorker();
            setBusy(false);
            ui();
            if (!$('aiStatus').classList.contains('error')) redraw09(false);
        }
    }
}
// SlimSAM retains the current model and image embedding in its worker.
let samWorker09=null,samPending09=null,samSig09='',samSource09=null,samSize09=0,samImageID09=0,samPreferred09=null,samRuns09=[],samSeq09=0;
function releaseSAM09(){if(samWorker09)samWorker09.terminate();samWorker09=null;samSig09='';samSource09=null;samSize09=0;if(samPending09){let p=samPending09;samPending09=null;p.reject(Error(labSource("interrupted.2")))}}
function requestSAM09(device,dtype){let sig=device+'|'+dtype;if(samSig09!==sig)releaseSAM09();if(!samWorker09){samWorker09=new Worker(labAsset('sam-worker.mjs'),{type:'module'});samSig09=sig}let size=+val('inputRes'),reuse=samSource09===original&&samSize09===size;if(!reuse)samImageID09++;let raster=reuse?{}:rasterCrop([0,0,1,1]);let id=++samSeq09;return new Promise((resolve,reject)=>{let limit=device==='webgpu'?25000:180000;let timer=setTimeout(()=>done(reject,Error(labSource("slimsam.timed.out")+limit/1000+' s)')),limit);function done(fn,v){clearTimeout(timer);if(samPending09?.id===id)samPending09=null;fn(v)}samPending09={id,reject:e=>done(reject,e)};samWorker09.onmessage=({data:m})=>{if(m.id!==id)return;if(m.kind==='phase'){phase09(m.phase);status('SlimSAM · '+device+' · '+m.phase)}if(m.kind==='progress'){progress09(m);status('SlimSAM · '+device+' · '+(m.file||m.status||labSource("progress.preparing"))+' '+(Number.isFinite(m.progress)?Math.round(m.progress)+'%':''))}if(m.kind==='result'){samSource09=original;samSize09=size;done(resolve,m)}if(m.kind==='error')done(reject,Error(m.error))};samWorker09.onerror=e=>done(reject,Error(e.message||labSource("slimsam.error")));samWorker09.postMessage({id,device,dtype,signature:samImageID09,points:samPoints,...raster},raster.rgb?[raster.rgb.buffer]:[])})}
async function runSAM(){if(busy||!samPoints.some(p=>p[2]===1))return;let token=++epoch;disposeWorker();startClock09('sam');setBusy(true);let run={source:sourceName,points:samPoints.map(p=>p.slice()),attempts:[],ok:false};samRuns09.push(run);if(samRuns09.length>60)samRuns09.shift();let error;try{let dev=val('samBackend09'),opts=dev==='auto'?['wasm|fp32']:dev==='webgpu'?['webgpu|fp16','wasm|fp32']:['wasm|fp32'];if(dev==='auto'&&samPreferred09&&opts.includes(samPreferred09))opts=[samPreferred09,...opts.filter(x=>x!==samPreferred09)];let gpuTimedOut=false;for(let opt of opts){let [device,dtype]=opt.split('|');if(gpuTimedOut&&device==='webgpu')continue;let t=performance.now();try{phase09(labSource("attempt")+device+' / '+dtype);let result=await requestSAM09(device,dtype);if(token!==epoch)return;run.attempts.push({ok:true,...result.info,elapsedMs:performance.now()-t});run.ok=true;samPreferred09=opt;samCandidates=result.a;samIndex=0;setDraft(maskResample(result.a[0],W,H).slice());finishClock09(labSource("masks.ready"));status('SlimSAM · '+device+' / '+dtype+' · '+result.a.length+labSource("alternatives")+(result.info.reusedEmbedding?labSource("reused.embedding"):labSource("image.analyzed"))+'. Conferma sotto la foto.');return}catch(e){error=e;if(token!==epoch)return;run.attempts.push({ok:false,device,dtype,error:e.message,elapsedMs:performance.now()-t});log09('SlimSAM '+opt+': '+e.message);if(device==='webgpu'&&e.message.startsWith('Timeout'))gpuTimedOut=true;releaseSAM09()}}throw error}catch(e){if(token===epoch){finishClock09(labSource("error.2"));status(labSource("slimsam.unavailable")+aiErrorMessage(e)+labSource("use.the.polygon.or.magic.wand"),true)}}finally{if(token===epoch){run.elapsedMs=lastTiming09.sam?.elapsedMs;setBusy(false);toolUI();redraw09()}}}
$('samRun').onclick=runSAM;$('samNext').onclick=()=>{if(!samCandidates.length)return;samIndex=(samIndex+1)%samCandidates.length;setDraft(maskResample(samCandidates[samIndex],W,H).slice())};
$('infer').onclick=()=>infer('art',true);$('stop').onclick=stop;$('preset').onchange=()=>preset(val('preset'));
$('sample').onchange=()=>load(val('sample'));$('fullPhoto').onclick=()=>{let d=DATA[key];if(d?.full){load(key,d.full,d.name+labSource("full.photo.2"))}};$('upload').onclick=()=>$('file').click();async function uploadFile(f){if(!f||busy)return;if(f.size>30*1024*1024){status(labSource("file.exceeds.30.mb"),true);return}let url=URL.createObjectURL(f);try{await load('custom',url,f.name)}finally{URL.revokeObjectURL(url)}}$('file').onchange=e=>{uploadFile(e.target.files[0]);e.target.value=''};
let sourceStage=$('source').parentElement;sourceStage.ondragover=e=>e.preventDefault();sourceStage.ondrop=e=>{e.preventDefault();uploadFile(e.dataTransfer.files[0])};
$('reset').onclick=()=>{if(!initial)return;if(!confirm(labDisplay(labSource("reset.the.photo.and.sample.settings"))))return;if(key!=='custom'){load(key);return}epoch++;disposeWorker();setBusy(false);original=initial;state=[];selected=-1;resetHistory();globalNative=multiNative=null;depthKind='';setTool('select');resetSourceView();preset(val('preset'),false);prep();ui();drawSource();schedule();status(labSource("original.photo.restored"))};$('undo').onclick=()=>restore(history,redoHistory);
$('redo').onclick=()=>restore(redoHistory,history);
$('importDepth').onclick=()=>$('depthFile').click();$('depthFile').onchange=async e=>{let f=e.target.files[0];e.target.value='';if(!f||!original||busy)return;let token=epoch,url=URL.createObjectURL(f);loadingDepthFile=true;try{let d=await imageFrom(url);if(epoch!==token)return;if(Math.abs(d.width/d.height/(original.width/original.height)-1)>.04)throw Error(labSource("the.map.has.a.different.aspect"));let [w,h]=sizeFor(d.width,d.height,Math.min(1600,Math.max(d.width,d.height))),rgba=readRaster(d,w,h);globalNative={w,h,data:Float32Array.from({length:w*h},(_,i)=>(rgba[4*i]+rgba[4*i+1]+rgba[4*i+2])/765)};multiNative=null;depthKind=labSource("imported.map.generated.elsewhere");prep();ui();schedule();status(labSource("map.imported"))}catch(e){status(e.message,true)}finally{loadingDepthFile=false;URL.revokeObjectURL(url)}};
for(let id of ['vol','local','graphic','grain','bg','invert','darkSigns'])$(id).oninput=()=>{outputs();schedule()};for(let id of ['width','base'])$(id).onchange=schedule;for(let id of ['material','flat'])$(id).onchange=draw3D;$('resolution').onchange=()=>{if(!original)return;clearDraft();tool='select';prep();ui();drawSource();schedule()};
$('masks').onchange=drawSource;$('srcHome').onclick=()=>{sourceZoom=1;sourcePan=[0,0];drawSource()};$('srcPlus').onclick=()=>sourceZoomTo(sourceZoom*1.3);$('srcMinus').onclick=()=>sourceZoomTo(sourceZoom/1.3);$('source').onwheel=e=>{e.preventDefault();let r=e.currentTarget.getBoundingClientRect();sourceZoomTo(sourceZoom*Math.exp(-e.deltaY*.001),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)};
for(let b of document.querySelectorAll('[data-view]'))b.onclick=()=>chooseView12(b.dataset.view);for(let b of document.querySelectorAll('[data-tool]'))b.onclick=()=>{if(!busy)setTool(b.dataset.tool)};$('cancelSelection').onclick=()=>{if(!busy)setTool('select')};$('finish').onclick=()=>{if(busy)return;if(tool==='anchors'){setTool('select');ui();return}if(tool==='crop'){rectify();return}if(tool==='poly'&&!draft)setDraft(polyMask(rectPoints));addDraft()};$('brushPlus').onclick=()=>{brush=brush===1?0:1;toolUI()};$('brushMinus').onclick=()=>{brush=brush===-1?0:-1;toolUI()};$('editMask').onclick=()=>{if(selected<0||busy)return;setTool('edit');editIndex=selected;brush=1;setDraft(state[selected].mask.slice())};
let sc=$('source');sc.onpointerdown=e=>{if(busy||!original)return;let p=point(e);if(!p)return;sc.setPointerCapture(e.pointerId);gesture={p,last:p,x:e.clientX,y:e.clientY,pan:sourcePan.slice(),moved:false,brush:!!(brush&&draft)};if(gesture.brush)stamp(p,p);else if(tool==='rect'){rectPoints=[p,p,p,p];drawSource()}};sc.onpointermove=e=>{if(!gesture)return;let p=point(e,true),g=gesture,dx=e.clientX-g.x,dy=e.clientY-g.y;g.moved ||= Math.hypot(dx,dy)>4;if(g.brush){stamp(g.last,p);g.last=p}else if(tool==='rect'){rectPoints=[g.p,[p[0],g.p[1]],p,[g.p[0],p[1]]];drawSource()}else if(tool==='select'&&sourceZoom>1&&g.moved){let r=sc.getBoundingClientRect();sourcePan=[g.pan[0]+dx/r.width,g.pan[1]+dy/r.height];drawSource()}};sc.onpointerup=e=>{if(!gesture)return;let g=gesture,p=point(e,true);gesture=null;if(g.brush)return;if(tool==='anchors'){if(!g.moved)addAnchor08(p);return}if(tool==='rect'){rectPoints=[g.p,[p[0],g.p[1]],p,[g.p[0],p[1]]];setDraft(polyMask(rectPoints));rectPoints=[];drawSource()}else if(tool==='wand')setDraft(flood(p));else if(tool==='poly'||tool==='crop'){if(tool==='crop'&&rectPoints.length===4)rectPoints=[];rectPoints.push(p);toolUI();drawSource()}else if(tool==='sam'){samPoints.push([...p,e.shiftKey?0:1]);draft=null;draftOverlay=null;samCandidates=[];toolUI();drawSource()}else if(tool==='select'&&!g.moved){let i=Math.round(p[1]*(H-1))*W+Math.round(p[0]*(W-1));selected=-1;for(let j=state.length-1;j>=0;j--)if(state[j].mask[i]){selected=j;break}ui();drawSource()}};sc.onpointercancel=()=>{gesture=null};sc.onkeydown=e=>{if(e.key==='Escape'&&!busy)setTool('select');if(e.key==='Enter'&&!$('finish').hidden)$('finish').click()};
$('deleteEl').onclick=()=>{if(selected<0||busy)return;push();state.splice(selected,1);selected=Math.min(selected,state.length-1);setTool('select');ui();schedule()};$('clearEls').onclick=()=>{if(busy)return;push();state=[];selected=-1;setTool('select');ui();schedule()};$('elName').onchange=()=>{if(state[selected]){push();state[selected].name=val('elName').trim()||labSource("element.2");ui()}};for(let b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{if(!state[selected])return;push();state[selected].form=b.dataset.mode;if(['plane','fillplane','shadow','erase','smooth','repair'].includes(b.dataset.mode)){state[selected].detail=100;state[selected].edge=b.dataset.mode==='shadow'?4:2.5;state[selected].localStats13=null}else if(b.dataset.mode==='protect'){state[selected].detail=100;state[selected].edge=.6}mode='art';ui();schedule()};for(let id of ['height','detail','edge']){let start=null;$(id).onpointerdown=()=>start=snapshot();$(id).onkeydown=()=>{if(!start)start=snapshot()};$(id).oninput=()=>{if(!state[selected])return;if(!start)start=snapshot();state[selected][id]=+val(id);mode='art';outputs();schedule()};$(id).onchange=()=>{if(start){push(start);start=null}ui()}}$('dark').onchange=()=>{if(state[selected]){push();state[selected].dark=checked('dark');mode='art';ui();schedule()}};
$('map').onclick=()=>$('mapstrip').classList.toggle('enlarged');function exportLabel(view){
    const text=labSource("export.stl.2")+view;
    labPresent($('saveSTL'),'title',text);
    labPresent($('saveSTL'),'aria-label',text);
}
function downloadName(fallback){
    const name=val('projectName').trim().replace(/[^\p{L}\p{N} _-]/gu,'_').slice(0,80);
    return name || fallback;
}
$('saveSTL').onclick=()=>{if(mesh){if(mode!=='art'&&!confirm(labDisplay(labSource("you.are.exporting.the.comparison.view")+viewNames09[mode]+labSource("without.corrections.or.elements.continue"))))return;cancelAnimationFrame(raf);render();download(stl(orientedMesh(buildMesh(mesh.map,mesh.w,mesh.h,mesh.width,mesh.depth,mesh.base,mesh.relief,tex))),downloadName('rilievo-v13-'+key+'-'+mode)+'.stl')}};$('saveMap').onclick=()=>{if(mesh){cancelAnimationFrame(raf);render();$('map').toBlob(b=>download(b,'quote-v13-'+key+'.png'))}};$('saveDepth').onclick=()=>{if(!raw)return;let c=canvasOf(W,H),g=c.getContext('2d'),im=g.createImageData(W,H);for(let i=0;i<raw.length;i++){let v=Math.round(raw[i]*255);im.data.set([v,v,v,255],i*4)}g.putImageData(im,0,0);c.toBlob(b=>download(b,'profondita-globale-v13.png'))};$('report').onclick=()=>{if(mesh){cancelAnimationFrame(raf);render()}download(new Blob([JSON.stringify({version:'0.13',performanceProfile:val('profile10'),preview:{grid:+val('previewRes10'),w:previewMesh10?.w,h:previewMesh10?.h,renderMs:renderMs10},hardware:{logicalThreads:navigator.hardwareConcurrency||null,deviceMemoryGB:navigator.deviceMemory||null,jsHeapBytes:performance.memory?.usedJSHeapSize||null},source:sourceName,dimensions:original?[original.width,original.height]:null,depthKind,mode,preset:val('preset'),print:{bed:bed(),angle:+val('printAngle'),scaleY,scaleZ,lockXY:$('lockXY').getAttribute('aria-pressed')==='true',lockZ:$('lockZ').getAttribute('aria-pressed')==='true'},cleaning:{enabled:checked('cleanOn'),smooth:+val('cleanSmooth'),adaptive:+val('cleanAdaptive'),planeSmooth:+val('planeSmooth'),planeScale:+val('planeScale'),shadowMethod:val('shadowMethod'),correction:correction08?.stats||null,shadowFill:+val('shadowFill'),shadowRadius:+val('shadowRadius'),shadowCap:+val('shadowCap'),scope:val('cleanScope')},settings:Object.fromEntries(['vol','local','graphic','grain','bg','width','base','resolution','inputRes'].map(id=>[id,val(id)])),invert:checked('invert'),darkSigns:checked('darkSigns'),attempts,duration,aiTiming:lastTiming09,samRuns:samRuns09,diagnostics:logs09,geometry:mesh?{w:mesh.w,h:mesh.h,width:mesh.width,depth:mesh.depth,base:mesh.base,min:mesh.min,max:mesh.max,triangles:mesh.triangles}:null,elements:state.map(({name,form,height,detail,edge,dark,enabled,mask,anchors,localStats13})=>({name,form,height,detail,edge,dark,enabled,anchors:anchors||[],localCorrection:localStats13||null,coverage:mask.reduce((a,b)=>a+b,0)/mask.length}))},null,2)],{type:'application/json'}),'report-v13.json')};

let scaleY=1,scaleZ=1;
function smoothEdge(a,r=2,sigma=.45){let b=new Float32Array(a.length),c=new Float32Array(a.length);for(let pass=0;pass<2;pass++){let src=pass?b:a,dst=pass?c:b;for(let y=0;y<H;y++)for(let x=0;x<W;x++){let i=y*W+x,sum=0,ws=0;for(let k=-r;k<=r;k++){let j=pass?clamp(y+k,0,H-1)*W+x:y*W+clamp(x+k,0,W-1);let delta=src[j]-src[i],wt=Math.exp(-k*k/(r*r+1)-delta*delta/(2*sigma*sigma));sum+=wt*src[j];ws+=wt}dst[i]=sum/ws}}return c}
function cleanSurface(a){let strength=+val('cleanSmooth')/100,adaptive=+val('cleanAdaptive')/100;if(!strength&&!adaptive)return a;let out=a.slice();if(adaptive&&raw){let src=multi||raw,r=Math.max(2,Math.round(Math.max(W,H)/100)),blur=boxMean(src,W,H,r),contrast=boxMean(Float32Array.from(src,(v,i)=>Math.abs(v-blur[i])),W,H,r);let d=+val('graphic'),pol=checked('darkSigns')?-1:1,bg=+val('bg')/100;for(let i=0;i<out.length;i++){let flat=1-clamp(contrast[i]/.035,0,1);out[i]=clamp(out[i]-adaptive*flat*signs[i]*d*pol*bg,0,CAP)}}if(strength){let r=Math.max(1,Math.round(Math.max(W,H)/160)),f=smoothEdge(out,r,.35+strength*.5);for(let i=0;i<out.length;i++)out[i]=out[i]*(1-strength)+f[i]*strength}return out}
function repairArea(a,mask){let [w,h]=sizeFor(W,H,Math.min(160,Math.max(W,H))),v=Float32Array.from(resample(a,W,H,w,h)),m=maskResample({w:W,h:H,data:mask},w,h),sum=0,n=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=y*w+x;if(m[i])continue;if((x&&m[i-1])||(x<w-1&&m[i+1])||(y&&m[i-w])||(y<h-1&&m[i+w])){sum+=v[i];n++}}if(!n)return a;let active=[];for(let i=0;i<v.length;i++)if(m[i]){v[i]=sum/n;active.push(i)}for(let t=0;t<110;t++)for(let i of active){let x=i%w,y=(i/w)|0;v[i]=((x?v[i-1]:v[i])+(x<w-1?v[i+1]:v[i])+(y?v[i-w]:v[i])+(y<h-1?v[i+w]:v[i]))/4}return resample(v,w,h,W,H)}
function localCorrection(a,e,width){let out=a.slice(),r=Math.max(1,Math.round(Math.max(W,H)/130)),f=e.form==='repair'?repairArea(a,e.mask):e.form==='smooth'?smoothEdge(a,r,.75):['plane','fillplane','shadow'].includes(e.form)?fitPlane08(a,e):null;let feather=Math.max(1,e.edge*(W-1)/width),amount=e.detail/100;for(let i=0;i<a.length;i++)if(e.mask[i]){let w=clamp(e.dist[i]/feather,0,1)*(e.form==='repair'?1:amount),z=e.form==='boost'?clamp(a[i]+signs[i]*(e.dark?-1:1)*2,0,CAP):e.form==='fillplane'?Math.max(a[i],f[i]):f[i];out[i]=clamp(a[i]*(1-w)+z*w,0,CAP)}return out}
function num(id,fallback,min=1,max=2000){let v=+val(id);return Number.isFinite(v)&&v>0?clamp(v,min,max):fallback}
function putNum(id,v){$(id).value=String(+v.toFixed(5))}
function dimensionsChanged(axis){if(!mesh)return;let old=[mesh.width,mesh.depth,mesh.max],id=['width','modelY','modelZ'][axis],v=num(id,old[axis],axis===2?.1:1),f=v/old[axis],xy= $('lockXY').getAttribute('aria-pressed')==='true',z=$('lockZ').getAttribute('aria-pressed')==='true';let target=old.slice();target[axis]=v;if(axis<2){if(xy)target[1-axis]*=f;if(z)target[2]*=f}else if(z){target[0]*=f;target[1]*=f}applyDims(target,old)}
function applyDims(target,old){if(!original||!mesh)return;if(target.some((v,i)=>!Number.isFinite(v)||v<(i===2?.1:1)||v>2000)){for(let [i,id] of ['width','modelY','modelZ'].entries())putNum(id,old[i]);updatePrint();labPresent($('fitInfo'),"textContent",labSource("scale.is.outside.the.dimension.limits"));return}putNum('width',target[0]);scaleY=target[1]/(+val('width')*original.height/original.width);scaleZ*=target[2]/old[2];schedule()}
function bed(){let x=num('bedX',255,10),y=num('bedY',255,10),z=num('bedZ',255,10),m=clamp(+val('margin')||0,0,Math.min(x,y)/2-.01);return{x,y,z,m}}
function footprint(a){let t=a*Math.PI/180,c=Math.abs(Math.cos(t)),s=Math.abs(Math.sin(t));return [mesh.width*c+mesh.depth*s,mesh.width*s+mesh.depth*c]}
function fitFactor(a,b=bed()){let [x,y]=footprint(a);return Math.min((b.x-2*b.m)/x,(b.y-2*b.m)/y,b.z/mesh.max)}
function bestRotation(){let b=bed(),best=0,score=-1;for(let a=0;a<=90;a+=.5){let v=fitFactor(a,b);if(v>score+1e-8){score=v;best=a}}return best}
function printCanvas(id,b,angle,fit,side=false){let c=$(id);if(!c.clientWidth||!c.clientHeight)return;let [cw,ch]=fitCanvas(c),g=c.getContext('2d');g.clearRect(0,0,cw,ch);let [fx,fy]=footprint(angle),bx=b.x,by=side?b.z:b.y,mx=side?fx:fx,my=side?mesh.max:fy,sc=Math.min((cw-44)/Math.max(bx,mx),(ch-36)/Math.max(by,my));if(sc<=0)return;let ox=cw/2,oy=side?ch-23:ch/2;g.fillStyle='#e2ebef';g.strokeStyle='#8ba3ad';g.lineWidth=1;let top=side?oy-by*sc:oy-by*sc/2;g.fillRect(ox-bx*sc/2,top,bx*sc,by*sc);g.strokeRect(ox-bx*sc/2,top,bx*sc,by*sc);g.save();g.beginPath();g.rect(ox-bx*sc/2,top,bx*sc,by*sc);g.clip();g.strokeStyle='#bdcdd3';g.lineWidth=.6;let step=bx>500?100:25;for(let x=-Math.floor(bx/2/step)*step;x<bx/2;x+=step){g.beginPath();g.moveTo(ox+x*sc,top);g.lineTo(ox+x*sc,top+by*sc);g.stroke()}for(let y=step;y<by;y+=step){g.beginPath();g.moveTo(ox-bx*sc/2,top+y*sc);g.lineTo(ox+bx*sc/2,top+y*sc);g.stroke()}g.restore();if(b.m>0&&!side){g.setLineDash([4,3]);g.strokeStyle='#7d969f';g.strokeRect(ox-(bx-2*b.m)*sc/2,oy-(by-2*b.m)*sc/2,(bx-2*b.m)*sc,(by-2*b.m)*sc);g.setLineDash([])}g.save();g.translate(ox,oy);g.fillStyle=fit?'#4bada66b':'#d668496b';g.strokeStyle=fit?'#247e89':'#af412a';g.lineWidth=2;if(side){g.fillRect(-mx*sc/2,-my*sc,mx*sc,my*sc);g.strokeRect(-mx*sc/2,-my*sc,mx*sc,my*sc)}else{g.rotate(-angle*Math.PI/180);g.fillRect(-mesh.width*sc/2,-mesh.depth*sc/2,mesh.width*sc,mesh.depth*sc);g.strokeRect(-mesh.width*sc/2,-mesh.depth*sc/2,mesh.width*sc,mesh.depth*sc);g.globalAlpha=.7;g.drawImage($('map'),-mesh.width*sc/2,-mesh.depth*sc/2,mesh.width*sc,mesh.depth*sc);g.globalAlpha=1;g.strokeRect(-mesh.width*sc/2,-mesh.depth*sc/2,mesh.width*sc,mesh.depth*sc)}g.restore();g.fillStyle='#314d59';g.font='12px system-ui';g.textAlign='center';g.fillText(side?fmt(bx)+' × '+fmt(by)+' mm (X/Z)':fmt(bx)+' × '+fmt(by)+' mm (X/Y)',cw/2,ch-5)}
function updatePrint(){if(!mesh)return;for(let [id,v] of [['width',mesh.width],['modelY',mesh.depth],['modelZ',mesh.max]])if(document.activeElement!==$(id))putNum(id,v);let b=bed(),a=+val('printAngle'),[x,y]=footprint(a),f=fitFactor(a,b),fit=f>=1-1e-5; labPresent($('angleV'),"textContent",fmt(a)+'°');labPresent($('scaledInfo'),"textContent",labSource("effective.base.thickness")+fmt(mesh.base)+labSource("mm.max.relief")+fmt(mesh.max-mesh.base)+labSource("mm.x.y.spacing")+fmt(mesh.width/(W-1))+' / '+fmt(mesh.depth/(H-1))+' mm');labPresent($('fitStatus'),"textContent",fit?labSource("the.model.fits.the.build.volume"):labSource("the.model.exceeds.the.available.build"));$('fitStatus').classList.toggle('bad',!fit);labPresent($('fitInfo'),"textContent",labSource("overall.size")+fmt(x)+' × '+fmt(y)+' × '+fmt(mesh.max)+labSource("mm.area.used")+fmt(mesh.width*mesh.depth/(b.x*b.y)*100)+'%'+(fit?labSource("fits.with.the.selected.margin"):labSource("maximum.scale")+fmt(f*100)+'%.'));printCanvas('bedTop',b,a,fit);printCanvas('bedSide',b,a,fit,true)}
function orientedMesh(m){let a=+val('printAngle')*Math.PI/180;if(!a)return m;let c=Math.cos(a),s=Math.sin(a),pos=m.pos.slice();for(let i=0;i<pos.length;i+=3){let x=pos[i],y=pos[i+1];pos[i]=x*c-y*s;pos[i+1]=x*s+y*c}return {...m,pos}}
for(let [i,id] of ['width','modelY','modelZ'].entries())$(id).onchange=()=>dimensionsChanged(i);
for(let [id,label] of [['lockXY','X / Y'],['lockZ',labSource("z.with.x.y.2")]])$(id).onclick=()=>{let on=$(id).getAttribute('aria-pressed')!=='true';$(id).setAttribute('aria-pressed',String(on));labPresent($(id),"textContent",(on?'🔒 ':'🔓 ')+label);labPresent($('lockHint'),"textContent",'X/Y '+($('lockXY').getAttribute('aria-pressed')==='true'?labSource("axis.linked"):labSource("axis.independent.plural"))+' · Z '+($('lockZ').getAttribute('aria-pressed')==='true'?labSource("follows.the.axis.scaling"):labSource("axis.independent")))};
$('resetScale').onclick=()=>{scaleZ=1;schedule()};for(let id of ['bedX','bedY','bedZ','margin','printAngle'])$(id).oninput=updatePrint;$('bestAngle').onclick=()=>{if(mesh){$('printAngle').value=bestRotation();updatePrint()}};$('fitBed').onclick=()=>{if(!mesh)return;let a=bestRotation(),available=fitFactor(a),f=available<1?available*.999999:1;$('printAngle').value=a;let old=[mesh.width,mesh.depth,mesh.max];applyDims(old.map(v=>v*f),old)};$('printPanel').ontoggle=updatePrint;
$('cleanOriginal').onclick=()=>setCleaning07('original');$('cleanTactile').onclick=()=>setCleaning07('tactile');$('cleanArchitecture').onclick=()=>setCleaning07('architecture');$('cleanPlane').onclick=()=>setCleaning07('plane');for(let id of [...cleaningIds07,'cleanOn'])$(id).oninput=()=>cleanUI();
$('reference07').onclick=()=>{if(key!=='facciata'||busy)return;if(state.length&&!confirm(labDisplay(labSource("replace.the.composite.with.the.original"))))return;let b=atob(REF07),arr=Uint8Array.from(b,c=>c.charCodeAt(0)),data=new Float32Array(arr.buffer);state=[];resetHistory();selected=-1;clearDraft();setTool('select');globalNative={data,w:368,h:384};multiNative=null;depthKind=labSource("v0.6.stl.heights.geometry.reference");attempts=[];duration=0;scaleY=scaleZ=1;$('width').value=200;$('base').value=3;$('resolution').value=384;$('vol').value=12;$('local').value=0;$('graphic').value=0;$('grain').value=0;$('bg').value=100;$('invert').checked=false;$('darkSigns').checked=false;mode='art';setCleaning07('original',false);prep();ui();drawSource();schedule();status(labSource("your.v0.6.stl.heights.are"))};
$('showCorrection').onchange=drawSource;$('shadowMethod').onchange=()=>cleanUI();$('saveCorrection').onclick=()=>{if(!correction08)return;let c=canvasOf(W,H),g=c.getContext('2d'),im=g.createImageData(W,H),scale=Math.max(.001,+val('shadowCap'));for(let i=0;i<correction08.delta.length;i++){let v=Math.round(255*clamp(correction08.delta[i]/scale,0,1));im.data.set([v,v,v,255],i*4)}g.putImageData(im,0,0);c.toBlob(b=>download(b,'rialzi-v08.png'))};
$('pickAnchors').onclick=()=>{if(busy||!state[selected])return;setTool('anchors');anchorUI08()};$('clearAnchors').onclick=()=>{if(!state[selected])return;push();state[selected].anchors=[];setTool('select');ui();drawSource();schedule()};

function switchSoftware09(reason){if(!fallbackCanvas){useFallback();bindView09(fallbackCanvas)}labPresent($('renderStatus09'),"textContent",reason);drawSoftware()}
function safeDraw09(){if(!canvas.clientWidth && !fallbackCanvas?.clientWidth)return;try{if(gl?.isContextLost()){switchSoftware09(labSource("webgl.lost.switching.to.cpu"));return}uploadGL();draw3D()}catch(e){log09(labSource("webgl.preview")+e.message);try{switchSoftware09(labSource("cpu.preview.active"))}catch(e2){labPresent($('renderStatus09'),"textContent",labSource("preview.unavailable")+e2.message)}}}
function redraw09(reschedule=true){try{drawSource()}catch(e){log09(labSource("photo")+e.message)}try{safeDraw09()}catch(e){log09(labSource("rendering")+e.message)}if(reschedule&&mesh&&!busy)schedule()}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();log09(labSource("webgl.context.lost"));if(samSig09.startsWith('webgpu|')&&samPending09)samPending09.reject(Error(labSource("gpu.context.lost.switching.to.cpu")));switchSoftware09(labSource("webgl.lost.cpu.preview"))});
for(let id of ['source','map']){$(id).addEventListener('contextlost',()=>{log09(labSource("2d.context.lost")+id);if(samSig09.startsWith('webgpu|')&&samPending09)samPending09.reject(Error(labSource("graphics.context.lost.switching.to.cpu")))});$(id).addEventListener('contextrestored',()=>{log09(labSource("2d.context.restored")+id);redraw09()})}
$('software09').onclick=()=>switchSoftware09(labSource("cpu.preview.selected"));$('redraw09').onclick=redraw09;
// Redraw after visibility/layout changes; never clear canvases during inference.
if(window.ResizeObserver){let ro=new ResizeObserver(()=>{drawSource();safeDraw09()});ro.observe($('source').parentElement);ro.observe($('three').parentElement)}document.addEventListener('visibilitychange',()=>{if(!document.hidden)redraw09()});
const oldUI09=ui;ui=function(){if(mode==='global'&&!raw||mode==='multi'&&!multi)mode='art';oldUI09();let compare=mode!=='art';labPresent($('modeNotice09'),"textContent",mode==='global'?(depthKind.startsWith('Quote STL')?labSource("heights.from.the.reference.model.no"): labSource("global.depth.only"))+labSource("subjects.and.corrections.are.saved.and"):compare?labSource("comparison.view.without.subjects.or.corrections"):labSource("composite.relief.with.depth.details.and")+(!raw?labSource("generate.ai.depth.to.reconstruct.the"):''));document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===mode)));labPresent(document.querySelector('[data-view=global]'),"title",!raw?labSource("generate.ai.depth.first"):depthKind.startsWith('Quote STL')?labSource("heights.from.the.stl.reference"):labSource("selection.help.global"));labPresent(document.querySelector('[data-view=global]'),"textContent",depthKind.startsWith('Quote STL')?labSource("reference.only"):labSource("ai.only"));viewNames09.global=depthKind.startsWith('Quote STL')?labSource("reference.only"):labSource("ai.only");exportLabel(viewNames09[mode]);$('refineSAM09').disabled=busy||selected<0;if(busy){for(let id of ['undo','clearEls','deleteEl','editMask','newSAM09'])$(id).disabled=true;}for(let id of ['bg','cleanOn','cleanSmooth','cleanAdaptive','planeSmooth','planeScale','shadowFill','shadowRadius','shadowCap','shadowMethod','cleanScope','cleanOriginal','cleanTactile','cleanArchitecture','cleanPlane']){let el=$(id);el.disabled=compare||(id==='cleanAdaptive'&&!raw)};for(let id of ['graphic','grain','darkSigns'])$(id).disabled=mode==='global'||mode==='multi';$('local').disabled=!multi||mode==='global'||mode==='graphic';$('invert').disabled=mode==='graphic';};
const oldToolUI09=toolUI;toolUI=function(){oldToolUI09();let c=$('candidate09'),active=tool==='sam',has=!!draft&&active;c.hidden=!active;let label=editIndex>=0?labSource("refining")+(state[editIndex]?.name||labSource("subject.element")):labSource("new.independent.subject");labPresent(c,"textContent",has?label+labSource("alternative")+(samIndex+1)+'/'+samCandidates.length+labSource("ready.confirm.below.the.photo.to")+(editIndex>=0?labSource("update"):labSource("add"))+labSource("the.element"):label+' · '+samPoints.length+labSource("markers.not.yet.in.the.composite"));$('confirmNext09').hidden=!has||editIndex>=0;$('confirmNext09').disabled=busy;$('samGuide09').hidden=!active;labPresent($('samGuide09'),"textContent",has?labSource("mask.ready.confirm.to.add.it"):label+'. Usa pochi clic sullo STESSO oggetto. Per un altro oggetto, conferma e premi Nuovo soggetto AI.');if(active){labPresent($('finish'),"textContent",editIndex>=0?labSource("confirm.edit"):labSource("confirm.and.create.element"));labPresent($('samNext'),"textContent",labSource("alternative.2")+(samIndex+1)+'/'+samCandidates.length);labPresent($('samRun'),"textContent",has?labSource("regenerate.mask"):labSource("generate.ai.mask"));}};
$('confirmNext09').onclick=()=>{if(busy||!draft?.some(Boolean))return;addDraft();setTool('sam')};$('newSAM09').onclick=()=>{if(!busy)setTool('sam')};$('refineSAM09').onclick=()=>{if(busy||selected<0)return;let i=selected;setTool('sam');editIndex=i;samPoints=state[i].samPrompt?.map(p=>p.slice())||[];toolUI();drawSource();};$('releaseSam09').onclick=()=>{if(busy)return;releaseSAM09();samPreferred09=null;status(labSource("slimsam.memory.released.the.next.selection"));log09(labSource("slimsam.released.manually"))};$('samBackend09').onchange=()=>{releaseSAM09();samPreferred09=null};

let renderMs10=0;
function makePreview10(m,t){let [w,h]=sizeFor(m.w,m.h,Math.min(+val('previewRes10'),Math.max(m.w,m.h)));if(w===m.w&&h===m.h)return buildMesh(m.map,w,h,m.width,m.depth,m.base,m.relief,t);let a=resample(m.map,m.w,m.h,w,h),rgba=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=4*(y*w+x),j=4*(Math.round(y*(m.h-1)/(h-1))*m.w+Math.round(x*(m.w-1)/(w-1)));rgba.set(t.subarray(j,j+4),i)}return buildMesh(a,w,h,m.width,m.depth,m.base,m.relief,rgba)}
function perfUI10(){let h=navigator.hardwareConcurrency||'n/d',ram=navigator.deviceMemory?labSource("estimated.ram")+navigator.deviceMemory+' GB':'',heap=performance.memory?labSource("preview.max.detail")+Math.round(performance.memory.usedJSHeapSize/1048576)+labSource("mb.excludes.total.ram.and.vram"):'';labPresent($('perf10'),"textContent",labSource("last.update")+fmt(renderMs10)+' ms · '+h+labSource("logical.threads")+ram+heap);}
function showAdvanced10(on){document.body.classList.toggle('student10',!on);$('advancedToggle10').setAttribute('aria-pressed',String(on));if(!on&&mode==='multi'){mode=mode==='multi'&&raw?'global':'art';ui();schedule()}requestAnimationFrame(()=>{drawSource();safeDraw09();updatePrint()})}
$('advancedToggle10').onclick=()=>showAdvanced10(document.body.classList.contains('student10'));
function profileUI10(){let p=val('profile10');labPresent($('quickProfile10'),"textContent",p==='light'?labSource("return.to.balanced.mode"):labSource("slow.computer.use.light.mode"));$('quickProfile10').setAttribute('aria-pressed',String(p==='light'));labPresent($('quickProfileLabel10'),"textContent",p==='light'?labSource("light"):p==='advanced'?labSource("manual"):labSource("balanced"));labPresent($('profileHint10'),"textContent",p==='light'?labSource("cpu.518.px.single.inference.128"):p==='balanced'?labSource("gpu.depth.with.cpu.fallback.cpu"):labSource("manual.controls.with.experimental.gpu.slimsam"));}
function applyProfile10(p){if(busy)return;$('profile10').value=p;if(p!=='advanced'){let light=p==='light';disposeWorker();releaseSAM09();samPreferred09=null;$('backend').value=light?'wasm':'auto';$('samBackend09').value='wasm';$('dtype').value=modelPanel.current()?.dtype || 'auto';$('inputRes').value=light?'518':'768';$('multiscale').checked=!light;$('previewRes10').value=light?'128':'256';$('resolution').value=light?'192':'384';if(original){clearDraft();tool='select';prep();ui();drawSource();schedule();status(labSource("profile")+(light?labSource("profile.light.lower"):labSource("profile.balanced.lower"))+labSource("active.computed.depth.and.confirmed.elements"))}}profileUI10()}
$('profile10').onchange=()=>applyProfile10(val('profile10'));$('quickProfile10').onclick=()=>applyProfile10(val('profile10')==='light'?'balanced':'light');$('previewRes10').onchange=()=>{if(!busy)schedule()};
// Manual backend / resolution choices do not silently reset the current geometry.
for(let id of ['backend','samBackend09','dtype','inputRes','multiscale','resolution','previewRes10'])$(id).addEventListener('change',()=>{if(val('profile10')!=='advanced'){$('profile10').value='advanced';profileUI10()}});
profileUI10();
// Brush indicator mirrors stamp(): its diameter is in analysis-grid samples, not CSS pixels.
let brushPointer11=null;
function brushCursor11(){const c=$('source'),ring=$('brushCursor11'),stage=c.parentElement,q=sourceRect;
 labPresent($('brushSize11'),"textContent",val('brushSize'));
 const active=!!(draft&&brush&&!busy&&q&&W>1&&H>1&&brushPointer11);
 if(!active){ring.hidden=true;stage.classList.remove('brushing11');return}
 const r=c.getBoundingClientRect(),p=stage.getBoundingClientRect(),[cx,cy]=brushPointer11;
 if(!r.width||!r.height||cx<r.left||cx>r.right||cy<r.top||cy>r.bottom||!point({clientX:cx,clientY:cy})){ring.hidden=true;stage.classList.remove('brushing11');return}
 const rad=+val('brushSize')*W/384/2;
 ring.style.width=(2*rad/(W-1)*q.w*r.width/q.cw)+'px';ring.style.height=(2*rad/(H-1)*q.h*r.height/q.ch)+'px';
 ring.style.left=(cx-p.left)+'px';ring.style.top=(cy-p.top)+'px';ring.classList.toggle('erase11',brush<0);ring.hidden=false;stage.classList.add('brushing11');
}
const oldDraw11=drawSource;drawSource=function(){oldDraw11();brushCursor11()};
const oldTools11=toolUI;toolUI=function(){oldTools11();brushCursor11()};
const oldBusy11=setBusy;setBusy=function(on){oldBusy11(on);brushCursor11()};
for(const type of ['pointerenter','pointermove','pointerdown'])$('source').addEventListener(type,e=>{if(e.pointerType==='touch'){brushPointer11=null}else{brushPointer11=[e.clientX,e.clientY]}brushCursor11()});
for(const type of ['pointerleave','pointercancel'])$('source').addEventListener(type,()=>{brushPointer11=null;brushCursor11()});
$('brushSize').addEventListener('input',brushCursor11);window.addEventListener('scroll',brushCursor11,{passive:true});
// A direct AI export is an intended workflow, not an error. Preserve the explicit confirmation.
viewNames09.art=labSource("composite.relief");viewNames09.global=labSource("ai.only");

// Actionable view switch: a view without the necessary data starts inference.
let pendingView12=null,loadingSource12=false,loadingDepthFile=false;
function isNeural12(){return !!globalNative&&depthKind.startsWith('Depth Anything V2 Small')}
function isImported12(){return !!globalNative&&depthKind.startsWith('Mappa esterna')}
function isReference12(){return !!globalNative&&depthKind.startsWith('Quote STL')}
function updateView12(){
    const neural=isNeural12(), external=!!raw&&!neural;
    // Before depth exists the editable surface itself is built from light and contrast.
    const shown=!raw && mode==='art'?'graphic':mode;
    const names={
        graphic:'artwork.only',
        global:isReference12()?'reference.only':external?'map.only':'ai.only',
        art:external?'view.mapEdit':'composite.relief',
        multi:'multiscale.ai'
    };
    for(const button of document.querySelectorAll('[data-view]')){
        const view=button.dataset.view;
        const selected=shown===view;
        button.disabled=busy||loadingSource12||!original||(view==='multi'?!multi:view!=='graphic'&&!raw);
        button.classList.toggle('active',selected);
        button.setAttribute('aria-pressed',String(selected));
        button.dataset.pending=String(pendingView12===view);
        button.textContent=labText(names[view]);
        button.title=button.textContent;
        viewNames09[view]=labSource(names[view]);
    }
    const notice=$('modeNotice09');
    notice.classList.toggle('modeBusy12',!!pendingView12);
    if(pendingView12) notice.textContent=labText('running.ai.for')+labText(names[pendingView12])+'…';
    else {
        const explain={
            graphic:'preview.artwork.full',
            global:isReference12()?'heights.from.the.reference.model.no':external?'imported.depth.map.without.details.or':'view.ai',
            art:external?'view.external':'view.mix',
            multi:'comparison.view.without.subjects.or.corrections'
        };
        notice.textContent=labText(explain[shown]);
    }
    exportLabel(viewNames09[shown]);
    document.dispatchEvent(new Event('lab-view-change'));
}
document.addEventListener('lab-language-change',updateView12);
const oldUI12=ui;ui=function(){oldUI12();updateView12()};
const oldBusy12=setBusy;setBusy=function(on){oldBusy12(on);updateView12()};
const oldStop12=stop;stop=function(){pendingView12=null;oldStop12();ui();schedule()};$('stop').onclick=stop;
const oldLoad12=load;load=async function(...args){loadingSource12=true;updateView12();try{await oldLoad12(...args)}finally{loadingSource12=false;document.dispatchEvent(new Event('lab-source-change'));updateView12()}};
function chooseView12(target){
    if(busy||loadingSource12||!original)return;
    if(target==='multi'&&!multi || target!=='graphic'&&!raw)return;
    mode=raw?target:'art';
    ui();
    schedule();
}

window.addEventListener('resize' ,()=>{drawSource();draw3D();updatePrint()});
