# Linea

**Linea** è il quarto strumento di **Disegno a mano**. Apre una vista ortogonale in cui due punti definiscono l’asse di un solido rettangolare. Si può lavorare in una scena vuota o usare le sagome degli oggetti esistenti come riferimento.

## Costruzione

1. Scegli il piano **XY** (alto), **XZ** (fronte) o **YZ** (lato destro) e imposta la quota sull’asse perpendicolare.
2. Fai clic per fissare A. Muovi il puntatore per vedere l’estremo B, la lunghezza e l’ingombro sul piano. Fai di nuovo clic per fissare B.
3. Regola larghezza, altezza e quota. Per correggere gli estremi, trascina A o B. **Ricomincia** cancella gli estremi e consente di scegliere un altro piano.
4. Conferma con **Inserisci**. Il solido entra nella scena nella posizione disegnata e **Annulla** nella barra principale ripristina lo stato precedente.

L’aggancio alla griglia usa il passo del piano del CAD. **Shift** allinea l’estremo mobile all’altro lungo l’asse prevalente. Il vincolo si può tenere attivo con la relativa casella. Con i due controlli attivi, l’aggancio arrotonda la coordinata libera lungo l’asse e mantiene l’altra coordinata uguale a quella dell’estremo fisso.

Usa la rotellina o i pulsanti di zoom per ingrandire. Trascina con il pulsante centrale o destro per spostare la vista. Anche il pulsante **Sposta vista** abilita il trascinamento, sui dispositivi touch compresi. **Home** inquadra la costruzione e i riferimenti visibili.

**Mostra scena** visualizza le proiezioni ortogonali degli oggetti. La costruzione mantiene la quota indicata anche quando un estremo cade sopra una sagoma. Per controllare una sovrapposizione tridimensionale, confronta l’intervallo di quote della Linea con la posizione degli altri solidi. Per esempio, un ponticello XY con quota 8 mm e altezza 4 mm occupa l’intervallo Z da 8 a 12 mm.

## Geometria e persistenza

- **Coordinate.** Si usano le direzioni del piano principale. Gli assi CAD X, Y, Z corrispondono agli assi Three.js X, Z, Y. Le viste riprendono alto, fronte e destra del ViewCube. La quota e l’altezza sono sempre misurate lungo il verso positivo dell’asse perpendicolare.
- **Mesh.** `THREE.LineSolidGeometry` orienta una scatola unitaria con l’asse longitudinale lungo AB. La larghezza si estende per metà su ciascun lato di AB. La base giace sul piano selezionato e le due facce terminali passano per A e B. La mesh ha 8 vertici e 12 triangoli. La lunghezza, la larghezza e l’altezza devono essere di almeno 0,001 mm.
- **Anteprima.** Una camera ortogonale mostra le copie di sola lettura fornite da `SceneReferencePreview`. La griglia, gli estremi e il rettangolo d’ingombro si allineano alla stessa trasformazione tra millimetri e pixel. Cambiare larghezza, altezza, quota o visibilità dei riferimenti mantiene l’inquadratura.
- **Settings.** Il pannello mostra le misure nominali della ricetta. **Modifica Linea** riapre gli estremi nelle coordinate di costruzione. Per una Linea già trasformata, la proiezione dei riferimenti è riportata nello stesso sistema di coordinate della ricetta. Alla conferma, il CAD riapplica la trasformazione della Linea.
- **SPJ e History.** Il record versionato conserva piano, estremi, quota, larghezza e altezza. Conserva inoltre il perno iniziale e la matrice delle trasformazioni incorporate nella mesh. Il loader ricostruisce il solido dai parametri. L’inserimento e la sostituzione della geometria registrano ciascuno un singolo stato History. La Linea usa i normali percorsi di selezione, trasformazione, duplicazione, booleana ed esportazione.

In questa versione gli oggetti guidano il disegno tramite la loro proiezione. L’aggancio è disponibile sulla griglia. Il solido inserito è indipendente dai riferimenti. Le operazioni booleane si eseguono dalla scena principale.

## Verifica locale

```powershell
node --test tests/regression/geometry/line-geometry.test.cjs
node --test tests/regression/settings/line-workspace.cjs
```

Il secondo comando usa Chrome, Playwright, PHP e Python. Individua Playwright anche nel repository Engineering affiancato. `SCHAD_PHP` e `SCHAD_PYTHON` permettono di selezionare i binari. `SCHAD_LINE_EVIDENCE` indica la cartella in cui salvare le schermate.
