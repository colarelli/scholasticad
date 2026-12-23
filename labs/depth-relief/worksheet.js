// A worksheet belongs to one open comparison. Only explicit saves enter the journal.
function createWorksheet(t,number){
    const sheet=document.createElement('dialog');
    sheet.id='modelSheet';
    sheet.setAttribute('aria-labelledby','sheetTitle');
    document.body.append(sheet);
    let files, points, result, changed, saved;
    const field=(id,label,limit=500)=>`<label>${label}
        <textarea rows="2" maxlength="${limit}" id="${id}"></textarea></label>`;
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
            $('value'+k).textContent=points[k]||t('Tocca la mappa e registra il punto.','Tap a map and record the point.');
            $('point'+k).textContent=(points[k]?t('Sostituisci','Replace'):t('Registra','Record'))+' '+k;
        }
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
            if(points[k]||name)text.push(k+' '+name+' · '+(points[k]||t('Punto non registrato','Point not recorded')));
        }
        add('observations',t('Osservazioni','Observations'));
        add('choice',t('Scelta','Choice'));
        const error=labJournal.append($('sheetAuthors').value.split(','),text.join('\n'));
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
        for(const input of sheet.querySelectorAll('input,textarea')){
            const copy=document.createElement('div');
            copy.className='printAnswer';
            copy.textContent=input.value;
            input.after(copy);
        }
    });
    window.addEventListener('afterprint',()=>sheet.querySelectorAll('.printAnswer').forEach(el=>el.remove()));
    return {
        start, clear, resetResults,
        open(){update();sheet.showModal();sheet.scrollTop=0;},
        canClose:()=>!changed||confirm(t('Chiudere e perdere la scheda non salvata?','Close and discard the unsaved worksheet?')),
        beforeRun:()=>!result||!changed||confirm(t('Una nuova prova cancella punti e osservazioni non salvati. Continuare?','A new test clears unsaved points and observations. Continue?')),
        file(v,bytes,largest){files[v]={mb:number(bytes/1e6,2),largest};},
        results(q,f,mean,w,h){
            result={mean,q8:number(q.inferenceMs/1000,2)+' s',fp32:number(f.inferenceMs/1000,2)+' s',
                settings:'CPU / WASM · '+q.input.join(' × ')+' px → '+w+' × '+h};
            update();
        },
        record(k,x,y,reading){
            points[k]='(x '+x+', y '+y+') · '+reading;
            markChanged();
            update();
        }
    };
}
