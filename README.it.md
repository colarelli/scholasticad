<p align="center">
  <img src="img/logo-schad-color.png" width="82" alt="">
</p>
<h1 align="center">ScholastiCAD</h1>
<p align="center"><strong>Un CAD 3D nato a scuola, per la scuola.</strong></p>
<p align="center">
  <a href="README.md">English</a> · Italiano &nbsp; / &nbsp;
  <a href="https://www.scholafabra.com/scholasticad/app/"><strong>Apri ScholastiCAD</strong></a> · <a href="#prova-in-classe">Prova in classe</a> · <a href="#avvio-in-locale">Avvio in locale</a>
</p>

Con ScholastiCAD puoi ricostruire un edificio a partire dalla pianta, progettare un righello da stampare in 3D o trasformare un disegno in un bassorilievo. Mentre modelli, puoi controllare le misure, esplorare le formule e raccontare nel **Diario** le scelte che hai fatto.

**Open source** · Nel browser, senza account · Progetti salvati sul dispositivo · Interfaccia in 11 lingue

![Il Mausoleo di Sant’Elena in ScholastiCAD. Dietro il modello si vede la sezione dell’edificio, a destra i solidi di base.](https://www.scholafabra.com/scholasticad/hero-screenshot.png)

## Otto nicchie. Si ruota di 45° o di 90°?

Nella [pianta del Mausoleo di Sant’Elena](https://www.hi-storia.it/atlas/index.html#materiali) ci sono otto nicchie, disposte a intervalli regolari. Viene da dividere 360° per otto. Ma se sovrapponi due copie della pianta e ne ruoti una di 45°, una nicchia rettangolare finisce sopra una semicircolare.

La distanza angolare fra due nicchie vicine è **45°**. Per ritrovare una nicchia della stessa forma serve un quarto di giro, **90°**.

**Come ci sei arrivato?** Dal modello finito è difficile capire perché siano serviti entrambi gli angoli. ScholastiCAD nasce nei laboratori di [Schola Fabra](https://www.scholafabra.com/) per aiutare chi progetta a mostrare anche il ragionamento. Con lo strumento **Isometrie** puoi far vedere cosa cambia quando passi da otto elementi a quattro. Nel **Diario** puoi affiancare la tua prima ipotesi a una vista del modello e discuterla con la classe.

## Prova in classe

1. Apri [ScholastiCAD](https://www.scholafabra.com/scholasticad/app/) e carica [anello-nicchia.spj](https://www.hi-storia.it/atlas/classe-disegno/anello-nicchia.spj). Seleziona il parallelepipedo e il tetto arrotondato, poi scegli **Unione**. Il solido ottenuto ha la forma del vuoto che scaverai nel muro.
2. Con il solido selezionato, scegli **Isometrie → Rotazione**. Imposta l’asse **Z** e la distanza dall’asse a **74,3 mm**. Guarda l’anteprima dall’alto mentre passi da **8** a **4 elementi**. Quali posizioni restano libere?
3. Imposta **Offset angolare** a **45°** per vedere dove andranno le nicchie semicircolari. Riporta l’offset a **0°** e conferma. Nel **Diario** usa **Cattura schermata** e lascia a un’altra coppia le istruzioni per costruire la seconda serie.

![Anteprima di Isometrie sulla pianta del Mausoleo. Un solido rosa e tre copie azzurre sono disposti a 90° attorno all’asse verticale.](https://www.scholafabra.com/scholasticad/home-sperimenta-isometria.jpg)

*Nella schermata della lezione la pianta è stata aggiunta come sfondo e ogni solido è ruotato di 90° su se stesso.*

Nella [lezione completa di Hi-Storia](https://www.hi-storia.it/atlas/classe-disegno/) trovi i progetti delle varie fasi e i passaggi per sottrarre entrambe le serie di nicchie dalle mura.

## Cosa puoi fare

| In laboratorio | Con ScholastiCAD |
| --- | --- |
| Costruire in scala | Usa una pianta o un alzato come sfondo. Imposta le dimensioni dei solidi parametrici, allineali, uniscili o sottrai una forma dall’altra. |
| Esplorare la geometria | Apri lo sviluppo piano di un prisma, individua le superfici a cui si riferisce una formula o ricava una misura a partire dall’area. |
| Disegnare un oggetto | Estrudi un tracciato, ruota un profilo per ottenere un vaso o traccia un elemento rettilineo fra due punti con [Linea](docs/linea.md). |
| Costruire un motivo | Ripeti un elemento per traslazione, rotazione o riflessione. Con i blocchi di **Blockly** puoi programmare la generazione di una forma. |
| Dare spessore a un’immagine | Con [Rilievo a campiture](docs/rilievo-a-campiture.md) assegna altezze diverse alle zone di colore di un disegno. |
| Documentare il lavoro | Raccogli testi, immagini e registrazioni audio nel **Diario**. Puoi stamparlo o scaricare un taccuino da compilare a mano. |

Salva il **progetto SPJ** per riprendere il lavoro con il Diario. Per la stampa 3D esporta un **STL** oppure, in beta, un [3MF con colori e componenti](docs/export-3mf.md). Sempre in beta puoi [progettare archi](docs/archi.md) e confrontarne i profili.

## I quattro assi del progetto

Le attività di classe guidano lo sviluppo di [ScholastiCAD](https://www.scholafabra.com/scholasticad/) lungo quattro assi.

- **[Vicino](https://www.scholafabra.com/scholasticad/vicino.html)** — La scuola può eseguire il software in locale. Chi lo usa sceglie dove conservare i propri file.
- **[Aggregativo](https://www.scholafabra.com/scholasticad/aggregativo.html)** — Due persone allo stesso computer possono alternarsi nei ruoli di Guida e Revisione e lasciarsi consegne nel Diario.
- **[Transmediale](https://www.scholafabra.com/scholasticad/transmediale.html)** — Si può iniziare con carta e righello, passare al modello digitale e tornare al banco per misurare il pezzo stampato.
- **[Didattico](https://www.scholafabra.com/scholasticad/didattico.html)** — Quanto misura lo spigolo di un cubo di 1.000 mm³? Puoi inserire il volume e seguire il calcolo prima di applicare la misura.

## Avvio in locale

Servono Git, PHP da riga di comando e un browser desktop con supporto WebGL.

```sh
git clone https://github.com/colarelli/scholasticad.git
cd scholasticad
php -S 127.0.0.1:8000 -t .
```

Apri [http://127.0.0.1:8000/](http://127.0.0.1:8000/) nel browser.

Le librerie del CAD sono incluse nel repository. Il server PHP locale è sufficiente per modellare, utilizzare il Diario, aprire e salvare progetti locali. La condivisione dei progetti tramite link richiede un servizio configurato separatamente.

Usa il server di sviluppo PHP solo in locale.

<details>
<summary>Laboratorio facoltativo di stima della profondità con IA (alfa)</summary>

Il laboratorio è disponibile in locale e in beta. Servono Python 3.11 o successivo e curl. Esegui questo comando dalla cartella principale del repository.

```sh
python labs/depth-relief/install-assets.py
```

Apri **Profondità stimata (AI)** nella sezione **Da immagine a bassorilievo**. Il modello viene eseguito sul dispositivo. Importa il file STL ottenuto nell’area di lavoro del CAD.

Per approfondire, consulta la [documentazione del laboratorio](labs/depth-relief/README.md).

</details>

## Sviluppo

Il CAD usa Three.js per la grafica 3D, AngularJS per l’interfaccia e Blockly per la programmazione visuale. PHP serve l’applicazione al browser.

| Percorso | Contenuto |
| --- | --- |
| [`js/`](js/) | Strumenti di modellazione, interfaccia e traduzioni. |
| [`build/`](build/) | Sorgenti e script dei componenti compilati. |
| [`tests/`](tests/) | Test di regressione. |
| [`labs/depth-relief/`](labs/depth-relief/) | Laboratorio sperimentale di stima della profondità. |
| [`docs/`](docs/) | Documentazione e materiali multimediali del progetto. |
| [`.github/workflows/checks.yml`](.github/workflows/checks.yml) | Verifiche automatiche di sintassi PHP e test selezionati di geometria e integrità dei file. |

Consulta il [registro delle modifiche](CHANGELOG.md) per le novità di ogni versione.

## Contributi e supporto

Sono benvenuti i riscontri delle classi, le segnalazioni di problemi, le traduzioni e i contributi alla documentazione e al codice.

- Utilizza le [Issues di GitHub](https://github.com/colarelli/scholasticad/issues) per segnalare problemi o proporre miglioramenti. Indica versione, browser, passaggi per riprodurre il problema, comportamento atteso e osservato.
- Per gli allegati utilizza un progetto dimostrativo minimo, senza dati personali o elaborati riconducibili agli studenti.
- Per modifiche sostanziali, apri una issue per discutere l’approccio prima di inviare una pull request.
- Se modifichi il comportamento della modellazione o del salvataggio dei progetti, aggiungi quando possibile un test di regressione.

Docenti e scuole interessati alla sperimentazione in classe possono contattarci attraverso il [sito del progetto](https://www.scholafabra.com/scholasticad/).

## Origini e licenza

ScholastiCAD prosegue il lavoro di **SugarCAD**, sviluppato originariamente da Alessandro Ferrini (INDIRE), nell’ambito del progetto educativo Schola Fabra.

ScholastiCAD è distribuito secondo la **GNU Affero General Public License, versione 3 o successiva (AGPL-3.0-or-later)**. Consulta la [licenza](LICENSE) e le [condizioni d’uso dei marchi](img/TRADEMARKS.md).

Per le licenze di terze parti e le verifiche di provenienza ancora aperte, consulta le [attribuzioni e licenze](THIRD_PARTY_NOTICES.md).
