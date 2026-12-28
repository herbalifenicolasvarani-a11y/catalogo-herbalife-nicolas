# Nicolas Varani — Valutazione + Catalogo privato (GitHub + Firebase)

Un solo sito statico. Parte pubblica: valutazione benessere. Parte privata:
catalogo, costi, schede clienti e valutazioni ricevute, protetti da Firebase
Auth (solo Nicolas) e regole Firestore.

**Prezzi:** solo dai siti MyHerbalife e GoHerbalife (backup 28/12/2026).
Codici MyHerbalife maiuscoli (es. `182K`).
Costo Nicolas = `prezzoMy - baseScontoMy * percentuale / 100`.
Cliente modo A = da listino My; modo B = da prezzo Go; in entrambi lo sconto
personale si applica sulla base calcolo sconto MyHerbalife.

## ⚠️ Dati privati e repo pubblico

`data/products.json` contiene listini, base sconto e volumi: **non va mai
committato in un repo pubblico** (è in `.gitignore`). Serve in locale e per
l'import iniziale in Firestore. Nel repo pubblico vanno solo: `index.html`,
`style.css`, `app.js`, `firebase-config.js`, `manifest.webmanifest`, `sw.js`,
`icon.svg`, `data/prodotti-pubblici.json` (solo nomi/codici, niente prezzi),
`firestore.rules`, `README.md`, `.gitignore`.
Schede clienti e valutazioni stanno solo in Firestore, mai nei file del sito.
La password dell'area privata è quella Firebase Auth di Nicolas: non sta nel codice.

## Passi Firebase (account Google di Nicolas, una volta sola)

1. Vai su https://console.firebase.google.com → **Aggiungi progetto**
   (es. `nicolas-varani-valutazione`). Google Analytics non serve: disattivalo.
2. **Authentication** → Inizia → abilita **Email/password**.
   Poi Utenti → Aggiungi utente: `herbalife.nicolas.varani@gmail.com` + password
   scelta da Nicolas. Disabilita la registrazione pubblica se proposta:
   l'unico utente deve essere lui.
3. **Firestore Database** → Crea database → modalità **produzione** →
   posizione europea (es. `eur3` / europe-west).
4. Firestore → **Regole**: incolla tutto `firestore.rules` → Pubblica.
   Le regole permettono al pubblico solo di *creare* una valutazione valida;
   lettura catalogo/clienti/valutazioni solo all'email proprietaria.
5. Impostazioni progetto → Le tue app → **Web** (`</>`) → registra app →
   copia i valori `firebaseConfig` dentro `firebase-config.js`
   (sostituisci i placeholder `INCOLLA_...`).
6. Apri il sito, Area privata, accedi. Premi **Importa backup/prodotti in
   Firestore** e scegli il file backup JSON (o `data/products.json`):
   carica 170 prodotti, schede clienti del backup e percentuale Nicolas.
   Da quel momento il catalogo privato legge da Firestore.
7. Prova vera prima di inviare il link: compila una valutazione di prova,
   verifica che compaia in Area privata → Valutazioni ricevute, poi eliminala
   da Firestore Console se vuoi.

Nota costi: piano gratuito Spark. Per i volumi di Nicolas (poche valutazioni)
basta; se un giorno si superano le quote gratuite, Firebase blocca/segnala
prima di addebitare sul piano Spark (nessuna carta collegata = niente addebiti).

## Passi GitHub Pages (account herbalifenicolasvarani-a11y)

1. Crea un repository nuovo, es. `valutazione-nicolas-varani` (pubblico:
   contiene solo il programma, niente dati privati — vedi sopra).
2. Carica i file elencati sopra (NON `data/products.json`, NON backup).
3. Repo → Settings → Pages → Source: **Deploy from a branch** →
   branch `main`, cartella `/ (root)` → Save.
4. Dopo 1-2 minuti il sito è su
   `https://herbalifenicolasvarani-a11y.github.io/valutazione-nicolas-varani/`
   Il link valutazione da inviare è quello con `#valutazione` in fondo;
   dall'Area privata trovi copia/WhatsApp/email già pronti.
5. Aggiornamenti: ogni modifica caricata su GitHub è online alla prossima
   apertura (service worker network-first). Sul telefono: menu browser →
   "Aggiungi a schermata Home" per usarlo come app.

Regola GitHub Pages: non è pensato per e-commerce/attività commerciale.
Qui la pagina pubblica è una valutazione gratuita senza vendita né pagamenti;
catalogo e prezzi restano privati in Firebase. Rischio residuo basso ma
esistente: in alternativa lo stesso sito si sposta su Cloudflare Pages o
Firebase Hosting senza cambiare codice (solo `firebase-config.js` resta uguale).

## Aggiornamento prezzi

Questa copia non legge MyHerbalife/GoHerbalife da sola: i prezzi sono quelli
del backup 28/12/2026 importati in Firestore. Per aggiornarli serve un nuovo
controllo siti (come fa oggi l'app Muse) e re-import, oppure in futuro una
funzione pianificata. Non dichiarare "aggiornamento automatico" finché non è
provato end-to-end.

## Locale

`python3 -m http.server 8000` nella cartella `site/`, poi
http://localhost:8000 . Senza config Firebase: valutazione con pulsante
WhatsApp/email a Nicolas; area privata in modalità locale (catalogo da
`data/products.json`, clienti solo in quel browser).
