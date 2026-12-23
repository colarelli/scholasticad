// The static classroom kit uses the same controls without booting the CAD.
(() => {
    // As in the CAD, the compact desktop bar frees space for the commands.
    const compact = matchMedia('(min-width:851px) and (max-width:1100px)');
    const name = $('projectName');
    function placeName() {
        if (compact.matches) $('projectTitle').after(name);
        else document.querySelector('.lab-navbar .navbar-header').append(name);
    }
    compact.addEventListener('change',placeName);
    placeName();

    const fullscreen = $('fullscreen');
    function reflectFullscreen() {
        const label = labText(document.fullscreenElement ? 'header.exit' : 'header.fullscreen');
        fullscreen.title = label;
        fullscreen.setAttribute('aria-label',label);
    }
    fullscreen.disabled = !document.fullscreenEnabled;
    fullscreen.onclick = async () => {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
        } catch {
            status(labSource('header.screenError'),true);
        }
    };
    document.addEventListener('fullscreenchange',reflectFullscreen);
    document.addEventListener('lab-language-change',reflectFullscreen);
    reflectFullscreen();

    function commands(trigger, id, actions, prepare) {
        const dialog = $(id);
        $(trigger).onclick = () => {
            if (prepare) prepare(dialog);
            dialog.showModal();
        };
        dialog.querySelector('form').onsubmit = event => {
            event.preventDefault();
            dialog.close();
            actions[event.submitter?.value]?.();
        };
    }
    const lesson = () => $('lessonLink').click();
    commands('newProject','newDialog',{
        image: () => {showPhase(1); $('upload').click();},
        sample: () => {showPhase(1); load('disegno');}
    });
    commands('lab-collaboration','exchangeDialog',{
        project: () => $('projectMenu').click(),
        stl: () => $('saveSTL').click()
    }, dialog => {
        dialog.querySelector('[value=stl]').disabled = busy || $('saveSTL').disabled;
    });
    const phases = [...document.querySelectorAll('#phases button')];
    const next = $('nextPhase');
    const feedback = $('feedback');
    const generate = $('generate');
    const controls = $('stop');
    // Keep progress, cancellation and errors visible during subject selection too.
    const messages = [controls,$('depthLoader'),$('progress'),$('aiStatus'),generate.querySelector('.timing09')];
    const main = document.querySelector('main');
    const editors = [...$('editBar').querySelectorAll('[data-edit]')];
    function selectEditor(name) {
        main.dataset.editor=name;
        for(const button of editors) button.setAttribute('aria-pressed',String(button.dataset.edit===name));
        requestAnimationFrame(()=>{drawSource();safeDraw09();});
    }
    for(const button of editors) button.onclick=()=>selectEditor(button.dataset.edit);
    $('backGenerate').onclick=()=>showPhase(2);
    function label(node,key){
        node.dataset.labText=key;
        node.textContent=labText(key);
    }
    function syncStage(){
        const phase=Number(main.dataset.phase);
        const manual=!raw;
        phases.forEach((button,i)=>button.disabled=busy||loadingSource12||(i>0&&!original));
        main.classList.toggle('manual',manual);
        label($('infer').querySelector('span'),isNeural12()?'stage.again':'generate.ai.relief');
        next.disabled=!original||busy||loadingSource12;
        if(phase===2){
            label(next.querySelector('span'),manual?'stage.skip':'stage.edit');
        }
        const edited=manual?'stage.manual':isNeural12()?'composite.relief':'view.mapEdit';
        label($('editVersion'),edited);
        label($('outputVersion'),mode==='art'?edited:mode==='graphic'?'artwork.only':
            mode==='multi'?'multiscale.ai':isNeural12()?'ai.only':isReference12()?'reference.only':'map.only');
    }
    document.addEventListener('lab-view-change',syncStage);
    function showPhase(number) {
        if(number===3 && mode!=='art'){
            if(busy) return;
            mode='art';
            ui();
            schedule();
        }
        main.dataset.phase=number;
        phases.forEach((button,i)=>{
            if (i+1===number) button.setAttribute('aria-current','step');
            else button.removeAttribute('aria-current');
        });
        next.hidden = number===4;
        if (!next.hidden) {
            const label=next.querySelector('span');
            label.dataset.labText=phases[number].querySelector('span').dataset.labText;
            label.textContent=labText(label.dataset.labText);
            next.onclick=()=>showPhase(number+1);
        }
        syncStage();
        if (number===2) $('depthFirstUse').after(...messages);
        else feedback.replaceChildren(...messages);
        if (number===4) $('printPanel').open=true;
        requestAnimationFrame(()=>{
            if (number===1 || number===3) drawSource();
            if (number!==1) safeDraw09();
            if (number===4) updatePrint();
        });
        window.scrollTo(0,0);
    }
    phases.forEach((button,i)=>button.onclick=()=>showPhase(i+1));
    $('resume').onclick=()=>$('projectMenu').click();
    $('printExport').onclick=()=>$('saveSTL').click();
    function syncExport(){ $('printExport').disabled=$('saveSTL').disabled; }
    new MutationObserver(syncExport).observe($('saveSTL'),{attributes:true,attributeFilter:['disabled']});
    syncExport();
    document.addEventListener('lab-project-opened',()=>{
        selectEditor('shape');
        showPhase(mode==='art'?3:2);
    });
    const drop = $('dropImage');
    function syncSource() {
        document.querySelector('main').classList.toggle('empty', !original);
        phases.slice(1).forEach(button=>button.disabled=!original||busy);
        next.disabled=!original;
        if(!original) $('saveSTL').disabled=true;
    }
    drop.onclick=()=>$('file').click();
    drop.ondragover=event=>{event.preventDefault();drop.classList.add('over');};
    drop.ondragleave=()=>drop.classList.remove('over');
    drop.ondrop=event=>{
        event.preventDefault();
        drop.classList.remove('over');
        const files=event.dataTransfer.files;
        if(files.length===1) uploadFile(files[0]);
        else status(labText('start.invalid'),true);
    };
    document.addEventListener('lab-source-change',syncSource);
    document.addEventListener('lab-project-opened',syncSource);
    document.addEventListener('lab-source-change',()=>selectEditor('shape'));
    selectEditor('shape');
    syncSource();
    showPhase(1);
    const kit = $('classKit');
    commands('lab-classroom','classDialog',{
        lesson,
        kit: () => {
            if (original) showPhase(2);
            kit.open = true;
            kit.scrollIntoView({block:'center'});
            kit.querySelector('summary').focus({preventScroll:true});
        }
    }, dialog => {
        dialog.querySelector('[value=kit]').hidden = !kit || !original;
    });
})();
