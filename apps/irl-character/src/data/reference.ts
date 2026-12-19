/** Published figures used for "you vs the world". Every number here carries its source. */

/** Mean adult height for people born in 1996 (NCD-RisC, via Our World in Data). */
export const WORLD_HEIGHT = { male: 171, female: 159 };
/** Within-population spread of adult height. An assumption, not from the source above. */
export const HEIGHT_SD = { male: 7, female: 6.5 };

/** OECD average, adults aged 25-64. Share whose highest level is at least the given level (about). */
export const OECD_AT_LEAST = {
  upperSecondary: 82, // 18% had not finished upper secondary (Education at a Glance 2025)
  tertiary: 41, // Education at a Glance 2024
  bachelor: 36, // 20% bachelor's + 15% master's (EAG 2025) + about 1% doctorate
  master: 16, // 15% master's + about 1% doctorate
  doctorate: 1, // about 1%
};
export const OECD_NO_UPPER_SECONDARY = 18;

/** Eurostat Adult Education Survey 2022, EU, ages 25-64. */
export const EU_NO_FOREIGN_LANGUAGE = 25.3;
export const EU_THREE_PLUS_TOP = [
  { country: 'Slovenia', pct: 56.3 },
  { country: 'Luxembourg', pct: 54.1 },
];

/** RunRepeat, worldwide marathon results (2019 data). */
export const MARATHON_AVERAGE = { all: 4 * 3600 + 32 * 60 + 49, male: 4 * 3600 + 21 * 60 + 3 };

/** Fat-free mass index range for adults with a normal BMI (Kyle et al., 2003). */
export const FFMI_NORMAL_RANGE = { male: [16.7, 19.8], female: [14.6, 16.8] } as const;

export const SOURCES = [
  { label: 'NCD Risk Factor Collaboration: adult height, via Our World in Data', url: 'https://ourworldindata.org/human-height' },
  {
    label: 'OECD, Education at a Glance 2025: to what level have adults studied?',
    url: 'https://www.oecd.org/en/publications/education-at-a-glance-2025_1c0d9c79-en/full-report/to-what-level-have-adults-studied_c1d483b0.html',
  },
  {
    label: 'OECD, Education at a Glance 2024: to what level have adults studied?',
    url: 'https://www.oecd.org/en/publications/education-at-a-glance-2024_c00cad36-en/full-report/to-what-level-have-adults-studied_514be7b8.html',
  },
  { label: 'Eurostat: foreign language skills statistics (2022 survey)', url: 'https://ec.europa.eu/eurostat/statistics-explained/index.php/Foreign_language_skills_statistics' },
  { label: 'RunRepeat: marathon performance across nations (2019 data)', url: 'https://runrepeat.com/research-marathon-performance-across-nations' },
  { label: 'Schutz, Kyle and Pichard (2002): fat-free mass index percentiles', url: 'https://pubmed.ncbi.nlm.nih.gov/12080449' },
];
