/**
 * Approximate district HQ coordinates (WGS84 lat, lng) for inter-mandi road
 * distance estimation (haversineKm * 1.18 road factor).
 * Covers all 59 live data.gov.in UP districts plus major PB/MH/MP districts.
 * Unknown districts MUST return null so the engine flags distanceEstimated: true
 * instead of fabricating coordinates.
 */

const DISTRICT_COORDS = {
  // ---------------- Uttar Pradesh (59 live API districts + spellings) ----------------
  agra: [27.1767, 78.0081],
  aligarh: [27.8974, 78.088],
  ambedkarnagar: [26.4071, 82.66],
  'ambedkar nagar': [26.4071, 82.66],
  amethi: [26.1541, 81.8142],
  amroha: [28.9044, 78.4673],
  auraiya: [26.4648, 79.5125],
  ayodhya: [26.7922, 82.1998],
  faizabad: [26.7732, 82.1442],
  azamgarh: [26.0739, 83.1859],
  badaun: [28.0337, 79.1266],
  budaun: [28.0337, 79.1266],
  baghpat: [28.9478, 77.227],
  bahraich: [27.5706, 81.5977],
  ballia: [25.758, 84.1489],
  balrampur: [27.4301, 82.1811],
  banda: [25.4754, 80.3358],
  barabanki: [26.9269, 81.1834],
  bareilly: [28.367, 79.4304],
  basti: [26.814, 82.763],
  bhadohi: [25.3941, 82.5709],
  bijnor: [29.3732, 78.1348],
  bulandshahar: [28.407, 77.8498],
  bulandshahr: [28.407, 77.8498],
  chandauli: [25.2614, 83.2683],
  chitrakoot: [25.2063, 80.9163],
  deoria: [26.5024, 83.7791],
  etah: [27.5587, 78.6656],
  etawah: [26.7855, 79.0215],
  farukhabad: [27.3906, 79.58],
  farrukhabad: [27.3906, 79.58],
  fatehpur: [25.9267, 80.8139],
  firozabad: [27.1591, 78.3957],
  'gautam buddha nagar': [28.5355, 77.391],
  noida: [28.5355, 77.391],
  ghaziabad: [28.6692, 77.4538],
  ghazipur: [25.5878, 83.5783],
  gonda: [27.1339, 81.9619],
  gorakhpur: [26.7606, 83.3732],
  hamirpur: [25.9557, 80.1516],
  hapur: [28.7306, 77.7759],
  hardoi: [27.3963, 80.1312],
  hathras: [27.5949, 78.0537],
  jalaun: [25.9845, 79.4508],
  orai: [25.9845, 79.4508],
  jaunpur: [25.7464, 82.6837],
  jhansi: [25.4484, 78.5685],
  kannauj: [27.0514, 79.9137],
  kannuj: [27.0514, 79.9137],
  kanpur: [26.4499, 80.3319],
  'kanpur nagar': [26.4499, 80.3319],
  'kanpur dehat': [26.407, 80.0256],
  kasganj: [27.8065, 78.6458],
  kaushambi: [25.5318, 81.3771],
  khiri: [27.9462, 80.7787],
  lakhimpur: [27.9462, 80.7787],
  kushinagar: [26.7406, 83.8886],
  lalitpur: [24.6914, 78.4139],
  lucknow: [26.8467, 80.9462],
  maharajganj: [27.1449, 83.562],
  mahoba: [25.2913, 79.8732],
  mainpuri: [27.2305, 79.0265],
  mathura: [27.4924, 77.6737],
  mau: [25.9417, 83.5611],
  maunathbhanjan: [25.9417, 83.5611],
  meerut: [28.9845, 77.7064],
  mirzapur: [25.1337, 82.5644],
  moradabad: [28.8386, 78.7733],
  muzaffarnagar: [29.4727, 77.7085],
  pillibhit: [28.6312, 79.8044],
  pilibhit: [28.6312, 79.8044],
  pratapgarh: [25.8961, 81.943],
  prayagraj: [25.4358, 81.8463],
  allahabad: [25.4358, 81.8463],
  raebarelli: [26.2345, 81.2409],
  raebareli: [26.2345, 81.2409],
  rampur: [28.8017, 79.025],
  saharanpur: [29.968, 77.5552],
  sambhal: [28.5841, 78.5719],
  'sant kabir nagar': [26.7832, 83.07],
  shahjahanpur: [27.8794, 79.9096],
  shamli: [29.4494, 77.3133],
  shravasti: [27.515, 82.0548],
  'siddharth nagar': [27.2747, 83.0956],
  siddharthnagar: [27.2747, 83.0956],
  sitapur: [27.5619, 80.6826],
  sonbhadra: [24.685, 83.0684],
  sultanpur: [26.2648, 82.0727],
  unnao: [26.5393, 80.4878],
  varanasi: [25.3176, 82.9739],

  // ---------------- Punjab (major APMC districts) ----------------
  amritsar: [31.634, 74.8723],
  barnala: [30.3819, 75.5468],
  bathinda: [30.211, 74.9455],
  faridkot: [30.6769, 74.7583],
  'fatehgarh sahib': [30.6435, 76.397],
  fazilka: [30.4036, 74.028],
  ferozepur: [30.9331, 74.6225],
  gurdaspur: [32.0419, 75.4053],
  hoshiarpur: [31.5143, 75.9115],
  jalandhar: [31.326, 75.5762],
  kapurthala: [31.38, 75.38],
  ludhiana: [30.901, 75.8573],
  mansa: [29.998, 75.393],
  moga: [30.823, 75.1748],
  muktsar: [30.4762, 74.5122],
  mohali: [30.7046, 76.7179],
  pathankot: [32.2643, 75.6421],
  patiala: [30.3398, 76.3869],
  rupnagar: [30.9664, 76.5331],
  ropar: [30.9664, 76.5331],
  sangrur: [30.2458, 75.8421],
  nawanshahr: [31.1256, 76.1186],
  'tarn taran': [31.4539, 74.9269],

  // ---------------- Maharashtra (major APMC districts) ----------------
  ahmednagar: [19.0948, 74.748],
  akola: [20.7002, 77.0082],
  amravati: [20.932, 77.7523],
  aurangabad: [19.8762, 75.3433],
  'chhatrapati sambhajinagar': [19.8762, 75.3433],
  beed: [18.9891, 75.7601],
  buldhana: [20.5292, 76.1842],
  chandrapur: [19.9615, 79.2961],
  dhule: [20.9042, 74.7749],
  jalgaon: [21.0077, 75.5626],
  jalna: [19.8347, 75.8816],
  kolhapur: [16.705, 74.2433],
  latur: [18.4088, 76.5604],
  mumbai: [19.076, 72.8777],
  nagpur: [21.1458, 79.0882],
  nanded: [19.1383, 77.321],
  nashik: [19.9975, 73.7898],
  osmanabad: [18.1852, 76.0419],
  parbhani: [19.2608, 76.7748],
  pune: [18.5204, 73.8567],
  raigad: [18.5158, 73.1822],
  ratnagiri: [16.9902, 73.312],
  sangli: [16.8524, 74.5815],
  satara: [17.6805, 74.0183],
  solapur: [17.6599, 75.9064],
  thane: [19.2183, 72.9781],
  wardha: [20.7453, 78.6022],
  washim: [20.111, 77.1333],
  yavatmal: [20.3888, 78.1204],
  hingoli: [19.7173, 77.1494],

  // ---------------- Madhya Pradesh (major APMC districts) ----------------
  agar: [23.7117, 76.015],
  'agar malwa': [23.7117, 76.015],
  alirajpur: [22.3033, 74.3647],
  ashoknagar: [24.5738, 77.7276],
  balaghat: [21.8129, 80.1838],
  barwani: [22.0355, 74.9016],
  betul: [21.9012, 77.901],
  bhind: [26.5646, 78.787],
  bhopal: [23.2599, 77.4126],
  burhanpur: [21.3099, 76.2286],
  chhatarpur: [24.9168, 79.5812],
  chhindwara: [22.0574, 78.9382],
  damoh: [23.8323, 79.4387],
  datia: [25.67, 78.4609],
  dewas: [22.9676, 76.0534],
  dhar: [22.6013, 75.3025],
  guna: [24.647, 77.3112],
  gwalior: [26.2183, 78.1828],
  harda: [22.3413, 77.0956],
  hoshangabad: [22.7478, 77.727],
  narmadapuram: [22.7478, 77.727],
  indore: [22.7196, 75.8577],
  jabalpur: [23.1815, 79.9864],
  jhabua: [22.7676, 74.5906],
  katni: [23.8343, 80.3894],
  khandwa: [21.8314, 76.3498],
  khargone: [21.8256, 75.6102],
  mandsaur: [24.0734, 75.0679],
  morena: [26.4947, 77.994],
  narsinghpur: [22.948, 79.1932],
  neemuch: [24.4764, 74.8624],
  panna: [24.7215, 80.1886],
  raisen: [23.3315, 77.7867],
  rajgarh: [24.0056, 76.7273],
  ratlam: [23.3315, 75.0367],
  rewa: [24.5362, 81.3037],
  sagar: [23.8388, 78.7378],
  satna: [24.6005, 80.8322],
  sehore: [23.2032, 77.0844],
  seoni: [22.0869, 79.5435],
  shahdol: [23.3025, 81.363],
  shajapur: [23.427, 76.273],
  sheopur: [25.6683, 76.6974],
  shivpuri: [25.4231, 77.6611],
  sidhi: [24.4095, 81.8825],
  singrauli: [24.1992, 82.6645],
  tikamgarh: [24.7453, 78.8315],
  ujjain: [23.1765, 75.7885],
  vidisha: [23.5251, 77.8081],
};

function normalizeDistrictKey(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\bapmc\b/g, ' ')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getDistrictCoords(rawDistrict, rawMarket = '') {
  const candidates = [rawDistrict, rawMarket];
  for (const raw of candidates) {
    if (!raw) continue;
    const key = normalizeDistrictKey(raw);
    if (!key) continue;
    if (DISTRICT_COORDS[key]) {
      const [lat, lng] = DISTRICT_COORDS[key];
      return { lat, lng };
    }
    // Check inside parentheses e.g. "Jalaun (Orai)" or "Khiri (Lakhimpur)"
    const paren = String(raw).match(/\(([^)]+)\)/);
    if (paren) {
      const innerKey = normalizeDistrictKey(paren[1]);
      if (DISTRICT_COORDS[innerKey]) {
        const [lat, lng] = DISTRICT_COORDS[innerKey];
        return { lat, lng };
      }
    }
  }
  return null;
}

export const SUPPORTED_ARBITRAGE_STATES = [
  'Uttar Pradesh',
  'Punjab',
  'Maharashtra',
  'Madhya Pradesh',
];
