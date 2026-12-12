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
2. Scegliere **Archi** nella barra delle forme. Nel ribassato circolare impostare luce 100 mm e freccia 30 mm. Aprire **Proprietà e formule**, selezionare **Raggio** e confrontare il valore 56,67 mm con il raggio evidenziato.
3. Passare al sesto acuto e applicare **Equilatero**. Cambiare la freccia per esplorare il passaggio fra i preset. Nel ferro di cavallo attivare **Quote** e confrontare la luce alle imposte con la larghezza massima del vano.
4. Inserire un arco, ruotarlo e aprire **Proprietà → Modifica arco**. Cambiare la profondità. Usare Annulla/Ripeti e provare a salvare e riaprire lo SPJ. Le misure della ricetta in origine sono distinte dalle dimensioni trasformate in scena.
5. Aprire **Nell’architettura** e accostare le fotografie di due opere della stessa famiglia. Le opere guidano la lettura del prospetto e offrono contesti costruttivi diversi.

## Perimetro della sperimentazione

- I campi accettano misure da 0,1 a 1000 mm, con ingombro frontale massimo di 2000 mm. Il prospetto mostra la discretizzazione impiegata dalla mesh. La suddivisione ha passo massimo di 2,5° e scarto massimo della corda pari a un ottavo dello spessore radiale.
- Le quote mostrate in Archi sono nominali. Gli appoggi sono piani orizzontali nella ricetta. Dopo una trasformazione la posa e la scala della scena si applicano anche al nuovo profilo.
- Il centro di un arco molto ribassato può cadere fuori dal riquadro. Il valore resta disponibile in **Proprietà e formule**.
- La rappresentazione di questa fase è un estruso monolitico. La suddivisione in conci e le operazioni di stabilità sono temi distinti. I testi di interfaccia e del catalogo sono disponibili in italiano e inglese, con ripiego italiano per le altre lingue.

## Domande per la review didattica

- **Matematica.** La differenza fra raggio di generazione, freccia e larghezza del vano è leggibile? La distinzione fra i due tipi di ribassamento è chiara passando dal cerchio unico ai due cerchi del sesto acuto?
- **Storia dell’arte.** I confronti Colosseo–Innocenti, Ponte Vecchio–Anji, Saint-Denis–sultano Hasan e Cordova–San Juan aiutano a leggere forme simili in contesti diversi? Quali dettagli fotografici o opere aggiungere?
- **Tecnologia e disegno.** Come si confrontano gli appoggi orizzontali e lo spessore radiale con le sezioni reali in muratura? Quali quote servono per passare dal prospetto CAD a una costruzione su carta o a una prova di stampa?

La cornice di ricerca è descritta da [Schola Fabra](https://www.scholafabra.com/ricerca.html). Il Centre des monuments nationaux propone un riferimento per una futura costruzione progressiva. [L’Art du trait](https://www.saint-denis-basilique.fr/enseignants/cycle-4/architecture-mathematiques-et-geometrie-l-art-du-trait)

## Seconda sperimentazione

M6 introduce Arte e Architettura tra Matematica e Disegno a mano. Colonne e Cupole usano il pulsante disabilitato del Rilievo. La revisione iconografica mantiene il formato della barra delle forme e alleggerisce i contorni. La guida Scholasticad UI indica la maniglia numerica e le scelte native condivise da Impostazioni, Isometrie e dagli editor di disegno.
