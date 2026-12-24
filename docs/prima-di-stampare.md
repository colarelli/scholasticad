# Prima di stampare

**Prima di stampare** guarda tutto il lavoro come lo riceverà la stampante.
Dice quanti pezzi separati usciranno e mostra i punti da controllare. Sono
avvisi, non errori. Sei pedine staccate vanno benissimo, la gamba staccata di
un tavolo no. Lo sai tu, che hai disegnato il lavoro.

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
4. In **Da guardare** premi **Mostra** accanto a un avviso. La vista si sposta
   sul punto e il solido viene selezionato, così puoi correggerlo subito.
5. Quando il lavoro è come lo vuoi, esporta il file **STL** dal pannello.

Le misure della stampante restano su questo computer e non entrano nel progetto.

## Sul piatto conta l’ugello, in altezza conta lo strato

La stampante disegna un piano alla volta. Sul piano il tratto più stretto è
largo quanto l’ugello, di solito 0,4 mm. In altezza il particolare più piccolo è
alto uno strato, circa metà dell’ugello.

Prendi una T in rilievo. Se è stesa in cima a un cubo, tutti i suoi tratti
devono essere larghi almeno 0,4 mm. Se è in piedi su una faccia, la gamba deve
essere ancora larga 0,4 mm, ma alla barretta bastano 0,2 mm di altezza.

Il pannello avvisa in tre casi:

- un tratto è più stretto di una passata dell’ugello e può sparire;
- una parte è alta più di cinque volte la sua larghezza e ha meno di due
  passate, 0,8 mm: si rompe facilmente;
- un rilievo è più basso di uno strato e può non vedersi.

Con un altro ugello queste misure cambiano.

## Che cosa segnala

| Avviso | Che cosa succede | Che cosa puoi fare |
| --- | --- | --- |
| **Un vuoto non è applicato** | Il solido uscirà pieno. | Premi **Mostra** e poi **Unione**. |
| **Due pezzi quasi si toccano** | Li separa meno di un millimetro. | Avvicinali finché si toccano, se devono stare insieme. |
| **Due pezzi si toccano appena** | Il contatto è uno spigolo o un punto e non tiene. | Sovrapponili un po’. |
| **Un pezzo è sospeso** | Sotto non ha appoggio. | Abbassalo o uniscilo a un altro pezzo. |
| **Un pezzo scende sotto il piano** | Uscirà intero e solleverà gli altri. | Alzalo, oppure taglialo con **Dividi**. |
| **Un pezzo è più grande del piatto** | Nella stampante non entra, nemmeno girato. | Riducilo o dividilo. |
| **Tutto insieme non entra nel piatto** | I pezzi entrano uno per uno. | Avvicinali o stampali in più volte. |
| **Un solido è troppo sottile** o **troppo basso** | Può mancare nella stampa o rompersi. | Allargalo, alzalo o uniscilo a una parte più grossa. |
| **Un testo ha tratti sottili** | I tratti possono sparire o rompersi. | Usa la dimensione indicata, oppure il grassetto. Se il testo è in un’unione, premi prima **Separa**. |
| **Un rilievo è troppo basso** | È più basso di uno strato e può sparire. | Alzalo. |
| **Un vuoto non tocca nessun solido** | Non avrà effetto. | Spostalo dentro un solido o eliminalo. |
| **Un solido non si può controllare** | La sua superficie è aperta, come in certi file importati. | Guarda l’anteprima dello slicer. |

Il controllo avviene nel browser e non invia il progetto a nessuno. Non misura
le incisioni strette, le sporgenze, i supporti e il materiale necessario. Per
questi aspetti guarda l’anteprima dello slicer. I rilievi a campiture hanno
anche [un controllo proprio](rilievo-a-campiture.md), che può ispessire i tratti.

**Una prova con un tavolo.** Costruisci un piano e quattro gambe, poi accorcia
una gamba di mezzo millimetro. Prima di aprire il controllo scrivi nel Diario
quanti pezzi ti aspetti. Quanti ne trova? Perché dalla vista normale non si
vedeva?

**Una prova con il tuo nome.** Scrivi il tuo nome con **Testo**, piccolo, e
mettilo steso in cima a un cubo. Da quale dimensione l’avviso sparisce? E in
grassetto? Ora metti la stessa scritta in piedi su una faccia. La dimensione che
basta è la stessa? Se la stampi, misura un tratto con il calibro e confrontalo
con la previsione.
