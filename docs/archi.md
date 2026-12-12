# Archi · sperimentazione su beta

## Progettazione

Il prospetto usa millimetri in XY, con Y crescente verso la chiave e origine al centro della linea d’imposta. L’estrusione occupa da −p/2 a +p/2 lungo Z. Questa origine resta fissa quando si aggiorna la ricetta, anche se cambia l’ingombro. La luce L misura il vano tra le imposte. Nel ferro di cavallo la larghezza massima del vano è 2r.

Per l’estradosso si aumenta ogni raggio di t, mantenendo ciascun centro. Le circonferenze esterne si tagliano a Y = 0 per avere due appoggi orizzontali. Nel sesto acuto si sceglie l’intersezione superiore dei due cerchi esterni e si conserva la cuspide. Lo spessore t è radiale su ogni tratto, quindi la misura verticale alla cuspide e la larghezza dell’appoggio possono differire da t. Per ottenere una chiave appuntita che sia anche il punto più alto, i centri dei due rami sono opposti alle rispettive imposte e f > L/2. Fra L/2 e √3·L/2 si ottiene il sesto acuto ribassato.

Una ricetta versionata contiene soltanto ingressi costruttivi. Il risolutore restituisce cerchi, intervalli angolari, punti caratteristici, profilo campionato e proprietà. Anteprima SVG e mesh usano lo stesso anello con punti esatti alle imposte, in chiave e agli estremi orizzontali. La triangolazione riusa `THREE.ShapeUtils`; le due facce di estremità condividono gli indici con i fianchi.

Il Tracciato e il Solido di rivoluzione forniscono il modello dell’ambiente e `Preview3D`. Isometria mostra il passaggio fra scena ed editor. La sostituzione atomica usata per gli editor di sorgente conserva materiale, stato pieno/vuoto e posa. Il caricatore SPJ riproduce le trasformazioni della primitiva a partire dalla ricetta. Le lezioni geometriche forniscono la grafica delle quote, i riferimenti evidenziabili e il modello di bozza per un futuro dimensionamento inverso.

Il generatore lavora con ingresso luce/freccia e con famiglia esplicita. Per estenderlo si aggiunge una costruzione profilo al registro delle famiglie. Per gli ingressi inversi servirà un adattatore al flusso `LessonDimensionDraft`, che risolva la ricetta canonica e scelga il ramo secondo la famiglia prima di aggiornare la bozza. Per i conci, gli intervalli angolari permettono di introdurre tagli senza cambiare la definizione dell’arco. I cerchi e i punti notevoli permettono inoltre di rivelare la costruzione in passaggi. Queste estensioni rimangono nel piano di ricerca.

## Milestone

| Stato | Milestone | Verifica prevista |
| --- | --- | --- |
| Completata | M0 · Progettazione | Ricognizione degli editor, del caricatore SPJ, delle lezioni e dei runner. Specifiche `CAP-ARCHI`, `REQ-ARCHI`, `RISK-ARCHI` in Engineering. |
| Completata | M1 · Motore | Verificate formule e dominio, sezioni chiuse, assenza di autointersezioni, orientamento delle facce e volume. |
| Implementata | M2 · Ambiente | Selettore, campi localizzati, due viste, conferma e annullamento. Collaudo congiunto in M5. |
| Implementata | M3 · Rappresentazioni | Quote, costruzione e nomenclatura indipendenti, formule e riferimenti selezionabili. Collaudo congiunto in M5. |
| Implementata | M4 · Catalogo | Undici opere in quattro famiglie, testi IT/EN, fonti e miniature WebP locali. |
| In corso | M5 · Collaudo | Browser a 1366×768 e 1024×600, History, SPJ, posa, booleane, export ed esempi. |

I runner esistenti per le lezioni misurano il modello dalla scena principale, mentre `drawing-settings-v2.cjs` copre le ricette di disegno. Il runner Archi adotta lo stesso avvio PHP e Chromium e mette in relazione la sezione SVG del nuovo ambiente con i vertici della mesh che viene inserita.

Il catalogo [`assets/arch-catalog/catalog.json`](../assets/arch-catalog/catalog.json) contiene i testi per lingua, la scheda della fonte e l’attribuzione fotografica. Per estenderlo si aggiunge una scheda con ID unico, famiglia, descrizione, indicazione di osservazione e fonti. Le miniature ridimensionate e convertite in WebP mantengono le licenze individuali indicate nella scheda.
