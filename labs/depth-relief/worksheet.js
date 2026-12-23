// A worksheet belongs to one open comparison. Only explicit saves enter the journal.
function createWorksheet(t,number){
    const sheet=document.createElement('dialog');
    sheet.id='modelSheet';
    sheet.setAttribute('aria-labelledby','sheetTitle');
    document.body.append(sheet);
    let files, points, result, changed, saved;
    const field=(id,label,limit=500)=>`<label>${label}
        <textarea rows="2" maxlength="${limit}" id="${id}"></textarea></label>`;
    // Capture only the rendered depth maps, never the source photo or model files.
    function preview(){
        const canvas=$('mapPreview');
        canvas.hidden=!$('attachMaps').checked;
        if(canvas.hidden)return;
        const {width:w,height:h}=$('map-q8');
        const scale=Math.min(344/w,320/h);
        const width=w*scale,height=h*scale;
        canvas.width=720;
        canvas.height=Math.ceil(height)+48;
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='#153447';
        ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.textAlign='center';
        ctx.textBaseline='middle';
        ctx.font='bold 20px sans-serif';
        for(const [i,v] of ['q8','fp32'].entries()){
            const mid=180+i*360;
            ctx.fillStyle='white';
            ctx.fillText(v.toUpperCase(),mid,20);
            ctx.drawImage($('map-'+v),mid-width/2,40,width,height);
            const labels=[];
            for(const [key,{x,y}] of Object.entries(points)){
                const px=mid-width/2+(x+.5)*scale, py=40+(y+.5)*scale;
                const lx=clamp(px,mid-158,mid+158);
                let ly=clamp(py+(py<40+height/2?31:-31),18,canvas.height-18);
                if(labels.some(p=>Math.hypot(p.lx-lx,p.ly-ly)<36)){
                    ly=clamp(py+(ly>py?-31:31),18,canvas.height-18);
                }
                labels.push({key,px,py,lx,ly});
            }
            if(labels.length===2 && Math.hypot(labels[0].lx-labels[1].lx,labels[0].ly-labels[1].ly)<36){
                labels[1].lx+=labels[1].lx>mid?-42:42;
            }
            for(const {key,px,py,lx,ly} of labels){
                const color=key==='A'?'#ad1150':'#006577';
                ctx.beginPath();
                ctx.moveTo(px,py);
                ctx.lineTo(lx,ly);
                for(const [stroke,size] of [['white',6],[color,3]]){
                    ctx.strokeStyle=stroke;
                    ctx.lineWidth=size;
                    ctx.stroke();
                }
                for(const [cx,cy,r] of [[lx,ly,15],[px,py,4]]){
                    ctx.beginPath();
                    ctx.arc(cx,cy,r,0,Math.PI*2);
                    ctx.strokeStyle='white';
                    ctx.lineWidth=2;
                    ctx.stroke();
                    ctx.fillStyle=color;
                    ctx.fill();
                }
                ctx.fillStyle='white';
                ctx.fillText(key,lx,ly);
            }
        }
    }
    function start(){
        clear();
        sheet.innerHTML=`
        <div class="fileHead">
            <h2 id="sheetTitle">${t('Scheda di lavoro','Worksheet')} · Q8 / FP32</h2>
            <button id="returnModels">${t('Torna al confronto','Back to comparison')}</button>
        </div>
        <div class="fileBody">
            <div class="sheetRow">
                <label>${labText('journal.authors')}<input id="sheetAuthors" maxlength="160" required></label>
                <label>${t('Foto o esempio','Photo or sample')}<input id="sheetPhoto" maxlength="140"></label>
            </div>
            <h3>01 · ${t('Esplora i file','Explore the files')}</h3>
            <table><thead><tr><th>${t('Versione','Version')}</th><th>MB</th><th>${t('File più grande','Largest file')}</th><th>${t('Calcolo','Run time')}</th></tr></thead>
            <tbody id="fileRows"></tbody></table>
            <h3>02 · ${t('Prima della prova','Before the test')}</h3>
            ${field('prediction',t('Dove ti aspetti la differenza maggiore? Perché?','Where do you expect the biggest difference? Why?'))}
            <h3>03 · ${t('Leggi le mappe','Read the maps')}</h3>
            <p id="sheetMean"></p>
            <div class="sheetRow">${['A','B'].map(k=>`<label>${t('Punto','Point')} ${k}<input id="place${k}" maxlength="80" placeholder="${t('Nome del dettaglio','Detail name')}"><span id="value${k}"></span></label>`).join('')}</div>
            <div id="mapOption" hidden>
                <label><input id="attachMaps" type="checkbox"> ${t('Allega le due mappe in formato ridotto con i punti registrati','Attach small copies of both maps with recorded points')}</label>
                <canvas hidden id="mapPreview" role="img" aria-label="${labText('journal.maps')}"></canvas>
            </div>
            ${field('observations',t('Che cosa hai osservato? Come controlleresti la stima?','What did you observe? How would you check the estimate?'),700)}
            <h3>04 · ${t('Scegli e spiega','Choose and explain')}</h3>
            ${field('choice',t('Quale versione useresti su dieci PC? Quanto spazio risparmieresti con Q8?','Which version would you use on ten PCs? How much space would Q8 save?'))}
            <div class="sheetActions">
                <button id="saveSheet">${t('Salva nel diario','Save to journal')}</button>
                <button id="printSheet">${labText('journal.print')}</button>
                <span role="status" id="sheetStatus"></span>
                <p>${t('La traccia include autori, misure e testi. Chi riceve il progetto può leggerla.','The entry includes authors, measurements and text. Anyone receiving the project can read it.')}</p>
            </div>
        </div>`;
        $('sheetPhoto').value=sourceName.slice(0,140);
        $('returnModels').onclick=()=>sheet.close();
        labJournal.decorate($('saveSheet'));
        $('attachMaps').onchange=()=>{
            $('attachMaps').dataset.chosen='yes';
            preview();
        };
        $('saveSheet').onclick=save;
        $('printSheet').onclick=()=>window.print();
        sheet.oninput=markChanged;
        update();
    }
    function clear(){
        if(sheet.open)sheet.close();
        sheet.replaceChildren();
        files={};points={};result=null;changed=false;saved=false;
    }
    function markChanged(){
        changed=true;
        saved=false;
        $('sheetStatus').textContent='';
        $('saveSheet').disabled=!result;
    }
    function update(){
        const rows=$('fileRows');
        rows.replaceChildren();
        for(const v of ['q8','fp32']){
            const row=rows.insertRow();
            for(const value of [v.toUpperCase(),files[v]?.mb,files[v]?.largest,result?.[v]]){
                row.insertCell().textContent=value||'—';
            }
        }
        $('sheetMean').textContent=result?.mean||t('Torna al confronto, carica i due file e calcola le mappe. Le misure appariranno qui.','Return to the comparison, load both files and run the test. Measurements will appear here.');
        for(const k of ['A','B']){
            $('value'+k).textContent=points[k]?.text||t('Tocca la mappa e registra il punto.','Tap a map and record the point.');
            $('point'+k).textContent=(points[k]?t('Sostituisci','Replace'):t('Registra','Record'))+' '+k;
        }
        $('mapOption').hidden=!result;
        $('saveSheet').disabled=!result||saved;
    }
    function resetResults(){
        if(!result)return;
        points={};result=null;saved=false;
        for(const id of ['placeA','placeB','observations','choice'])$(id).value='';
        changed=!!$('prediction').value.trim();
        $('sheetStatus').textContent='';
        update();
    }
    function save(){
        if(!result||saved)return;
        if(!$('sheetAuthors').value.split(',').some(name=>name.trim())){
            $('sheetStatus').textContent=t('Indica almeno un autore.','Enter at least one author.');
            $('sheetAuthors').focus();
            return;
        }
        const text=[
            'Depth Anything V2 Small · Q8 / FP32 · '+$('sheetPhoto').value.trim(),
            result.settings,
            ...['q8','fp32'].map(v=>v.toUpperCase()+' · '+files[v].mb+' MB · '+files[v].largest+' · '+result[v]),
            result.mean
        ];
        const add=(id,label)=>{if($(id).value.trim())text.push(label+' — '+$(id).value.trim());};
        add('prediction',t('Previsione','Prediction'));
        for(const k of ['A','B']){
            const name=$('place'+k).value.trim();
            if(points[k]||name)text.push(k+' '+name+' · '+(points[k]?.text||t('Punto non registrato','Point not recorded')));
        }
        add('observations',t('Osservazioni','Observations'));
        add('choice',t('Scelta','Choice'));
        const canvas=$('mapPreview');
        const image=$('attachMaps').checked?{
            source:'canvas-capture',width:canvas.width,height:canvas.height,
            dataUrl:canvas.toDataURL('image/jpeg',.78)
        }:null;
        const error=labJournal.append($('sheetAuthors').value.split(','),text.join('\n'),image);
        if(error){
            $('sheetStatus').textContent=error;
            $('sheetAuthors').reportValidity();
            return;
        }
        changed=false;
        saved=true;
        $('saveSheet').disabled=true;
        $('sheetStatus').textContent=t('Traccia aggiunta. Salva il progetto .srelief con il dischetto per conservarla.','Entry added. Save the .srelief project using the disk button to keep it.');
    }
    window.addEventListener('beforeprint',()=>{
        if(!sheet.open)return;
        sheet.querySelectorAll('.printAnswer').forEach(el=>el.remove());
        for(const input of sheet.querySelectorAll('input:not([type=checkbox]),textarea')){
            const copy=document.createElement('div');
            copy.className='printAnswer';
            copy.textContent=input.value;
            input.after(copy);
        }
    });
    window.addEventListener('afterprint',()=>sheet.querySelectorAll('.printAnswer').forEach(el=>el.remove()));
    return {
        start, clear, resetResults,
        open(fromMaps=false){
            update();
            if(result){
                if(fromMaps && !saved && !$('attachMaps').dataset.chosen)$('attachMaps').checked=true;
                preview();
            }
            sheet.showModal();
            sheet.scrollTop=0;
            if(fromMaps && $('sheetAuthors').value.trim())$('mapOption').scrollIntoView({block:'center'});
        },
        canClose:()=>!changed||confirm(t('Chiudere e perdere la scheda non salvata?','Close and discard the unsaved worksheet?')),
        beforeRun:()=>!result||!changed||confirm(t('Una nuova prova cancella punti e osservazioni non salvati. Continuare?','A new test clears unsaved points and observations. Continue?')),
        file(v,bytes,largest){files[v]={mb:number(bytes/1e6,2),largest};},
        results(q,f,mean,w,h){
            result={mean,q8:number(q.inferenceMs/1000,2)+' s',fp32:number(f.inferenceMs/1000,2)+' s',
                settings:'CPU / WASM · '+q.input.join(' × ')+' px → '+w+' × '+h};
            update();
        },
        record(k,x,y,reading){
            points[k]={x,y,text:'(x '+x+', y '+y+') · '+reading};
            markChanged();
            update();
        }
    };
}
