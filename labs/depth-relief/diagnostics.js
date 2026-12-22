// v0.9: observable inference lifecycle, editor and canvas recovery. Geometry algorithms unchanged.
const lastTiming09={depth:null,sam:null},logs09=[],viewNames09={art:labSource("composite"),global:labSource("ai.only"),multi:labSource("multiscale.ai"),graphic:labSource("artwork.only")};let activeClock09=null,depthLabel09=labSource("global"),clockInterval09=null;
function time09(ms){let n=Math.max(0,ms),m=Math.floor(n/60000),sec=Math.floor(n/1000)%60,ds=Math.floor(n/100)%10;return String(m).padStart(2,'0')+':'+String(sec).padStart(2,'0')+'.'+ds}
function refreshClock09(){for(let [k,id] of [['depth','Depth'],['sam','Sam']]){let t=lastTiming09[k];labPresent($('clock'+id+'09'),"textContent",t?time09(t===activeClock09?performance.now()-t.start:t.elapsedMs):'—');labPresent($('phase'+id+'09'),"textContent",t?t.phase:labSource("not.run"))} }
function diag09(){let lines=[];for(let [k,t] of Object.entries(lastTiming09)){if(!t)continue;lines.push(k==='depth'?labSource("depth"):labSource("subject"));for(let p of t.phases)lines.push('  '+p.name+' · '+time09(p.ms));if(t===activeClock09)lines.push('  '+t.phase+'…');else lines.push(labSource("diagnostics.total")+time09(t.elapsedMs));}if(samRuns09.length){let r=samRuns09.at(-1);for(let a of r.attempts){lines.push('SlimSAM '+a.device+' / '+a.dtype+' · '+(a.ok?'OK':labSource("error"))+' · '+time09(a.elapsedMs));if(a.ok){lines.push(labSource("diagnostics.model")+(a.reusedModel?labSource("model.reused"):labSource("model.loaded"))+' · embedding '+(a.reusedEmbedding?labSource("model.reused"):labSource("embedding.computed")));for(let [k,v] of Object.entries(a.timings))lines.push('  '+({libraryMs:labSource("library"),modelMs:labSource("loading.and.initialization"),preprocessMs:labSource("preparing.image"),embeddingMs:labSource("analyzing.image"),decoderMs:labSource("diagnostics.decoder"),postprocessMs:labSource("refining.masks")}[k]||k)+': '+fmt(v/1000)+' s')}else lines.push('  '+a.error)}}if(logs09.length)lines.push(labSource("events"),...logs09.slice(-15));labPresent($('diag09'),"textContent",lines.join('\n')||labSource("no.processing.started"));refreshClock09()}
function log09(s){logs09.push(s);if(logs09.length>60)logs09.shift();diag09()}
function startClock09(k){
    document.querySelector('.timing09').hidden = false;
    if(activeClock09)finishClock09(labSource("interrupted"));let now=performance.now();activeClock09=lastTiming09[k]={start:now,phaseStart:now,phase:labSource("starting"),phases:[],elapsedMs:0};clearInterval(clockInterval09);clockInterval09=setInterval(refreshClock09,100);diag09()}
function phase09(p){let t=activeClock09;if(!t||t.phase===p)return;let now=performance.now();t.phases.push({name:t.phase,ms:now-t.phaseStart});t.phase=p;t.phaseStart=now;diag09()}
function progress09(m){if(!activeClock09)return;if(['initiate','download','progress'].includes(m.status))phase09(labSource("downloading.reading.cache"));else if(m.status==='done'||m.status==='ready')phase09(labSource("preparing.initializing"));}
function finishClock09(label){let t=activeClock09;if(!t)return;let now=performance.now();t.phases.push({name:t.phase,ms:now-t.phaseStart});t.elapsedMs=now-t.start;t.phase=label;activeClock09=null;clearInterval(clockInterval09);diag09()}

function aiErrorMessage(error) {
    const message = error?.message || String(error);
    const missing = message.match(/file was not found locally at "([^"]+)"/);
    if (!missing) return message;
    const filename = missing[1].split('/').at(-1);
    return labSource("local.model.file.missing") + filename + labSource("check.that.the.lab.assets.are");
}
