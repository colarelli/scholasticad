# Prima di stampare

**Prima di stampare** guarda tutto il lavoro come lo riceverà la stampante.
Dice quanti pezzi separati usciranno e mostra i punti da controllare. Sono
avvisi, non errori. Sei pedine staccate vanno benissimo, la gamba staccata di
un tavolo no. Lo sai tu, che hai disegnato il lavoro.

1. Apri **Salva ed esporta il progetto** e, in **Per la stampa 3D**, scegli
   **Controlla prima di stampare**. Il pannello si apre a destra e la scena
   resta attiva. Mentre correggi, gli avvisi si aggiornano.
2. Leggi quanti pezzi usciranno. **Mostra** dà a ogni pezzo un colore e, se
   sono pochi, un numero.
3. In **Da guardare** premi **Mostra** accanto a un avviso. La vista si sposta
   sul punto e il solido viene selezionato, così puoi correggerlo subito.
4. Regola lo **Spessore minimo**. Parte da 0,8 mm, circa due passate di un
   ugello da 0,4 mm. Cambialo se la tua stampante è diversa. Le misure del
   piano sono quelle scritte nelle **Impostazioni**.
5. Quando il lavoro è come lo vuoi, esporta il file **STL** dal pannello.

| Avviso | Che cosa succede | Che cosa puoi fare |
| --- | --- | --- |
| **Un vuoto non è applicato** | Il solido uscirà pieno. | Premi **Mostra** e poi **Unione**. |
| **Due pezzi quasi si toccano** | Li separa meno di un millimetro. | Avvicinali finché si toccano, se devono stare insieme. |
| **Due pezzi si toccano appena** | Il contatto è uno spigolo o un punto e non tiene. | Sovrapponili un po’. |
| **Un pezzo è sospeso** | Sotto non ha appoggio. | Abbassalo o uniscilo a un altro pezzo. |
| **Un pezzo scende sotto il piano** | Uscirà intero e solleverà gli altri. | Alzalo, oppure taglialo con **Dividi**. |
| **Un pezzo è più grande del piano** | Nella stampante non entra. | Riducilo o dividilo. |
| **Un pezzo è fuori dal piano di lavoro** | Finirà comunque nel file. | Riportalo sul piano o eliminalo. |
| **Un solido è troppo sottile** o **troppo basso** | Può mancare nella stampa o rompersi. | Allargalo, alzalo o uniscilo a una parte più grossa. |
| **Un testo ha tratti sottili** | I tratti più stretti possono mancare. | Usa la dimensione indicata, oppure il grassetto. |
| **Un vuoto non tocca nessun solido** | Non avrà effetto. | Spostalo dentro un solido o eliminalo. |
| **Un solido non si può controllare** | La sua superficie è aperta, come in certi file importati. | Guarda l’anteprima dello slicer. |

Il controllo avviene nel browser e non invia il progetto a nessuno. Non misura
le pareti interne, le sporgenze, i supporti e il materiale necessario. Per
questi aspetti guarda l’anteprima dello slicer. I rilievi a campiture hanno
anche [un controllo proprio](rilievo-a-campiture.md), che può ispessire i tratti.

**Una prova con un tavolo.** Costruisci un piano e quattro gambe, poi accorcia
una gamba di mezzo millimetro. Prima di aprire il controllo scrivi nel Diario
quanti pezzi ti aspetti. Quanti ne trova? Perché dalla vista normale non si
vedeva?

**Una prova con il tuo nome.** Scrivi il tuo nome con **Testo** e guarda da
quale dimensione i tratti arrivano al minimo. Poi prova in grassetto. Quale dei
due occupa meno spazio? Se lo stampi, misura un tratto con il calibro e
confrontalo con la previsione.
