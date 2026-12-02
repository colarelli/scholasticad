# Laboratorio alfa · Profondità stimata (AI)

Da questo percorso esegui `python install-assets.py` con Python 3.11+ e curl. Lo script legge `assets.lock.json`, verifica dimensione e SHA-256 e installa soltanto i file mancanti o non conformi. Il risultato è in `assets/`, escluso da Git. Uno staging già preparato può essere trasferito insieme al laboratorio su un web server, senza scaricare dipendenze a runtime da altri siti.

Il laboratorio è attivo automaticamente in loopback, anche con Apache/XAMPP, e nelle installazioni con segmento di percorso `/beta/`. Puoi sospenderlo con il flag server facoltativo `SCHOLASTICAD_DEPTH_RELIEF_ALPHA=0`. `/app/` resta disattivato anche con un flag abilitante. Escludi il laboratorio dallo staging scolastico. Su Aruba carica `includes/depth-relief-alpha.php` nella beta e conserva `labs/depth-relief/.htaccess`. Servi il laboratorio via HTTPS o loopback. Il file locale associa `.mjs` a `text/javascript`, `.wasm` a `application/wasm` e `.onnx` a `application/octet-stream`.

Il blocco codice dell’installer, il lockfile e le licenze documentano l’installazione. Per aggiornare una dipendenza sostituisci insieme versione, URL, checksum e file della stessa distribuzione. Per sostituire i pesi usa revisioni esplicite e un nuovo prefisso per i modelli, così le vecchie voci del browser restano isolate. Ripeti la qualificazione Engineering per entrambi i backend prima di distribuire gli asset aggiornati.

L’interfaccia autonoma usa due dizionari locali, italiano e inglese. Il CAD passa la lingua nell’URL. L’accesso diretto usa la preferenza del selettore oppure la lingua principale del browser. Il cambio agisce nella stessa pagina.

### Primo utilizzo e avanzamento AI

Il pannello **Genera il rilievo** distingue il caricamento delle librerie, la lettura del modello, l’inizializzazione, l’analisi dell’immagine e la costruzione con aggiornamento dell’anteprima. L’analisi multiscala indica il ritaglio in corso. L’anteprima rimane visibile e può mostrare un risultato provvisorio o precedente. Al termine restano lo stato compatto e i tempi consultabili nella diagnostica.

L’avviso del primo utilizzo scompare se la Cache API di Transformers.js contiene configurazione, preprocessore e pesi per le varianti applicabili. In modalità Automatica con GPU e precisione automatica il controllo include anche Q8 per un eventuale ripiego su CPU. I file possono essere rimossi dal browser, per esempio dopo la pulizia dei dati del sito o la chiusura di una sessione privata. La verifica della cache non scarica il modello.

Quando Transformers.js fornisce i byte letti, l’interfaccia mostra l’avanzamento del solo file dei pesi. Percentuale e stima residua richiedono una dimensione nota. La velocità è una media smussata dei byte ricevuti dal worker. La cache HTTP può soddisfare una richiesta senza che il callback di Transformers.js distingua tale caso, quindi la fase ha un nome neutro salvo cache del modello accertata. Dopo 25 secondi senza nuovi byte il loader mostra un avviso informativo. **Interrompi** termina il worker e scarta la risposta della richiesta annullata. La costruzione geometrica sul thread principale può essere interrotta fino al suo avvio. Il limite preesistente di 180 secondi si applica all’inferenza dopo l’inizializzazione.

### URL immutabili e aggiornamento della beta

L’installer usa gli SHA-256 del lockfile per calcolare due identificativi indipendenti, uno per `assets/models/` e uno per `assets/runtime/`. Il modulo `asset-urls.mjs` contiene gli URL generati. Per cambiare gli asset, aggiornare il lockfile, eseguire `python install-assets.py --write-urls` e poi `python install-assets.py`. L’installer verifica il modulo e può riutilizzare i byte già verificati dal vecchio layout. Conservare una directory già pubblicata per tutta la durata del suo URL. Per byte diversi serve una nuova directory.

Apache applica `Cache-Control: public, max-age=31536000, immutable` a ONNX, JSON dei modelli e ai tre file del runtime sotto gli URL versionati. I moduli applicativi e l’HTML conservano la propria politica. La cache HTTP rimane distinta dalla Cache Storage di Transformers.js. Alla prima migrazione i nuovi URL possono richiedere di scaricare nuovamente gli asset. Gli aggiornamenti della UI continuano a usare gli stessi URL finché il lockfile dei relativi asset è invariato.

Per l’elenco dei file da trasferire su Aruba, le misure nei profili Chrome e l’esperimento HTTP/3, consultare il rapporto Engineering `DEPTH-RELIEF-DISTRIBUTION-PERFORMANCE.md`.
