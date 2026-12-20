# Archi · sperimentazione su beta

## Progettazione

Il prospetto usa millimetri in XY, con Y crescente verso la chiave e origine al centro della linea d’imposta. L’estrusione occupa da −p/2 a +p/2 lungo Z. Questa origine resta fissa quando si aggiorna la ricetta, anche se cambia l’ingombro. La luce L misura il vano tra le imposte. Nel ferro di cavallo la larghezza massima del vano è 2r.

Per l’estradosso si aumenta ogni raggio di t, mantenendo ciascun centro. Le circonferenze esterne si tagliano a Y = 0 per avere due appoggi orizzontali. Nel sesto acuto si sceglie l’intersezione superiore dei due cerchi esterni e si conserva la cuspide. Lo spessore t è radiale su ogni tratto, quindi la misura verticale alla cuspide e la larghezza dell’appoggio possono differire da t. Per ottenere una chiave appuntita che sia anche il punto più alto, i centri dei due rami sono opposti alle rispettive imposte e f > L/2. Fra L/2 e √3·L/2 si ottiene il sesto acuto ribassato.

I tre preset impostano f a 0,65·L, √3·L/2 e 1,15·L. Il preset si applica al valore corrente di L. La freccia resta modificabile e ogni tipologia conserva la propria bozza finché l’ambiente rimane aperto.

Una ricetta versionata contiene soltanto ingressi costruttivi. Il risolutore restituisce cerchi, intervalli angolari, punti caratteristici, profilo campionato e proprietà. Anteprima SVG e mesh usano lo stesso anello con punti esatti alle imposte, in chiave e agli estremi orizzontali. La triangolazione riusa `THREE.ShapeUtils`; le due facce di estremità condividono gli indici con i fianchi.

Il Tracciato e il Solido di rivoluzione forniscono il modello dell’ambiente e `Preview3D`. Isometria mostra il passaggio fra scena ed editor. La sostituzione atomica usata per gli editor di sorgente conserva materiale, stato pieno/vuoto e posa. Il caricatore SPJ ricostruisce il profilo dalla ricetta e applica una volta la matrice locale accumulata, salvata nel campo `archFrame`. La posa esterna resta sulla mesh. Dopo una riflessione incorporata nella geometria il verso delle facce segue il segno del determinante. Le lezioni geometriche forniscono la grafica delle quote, i riferimenti evidenziabili e il modello di bozza per un futuro dimensionamento inverso.

Il generatore lavora con ingresso luce/freccia e con famiglia esplicita. Per estenderlo si aggiunge una costruzione profilo al registro delle famiglie. Per gli ingressi inversi servirà un adattatore al flusso `LessonDimensionDraft`, che risolva la ricetta canonica e scelga il ramo secondo la famiglia prima di aggiornare la bozza. Per i conci, gli intervalli angolari permettono di introdurre tagli senza cambiare la definizione dell’arco. I cerchi e i punti notevoli permettono inoltre di rivelare la costruzione in passaggi. Queste estensioni rimangono nel piano di ricerca.

## Milestone

| Stato | Milestone | Verifica prevista |
| --- | --- | --- |
| Completata | M0 · Progettazione | Ricognizione degli editor, del caricatore SPJ, delle lezioni e dei runner. Specifiche `CAP-ARCHI`, `REQ-ARCHI`, `RISK-ARCHI` in Engineering. |
| Completata | M1 · Motore | Verificate formule e dominio, sezioni chiuse, assenza di autointersezioni, orientamento delle facce e volume. |
| Completata | M2 · Ambiente | Selettore, campi localizzati e anteprime. Conferma atomica e annullamento con ripristino della selezione. |
| Completata | M3 · Rappresentazioni | Quote, costruzione e nomenclatura indipendenti, formule e riferimenti selezionabili. Corrispondenza fra punti SVG e vertici 3D verificata in Chrome. |
| Completata | M4 · Catalogo | Undici opere in quattro famiglie, testi IT/EN, fonti e miniature WebP locali. Caricamento e decodifica delle immagini provati in Chrome. |
| Completata | M5 · Collaudo | Browser a 1366×768 e 1024×600, History, SPJ, posa, Isometria, booleane, separazione, esportazioni e cinque progetti. |

I runner esistenti per le lezioni misurano il modello dalla scena principale, mentre `drawing-settings-v2.cjs` copre le ricette di disegno. Il runner Archi adotta lo stesso avvio PHP e Chromium e mette in relazione la sezione SVG del nuovo ambiente con i vertici della mesh che viene inserita.

Il catalogo [`assets/arch-catalog/catalog.json`](../assets/arch-catalog/catalog.json) contiene i testi per lingua, la scheda della fonte e l’attribuzione fotografica. Per estenderlo si aggiunge una scheda con ID unico, famiglia, descrizione, indicazione di osservazione e fonti. Le miniature ridimensionate e convertite in WebP mantengono le licenze individuali indicate nella scheda.

## Riproduzione delle verifiche

```powershell
node --test tests/regression/geometry/arch-geometry.test.cjs
$env:SCHAD_ARCH_EVIDENCE = '../scholasticad-engineering/.test-driven/evidence/geometry-arches'
node tests/regression/settings/arch-workspace.cjs
```

Il runner usa Chrome con WebGL, Playwright, PHP e Python 3 per leggere il pacchetto 3MF. Playwright può essere installato nel checkout del CAD oppure in Engineering. Su Windows il percorso predefinito di PHP è quello di XAMPP. Le variabili opzionali `SCHAD_PHP` e `SCHAD_PYTHON` indicano i rispettivi eseguibili.

Il collaudo ha verificato la conservazione di ricetta e posa dopo traslazione, rotazione, scala, riflessione, duplicazione e modifica. Per unione e intersezione è stata verificata la conservazione della somma dei volumi. La sottrazione conserva i due operandi riapribili nel risultato booleano. Gli export STL e 3MF sono stati controllati contando i triangoli. Sono stati letti anche un OBJ, il PNG prodotto dal CAD e il contenuto voxel del file Schematic.

Nella suite Node di geometria, impostazioni, booleane e salvataggio sono passati 124 test, con quattro skip condizionali e un fallimento dello smusso positivo della Squadretta (`SETSQUARE_CSG_SOURCE_DEFINITE_INVALID`). Lo stesso fallimento è stato riprodotto eseguendo quel test sui sorgenti estratti dal commit base `1daeb20`. I quattro test unitari Archi sono passati.

Il runner produce cinque SPJ riapribili, con le ricette degli archi. Nel progetto `parete-incisa.spj` il corpo architettonico è il risultato della sottrazione e **Separa** recupera gli operandi.

| Progetto | Esplorazione |
| --- | --- |
| `sequenza-tutto-sesto.spj` | Ripetizione della stessa luce in tre campate. |
| `ponte-ribassato.spj` | Rapporto tra freccia, luce e quota dell’impalcato. |
| `facciata-sesto-acuto.spj` | Confronto tra elevazioni dei vani. |
| `composizione-ferro-di-cavallo.spj` | Ampiezza del vano sopra le imposte. |
| `parete-incisa.spj` | Arco come utensile negativo in una parete. |

## Prova manuale

1. Dal checkout locale avviare `php -S 127.0.0.1:8000 -t .` e aprire [ScholastiCAD in locale](http://127.0.0.1:8000/). Quando PHP è installato con XAMPP, usare `C:\xampp\php\php.exe`.
2. Scegliere **Archi** in **Arte e Architettura** nella barra delle forme. Nel ribassato circolare impostare luce 100 mm e freccia 30 mm. Aprire **Proprietà e formule**, selezionare **Raggio** e confrontare il valore 56,67 mm con il raggio evidenziato.
3. Passare al sesto acuto e applicare **Equilatero**. Cambiare la freccia per esplorare il passaggio fra i preset. Nel ferro di cavallo attivare **Quote** e confrontare la luce alle imposte con la larghezza massima del vano.
4. Inserire un arco, ruotarlo e aprire **Proprietà → Modifica arco**. Cambiare la profondità. Usare Annulla/Ripeti e provare a salvare e riaprire lo SPJ. Le misure della ricetta in origine sono distinte dalle dimensioni trasformate in scena.
5. Aprire **Nell’architettura** e accostare le fotografie di due opere della stessa famiglia. Le opere guidano la lettura del prospetto e offrono contesti costruttivi diversi.

## Perimetro della sperimentazione

- I campi accettano misure da 0,1 a 1000 mm, con ingombro frontale massimo di 2000 mm. Il prospetto mostra la discretizzazione impiegata dalla mesh. La suddivisione ha passo massimo di 2,5° e scarto massimo della corda pari a un ottavo dello spessore radiale.
- Le quote mostrate in Archi sono nominali. Gli appoggi sono piani orizzontali nella ricetta. Dopo una trasformazione la posa e la scala della scena si applicano anche al nuovo profilo.
- Il centro di un arco molto ribassato può cadere fuori dal riquadro. Il valore resta disponibile in **Proprietà e formule**.
- La prima fase ha introdotto l’estruso monolitico. La suddivisione in conci e le operazioni di stabilità sono temi distinti. I testi di interfaccia e del catalogo sono disponibili in italiano e inglese, con ripiego italiano per le altre lingue.

## Domande per la review didattica

- **Matematica.** La differenza fra raggio di generazione, freccia e larghezza del vano è leggibile? La distinzione fra i due tipi di ribassamento è chiara passando dal cerchio unico ai due cerchi del sesto acuto?
- **Storia dell’arte.** I confronti Colosseo–Innocenti, Ponte Vecchio–Anji, Saint-Denis–sultano Hasan e Cordova–San Juan aiutano a leggere forme simili in contesti diversi? Quali dettagli fotografici o opere aggiungere?
- **Tecnologia e disegno.** Come si confrontano gli appoggi orizzontali e lo spessore radiale con le sezioni reali in muratura? Quali quote servono per passare dal prospetto CAD a una costruzione su carta o a una prova di stampa?

La cornice di ricerca è descritta da [Schola Fabra](https://www.scholafabra.com/ricerca.html). Il Centre des monuments nationaux propone un riferimento per una futura costruzione progressiva. [L’Art du trait](https://www.saint-denis-basilique.fr/enseignants/cycle-4/architecture-mathematiques-et-geometrie-l-art-du-trait)

## Seconda sperimentazione

M6 introduce Arte e Architettura tra Matematica e Disegno a mano. Colonne e Cupole usano il pulsante disabilitato del Rilievo. La revisione iconografica mantiene il formato della barra delle forme e alleggerisce i contorni. La guida Scholasticad UI indica la maniglia numerica e le scelte native condivise da Impostazioni, Isometrie e dagli editor di disegno.


| Milestone | Decisione e verifica |
| --- | --- |
| M7 | Riutilizzo del cursore di Isometrie ed editor di disegno, parsing localizzato del campo esatto e avvisi sui valori incompleti. Il riquadro a schermo intero usa la stessa vista. Il contesto riprende la scala del piano di lavoro e la posa della scena attraverso copie di sola visualizzazione. |
| M8 | I livelli restano indipendenti. Quote e Nomenclatura condividono il testo delle quote quando attive insieme. Il Lessico attiva Nomenclatura e consente di evidenziare i riferimenti. Una circonferenza generatrice molto grande può uscire dal riquadro. |
| M9 | Il vano è la regione piena delimitata dall’intradosso, da due prolungamenti verticali di altezza `h ≥ 0` e dalla base orizzontale. In scena il nuovo vano appoggia sulla base. Per una sottrazione passante lo spessore di estrusione deve attraversare la parete. |
| M10 | Ingrandimento nella scheda della foto, dettaglio del Colosseo dalla stessa fotografia, schemi ideali per un’opera per famiglia. Il catalogo conserva testo bilingue, licenze e link. |
| M11 | Da 3 a 25 conci per il tutto sesto. L’anteprima mostra i giunti, la forma della chiave e la parità del conteggio nelle proprietà. La conferma inserisce solidi indipendenti in una operazione History. |
| M12 | Intradosso semiellittico e spessore lungo la normale. Per `f < L/2` il prospetto può tracciare il segmento circolare con gli stessi luce e freccia. Catalogo iniziale con il ponte di Rennie. |
| M13 | Test unitari della geometria e runner Chrome per comandi, confronti, operazioni CAD, SPJ ed evidenze delle due risoluzioni. |

### Ricette e convenzioni

Il motore canonico in `js/helpers/ArchGeometry.js` risolve ricetta, limiti, geometria e contorno. Drawing usa il contorno che il motore passa anche al triangolatore. Per il vano aggiunge `mode: opening` e `leg` al formato SPJ. Le ricette dei corpi precedenti si leggono con il formato originario. Il centro locale rimane sulla linea d’imposta quando si modifica un oggetto e si riapplica la sua trasformazione. Modificare la gamba di un vano già posato può quindi alzare o abbassare il bordo inferiore rispetto al piano, lasciando ferme le imposte.

Per un’ellisse con `a = L/2`, `b = f` e parametro `θ ∈ [0, π]`, l’intradosso vale `P(θ) = (a cos θ, b sin θ)`. L’estradosso è `P + t n̂` con `n̂` parallelo a `(cos θ/a, sin θ/b)`. Gli appoggi giacciono alla quota delle imposte. Aggiungere t a entrambi i semiassi darebbe una seconda ellisse e cambierebbe la distanza lungo la normale fra le estremità degli assi. L’offset conserva questa distanza ed è generalmente una curva parallela non ellittica. Il campionamento controlla il passo sia del parametro sia della direzione della normale. Con semiassi uguali si ritrova il caso circolare. Con asse verticale maggiore, i fuochi sono sull’asse verticale.

Per il tutto sesto a conci, il motore divide entrambe le curve con la stessa griglia di angoli e chiude ogni settore con due giunti radiali planari. Ogni concio conserva luce, spessore, profondità, conteggio e proprio indice anche se viene spostato, raggruppato o modificato. La modifica di un concio agisce localmente. Aggiornare un intero insieme richiede rigenerarlo. L’angolo e le lunghezze degli archi sono ideali. Area e volume provengono dal settore discretizzato. Il concio in chiave compare per conteggi dispari, mentre per quelli pari cade un giunto sull’asse. La prima implementazione usa giunti a contatto. Nel ribassato circolare e nel ferro di cavallo un’estensione dovrà gestire i conci terminali tagliati sul piano d’imposta. Nel sesto acuto si dovranno studiare due successioni angolari e l’intersezione delle superfici di taglio al vertice, per mantenere chiuso anche il concio che attraversa la cuspide.

### Prova in aula

1. **Porta e finestre.** Aprire i due progetti dimostrativi e separare il risultato booleano per osservare parete e vani. Su un vano cambiare l’altezza rettilinea e controllare la linea d’imposta prima di sottrarre nuovamente.
2. **Confronto.** Aprire `confronto-ellittico-ribassato.spj`. I due archi hanno luce 90 mm e freccia 27 mm. In Archi sovrapporre il riferimento circolare all’ellittico e variare il rapporto dei semiassi.
3. **Centina.** Aprire `conci-centina.spj`, selezionare un concio alla volta nel normale flusso di esportazione e distinguere i due appoggi dalla centina temporanea. In una successiva prova materiale si possono misurare le tolleranze di stampa, montare i conci sulla centina, rimuoverla e osservare il ruolo dei contatti e degli appoggi. La prova geometrica del CAD riguarda accoppiamento, ingombri e discretizzazione.

### Review disciplinare

- **Matematica.** Quale accostamento di offset normale, coppia di ellissi e segmento circolare rende più chiara la differenza tra le curve?
- **Storia dell’arte.** Il dettaglio fotografico accanto allo schema rende riconoscibile l’elemento osservato? La scheda distingue correttamente il ponte ottocentesco dal ponte attuale? [Rochester Bridge Trust](https://rbt.org.uk/john-rennie/projects/waterloo-bridge/) · [Sezione dell’arco al London Museum](https://www.londonmuseum.org.uk/collections/v/object-94703/section-of-one-of-the-arches-of-waterloo-bridge/)
- **Tecnologia.** Quali quote di tolleranza e quale sequenza di montaggio rendono leggibile il ruolo della centina in una prova di stampa?

### Ripetizione dei test

Eseguire `node --test tests/regression/geometry/arch-geometry.test.cjs` per il motore. Eseguire `node tests/regression/settings/arch-workspace.cjs` con Chrome, Playwright, PHP e Python. Il runner cerca i cinque SPJ della prima fase nella cartella di evidenze di Engineering. Impostare `SCHAD_ARCH_EVIDENCE` per conservare nuovi screenshot, esportazioni e dimostratori.

La seconda fase ha passato i sette test unitari Archi e il collaudo Chrome a 1366×768 e 1024×600, con riapertura dei cinque SPJ originali. Nel collaudo CAD sono stati esercitati modifica e posa, Undo/Redo, intersezione e unione di solidi, sottrazione di vani, salvataggio e riapertura, ed esportazioni STL, 3MF, OBJ, PNG e Schematic.

La suite Node Impostazioni ha concluso 84 test su 85. L’errore `SETSQUARE_CSG_SOURCE_DEFINITE_INVALID` nello smusso positivo della Squadretta coincide con quello già riprodotto nella baseline della prima fase. Screenshot, esportazioni, log e progetti si trovano in `scholasticad-engineering/.test-driven/evidence/geometry-arches-phase2`.

Le tappe principali su `beta` sono `1d9075d` (menu), `e13e09b` (ambiente), `d323794` (annotazioni), `1eb9053` (vano), `92a6096` (catalogo), `c872a55` (conci), `ed173b6` (ellisse) e `3e61576` (documentazione e collaudo). `9c40137` adotta la maniglia condivisa e `85f864e` porta in anteprima i solidi effettivamente inseriti.

### Allineamento agli editor di disegno

Archi usa la barra comandi inferiore degli editor CAD e le animazioni condivise `fadeInDown` e `fadeOutUp`. La preferenza di sistema per il movimento ridotto salta la transizione. L’anteprima usa le dimensioni e il passo del piano di lavoro, la visibilità e l’altezza del piano verticale, e le immagini di sfondo con scala, posizione e opacità del progetto.

Nella barra della vista 3D, **Home** ripristina la vista iniziale e **+ / −** regolano lo zoom. I controlli **Sfondo**, **Oggetto** e **Mostra la scena** funzionano a pressione, come negli editor di disegno. Per questi tre controlli sono disponibili anche Spazio e Invio. La scena contestuale usa copie di sola visualizzazione e il prospetto può essere ingrandito separatamente. Le modifiche dei parametri conservano l’inquadratura scelta.

## Revisione dell’esperienza di lavoro · M14–M16

M14 porta il prospetto a sinistra e dispone anteprima e controlli nella colonna destra. Il confronto in Chrome con Tracciato a punti e Solido di rivoluzione ha portato a una griglia di circa due terzi e un terzo, con più spazio ai parametri di Archi. I controlli scorrono nella propria colonna. Il prospetto usa Home, zoom, rotella, trascinamento e frecce. Per i centri fuori campo, **Inquadra i centri** mostra il riferimento insieme all’arco. Le quote forniscono la scala metrica della costruzione.

M15 distingue **Corpo**, **Vano** e **Arco per conci**. Il numero di conci si imposta con la maniglia numerica e lo slider da 3 a 25. I colori della chiave e dei pezzi adiacenti aiutano a leggere l’anteprima. In scena i conci ricevono il colore base del generatore. Si sceglie la suddivisione alla creazione del tutto sesto. Ogni concio inserito si può riaprire e modificare con il proprio indice e la propria posa. Parametri, Proprietà e formule e Lessico sono viste alternative della stessa colonna, con il prospetto sempre visibile.

M16 apre **Nell’architettura** dalla barra inferiore. La vista mostra un’opera alla volta, con fotografia principale ingrandibile, dettaglio dove disponibile, indicazione di cosa osservare e schema ideale della tipologia. La fascia delle miniature passa alle altre opere della stessa famiglia. Crediti, licenze e fonti sono accessibili nella scheda. **Torna alla modellazione** ed Esc conservano parametri, modalità, livelli e inquadrature della bozza, senza inserimenti in History.

## Rifinitura conclusiva prima della review disciplinare

La preview inquadra la geometria nella sua posa effettiva all’apertura, al cambio di famiglia in automatico e con Home. Durante il trascinamento degli slider la camera resta ferma. A modifica conclusa, la vista automatica si adatta se il modello esce dal campo. Zoom e orbita scelti dall’utente restano attivi fino a Home. Piani e solidi contestuali mantengono le proprie dimensioni.

Le linguette della colonna destra restano visibili mentre scorrono parametri, formule e Lessico. Gli avvisi hanno uno spazio dedicato. Le quote numeriche appaiono con Quote o quando si seleziona deliberatamente una misura in Proprietà e formule. La selezione nel Lessico evidenzia il riferimento con la sola Nomenclatura. I contorni dei conci sono visibili in 3D e si applicano soltanto alla preview.

In **Nell’architettura**, il selettore conserva le miniature e la foto principale usa la copia di studio locale. Le copie di studio misurano da 1200 a 1600 px sul lato lungo. Per il Colosseo il dettaglio da 1250 px deriva da un nuovo ritaglio dell’originale con attribuzione a David Iliff e licenza CC BY-SA 3.0. Clic, trascinamento e Home controllano la fotografia. Gli schemi mostrano linea d’imposta, asse e riferimenti della famiglia a scopo didattico.

## Prospetto interattivo e nomenclatura

Le quote restano nel disegno con simboli e misure. Nel tutto sesto lo spessore si quota orizzontalmente all’imposta lungo un raggio. Per i profili a più centri il riferimento segue il raggio del ramo e per l’ellisse segue la normale. La costruzione usa simboli, punti e tratti ausiliari, con una chiave sintetica alla base del prospetto. La curva tratteggiata del confronto ellittico indica il ribassato circolare a pari luce e freccia.

La Nomenclatura usa una fascia con campioni grafici fuori dall’SVG. Passare su una voce evidenzia temporaneamente il riferimento; clic, tocco e tastiera fissano o deselezionano la voce. Il Lessico usa gli stessi riferimenti e attiva Nomenclatura all’apertura. Una proprietà matematica può mostrare il proprio riferimento con i livelli generali disattivati. La selezione di un termine non aggiunge una misura numerica al disegno.

Nel prospetto si possono interrogare direttamente curve, linea d’imposta, quote visibili, giunti e singoli conci. I bersagli invisibili distinguono il clic dal trascinamento. Quote, curve e giunti hanno precedenza sulla superficie del concio. Quando più bersagli della stessa priorità si sovrappongono, per esempio vicino a due curve con spessore minimo, la scelta resta disponibile nella legenda. Il pannello delle voci rimane in scala d’interfaccia durante lo zoom.

## Evidenziazioni disciplinari nel prospetto

La selezione riprende il contrasto, il tratto marcato, i punti e la campitura delle lezioni geometriche. Intradosso ed estradosso si evidenziano per intero con un tratto marcato e un alone chiaro. Gli spessori dei due tratti restano costanti sullo schermo durante lo zoom. I riferimenti lineari conservano il loro significato grafico. La linea d’imposta resta tratteggiata e, per l’angolo, l’arco è accompagnato dai lati della costruzione. Per i conci, la campitura della selezione si distingue dal colore ordinario della chiave. Giunti e giunto in chiave mantengono il proprio tracciato.

Luce, freccia e spessore mostrano la linea di misura, gli estremi e i richiami pertinenti. Nel tutto sesto la misura dello spessore è riportata fuori dall’appoggio. Nelle altre famiglie la misura segue il riferimento geometrico della costruzione, compresa la normale dell’ellisse. Con la sola Nomenclatura, la selezione mostra il termine in alto nel prospetto e lascia i valori numerici al livello Quote. Legenda, Lessico e interazione diretta condividono la selezione.

Le lezioni geometriche costruiscono i richiami tridimensionali da riferimenti definiti nella scena del solido. Il collaudo di riferimento è `SCHAD_ARCH_SEMANTIC_ONLY=1` con `tests/regression/settings/arch-workspace.cjs`. Le immagini di confronto sono nella cartella interna Engineering `.test-driven/evidence/archi-evidenziazioni`.


### Evidenziazioni nell’anteprima 3D

La stessa selezione del prospetto, della legenda, del Lessico e delle proprietà agisce nell’anteprima. Intradosso ed estradosso seguono le superfici estruse. La voce Concio usa come esempio il pezzo ordinario immediatamente a sinistra della sommità. Sul prospetto si può scegliere ogni singolo pezzo, con riconoscimento del concio in chiave quando presente. La preview evidenzia lo stesso componente e mostra le tracce dei giunti sulle facce anteriore e posteriore. Luce, freccia, spessore, linea d’imposta e riferimenti matematici sono disegnati nella sezione a metà profondità. I riferimenti seguono la posa della bozza e restano separati dai materiali e dalla geometria salvata nel progetto.

La prova mirata in Chrome si esegue con `SCHAD_ARCH_PREVIEW_REFERENCES_ONLY=1` e `tests/regression/settings/arch-workspace.cjs`. Le immagini si trovano nella sottocartella Engineering `archi-evidenziazioni/preview-3d`.

## Sperimentazione policentrica

### M1 · Costruzioni e dominio

Le costruzioni sono varianti parametriche di studio. Il repertorio storico contiene più modi di tracciare profili della stessa famiglia. Per il tricentrico si confrontano le costruzioni a centri multipli dello [studio sui basket-handle](https://www.mdpi.com/2073-8994/11/10/1243); per l’inflesso e il Tudor si confrontano le figure del [manuale di Payne](https://upload.wikimedia.org/wikipedia/commons/a/a9/Practical_geometry_for_builders_and_architects_%28IA_practicalgeometr00paynrich%29.pdf#page=186) e la classificazione [Treccani](https://www.treccani.it/enciclopedia/arco_%28Enciclopedia-dell%27-Arte-Medievale%29/). La [lezione della Sapienza](https://elearning.uniroma1.it/course/section.php?id=30712) inquadra il lessico del disegno architettonico.

Con semiluce a e freccia f, si costruisce il ramo sinistro dall’imposta (-a, 0) alla chiave (0, f). L’angolo θ della tangente si misura dalla verticale verso destra. Per un tratto con raggio orientato q, la variazione di posizione da α a β è q·(cos α − cos β, sin β − sin α). Il centro è P + q·(cos α, −sin α), dove P è l’inizio. Definiti d₁ = (cos 0 − cos θ, sin θ − sin 0), d₂ = (cos θ − cos φ, sin φ − sin θ) e D = det(d₁, d₂), i due raggi orientati sono q₁ = det((a, f), d₂)/D e q₂ = det(d₁, (a, f))/D. I due tratti condividono la stessa tangente al raccordo. Il ramo destro è la riflessione percorsa in senso inverso.

- Tricentrico, preset f/L = 0,30 e raccordo a 45°. La tangente in chiave è orizzontale e le due metà dell’arco centrale appartengono alla stessa circonferenza. Si richiede 0 < q₁ < q₂.
- Inflesso, preset f/L = 0,34 e raccordo a 80°. La tangente in chiave è a 40° dalla verticale. Si richiede q₁ > 0 > q₂. Il raccordo è C¹ con un salto di curvatura: il cambio di segno avviene fra due curvature finite e non attraverso una curvatura nulla.
- Tudor, preset f/L = 0,325 e raccordo a 50°. La tangente in chiave è a 78° dalla verticale. Si richiede 0 < q₁ < q₂. La chiave forma una cuspide anche nell’inflesso.

L’angolo di raccordo è il parametro di forma. Rimane tra 10° e 85°, separato di almeno un grado dall’angolo finale. Il sistema deve fornire raggi orientati nel dominio della variante. L’estradosso usa q + t a centro invariato, mantenendo i raccordi tangenti. La chiave esterna è l’intersezione con l’asse di simmetria; la costruzione è valida solo se l’intersezione conserva l’ordine dei tratti e il segno delle curvature. Le imposte sono orizzontali. I vani usano l’intradosso con eventuali spalle verticali.

Nel tricentrico, nell’inflesso e nel Tudor le barre **Luce**, **Freccia** e **Angolo di raccordo** tengono conto degli altri parametri. Per il corpo dell’inflesso si adatta anche **Spessore**. **Profondità** resta indipendente. La scala include un margine indicativo del 15% dell’intervallo per lato, entro i limiti del parametro, per esplorare gli errori.

Durante il trascinamento le scale restano ferme, mentre l’anteprima e i messaggi si aggiornano. Al rilascio, oppure confermando un numero con Invio o uscendo dal campo, le barre conservano i valori inseriti. Le variazioni degli estremi entro metà del margine lasciano ferma la scala. Se manca un intervallo utilizzabile, resta disponibile la scala precedente. Si possono sempre digitare valori oltre la scala suggerita.

M2 introduce il motore e le verifiche di geometria. M3 integra i riferimenti disciplinari, il confronto e le ricette. M4 copre catalogo, browser e progetti dimostrativi.

### M2–M4 · Motore, rappresentazione e collaudo

I tratti circolari conservano centro, raggio orientato, intervallo angolare, estremi e direzioni tangenti. Il campionamento per la mesh include tutti i raccordi e le chiavi. Il passo angolare è al più 2,5° con errore di corda al più t/8 per il corpo. I test confrontano quote, punti, raggi e tangenti con tolleranza assoluta 10⁻⁸ nelle unità del modello e verificano l’incidenza chiusa e il volume dell’estrusione. Il profilo di ogni ramo valido progredisce monotonamente verso la chiave e l’offset conserva il verso di curvatura; una chiave esterna impossibile rende la ricetta non valida.

Il confronto nel tricentrico sovrappone semiellisse e ribassato circolare a luce e freccia identiche. Il prospetto mostra centri, raggi, punti di tangenza e tangenti comuni. «Inquadra i centri» include quelli lontani su richiesta. Raccordi, cuspide e curvatura sono consultabili nel Lessico. L’anteprima 3D distingue le superfici estruse e i riferimenti della sezione. Il valore dell’angolo di raccordo viene salvato nella ricetta SPJ.

Il catalogo propone Puente de la Barquera come esempio di famiglia carpanel, Ca’ d’Oro per l’inflesso e la finestra occidentale della King’s College Chapel per il Tudor. Gli schemi mostrano le varianti ideali del laboratorio. I crediti CC BY-SA 4.0 e le fonti sono nelle singole schede. I tre progetti SPJ dimostrativi e le schermate si trovano in Engineering, `.test-driven/evidence/geometry-arches-polycentric`. Le modalità di collaudo Chrome sono `SCHAD_ARCH_POLYCENTRIC_ONLY=1` e `SCHAD_ARCH_POLYCENTRIC_CAD=1`.

## Rifinitura didattica delle geometrie policentriche

La selezione **Curvatura** evidenzia i tratti laterali con linea piena color terra e i tratti superiori con linea verde tratteggiata. Le due voci κ₁ e κ₂ possono evidenziare i gruppi separatamente. O₁ e O₃ individuano le circonferenze laterali. Nel tricentrico il tratto centrale appartiene interamente a O₂, mentre nell’inflesso e nel Tudor le due circonferenze superiori, O₂ e O₄, hanno lo stesso raggio. I tratti colorati della vista 3D sono le superfici estruse dagli stessi campioni dell’intradosso. κ si riferisce alla curva generatrice nel piano del prospetto.

Sul ramo sinistro, percorso dall’imposta alla chiave, l’angolo θ è misurato dalla verticale verso destra. Il versore tangente è û = (sin θ, cos θ). Distinguere û dai punti T₁ e T₂, e r = |q| da q orientato. Nella convenzione del modello κ = 1/q e |κ| = 1/r. I tratti curvano nello stesso verso nel tricentrico e nel Tudor e in versi opposti nell’inflesso. I raccordi dell’inflesso condividono la tangente, ma la curvatura ha un salto di segno. La punta in chiave dell’inflesso e del Tudor è matematicamente un punto angoloso. La lunghezza si calcola usando gli angoli al centro in radianti e l’angolo in chiave usa le direzioni tangenti dei rami.

**Punto di tangenza** mette in evidenza T₁ e T₂. **Raccordo e tangente comune** aggiunge i raggi, i centri e il segno di perpendicolarità. Nella tangenza interna i due centri si trovano dalla stessa parte del punto, nella tangenza esterna si trovano da parti opposte. In 3D il tratteggio lungo la profondità rappresenta la generatrice del raccordo. La superficie può occludere questo riferimento a seconda dell’inquadratura. La selezione lascia intatto lo zoom e **Inquadra i centri** rimane disponibile per i centri lontani.

La raccolta include, oltre alle tre opere precedenti, Thames Street Bridge e Ickford Bridge, Kilfane e St Mary’s a Callan, il fronte occidentale di Gloucester e Anne Boleyn’s Gateway a Hampton Court. Le fotografie, le miniature e i ritagli locali riportano fonti e licenze nelle schede. Dove la fonte o la fotografia consente un confronto formale, la scheda descrive il profilo senza dedurre il tracciato metrico.

Le prove comparative si eseguono in Chrome con `SCHAD_ARCH_POLISH_POLYCENTRIC=1` insieme a `SCHAD_ARCH_POLYCENTRIC_ONLY=1`. Le evidenze sono in Engineering, `.test-driven/evidence/geometry-arches-polycentric-rifinitura`.
