# Laboratorio alfa · Profondità stimata (AI)

Da questo percorso esegui `python install-assets.py` con Python 3.11+ e curl. Lo script legge `assets.lock.json`, verifica dimensione e SHA-256 e installa soltanto i file mancanti o non conformi. Il risultato è in `assets/`, escluso da Git. Uno staging già preparato può essere trasferito insieme al laboratorio su un web server, senza scaricare dipendenze a runtime da altri siti.

Il laboratorio è attivo automaticamente in loopback, anche con Apache/XAMPP, e nelle installazioni con segmento di percorso `/beta/`. Puoi sospenderlo con il flag server facoltativo `SCHOLASTICAD_DEPTH_RELIEF_ALPHA=0`. `/app/` resta disattivato anche con un flag abilitante. Escludi il laboratorio dallo staging scolastico. Su Aruba carica `includes/depth-relief-alpha.php` nella beta e conserva `labs/depth-relief/.htaccess`. Servi il laboratorio via HTTPS o loopback. Il file locale associa `.mjs` a `text/javascript`, `.wasm` a `application/wasm` e `.onnx` a `application/octet-stream`.

Il blocco codice dell’installer, il lockfile e le licenze documentano l’installazione. Per aggiornare una dipendenza sostituisci insieme versione, URL, checksum e file della stessa distribuzione. Per sostituire i pesi usa revisioni esplicite e un nuovo prefisso per i modelli, così le vecchie voci del browser restano isolate. Ripeti la qualificazione Engineering per entrambi i backend prima di distribuire gli asset aggiornati.

L’interfaccia autonoma usa due dizionari locali, italiano e inglese. Il CAD passa la lingua nell’URL. L’accesso diretto usa la preferenza del selettore oppure la lingua principale del browser. Il cambio agisce nella stessa pagina.

### Le quattro fasi

1. **Acquisisci** parte da uno spazio vuoto. Trascina una foto o premi **Scegli un’immagine**. Puoi anche scegliere un esempio o riaprire un progetto. Puoi rettificare una fotografia con il ritaglio a quattro punti.
2. **Genera** mostra il rilievo e permette di gestire il modello. Entrare nella fase non avvia il download. Premi **Genera bassorilievo AI** per stimare la profondità.
   Prima della stima, **Prosegui senza AI** porta alla modellazione basata sulla luminosità. Dopo il calcolo, **Modella il rilievo** apre la versione modificabile con i dettagli, anche se per il confronto avevi selezionato **Solo AI**.
3. **Modella** si apre su **Forma**, con i comandi che regolano tutto il rilievo. In **Sagome** la foto affianca il rilievo sui monitor ampi e puoi modificare una zona alla volta. In **Pulizia** puoi attenuare le irregolarità. Riaprendo un progetto salvato in una vista di confronto ritrovi quella vista in **Genera**.
4. **Prepara per la stampa** mostra la versione da esportare e gli ingombri dall’alto e di lato. Imposta dimensioni e qualità STL, apri **Piatto della stampante** per verificare le misure della macchina e controlla l’esito prima di esportare. Se il rilievo supera lo spazio disponibile puoi usare **Adatta al piatto**.

Puoi cambiare fase liberamente. Il pulsante con la freccia porta alla fase successiva mantenendo le modifiche.

### Come leggere il confronto

**Luce e dettagli** usa la luminosità e i contrasti locali per costruire un primo rilievo senza stimare la distanza. Una zona chiara può essere lontana, per esempio una finestra sullo sfondo. Prima del calcolo puoi già intervenire su questa superficie.

**Genera bassorilievo AI** avvia il calcolo. Confronta **Solo AI**, che usa la mappa di profondità globale, con **AI + dettagli**, che aggiunge i dettagli della foto, le eventuali stime locali, le sagome e le correzioni. Dopo il calcolo **Luce e dettagli** mostra la versione grafica senza gli interventi. Cambiare vista non scarica modelli. Per applicare o esportare le modifiche torna alla vista con i dettagli e le correzioni.

### Testata e salvataggio del lavoro

Il CAD e il laboratorio caricano le icone da `includes/header-icons.php`. Distribuisci questo file insieme a `index.php` anche nelle installazioni del solo CAD. La versione web del laboratorio usa anche i loghi in `img/` e il carattere in `fonts/lato/`. Il kit offline include le risorse necessarie e disattiva i collegamenti esterni.

Scrivi il nome del progetto nella testata. Sui portatili con la barra compatta trovi il campo nella finestra del dischetto. I tre pulsanti azzurri aprono il diario di progetto, lo scambio di file e le attività per la classe.

Premi il dischetto e scegli **Salva progetto** per scaricare un file `.srelief`. Prima conferma o annulla eventuali selezioni in corso. Il progetto include anche la foto originale, le rettifiche, le mappe già calcolate, gli elementi confermati e le impostazioni. Non contiene pesi AI. Salvalo in uno spazio persistente prima del ripristino del PC.

Per riprendere il lavoro premi il dischetto, scegli **Apri progetto**, seleziona il file e conferma la sostituzione del lavoro corrente. Puoi proseguire anche nel kit offline. Le nuove inferenze richiedono i relativi modelli. Un eventuale modello già caricato manualmente rimane attivo per i prossimi calcoli. La cronologia Annulla ricomincia da zero.

Nel CAD scegli **Apri progetto o importa un modello**, seleziona il file `.srelief`, controlla le dimensioni in millimetri e premi **Importa e chiudi**. Il CAD aggiunge alla scena un solido con la superficie della vista salvata. La rotazione sul piatto vale solo per la stampa. Sopra 100.000 facce puoi ridurre il dettaglio per alleggerire il lavoro in aula. Controlla l'altezza indicata, perché i picchi più sottili possono scomparire.

Seleziona il solido e apri **Proprietà → Bassorilievo**. Regola larghezza e profondità insieme, oppure disattiva **Mantieni proporzioni** per cambiarle separatamente. Una base da 3 mm e un rilievo da 5 mm danno un'altezza totale di 8 mm prima delle trasformazioni del CAD. **Applica al rilievo** aggiorna il solido in un solo passaggio. **Annulla** scarta la bozza. Puoi cambiare anche il livello di dettaglio dei rilievi più grandi.

Salva la scena come `.spj` per riprendere queste modifiche nel CAD. Conserva il file `.srelief` per modificare foto, sagome e composizione nel laboratorio. Per condividere soltanto la geometria usa **Esporta STL**. Vedi [formato, limiti e contratto geometrico](srelief.md).

### Esplora e confronta Q8 e FP32

In **Genera**, apri **Esplora e confronta Q8 e FP32**. Carica una versione per volta oppure apri i file del docente. **Salva .scaimodel** crea una copia locale. Chiudi la finestra, riaprila e trascina i due file per controllare che bastino a ripetere la prova. **Guarda dentro il file** mostra componenti, dimensioni e configurazione della foto. I pacchetti sono verificati prima di essere usati.

Scegli un dettaglio e formula una previsione. **Confronta le mappe** usa due processi di calcolo consecutivi su CPU/WASM con gli stessi pixel, senza multiscala o modifiche della superficie. I tempi riguardano una singola inferenza per versione. Tocca una mappa o usa le frecce. Gli scarti puntuali usano i valori mostrati, lo scarto medio usa tutti i valori prima dell’arrotondamento. La mappa dello scarto amplifica le differenze di cinque volte e satura al bianco. Per verificare l’accuratezza serve una misura indipendente della scena.

**Scheda di lavoro** è disponibile prima e dopo il calcolo. Scrivi gli autori, la foto e una previsione, poi premi **Torna al confronto**. Sulle mappe scegli due punti e usa **Registra A** e **Registra B**. In **Annota nel diario** dai un nome ai punti, annota le osservazioni e motiva la scelta del modello. Puoi stampare la scheda anche vuota.

**Salva nel diario** aggiunge una traccia con i dati numerici e i testi. Da **Annota nel diario** è preselezionata una miniatura JPEG delle due mappe con i punti registrati. Togli la spunta per salvare solo il testo e le misure. La miniatura resta insieme ai commenti anche dopo una modifica del testo. I pesi restano fuori dalla traccia. Per conservarla, salva il progetto .srelief con il dischetto. Alla riapertura potrai leggere o modificare la traccia nel diario. La scheda interattiva è temporanea. Per produrre il rilievo con il modello scelto, usa **Gestisci modello** e genera il rilievo nel progetto.

### Dal modello al rilievo

La lezione è disponibile anche da **Laboratorio in classe** senza aprire una foto. Il diario usa il nucleo del CAD per autori, testi e immagini. Le tracce si salvano solo nel file .srelief, non passano alla scena CAD.

Il collegamento nel pannello di generazione apre `lesson.html?lang=it` in una scheda dedicata. Per condividere una singola attività aggiungi `#1` fino a `#5` all’URL, per esempio `lesson.html?lang=it#4` per la quantizzazione. La pagina usa soltanto `lesson.css` e `lesson.js`. Le illustrazioni e i calcoli sono esempi didattici locali e non richiedono i pesi o le immagini del laboratorio.

Per distribuire la sola lezione esegui `python offline/build.py D:/Aula/Lezione-AI.zip --lesson-only`. Bastano Python 3.11+ per prepararla e un browser per leggerla. Estrai tutti i file e apri `lesson.html`. La lezione autonoma include le simulazioni. L’esperimento con foto reali richiede il laboratorio.

Per un primo incontro chiedi agli studenti di ordinare i piani della scena e di motivare la risposta. Prosegui con la raccolta di dati e il peso da regolare. Per una classe tecnica confronta i livelli di quantizzazione a 7 e 8 bit, poi usa le due versioni del modello sulla stessa foto. Per storia o arte, confronta nel quinto passaggio ciò che è visibile nella fonte con le ipotesi e le scelte di stampa.

### Un modello per la classe

1. Apri **Gestisci modello** e scegli Q8 (circa 27 MB) o FP32 (circa 99 MB). Premi **Prepara modello**, poi **Esporta per la classe**. Salva il file `.scaimodel` in una cartella condivisa.
2. Su ciascun PC seleziona **Apri file .scaimodel…** e apri il pacchetto. Il laboratorio verifica la revisione e le impronte SHA-256 prima di attivarlo. Dopo **Genera il rilievo** confronta i risultati della stessa foto con le due precisioni, a parità di profilo e ritagli.
3. Il modello attivo resta in memoria nella scheda anche se la cache è disabilitata o i pesi vengono rimossi. **Torna in automatico** riattiva la scelta ordinaria e gli eventuali download. Dopo un ricaricamento la modalità torna automatica. Per vincolare la precisione riapri il pacchetto.

Il pacchetto contiene una riga JSON UTF-8 con origine, licenza, revisione e indice, seguita da configurazioni, pesi ONNX e testo Apache 2.0. Sono accettate soltanto le versioni previste da `assets.lock.json`. Dopo un aggiornamento incompatibile esporta di nuovo il pacchetto. La verifica richiede HTTPS o loopback e accesso al manifesto del laboratorio. L’applicazione, il motore di esecuzione e SlimSAM restano separati. La cache del browser è facoltativa e può essere cancellata dal sistema.

### Kit aula senza rete

Il kit è un’edizione autonoma del laboratorio Alfa. Include HTML statico, esempi, motore JS/WASM, Depth Anything V2 Small (Q8 e FP32), SlimSAM (FP32 e FP16), licenze e avviatore Windows. Il CAD completo resta separato. Per la classe segui [LEGGIMI](offline/LEGGIMI.txt).

Per preparare lo ZIP su Windows servono gli asset installati, Python 3.11+, PHP CLI e il compilatore C# di .NET Framework. Dalla cartella del laboratorio esegui il comando seguente, scegliendo un percorso di uscita esterno al checkout pubblico.

```powershell
python offline/build.py D:/Aula/ScholastiCAD-Aula.zip --php C:/xampp/php/php.exe
```

Per offrire il kit dal laboratorio web, copia lo ZIP già verificato in `labs/depth-relief/assets/ScholastiCAD-Aula.zip` nello staging autorizzato. Il pannello **Kit per l’aula offline** compare solo quando il file è presente. PHP legge la dimensione sul server. Il browser richiede l’archivio solo al clic su **Scarica il kit ZIP**. La directory degli asset resta fuori da Git. Rigenera il kit dopo ogni aggiornamento del laboratorio o della lezione. Lo ZIP è un file statico accessibile direttamente a chi ne conosce l’indirizzo.

La build non accede alla rete. Verifica gli asset rispetto al lockfile, genera la pagina con PHP CLI e compila nell’avviatore l’elenco dei file con le impronte SHA-256. Distribuisci soltanto lo ZIP da una fonte fidata. Le impronte verificano l’integrità dei file del laboratorio rispetto all’avviatore. L’eseguibile è privo di firma digitale.

Dopo l’estrazione, `Aula.exe` verifica la copia e serve soltanto i file previsti su `127.0.0.1` con una porta assegnata dal sistema. Il parametro `--no-browser` stampa l’indirizzo senza aprire il browser. Le sessioni non richiedono cache preesistenti. Usa una cartella locale persistente o una chiavetta per rendere il laboratorio indipendente anche dalla rete scolastica. Le versioni online e offline usano gli stessi file `.scaimodel`.

### Primo utilizzo e avanzamento AI

Il pannello **Genera il rilievo** distingue il caricamento delle librerie, la lettura del modello, l’inizializzazione, l’analisi dell’immagine e la costruzione con aggiornamento dell’anteprima. L’analisi multiscala indica il ritaglio in corso. L’anteprima rimane visibile e può mostrare un risultato provvisorio o precedente. Al termine restano lo stato compatto e i tempi consultabili nella diagnostica.

L’avviso del primo utilizzo scompare se la Cache API di Transformers.js contiene configurazione, preprocessore e pesi per le varianti applicabili. In modalità Automatica con GPU e precisione automatica il controllo include anche Q8 per un eventuale ripiego su CPU. I file possono essere rimossi dal browser, per esempio dopo la pulizia dei dati del sito o la chiusura di una sessione privata. La verifica della cache non scarica il modello.

Quando Transformers.js fornisce i byte letti, l’interfaccia mostra l’avanzamento del solo file dei pesi. Percentuale e stima residua richiedono una dimensione nota. La velocità è una media smussata dei byte ricevuti dal worker. La cache HTTP può soddisfare una richiesta senza che il callback di Transformers.js distingua tale caso, quindi la fase ha un nome neutro salvo cache del modello accertata. Dopo 25 secondi senza nuovi byte il loader mostra un avviso informativo. **Interrompi** termina il worker e scarta la risposta della richiesta annullata. La costruzione geometrica sul thread principale può essere interrotta fino al suo avvio. Il limite preesistente di 180 secondi si applica all’inferenza dopo l’inizializzazione.

### URL immutabili e aggiornamento della beta

L’installer usa gli SHA-256 del lockfile per calcolare due identificativi indipendenti, uno per `assets/models/` e uno per `assets/runtime/`. Il modulo `asset-urls.mjs` contiene gli URL generati. Per cambiare gli asset, aggiornare il lockfile, eseguire `python install-assets.py --write-urls` e poi `python install-assets.py`. L’installer verifica il modulo e può riutilizzare i byte già verificati dal vecchio layout. Conservare una directory già pubblicata per tutta la durata del suo URL. Per byte diversi serve una nuova directory.

Apache applica `Cache-Control: public, max-age=31536000, immutable` a ONNX, JSON dei modelli e ai tre file del runtime sotto gli URL versionati. I moduli applicativi e l’HTML conservano la propria politica. La cache HTTP rimane distinta dalla Cache Storage di Transformers.js. Alla prima migrazione i nuovi URL possono richiedere di scaricare nuovamente gli asset. Gli aggiornamenti della UI continuano a usare gli stessi URL finché il lockfile dei relativi asset è invariato.

Per l’elenco dei file da trasferire su Aruba, le misure nei profili Chrome e l’esperimento HTTP/3, consultare il rapporto Engineering `DEPTH-RELIEF-DISTRIBUTION-PERFORMANCE.md`.
