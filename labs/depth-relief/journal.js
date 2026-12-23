// The lab shares the CAD's entry format and validation, without its Angular scene.
const labJournal = (() => {
    const core = window.ScholastiCADProjectJournal;
    const dialog = $('labDiary');
    let notes = [], editing = null;

    // Reuse the same artwork for journal actions anchored to an activity.
    function decorate(button){
        const icon=$('lab-journal').querySelector('svg').cloneNode(true);
        icon.setAttribute('aria-hidden','true');
        button.classList.add('journalAction');
        button.prepend(icon);
    }
    function validate(list = []) {
        if (!Array.isArray(list) || list.length > 200 || core.utf8Bytes(JSON.stringify(list)) > 300000)
            throw new Error('journal');
        return list.map(row => {
            const entry = core.normalizeEntry(row);
            if (!entry || !entry.text || entry.text.length > 4000 || entry.authors.join(', ').length > 320 ||
                (row.image != null && (!entry.image || entry.image.sizeBytes>100000 ||
                    !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(entry.image.dataUrl))) ||
                entry.audio || entry.spjSnapshot) throw new Error('journal');
            return entry;
        });
    }
    function reset(){
        editing=null;
        $('cancelNote').hidden=true;
        $('noteText').value='';
        $('noteError').textContent='';
        $('addNote').textContent=labText('journal.save');
    }
    function draw(){
        const list=$('notes');
        list.replaceChildren();
        if (!notes.length) list.textContent=labText('journal.empty');
        $('printDiary').disabled=!notes.length;
        $('addNote').textContent=labText(editing?'journal.update':'journal.save');
        for (const note of core.newestFirst(notes)){
            const row=document.createElement('article');
            const title=document.createElement('strong');
            title.textContent=note.authors.join(', ')+' · '+new Date(note.createdAt).toLocaleString(document.documentElement.lang);
            const body=document.createElement('p');
            body.textContent=note.text;
            row.append(title,body);
            if(note.image){
                const img=document.createElement('img');
                img.src=note.image.dataUrl;
                img.alt=labText('journal.maps');
                row.append(img);
            }
            function action(key,fn){
                const b=document.createElement('button');
                b.textContent=labText('journal.'+key);
                b.onclick=fn;
                row.append(b);
            }
            action('edit',()=>{
                editing=note;
                $('noteAuthors').value=note.authors.join(', ');
                $('noteText').value=note.text;
                $('cancelNote').hidden=false;
                $('addNote').textContent=labText('journal.update');
                $('noteText').focus();
            });
            action('delete',()=>{
                if(!confirm(labText('journal.confirm')))return;
                notes=notes.filter(n=>n!==note);
                if(editing===note)reset();
                draw();
            });
            list.append(row);
        }
    }
    $('writeNote').onsubmit=event=>{
        event.preventDefault();
        const {entry}=core.createEntry({authors:$('noteAuthors').value.split(','),text:$('noteText').value,image:editing?.image},
            editing?{id:editing.id,now:new Date(editing.createdAt)}:{});
        if(!entry){ $('noteError').textContent=labText('journal.invalid');return; }
        try {notes=validate(editing?notes.map(n=>n===editing?entry:n):[...notes,entry]);}
        catch { $('noteError').textContent=labText('journal.full');return; }
        reset();
        draw();
    };
    $('cancelNote').onclick=reset;
    $('lab-journal').onclick=()=>{draw();dialog.showModal();};
    $('closeDiary').onclick=()=>dialog.close();
    $('printDiary').onclick=()=>window.print();
    function append(authors,text,image){
        const {entry}=core.createEntry({authors,text,image});
        if(!entry)return labText('journal.invalid');
        try { validate([...notes,entry]); }
        catch {return labText('journal.full');}
        // Retain existing entry references, including any open editing draft.
        notes.push(entry);
        return '';
    }
    return {decorate,append,entries:()=>notes,hasWork:()=>notes.length>0 || !!$('noteText').value.trim(),validate,replace(list){
        notes=list;
        $('noteAuthors').value='';
        reset();
        draw();
    }};
})();
