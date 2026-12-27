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
    id: 'havalimani', startsAt: 'inonu', label: 'Çukurova Havalimanı Yolu', setting: 'open', main: true, width: 27, medianWidth: 3, lanes: 3,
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
 * with `endOn`, at the end. `replaceHouses` keeps every house that is not in the
 * way of the new street where it was; without it, all houses further along the
 * streets it joins are laid out anew. `replaces` names an imported piece of the
 * same street, whose place in the list the whole one takes.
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
  // Kızkalesi: the D400 (really 60 km long) and the streets between it and the beach, in the shape they have in OSM.
  // `setting` is 'open' for a road through the country and 'village' where the houses come from villages.json.
  {
    id: 'silifke-yolu', label: 'Mersin-Silifke Yolu', setting: 'open', main: true, width: 20, medianWidth: 2, lanes: 2,
    startOn: 'Gazi Mustafa Kemal Bulvarı',
    points: [
      [-2326.1, 1515.5], [-2440, 1612], [-2560, 1690], [-2700, 1750], [-2850, 1800], [-3000, 1862], [-3150, 1940],
    ],
  },
  {
    id: 'kizkalesi-bulvari', label: 'Silifke Mersin Bulvarı', setting: 'village', main: true, width: 20, medianWidth: 2, lanes: 2,
    startOn: 'Mersin-Silifke Yolu',
    points: [[-3150, 1940], [-3230, 1980], [-3330, 2010], [-3450, 2030], [-3600, 2058], [-3780, 2096]],
  },
  {
    id: 'kizkalesi-sahil', label: 'Plaj Yolu', setting: 'village', main: false, width: 8.5, medianWidth: 0, lanes: 1,
    startOn: 'Silifke Mersin Bulvarı',
    points: [
      [-3215, 1973], [-3212, 2005], [-3226, 2038], [-3288, 2078], [-3358, 2132], [-3424, 2194], [-3478, 2262], [-3520, 2330], [-3560, 2344], [-3606, 2318],
    ],
  },
  {
    id: 'akif-tig', label: 'Akif Tığ Cd.', setting: 'village', main: false, width: 11, medianWidth: 0, lanes: 1,
    startOn: 'Silifke Mersin Bulvarı', endOn: 'Plaj Yolu',
    points: [[-3660, 2071], [-3656, 2110], [-3646, 2170], [-3628, 2250], [-3606, 2318]],
  },
  {
    id: 'kirazli', label: 'Kirazlı Cd.', setting: 'village', main: false, width: 8.5, medianWidth: 0, lanes: 1,
    startOn: 'Silifke Mersin Bulvarı', endOn: 'Plaj Yolu',
    points: [[-3400, 2022], [-3398, 2060], [-3404, 2120], [-3424, 2194]],
  },
  {
    id: 'celik', label: 'Çelik Sk.', setting: 'village', main: false, width: 8.5, medianWidth: 0, lanes: 1,
    startOn: 'Akif Tığ Cd.', endOn: 'Kirazlı Cd.',
    points: [[-3650, 2140], [-3580, 2128], [-3500, 2112], [-3402, 2098]],
  },
  {
    id: 'gunes', label: 'Güneş Sk.', setting: 'village', main: false, width: 8.5, medianWidth: 0, lanes: 1,
    startOn: 'Akif Tığ Cd.', endOn: 'Plaj Yolu',
    points: [[-3634, 2224], [-3580, 2226], [-3530, 2236], [-3472, 2254]],
  },
  // Çamlıyayla: really 80 km away by Tarsus and 1200 m up. Akbelen Bulvarı leads there, as its road sign has always said.
  {
    id: 'camliyayla-yolu', label: 'Çamlıyayla Yolu', setting: 'open', main: true, width: 12, medianWidth: 0, lanes: 1,
    startOn: 'Akbelen Bulvarı',
    points: [
      [-374, -1920], [-372, -1990], [-350, -2070], [-306, -2150], [-290, -2235], [-330, -2320], [-392, -2395], [-400, -2480], [-350, -2560], [-280, -2632], [-242, -2720],
    ],
  },
  {
    id: 'tarsus-caddesi', label: 'Tarsus Cd.', setting: 'village', main: true, width: 11, medianWidth: 0, lanes: 1,
    startOn: 'Çamlıyayla Yolu',
    points: [[-242, -2720], [-236, -2800], [-262, -2880], [-322, -2948], [-402, -2998], [-490, -3020], [-590, -3012]],
  },
  {
    id: 'kozagaci', label: 'Kozağacı Sk.', setting: 'village', main: false, width: 8.5, medianWidth: 0, lanes: 1,
    startOn: 'Tarsus Caddesi', endOn: 'Tarsus Caddesi',
    points: [[-237, -2790], [-170, -2812], [-118, -2880], [-128, -2968], [-200, -3034], [-300, -3058], [-380, -3040], [-404, -2999]],
  },
  {
    id: 'koyici', label: 'Köyiçi Sk.', setting: 'village', main: false, width: 8.5, medianWidth: 0, lanes: 1,
    startOn: 'Tarsus Caddesi', endOn: 'Tarsus Caddesi',
    points: [[-258, -2872], [-330, -2850], [-420, -2856], [-500, -2900], [-528, -2960], [-532, -3017]],
  },
  {
    // OSM ways 1595252607 and 113686824, moved some 20 m north to pass behind Türk Telekom, which has its real size here.
    // Really it ends just short of İsmet İnönü Bulvarı, at 1634. Sokak
    id: '1641-sokak', label: '1641. Sk.', main: false, width: 8.5, medianWidth: 0, lanes: 1,
    startOn: '16. Cadde', endOn: 'İsmet İnönü Bulvarı',
    points: [[-46.3, -42.9], [-21.6, -52], [40, -75], [90, -93.7], [131, -109]],
  },
  {
    // Mezitli, west of Limon Caddesi and parallel to it: between the two carriageways of OSM ways 211568113 and 211568115.
    // The import leaves it out because it is so close to Limon Caddesi
    id: 'bakanlik', label: 'Bakanlık Cd.', replaceHouses: true, main: false, width: 11, medianWidth: 0, lanes: 1,
    startOn: 'Gazi Mustafa Kemal Bulvarı', endOn: 'Barbaros Hayrettin Paşa Caddesi',
    points: [
      [-2253, 1448.9], [-2243.4, 1472.8], [-2233.2, 1492.4], [-2224.8, 1512.6], [-2217.8, 1529.2], [-2208.2, 1547.5], [-2196.7, 1567.8],
      [-2174.1, 1606.8], [-2145.9, 1654.5], [-2135.6, 1674], [-2127.7, 1687.4],
    ],
  },
  {
    // Its real namesake is 100 m long and lies between 16. Cadde and 1650. Sokak, in the middle of the block behind
    // Türk Telekom. Here it runs on to İsmet İnönü Bulvarı, parallel to 1641. Sokak and behind Müfide İlhan Parkı
    id: '1647-sokak', label: '1647. Sk.', replaceHouses: true, main: false, width: 8.5, medianWidth: 0, lanes: 1,
    startOn: '16. Cadde', endOn: 'İsmet İnönü Bulvarı',
    points: [[-70.1, -87.8], [8, -117.7], [86.9, -147.8]],
  },
  {
    // The middle between the carriageways in OSM, called 13. Cadde in the east and 13. Cd. in the west. The import only
    // finds the western end, because Hüseyin Okan Merzeci Bulvarı and others are too close to the rest
    id: 'cadde-13', label: '13. Cadde', replaces: '13. Cd.', replaceHouses: true, main: true, width: 20, medianWidth: 2, lanes: 2,
    startOn: '34. Cadde', endOn: 'İsmet İnönü Bulvarı',
    points: [
      [-1661.6, 76.1], [-1632.4, 60.2], [-1577.7, 35.2], [-1467.1, -12], [-1444.5, -20.5], [-1387, -37.8], [-1353.3, -50.9], [-1310, -73],
      [-1269.4, -99.8], [-1211.3, -133.5], [-1151.6, -164.1], [-1093.7, -191], [-1039.9, -216.1], [-987.6, -242.2], [-931.6, -266.7], [-903.2, -278.2],
      [-872.5, -302.9], [-814, -353.3], [-758.5, -403.8], [-701.9, -453.1], [-678.8, -474.4], [-632.4, -517.2], [-586.1, -560.2], [-559.9, -585],
      [-537.3, -612.5], [-516.1, -641.3], [-495.2, -670.3],
    ],
  },
  {
    // The middle between the carriageways in OSM; north of İsmet İnönü Bulvarı the imported 17. Cadde goes on
    id: 'cadde-17', label: '17. Cadde', replaceHouses: true, main: true, width: 20, medianWidth: 2, lanes: 2,
    startOn: 'İsmet İnönü Bulvarı', endOn: '34. Cadde',
    points: [
      [-900.5, -960.9], [-931.7, -940.5], [-957.7, -917.2], [-984.2, -894.5], [-1041.6, -845.5], [-1071.3, -822.3], [-1125.2, -777.4],
      [-1177.9, -730.9], [-1234.3, -684.8], [-1290.3, -638.2], [-1345, -590], [-1395.9, -546.6], [-1445, -501.3], [-1500.2, -454.6], [-1560.3, -405.2],
      [-1627.7, -348.7], [-1660.5, -320.1], [-1702, -292.6],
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
/**
 * The shore on to Kızkalesi, west to east in game coordinates, up to where the
 * imported one begins: a headland, the beach in its bay, and the rocks below
 * the castle of Korykos. The first point is moved so that the whole stretch is
 * `COAST_WEST_LENGTH` metres long: what is planted at regular distances along
 * the rest of the shore then stays where it is.
 */
export const COAST_WEST = [
  [-3990, 2590], [-3850, 2520], [-3730, 2484], [-3640, 2482], [-3570, 2466], [-3518, 2424], [-3478, 2350], [-3422, 2280], [-3358, 2218], [-3286, 2160],
  [-3224, 2122], [-3180, 2106], [-3142, 2114], [-3092, 2108], [-3056, 2070], [-3022, 2032], [-2970, 2016], [-2900, 2026], [-2810, 2004], [-2690, 2008],
];
export const COAST_WEST_LENGTH = 1800;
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
