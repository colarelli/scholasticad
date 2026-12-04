# Esportazione 3MF (beta)

Nella beta di ScholastiCAD 2.5.0, apri **Salva ed esporta il progetto**
e scegli **3MF** in **Altri formati**. Per esportare una parte del progetto,
seleziona le forme e scegli **3MF** dal comando di esportazione della
selezione. Il browser prepara e scarica il file localmente.

Il pacchetto usa 3MF Core e millimetri. I solidi indipendenti restano
distinti. Le parti di una composizione a campiture conservano l'allineamento
e formano un oggetto multipart. Il file conserva i colori disponibili
come proprietà Core. L'associazione ai filamenti disponibili si effettua
nello slicer. Il file contiene la geometria di fabbricazione, incluso il
risultato delle booleane già eseguite. Le sovrapposizioni restano nella
geometria esportata e vanno controllate nello slicer.

L'esportazione legacy supporta progetto e selezione. Per Hypermesh, il
perimetro certificato comprende una sola forma esatta ammessa ed esportata
dalla selezione. Progetti contenenti geometria esatta e selezioni esatte
miste o multiple ricevono un messaggio di rifiuto. Il colore del risultato
booleano è quello disponibile sul risultato stesso.

Bambu Studio 02.09.01.70 ha importato il file reale a cinque parti e
mantenuto la composizione durante la disposizione sul piatto.
L'abbinamento automatico e l'anteprima a quattro filamenti sono stati
provati su un prototipo Core controllato. La prova completa sul file CAD
e la qualificazione in OrcaSlicer restano aperte. L'importazione dei
colori varia con lo slicer e con la sua versione.

Il writer JavaScript usa la compressione del browser quando disponibile,
con ZIP non compresso come ripiego. La preparazione di scene dense può
causare una breve pausa dell'interfaccia. STL e OBJ restano disponibili,
così come SPJ per conservare il progetto modificabile.
