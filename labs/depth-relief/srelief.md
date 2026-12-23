# ScholastiCAD Relief 1

Un file `.srelief` è un progetto locale del laboratorio. Contiene l'immagine originale anche quando il lavoro mostra solo una porzione rettificata. Prima di distribuirlo verifica che sia possibile condividere la foto e il suo nome. Per condividere soltanto la geometria usa STL.

## Contratto geometrico

Un lettore CAD può ricostruire il solido con tre voci. La funzione `readRelief(blob)` nel [lettore condiviso](../../js/helpers/srelief.mjs) restituisce `mesh`, `provenance` e una mappa delle voci residue. Non inizializza il laboratorio, il motore 3D o alcun modello AI.

| Voce | Significato |
|---|---|
| `manifest.json` | `format = scholasticad-relief`, `version = 1`, `units = mm`, `profile = complete` |
| `relief.json` | `geometry.type = heightfield`, dimensioni e scale fisiche, descrittore della griglia, provenienza e versione della costruzione |
| `heightmap.f32` | Mappa finale della vista salvata, alla risoluzione di esportazione, inclusi gli interventi applicabili alla vista |

La costruzione `rectangular-heightfield` versione 1 segue [mesh.js](mesh.js). Il centro della faccia inferiore è l'origine. X cresce verso destra, Y verso l'alto dell'immagine, Z verso l'esterno della base. Il piano inferiore è Z = 0. Le righe di campioni partono in alto a sinistra. Per ogni colonna `i` e riga `j`, numerate da zero, con `w = columns`, `h = rows` e dimensioni prese da `geometry`:

```text
x = (i / (w - 1) - 0.5) * width
y = (0.5 - j / (h - 1)) * depth
z = base + relief * map[j * w + i]
```

`relief` è il fattore in mm per unità di mappa. Il massimo effettivo è `base + relief * max(map)`. Le scale Y e Z sono già applicate ai parametri geometrici. La rotazione sul piatto, in gradi attorno a Z, riguarda la stampa e rimane nella sessione. Ogni cella con vertici A e B sopra, C e D sotto si divide lungo B–C nei triangoli ACB e BCD. Chiudere il perimetro con fianchi verticali e fondo piano.

La vista `art` include la composizione. Le viste di confronto `global`, `multi` e `graphic` salvano la superficie visualizzata mantenendo gli elementi modificabili nella sessione. La provenienza distingue la sorgente di profondità dalla vista. Per una stima AI registra modello, dispositivo e precisione, senza i pesi.

## Importazione nel CAD

Il [modulo CAD](../../js/helpers/srelief-cad.mjs) si carica alla selezione di un file `.srelief`. Verifica il contenitore e i dati geometrici. La validazione della sessione di modifica spetta al laboratorio. L'importazione aggiunge un unico solido chiuso alla scena e una voce alla cronologia. Gli assi del laboratorio (X, Y, Z) diventano (X, Z, −Y) nel CAD, con la base sul piano Y = 0.

Il solido `ImportedGeometry` conserva in `userData.depthRelief` versione 1 i dati necessari per ricostruire la superficie locale.

- `construction`, `constructionVersion`, `units`, `width`, `depth`, `base` e `relief` descrivono la costruzione in mm. `provenance` riporta la vista e la sorgente, con modello, dispositivo e precisione per l'AI.
- `heightmap` conserva `columns`, `rows` e `data`, i byte originali della mappa Float32 little-endian in Base64 (`encoding = float32-le-base64`). La serializzazione JSON mantiene così la precisione dei campioni.
- `grid` registra colonne e righe effettive della mesh. Oltre 100.000 triangoli si può scegliere di ridurre il lato lungo a 192 campioni. Ogni asse usa il campione più vicino, estremi inclusi. Questo può cambiare l'altezza massima. La mappa originale resta integra.
- `frameCenter` è il centro del volume di ingombro prima delle trasformazioni di scena. La mesh locale sottrae questo vettore ai vertici e l'oggetto lo riceve come posizione iniziale. Le trasformazioni CAD restano separate dalla mappa.

Il CAD conserva questi dati anche duplicando il solido e nel normale salvataggio SPJ. L'oggetto esclude foto, maschere, archivio e pesi AI. Per modificare la composizione usa ancora il laboratorio e il progetto originale.

## Proprietà del bassorilievo nel CAD

Il pannello lavora su una bozza. Larghezza e profondità mantengono inizialmente il loro rapporto. Lo spessore della base e l'altezza del rilievo sono indipendenti. Quest'ultima misura la distanza tra la faccia superiore della base e il punto più alto della superficie, prima delle trasformazioni CAD. Per una mappa con massimo `p > 0`, impostare un'altezza `a` assegna `relief = a / p`. Se la griglia ha solo valori nulli, la sola base determina l'altezza. Cambiare dettaglio mantiene il fattore di scala e aggiorna la quota in base al massimo della nuova griglia.

Il CAD controlla i campioni della mappa, le dimensioni, i vertici e le facce rispetto alla costruzione salvata, anche dopo aver riaperto un progetto SPJ. Se la geometria è stata deformata e non corrisponde più alla costruzione, la modifica parametrica viene bloccata. Le repliche collegate sono escluse. Applicando la bozza si rigenera la geometria dalla mappa originale mantenendo il riferimento iniziale della base e riapplicando le trasformazioni. La conferma crea una sola voce nella cronologia. Chiudendo il pannello si scartano le modifiche in sospeso. Il file `.srelief` di partenza rimane invariato.

## Dati per riprendere la sessione

- Il campo facoltativo `journalEntries` di `session.json` conserva le tracce del diario con autori, data, testo e immagine facoltativa del confronto (campo `image` del diario CAD, JPEG da 720 px di larghezza, data URL fino a 100 000 byte). Il limite complessivo del diario resta 300 000 byte. Le versioni del laboratorio con diario solo testuale rifiutano progetti con allegati. I progetti precedenti si aprono con diario vuoto. Il CAD importa la geometria senza copiare le tracce nel diario della scena.
- `session.json` conserva le impostazioni del laboratorio, comprese le scale di modifica e i vincoli dimensionali, la vista, l'elemento selezionato, gli elementi in ordine, i riferimenti alle mappe e i punti di ancoraggio e segmentazione.
- `source/original.png` conserva i pixel decodificati dell'immagine iniziale, ricodificati in PNG. `source/working.png` è presente dopo una rettifica. `source/grid.rgba` contiene quattro byte RGBA per punto della griglia finale, così l'elaborazione può riutilizzare esattamente il campionamento originale.
- `depth/global.f32` e `depth/multi.f32` sono facoltative e mantengono le rispettive risoluzioni native. Ogni mappa Float32 usa byte little-endian e valori finiti tra 0 e 1.
- `masks/N.u8` conserva un byte 0 o 1 per punto della maschera confermata N, alla risoluzione della sua creazione.

Il caricamento verifica la coerenza tra superficie salvata e ricostruita con tolleranza assoluta 0,00001 sulle quote normalizzate. Il nuovo lavoro parte con cronologia vuota e vista della fotocamera iniziale. Il modello eventualmente caricato da file nella scheda rimane quello disponibile per calcoli successivi. La riapertura non ripete l'inferenza.

## Contenitore e limiti

ZIP32 a disco singolo, metodo STORE, nomi ASCII relativi, JSON UTF-8. Nessun campo extra, commento, descrittore o cifratura. Ordine della directory centrale uguale all'ordine dei file. Il lettore verifica dimensioni, nomi univoci e CRC-32 e non estrae file sul disco. Il CRC rileva errori accidentali e non certifica l'autore. Ricomprimere l'archivio con impostazioni diverse può renderlo illeggibile.

Limiti della versione 1: 192 MiB, 80 voci, 1 MiB per documento JSON, 32 Mi pixel per immagine e 16.384 pixel per lato. Griglia finale e maschere fino a 1024 per lato, profondità globale fino a 1600. Massimo 64 elementi con un totale di 16 Mi campioni alla risoluzione finale per contenere la memoria delle anteprime. Modifiche incompatibili richiedono una nuova versione.
