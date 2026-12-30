# Versioni e rilasci

Il numero di versione dice a chi usa ScholastiCAD in classe che cosa aspettarsi da un aggiornamento: se il lavoro già fatto vale ancora, se c’è qualcosa di nuovo oppure se è stato soltanto riparato qualcosa.

ScholastiCAD segue il [versionamento semantico](https://semver.org/lang/it/), `MAGGIORE.MINORE.CORREZIONE`. Per esempio `2.7.0`.

## Che cosa promettiamo

Il numero si decide guardando queste sei promesse, non la quantità di lavoro fatto.

1. **I progetti si riaprono.** Un file `.spj` ridà gli stessi solidi, nello stesso posto e ancora modificabili.
2. **Il browser ricorda.** Il lavoro ripreso, le preferenze e le misure della stampante restano validi.
3. **I file esportati conservano il loro significato.** Formato, unità, orientamento e posizione non cambiano.
4. **I programmi a blocchi** costruiscono gli stessi solidi.
5. **Le schede dei docenti valgono ancora.** Strumenti, nomi, posto dei comandi e scorciatoie sono quelli descritti nelle guide.
6. **Bastano gli stessi computer e lo stesso server.** Browser, PHP e configurazione richiesti non cambiano.

Le parti indicate come alfa, beta o sperimentali restano fuori dalle promesse finché portano quel nome.

## Quale numero cresce

| Cresce | Quando | Esempi | Chi aggiorna |
| --- | --- | --- | --- |
| **Maggiore**, `3.0.0` | Una promessa cambia. | Un progetto di prima non si apre o cambia forma. Uno strumento o un formato viene tolto. Un comando descritto nelle guide cambia posto o significato. Serve un browser o un PHP più recente. | Legge le note e controlla i propri lavori prima di passare. |
| **Minore**, `2.8.0` | C’è qualcosa di nuovo e le promesse restano. | Uno strumento, un’opzione, un formato, una lingua o un avviso in più. | Può aggiornare durante l’anno. |
| **Correzione**, `2.7.1` | Si ripara, si traduce o si velocizza ciò che c’è già. | Un pulsante che non rispondeva, un testo sbagliato, un calcolo più rapido. | Non deve imparare nulla. |

- Conta la modifica più grande: una novità e venti correzioni fanno una versione minore. Quando un numero cresce, quelli alla sua destra tornano a zero. Nel dubbio si sceglie il più grande.
- Una correzione che cambia la forma di un progetto già salvato non è una correzione. Si conserva la forma salvata, oppure si aspetta una versione maggiore.
- Un progetto fatto con uno strumento nuovo può non aprirsi in una versione precedente. Le note della versione lo dicono.
- Prima di togliere qualcosa, una versione minore lo annuncia e indica che cosa usare al suo posto. La rimozione arriva con la maggiore successiva, pubblicata a lezioni finite.
- Un numero pubblicato non cambia più contenuto. Se la beta 2.7.0 ha un difetto, la correzione si chiama 2.7.1. Un numero può quindi non arrivare mai alla versione stabile.

`VERSION_BUILD` cresce soltanto quando la stessa versione va caricata di nuovo, per esempio dopo un caricamento incompleto. Fa scaricare di nuovo i file ai browser, il programma resta uguale.

## Dalla modifica alla versione

1. Ogni modifica nasce in un branch breve da `main` e ha un solo scopo.
2. Una correzione parte da una prova che fallisce sul codice di prima. Una novità porta le proprie prove e, se si vede sullo schermo, la guida e le traduzioni.
3. Se chi usa il CAD se ne accorge, lo stesso branch aggiunge una riga sotto **In arrivo**, in cima al [registro delle modifiche](../CHANGELOG.md), con parole adatte a chi il CAD lo usa.
4. In `main` entra solo ciò che ha passato le prove. Così `main` si può pubblicare in ogni momento. GitHub ripete a ogni push quelle che non richiedono un browser.

Il messaggio del commit dice già quale numero servirà.

| Messaggio | Numero |
| --- | --- |
| `feat(area): …` | Minore |
| `fix(area): …`, `perf(area): …` | Correzione |
| `docs`, `test`, `refactor`, `chore` | Nessuno, perché chi usa il CAD non nota differenze |
| Un `!` dopo il tipo, come `feat(project)!: …` | Maggiore |

## Beta e stabile

`/beta` e `/app` sono due canali con la stessa numerazione. Una versione passa dalla beta alla stabile con lo stesso numero e gli stessi file.

| Canale | Condizioni |
| --- | --- |
| **Beta** | Tutte le prove passano. Nessun difetto bloccante è aperto. Le note sono scritte. Chi cura il progetto autorizza. |
| **Stabile** | Sette giorni in beta senza difetti bloccanti. Una prova su un computer della scuola. Un progetto salvato con la stabile in uso, riaperto e controllato. Una seconda autorizzazione. |

Un difetto è **bloccante** se perde o cambia un lavoro, impedisce di aprire, salvare o esportare, mostra a qualcuno il lavoro di altri oppure rende inservibile uno strumento.

Quando un difetto bloccante riguarda la stabile, la correzione parte dal tag di quella versione, contiene solo la riparazione e prende il numero di correzione successivo. Poi entra anche in `main`. Rimettere in linea la versione precedente è l’ultima risorsa, perché potrebbe non aprire i progetti salvati nel frattempo.

## Preparare una versione

1. Crea il branch `release/X.Y.Z` da `main`. Da qui in poi entrano solo correzioni.
2. Esegui tutte le prove. Servono Chrome, Playwright, PHP e Python. Tre file alla volta richiedono circa venti minuti, se il computer non fa altro.

   ```powershell
   node --test --test-concurrency=3 "tests/regression/**/*.cjs"
   ```

3. In `CHANGELOG.md` sostituisci **In arrivo** con il numero e la data. Raggruppa le righe in **Novità**, **Correzioni** e **Limiti noti**.
4. In `includes/version.php` scrivi il numero e la data, e riporta `VERSION_BUILD` a 1. Poi rigenera i due file che ne dipendono e controlla che tutti dichiarino la stessa versione.

   ```powershell
   node build/generate-setsquare-package.cjs
   ```

   ```powershell
   php generate-manifest.php
   ```

   ```powershell
   node --test tests/regression/release/version.test.cjs
   ```

5. Dopo l’autorizzazione il branch entra in `main` e quel commit riceve il tag `vX.Y.Z`.
6. Carica nella beta i file del tag. Prima gli asset e le pagine PHP, poi `version-manifest.json`, per ultimo `includes/version.php`, che attiva la versione.
7. Controlla che in linea ci sia proprio quella versione. Il comando confronta con il tuo ultimo commit il numero dichiarato dalla pagina e dal manifest, poi script, stili, immagini, librerie e caratteri. Per confrontare un’altra versione aggiungi in fondo il suo tag. Delle pagine PHP si vede da fuori solo il numero: caricale sempre tutte.

   ```powershell
   node build/check-online.cjs https://www.scholafabra.com/scholasticad/beta/
   ```

8. Quando valgono le condizioni della stabile, ripeti i passi 6 e 7 per `/app` partendo dallo stesso tag.
