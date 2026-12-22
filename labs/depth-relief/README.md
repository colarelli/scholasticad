# Laboratorio alfa · Profondità stimata (AI)

Da questo percorso esegui `python install-assets.py` con Python 3.11+ e curl. Lo script legge `assets.lock.json`, verifica dimensione e SHA-256 e installa soltanto i file mancanti o non conformi. Il risultato è in `assets/`, escluso da Git. Uno staging già preparato può essere trasferito insieme al laboratorio su un web server, senza scaricare dipendenze a runtime da altri siti.

Il laboratorio è attivo automaticamente in loopback, anche con Apache/XAMPP, e nelle installazioni con segmento di percorso `/beta/`. Puoi sospenderlo con il flag server facoltativo `SCHOLASTICAD_DEPTH_RELIEF_ALPHA=0`. `/app/` resta disattivato anche con un flag abilitante. Escludi il laboratorio dallo staging scolastico. Su Aruba carica `includes/depth-relief-alpha.php` nella beta e conserva `labs/depth-relief/.htaccess`. Servi il laboratorio via HTTPS o loopback. Il file locale associa `.mjs` a `text/javascript`, `.wasm` a `application/wasm` e `.onnx` a `application/octet-stream`.

Il blocco codice dell’installer, il lockfile e le licenze documentano l’installazione. Per aggiornare una dipendenza sostituisci insieme versione, URL, checksum e file della stessa distribuzione. Per sostituire i pesi usa revisioni esplicite e un nuovo prefisso per i modelli, così le vecchie voci del browser restano isolate. Ripeti la qualificazione Engineering per entrambi i backend prima di distribuire gli asset aggiornati.

L’interfaccia autonoma usa due dizionari locali, italiano e inglese. Il CAD passa la lingua nell’URL. L’accesso diretto usa la preferenza del selettore oppure la lingua principale del browser. Il cambio agisce nella stessa pagina.

### Come impara un’AI?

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
