/**
 * Dizionario italiano → inglese per interrogare cataloghi pubblicati in inglese.
 * Serve SOLO ad ampliare la query: i risultati provengono sempre dal catalogo reale della fonte.
 *
 * it: radici italiane (confronto per prefisso, senza accenti)
 * en: traduzioni dirette (peso pieno)
 * related: concetti affini (peso ridotto), per proporre indicatori pertinenti al tema
 */
export interface DictEntry {
  it: string[];
  en: string[];
  related?: string[];
}

export const DICTIONARY: DictEntry[] = [
  // Popolazione e demografia
  { it: ['popolazion', 'abitant', 'demograf'], en: ['population'], related: ['fertility', 'life expectancy', 'birth rate', 'death rate', 'age dependency'] },
  { it: ['crescit', 'aument', 'incremento'], en: ['growth'] },
  { it: ['densit'], en: ['density'] },
  { it: ['urban', 'citt', 'urbanizzaz'], en: ['urban'], related: ['urban agglomerations', 'slums'] },
  { it: ['rural', 'campagn'], en: ['rural'] },
  { it: ['fertilit', 'fecondit', 'figli'], en: ['fertility'] },
  { it: ['natalit', 'nascit', 'nati'], en: ['birth'] },
  { it: ['mortalit', 'mort', 'decess'], en: ['mortality', 'death'] },
  { it: ['infantil', 'bambin', 'neonat'], en: ['infant', 'child', 'under-5', 'neonatal'] },
  { it: ['speranz', 'aspettativ', 'longevit'], en: ['life expectancy'] },
  { it: ['vita'], en: ['life'] },
  { it: ['eta', 'anzian', 'vecchi', 'invecchiam'], en: ['ages', 'age', 'aged 65'], related: ['age dependency'] },
  { it: ['giovan', 'ragazz'], en: ['youth', 'ages 15-24', 'ages 0-14'] },
  { it: ['donn', 'femmin'], en: ['female', 'women'] },
  { it: ['uomin', 'maschi'], en: ['male', 'men'] },
  { it: ['dipendenz'], en: ['dependency'] },
  { it: ['migra', 'emigra', 'immigra'], en: ['migration', 'migrant', 'migrants'], related: ['refugee', 'remittances'] },
  { it: ['stranier', 'ester'], en: ['foreign', 'international migrant', 'straniera', 'stranieri', 'estero'], related: ['migration'] },
  { it: ['svizzer', 'elvetic', 'canton', 'comun'], en: ['switzerland', 'swiss', 'svizzera', 'cantoni', 'comuni'] },
  { it: ['rifugiat', 'profug', 'asilo'], en: ['refugee', 'refugees', 'asylum'] },
  { it: ['rimess'], en: ['remittances'] },

  // Economia e sviluppo
  { it: ['pil', 'prodotto interno'], en: ['gdp'] },
  { it: ['rnl', 'reddito nazional'], en: ['gni'] },
  { it: ['pro capite', 'capite', 'per abitante'], en: ['per capita'] },
  { it: ['reddit'], en: ['income'] },
  { it: ['economi'], en: ['gdp', 'economic'], related: ['gni', 'growth'] },
  { it: ['ricchezz'], en: ['wealth', 'gdp per capita', 'gni per capita'] },
  { it: ['povert', 'pover'], en: ['poverty'], related: ['poverty headcount', 'income share'] },
  { it: ['disuguaglian', 'ineguaglian', 'gini'], en: ['gini', 'inequality'], related: ['income share'] },
  { it: ['sviluppo'], en: ['development'], related: ['human capital'] },
  { it: ['inflazion', 'prezz'], en: ['inflation', 'consumer prices', 'price'] },
  { it: ['debit'], en: ['debt'] },
  { it: ['investiment'], en: ['investment', 'capital formation'] },
  { it: ['disoccupaz'], en: ['unemployment'] },
  { it: ['occupaz', 'lavor', 'impieg', 'occupat'], en: ['employment', 'labor force', 'employed'] },
  { it: ['aiut', 'cooperazion'], en: ['aid', 'official development assistance', 'oda'] },
  { it: ['turism'], en: ['tourism', 'tourist', 'arrivals'] },

  // Settori
  { it: ['agricol', 'agricoltur', 'coltiv'], en: ['agriculture', 'agricultural', 'crop', 'cereal'], related: ['arable land', 'fertilizer'] },
  { it: ['cereal', 'grano', 'frument', 'mais', 'riso'], en: ['cereal'] },
  { it: ['allevam', 'bestiam'], en: ['livestock'] },
  { it: ['industri', 'manifattur'], en: ['industry', 'manufacturing'] },
  { it: ['serviz', 'terziari'], en: ['services'] },
  { it: ['settor'], en: ['sector'] },
  { it: ['valore aggiunt'], en: ['value added'] },

  // Commercio
  { it: ['commerci', 'scamb'], en: ['trade'] },
  { it: ['esportaz', 'export'], en: ['exports'] },
  { it: ['importaz', 'import'], en: ['imports'] },
  { it: ['merc', 'bene', 'beni'], en: ['merchandise', 'goods'] },

  // Energia e risorse
  { it: ['energi'], en: ['energy'], related: ['electricity', 'renewable', 'fossil fuel'] },
  { it: ['elettric', 'corrent'], en: ['electricity', 'electric'] },
  { it: ['rinnovabil'], en: ['renewable'] },
  { it: ['fossil', 'carbon', 'petroli', 'gas', 'combustibil'], en: ['fossil fuel', 'coal', 'oil', 'natural gas'] },
  { it: ['nuclear'], en: ['nuclear'] },
  { it: ['risors', 'rendit natural'], en: ['natural resources', 'rents'] },
  { it: ['acqu', 'idric'], en: ['water'], related: ['freshwater', 'drinking water', 'sanitation'] },
  { it: ['dolce'], en: ['freshwater'] },
  { it: ['minera', 'miner'], en: ['mineral', 'ores', 'metals'] },

  // Clima e ambiente
  { it: ['co2', 'anidride carbon', 'emission', 'emiss'], en: ['co2', 'emissions'], related: ['greenhouse gas', 'methane'] },
  { it: ['gas serr', 'serra'], en: ['greenhouse gas'] },
  { it: ['metan'], en: ['methane'] },
  { it: ['clim'], en: ['climate'], related: ['emissions', 'temperature', 'precipitation'] },
  { it: ['ambient'], en: ['environment'], related: ['emissions', 'forest', 'protected areas'] },
  { it: ['forest', 'bosc', 'deforestaz'], en: ['forest'] },
  { it: ['inquinam', 'smog', 'pm2'], en: ['pollution', 'pm2.5'] },
  { it: ['protett', 'parch', 'riserv'], en: ['protected areas', 'protected'] },
  { it: ['precipitaz', 'piogg'], en: ['precipitation'] },
  { it: ['temperatur'], en: ['temperature'] },
  { it: ['terr', 'suol', 'superfic'], en: ['land', 'area'] },
  { it: ['arabil', 'semina'], en: ['arable'] },
  { it: ['biodivers', 'specie', 'minacciat'], en: ['species', 'threatened', 'biodiversity'] },

  // Istruzione
  { it: ['istruzion', 'scuol', 'educazion', 'formazion'], en: ['education', 'school', 'enrollment'], related: ['literacy', 'primary', 'secondary', 'tertiary'] },
  { it: ['alfabetizz', 'analfabet'], en: ['literacy'] },
  { it: ['iscrizion', 'iscritt', 'scolarizz'], en: ['enrollment', 'enrolment'] },
  { it: ['primari', 'elementar'], en: ['primary'] },
  { it: ['secondari', 'media', 'medie'], en: ['secondary'] },
  { it: ['universit', 'terziari'], en: ['tertiary'] },
  { it: ['insegnant', 'docent'], en: ['teachers', 'pupil-teacher'] },

  // Salute e qualità della vita
  { it: ['salut', 'sanit'], en: ['health'], related: ['life expectancy', 'mortality', 'physicians', 'hospital beds'] },
  { it: ['medic'], en: ['physicians'] },
  { it: ['ospedal', 'letti'], en: ['hospital beds'] },
  { it: ['vaccin', 'immunizz'], en: ['immunization'] },
  { it: ['malnutriz', 'denutriz', 'fame', 'sottonutriz'], en: ['undernourishment', 'malnutrition', 'stunting', 'wasting'] },
  { it: ['igien', 'serviz igien', 'fognatur'], en: ['sanitation'] },
  { it: ['potabil'], en: ['drinking water'] },
  { it: ['hiv', 'aids'], en: ['hiv'] },
  { it: ['tubercol'], en: ['tuberculosis'] },
  { it: ['malari'], en: ['malaria'] },
  { it: ['spes', 'spesa'], en: ['expenditure'] },

  // Trasporti, territorio, tecnologia
  { it: ['trasport', 'mobilit'], en: ['transport', 'air transport', 'rail'], related: ['roads', 'passengers'] },
  { it: ['ferrovi', 'treni', 'treno'], en: ['rail', 'railways'] },
  { it: ['aere', 'voli', 'aviaz'], en: ['air transport', 'air'] },
  { it: ['passegger'], en: ['passengers'] },
  { it: ['merci'], en: ['freight'] },
  { it: ['strad'], en: ['roads', 'road'] },
  { it: ['internet', 'rete', 'digital'], en: ['internet'] },
  { it: ['cellular', 'telefon', 'mobil'], en: ['mobile cellular', 'telephone'] },
  { it: ['ricerc'], en: ['research', 'r&d'] },
  { it: ['baraccopol', 'slum', 'favel'], en: ['slums'] },
  { it: ['sostenibil', 'agenda 2030', 'obiettiv'], en: ['sustainable', 'sdg'] },
  { it: ['tass', 'percentual', 'quot'], en: ['rate', '%', 'share'] },
  { it: ['total'], en: ['total'] },
  { it: ['spese militar', 'militar', 'armat'], en: ['military'] },

  // Libertà, istituzioni, apprendimento
  { it: ['liberta'], en: ['freedom'] },
  { it: ['stampa', 'giornalis', 'media', 'informazion'], en: ['press', 'media', 'journalist'], related: ['voice and accountability'] },
  { it: ['corruzion'], en: ['corruption'] },
  { it: ['governo', 'istituzion', 'democrazi', 'governance'], en: ['government effectiveness', 'voice and accountability', 'rule of law', 'political stability'] },
  { it: ['pisa', 'ocse'], en: ['pisa'] },
  { it: ['performance ambiental', 'epi'], en: ['environmental performance'] },
  { it: ['matematic'], en: ['mathematics'] },
  { it: ['lettur', 'comprension'], en: ['reading'] },
  { it: ['scienz'], en: ['science'] },
  { it: ['competenz', 'apprendim', 'risultat'], en: ['learning', 'proficiency', 'mean performance'] },
];

/** Parole da ignorare: articoli, preposizioni e riferimenti geografici generici. */
export const STOPWORDS = new Set([
  'il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'uno', 'una', 'di', 'del', 'dello', 'della', 'dei', 'degli', 'delle',
  'a', 'al', 'allo', 'alla', 'ai', 'agli', 'alle', 'da', 'dal', 'dalla', 'dai', 'in', 'nel', 'nella', 'nei', 'nelle',
  'con', 'su', 'sul', 'sulla', 'per', 'tra', 'fra', 'e', 'ed', 'o', 'che', 'come', 'quanto', 'quanti', 'quante',
  'mondiale', 'mondiali', 'mondo', 'globale', 'globali', 'paese', 'paesi', 'nazione', 'nazioni', 'stato', 'stati',
  'dati', 'dato', 'statistica', 'statistiche', 'indicatore', 'indicatori', 'numero', 'valore', 'livello', 'andamento',
  'the', 'of', 'and', 'to', 'by', 'world', 'country', 'countries',
]);
