/**
 * Dataflow OCSE collegati (scelti per istruzione, ambiente ed economia, regioni).
 * `defaults`: categorie iniziali verificate sul catalogo OCSE; `unitFor`: unità adatta a ogni misura.
 */
export interface OecdFlow {
  alias: string;
  ref: string; // agenzia,id,versione
  it: string;
  descr: string;
  theme: 'istruzione' | 'ambiente' | 'economia' | 'salute' | 'regioni';
  topics: string[];
  regional?: boolean;
  defaults: Record<string, string>;
  unitFor?: Record<string, string>;
}

export const OECD_FLOWS: OecdFlow[] = [
  // ---- Istruzione (Education at a Glance) ----
  { alias: 'EAG_FIN_GDP', ref: 'OECD.EDU.IMEP,DSD_EAG_UOE_FIN@DF_UOE_INDIC_FIN_GDP,1.0', it: 'Spesa per gli istituti scolastici (% del PIL)', descr: 'Spesa per istituti di formazione in rapporto al PIL, per livello scolastico e fonte del finanziamento.', theme: 'istruzione', topics: ['Istruzione', 'Spesa per l’istruzione'],
    defaults: { EDUCATION_LEV: 'ISCED11_1T8', EXP_SOURCE: '_T', EXP_DESTINATION: 'INST_EDU' } },
  { alias: 'EAG_FIN_STUD', ref: 'OECD.EDU.IMEP,DSD_EAG_UOE_FIN@DF_UOE_INDIC_FIN_PERSTUD,3.2', it: 'Spesa per allievo', descr: 'Spesa annua per allievo a tempo pieno negli istituti scolastici, per livello.', theme: 'istruzione', topics: ['Istruzione', 'Spesa per l’istruzione'],
    defaults: { EDUCATION_LEV: 'ISCED11_1T8', EXP_SOURCE: '_T', EXP_DESTINATION: 'INST_EDU', EXPENDITURE_TYPE: 'DIR_EXP', PRICE_BASE: 'V', UNIT_MEASURE: 'USD_PPP_ST' } },
  { alias: 'EAG_CLASS', ref: 'OECD.EDU.IMEP,DSD_EAG_UOE_NON_FIN_PERS@DF_UOE_NF_PERS_CLS,1.1', it: 'Numero medio di allievi per classe', descr: 'Dimensione media delle classi nella scuola primaria e nel secondario inferiore (scuola media).', theme: 'istruzione', topics: ['Istruzione', 'Scuola'],
    defaults: { EDUCATION_LEV: 'ISCED11_2', INST_TYPE_EDU: 'INST_EDU' } },
  { alias: 'EAG_STR', ref: 'OECD.EDU.IMEP,DSD_EAG_UOE_NON_FIN_PERS@DF_UOE_NF_PERS_STR,1.1', it: 'Allievi per docente', descr: 'Rapporto tra allievi e personale docente, per livello scolastico e tipo di istituto.', theme: 'istruzione', topics: ['Istruzione', 'Scuola', 'Docenti'],
    defaults: { EDUCATION_LEV: 'ISCED11_2', INST_TYPE_EDU: 'INST_EDU' } },
  { alias: 'EAG_TCH_AGE', ref: 'OECD.EDU.IMEP,DSD_EAG_UOE_NON_FIN_PERS@DF_UOE_NF_PERS_AGE,1.1', it: 'Età dei docenti (quota per classe d’età)', descr: 'Percentuale di docenti per classe d’età e livello scolastico.', theme: 'istruzione', topics: ['Istruzione', 'Docenti'],
    defaults: { EDUCATION_LEV: 'ISCED11_2', SEX: '_T', AGE: 'Y_GE50' } },
  { alias: 'EAG_ENRL', ref: 'OECD.EDU.IMEP,DSD_EAG_UOE_NON_FIN_STUD@DF_UOE_NF_ENRL_RATE,1.1', it: 'Tasso di scolarizzazione per età', descr: 'Quota della popolazione di una certa età iscritta a una formazione.', theme: 'istruzione', topics: ['Istruzione', 'Scolarizzazione'],
    defaults: { EDUCATION_LEV: '_T', EDUCATION_TYPE: 'FE', SEX: '_T', AGE: 'Y15T19' } },
  { alias: 'EAG_MOB', ref: 'OECD.EDU.IMEP,DSD_EAG_UOE_NON_FIN_STUD@DF_UOE_NF_SHARE_MOB,1.1', it: 'Studenti internazionali (quota)', descr: 'Quota di studenti universitari provenienti dall’estero (mobilità internazionale).', theme: 'istruzione', topics: ['Istruzione', 'Università', 'Migrazioni'],
    defaults: { EDUCATION_LEV: 'ISCED11_6', MEASURE: 'ENRL', SEX: '_T' } },
  { alias: 'EAG_ATTAIN', ref: 'OECD.EDU.IMEP,DSD_EAG_LSO_EA@DF_LSO_NEAC_DISTR_EA,1.0', it: 'Livello di formazione degli adulti', descr: 'Distribuzione degli adulti secondo il titolo di studio più alto, per età e sesso.', theme: 'istruzione', topics: ['Istruzione', 'Formazione degli adulti'],
    defaults: { SEX: '_T', AGE: 'Y25T64', ATTAINMENT_LEV: 'ISCED11A_5T8', STATISTICAL_OPERATION: 'OBS' } },
  { alias: 'EAG_NEET', ref: 'OECD.EDU.IMEP,DSD_EAG_LSO_EA@DF_LSO_TRANS,1.0', it: 'Giovani fuori da scuola e lavoro (NEET)', descr: 'Situazione dei giovani rispetto a formazione e lavoro; predefinito: né in formazione né occupati.', theme: 'istruzione', topics: ['Istruzione', 'Lavoro', 'Giovani'],
    defaults: { SEX: '_T', AGE: 'Y18T24', ATTAINMENT_LEV: '_T', EDU_STATUS: 'NED', LABOUR_FORCE_STATUS: 'NE', STATISTICAL_OPERATION: 'OBS' } },
  { alias: 'EAG_SAL', ref: 'OECD.EDU.IMEP,DSD_EAG_SAL_ACT@DF_TCH,2.1', it: 'Stipendi effettivi dei docenti', descr: 'Stipendio annuo effettivo medio dei docenti, per livello scolastico.', theme: 'istruzione', topics: ['Istruzione', 'Docenti', 'Salari'],
    defaults: { UNIT_MEASURE: 'USD_PPP', EDUCATION_LEV: 'ISCED11_24', AGE: 'Y25T64', SEX: '_T' } },
  { alias: 'EAG_HOURS', ref: 'OECD.EDU.IMEP,DSD_EAG_IT@DF_EAG_IT_ISCED,1.1', it: 'Ore di lezione nella scuola obbligatoria', descr: 'Tempo d’insegnamento previsto nella scuola obbligatoria (ore totali o per anno).', theme: 'istruzione', topics: ['Istruzione', 'Scuola'],
    defaults: { UNIT_MEASURE: 'H', EDUCATION_LEV: 'ISCED11_1_2', SUBJ_TYPE: 'COMPUL' } },
  // ---- Ambiente ----
  { alias: 'GHG', ref: 'OECD.ENV.EPI,DSD_AIR_GHG@DF_AIR_GHG,1.0', it: 'Emissioni di gas serra (inventari nazionali)', descr: 'Emissioni di gas serra per gas e settore (inventari UNFCCC).', theme: 'ambiente', topics: ['Clima e ambiente', 'Emissioni'],
    defaults: { POLLUTANT: 'GHG', MEASURE: '_T', UNIT_MEASURE: 'KG_CO2E_PS' } },
  { alias: 'MUNW', ref: 'OECD.ENV.EPI,DSD_MUNW@DF_MUNW,1.0', it: 'Rifiuti urbani: produzione e trattamento', descr: 'Rifiuti urbani prodotti e loro trattamento (riciclaggio, compostaggio, incenerimento, discarica).', theme: 'ambiente', topics: ['Clima e ambiente', 'Rifiuti'],
    defaults: { MEASURE: 'MUNICIPAL', UNIT_MEASURE: 'KG_PS' },
    unitFor: { MUNICIPAL: 'KG_PS', HOUSEHOLD: 'KG_PS', RECYCLING: 'PT_WST_TR', COMPOST: 'PT_WST_TR', LANDFILL: 'PT_WST_TR', INCINERATION: 'PT_WST_TR', INCINERATION_WITH: 'PT_WST_TR', INCINERATION_WITHOUT: 'PT_WST_TR' } },
  { alias: 'EWASTE', ref: 'OECD.ENV.EPI,DSD_EWASTE@DF_EWASTE,1.0', it: 'Rifiuti elettronici', descr: 'Apparecchi elettrici ed elettronici: immessi sul mercato, rifiuti prodotti, raccolti, riciclati.', theme: 'ambiente', topics: ['Clima e ambiente', 'Rifiuti'],
    defaults: { PRODUCT_CATEGORIES: 'EE6', UNIT_MEASURE: 'KG_PS', MEASURE: 'GEN' } },
  // ---- Economia e società ----
  { alias: 'WAGES', ref: 'OECD.ELS.SAE,DSD_EARNINGS@AV_AN_WAGE,1.0', it: 'Salario medio annuo', descr: 'Salario medio annuo per dipendente a tempo pieno.', theme: 'economia', topics: ['Economia e sviluppo', 'Salari'],
    defaults: { UNIT_MEASURE: 'USD_PPP', PRICE_BASE: 'Q' } },
  { alias: 'WAGE_GAP', ref: 'OECD.ELS.SAE,DSD_EARNINGS@GENDER_WAGE_GAP,1.1', it: 'Divario salariale tra uomini e donne', descr: 'Differenza tra salario mediano maschile e femminile, in % del salario maschile.', theme: 'economia', topics: ['Disuguaglianze', 'Genere', 'Salari'],
    defaults: { AGGREGATION_OPERATION: 'MEDIAN' } },
  { alias: 'LFS', ref: 'OECD.ELS.SAE,DSD_LFS@DF_LFS_INDIC,1.1', it: 'Occupazione e disoccupazione per età e sesso', descr: 'Tassi di occupazione, di attività e di disoccupazione (rilevazioni sulle forze di lavoro).', theme: 'economia', topics: ['Economia e sviluppo', 'Lavoro', 'Disoccupazione'],
    defaults: { MEASURE: 'UNE_RATE', UNIT_MEASURE: 'PT_LF_SUB', SEX: '_T', AGE: 'Y15T64', LABOUR_FORCE_STATUS: 'UNE' },
    unitFor: { UNE_RATE: 'PT_LF_SUB', EMP_RATIO: 'PT_POP_SUB', LF_RATE: 'PT_POP_SUB' } },
  { alias: 'GDP_PC', ref: 'OECD.SDD.NAD,DSD_NAMAIN10@DF_TABLE1_EXPENDITURE_HCPC,2.0', it: 'PIL e consumi pro capite (dollari PPA)', descr: 'PIL e consumi pro capite in dollari USA a parità di potere d’acquisto correnti.', theme: 'economia', topics: ['Economia e sviluppo', 'PIL'],
    defaults: { SECTOR: 'S1', TRANSACTION: 'B1GQ_POP', EXPENDITURE: '_Z' } },
  { alias: 'IDD', ref: 'OECD.WISE.INE,DSD_WISE_IDD@DF_IDD,1.0', it: 'Distribuzione del reddito e povertà', descr: 'Disuguaglianza dei redditi (Gini, rapporti tra decili) e povertà relativa.', theme: 'economia', topics: ['Disuguaglianze', 'Povertà', 'Reddito'],
    defaults: { MEASURE: 'INC_DISP_GINI', STATISTICAL_OPERATION: '_Z', UNIT_MEASURE: '0_TO_1', AGE: '_T', METHODOLOGY: 'METH2012', DEFINITION: 'D_CUR', POVERTY_LINE: '_Z' } },
  { alias: 'HOUSE', ref: 'OECD.ECO.MPD,DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES,1.0', it: 'Prezzi delle abitazioni', descr: 'Indici dei prezzi delle abitazioni e degli affitti, rapporto prezzo/reddito.', theme: 'economia', topics: ['Economia e sviluppo', 'Abitazioni'],
    defaults: { FREQ: 'A', MEASURE: 'HPI_YDH', UNIT_MEASURE: 'IX' } },
  { alias: 'LIFE_EXP', ref: 'OECD.ELS.HD,DSD_HEALTH_STAT@DF_LE,1.1', it: 'Speranza di vita (statistiche sanitarie OCSE)', descr: 'Speranza di vita alla nascita e a 40, 60, 65 e 80 anni, per sesso.', theme: 'salute', topics: ['Salute', 'Speranza di vita'],
    defaults: { MEASURE: 'LFEXP', AGE: 'Y0', SEX: '_T' } },
  // ---- Regioni OCSE (TL2 = grandi regioni, TL3 = piccole regioni/Cantoni) ----
  { alias: 'REG_DENS', ref: 'OECD.CFE.EDS,DSD_REG_DEMO@DF_DENSITY,2.4', it: 'Regioni: popolazione e densità', descr: 'Popolazione e densità delle regioni OCSE (in Svizzera: grandi regioni e Cantoni).', theme: 'regioni', topics: ['Regioni', 'Popolazione e demografia'], regional: true,
    defaults: { MEASURE: 'POP', UNIT_MEASURE: 'PS_KM2', AGE: '_T', SEX: '_T' } },
  { alias: 'REG_GDP', ref: 'OECD.CFE.EDS,DSD_REG_ECO@DF_GDP,2.4', it: 'Regioni: PIL', descr: 'Prodotto interno lordo delle regioni OCSE, totale e pro capite.', theme: 'regioni', topics: ['Regioni', 'Economia e sviluppo', 'PIL'], regional: true,
    defaults: { MEASURE: 'GDP', PRICES: 'V', UNIT_MEASURE: 'USD_PPP_PS' } },
  { alias: 'REG_LAB', ref: 'OECD.CFE.EDS,DSD_REG_LAB@DF_RATES,2.4', it: 'Regioni: occupazione e disoccupazione', descr: 'Tassi di attività, di occupazione e di disoccupazione delle regioni OCSE.', theme: 'regioni', topics: ['Regioni', 'Lavoro', 'Disoccupazione'], regional: true,
    defaults: { MEASURE: 'UNE_RATE', AGE: 'Y15T64', SEX: '_T', UNIT_MEASURE: 'PT_LF_SUB' },
    unitFor: { UNE_RATE: 'PT_LF_SUB', EMP_RATIO: 'PT_POP_SUB', LF_RATE: 'PT_POP_SUB', EMP_RATIO_SEXDIF: 'PD', UNE_RATE_SEXDIF: 'PD', LF_RATE_SEXDIF: 'PD' } },
  { alias: 'REG_EDU', ref: 'OECD.CFE.EDS,DSD_REG_EDU@DF_ATTAIN,2.5', it: 'Regioni: livello di formazione', descr: 'Quota della popolazione adulta per livello di formazione, nelle regioni OCSE.', theme: 'regioni', topics: ['Regioni', 'Istruzione'], regional: true,
    defaults: { AGE: 'Y25T64', SEX: '_T', EDUCATION_LEV: 'ISCED11_5T8', STATISTICAL_OPERATION: 'MEAN' } },
  { alias: 'REG_SOC', ref: 'OECD.CFE.EDS,DSD_REG_SOC@DF_VEH,2.4', it: 'Regioni: veicoli, Internet, abitazioni, sicurezza', descr: 'Indicatori sociali delle regioni OCSE: parco veicoli, accesso a Internet, stanze per abitante, omicidi, affluenza alle urne.', theme: 'regioni', topics: ['Regioni', 'Trasporti e mobilità', 'Società'], regional: true,
    defaults: { MEASURE: 'VEH_STOCK_TOTAL', AGE: '_Z', SEX: '_Z', UNIT_MEASURE: '10P3HB' },
    unitFor: { VEH_STOCK_TOTAL: '10P3HB', VEH_NEW_TOTAL: '10P3HB', VEH_STOCK_ELECTRIC: 'UT', VEH_NEW_ELECTRIC: 'UT', VEH_STOCK_HYBRID: 'UT', VEH_NEW_HYBRID: 'UT', BB_ACC: 'PT_HH', ROOMS: 'RO_PS', HOMIC: 'CS_10P5PS', VEH_THEFT: 'CS_10P5PS', VOTERS_RATE: 'PT_POP_SUB', HOUSE_COST: 'PT_B6N_S14', MORT_ICDV_CRUDE_RATIO: 'CS_10P5PS' } },
  { alias: 'REG_GHG', ref: 'OECD.CFE.EDS,DSD_REG_CLIM@DF_GHG,2.4', it: 'Regioni: emissioni di gas serra', descr: 'Emissioni di gas serra delle regioni OCSE (stime), totali e per abitante.', theme: 'regioni', topics: ['Regioni', 'Clima e ambiente', 'Emissioni'], regional: true,
    defaults: { MEASURE: 'GHG_REG_TOTAL', UNIT_MEASURE: 'T_CO2E_PS' } },
  { alias: 'REG_TEMP', ref: 'OECD.CFE.EDS,DSD_REG_CLIM@DF_AIR_TEMP,2.5', it: 'Regioni: temperatura dell’aria e giorni caldi', descr: 'Temperatura media, giorni caldi, notti tropicali e giorni di gelo nelle regioni OCSE.', theme: 'regioni', topics: ['Regioni', 'Clima e ambiente'], regional: true,
    defaults: {} },
];

/** Nomi italiani delle dimensioni SDMX più comuni. */
export const DIM_IT: Record<string, string> = {
  MEASURE: 'Misura', UNIT_MEASURE: 'Unità', SEX: 'Sesso', AGE: 'Età', EDUCATION_LEV: 'Livello scolastico', INST_TYPE_EDU: 'Tipo di istituto',
  EXP_SOURCE: 'Fonte del finanziamento', EXP_DESTINATION: 'Destinazione della spesa', EXPENDITURE_TYPE: 'Tipo di spesa', PRICE_BASE: 'Prezzi',
  EDUCATION_TYPE: 'Tipo di formazione', ATTAINMENT_LEV: 'Titolo di studio', STATISTICAL_OPERATION: 'Statistica', EDU_STATUS: 'Situazione formativa',
  LABOUR_FORCE_STATUS: 'Situazione lavorativa', SUBJ_TYPE: 'Curricolo', POLLUTANT: 'Gas', PRODUCT_CATEGORIES: 'Categoria di prodotti',
  AGGREGATION_OPERATION: 'Statistica', SECTOR: 'Settore', TRANSACTION: 'Grandezza', EXPENDITURE: 'Spesa', METHODOLOGY: 'Metodologia',
  DEFINITION: 'Definizione', POVERTY_LINE: 'Soglia di povertà', FREQ: 'Frequenza', PRICES: 'Prezzi', TERRITORIAL_TYPE: 'Tipo di territorio',
};

/** Etichette italiane per codici frequenti. */
export const CODE_IT: Record<string, string> = {
  _T: 'Totale', _Z: 'Non applicabile', F: 'Donne', M: 'Uomini', A: 'Annuale',
};
