# Changelog

Che cosa indica ogni numero, e come nasce una versione, è spiegato in [Versioni e rilasci](docs/versioni.md).

## In arrivo

- Tastiera. Un solido girato con le frecce resta sopra il piano di lavoro anche se in Impostazioni è spento «Limita la posizione delle forme all’interno del piano di lavoro». Prima una parte poteva finire sotto.
- Un foro che comincia dal piano di lavoro buca anche un pezzo che è stato girato. Prima poteva restare chiuso da una pellicola invisibile.
- Unioni. Due Vuoti affiancati scavano insieme anche quando uno dei due è stato girato di 90°. Prima, se si toccavano sulla linea di mezzo del piano di lavoro, quasi una volta su due il CAD rispondeva «Il risultato presenta un problema geometrico».
- Clic nella scena. Un clic vale anche mentre la vista si sta spostando da sola: appena aperto o chiuso Proprietà, dopo Home, dopo una faccia del ViewCube. E vale anche se la mano trema di due o tre pixel. Prima spesso non faceva niente e bisognava ripeterlo.
- Trascinamento. Un solido resta sotto il puntatore dal primo movimento. Prima partiva con un salto, più lungo per i solidi alti, e bastava un clic con la mano incerta: una scatola alta 30 mm poteva finire quasi 4 cm più indietro.
- Unioni. Se più Vuoti insieme non riescono, il CAD li toglie dal solido uno alla volta. Prima si fermava con «Il risultato presenta un problema geometrico», e bisognava farlo a mano.
- [Hi-Storia](docs/hi-storia.md), in Disegno a mano. Scava in un modello il posto per l’elettronica: una scheda con i perni che la tengono ferma e l’uscita per la spina, una breadboard, le canaline per i fili. Si disegna sul lato che si sceglie, anche sotto, e alla fine di una canalina un foro può portare il filo dall’altra parte. Accanto al disegno c’è il pezzo in 3D, con il lato in evidenza e lo scavo già fatto. Mentre si disegna il CAD dice quanto materiale resta, quali pareti sono troppo sottili e se l’Unione riesce.
- Repliche. Quelle dei progetti più vecchi entrano in un’Unione o in un’Intersezione dove le si vede, e Separa le lascia lì. Prima si spostavano: a una piastra con un foro e due sue repliche mancava il materiale di due fori invece di tre. Un’Unione già salvata così va rifatta. Se l’Unione viene rifiutata, le repliche restano dov’erano. Seguono il loro solido anche quando se ne spostano due insieme: prima quelle del secondo restavano indietro.
- Repliche. Dentro un’Unione tengono la misura e l’angolo del loro solido anche dopo Ripeti e alla riapertura del progetto. Prima Separa le dava com’era il solido appena inserito: un foro di 8 mm tornava di 20. Lo stesso valeva per una replica duplicata o modificata in Proprietà. In un progetto già salvato quei pezzi vanno modificati di nuovo.
- Repliche. Un progetto con le repliche di un testo o di un disegno a mano libera dentro un’Unione si riapre. Prima il CAD lo dava per danneggiato, e con un testo bastava Annulla per svuotare la scena. Quelli già salvati così non si aprono ancora.
- Unioni. Un solido modificato a mano, cioè con i vertici spostati uno per uno, tiene la sua forma dentro un’Unione anche dopo Annulla e Ripeti e alla riapertura del progetto. Prima prendeva quella di un altro pezzo, e Separa lo dava così: un solido di 6,8 cm³ passava a 48. Ridimensionando poi l’Unione, a volte si deformava anche quella. Lo strumento oggi è spento, ma i progetti più vecchi possono avere solidi così. Un’Unione già salvata torna giusta; se però era stata riaperta e salvata di nuovo, la forma di quel pezzo è persa.
- Unioni. Un progetto più vecchio con un disegno a mano libera dentro un’Unione si apre con tutti i suoi pezzi. Prima quelli scelti dopo il disegno potevano sparire: l’Unione si vedeva intera, ma Separa non li dava più. Con le congiunzioni automatiche fra i tratti poteva anche bloccarsi la pagina. Se intanto il progetto era stato salvato di nuovo, i pezzi spariti sono persi.

## 2.7.2 · 1 gennaio 2027

### Correzioni

- Arrotondamento. Un solido arrotondato in Proprietà e poi girato o ridimensionato resta com’è con Annulla, con Ripeti e alla riapertura del progetto. Prima cambiava forma senza avviso: un cubo di 20 mm girato di 30° arrivava a 20,54 mm. Le sue repliche, alla riapertura, tornavano a spigoli vivi. Anche arrotondare un solido già girato non lo ingrandisce più. Un progetto già salvato si apre come prima: se il solido era stato solo girato, torna giusto cambiando il raggio in Proprietà e rimettendolo com’era.
- Torsione, piegatura e rastrematura. Un solido modificato così in Proprietà resta com’è, anche se lo si gira o ridimensiona prima o dopo: con Annulla, con Ripeti, alla riapertura del progetto e quando in Proprietà si cambia altro. Prima cambiava forma senza avviso: un cubo girato, ridimensionato e poi torto passava da 4586 a 3070 mm³. Un progetto già salvato si apre come prima: se il solido era stato prima girato e poi torto, piegato o rastremato, torna giusto spegnendo e riaccendendo quella voce in Proprietà.
- Proprietà. Un’unione, un solido importato o un rilievo già torti, piegati o rastremati non si deformano di nuovo quando si cambia altro. Prima succedeva ogni volta che si riapriva Proprietà: un’unione rastremata larga 40,6 mm arrivava a 56,8 cambiando solo la posizione. Ora quelle voci si presentano spente, e ciò che si accende si aggiunge alla forma che si vede.
- Proprietà. Un solido ridimensionato tiene le misure che nessuno ha toccato. Prima toro, semisfera, tubo, tetti e poliedri prendevano le misure arrotondate del pannello appena si cambiava altro, anche solo la posizione: un toro di 14 mm arrivava a 14,28. E il raggio di un poliedro ora segue subito il numero scritto.
- Proprietà. Un disegno a mano libera o al tornio resta quello fatto anche se lo si gira, si torce, si piega o si rastrema. Prima il tratto a mano libera cresceva, per esempio da 58 a 64 mm, e il disegno al tornio usciva rovesciato. Dopo un angolo si può ancora usare Modifica disegno.
- Proprietà. Un angolo scritto conta una volta sola, anche se con il pannello aperto arriva il salvataggio automatico. Prima la modifica seguente, anche solo la posizione, girava di nuovo il solido.
- Proprietà. Due angoli su assi diversi, scritti senza chiudere il pannello, lasciano il solido come lo si vede. Prima la modifica seguente, Annulla e la riapertura del progetto lo giravano in un altro modo.
- Unioni. Separa restituisce i pezzi torti, piegati o rastremati com’erano, anche dopo Annulla o la riapertura del progetto. Prima li dava dritti. In un progetto già salvato quei pezzi vanno modificati di nuovo.
- Repliche. Quelle di un solido torto, piegato o rastremato restano uguali all’originale, anche con Annulla. Prima erano deformate due volte.
- Duplica. La copia è identica all’originale per ogni tipo di solido, anche se era stato girato, ridimensionato o modificato in Proprietà, e in Proprietà si modifica allo stesso modo. Prima un prisma poligonale, un solido fatto con i blocchi e alcuni altri uscivano deformati e senza le loro misure. Lo stesso valeva per quasi tutti i solidi torti, piegati, rastremati o arrotondati e poi girati. Una copia già salvata così va rifatta.
- Salvataggio automatico. Aspetta che si rilasci la maniglia o la freccia della tastiera. Prima, se arrivava durante il gesto, spostamento e rotazione si fermavano a metà e non si potevano annullare, e un ridimensionamento tornava da capo.
- Maniglie. Un clic impreciso, che sposta il puntatore di un solo pixel, non le blocca più. Nella 2.7.0 e nella 2.7.1 ne restava accesa una sola, e nessuna rispondeva più finché non si faceva clic sul solido. Lo stesso valeva quando si provava ad allargare un solido già grande quanto il piano.
- Maniglie. Si possono rilasciare dovunque, anche sopra un pulsante, sul ViewCube o fuori dalla finestra: il solido resta dove lo si è lasciato, con un solo passo di Annulla. Prima continuava a seguire il mouse fino al clic seguente nella scena, e se quel clic cadeva su un altro solido il movimento non si poteva più annullare. Anche dopo un tocco interrotto dal dispositivo il tocco seguente conta.
- Maniglie. Seguono le misure del piano di lavoro attuale, anche dopo aver aperto un progetto, ripreso il lavoro dal browser o aperto un collegamento condiviso. Prima restavano ferme al piano precedente, di solito 250 × 250 mm: un solido più in fuori saltava verso il centro, uno più grande non si poteva allargare, e una misura scritta oltre 250 mm diventava 250, anche dopo Impostazioni e Salva. Con un piano più piccolo, invece, un solido poteva diventare più grande del piano.
- Maniglie. Un solido al centro del piano non cambia più misura di colpo quando si preme proprio a metà della maniglia dell’altezza, o su quella centrale. Prima bastava spostarsi di un pixel perché un cubo di 20 mm passasse a 2 o a 66.
- Selezione. Dopo le frecce della tastiera il primo clic sceglie il solido toccato, e nessun solido risulta scelto due volte. Prima quel clic toglieva la scelta, e il seguente aggiungeva anche il solido toccato prima, dovunque cadesse: ne restavano scelti due, che si spostavano insieme.
- Selezione. Dove un Vuoto è a filo di un solido, il clic sceglie sempre il Vuoto. Prima prendeva l’uno o l’altro a caso.
- Schermi tattili. Dopo Salva ed esporta, Condividi e Apri / importa il mouse continua a scegliere e a spostare i solidi. Prima, su un computer con lo schermo tattile, smetteva di farlo finché non si ricaricava la pagina. Dopo Immagine di sfondo succedeva al dito.
- Schermi tattili. Dopo aver girato la vista con il dito, spostato le guide o usato Selezione, un solido si trascina subito, con il dito e con il mouse. Prima al suo posto girava la vista, finché non si toccava qualcosa senza trascinare.
- Prima di stampare. Una cavità chiusa conta nel solido che la contiene, anche se un altro pezzo gli gira attorno, come una cornice. Prima il controllo poteva dire che due pezzi lontani si toccano appena e tacere su un pezzo sospeso nel vuoto o sciolto dentro la cavità.

### Limiti noti

- Prima di stampare. Con i muri girati di pochi gradi, o nei pezzi grandi, può segnare supporti anche sotto porte e finestre fino a un centimetro, che si reggono da sole.
- Maniglie. Un numero scritto non conta se prima di Invio il mouse passa su un’altra maniglia: bisogna premere di nuovo la prima e riscriverlo.
- Maniglie. Dopo due rotazioni di seguito un solido può restare qualche millimetro sopra il piano. La freccia verticale lo riporta giù.
- Maniglie. Nelle viste esatte che dà il ViewCube, come Fronte, quella al centro non ingrandisce il solido in proporzione e può cambiare solo la misura che da lì non si vede. Basta girare appena la vista.
- Piano di lavoro. Un solido più grande del piano si sposta verso un bordo appena lo si sceglie. Per evitarlo si spegne, in Impostazioni, «Limita la posizione delle forme all’interno del piano di lavoro».
- Annulla e Ripeti. In un progetto molto grande possono fermare la pagina anche per una decina di secondi.
- Schermi tattili. Le correzioni sono state provate con un dito simulato e attendono una prova su uno schermo vero.
- Valgono ancora i limiti della 2.7.0.

## 2.7.1 · 30 dicembre 2026

### Correzioni

- Dividi. I pezzi escono sempre chiusi. Prima uno dei due poteva restare aperto senza avviso, per esempio con un righello completo di numeri, scanalatura e angoli tondi o con alcuni solidi uniti e incisi. Un pezzo già salvato aperto va rifatto, tagliando di nuovo il solido intero.
- Dividi. Riescono molti tagli che venivano rifiutati, anche quelli dei testi in arabo, bengalese e cinese. Quando il difetto è nel solido, come in quasi tutti i testi con i bordi arrotondati, l’avviso lo dice e non chiede più di spostare il piano. Alcuni tagli dei righelli incisi vengono ancora rifiutati.
- Dividi. Con il piano a filo di una faccia esterna non nasce più un secondo pezzo così sottile da non vedersi: l’avviso chiede di spostare il piano.
- Vista. Quando si chiude Proprietà o si comincia un nuovo progetto, la vista arriva sempre al suo posto, anche se intanto si fa clic altrove. Prima poteva fermarsi a metà strada, oppure saltare più tardi mentre la si girava.
- Apri / importa e Home. Un progetto con il piano di lavoro più grande di quello attuale si vede subito per intero, e Home riporta a quella vista. Prima si restava vicini, anche dentro i solidi più grandi.
- Apri / importa. Si aprono anche i progetti che scrivono la forma delle unioni una volta sola invece di due, tra cui qualche vecchio progetto finora rifiutato. È il primo passo verso file molto più leggeri: per ora quelli nuovi restano scritti come prima.
- Salvataggio automatico. Scrive solo se qualcosa è cambiato. Prima riscriveva tutto ogni trenta secondi anche a lavoro fermo, e con un progetto molto grande la pagina si bloccava ogni volta per alcuni secondi. Dopo una modifica un progetto così grande si ferma ancora, per il tempo di una scrittura.
- Salvataggio automatico. Con un progetto grande l’ultima modifica si ritrova anche se si chiude o si ricarica subito la pagina. Prima poteva andare persa.
- Annulla, Ripeti e riapertura. Due modifiche uguali di seguito sullo stesso solido contano tutte e due, per esempio da 20 a 40 e poi a 80 mm, oppure 30° e ancora 30°. Prima, dopo Ripeti, in una copia o riaprendo il progetto, ne restava una sola, senza avviso. Un progetto già salvato così va corretto a mano.
- Duplica e Separa. I pezzi di un’unione duplicata non sono più legati a quelli dell’originale. Prima, dopo aver girato o ridimensionato la copia, con Annulla o riaprendo il progetto cambiavano anche i pezzi dell’originale: l’unione si vedeva giusta, ma Separa li dava girati o ingranditi. Anche il colore dato a un pezzo della copia separata passava all’originale. Un progetto già salvato così va corretto a mano.

### Limiti noti

- Duplica. La copia di un prisma poligonale o di un solido fatto con i blocchi esce deformata se l’originale era stato girato o ridimensionato. L’originale resta com’è.

## 2.7.0 · 30 dicembre 2026

### Novità

- [Prima di stampare](docs/prima-di-stampare.md). Un controllo dell’intero lavoro, dalla finestra di esportazione. Dice quanti pezzi usciranno, se entrano nel piatto, che cosa è sospeso nel vuoto o troppo sottile per l’ugello e dove serviranno i supporti. In rosso ciò che è da correggere, in giallo ciò che è da guardare.
- [Rilievo a campiture](docs/rilievo-a-campiture.md). Mostra le parti troppo sottili per la stampa e, in bianco e nero, può ispessirle.
- Apri / importa e Nuovo progetto. Se il lavoro aperto non è ancora in un file, un avviso lo dice prima di sostituirlo. Sfondi e nome sono sempre quelli del progetto che si apre. Nuovo progetto parte senza sfondi e ricorda la stampante.
- Tastiera. Invio attiva il comando delle barre che ha il fuoco. Chiude anche il campo di una misura.
- Misure. Il passo di scala scende a 0,01 mm, con una spiegazione sulla precisione della stampa.
- [Archi](docs/archi.md). Ambiente di lavoro e catalogo delle opere tradotti nelle undici lingue.
- Bassorilievi. Apri / importa accetta i file `.srelief` del laboratorio Profondità stimata. In Proprietà si regolano larghezza, profondità, base e altezza del rilievo.
- Laboratorio alfa, [Profondità stimata (AI)](labs/depth-relief/README.md). Quattro fasi, dalla foto alla stampa, e un file `.srelief` per riprendere il lavoro. Lezione interattiva in sei tappe, kit per l’aula senza rete, confronto tra due versioni del modello con scheda di lavoro e annotazioni nel diario.

### Correzioni

- Annulla e Ripeti. Con Proprietà aperto riguardano la modifica in corso e non lasciano più una copia del solido. Guardare Proprietà non aggiunge passi e non cancella Ripeti. Ogni misura digitata sulle maniglie ha il proprio passo.
- Solidi fatti con i blocchi. Girati o ridimensionati, tornano com’erano dopo Annulla, dopo Ripeti e alla riapertura del progetto. Prima la stessa trasformazione veniva applicata di nuovo a ogni passaggio. Un progetto già salvato con la forma sbagliata va corretto a mano.
- Annulla, Ripeti e lavoro ripreso dal browser. I solidi sotto il piano o oltre il bordo restano al loro posto.
- Nuovo progetto. Con Proprietà aperto non porta più il vecchio solido nel lavoro nuovo. Il salvataggio automatico resta come è stato impostato.
- Salvataggio. Gli oggetti salvati mentre Proprietà è aperto non restano semitrasparenti.
- Proprietà. La posizione scritta resta, anche con i decimali, per ogni solido.
- Esportazione. Gli oggetti selezionati conservano la loro posizione in STL e OBJ. Lo schema a blocchi si scarica anche se il progetto ha un nome.
- Unione e incisione. Riescono anche con i testi fatti di tratti sovrapposti, come quelli in arabo, bengalese e cinese.
- Squadrette. Si costruiscono anche molte misure che venivano rifiutate con i numeri in rilievo. Il controllo delle più grandi è molto più rapido.
- Vista e maniglie. Trascinare mentre il ViewCube gira non blocca più la vista. Rotazione e contorno della selezione restano allineati al solido.
- [Archi](docs/archi.md). I cursori dei profili policentrici restano stabili durante la regolazione.

### Limiti noti

- Le soglie di Prima di stampare sono calcolate e attendono il confronto con stampe reali. Il controllo non misura le incisioni strette e il materiale.
- I testi con bordi arrotondati e tratti sovrapposti non si possono ancora unire.
- I solidi della colonna si inseriscono con il mouse o con il tocco, non da tastiera.
- Le traduzioni dei nuovi avvisi attendono la revisione di persone madrelingua.

## 2.6.1 · 17 dicembre 2026

- [Linea](docs/linea.md). Completate le traduzioni nelle undici lingue dell’app, incluse le Proprietà del solido.
- Isometrie. Corretta la fusione dei solidi composti.
- Progetti SPJ. Conservate scala e rotazione degli operandi booleani. La posa dei figli resta corretta al ritorno dai pannelli CAD.
- Sfondi. Conservate le dimensioni fisiche delle immagini quando cambia il piano di lavoro. I controlli di scala e opacità usano gli slider condivisi.

## 2.6.0 · 16 dicembre 2026

- [Linea](docs/linea.md). Costruzione punto-punto di solidi rettangolari nei piani XY, XZ e YZ, con proiezione della scena, aggancio alla griglia e vincolo ortogonale.
- [Archi](docs/archi.md). Aggiunti i profili tricentrico, inflesso e Tudor, con esempi nel catalogo e riferimenti geometrici nell’anteprima.

## 2.5.0 · 4 dicembre 2026

- Beta. Download 3MF del progetto o della selezione, con colori e componenti
  in millimetri. Il percorso Hypermesh supporta la singola forma esatta
  ammessa. Vedi [la guida 3MF](docs/export-3mf.md).
- Sidebar e testata. Ripristinate le icone originali e la variante storica
  del marchio Schola Fabra. Aggiornato l'[inventario grafico](img/ASSET_PROVENANCE.md).
- Blockly. Mantenuta la protezione dalle registrazioni duplicate durante
  caricamenti sovrapposti delle definizioni al cambio di lingua.
- Navigazione. Migliorata la gestione del doppio clic sul ViewCube.

## 2.4.3 · 2 dicembre 2026

- Primo snapshot della storia pubblica corrente.
