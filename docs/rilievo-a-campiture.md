# Rilievo a campiture

Un rilievo a campiture reinterpreta un’immagine come un insieme di forme
piatte, ciascuna con una propria altezza. Pensa a un mosaico in cui alcune
tessere emergono più di altre. Le quote le decidi tu. Una foto può servire
come punto di partenza, ma lo strumento non ricostruisce la profondità
reale degli oggetti raffigurati.

1. Apri **Da immagine a bassorilievo → Rilievo a campiture** e carica o
   trascina un PNG, JPEG o WebP. Per iniziare usa forme grandi e contrasti
   netti, come in una silhouette, una mappa o un tuo disegno a colori piatti.
2. In **Bianco e nero** regola la soglia e scegli se alzare le zone chiare o
   quelle scure. In **Colori** scegli quante campiture riconoscere e assegna una
   quota a ciascun colore. Controlla in **Campiture** quali forme hai ottenuto.
3. Con **Modifica** puoi chiudere un bordo con la matita, uniformare una
   zona con il secchiello, cancellarla con la gomma o riprenderne il colore
   con la pipetta. Annulla e Ripeti agiscono solo sul lavoro nell’immagine.
   **Semplifica** permette di ridurre la grana, accorpare piccoli particolari
   e rendere i contorni meno irregolari. **Azzera** ripristina i valori
   ordinari delle semplificazioni e conserva i ritocchi.
4. Imposta larghezza, altezze e spessore della base e controlla **Rilievo
   3D**. Con base a zero il trasparente resta vuoto. Con base positiva il
   rettangolo della base rimane anche sotto le zone trasparenti.
5. Scegli **Un oggetto unico** per usare il rilievo come un solido, oppure
   una delle opzioni a parti separate per lavorare sui singoli colori.
   Puoi esportare le parti e stamparle separatamente.
6. In **Prima di stampare** guarda le parti sottili, evidenziate in arancione
   in **Campiture** e in **Rilievo 3D**. Lo spessore minimo parte da 0,8 mm,
   circa due passate di un ugello da 0,4 mm. Cambialo se la tua stampante è
   diversa. In **Bianco e nero** puoi attivare **Ispessisci le parti sottili**.
   Allarga soltanto i tratti sotto il minimo, e gli spazi stretti fra due
   tratti possono chiudersi. Se il rilievo ha già forme ampie resta uguale.

Il controllo misura la larghezza delle forme viste dall’alto. La misura della
parte più sottile è indicativa. Le punte degli angoli, i solchi, i fori stretti
e le parti molto basse non vengono segnalati, quindi guarda anche l’anteprima
dello slicer. Quando cambi la larghezza dalle Proprietà, un rilievo ispessito
viene ricalcolato per conservare lo stesso minimo in millimetri. Per guardare
insieme tutti i solidi del lavoro c’è un [controllo dalla finestra di
esportazione](prima-di-stampare.md).

**Due prove da fare con un tuo disegno.** Disegna una lettera con un foro
interno e prova a rilevarla in bianco e nero senza base. Controlla il foro
in Campiture e in 3D. Oppure disegna una mappa con tre zone colorate,
assegna tre altezze e confronta il risultato come solido unico e come parti.

**Una prova sulla stampa.** Ricalca un disegno a tratti sottili e guarda
quante parti vengono segnalate. Prova tre soluzioni: aumenta la larghezza,
riempi una zona con il secchiello oppure ispessisci. Quale conserva meglio il
disegno? Quale usa meno materiale secondo lo slicer?

Se il rilievo è troppo complesso, prova a ridurre la grana o togliere
qualche particolare, poi ricontrolla le forme più importanti. Per foto
ricche di texture può essere utile ritoccare prima le zone che vuoi
uniformare. Se la costruzione non riesce, puoi ancora consultare
**Campiture** e cambiare le impostazioni prima di riprovare.
