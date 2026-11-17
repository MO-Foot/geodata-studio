// Generato da scripts/dump_geoadmin.mjs (elenco ufficiale WMTS di geo.admin.ch, 17.11.2026). Non modificare a mano.
export interface GeoAdminLayer { id: string; title: string; ext: 'png' | 'jpeg'; times: string[]; owner?: string }
export interface GeoAdminGroup { label: string; layers: GeoAdminLayer[] }

export const BASEMAPS: (GeoAdminLayer & { key: string })[] = [
 {
  "id": "ch.swisstopo.pixelkarte-farbe",
  "title": "Carta nazionale (colori)",
  "ext": "jpeg",
  "times": [],
  "owner": "",
  "key": "carta"
 },
 {
  "id": "ch.swisstopo.pixelkarte-grau",
  "title": "Carta nazionale (grigio)",
  "ext": "jpeg",
  "times": [],
  "owner": "",
  "key": "grigio"
 },
 {
  "id": "ch.swisstopo.leichte-basiskarte_reliefschattierung",
  "title": "Rilievo",
  "ext": "png",
  "times": [],
  "owner": "Ufficio federale di topografia swisstopo",
  "key": "rilievo"
 },
 {
  "id": "ch.swisstopo.swissimage",
  "title": "Foto aerea (SWISSIMAGE)",
  "ext": "jpeg",
  "times": [],
  "owner": "",
  "key": "foto"
 }
];

export const GROUPS: GeoAdminGroup[] = [
 {
  "label": "Popolazione e insediamento",
  "layers": [
   {
    "id": "ch.bfs.volkszaehlung-bevoelkerungsstatistik_einwohner",
    "title": "Popolazione (abitanti)",
    "ext": "png",
    "times": [
     "2025",
     "2024",
     "2023",
     "2022",
     "2021",
     "2020",
     "2019",
     "2018",
     "2017",
     "2016",
     "2015",
     "2014",
     "2013",
     "2012",
     "2011",
     "2010",
     "2000",
     "1990"
    ],
    "owner": "Ufficio federale di statistica UST"
   },
   {
    "id": "ch.are.siedlung",
    "title": "Insediamento",
    "ext": "png",
    "times": [
     "2025",
     "2024",
     "2023",
     "2022",
     "2021",
     "2020",
     "2019",
     "2010",
     "2000",
     "1990",
     "1980",
     "1970",
     "1960",
     "1945",
     "1919"
    ],
    "owner": "Ufficio federale dello sviluppo territoriale ARE"
   },
   {
    "id": "ch.are.bauzonen",
    "title": "Zone edificabili Svizzera (armon.)",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dello sviluppo territoriale ARE, cantoni"
   },
   {
    "id": "ch.are.agglomerationsverkehr",
    "title": "Città e agglomerati CaCO",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dello sviluppo territoriale ARE"
   },
   {
    "id": "ch.bfs.generalisierte-grenzen_agglomerationen_g1",
    "title": "Confini amministrativi G1, agglomerati",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di statistica UST"
   },
   {
    "id": "ch.are.landschaftstypen",
    "title": "Tipologia dei paesaggi svizzeri",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dello sviluppo territoriale ARE"
   },
   {
    "id": "ch.bfs.landschaftswandel",
    "title": "Evoluzione del paesaggio",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di statistica UST"
   }
  ]
 },
 {
  "label": "Uso del suolo",
  "layers": [
   {
    "id": "ch.bfs.arealstatistik",
    "title": "Statistica della superficie standard",
    "ext": "png",
    "times": [
     "2024",
     "2023",
     "2022",
     "2021",
     "2020",
     "2019",
     "2018",
     "2017",
     "2016",
     "2015",
     "2014",
     "2013",
     "2012",
     "2011",
     "2010",
     "2009",
     "2008",
     "2007",
     "2006",
     "2005"
    ],
    "owner": "Ufficio federale di statistica UST"
   },
   {
    "id": "ch.bfs.arealstatistik-bodenbedeckung",
    "title": "Statistica della superficie copertura",
    "ext": "png",
    "times": [
     "2024",
     "2023",
     "2022",
     "2021",
     "2020",
     "2019",
     "2018",
     "2017",
     "2016",
     "2015",
     "2014",
     "2013",
     "2012",
     "2011",
     "2010",
     "2009",
     "2008",
     "2007",
     "2006",
     "2005"
    ],
    "owner": "Ufficio federale di statistica UST"
   },
   {
    "id": "ch.swisstopo.swisstlm3d-wald",
    "title": "Foresta swissTLM3D",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   }
  ]
 },
 {
  "label": "Clima",
  "layers": [
   {
    "id": "ch.meteoschweiz.klimanormwerte-temperatur_aktuelle_periode",
    "title": "Temperatura 1991-2020 (valori climatici normali)",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di meteorologia e climatologia MeteoSvizzera"
   },
   {
    "id": "ch.meteoschweiz.klimanormwerte-niederschlag_aktuelle_periode",
    "title": "Precipitazione 1991-2020 (valori climatici normali)",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di meteorologia e climatologia MeteoSvizzera"
   },
   {
    "id": "ch.meteoschweiz.klimanormwerte-sonnenscheindauer_aktuelle_periode",
    "title": "Soleggiamento 1991-2020 (valori climatici normali)",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di meteorologia e climatologia MeteoSvizzera"
   },
   {
    "id": "ch.meteoschweiz.klimanormwerte-temperatur_1961_1990",
    "title": "Temperatura 1961-1990 (valori climatici normali)",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di meteorologia e climatologia MeteoSvizzera"
   },
   {
    "id": "ch.bafu.wald-vegetationshoehenstufen_1975",
    "title": "Fasce altitudinali 1975",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.wald-vegetationshoehenstufen_2085_trocken",
    "title": "Fasce altitudinali 2085 secco",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.wald-obere_waldgrenze",
    "title": "Limite superiore della foresta",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.wald-foehnhaeufigkeit_jahr",
    "title": "Frequenza del favonio",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   }
  ]
 },
 {
  "label": "Ghiacciai e rilievo",
  "layers": [
   {
    "id": "ch.swisstopo.geologie-gletscherausdehnung",
    "title": "Estensione dei ghiacciai",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   },
   {
    "id": "ch.swisstopo.geologie-gletschermaechtigkeit",
    "title": "Spessore dei ghiacciai",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   },
   {
    "id": "ch.swisstopo.geologie-eiszeit-lgm-raster",
    "title": "Ultimo mass. glaciale (carta) 500",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   },
   {
    "id": "ch.swisstopo.hangneigung-ueber_30",
    "title": "Classi pendenza maggiori 30°",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   },
   {
    "id": "ch.swisstopo.geologie-geomorphologie",
    "title": "Geomorfologia, visione d'insieme",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo, Atlante della Svizzera"
   }
  ]
 },
 {
  "label": "Acqua",
  "layers": [
   {
    "id": "ch.swisstopo.swisstlm3d-gewaessernetz",
    "title": "Idrografia swissTLM3D",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   },
   {
    "id": "ch.bafu.vec25-seen",
    "title": "Laghi",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.hydrologischer-atlas_flussgebiete",
    "title": "Bacino fluviale",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.wasser-teileinzugsgebiete_40",
    "title": "Bacini imbriferi 40 km²",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.gewaesserschutz-badewasserqualitaet",
    "title": "Acque balneabili (qualità)",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   }
  ]
 },
 {
  "label": "Pericoli naturali",
  "layers": [
   {
    "id": "ch.bafu.gefahren-gefaehrdungszonen",
    "title": "Zone sismiche SIA 261",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.gefahren-historische_erdbeben",
    "title": "Terremoti storici",
    "ext": "png",
    "times": [],
    "owner": "Servizio Sismico Svizzero SED"
   },
   {
    "id": "ch.bafu.silvaprotect-lawinen",
    "title": "Valanghe (SilvaProtect-CH)",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.silvaprotect-sturz",
    "title": "Crolli (SilvaProtect-CH)",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.silvaprotect-murgang",
    "title": "Colata detritica (SilvaProtect-CH)",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.silvaprotect-uebersarung",
    "title": "Alluvionamento da sedimento (SilvaProtect-CH)",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.meteoschweiz.hagelgefaehrdung-korngroesse_50_jahre",
    "title": "Pericolo grandine (dimensione), 50 anni",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di meteorologia e climatologia MeteoSvizzera"
   },
   {
    "id": "ch.bafu.gefaehrdungskarte-oberflaechenabfluss",
    "title": "Carta del ruscellamento superficiale",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   }
  ]
 },
 {
  "label": "Natura e paesaggio protetti",
  "layers": [
   {
    "id": "ch.bafu.schutzgebiete-paerke_nationaler_bedeutung",
    "title": "Parchi svizzeri (Zone)",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM, cantoni"
   },
   {
    "id": "ch.bafu.schutzgebiete-schweizerischer_nationalpark",
    "title": "Parco Nazionale Svizzero",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.unesco-weltnaturerbe",
    "title": "UNESCO Patrimonio mond. naturali",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bak.schutzgebiete-unesco_weltkulturerbe",
    "title": "UNESCO siti culturali",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale della cultura UFC"
   },
   {
    "id": "ch.bafu.bundesinventare-bln",
    "title": "IFP",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.bundesinventare-moorlandschaften",
    "title": "Zone palustri",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.bundesinventare-auen",
    "title": "Zone golenali",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.schutzgebiete-biosphaerenreservate",
    "title": "Riserve di biosfera",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.schutzgebiete-ramsar",
    "title": "Ramsar",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.biogeographische_regionen",
    "title": "Regioni biogeografiche",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   }
  ]
 },
 {
  "label": "Trasporti e mobilità",
  "layers": [
   {
    "id": "ch.swisstopo.vec200-transportation-strassennetz",
    "title": "Rete stradale swissTLMRegio",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   },
   {
    "id": "ch.swisstopo.vec200-transportation-oeffentliche-verkehr",
    "title": "Trasporti pubblici swissTLMRegio",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   },
   {
    "id": "ch.swisstopo.swisstlm3d-eisenbahnnetz",
    "title": "Linee ferroviarie swissTLM3D",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   },
   {
    "id": "ch.bav.haltestellen-oev",
    "title": "Stazioni tp",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dei trasporti UFT"
   },
   {
    "id": "ch.are.belastung-personenverkehr-bahn",
    "title": "Traffico viaggiatori ferrovia",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dello sviluppo territoriale ARE"
   },
   {
    "id": "ch.are.belastung-personenverkehr-strasse",
    "title": "Traffico viagg./merci strada",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dello sviluppo territoriale ARE"
   },
   {
    "id": "ch.are.gueteklassen_oev",
    "title": "Classi di collegamento dei TP ARE",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dello sviluppo territoriale ARE"
   },
   {
    "id": "ch.are.erreichbarkeit-oev",
    "title": "Accessibilità con TP",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dello sviluppo territoriale ARE"
   }
  ]
 },
 {
  "label": "Energia",
  "layers": [
   {
    "id": "ch.bfe.statistik-wasserkraftanlagen",
    "title": "Statistica idroelettricitá",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'energia UFE"
   },
   {
    "id": "ch.bfe.kernkraftwerke",
    "title": "Centrali nucleari",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'energia UFE"
   },
   {
    "id": "ch.bfe.windenergieanlagen",
    "title": "Impianti eolici",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'energia UFE"
   },
   {
    "id": "ch.bfe.solarenergie-eignung-daecher",
    "title": "Solare: idoneità dei tetti",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'energia UFE"
   },
   {
    "id": "ch.meteoschweiz.klimanormwerte-globalstrahlung_aktuelle_periode",
    "title": "Radiazione globale 2004-2020 (valori climatici normali)",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di meteorologia e climatologia MeteoSvizzera"
   }
  ]
 },
 {
  "label": "Ambiente",
  "layers": [
   {
    "id": "ch.bafu.luftreinhaltung-feinstaub_pm10",
    "title": "Polveri fini PM10",
    "ext": "png",
    "times": [
     "2025",
     "2024",
     "2023",
     "2022",
     "2021",
     "2020",
     "2019",
     "2018",
     "2017",
     "2016",
     "2015",
     "2014",
     "2013",
     "2012",
     "2011",
     "2010",
     "2009",
     "2008",
     "2007",
     "2006"
    ],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.luftreinhaltung-stickstoffdioxid",
    "title": "Diossido di azoto NO₂",
    "ext": "png",
    "times": [
     "2025",
     "2024",
     "2023",
     "2022",
     "2021",
     "2020",
     "2019",
     "2018",
     "2017",
     "2016",
     "2015",
     "2014",
     "2013",
     "2012",
     "2011",
     "2010",
     "2009",
     "2008",
     "2007",
     "2006"
    ],
    "owner": "Ufficio federale dell'ambiente UFAM"
   },
   {
    "id": "ch.bafu.laerm-strassenlaerm_tag",
    "title": "Rumore stradale di giorno",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale dell'ambiente UFAM"
   }
  ]
 },
 {
  "label": "Geologia",
  "layers": [
   {
    "id": "ch.swisstopo.geologie-geologische_karte",
    "title": "Geologia 500",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   },
   {
    "id": "ch.swisstopo.geologie-tektonische_karte",
    "title": "Tettonica 500",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   },
   {
    "id": "ch.swisstopo.geologie-geotechnik-gk500-lithologie_hauptgruppen",
    "title": "Litologia 500",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo, Gruppo georisorse svizzere"
   }
  ]
 },
 {
  "label": "Confini",
  "layers": [
   {
    "id": "ch.swisstopo.swissboundaries3d-kanton-flaeche.fill",
    "title": "Frontiere cantonali",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   },
   {
    "id": "ch.swisstopo.swissboundaries3d-bezirk-flaeche.fill",
    "title": "Limiti di distretto",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   },
   {
    "id": "ch.swisstopo.swissboundaries3d-gemeinde-flaeche.fill",
    "title": "Limiti comunali",
    "ext": "png",
    "times": [
     "2026",
     "2025",
     "2024",
     "2023",
     "2022",
     "2021",
     "2020",
     "2019",
     "2018",
     "2017",
     "2016",
     "2015",
     "2014",
     "2013",
     "2012",
     "2011",
     "2010",
     "2009",
     "2008",
     "2007"
    ],
    "owner": "Ufficio federale di topografia swisstopo"
   },
   {
    "id": "ch.swisstopo.hoheitsgrenze-landesvermessung",
    "title": "Frontiera sovrana della Svizzera (frontiera nazionale)",
    "ext": "png",
    "times": [],
    "owner": "Ufficio federale di topografia swisstopo"
   }
  ]
 }
];
