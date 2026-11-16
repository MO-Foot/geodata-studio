# GeoData Studio

Webapp personale per cercare, analizzare e visualizzare dati geografici da fonti istituzionali, pensata per la preparazione delle lezioni di geografia.

## Stato — fase 1 (v0.1)

- **Esplora dati**: ricerca in italiano o inglese (o per codice) nel catalogo ufficiale World Bank WDI. Il dizionario italiano→inglese amplia solo la query: i risultati vengono sempre dal catalogo reale.
- **Scheda indicatore**: nome, descrizione, fonte, codice, unità, copertura, primo/ultimo anno, frequenza, data di aggiornamento della fonte e di consultazione, link ufficiale, limitazioni metodologiche, licenza.
- **Laboratorio cartografico**: carte coropletiche (quantili, intervalli uguali, interruzioni naturali), palette, proiezioni Equal Earth / Natural Earth / Mercatore, inquadrature continentali, esportazione PNG, SVG e CSV con titolo, legenda e fonte.
- **Grafici**: evoluzione temporale di più territori e classifiche per anno, export PNG e CSV.
- **Archivio**: progetti salvati nel browser, backup/importazione JSON.
- **Fonti** e **Impostazioni**.

Da fare: Firebase (Auth + Firestore), animazioni temporali, Eurostat, UST/BFS, UNSD, SDG.

## Architettura

| Livello | Scelta | Motivo |
|---|---|---|
| Frontend | React + TypeScript + Vite | come da specifica |
| Carte | D3 (d3-geo) in SVG | proiezioni cartografiche corrette, export vettoriale fedele |
| Confini | Natural Earth 1:50m (world-atlas) | pubblico dominio, codici ISO |
| Grafici | Apache ECharts | completo, export PNG integrato, adatto alle animazioni future |
| Cache | IndexedDB | catalogo 7 giorni, serie 24 ore |
| Routing | HashRouter | compatibile con GitHub Pages |

Fonti: `src/providers/` — ogni banca dati implementa `DataProvider` e si registra in `registry.ts`.
Persistenza: `src/store/projects.ts` — interfaccia `ProjectStore`, oggi `LocalProjectStore`, in futuro Firestore.

## Sviluppo

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```

La pubblicazione su GitHub Pages avviene automaticamente a ogni push su `main` (`.github/workflows/deploy.yml`). Nelle impostazioni del repository: *Settings → Pages → Source: GitHub Actions*.

## Proxy (Cloudflare Worker)

Le API World Bank non accettano richieste dirette dal browser (CORS). La cartella `proxy/` contiene un Worker che inoltra solo richieste GET verso le fonti autorizzate.

- Pubblicazione: dashboard Cloudflare → Workers & Pages → Create → Worker `geodata-proxy` → *Edit code* → incollare `proxy/worker.js` → *Deploy*.
- L'indirizzo del Worker va indicato in `VITE_PROXY_URL` nel workflow `.github/workflows/deploy.yml`.
- Test locale: `node proxy/test.mjs`.

## Dati inclusi

- `public/data/epi-2026.json`: Environmental Performance Index 2026, generato con `scripts/build_epi.py` dai file ufficiali di https://epi.yale.edu/downloads.
  Wendling, Z. A., Emerson, J. W., Esty, D. C., de Sherbinin, A., Block, S., et al. (2026). *2026 Environmental Performance Index*. New Haven, CT: Yale Center for Environmental Law & Policy. Licenza CC BY-NC-SA 4.0.
- L'Indice RSF della libertà di stampa **non** è incluso nel repository: le condizioni d'uso di RSF non ne consentono la ridistribuzione. Va importato dall'utente nella pagina Fonti.

## Accesso e archivio condiviso (Firebase)

- Progetto Firebase `geodata-studio` (piano Spark), Firestore in `europe-west6` (Zurigo), accesso Email/password.
- Configurazione web in `src/firebase/config.ts` (valori pubblici per natura); l'amministratore è identificato dal suo UID.
- Regole di sicurezza in `firestore.rules`: da incollare in Firestore → Regole a ogni modifica.
- Gli utenti li crea l'amministratore nella scheda «Amministrazione» dell'app.

## Installazione su un server proprio

L'app può girare anche su un server proprio (es. TrueNAS SCALE) con un suo database, senza Firebase né Cloudflare: vedi [DEPLOY.md](DEPLOY.md).
