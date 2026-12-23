'use strict';
const get = id => document.getElementById(id);
const lang = get('language');
const url = new URL(location.href);
const standaloneFile = url.protocol === 'file:';
get('back').hidden = standaloneFile;
lang.value = (url.searchParams.get('lang') || navigator.language).startsWith('it') ? 'it' : 'en';
const t = (it, en) => lang.value === 'it' ? it : en;
const format = value => value.toLocaleString(lang.value, {maximumFractionDigits: 3});
const article = document.querySelector('article');
const nav = document.querySelector('nav');
// Preserve published links #1–#5. The new introduction has its own anchor.
let step = /^#[1-5]$/.test(location.hash) ? Number(location.hash.slice(1))-1 : -1;
let local = false;
let depth = false, sample = 8, weight = 1, bits = 2, answer = -1;

// These diagrams use invented examples. They never read the student's project.
function scene(showDepth = depth) {
    const colors = showDepth ? ['#122d43','#37576b','#6f929e','#a6bfc7','#f7fcfc']
        : ['#b4e1e6','#82b5af','#d88555','#f6cc92','#16685f'];
    const [sky,hills,tower,wall,tree] = colors;
    return `<svg role="img" aria-label="${t('Un cipresso copre parte del muro, che nasconde la base della torre.','A cypress hides part of a wall that covers the base of a tower.')}" viewBox="0 0 420 268">
    <rect width="420" height="268" fill="${sky}"/>
    <circle cx="84" cy="68" r="31" fill="${showDepth ? sky : '#fff1bb'}"/>
    <path d="M0 152 Q66 76 162 145 T341 126 L420 78 V268 H0Z" fill="${hills}"/>
    <g fill="${tower}"><path d="M240 172V62h-9L279 20l48 42h-9v110Z"/>
    <path d="M230 65h98v10h-98Z"/></g>
    <g fill="#183c49" opacity=".65"><path d="M257 124V98a8 8 0 0116 0v26Zm28 0V98a8 8 0 0116 0v26Z"/></g>
    <path fill="${wall}" fill-rule="evenodd" d="M0 143H420V268H0ZM106 268v-46a43 43 0 0186 0v46Zm163 0v-46a43 43 0 0186 0v46Z"/>
    <path d="M0 152H420 M0 167H420 M0 219H101 M197 219H264 M360 219H420" stroke="#183c49" stroke-width="4" opacity=".23"/>
    <g fill="${tree}"><path d="M76 268v-42Q25 233 82 75q50 151 6 151v42Z"/><path d="M239 268v-34Q201 234 245 110q40 124 6 124v34Z"/></g>
    </svg>`;
}

function diagram(title, body) {
    return `<svg viewBox="0 0 420 206" role="img" aria-label="${title}">${body}</svg>`;
}

function experiment() {
    const output = get('result');
    const chart = get('chart');
    if(step===-1){
        const route=local
            ? [t('File del modello','Model file'),t('Download o chiavetta USB','Download or USB drive'),t('Il tuo PC','Your computer'),t('Foto → modello → mappa','Photo → model → map')]
            : [t('Il tuo dispositivo','Your device'),t('Messaggio via Internet','Message over the internet'),t('Server della chat','Chat server'),t('Modello → risposta','Model → reply')];
        chart.innerHTML='<div class="route"><strong>'+route[0]+'</strong><span>↓ '+route[1]+'</span><strong>'+route[2]+'<small>'+route[3]+'</small></strong></div>';
        get('cloud').setAttribute('aria-pressed',String(!local));
        get('local').setAttribute('aria-pressed',String(local));
        output.textContent=local?t('Il PC usa il modello qui. La foto rimane sul dispositivo.','Your PC runs the model here. The photo stays on this device.'):t('In questo esempio il server riceve il messaggio, calcola la risposta e te la invia.','In this example the server receives your message, computes a reply and sends it back.');
    } else if (step === 0) {
        chart.innerHTML = scene();
        get('switch').setAttribute('aria-pressed', depth);
        get('switch').textContent = depth ? t('Rivedi il disegno','Show drawing') : t('Mostra la profondità','Show depth');
        output.textContent = depth ? t('Chiaro = vicino. Scuro = lontano.','Light = near. Dark = far.') : t('Che cosa copre la base della torre?', 'What hides the base of the tower?');
    } else if (step === 1) {
        let tiles = '';
        for (let i=0; i<10; i++) {
            const isTower = i < sample;
            tiles += `<g transform="translate(${i%5*84+3} ${Math.floor(i/5)*100+6})">
              <rect width="77" height="90" rx="8" fill="${isTower ? '#ffe4be' : '#bce4e4'}"/>
              ${isTower ? '<path fill="#af5632" d="M20 78V33h-6L39 10l25 23h-6v45ZM33 45h11v14H33Z" fill-rule="evenodd"/>' :
                '<path d="M8 75V37h61v38H56V58a17.5 17.5 0 00-35 0v17Z" fill="#126c73"/>'}
            </g>`;
        }
        output.textContent = t('Torri: ','Towers: ') + sample + t(' · Ponti: ',' · Bridges: ') + (10-sample);
        chart.innerHTML = diagram(output.textContent, tiles);
    } else if (step === 2) {
        const predicted = weight * 3;
        const goal = 6;
        chart.innerHTML = diagram(t('Confronto fra previsione ed esempio','Prediction versus example'),
            [predicted,goal].map((v,i) => `<g transform="translate(6 ${i*91+12})">
            <text y="17">${i ? t('Valore di esempio','Example value') : t('Previsione','Prediction')} · ${format(v)}</text>
            <rect y="30" width="408" height="30" rx="5" fill="#d4e5e8"/>
            <rect y="30" width="${v*34}" height="30" rx="5" fill="${i?'#10717b':'#b62661'}"/></g>`).join(''));
        output.textContent = '3 × ' + format(weight) + ' = ' + format(predicted) + t(' · Errore: ',' · Error: ') + format(Math.abs(predicted-goal));
    } else if (step === 3) {
        const levels = 2 ** bits;
        const round = x => Math.round(x*(levels-1))/(levels-1);
        const points = Array.from({length:401}, (_,i) => (10+i)+','+(188-round(i/400)*170)).join(' ');
        chart.innerHTML = diagram(t('Una retta e la sua approssimazione a gradini','A straight line and its stepped approximation'),
            `<path d="M10 18V188H410" stroke="#8daeb6" fill="none"/>
            <path d="M10 188L410 18" stroke="#11777c" stroke-dasharray="7 5" stroke-width="3"/>
            <polyline points="${points}" stroke="#b62661" stroke-width="3" fill="none"/>
            <circle cx="158" cy="${188-round(.37)*170}" r="6" fill="#b62661"/>
            <text x="16" y="25">${bits} bit · ${levels} ${t('livelli','levels')}</text>`);
        output.textContent = format(.37) + ' → ' + format(round(.37)) + t(' · Errore: ',' · Error: ') + format(Math.abs(.37-round(.37)));
    } else {
        const feedback = [
            t('Esatto. La sovrapposizione è un indizio visibile. Puoi controllarlo sul disegno originale.','Correct. Overlap is a visible clue. Check it in the original drawing.'),
            t('Serve una scala o una misura indipendente. La mappa ordina i piani senza indicare i metri.','You need a scale or an independent measurement. The map orders surfaces without giving distances in metres.'),
            t('Una forma può suggerire un’epoca. Per datarla servono altre fonti, per esempio documenti o iscrizioni.','A shape can suggest a period. Dating it requires other sources such as records or inscriptions.')
        ];
        output.textContent = feedback[answer] || '';
        article.querySelectorAll('[data-answer]').forEach((button,i) => button.setAttribute('aria-pressed', i === answer));
    }
}

function slider(id,label,min,max,value,increment=1) {
    return `<label for="${id}">${label}</label><input id="${id}" type="range" min="${min}" max="${max}" step="${increment}" value="${value}">`;
}
function chapters() {
    return [
        {
            name:t('Modello','Model'),
            title:t('Che cosa scarichi quando usi l’AI?', 'What do you download when you use AI?'),
            body:t('Quando scrivi a una chat, spesso un computer lontano, il <strong>server</strong>, prepara la risposta. Sul tuo telefono leggi il risultato. Dove si trova la parte che ha imparato dagli esempi?', 'When you use a chat, a distant computer called a <strong>server</strong> often prepares the reply. You read the result on your phone. Where is the part that learned from examples?'),
            idea:t('Quella parte si chiama <strong>modello</strong>. Nel laboratorio scarichi sul PC un modello diverso, che stima la profondità di una foto. Se usi il kit della scuola, il file è già incluso. Prova i due pulsanti.', 'That part is called a <strong>model</strong>. In this lab you download a different model to your PC. It estimates depth in a photo. The classroom kit already includes the file. Try both buttons.'),
            control:'<div class="tools"><button id="cloud">'+t('Chat online','Online chat')+'</button><button id="local">'+t('Laboratorio sul PC','Lab on your PC')+'</button></div>',
            caption:t('Simulazione. Questa pagina funziona anche senza il modello.','Simulation. This page works without the model.'),
            more:t('Modelli diversi svolgono compiti diversi. Una chat può generare testo. Depth Anything V2 Small produce una mappa. Il file .scaimodel contiene la rete già addestrata e i dati per usarla. Il browser esegue i calcoli. Se il kit contiene già i file, può farlo senza Internet.', 'Different models perform different tasks. A chat can generate text. Depth Anything V2 Small produces a map. A .scaimodel file contains the trained network and information needed to run it. The browser does the calculations. The classroom kit includes the files so it can work offline.'),
            task:t('In Genera apri «Esplora e confronta Q8 e FP32». Se il docente ha portato un file .scaimodel, guardane nome e dimensioni, poi caricalo. Confrontalo con il progetto .srelief e la forma .stl. Quale file puoi riusare per una foto completamente diversa?', 'In Generate, open “Explore and compare Q8 and FP32”. If your teacher has a .scaimodel file, check its name and size and load it. Compare it with the .srelief project and the .stl shape. Which file can you reuse with a completely different photo?')
        },
        {
            name:t('Immagine','Image'),
            title:t('Quale oggetto è più vicino?', 'Which object is closer?'),
            body:t('Guarda il cipresso, il muro e la torre. Prima di premere il pulsante, mettili in ordine dal più vicino al più lontano. Quale indizio hai usato?',
                'Look at the cypress, the wall and the tower. Before pressing the button, put them in order from nearest to farthest. Which clue did you use?'),
            idea:t('Un <strong>modello di AI</strong> è una regola di calcolo appresa da esempi. In chat può prevedere come prosegue una frase. Qui, dai colori dei pixel, stima la profondità di ogni punto. Usare ciò che ha imparato si chiama <strong>inferenza</strong>.',
                'An <strong>AI model</strong> is a computational rule learned from examples. In a chat it can predict how a sentence continues. Here it estimates depth at each point from pixel colours. Using what it learned is called <strong>inference</strong>.'),
            control:'<div class="tools"><button id="switch"></button></div>',
            caption:t('Simulazione disegnata a mano. Nel laboratorio la rete calcola una mappa a partire dalla tua foto.', 'Hand-drawn simulation. In the lab a neural network computes a map from your photo.'),
            more:t('La torre continua dietro il muro? Da questo punto di vista la base è nascosta. Diverse scene tridimensionali possono dare la stessa immagine. Depth Anything stima una profondità relativa. Quando scegli 7 mm nel CAD decidi quanto far sporgere il rilievo.',
                'Does the tower continue behind the wall? Its base is hidden from this viewpoint. Different 3D scenes can produce the same image. Depth Anything estimates relative depth. Choosing 7 mm in CAD sets the height of your relief.'),
            task:t('Copri la parte bassa del disegno. Quale indizio hai perso? Cerca una sovrapposizione simile in un dipinto.', 'Cover the lower part of the drawing. Which clue did you lose? Find a similar overlap in a painting.')
        },
        {
            name:t('Dati','Data'),
            title:t('Che cosa manca alla raccolta?', 'What is missing from the collection?'),
            body:t('Immagina di insegnare a una macchina a distinguere torri e ponti. Hai dieci fotografie. Sposta il cursore finché restano solo torri. Come potrebbe imparare a riconoscere un ponte?', 'Imagine teaching a machine to tell towers from bridges. You have ten photographs. Move the slider until only towers remain. How could it learn to recognise a bridge?'),
            idea:t('Una raccolta organizzata di esempi è un <strong>insieme di dati</strong>, o dataset. Se tutti i ponti sono fotografati di giorno e tutte le torri di notte, il modello potrebbe imparare a guardare il cielo invece della forma.', 'An organised collection of examples is a <strong>dataset</strong>. If every bridge is photographed in daylight and every tower at night, the model might learn to look at the sky instead of the shape.'),
            control:slider('sample',t('Quante torri su dieci?', 'How many towers out of ten?'),0,10,sample),
            caption:t('Esempio inventato. Anche con cinque torri e cinque ponti, ripetere due immagini lascia fuori molte forme.', 'Invented example. Even with five towers and five bridges, repeating two images leaves out many shapes.'),
            more:t('Durante l’addestramento gli esempi servono per modificare il modello. Per valutarlo tieni da parte immagini mai usate, comprese scene difficili. Due ritagli della stessa foto nei due gruppi possono far sembrare il risultato migliore del reale.', 'Training examples are used to adjust the model. To evaluate it, set aside unseen images including difficult scenes. Putting two crops of the same photo in both groups can make performance look better than it is.'),
            task:t('In un archivio storico trovi molte cartoline della piazza e poche foto dei cortili. Chi ha scelto cosa conservare? Quali luoghi rischiano di sparire dal racconto della città?', 'An archive has many postcards of the main square and few photos of courtyards. Who chose what to preserve? Which places might disappear from the story of the town?')
        },
        {
            name:t('Pesi','Weights'),
            title:t('Che cosa impara un modello?', 'What does a model learn?'),
            body:t('Prova ad addestrare un modello minuscolo. Riceve 3, lo moltiplica per un numero chiamato <strong>peso</strong> e deve ottenere 6. Sposta il peso fino ad azzerare l’errore.', 'Train a tiny model. It takes 3, multiplies it by a number called a <strong>weight</strong> and needs to produce 6. Adjust the weight until the error is zero.'),
            idea:t('In una rete neurale un algoritmo modifica molti pesi per ridurre gli errori sugli esempi. È l’<strong>addestramento</strong>. Il file .scaimodel contiene i pesi già appresi e le istruzioni per usarli. Aprire una foto nel laboratorio lascia quei pesi invariati.', 'In a neural network an algorithm adjusts many weights to reduce errors on examples. This is <strong>training</strong>. A .scaimodel file contains learned weights and settings. Opening a photo in the lab leaves those weights unchanged.'),
            control:slider('weight',t('Cambia il peso','Adjust the weight'),0,4,weight,.25),
            caption:t('La barra rosa segue la previsione. Quella verde mostra l’obiettivo. L’errore è la distanza tra le due estremità.', 'Pink shows the prediction. Green shows the target. The error is the gap between the ends.'),
            more:t('Qui usiamo y = w × x e l’errore assoluto |y − 6|. Anche y = x + 3 funziona per x = 3. Con x = 4 le due regole danno 8 e 7. Un solo esempio riuscito non basta per scegliere una regola.', 'We use y = w × x and absolute error |y − 6|. The rule y = x + 3 also works at x = 3. At x = 4 the two rules give 8 and 7. One successful example cannot decide between them.'),
            task:t('Nel laboratorio esporta un modello e una mappa PNG. Quale dei due file cambia se scegli una foto diversa e conservi gli stessi pesi?', 'Export a model and a PNG map. Which file changes when you choose a different photo and keep the same weights?')
        },
        {
            name:t('Quantizzazione','Quantization'),
            title:t('Quanto pesa un numero?', 'How much space does a number need?'),
            body:t('Immagina un righello con poche tacche. Per scrivere un valore devi scegliere la tacca più vicina. Questa è l’idea della <strong>quantizzazione</strong>. Prova a rappresentare ' + format(.37) + ' con più o meno tacche.', 'Imagine a ruler with just a few marks. To record a value you must pick the nearest mark. This is the idea behind <strong>quantization</strong>. Try representing 0.37 with more or fewer marks.'),
            idea:t('Più tacche hai, più piccoli diventano i gradini. Le tacche costano spazio. Per questo trovi due versioni del modello. <strong>Q8</strong> occupa circa 27 MB e <strong>FP32</strong> circa 99 MB. Quale copieresti su dieci PC?', 'More marks make the steps smaller. Storing finer values takes space. We have two versions of the model. <strong>Q8</strong> takes about 27 MB and <strong>FP32</strong> about 99 MB. Which would you copy to ten PCs?'),
            control:slider('bits',t('Bit per numero','Bits per number'),2,8,bits),
            caption:t('Verde tratteggiato = valori originali. Rosa = valori arrotondati. Qui simuliamo una scala uniforme da 0 a 1.', 'Dashed green = original values. Pink = rounded values. This simulates a uniform scale from 0 to 1.'),
            more:t('Un bit ha due stati. Con b bit abbiamo 2ᵇ livelli. Q8 rappresenta molti pesi con 8 bit, fino a 256 livelli. FP32 usa numeri in virgola mobile a 32 bit. In questo esempio la distanza tra due livelli è 1 / (2ᵇ − 1). Il peso reale di un file include anche la struttura della rete e altri dati. La qualità della mappa va controllata sulle immagini, non si deduce dai MB.', 'A bit has two states. With b bits there are 2ᵇ levels. Q8 represents many weights with 8 bits, up to 256 levels. FP32 uses 32-bit floating-point numbers. Here the spacing is 1 / (2ᵇ − 1). A real file also contains the network structure and other data. Check map quality on images. File size alone cannot tell you.'),
            task:t('Confronta 7 e 8 bit. L’errore sul singolo numero può aumentare anche quando i livelli diventano più fitti. Perché? Osserva dove cade la tacca più vicina.', 'Compare 7 and 8 bits. The error for one number can increase even with more levels. Why? Look at where the nearest mark falls.')
        },
        {
            name:t('Verifica','Check'),
            title:t('Di che cosa ti puoi fidare?', 'What can you trust?'),
            body:t('Una classe vuole ricostruire una piazza da una fotografia d’epoca. Usate il disegno come prova. Quale affermazione potete sostenere guardando solo l’immagine?', 'A class wants to reconstruct a square from an old photograph. Use the drawing as a test. Which claim can you support from the image alone?'),
            idea:t('Nel laboratorio prova la stessa foto con due versioni del modello. Prima di iniziare scegli un punto difficile, per esempio il bordo di una finestra. Annota che cosa ti aspetti di vedere.', 'In the lab try the same photo with two model versions. Before starting, choose a difficult spot such as a window edge. Write down what you expect to see.'),
            control:'<div class="tools">' + [t('Il muro copre la torre','The wall overlaps the tower'),t('La torre è a 30 m','The tower is 30 m away'),t('Il muro è medievale','The wall is medieval')].map((s,i)=>`<button data-answer="${i}">${s}</button>`).join('') + '</div>',
            caption:t('Seleziona un’affermazione per controllare il tuo ragionamento.', 'Choose a claim to check your reasoning.'),
            more:t('In Genera scegli «Esplora e confronta Q8 e FP32». Salva i due file .scaimodel e riaprili. In «Scheda di lavoro» annota la tua previsione. Calcola le mappe e registra due punti con A e B. Confronta le stime, i tempi di calcolo e lo spazio occupato. Quale file porteresti in classe? Motiva la risposta nel diario.', 'In Generate choose “Explore and compare Q8 and FP32”. Save and reopen both .scaimodel files. Write your prediction in the Worksheet. Run the comparison and record two points using A and B. Compare the estimates, computation times and file sizes. Which file would you take to class? Explain in your journal.'),
            task:t('Crea tre colonne: «Visibile nella fonte», «Stimato dal modello», «Scelto da noi». Dove metteresti il contorno di una finestra, la profondità del davanzale e lo spessore della stampa? Cerca una seconda fonte per controllare la stima.', 'Make three columns labelled “Visible in the source”, “Estimated by the model” and “Chosen by us”. Where would you put a window outline, the depth of its sill and print thickness? Find a second source to check the estimate.')
        }
    ];
}

function guide(){
    return [
        t('Chiedi quale oggetto porteresti su una chiavetta per far lavorare un’altra classe senza rete. Per avviare tutto occorre il kit. Se il laboratorio è già installato, basta trasferire il modello compatibile.','Ask what you would take to another classroom on a USB drive. To start from scratch offline you need the kit. With the lab already installed, you can transfer a compatible model.'),
        t('Prova una finestra luminosa dietro una figura scura. Chiedi chi si aspetta che emerga la finestra. Confronta Luce e dettagli con Solo AI. Una zona chiara può essere lontana.','Try a bright window behind a dark figure. Ask who expects the window to stand out. Compare Light and detail with AI only. A bright area can be far away.'),
        t('Storia e geografia. Chi ha fotografato i luoghi? Quali quartieri mancano? Anche una raccolta bilanciata può mostrare un solo punto di vista.','History and geography. Who took the pictures? Which neighbourhoods are missing? Even a balanced collection can show only one viewpoint.'),
        t('Parti per tentativi. Poi chiedi alla classe di prevedere il risultato con ingresso 4. Distinguete il momento in cui cambiate il peso da quello in cui lo usate.','Start with trial and error. Ask the class to predict the result for input 4. Separate the moment when you change the weight from the moment when you use it.'),
        t('Per iniziare basta osservare i gradini. Per approfondire, calcolate quanti valori si possono codificare con 2, 4 e 8 bit. La simulazione riguarda i numeri del modello. La qualità STL riguarda la geometria.','Start by observing the steps. Then calculate how many values 2, 4 and 8 bits can encode. This simulation concerns model numbers. STL quality concerns geometry.'),
        t('Chiedi una traccia nel Diario di progetto. Ogni gruppo descrive una prova, un errore possibile e una verifica con una seconda fonte. Valuta il ragionamento anche se la stima AI è sbagliata.','Ask each group to write a project journal entry describing evidence, a possible error and a check using a second source. Assess the reasoning even if the AI estimate is wrong.')
    ];
}

function render(focus = false) {
    const pages = chapters();
    const page = pages[step+1];
    document.documentElement.lang = lang.value;
    document.title = page.title + ' · ScholastiCAD';
    get('subject').textContent = t('Dal modello al rilievo', 'From model to relief');
    get('back').textContent = t('Torna al laboratorio', 'Back to lab');
    nav.setAttribute('aria-label', t('Tappe della lezione','Lesson steps'));
    nav.innerHTML = pages.map((p,i) => `<button data-step="${i-1}" aria-label="${i+1} · ${p.name}" ${step+1 === i ? 'aria-current="step"' : ''}><b>${i+1}</b><span>${p.name}</span></button>`).join('');
    article.innerHTML = `<section>
        <div><small>${t('Tappa','Step')} 0${step+2} / 06 · ${page.name}</small>
        <h1 tabindex="-1">${page.title}</h1>
        <p>${page.body}</p><p class="idea">${page.idea}</p></div>
        <figure><div id="chart">${step === 4 ? scene(false) : ''}</div>
            ${page.control}<output id="result" aria-live="polite"></output><figcaption>${page.caption}</figcaption>
        </figure>
    </section>
    <details><summary>${step === 4 ? t('Esperimento · Q8 e FP32','Experiment · Q8 and FP32') : t('Per approfondire','Look closer')}</summary><p>${page.more}</p></details>
    <details><summary>${t('In classe · Prova e discuti','In class · Try and discuss')}</summary><p>${page.task}</p></details>
    <details><summary>${t('Per chi insegna · Guida alla discussione','Teacher guide · Discuss together')}</summary><p>${guide()[step+1]}</p></details>`;
    experiment();
    get('prev').textContent = t('← Indietro','← Previous');
    get('prev').disabled = step === -1;
    get('position').textContent = (step+2) + ' / ' + pages.length;
    const finish = standaloneFile ? t('Prima tappa','First step') : t('Al laboratorio →','To the lab →');
    get('next').textContent = step === 4 ? finish : t('Avanti →','Next →');
    url.searchParams.set('lang',lang.value);
    url.hash = step<0?'start':step+1;
    if (!standaloneFile) history.replaceState(null,'',url);
    if (focus) {
        article.querySelector('h1').focus({preventScroll:true});
        window.scrollTo(0,0);
    }
}

function returnToLab() {
    if (standaloneFile) {
        step = -1;
        render(true);
        return;
    }
    // Close the lesson tab when launched from the lab. Standalone readers can open a fresh lab.
    if (url.searchParams.has('fromLab') && history.length === 1) window.close();
    setTimeout(() => location.assign('./?lang=' + lang.value), 150);
}

nav.onclick = event => {
    const button = event.target.closest('button');
    if (button) { step = Number(button.dataset.step); render(true); }
};
get('prev').onclick = () => { if (step>=0) { step--; render(true); } };
get('next').onclick = () => { if (step === 4) returnToLab(); else { step++; render(true); } };
get('back').onclick = returnToLab;
lang.onchange = () => render();
article.oninput = ({target}) => {
    if (target.id === 'sample') sample = Number(target.value);
    if (target.id === 'weight') weight = Number(target.value);
    if (target.id === 'bits') bits = Number(target.value);
    experiment();
};
article.onclick = ({target}) => {
    if (target.id === 'local' || target.id === 'cloud') local=target.id==='local';
    else if (target.id === 'switch') depth = !depth;
    else if (target.hasAttribute('data-answer')) answer = Number(target.dataset.answer);
    else return;
    experiment();
};
render();
