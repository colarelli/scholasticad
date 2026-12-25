# Prima di stampare

**Prima di stampare** guarda tutto il lavoro come lo riceverà la stampante.
Dice quanti pezzi separati usciranno, mostra i punti da controllare e prevede
dove serviranno i supporti. Sono avvisi, non errori. Sei pedine staccate vanno
benissimo, la gamba staccata di un tavolo no. Lo sai tu, che hai disegnato il
lavoro.

1. Apri **Salva ed esporta il progetto** e, in **Per la stampa 3D**, scegli
   **Controlla prima di stampare**. Il pannello si apre a destra e la scena
   resta attiva. Mentre correggi, gli avvisi si aggiornano.
2. Rispondi alla domanda sulla stampante. All’inizio il piatto è di
   200 × 200 × 200 mm e l’ugello è da 0,4 mm. Se sono giusti premi **Sì**.
   Altrimenti premi **Cambia** e scegli il modello, oppure scrivi le misure.
   Finché il pannello è aperto, il piatto prende il posto del piano di lavoro.
3. Leggi quanti pezzi usciranno, quanto misura il lavoro e se entra nel piatto.
   Se entra soltanto girato, il piatto si gira nel disegno. **Mostra** dà a ogni
   pezzo un colore e, se sono pochi, un numero.
4. Leggi gli avvisi. Quelli rossi, in **Da correggere**, riguardano ciò che
   uscirà sbagliato o non uscirà affatto. Quelli gialli, in **Da guardare**,
   riguardano ciò che si può stampare ma merita un’occhiata. **Mostra** sposta la
   vista sul punto e seleziona il solido, così puoi correggerlo subito.
5. In **Supporti** premi **Mostra** per vedere, in blu, dove la stampante avrà
   probabilmente bisogno di un sostegno.
6. Quando il lavoro è come lo vuoi, esporta il file **STL** dal pannello.

Le misure della stampante restano su questo computer e non entrano nel progetto.

## Sul piatto conta l’ugello, in altezza conta lo strato

La stampante disegna un piano alla volta. Sul piano il tratto più stretto è
largo quanto l’ugello, di solito 0,4 mm. In altezza il particolare più piccolo è
alto uno strato, circa metà dell’ugello.

Prendi una T in rilievo. Se è stesa in cima a un cubo, tutti i suoi tratti
devono essere larghi almeno 0,4 mm. Se è in piedi su una faccia, la gamba deve
essere ancora larga 0,4 mm, ma alla barretta bastano 0,2 mm di altezza.

Il pannello avvisa in quattro casi:

- un tratto è più stretto di una passata dell’ugello e può sparire (rosso);
- un rilievo è più basso di uno strato e può non vedersi (rosso);
- una parte è alta più di cinque volte la sua larghezza e ha meno di due
  passate, 0,8 mm: si rompe facilmente (giallo);
- un rilievo è largo meno di una passata e mezza, 0,6 mm: può uscire irregolare
  (giallo).

Con un altro ugello queste misure cambiano.

Le tacche in rilievo di un righello sono larghe 0,4 mm, quindi ricevono l’avviso
giallo. In **Proprietà** puoi attivare **Segni e numeri in negativo**: una
scanalatura sottile di solito viene meglio di un rilievo sottile. Lo stesso vale
per le squadrette e per ogni altro particolare fine.

## Sospeso nel vuoto

Sullo schermo una scritta può sembrare appoggiata a un cubo e trovarsi invece più
in alto o più avanti. Per questo il pannello misura il vuoto sotto ogni pezzo e
sotto ogni lettera. **Mostra** guarda il punto quasi di lato, scrive la distanza
e disegna delle colonnine rosse fino a ciò che sta sotto.

Per abbassare un pezzo premi **Mostra**, poi **Ctrl** e **↓** finché poggia. Se una
scritta è già unita al cubo che ha sotto, scenderebbero insieme: premi prima
**Separa**. Se è sospesa solo una parte, come il puntino di una «i» messa in piedi,
serve una base più larga oppure un solido che la sostenga.

## Dove serviranno i supporti

La stampante appoggia ogni strato su quello di sotto. Una faccia che sporge troppo
ha bisogno di un supporto, cioè di materiale stampato apposta che poi si stacca.
Il pannello prevede dove servirà.

L’**angolo di tolleranza** dice quanto può inclinarsi una faccia prima di aver
bisogno di un appoggio: 0° è una parete dritta, 90° un soffitto. Il valore di
partenza è 45°. Se la tua stampante regge pendenze maggiori aumentalo, e i
supporti previsti diminuiscono. Le sporgenze sotto 1 mm e i ponti fino a 10 mm di
solito si reggono da soli, quindi non vengono segnati.

Cura conta l’angolo nello stesso modo. Bambu Studio, OrcaSlicer e PrusaSlicer
partono invece dal piatto: 60° qui sono 30° lì.

È una stima. Lo slicer conosce anche il materiale, la velocità e il
raffreddamento, quindi l’ultima parola è della sua anteprima.

## Che cosa segnala

| Avviso | Colore | Che cosa succede | Che cosa puoi fare |
| --- | --- | --- | --- |
| **Un vuoto non è applicato** | Rosso | Il solido uscirà pieno. | Premi **Mostra** e poi **Unione**. |
| **Un pezzo è sospeso nel vuoto** | Rosso | Sotto non ha appoggio. | Abbassalo finché poggia. |
| **Alcune parti sono sospese nel vuoto** | Rosso | Una lettera o una parte di un solido non poggia su niente. | Se è un solido intero unito ad altri, premi **Separa** e abbassalo. Altrimenti allarga la base, aggiungi un solido che la sostenga o spostala. |
| **Un pezzo è più grande del piatto** | Rosso | Nella stampante non entra, nemmeno girato. | Riducilo o dividilo. |
| **Un solido è troppo basso** | Rosso | È più basso di uno strato. | Aumenta l’altezza. |
| **Un rilievo è troppo basso** | Rosso | È più basso di uno strato e può sparire. | Alzalo. |
| **Un testo ha tratti sottili** | Rosso sotto una passata, altrimenti giallo | I tratti possono sparire, rompersi o uscire irregolari. | Usa la dimensione indicata, oppure il grassetto. Se il testo è in un’unione, premi prima **Separa**. |
| **Un solido è troppo sottile** | Rosso sotto una passata, altrimenti giallo | Può mancare nella stampa o rompersi. | Allargalo o uniscilo a una parte più grossa. |
| **Un pezzo scende sotto il piano** | Rosso se solleva gli altri, altrimenti giallo | Uscirà intero, anche la parte sotto. | Alzalo, oppure taglialo con **Dividi**. |
| **Due pezzi quasi si toccano** | Giallo | Li separa meno di un millimetro. | Avvicinali finché si toccano, se devono stare insieme. |
| **Due pezzi si toccano appena** | Giallo | Il contatto è uno spigolo o un punto e non tiene. | Sovrapponili un po’. |
| **Tutto insieme non entra nel piatto** | Giallo | I pezzi entrano uno per uno. | Avvicinali o stampali in più volte. |
| **Un vuoto non tocca nessun solido** | Giallo | Non avrà effetto. | Spostalo dentro un solido o eliminalo. |
| **Un solido non si può controllare** | Giallo | La sua superficie è aperta, come in certi file importati. | Guarda l’anteprima dello slicer. |

Il controllo avviene nel browser e non invia il progetto a nessuno. Non misura
le incisioni strette e il materiale necessario: per questi aspetti guarda
l’anteprima dello slicer. I rilievi a campiture hanno anche
[un controllo proprio](rilievo-a-campiture.md), che può ispessire i tratti.

**Una prova con un tavolo.** Costruisci un piano e quattro gambe, poi accorcia
una gamba di mezzo millimetro. Prima di aprire il controllo scrivi nel Diario
quanti pezzi ti aspetti. Quanti ne trova? Perché dalla vista normale non si
vedeva?

**Una prova con la vista.** Metti una scritta in cima a un cubo senza girare la
scena, guardando soltanto dalla vista iniziale. Ti sembra appoggiata? Scrivi nel
Diario quanto pensi di aver sbagliato, poi apri il controllo e confronta. Da
quale vista l’errore si vede subito?

**Una prova con un ponte.** Costruisci due torri distanti 8 mm con una lastra
sopra e uniscile. Allontana le torri un po’ alla volta: a quale distanza compaiono
le colonne blu? Ora capovolgi il ponte. Servono ancora? Che cosa è cambiato, se
la forma è la stessa?

**Una prova con il tuo nome.** Scrivi il tuo nome con **Testo**, piccolo, e
mettilo steso in cima a un cubo. Da quale dimensione l’avviso sparisce? E in
grassetto? Ora metti la stessa scritta in piedi su una faccia. La dimensione che
basta è la stessa? Se la stampi, misura un tratto con il calibro e confrontalo
con la previsione.
