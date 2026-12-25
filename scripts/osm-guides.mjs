/**
 * What to import from OpenStreetMap. Guides are rough routes in real metres
 * from the map origin (east, south); the importer replaces them with the exact
 * line found in the data. `startOn` / `endOn` join a road to an earlier one.
 */
export const MAIN_ROADS = [
  {
    id: 'inonu', name: 'İsmet İnönü Bulvarı', width: 27, medianWidth: 3, lanes: 3,
    guide: [
      [-4607, -4395], [-4270, -4180], [-3840, -3800], [-3410, -3435], [-3075, -3185], [-2710, -2890], [-2260, -2510],
      [-2065, -2285], [-1890, -2178], [-1485, -2010], [-765, -1600], [-560, -1495], [-492, -1343], [-380, -1194],
      [-260, -975], [-126, -761], [30, -623], [790, 0], [870, 65], [955, 112], [1118, 129], [1600, -50],
      [1674, -100], [1781, -216], [1852, -345], [2228, -944], [2770, -1510], [3150, -1840], [3215, -1920], [3290, -2080],
      [3620, -2315], [4640, -3000], [4900, -3200],
    ],
  },
  {
    id: 'gmk', name: 'Gazi Mustafa Kemal Bulvarı', width: 27, medianWidth: 3, lanes: 3, endOn: 'inonu',
    guide: [
      [-6980, 4545], [-6425, 4000], [-6170, 3795], [-5575, 3323], [-3560, 1660], [-2872, 1130], [-2694, 1042], [-1192, 451],
      [-74, 15], [520, -205], [600, -235], [780, -370], [903, -520], [992, -704], [1062, -1000], [1232, -1975],
      [1320, -2462], [1418, -2607], [1690, -2805], [1930, -2904], [2440, -2938], [3565, -3005], [4094, -3031], [4400, -3085], [4700, -3090], [4760, -3110],
    ],
  },
  {
    id: 'menderes', name: 'Adnan Menderes Bulvarı', label: 'Sahil Yolu', width: 29, medianWidth: 4, lanes: 3, endOn: 'inonu',
    guide: [
      [-4840, 3285], [-4671, 3024], [-4550, 2830], [-4200, 2460], [-3990, 2250], [-3930, 2120], [-3830, 2030], [-3010, 1465],
      [-2090, 1025], [-1450, 823], [-931, 655], [-155, 500], [95, 487], [340, 480], [515, 440], [850, 260], [930, 140],
    ],
  },
  {
    id: 'cadde-34', name: '34. Cadde', width: 20, medianWidth: 2, lanes: 2, startOn: 'menderes', endOn: 'inonu',
    guide: [
      [-4172, 2360], [-4253, 2217], [-4425, 1880], [-4757, 1180], [-4809, 865], [-4980, 249], [-5047, -70], [-5071, -316],
      [-5082, -857], [-5490, -1430], [-5680, -1790], [-5830, -2100], [-5945, -2415], [-6105, -2910], [-6222, -3520],
      [-6190, -3630], [-6075, -3710], [-5560, -3715], [-5285, -3780], [-5110, -3843], [-4612, -4400],
    ],
  },
  {
    id: 'cadde-20', name: '20. Cadde', width: 18, medianWidth: 2, lanes: 2, startOn: 'gmk', endOn: 'inonu',
    guide: [
      [-800, 300], [-860, 215], [-1050, 40], [-1075, 5], [-1205, -415], [-1267, -535], [-1630, -860], [-1748, -990],
      [-2082, -1343], [-2563, -1738], [-3205, -2475], [-3420, -3300],
    ],
  },
  {
    id: 'inonu-bati', name: 'İsmet İnönü Bulvarı', width: 20, medianWidth: 2, lanes: 2, startOn: 'gmk', endOn: 'cadde-34',
    guide: [[-6900, 3240], [-6680, 3142], [-5933, 2775], [-5175, 2133], [-4784, 1973], [-4430, 1890]],
  },
  {
    id: 'cadde-16', name: '16. Cadde', width: 12, medianWidth: 0, lanes: 1, startOn: 'gmk', endOn: 'inonu',
    guide: [[-79, 5], [-153, -164], [-436, -681], [-583, -910], [-602, -956], [-851, -1314], [-889, -1500], [-880, -1640]],
  },
  {
    id: 'istiklal', name: 'İstiklal Caddesi', width: 13, medianWidth: 0, lanes: 1, startOn: 'gmk', endOn: 'inonu',
    guide: [
      [1058, -990], [1255, -987], [1390, -1008], [1650, -1090], [1826, -1155], [2020, -1255], [2230, -1483], [2559, -1699], [2830, -1900],
      [2985, -1986], [3120, -1920], [3180, -1900],
    ],
  },
  {
    id: 'silifke', name: 'Silifke Caddesi', width: 11, medianWidth: 0, lanes: 1, startOn: 'gmk', endOn: 'istiklal',
    guide: [
      [574, -211], [706, -248], [812, -275], [929, -288], [1246, -273], [1311, -305], [1336, -377], [1401, -577], [1433, -614],
      [1843, -939], [2108, -1071], [2151, -1106], [2322, -1389], [2400, -1590],
    ],
  },
  {
    id: 'kuvayi-milliye', name: 'Kuvayi Milliye Caddesi', width: 12, medianWidth: 0, lanes: 1, startOn: 'inonu',
    guide: [
      [2640, -1380], [2592, -1363], [2506, -1459], [2406, -1584], [2216, -1821], [2016, -2131], [1873, -2429], [1722, -2734], [1690, -2812],
      [1545, -3135], [1423, -3303], [1291, -3405], [899, -3815], [818, -3950], [762, -4025], [430, -4481],
    ],
  },
  {
    id: 'sakarya', name: 'Sakarya Caddesi', width: 9, medianWidth: 0, lanes: 1, startOn: 'inonu', endOn: 'istiklal',
    guide: [[2300, -1062], [2257, -1070], [2150, -1094], [2126, -1126], [2040, -1246], [2020, -1290]],
  },
];

/**
 * Not in OSM at this scale: the highway to Çukurova International Airport,
 * really about 40 km long. Points are game coordinates.
 */
export const EXTRA_ROADS = [
  {
    id: 'havalimani', startsAt: 'inonu', label: 'Çukurova Havalimanı Yolu', main: true, width: 27, medianWidth: 3, lanes: 3,
    points: [
      [1680, -1093], [1740, -1135], [1810, -1163], [1890, -1182], [1980, -1193], [2100, -1200], [2300, -1205], [2500, -1208], [2700, -1210],
    ],
  },
];

/**
 * Streets that run on past the edge of the imported area. Each guide starts
 * where the imported street ends; other settings replace those of the street.
 */
export const LONGER_STREETS = [
  {
    name: 'Akbelen Bulvarı', main: true, width: 20, medianWidth: 2, lanes: 2,
    guide: [[-345, -3885], [-395, -4000], [-620, -4430], [-850, -4870], [-1000, -5290], [-1130, -5690], [-1122, -5760]],
  },
  {
    name: 'Çiftçiler Caddesi',
    guide: [[2527, -3920], [2545, -4055], [2620, -4240], [2720, -4446], [2808, -4623], [2930, -4900], [3080, -5290], [3240, -5710], [3270, -5868]],
  },
];

/**
 * Streets added after the import, joined to another street at the start and,
 * with `endOn`, at the end.
 * Points are game coordinates.
 */
export const ADDED_STREETS = [
  {
    // The real 34301 and 34330 Sokak past the gate of Soli-Pompeiopolis; without it the main road ends 200 m short of the ruins
    id: 'soli-yolu', label: 'Soli Pompeiopolis Yolu', main: false, width: 11, medianWidth: 0, lanes: 1,
    startOn: 'Musa Efendi Sokak', endOn: '34311 Sokak',
    points: [
      [-1953.4, 1532.9], [-1948, 1556], [-1939, 1582], [-1922, 1602], [-1898, 1610], [-1872, 1609], [-1845, 1605], [-1820, 1601],
      [-1798, 1594], [-1782, 1583], [-1758, 1559], [-1741, 1538], [-1728, 1516], [-1724, 1500], [-1729, 1485], [-1742, 1470], [-1758, 1458], [-1777.5, 1447],
    ],
  },
  {
    // Continues 16. Cadde straight across GMK Bulvarı, on its line in OSM (ways 1249091049, 122530028 and 122530032)
    id: '1314-sokak', label: '1314. Sk.', main: false, width: 8.5, medianWidth: 0, lanes: 1,
    startOn: '16. Cadde', endOn: 'Sahil Yolu',
    points: [[-26.1, 3.7], [-15.7, 29.9], [-8.6, 45.4], [4.7, 76.8], [12.8, 105.9], [18.6, 126.2], [19.6, 142], [20.6, 162]],
  },
  {
    // On to the gate of the wholesale market, past the edge of the imported streets
    id: 'turgut-ozal-kuzey', label: 'Turgut Özal Blv.', main: false, width: 11, medianWidth: 0, lanes: 1,
    startOn: 'Turgut Özal Blv.',
    points: [
      [1585, -1388.5], [1584, -1420], [1578.5, -1455], [1570, -1488], [1556, -1522], [1535, -1568], [1515, -1610], [1502, -1645], [1490, -1670], [1476, -1700], [1466, -1722],
    ],
  },
  {
    // Past Tırmıl Sanayi Sitesi and back along the east side of the market; the motorway junction in between is left out
    id: '138-cadde', label: '138. Cadde', main: false, width: 11, medianWidth: 0, lanes: 1,
    startOn: 'Turgut Özal Blv.', endOn: 'Mersin Gıda Toptancıları Sitesi',
    points: [
      [1466, -1722], [1500, -1738], [1550, -1752], [1590, -1775], [1622, -1818], [1655, -1862], [1700, -1880], [1770, -1868], [1850, -1864], [1970, -1863], [2010, -1848],
      [2022, -1815], [2005, -1775], [1965, -1732], [1890, -1662], [1800, -1580], [1762, -1545], [1752, -1510], [1752.4, -1462.4],
    ],
  },
];

/** Side streets that lead somewhere important, kept even beside another street. */
export const KEEP_STREETS = ['Viranşehir Cad.', 'Viranşehir Caddesi', 'Cengiz Topel Caddesi', 'Tepecik Sokak', 'Musa Efendi Sokak'];

/** Shoreline west to east, without the piers and breakwaters the game builds itself. */
export const COAST_GUIDE = [
  [-7600, 5900], [-6010, 5284], [-5886, 5262], [-5441, 5123], [-5209, 4719], [-5003, 4504], [-4988, 4145], [-4884, 3978], [-4691, 3839],
  [-4676, 3666], [-4723, 3510], [-4717, 3245], [-4530, 2937], [-4443, 2845], [-4296, 2665], [-4124, 2472], [-4082, 2456],
  [-3788, 2095], [-3551, 1914], [-3270, 1722], [-2900, 1560], [-2509, 1306], [-2298, 1180], [-2032, 1079], [-1634, 953],
  [-1411, 878], [-934, 731], [-842, 713], [-547, 643], [-249, 596], [48, 549], [396, 554], [777, 396], [1044, 295], [1159, 276],
  [1301, 236], [1546, 129], [1702, 72], [1801, -76], [2062, -190], [2171, -752], [2259, -700], [2445, -929], [2712, -1222],
  [3038, -1487], [3223, -1579], [3459, -1577], [3833, -2138], [4398, -2342], [4583, -2516], [5016, -2336], [5842, -2354],
  [6500, -2542], [7206, -2580], [8100, -2498], [9900, -2400], [11400, -2350],
];
export const COAST_ROADS = ['menderes', 'inonu'];

/** Müftü (Efrenk) Deresi, north to south. */
export const RIVER_GUIDE = [
  [-1736, -4700], [-1500, -4300], [137, -1533], [900, -800], [1551, -245], [1660, -60], [1702, 72], [1745, 260],
];

/** The river above the guide, up to the edge of the world. */
export const RIVER_NORTH = [
  [-4644, -6123], [-4602, -6030], [-4536, -5958], [-4461, -5895], [-4272, -5826], [-4065, -5721], [-3774, -5559], [-3603, -5460], [-3480, -5331],
  [-3390, -5136], [-3306, -5004], [-3183, -4902], [-2979, -4782], [-2772, -4683], [-2682, -4668], [-2616, -4707], [-2529, -4791], [-2436, -4842],
  [-2358, -4860], [-2223, -4836], [-2109, -4836], [-2001, -4869], [-1893, -4929], [-1800, -4923], [-1752, -4860],
];

/** Landmark positions found in OSM, in real metres from the origin. */
export const PLACES = {
  mugdat: [-9, 264],
  museum: [-12, 392],
  navalMuseum: [-116, 406],
  forum: [-1085, 157],
  marina: [-2668, 1401],
  barisMeydani: [-915, 703],
  hilton: [1054, 237],
  ataturk: [2130, -955],
  kultur: [2065, -1010],
  ataturkEvi: [2249, -1115],
  eskiBelediye: [2330, -1149],
  uluCami: [2513, -1316],
  gar: [2887, -1962],
  metropol: [1990, -2015],
  yumuktepe: [245, -1799],
  soli: [-5566, 4611],
  harbor: [4057, -1654],
  stadium: [-5564, -3950],
  hospital: [636, -7797],
  busTerminal: [-1081, -7648],
  highSchool: [2168, -1328],
  icelLisesi: [-6084, 5103],
  akbelenMezarligi: [117, -3783],
};
