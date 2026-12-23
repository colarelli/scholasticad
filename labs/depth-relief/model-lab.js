// A disposable experiment. It never writes to the project, model panel or journal.
(() => {
    const dialog = document.createElement('dialog');
    dialog.id = 'modelLab';
    dialog.setAttribute('aria-labelledby','modelTitle');
    document.body.append(dialog);
    const variants = ['q8','fp32'];
    const t = (it,en) => document.documentElement.lang === 'it' ? it : en;
    const number = (n,digits=0) => n.toLocaleString(document.documentElement.lang,{maximumFractionDigits:digits});
    const size = n => number(n/1e6,2)+' MB';
    const offline = labScript.searchParams.has('offline');
    let models = {}, task, worker;
    const sheet = createWorksheet(t,number);
    function card(v) {
        const small = v==='q8';
        return `<section class="fileCard">
            <h3>${v.toUpperCase()} <span id="size-${v}">≈ ${small?27:99} MB</span></h3>
            <p>${small?t('Molti numeri appresi, i pesi, sono arrotondati per occupare 8 bit.','Many learned numbers, called weights, are rounded to fit in 8 bits.'):
                t('I pesi sono memorizzati con 32 bit. Più precisione richiede più spazio.','Weights use 32 bits. Storing more precision takes more space.')}</p>
            <div class="fileButtons">
                <button id="get-${v}">${offline?t('Usa il file incluso','Use included file'):t('Scarica il modello','Download model')}</button>
                <button id="save-${v}" disabled>${t('Salva','Save')} .scaimodel</button>
            </div>
            <details id="parts-${v}" hidden><summary>${t('Guarda dentro il file','Look inside the file')}</summary><div></div></details>
        </section>`;
    }
    function layout(){
        dialog.innerHTML=`<div class="fileHead"><h2 id="modelTitle">${t('Un modello, due versioni','Compare models · two versions')}</h2>
            <button id="worksheet">${t('Scheda di lavoro','Worksheet')}</button>
            <button id="closeModels">${t('Chiudi','Close')}</button></div>
        <div class="fileBody">
            <h3>01 · ${t('Prendi in mano il modello','Get the model files')}</h3>
            <p>${t('Sono due versioni di Depth Anything V2 Small. Se hai già i file, aprili qui. Altrimenti carica ciascuna versione e salvala sul PC.','These are two versions of Depth Anything V2 Small. Open your files here or load each version and save it to your computer.')}</p>
            <button id="dropModels">${t('Apri o trascina qui uno o due file .scaimodel','Open or drop one or two .scaimodel files here')}</button>
            <input id="modelFiles" type="file" accept=".scaimodel" multiple hidden>
            <div class="modelPair">${variants.map(card).join('')}</div>
            <p id="fileGap"></p>
            <h3>02 · ${t('Stessa foto, stessa prova','Same photo, same test')}</h3>
            <p>${t('Scegli un dettaglio della foto. Pensi che il file più piccolo lo riconoscerà? Il PC calcolerà prima Q8 e poi FP32. Il tuo progetto resterà invariato.','Pick a detail in the photo. Will the smaller file capture it? The computer runs Q8 first and FP32 second. Your project stays unchanged.')}</p>
            <div class="fileButtons"><button id="compareModels" disabled>${t('Confronta le mappe','Compare maps')}</button>
            <button id="cancelModels" hidden>${t('Interrompi','Stop')}</button>
            <span id="modelMessage" role="status"></span></div>
            <section id="comparison" hidden>
                <p>${t('Chiaro significa vicino. Tocca una mappa per leggere lo stesso punto su entrambe.','Light means near. Tap a map to inspect the same point in both.')}</p>
                <div class="modelPair">${variants.map(v=>`<figure><figcaption id="time-${v}"></figcaption><div><canvas id="map-${v}" aria-label="${v.toUpperCase()}" tabindex="0"></canvas><i></i></div></figure>`).join('')}</div>
                <output id="probe"></output>
                <div class="fileButtons pointTools">
                    <button id="pointA"></button><button id="pointB"></button>
                    <button id="reviewSheet">${t('Annota nel diario','Add journal note')}</button>
                </div>
                <div class="modelPair"><figure><figcaption>${t('Foto usata','Input photo')}</figcaption><canvas id="inputPhoto"></canvas></figure>
                <figure><figcaption>${t('Scarto assoluto × 5','Absolute difference × 5')}</figcaption><canvas id="delta"></canvas></figure></div>
                <p id="meanGap"></p>
                <p>${t('Il nero indica accordo. Più chiara è una zona, più le stime divergono. Per capire quale sia più fedele servirebbe una misura della scena.','Black means agreement. Lighter areas indicate larger differences. To judge accuracy we would need a measurement of the scene.')}</p>
                <details><summary>${t('Come abbiamo confrontato i risultati','How we compared the results')}</summary><p id="method"></p></details>
                <p>${t('Con «Annota nel diario» puoi commentare la prova e scegliere se allegare le due mappe.','Choose “Add journal note” to comment on the test and optionally attach both maps.')}</p>
            </section>
        </div>`;
    }

    async function describe(model,name,signal){
        const {dtype:v,parts,bundle}=model;
        const config=await parts['preprocessor_config.json'].text();
        const header=JSON.parse((await bundle.slice(0,4096).text()).split('\n')[0]);
        signal.throwIfAborted();
        const details=$('parts-'+v);
        details.hidden=false;
        $('size-'+v).textContent=size(bundle.size);
        const body=details.querySelector('div');
        body.replaceChildren();
        const row=(tag,value)=>{
            const el=document.createElement(tag);
            el.textContent=value;
            body.append(el);
        };
        row('strong',name+' · '+number(bundle.size)+' byte'+t('','s'));
        row('p',t('Il pacchetto contiene istruzioni e numeri. La tua foto e le immagini di addestramento restano fuori.','The package contains instructions and numbers. It excludes your photo and the training images.'));
        const meanings={
            'config.json':t('Indica il tipo di modello, depth_anything.','Identifies the model type, depth_anything.'),
            'preprocessor_config.json':t('Spiega come preparare i pixel della foto.','Settings for preparing the photo pixels.')
        };
        let payload=0;
        for(const [file,blob] of Object.entries(parts)){
            payload+=blob.size;
            row('code',file+' · '+number(blob.size)+' B');
            row('p',meanings[file] || (file.endsWith('.onnx')?
                t('Qui ci sono la rete e i pesi appresi dagli esempi. Quanto spazio resta per gli altri file?','This holds the network and the weights learned from examples. How much space is left for other files?') :
                t('Licenza di utilizzo.','Licence terms.')));
        }
        row('code',t('Intestazione','Header')+' · '+number(bundle.size-payload)+' B');
        row('p',t('Contiene origine, versione e impronte per verificare i file.','Contains the source, version and fingerprints used to verify files.'));
        row('small',header.repository+' · '+header.license);
        const inspect=document.createElement('details');
        inspect.innerHTML='<summary>preprocessor_config.json</summary><pre></pre>';
        inspect.querySelector('pre').textContent=config;
        body.append(inspect);
        models[v]=model;
        const largest=Object.keys(parts).sort((a,b)=>parts[b].size-parts[a].size)[0];
        sheet.file(v,bundle.size,largest);
    }

    function compute(model,pixels,signal){
        return new Promise((resolve,reject)=>{
            signal.throwIfAborted();
            worker=new Worker(labAsset('depth-worker.mjs'),{type:'module'});
            const abort=()=>reject(signal.reason);
            signal.addEventListener('abort',abort,{once:true});
            worker.onerror=reject;
            worker.onmessage=({data})=>{
                if(data.kind==='result')resolve(data);
                if(data.kind==='error')reject(Error(data.error));
            };
            worker.postMessage({...pixels,id:1,device:'wasm',dtype:model.dtype,parts:model.parts});
        }).finally(()=>{
            worker?.terminate();
            worker=null;
        });
    }

    function paint(id,w,h,gray,rgb){
        const c=$(id);
        c.width=w;c.height=h;
        const ctx=c.getContext('2d'), frame=ctx.createImageData(w,h);
        for(let i=0;i<w*h;i++){
            for(let j=0;j<3;j++)frame.data[i*4+j]=rgb?rgb[i*3+j]:gray[i]*255;
            frame.data[i*4+3]=255;
        }
        ctx.putImageData(frame,0,0);
    }
    function display(a,b,pixels){
        const {w,h}=a;
        if(w!==b.w || h!==b.h) throw Error('Shape mismatch');
        const q=norm(a.raw), f=norm(b.raw);
        let sum=0;
        const diff=Float32Array.from(q,(v,i)=>{
            const gap=Math.abs(v-f[i]);
            sum+=gap;
            return 5*gap;
        });
        paint('map-q8',w,h,q);
        paint('map-fp32',w,h,f);
        paint('delta',w,h,diff);
        paint('inputPhoto',pixels.w,pixels.h,null,pixels.rgb);
        for(const {info} of [a,b]){
            $('time-'+info.dtype).textContent=info.dtype.toUpperCase()+' · '+size(models[info.dtype].bundle.size)+' · '+number(info.inferenceMs/1000,2)+' s';
        }
        const points=value=>number(value*100,1);
        let x=Math.floor(w/2),y=Math.floor(h/2);
        function probe(px,py){
            x=clamp(px,0,w-1);y=clamp(py,0,h-1);
            const i=y*w+x;
            for(const mark of dialog.querySelectorAll('figure i')){
                mark.style.left=(x+.5)/w*100+'%';
                mark.style.top=(y+.5)/h*100+'%';
            }
            const roundedGap=Math.abs(Math.round(q[i]*1000)-Math.round(f[i]*1000))/1000;
            $('probe').textContent=t('Scala 0–100','Scale 0–100')+' · Q8 '+points(q[i])+' · FP32 '+points(f[i])+' · '+t('Scarto ','Difference ')+points(roundedGap);
        }
        for(const v of variants){
            const c=$('map-'+v);
            c.onclick=e=>probe(Math.floor(e.offsetX*w/c.clientWidth),Math.floor(e.offsetY*h/c.clientHeight));
            c.onkeydown=e=>{
                const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
                if(delta){e.preventDefault();probe(x+delta[0],y+delta[1]);}
            };
        }
        for(const letter of ['A','B']){
            $('point'+letter).onclick=()=>sheet.record(letter,x,y,$('probe').textContent);
        }
        probe(x,y);
        $('meanGap').textContent=t('Scarto medio su tutta la mappa','Mean difference across the map')+' · '+points(sum/q.length)+' / 100';
        $('method').textContent='CPU / WASM · '+pixels.w+' × '+pixels.h+' px → '+w+' × '+h+' · '+
            t('Una prova per versione, senza ritagli aggiuntivi o correzioni. I tempi escludono caricamento e verifica e possono variare. Come nel laboratorio, ogni mappa è portata separatamente da 0 a 100 usando i percentili 2 e 98. Lo scarto è la media delle differenze assolute fra i punti corrispondenti. Sono valori relativi, non distanze in metri. Per rendere visibili gli scarti, solo nel disegno li moltiplichiamo per cinque, fino al bianco.',
              'One run per version without extra crops or edits. Times exclude loading and validation and can vary. As in the lab, each map is scaled separately from 0 to 100 using the 2nd and 98th percentiles. We average the absolute differences at matching points. These are relative values, not distances in metres. Only the difference image multiplies them by five, capped at white.');
        sheet.results(a.info,b.info,$('meanGap').textContent,w,h);
        $('comparison').hidden=false;
        $('comparison').scrollIntoView({block:'start'});
    }
    function controls(){
        const ready=!!models.q8 && !!models.fp32;
        for(const v of variants) $('get-'+v).hidden=!!models[v];
        for(const v of variants){
            $('get-'+v).disabled=!!task || !!models[v];
            $('save-'+v).disabled=!!task || !models[v];
        }
        $('worksheet').disabled=!!task;
        $('dropModels').disabled=!!task;
        $('cancelModels').hidden=!task;
        $('compareModels').disabled=!!task||!ready;
        $('fileGap').textContent=ready?'FP32 · '+number(models.fp32.bundle.size/models.q8.bundle.size,2)+' × Q8 · '+size(models.fp32.bundle.size-models.q8.bundle.size)+t(' in più',' more'):'';
    }
    async function run(action,files){
        if(task)return;
        if(!sheet.beforeRun())return;
        task=new AbortController();
        const {signal}=task;
        const msg=$('modelMessage');
        controls();
        try{
            if(action==='test'){
                sheet.resetResults();
                $('comparison').hidden=true;
                disposeWorker();
                releaseSAM09();
                const pixels=rasterCrop([0,0,1,1]);
                const results=[];
                for(const v of variants){
                    msg.textContent=t('Calcolo in corso','Computing')+' · '+v.toUpperCase()+'…';
                    results.push(await compute(models[v],pixels,signal));
                    signal.throwIfAborted();
                }
                display(...results,pixels);
                msg.textContent=t('Confronto completato','Comparison complete');
            }else{
                msg.textContent=t('Preparazione e verifica…','Preparing and verifying…');
                const api=await import('./model-package.mjs');
                if(action==='open' && files.length>2)throw Error('Count');
                for(const file of files){
                    signal.throwIfAborted();
                    const model=file ? await api.importPackage(file,signal) :
                        modelPanel.current()?.dtype===action ? modelPanel.current() : await api.prepare(action,null,signal);
                    signal.throwIfAborted();
                    await describe(model,file?.name || filename(model.dtype),signal);
                    sheet.resetResults();
                    $('comparison').hidden=true;
                    msg.textContent=models.q8&&models.fp32?t('Entrambi i file sono verificati.','Both files verified.'):
                        model.dtype.toUpperCase()+t(' verificato. Apri anche l’altra versione.',' verified. Open the other version too.');
                }
            }
        }catch(error){
            msg.textContent=signal.aborted?t('Operazione interrotta.','Stopped.'):
                action==='open'?t('File non valido. Scegli uno o due pacchetti .scaimodel del laboratorio.','Invalid file. Choose one or two lab .scaimodel packages.'):
                action==='test'?t('Calcolo non riuscito. Chiudi le altre schede e riprova.','Computation failed. Close other tabs and retry.'):
                t('Modello non disponibile. Prova ad aprire il file locale.','Model unavailable. Try opening a local file.');
        }finally{
            task=null;
            controls();
        }
    }
    const filename=v=>'Depth-Anything-V2-Small-'+v+'.scaimodel';
    function clear(){
        sheet.clear();
        task?.abort();
        models={};
        dialog.querySelectorAll('canvas').forEach(c=>{c.onclick=c.onkeydown=null;c.width=c.height=0;});
    }
    dialog.onclose=clear;
    window.addEventListener('pagehide',()=>dialog.close());
    $('openModels').onclick=()=>{
        if(task||busy||loadingSource12||modelPanel.pending()||!original)return;
        layout();
        controls();
        sheet.start();
        $('worksheet').onclick=()=>sheet.open();
        labJournal.decorate($('reviewSheet'));
        $('reviewSheet').onclick=()=>sheet.open(true);
        $('closeModels').onclick=()=>{if(sheet.canClose())dialog.close();};
        dialog.oncancel=event=>{if(!sheet.canClose())event.preventDefault();};
        $('cancelModels').onclick=()=>task?.abort();
        $('compareModels').onclick=()=>run('test');
        const picker=$('modelFiles'),drop=$('dropModels');
        drop.onclick=()=>picker.click();
        picker.onchange=()=>{
            const files=Array.from(picker.files);
            picker.value='';
            if(files.length)run('open',files);
        };
        dialog.ondragover=e=>e.preventDefault();
        dialog.ondrop=e=>{
            e.preventDefault();
            if(e.dataTransfer.files.length)run('open',Array.from(e.dataTransfer.files));
        };
        for(const v of variants){
            $('get-'+v).onclick=()=>run(v,[null]);
            $('save-'+v).onclick=()=>download(models[v].bundle,filename(v));
        }
        dialog.showModal();
        dialog.scrollTop=0;
    };
})();
