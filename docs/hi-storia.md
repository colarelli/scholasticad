# Hi-Storia

**Hi-Storia** scava in un modello il posto per l’elettronica: schede, breadboard e canaline per i fili. Si disegna su un lato del pezzo, in millimetri, e nella scena arriva un Vuoto solo. Si trova in **Disegno a mano**, dopo Linea.

1. Scegli il pezzo pieno in cui scavare e premi **Hi-Storia**.
2. Scegli il **Lato dello scavo**: fai clic su quel lato del pezzo, in alto a destra, o premi uno dei sei pulsanti. Il lato dove lavori è chiaro con il bordo rosa, sia sul pezzo sia nel disegno, e in alto a sinistra c’è scritto il suo nome. Nel disegno lo vedi da fuori, e sui bordi c’è scritto che cosa c’è da ogni parte.
3. Aggiungi schede, breadboard e canaline con i pulsanti sopra il disegno, e spostale trascinandole. Sul pezzo vedi subito come viene lo scavo.
4. Premi **Inserisci**. Lo scavo arriva al suo posto, a filo del lato.
5. Scegli anche il pezzo e premi **Unione**. Solo adesso è scavato davvero.

Un disegno sta su un lato solo: se cambi lato, ci va tutto il disegno. Per scavare anche da un’altra parte premi **Inserisci**, poi di nuovo **Hi-Storia**, e fanne un altro. Gli scavi che hai già inserito si vedono in grigio anche dall’altra parte: così un foro per i fili arriva giusto nel posto della scheda.

## Spostare, girare, eliminare

Fai clic su un elemento, nel disegno, sul pezzo o nell’elenco **Nel disegno**. Accanto compaiono i suoi pulsanti.

- **Elimina** lo toglie. Fanno lo stesso il cestino accanto al suo nome, nell’elenco, e il tasto Canc.
- **Gira di 90°** gira una scheda o una breadboard. Per un altro angolo apri **Posizione** e scrivi la **Rotazione**.
- La freccia curva in alto riporta indietro di un passo, anche dopo Elimina.

## Schede e breadboard

**Scheda** aggiunge una Nano R4, con i perni che entrano nei suoi fori e l’uscita per la spina. In **Modello** c’è anche **Altra scheda**: parte dalle misure in vista e non ha perni finché non li aggiungi. Le breadboard sono due, mini e da 400 punti.

Accanto a ogni misura c’è scritto chi l’ha data.

| Scritta | Che cosa vuol dire |
| --- | --- |
| **dal produttore** | È nella scheda tecnica. |
| **da controllare** | È un valore di partenza. Misura col calibro prima di stampare. |
| **misura tua** | L’hai scritta tu. |

- **Lunghezza e larghezza**, in **Misure della scheda**, sono quelle della scheda. Lo spazio in più lo aggiunge **Gioco attorno**, uguale su ogni lato.
- **Profondità** va dal lato del pezzo al fondo dello scavo. Deve contenere la scheda e i fili attaccati.
- **Orizzontale e Verticale**, in **Posizione**, si contano dal centro del lato.
- **Perni.** Ogni perno sta su un piedino, che solleva la scheda dal fondo. I fori si misurano dall’angolo in basso a sinistra della scheda. Un piedino troppo vicino alla parete o a un altro piedino si stringe da solo.
- **Uscite.** Da un’uscita passano la presa e la spina. La lunghezza dice fin dove si scava fuori dal posto della scheda: se non arriva al bordo del pezzo, la spina non entra.

## Canaline

1. Premi **Canalina** e fai clic dove comincia, di solito dentro il posto di una scheda. Fai clic a ogni curva. Per finire premi Invio, **Fine canalina** o fai clic di nuovo sull’ultimo punto. **Interrompi** la lascia perdere.
2. Misura il filo col calibro e scrivi il **Diametro del filo**. La canalina diventa 1 mm più larga e più profonda. Larghezza e profondità si possono poi cambiare, per esempio per far passare due fili insieme.
3. Per correggere il percorso trascina i punti. Il pallino a metà di un tratto aggiunge una curva.
4. **Foro all’inizio** e **Foro alla fine** bucano il pezzo da parte a parte: da lì il filo arriva dall’altro lato, per esempio a un bottone.

## Che cosa controlla

Mentre disegni, Hi-Storia prova lo scavo nel pezzo.

- **Resta uno spessore di … mm.** È il materiale fra il fondo dello scavo e l’altra parte del pezzo, nel punto più sottile. Ne servono almeno 1,2. Gli altri Vuoti che entrano nel pezzo contano già: se scavi da due lati, vedi quanto resta in mezzo.
- **In giallo** ci sono le pareti più sottili di due passate dell’ugello: 0,8 mm con un ugello da 0,4. L’ugello è quello scritto in [Prima di stampare](prima-di-stampare.md).
- **Un cerchio rosso** dice dove l’Unione non riesce. Basta spostare di poco uno dei due elementi.

Sono avvisi: **Inserisci** funziona lo stesso.

## Cambiarlo dopo

Scegli lo scavo, apri **Proprietà** e premi **Modifica disegno**. Il disegno si riapre com’era, anche se lo scavo è stato spostato, girato, duplicato o salvato. Dopo l’Unione premi prima **Separa**.

Se cambi lo spessore del pezzo, o se dopo averlo girato l’Unione non riesce, riapri il disegno e premi **Applica**: Hi-Storia rifà lo scavo sul pezzo com’è adesso.

Lo scavo si sposta e si gira, ma le maniglie non lo allungano: la scheda non ci starebbe più. Lo stesso vale per il pezzo che lo contiene, finché non premi **Separa**. Se lo scavo è stato tagliato o specchiato la forma resta, ma il disegno non si riapre più.

## Stampa

Con lo scavo in alto non servono supporti. Con lo scavo in basso sì, perché il suo soffitto è largo: se la forma lo permette, stampa il pezzo capovolto. [Prima di stampare](prima-di-stampare.md) lo mostra. Prima del pezzo intero stampa un blocchetto con il posto della scheda e una canalina, poi prova la scheda, la spina e il filo.

## Mouse, dito e tastiera

- La rotellina ingrandisce. Il pulsante destro, o **Sposta vista**, sposta la vista. Il pezzo in alto a destra si gira trascinandolo. **Home** rimette a posto tutti e due.
- Le frecce spostano l’elemento scelto di un passo della griglia, con Shift di dieci. Canc lo elimina.
- Disegnando una canalina, le frecce muovono il punto, Spazio lo fissa e Invio finisce. Con Shift il tratto resta orizzontale o verticale.
- Le due frecce curve in alto, o Ctrl+Z e Ctrl+Y, annullano e ripristinano un passo del disegno. Fuori dalla finestra, tutto lo scavo è un passo solo.
- **Annulla**, accanto a Inserisci, chiude la finestra e lascia il progetto com’era.

## Che cosa non fa

- Conosce solo la Nano R4. Per le altre schede c’è **Altra scheda**.
- Non controlla i collegamenti elettrici, e non fa coperchi.
- Lo scavo parte da una faccia piana, la più grande da quella parte. Su un lato curvo o inclinato parte dal punto più sporgente.
- Il disegno si salva con **Inserisci**. Se chiudi la pagina prima, si perde.

## Come è salvato

Lo scavo è un solido come gli altri, con la forma scritta per intero nel progetto. Accanto alla forma c’è la sua ricetta, `userData.wiring`, in millimetri e vista dal lato scelto: gli elementi con le loro misure, e per ogni misura chi l’ha data (`maker` il produttore, `yours` chi disegna, `start` un valore da controllare). Una versione precedente di ScholastiCAD apre il progetto e fa l’Unione, ma non riapre il disegno, lascia allungare lo scavo e in un pezzo importato può lasciarlo chiuso da una pellicola.

Il CAD non conserva quanto è stato girato un solido importato. La ricetta ha per questo quattro punti della forma: confrontandoli, `js/helpers/WiringPlan.js` ritrova il lato e si accorge se la forma è cambiata. `js/workers/wiring.js` unisce gli elementi e misura che cosa resta del pezzo, nello stesso worker delle unioni. Lo scavo finisce al piano di lavoro: il CAD rialza ciò che va più giù, e lo scavo perderebbe il suo posto. Dove esce dal pezzo va un decimo di millimetro più in là: il CAD sposta di poco un solido importato prima di tagliarlo, e uno scavo a filo resterebbe chiuso da una pellicola. All’apertura e al piano di lavoro lo fa solo durante l’Unione, e nella scena resta a filo. La forma del posto di una scheda è in `js/helpers/BoardRoom.js`.

## Verifica locale

```powershell
node --test tests/regression/geometry/board-room.test.cjs
node --test tests/regression/geometry/wiring.test.cjs
node --test tests/regression/settings/wiring-workspace.test.cjs
```

Le prime due non usano il browser. Provano anche disegni a caso e confrontano lo scavo con un conto indipendente. La terza usa Chrome, Playwright e PHP.
