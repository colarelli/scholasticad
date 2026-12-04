# ScholastiCAD

**CAD 3D open source per la scuola, direttamente nel browser.**

[![Licenza: AGPL-3.0-or-later](https://img.shields.io/badge/licenza-AGPL--3.0--or--later-blue)](LICENSE)

[English](README.md) · Italiano

ScholastiCAD è un ambiente di modellazione 3D pensato per la scuola. Integra geometria, programmazione visuale e fabbricazione digitale, aiutando gli studenti non solo a costruire modelli, ma anche a esplorare, spiegare e documentare il processo di costruzione.

Sviluppato nell'ambito di [Schola Fabra](https://www.scholafabra.com/), il progetto cresce a partire dalle pratiche didattiche reali. Le attività fondamentali di modellazione si svolgono nel browser, senza account o archiviazione cloud obbligatori.

**[Apri ScholastiCAD](https://www.scholafabra.com/scholasticad/app/)** · [Sito del progetto](https://www.scholafabra.com/scholasticad/) · [Avvio in locale](#avvio-in-locale)

![Area di lavoro di ScholastiCAD con un cubo, una sfera e un cilindro sulla griglia tridimensionale](docs/media/scholasticad-viewport.png)

## Funzionalità

| Ambito | Strumenti |
| --- | --- |
| Modellazione 3D | Solidi parametrici, modifica delle dimensioni e operazioni booleane. |
| Geometria | Allineamento, traslazioni, rotazioni e riflessioni. |
| Costruzione delle forme | Disegno a mano libera, estrusione di tracciati e solidi di rivoluzione. |
| Pensiero computazionale | Programmazione visuale con Blockly. |
| Modellazione da immagini | [Rilievo a campiture](docs/rilievo-a-campiture.md) e laboratorio sperimentale di stima della profondità con IA. |
| Documentazione dell'apprendimento | Diario integrato per annotare il ragionamento e conservare viste del modello. |
| Progetti e fabbricazione | Salvataggio e riapertura di progetti SPJ; esportazione STL per la stampa 3D. |
| Utilizzo locale | Gestione dei progetti sul dispositivo senza account o cloud obbligatori. |
| Esportazione 3MF (beta) | [Progetto e selezione con colori e componenti](docs/export-3mf.md). |
| Internazionalizzazione | Interfaccia disponibile in 11 lingue. |

## Progettato per apprendere

ScholastiCAD si rivolge a docenti, studenti, maker e laboratori didattici. La scuola non è una versione semplificata del contesto professionale a cui adattare un CAD: le attività scolastiche sono il punto di partenza per progettare il software stesso.

Quattro principi orientano lo sviluppo:

- **Vicino:** un software locale e aperto, che lascia agli utenti il controllo dei propri file e degli strumenti che utilizzano.
- **Aggregativo:** sperimentare modalità di confronto, revisione tra pari, costruzione condivisa e lavoro di gruppo.
- **Transmediale:** mettere in relazione la modellazione digitale con disegni su carta, misure fisiche, oggetti e fabbricazione.
- **Didattico:** progettare gli strumenti a partire dalle attività di apprendimento, dai concetti matematici e dalle esigenze delle classi.

Sono direzioni di progetto, non un elenco di funzionalità già implementate in ogni loro parte. Approfondisci sul [sito del progetto](https://www.scholafabra.com/scholasticad/).

### Un'attività da provare

**Stesso volume, forme diverse.** Costruisci un cubo e un cilindro con lo stesso volume. Modifica le dimensioni, annota nel Diario le formule e il ragionamento, allega una vista del modello. Salva il progetto SPJ oppure esporta uno STL per la fabbricazione.

Per un'attività più articolata, consulta il [laboratorio di modellazione del Mausoleo di Sant'Elena](https://www.hi-storia.it/atlas/classe-disegno/), in cui piante e alzati guidano la ricostruzione di un edificio storico.

## Avvio in locale

### Requisiti

- Git, per clonare il repository.
- PHP disponibile da terminale.
- Un browser desktop con supporto WebGL.

### Avvio rapido

```sh
git clone https://github.com/colarelli/scholasticad.git
cd scholasticad
php -S 127.0.0.1:8000 -t .
```

Apri [http://127.0.0.1:8000/](http://127.0.0.1:8000/) nel browser.

Le librerie del CAD sono incluse nel repository. Il server PHP locale è sufficiente per modellare, utilizzare il Diario, aprire e salvare progetti locali. La condivisione dei progetti tramite link richiede un servizio configurato separatamente.

Il server di sviluppo PHP è destinato all'utilizzo locale, non all'hosting pubblico in produzione.

### Laboratorio sperimentale: profondità stimata (IA)

Il laboratorio di stima della profondità è una funzionalità opzionale in fase alfa. Predisponi gli asset dalla cartella principale del repository:

```sh
python labs/depth-relief/install-assets.py
```

Apri **Profondità stimata (AI)** nella sezione **Da immagine a bassorilievo**. L'inferenza si svolge sul dispositivo; il laboratorio esporta un file STL da importare nell'area di lavoro del CAD.

Per approfondire, consulta la [documentazione del laboratorio](labs/depth-relief/README.md).

## Sviluppo

L'applicazione utilizza uno stack JavaScript basato su Three.js, AngularJS e Blockly, con PHP per servire l'applicazione.

| Percorso | Contenuto |
| --- | --- |
| [`js/`](js/) | Strumenti di modellazione, interfaccia e traduzioni. |
| [`build/`](build/) | Sorgenti e script dei componenti compilati. |
| [`tests/`](tests/) | Test di regressione. |
| [`labs/depth-relief/`](labs/depth-relief/) | Laboratorio sperimentale di stima della profondità. |
| [`docs/`](docs/) | Documentazione e materiali multimediali del progetto. |
| [`.github/workflows/checks.yml`](.github/workflows/checks.yml) | Verifiche automatiche di sintassi PHP e test selezionati di geometria e integrità dei file. |

Consulta il [workflow di verifica](.github/workflows/checks.yml) per i comandi utilizzati nell'integrazione continua.

## Contributi e supporto

Sono benvenuti i riscontri delle classi, le segnalazioni di problemi, le traduzioni e i contributi alla documentazione e al codice.

- Utilizza le [Issues di GitHub](https://github.com/colarelli/scholasticad/issues) per segnalare problemi o proporre miglioramenti. Indica versione, browser, passaggi per riprodurre il problema, comportamento atteso e osservato.
- Per gli allegati utilizza un progetto dimostrativo minimo, senza dati personali o elaborati riconducibili agli studenti.
- Per modifiche sostanziali, apri una issue per discutere l'approccio prima di inviare una pull request.
- Se modifichi il comportamento della modellazione o del salvataggio dei progetti, aggiungi quando possibile un test di regressione.

Docenti e scuole interessati alla sperimentazione in classe possono contattarci attraverso il [sito del progetto](https://www.scholafabra.com/scholasticad/).

## Origini e licenza

ScholastiCAD prosegue il lavoro di **SugarCAD**, sviluppato originariamente da Alessandro Ferrini (INDIRE), nell'ambito del progetto educativo Schola Fabra.

ScholastiCAD è distribuito secondo la **GNU Affero General Public License, versione 3 o successiva (AGPL-3.0-or-later)**. Consulta il file [LICENSE](LICENSE).

Per le licenze di terze parti e le verifiche di provenienza ancora aperte, consulta le [attribuzioni e licenze](THIRD_PARTY_NOTICES.md).
