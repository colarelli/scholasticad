// Loaded only by the static classroom edition, before localization.js.
Object.assign(labItalian, {
    'offline.title': 'Aula offline',
    'package.title': 'Modello AI · Scegli o importa',
    'package.type': 'Versione inclusa',
    'package.download': 'Usa il modello incluso',
    'package.automatic': 'Automatico · Il laboratorio sceglie fra i modelli presenti sul PC.',
    'package.note': 'Il kit contiene entrambe le versioni, il motore AI e SlimSAM. Puoi esportare un modello per esaminarlo o condividerlo.',
    'package.error': 'Verifica del modello non riuscita. Estrai di nuovo il kit completo.',
    'loader.first': 'Tutto pronto sul PC',
    'loader.first.detail': 'Q8, FP32 e SlimSAM sono inclusi. Al primo calcolo il browser legge i file dal disco. Le foto restano sul dispositivo.',
    'loader.error.download': 'Lettura del modello non riuscita. Tieni aperto il programma di avvio.',
    'loader.error.missing': 'Il kit è incompleto. Estrai di nuovo tutti i file.',
    'alpha.lab.available.in.italian.and': 'Laboratorio Alfa offline · Immagini e calcoli restano su questo dispositivo.',
    'downloading.reading.cache': 'Lettura locale',
    'downloading.model': 'Lettura modello · ',
});
Object.assign(labEnglish, {
    'offline.title': 'Offline classroom',
    'package.title': 'AI model · Choose or import',
    'package.type': 'Included version',
    'package.download': 'Use included model',
    'package.automatic': 'Automatic · The lab chooses from models on this computer.',
    'package.note': 'Both versions, the AI runtime and SlimSAM are included. Export a model to inspect it or share it.',
    'package.error': 'Model verification failed. Extract the complete kit again.',
    'loader.first': 'Ready on this computer',
    'loader.first.detail': 'Q8, FP32 and SlimSAM are included. The browser reads the files from disk on first use. Photos stay on this device.',
    'loader.error.download': 'Could not read the model. Keep the launcher open.',
    'loader.error.missing': 'Incomplete kit. Extract all files again.',
    'alpha.lab.available.in.italian.and': 'Offline alpha lab · Images and processing stay on this device.',
    'downloading.reading.cache': 'Reading local files',
    'downloading.model': 'Reading model · ',
});
const rememberOffline = document.getElementById('packageRemember');
rememberOffline.checked = false;
rememberOffline.closest('label').hidden = true;
document.getElementById('packageForget').hidden = true;
