/**
 * Spiegazioni didattiche in italiano (redatte per GeoData Studio) degli indicatori di base.
 * Non sostituiscono la definizione ufficiale della fonte, che viene sempre mostrata accanto.
 * Chiave: «provider:codice» (World Bank senza prefisso).
 */
export interface Explanation {
  /** Che cosa misura, in parole semplici. */
  what: string;
  /** Come leggerlo / attenzione. */
  read?: string;
}

export const EXPLANATIONS: Record<string, Explanation> = {
  // Popolazione e demografia
  'SP.POP.TOTL': { what: 'Numero di persone che vivono nel paese a metà anno, indipendentemente dalla cittadinanza o dallo statuto legale.', read: 'Per confrontare paesi di grandezza diversa conviene usare indicatori relativi (densità, tassi, percentuali).' },
  'SP.POP.GROW': { what: 'Variazione percentuale della popolazione da un anno all\'altro: somma di saldo naturale (nascite meno decessi) e saldo migratorio.', read: 'Un valore negativo indica che la popolazione diminuisce.' },
  'EN.POP.DNST': { what: 'Abitanti per chilometro quadrato di superficie terrestre (esclusi laghi e fiumi principali).', read: 'È una media nazionale: nasconde forti differenze interne tra città, pianure e montagne.' },
  'SP.DYN.TFRT.IN': { what: 'Numero medio di figli per donna, se una donna avesse durante la vita i tassi di fecondità per età osservati in quell\'anno.', read: 'Circa 2,1 figli per donna è la soglia che garantisce il ricambio delle generazioni nei paesi con bassa mortalità.' },
  'SP.DYN.LE00.IN': { what: 'Numero medio di anni che un neonato vivrebbe se i rischi di morte per età rimanessero quelli dell\'anno considerato.', read: 'Non è l\'età a cui muoiono le persone: valori bassi sono spesso dovuti all\'alta mortalità infantile.' },
  'SP.POP.65UP.TO.ZS': { what: 'Quota della popolazione che ha 65 anni o più.', read: 'Indicatore chiave dell\'invecchiamento della popolazione.' },
  'SP.POP.0014.TO.ZS': { what: 'Quota della popolazione che ha meno di 15 anni.', read: 'Valori alti caratterizzano le popolazioni giovani, con alta natalità.' },
  'SP.DYN.CBRT.IN': { what: 'Nati vivi in un anno ogni 1000 abitanti (tasso grezzo di natalità).', read: 'Dipende anche dalla struttura per età: una popolazione anziana ha meno nascite anche a parità di fecondità.' },
  'SP.DYN.CDRT.IN': { what: 'Decessi in un anno ogni 1000 abitanti (tasso grezzo di mortalità).', read: 'Paesi ricchi ma anziani possono avere tassi più alti di paesi poveri ma giovani.' },

  // Migrazioni e urbanizzazione
  'SM.POP.NETM': { what: 'Saldo migratorio: immigrati meno emigrati nel periodo considerato (persone).', read: 'Positivo = arrivano più persone di quante partano. Sono in gran parte stime.' },
  'SM.POP.TOTL.ZS': { what: 'Quota della popolazione nata in un altro paese (stock di migranti internazionali).', read: 'Conta il luogo di nascita, non la cittadinanza.' },
  'SM.POP.REFG': { what: 'Numero di rifugiati accolti nel paese (secondo l\'UNHCR), per paese d\'asilo.', read: 'Non comprende gli sfollati interni né, in alcuni casi, i richiedenti l\'asilo.' },
  'SP.URB.TOTL.IN.ZS': { what: 'Quota della popolazione che vive in aree definite «urbane» dal paese.', read: 'Ogni paese usa una propria definizione di «urbano»: i confronti sono indicativi.' },
  'SP.URB.GROW': { what: 'Crescita annua della popolazione urbana, in percentuale.', read: 'Misura la velocità dell\'urbanizzazione.' },
  'EN.URB.LCTY.UR.ZS': { what: 'Quota della popolazione urbana che vive nella città più grande del paese.', read: 'Valori alti indicano una forte concentrazione (primazia urbana).' },
  'EN.POP.SLUM.UR.ZS': { what: 'Quota della popolazione urbana che vive in insediamenti informali o in abitazioni prive di servizi essenziali (baraccopoli).', read: 'Dati disponibili soprattutto per i paesi in via di sviluppo e non ogni anno.' },

  // Economia e sviluppo
  'NY.GDP.MKTP.CD': { what: 'Prodotto interno lordo: valore di tutti i beni e servizi finali prodotti in un anno nel paese, in dollari correnti.', read: 'Misura la dimensione dell\'economia, non il benessere. Con dollari correnti incidono inflazione e tassi di cambio.' },
  'NY.GDP.PCAP.CD': { what: 'PIL diviso per il numero di abitanti, in dollari correnti.', read: 'È una media: non dice come la ricchezza è distribuita. I tassi di cambio possono falsare i confronti.' },
  'NY.GDP.PCAP.PP.CD': { what: 'PIL per abitante a parità di potere d\'acquisto (PPA): tiene conto del diverso costo della vita tra i paesi.', read: 'È la misura più adatta per confrontare il tenore di vita medio tra paesi.' },
  'NY.GNP.PCAP.CD': { what: 'Reddito nazionale lordo per abitante (metodo Atlas della World Bank): comprende anche i redditi ricevuti dall\'estero.', read: 'È l\'indicatore usato dalla World Bank per classificare i paesi per livello di reddito.' },
  'NY.GDP.MKTP.KD.ZG': { what: 'Variazione annua del PIL a prezzi costanti, cioè al netto dell\'inflazione.', read: 'Valori negativi indicano una recessione.' },
  'SL.GDP.PCAP.EM.KD': { what: 'PIL diviso per il numero di occupati, a parità di potere d\'acquisto e a prezzi costanti: misura la produttività del lavoro.', read: 'Indica quanto produce in media ogni lavoratore.' },
  'FP.CPI.TOTL.ZG': { what: 'Variazione annua dei prezzi di un paniere di beni e servizi acquistati dalle famiglie (inflazione).', read: 'Valori molto alti erodono il potere d\'acquisto; valori negativi indicano deflazione.' },
  'SL.UEM.TOTL.ZS': { what: 'Quota delle persone attive (che lavorano o cercano lavoro) che sono senza lavoro e lo cercano. Stima modellata dall\'ILO.', read: 'Non comprende chi ha smesso di cercare lavoro; nei paesi poveri molti lavorano nell\'economia informale.' },

  // Agricoltura, industria e servizi
  'NV.AGR.TOTL.ZS': { what: 'Quota del PIL prodotta da agricoltura, silvicoltura e pesca (valore aggiunto).', read: 'Diminuisce di solito con lo sviluppo economico.' },
  'NV.IND.TOTL.ZS': { what: 'Quota del PIL prodotta dall\'industria, comprese costruzioni, miniere ed energia (valore aggiunto).', read: 'Nei paesi produttori di petrolio è alta per l\'estrazione, non per la manifattura.' },
  'NV.SRV.TOTL.ZS': { what: 'Quota del PIL prodotta dai servizi: commercio, trasporti, finanza, pubblica amministrazione, istruzione, sanità…', read: 'Nei paesi ricchi supera di solito il 70 %.' },
  'SL.AGR.EMPL.ZS': { what: 'Quota degli occupati che lavora in agricoltura, silvicoltura e pesca. Stima modellata dall\'ILO.', read: 'Confrontala con la quota di PIL agricolo: se è molto più alta, la produttività agricola è bassa.' },
  'SL.IND.EMPL.ZS': { what: 'Quota degli occupati che lavora nell\'industria (comprese costruzioni ed energia). Stima modellata dall\'ILO.' },
  'SL.SRV.EMPL.ZS': { what: 'Quota degli occupati che lavora nei servizi. Stima modellata dall\'ILO.' },
  'AG.LND.AGRI.ZS': { what: 'Quota della superficie terrestre usata per l\'agricoltura: campi coltivati, colture permanenti e pascoli permanenti.', read: 'Comprende i pascoli: nei paesi aridi può essere alta anche con poca agricoltura intensiva.' },
  'AG.YLD.CREL.KG': { what: 'Produzione media di cereali per ettaro coltivato (chilogrammi).', read: 'Misura la produttività agricola: dipende da clima, suoli, irrigazione, concimi e meccanizzazione.' },

  // Commercio internazionale
  'NE.TRD.GNFS.ZS': { what: 'Somma di esportazioni e importazioni di beni e servizi, in percentuale del PIL (apertura commerciale).', read: 'I paesi piccoli hanno di solito valori più alti dei grandi; può superare il 100 %.' },
  'NE.EXP.GNFS.ZS': { what: 'Valore delle esportazioni di beni e servizi in percentuale del PIL.' },
  'NE.IMP.GNFS.ZS': { what: 'Valore delle importazioni di beni e servizi in percentuale del PIL.' },
  'TX.VAL.MRCH.CD.WT': { what: 'Valore delle merci esportate in un anno, in dollari correnti (secondo l\'OMC).', read: 'Comprende solo i beni, non i servizi.' },
  'TM.VAL.MRCH.CD.WT': { what: 'Valore delle merci importate in un anno, in dollari correnti (secondo l\'OMC).', read: 'Comprende solo i beni, non i servizi.' },
  'BX.KLT.DINV.WD.GD.ZS': { what: 'Investimenti diretti esteri entrati nel paese nell\'anno (al netto dei disinvestimenti), in percentuale del PIL.', read: 'Può oscillare molto da un anno all\'altro ed essere negativo; nei centri finanziari è influenzato da operazioni contabili.' },
  'TX.VAL.TECH.MF.ZS': { what: 'Quota dei prodotti ad alta tecnologia (aerospazio, informatica, farmaceutica…) sulle esportazioni di manufatti.' },
  'BX.TRF.PWKR.DT.GD.ZS': { what: 'Denaro inviato a casa dai lavoratori emigrati (rimesse), in percentuale del PIL del paese che lo riceve.', read: 'In alcuni paesi le rimesse superano il 20 % del PIL.' },

  // Energia e risorse
  'EG.USE.PCAP.KG.OE': { what: 'Energia consumata per abitante, espressa in chilogrammi equivalenti di petrolio.', read: 'Dipende da clima, industria e tenore di vita.' },
  'EG.FEC.RNEW.ZS': { what: 'Quota dei consumi finali di energia coperta da fonti rinnovabili (idroelettrico, solare, eolico, biomassa…).', read: 'Nei paesi poveri può essere alta per l\'uso di legna da ardere, non per impianti moderni.' },
  'EG.ELC.ACCS.ZS': { what: 'Quota della popolazione che ha accesso all\'elettricità.', read: 'Obiettivo 7 dell\'Agenda 2030: accesso universale entro il 2030.' },
  'EG.ELC.RNEW.ZS': { what: 'Quota dell\'elettricità prodotta da fonti rinnovabili (escluso il pompaggio).', read: 'Riguarda solo l\'elettricità, non tutta l\'energia (trasporti e riscaldamento esclusi).' },
  'EG.IMP.CONS.ZS': { what: 'Importazioni nette di energia in percentuale del consumo: misura la dipendenza energetica dall\'estero.', read: 'Valori negativi indicano un paese esportatore netto di energia.' },
  'NY.GDP.TOTL.RT.ZS': { what: 'Rendite delle risorse naturali (petrolio, gas, carbone, minerali, foreste) in percentuale del PIL.', read: 'Valori alti indicano un\'economia molto dipendente dalle materie prime.' },
  'ER.H2O.INTR.PC': { what: 'Risorse rinnovabili di acqua dolce interne (fiumi e falde alimentati dalle piogge nel paese) per abitante, in metri cubi.', read: 'Non comprende l\'acqua che arriva da paesi a monte.' },
  'sdg:EG_ACS_ELEC': { what: 'Quota della popolazione con accesso all\'elettricità (indicatore ONU 7.1.1), di regola armonizzata dalla World Bank.', read: 'La serie esiste anche per aree urbane e rurali: l\'app mostra il totale.' },

  // Clima e ambiente
  'EN.GHG.CO2.PC.CE.AR5': { what: 'Emissioni di anidride carbonica (CO₂) per abitante, in tonnellate, esclusi uso del suolo e foreste.', read: 'Misura le emissioni prodotte nel paese, non quelle «importate» con i beni di consumo.' },
  'EN.ATM.CO2E.PC': { what: 'Emissioni di CO₂ per abitante, in tonnellate (serie storica precedente della World Bank).', read: 'Serie interrotta nel 2024 e sostituita da una nuova serie: non combinare le due.' },
  'EN.GHG.ALL.MT.CE.AR5': { what: 'Emissioni totali di gas serra del paese (CO₂, metano, protossido di azoto, gas fluorurati), in milioni di tonnellate di CO₂ equivalente, esclusi uso del suolo e foreste.', read: 'Valore totale: dipende anche dalla grandezza del paese.' },
  'AG.LND.FRST.ZS': { what: 'Quota della superficie terrestre coperta da foreste (secondo la FAO).', read: 'Non comprende alberi in parchi urbani o colture arboree come i frutteti.' },
  'EN.ATM.PM25.MC.M3': { what: 'Concentrazione media annua di polveri sottili (PM2,5) nell\'aria a cui è esposta la popolazione, in microgrammi per metro cubo.', read: 'Il valore guida dell\'OMS (2021) è di 5 µg/m³.' },
  'ER.PTD.TOTL.ZS': { what: 'Quota della superficie (terrestre e marina) protetta da parchi e riserve.', read: 'Una superficie protetta sulla carta non è sempre gestita in modo efficace.' },
  'epi:EPI2026.EPI': { what: 'Indice sintetico (0–100) che valuta come i paesi proteggono l\'ambiente e la salute ambientale, combinando decine di indicatori.', read: 'È un indice costruito da università (Yale e Columbia): pesi e metodo cambiano tra le edizioni, non confrontare edizioni diverse.' },

  // Istruzione
  'SE.ADT.LITR.ZS': { what: 'Quota delle persone di 15 anni e più che sanno leggere e scrivere un breve testo sulla vita quotidiana.', read: 'Spesso è dichiarato nei censimenti, non misurato con test; molti paesi ricchi non lo rilevano più.' },
  'SE.ADT.1524.LT.ZS': { what: 'Quota dei giovani di 15–24 anni che sanno leggere e scrivere.', read: 'Confrontato con il tasso degli adulti mostra i progressi della scolarizzazione.' },
  'SE.PRM.ENRR': { what: 'Iscritti alla scuola elementare, di qualsiasi età, rispetto ai bambini in età da scuola elementare (tasso lordo).', read: 'Può superare il 100 % per la presenza di ripetenti e di allievi più vecchi o più giovani.' },
  'SE.SEC.ENRR': { what: 'Iscritti alla scuola secondaria, di qualsiasi età, rispetto ai giovani in età da scuola secondaria (tasso lordo).', read: 'Può superare il 100 %.' },
  'SE.TER.ENRR': { what: 'Iscritti all\'istruzione terziaria (università, scuole universitarie professionali…) rispetto ai giovani nei cinque anni dopo la fine della secondaria (tasso lordo).', read: 'In Svizzera la formazione professionale duale è molto diffusa: il tasso terziario va letto tenendone conto.' },
  'SE.PRM.CMPT.ZS': { what: 'Allievi che arrivano all\'ultimo anno della scuola elementare, rispetto ai bambini dell\'età corrispondente.', read: 'Può superare il 100 %.' },
  'SE.XPD.TOTL.GD.ZS': { what: 'Spesa pubblica per l\'istruzione in percentuale del PIL.', read: 'Non comprende la spesa privata delle famiglie.' },
  'LO.PISA.MAT': { what: 'Punteggio medio dei quindicenni nella prova di matematica del programma PISA dell\'OCSE.', read: 'Nella World Bank sono disponibili i dati fino al 2018. Per alcuni paesi il test riguarda solo alcune regioni.' },
  'LO.PISA.REA': { what: 'Punteggio medio dei quindicenni nella prova di lettura del programma PISA dell\'OCSE.', read: 'Nella World Bank sono disponibili i dati fino al 2018.' },
  'LO.PISA.SCI': { what: 'Punteggio medio dei quindicenni nella prova di scienze del programma PISA dell\'OCSE.', read: 'Nella World Bank sono disponibili i dati fino al 2018.' },

  // Salute
  'SH.DYN.MORT': { what: 'Bambini che muoiono prima dei 5 anni ogni 1000 nati vivi.', read: 'Uno degli indicatori più sensibili delle condizioni di vita e dei servizi sanitari.' },
  'SP.DYN.IMRT.IN': { what: 'Bambini che muoiono prima di compiere 1 anno ogni 1000 nati vivi (mortalità infantile).' },
  'SH.STA.MMRT': { what: 'Donne che muoiono per cause legate alla gravidanza o al parto ogni 100 000 nati vivi (stima modellata).', read: 'Valori molto diversi tra paesi ricchi e poveri.' },
  'SH.XPD.CHEX.PC.CD': { what: 'Spesa sanitaria corrente (pubblica e privata) per abitante, in dollari correnti.' },
  'SH.MED.PHYS.ZS': { what: 'Numero di medici ogni 1000 abitanti.', read: 'Dati non annuali per molti paesi.' },
  'SH.H2O.BASW.ZS': { what: 'Quota della popolazione che usa almeno un servizio di base di acqua potabile, raggiungibile in meno di 30 minuti andata e ritorno.' },
  'SH.STA.BASS.ZS': { what: 'Quota della popolazione che usa almeno servizi igienici di base, non condivisi con altre famiglie.' },
  'SN.ITK.DEFC.ZS': { what: 'Quota della popolazione che non assume abbastanza calorie per una vita sana e attiva (denutrizione, stima FAO).', read: 'Per i valori più bassi la FAO pubblica solo «meno del 2,5 %».' },

  // Disuguaglianze
  'SI.POV.GINI': { what: 'Indice di Gini: misura la disuguaglianza nella distribuzione dei redditi o dei consumi, da 0 (tutti uguali) a 100 (una sola persona ha tutto).', read: 'Alcuni paesi misurano i redditi, altri i consumi: i confronti sono indicativi. Dati non annuali.' },
  'SI.POV.DDAY': { what: 'Quota della popolazione che vive sotto la soglia internazionale di povertà estrema (in dollari al giorno a parità di potere d\'acquisto).', read: 'La soglia viene aggiornata periodicamente dalla World Bank: controlla il valore indicato nel titolo.' },
  'SI.DST.10TH.10': { what: 'Quota del reddito (o dei consumi) totale che va al 10 % più ricco della popolazione.' },
  'SI.DST.FRST.20': { what: 'Quota del reddito (o dei consumi) totale che va al 20 % più povero della popolazione.' },
  'SG.GEN.PARL.ZS': { what: 'Quota dei seggi nel parlamento nazionale (camera bassa o unica) occupati da donne.', read: 'In Svizzera si riferisce al Consiglio nazionale.' },
  'SL.TLF.CACT.FE.ZS': { what: 'Quota delle donne di 15 anni e più che lavorano o cercano lavoro (tasso di attività femminile). Stima modellata dall\'ILO.', read: 'Non comprende il lavoro domestico e di cura non pagato.' },
  'rsf:RSF.SCORE': { what: 'Punteggio da 0 a 100 dell\'Indice mondiale della libertà di stampa di Reporter senza frontiere: più è alto, maggiore è la libertà dei giornalisti.', read: 'Si basa su questionari a esperti e sul conteggio delle violenze contro giornalisti; la metodologia è cambiata nel 2013 e nel 2022.' },
  'VA.EST': { what: 'Stima di «voce e responsabilità» (Worldwide Governance Indicators): quanto i cittadini possono scegliere il governo ed esprimersi liberamente.', read: 'Indicatore di percezione, costruito combinando molte fonti; va letto con il suo margine d\'errore.' },

  // Territorio
  'AG.LND.TOTL.K2': { what: 'Superficie terrestre del paese in km², escluse le acque interne principali (laghi e grandi fiumi).' },
  'AG.SRF.TOTL.K2': { what: 'Superficie totale del paese in km², comprese le acque interne.' },
  'AG.LND.ARBL.ZS': { what: 'Quota della superficie terrestre coltivata a colture temporanee (cereali, ortaggi…), prati temporanei o lasciata a riposo.', read: 'Non comprende pascoli permanenti né colture permanenti come vigneti e frutteti.' },

  // Trasporti e comunicazioni
  'IS.AIR.PSGR': { what: 'Passeggeri trasportati in un anno dalle compagnie aeree registrate nel paese (voli nazionali e internazionali).', read: 'Conta le compagnie del paese, non i passeggeri degli aeroporti.' },
  'IS.AIR.GOOD.MT.K1': { what: 'Merci trasportate dalle compagnie aeree registrate nel paese, in milioni di tonnellate-chilometro.' },
  'IS.RRS.TOTL.KM': { what: 'Lunghezza della rete ferroviaria in esercizio, in km.', read: 'Dati non aggiornati regolarmente per molti paesi.' },
  'IS.SHP.GOOD.TU': { what: 'Traffico dei porti container, misurato in TEU (unità equivalenti a un container da 20 piedi).' },
  'IT.NET.USER.ZS': { what: 'Quota della popolazione che ha usato internet negli ultimi 3 mesi (secondo l\'ITU).' },
  'IT.CEL.SETS.P2': { what: 'Abbonamenti alla telefonia mobile ogni 100 abitanti.', read: 'Può superare 100 perché molte persone hanno più abbonamenti.' },

  // Sviluppo sostenibile
  'NY.ADJ.SVNG.GN.ZS': { what: 'Risparmio netto «corretto» (genuine savings): risparmio del paese corretto per l\'investimento in istruzione, l\'esaurimento delle risorse naturali e i danni da inquinamento, in % del reddito nazionale.', read: 'Valori negativi indicano che il paese consuma più ricchezza (anche naturale) di quanta ne accumuli.' },
  'SH.H2O.SMDW.ZS': { what: 'Quota della popolazione con acqua potabile gestita in modo sicuro: disponibile in casa, quando serve e non contaminata.', read: 'Livello più esigente del semplice «servizio di base».' },
};

export function explanationFor(provider: string, code: string): Explanation | undefined {
  return EXPLANATIONS[provider === 'worldbank' ? code : `${provider}:${code}`];
}
