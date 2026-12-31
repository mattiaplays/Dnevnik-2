# Dnevnik 2
Web app installabile e offline: una persona inserisce, l'allenatore consulta in sola lettura.
`node build.js 2` crea `docs-2/`, da copiare in `docs/` (pubblicata con GitHub Pages).
Accesso e dati: Firebase (`src/firebase-config.js`), regole modello in `firestore.rules`.
In questa cartella non ci sono allenamenti: i dati restano sui dispositivi e nel progetto Firebase.
