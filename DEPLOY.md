# GeoData Studio — installazione su un server proprio

Guida per chi installa l'app (es. su TrueNAS SCALE) e la pubblica dietro nginx.

## Che cosa contiene

Un solo container Docker, porta **8080**:

| Parte | Indirizzo | Note |
|---|---|---|
| Sito (React, già compilato) | `/` | file statici |
| API dell'app | `/api/…` | accesso, utenti, progetti, preferenze, contatore delle visite |
| Proxy delle fonti dati | `/proxy/…` | World Bank e ONU-SDG (non accettano richieste dal browser) e feed RSS di un elenco chiuso di siti; solo per utenti collegati, cache di 6 ore in memoria |
| Database | `/data/geodata.db` | SQLite, un solo file: **da includere nei backup** |

Nessun servizio esterno a pagamento, nessuna chiave segreta. Il server deve poter uscire su Internet
(HTTPS) verso `api.worldbank.org` e `unstats.un.org`. Le altre fonti (Eurostat, UST, confini GISCO)
sono chiamate direttamente dal browser degli utenti.

## 1. Copiare il codice sul server

Il codice viene consegnato come pacchetto `geodata-studio.zip` (il repository non è pubblico).
Copiarlo sul server e scompattarlo:

```bash
unzip geodata-studio.zip
cd geodata-studio
```

`docker compose` compila l'immagine direttamente da questo codice (non serve nessun registro).
Il codice è riservato: non pubblicarlo né ridistribuirlo.

## 2. Avviare il container

Modificare in `docker-compose.yml`:

- `ADMIN_EMAIL` e `ADMIN_PASSWORD` (almeno 8 caratteri): creano l'account amministratore **solo al
  primo avvio**, quando il database è vuoto. Dopo il primo accesso conviene cambiare la password
  dall'app («Il mio account») e si possono togliere dal file.
- il percorso del volume `/data` (su TrueNAS: un dataset, es. `/mnt/pool/apps/geodata-studio`).
  Il container gira con l'utente `node` (UID 1000): il dataset deve essere scrivibile da UID 1000.

Poi:

```bash
docker compose up -d --build
docker compose logs -f   # deve comparire «GeoData Studio in ascolto sulla porta 8080»
```

**TrueNAS SCALE (24.10 o successivo)**: il modo più semplice è eseguire i comandi qui sopra dalla shell
del TrueNAS (o di una macchina/VM Docker), nella cartella del repository. «Install via YAML» nell'interfaccia
non può compilare dal codice: in quel caso si compila prima l'immagine (`docker build -t geodata-studio:local .`)
e nello YAML si lascia solo `image: geodata-studio:local` (senza la riga `build`).

Verifica: `curl http://IP-DEL-SERVER:8080/api/health` → `{"ok":true}`.

## 3. nginx e certificato

Esempio completo in `deploy/nginx-esempio.conf`. Punti importanti:

- `proxy_pass` verso `http://IP-DEL-SERVER:8080`;
- inoltrare `X-Forwarded-Proto` e `X-Forwarded-For`: l'app li usa per il cookie di sessione
  `Secure` e per limitare i tentativi di accesso (10 ogni 15 minuti per IP);
- `proxy_read_timeout 180s`: alcune fonti sono lente al primo caricamento.

Variabili utili:

| Variabile | Valore predefinito | Significato |
|---|---|---|
| `PORT` | `8080` | porta interna |
| `DATA_DIR` | `/data` | cartella del database |
| `TRUST_PROXY` | `true` | considera le intestazioni `X-Forwarded-*` di nginx |
| `COOKIE_SECURE` | `auto` | `auto` = cookie Secure se nginx segnala HTTPS; `true` per forzarlo |

## 4. Aggiornare

Con un nuovo pacchetto `.zip`: scompattarlo al posto del precedente (la cartella dei dati è fuori, nel volume) e

```bash
docker compose up -d --build
```

Il database non viene toccato dagli aggiornamenti (le tabelle si creano/estendono da sole).

## 5. Backup

Copiare `geodata.db` (insieme a `geodata.db-wal` e `geodata.db-shm`, se presenti) dalla cartella dei
dati, oppure con un'istantanea del dataset TrueNAS. Per una copia «a caldo» coerente:

```bash
docker exec geodata-studio node -e "new (require('node:sqlite').DatabaseSync)('/data/geodata.db').exec(\"VACUUM INTO '/data/backup.db'\")"
```

## 6. Utenti e passaggio dalla versione Firebase

- L'amministratore crea gli account dei colleghi in **Amministrazione** e comunica loro la password
  iniziale. Non c'è invio di email: se qualcuno dimentica la password, l'amministratore ne imposta
  una nuova («Reimposta password»).
- Progetti della versione precedente (GitHub Pages + Firebase): ognuno, nella versione vecchia,
  apre **Archivio → Backup JSON** e salva il file; nella nuova installazione **Archivio → Importa backup** (i progetti importati diventano privati: si ricondividono dall'Archivio).

## Prova rapida senza Docker

```bash
npm ci
VITE_BACKEND=server VITE_PROXY_URL=/proxy npm run build
DATA_DIR=./dati PUBLIC_DIR=./dist ADMIN_EMAIL=admin@esempio.ch ADMIN_PASSWORD=provaprova node server/server.mjs
# poi aprire http://localhost:8080
```

Richiede Node.js 22.13 o successivo (usa il modulo integrato `node:sqlite`).
