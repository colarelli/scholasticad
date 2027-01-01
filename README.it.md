<p align="center">
  <img src="img/logo-schad-color.png" width="82" alt="">
</p>
<h1 align="center">ScholastiCAD</h1>
<p align="center"><strong>Un CAD 3D nato a scuola, per la scuola.</strong></p>
<p align="center">
  <a href="README.md">English</a> · Italiano &nbsp; / &nbsp;
  <a href="https://www.scholafabra.com/scholasticad/app/"><strong>Apri ScholastiCAD</strong></a> · <a href="#strumenti-e-sezioni">Strumenti e sezioni</a> · <a href="#avvio-in-locale">Avvio in locale</a>
</p>

Con ScholastiCAD puoi ricostruire un edificio a partire dalla pianta, progettare un righello da stampare in 3D o trasformare un disegno in un bassorilievo. Mentre modelli, puoi controllare le misure, esplorare le formule e raccontare nel **Diario** le scelte che hai fatto.

**Open source** · Nel browser, senza account · Progetti salvati sul dispositivo · Interfaccia in 11 lingue

![Il Mausoleo di Sant’Elena in ScholastiCAD. Dietro il modello si vede la sezione dell’edificio, a destra i solidi di base.](https://www.scholafabra.com/scholasticad/hero-screenshot.png)

## Perché ScholastiCAD

ScholastiCAD nasce nei laboratori di [Schola Fabra](https://www.scholafabra.com/). In classe, un modello finito racconta solo una parte del lavoro. Quali misure hanno preso gli studenti? Come hanno riconosciuto una simmetria? Cosa hanno cambiato dopo la prima stampa?

Per questo gli strumenti di geometria e il Diario fanno parte dello stesso ambiente in cui si disegna. Si può passare da una formula alla superficie che descrive, confrontare due soluzioni e conservare nel progetto le ragioni di una scelta.

## Strumenti e sezioni

Sul **piano di lavoro** puoi usare una pianta o un alzato come sfondo, impostare le dimensioni in millimetri e osservare il modello da più punti di vista. Puoi allineare i solidi, unirli, dividerli o sottrarre una forma dall’altra per creare un foro o un incavo.

| Sezione della barra laterale | Cosa puoi fare |
| --- | --- |
| **Solidi di base** | Costruire con cubi, cilindri, prismi e altri solidi parametrici. Modificare le dimensioni dalle proprietà o importare un modello 3D. |
| **Matematica** | Creare ripetizioni e simmetrie con traslazioni, rotazioni e riflessioni. Programmare la costruzione di una forma con i blocchi di Blockly. |
| **Arte e Architettura** | Progettare [Archi](docs/archi.md) (beta), variarne la luce e la freccia e confrontare i profili con le opere del catalogo. |
| **Disegno a mano** | Disegnare a mano libera, estrudere un tracciato, ruotare un profilo per ottenere un solido di rivoluzione o collegare due punti con [Linea](docs/linea.md). Con [Hi-Storia](docs/hi-storia.md) scavare in un modello il posto per una scheda elettronica, una breadboard e i loro fili. |
| **Testo** | Creare scritte tridimensionali con caratteri latini, bengali, arabi e cinesi. |
| **Disegni pronti** | Personalizzare forme come stelle e cuori o progettare strumenti graduati come il righello e la squadra. |
| **Da immagine a bassorilievo** | Assegnare altezze diverse alle zone di colore di un’immagine con [Rilievo a campiture](docs/rilievo-a-campiture.md). |

### Geometria, Diario e lavoro in coppia

Nelle **proprietà dei solidi** puoi esplorare le relazioni fra misure, aree e volumi. Per esempio, puoi aprire lo sviluppo piano di un prisma o evidenziare le facce che compongono la superficie laterale di una piramide.

Il **Diario** raccoglie appunti, viste del modello e registrazioni audio. Puoi stamparlo o scaricare un taccuino da compilare a mano. Con **Lavoro in coppia** puoi organizzare i turni alla stessa postazione e lasciare indicazioni a chi prosegue il progetto.

### Salvataggio e stampa 3D

Salva il **progetto SPJ** per riaprire il modello modificabile insieme al Diario. Per la stampa 3D esporta un **STL** oppure, in beta, un [3MF con colori e componenti](docs/export-3mf.md). Con [Prima di stampare](docs/prima-di-stampare.md) puoi vedere quanti pezzi separati usciranno, quali parti sono troppo sottili o sospese nel vuoto e dove serviranno probabilmente i supporti.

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
| [`.github/workflows/checks.yml`](.github/workflows/checks.yml) | Verifiche automatiche di sintassi PHP e tutti i test che non richiedono un browser. |

Consulta il [registro delle modifiche](CHANGELOG.md) per le novità di ogni versione. [Versioni e rilasci](docs/versioni.md) spiega che cosa indica ogni numero e come si prepara una versione.

## Contributi e supporto

Sono benvenuti i riscontri delle classi, le segnalazioni di problemi, le traduzioni e i contributi alla documentazione e al codice.

- Utilizza le [Issues di GitHub](https://github.com/colarelli/scholasticad/issues) per segnalare problemi o proporre miglioramenti. Indica versione, browser, passaggi per riprodurre il problema, comportamento atteso e osservato.
- Per gli allegati utilizza un progetto dimostrativo minimo, senza dati personali o elaborati riconducibili agli studenti.
- Per modifiche sostanziali, apri una issue per discutere l’approccio prima di inviare una pull request.
- Se modifichi il comportamento della modellazione o del salvataggio dei progetti, aggiungi quando possibile un test di regressione.

Docenti e scuole interessati alla sperimentazione in classe possono contattarci attraverso il [sito del progetto](https://www.scholafabra.com/scholasticad/).

## Crediti e ringraziamenti

ScholastiCAD prosegue il lavoro di **SugarCAD**, sviluppato originariamente da Alessandro Ferrini (INDIRE), nell’ambito del progetto educativo Schola Fabra.

Ringraziamo **Oriana Persico**, **HER She Loves Data**, **Agnese Romano** e i professori **Paolo Carsetti** e **Riccardo Massimi** per le osservazioni e i suggerimenti durante i laboratori.

Un grazie speciale alle studentesse e agli studenti dell’**IC Simonetta Salacone di Roma** e alle loro famiglie.

Per lo sviluppo di ScholastiCAD abbiamo usato anche strumenti di intelligenza artificiale come **Codex**, **Claude** e, in locale, **Qwen** e **Mistral**.

## Licenza

ScholastiCAD è distribuito secondo la **GNU Affero General Public License, versione 3 o successiva (AGPL-3.0-or-later)**. Consulta la [licenza](LICENSE) e le [condizioni d’uso dei marchi](img/TRADEMARKS.md).

Per le licenze di terze parti e le verifiche di provenienza ancora aperte, consulta le [attribuzioni e licenze](THIRD_PARTY_NOTICES.md).
