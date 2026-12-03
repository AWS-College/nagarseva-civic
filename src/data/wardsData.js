/**
 * Centralized Municipal Wards & Parking Rate Data for NagarLens
 * Covers:
 *  - Kolkata Municipal Corporation (KMC): 144 Wards
 *  - Haldia Municipality (HMC): 29 Wards
 *  - Ranchi Municipal Corporation (RMC): 53 Wards
 *  - Patna Municipal Corporation (PMC): 75 Wards
 */

export const MUNICIPALITIES = [
  {
    id: 'kolkata',
    name: 'Kolkata Municipal Corporation (KMC)',
    shortName: 'Kolkata (KMC)',
    shortCode: 'KMC',
    city: 'Kolkata',
    state: 'West Bengal',
    center: [22.5448, 88.3426],
    zoom: 12,
    boundaryPolygon: [
      [22.635, 88.362],
      [22.615, 88.405],
      [22.575, 88.415],
      [22.525, 88.418],
      [22.465, 88.395],
      [22.452, 88.345],
      [22.478, 88.295],
      [22.522, 88.255],
      [22.555, 88.298],
      [22.598, 88.342],
    ],
    parkingSlabs: {
      '2-wheeler': { baseRate: 10, baseHours: 2, extraPerHour: 5, maxDaily: 40, label: '₹10 for first 2 hrs, +₹5/hr' },
      '4-wheeler': { baseRate: 20, baseHours: 2, extraPerHour: 10, maxDaily: 80, label: '₹20 for first 2 hrs, +₹10/hr' },
    },
  },
  {
    id: 'haldia',
    name: 'Haldia Municipality (HMC)',
    shortName: 'Haldia (HMC)',
    shortCode: 'HMC',
    city: 'Haldia',
    state: 'West Bengal',
    center: [22.0667, 88.0698],
    zoom: 13,
    boundaryPolygon: [
      [22.118, 88.055],
      [22.112, 88.128],
      [22.078, 88.165],
      [22.035, 88.138],
      [22.018, 88.078],
      [22.032, 88.032],
      [22.075, 88.022],
    ],
    parkingSlabs: {
      '2-wheeler': { baseRate: 5, baseHours: 2, extraPerHour: 5, maxDaily: 25, label: '₹5 for first 2 hrs, +₹5/hr' },
      '4-wheeler': { baseRate: 15, baseHours: 2, extraPerHour: 10, maxDaily: 60, label: '₹15 for first 2 hrs, +₹10/hr' },
    },
  },
  {
    id: 'ranchi',
    name: 'Ranchi Municipal Corporation (RMC)',
    shortName: 'Ranchi (RMC)',
    shortCode: 'RMC',
    city: 'Ranchi',
    state: 'Jharkhand',
    center: [23.3441, 85.3096],
    zoom: 13,
    boundaryPolygon: [
      [23.425, 85.295],
      [23.418, 85.365],
      [23.368, 85.392],
      [23.305, 85.378],
      [23.275, 85.318],
      [23.292, 85.258],
      [23.358, 85.245],
      [23.402, 85.265],
    ],
    parkingSlabs: {
      '2-wheeler': { baseRate: 10, baseHours: 2, extraPerHour: 5, maxDaily: 30, label: '₹10 for first 2 hrs, +₹5/hr' },
      '4-wheeler': { baseRate: 20, baseHours: 2, extraPerHour: 10, maxDaily: 70, label: '₹20 for first 2 hrs, +₹10/hr' },
    },
  },
  {
    id: 'patna',
    name: 'Patna Municipal Corporation (PMC)',
    shortName: 'Patna (PMC)',
    shortCode: 'PMC',
    city: 'Patna',
    state: 'Bihar',
    center: [25.5941, 85.1376],
    zoom: 13,
    boundaryPolygon: [
      [25.652, 85.075],
      [25.642, 85.145],
      [25.618, 85.225],
      [25.575, 85.238],
      [25.565, 85.175],
      [25.578, 85.095],
      [25.608, 85.058],
    ],
    parkingSlabs: {
      '2-wheeler': { baseRate: 10, baseHours: 2, extraPerHour: 5, maxDaily: 35, label: '₹10 for first 2 hrs, +₹5/hr' },
      '4-wheeler': { baseRate: 25, baseHours: 2, extraPerHour: 10, maxDaily: 80, label: '₹25 for first 2 hrs, +₹10/hr' },
    },
  },
];

const KMC_AREAS = [
  'Cossipore · Gun & Shell Factory', 'Sinthee · Dum Dum Road', 'Belgachia · Milk Colony', 'Paikpara · Raja Manindra Rd', 'Tala · Chiriamore',
  'Cossipore · Lock Gate Rd', 'Bagbazar · Girish Mancha', 'Shyambazar · Five Point Crossing', 'Kumartuli · Sovabazar', 'Sovabazar · B.K. Paul Ave',
  'Hatibagan · Grey Street', 'Gouri Bari · Bidhan Sarani', 'Ultadanga · Hudco More', 'Maniktala · Bagmari', 'Gouribari · Ultadanga Main Rd',
  'Burtolla · Beadon Street', 'Darjipara · Rabindra Sarani', 'Ahiritola · Nimtala Ghat', 'Jorabagan · Strand Road', 'Jorasanko · Rabindra Bharati',
  'Pathuriaghata · Vivekananda Rd', 'Burrabazar · Posta Market', 'Burrabazar · Mahatma Gandhi Rd', 'Girish Park · Chittaranjan Ave', 'Raja Katra · Harrison Rd',
  'Hedua · Azad Hind Bag', 'Amherst Street · Maniktala', 'Raja Bazar · APC Road', 'Narkeldanga · Canal East Rd', 'Phoolbagan · Kankurgachi',
  'Kankurgachi · CIT Scheme VIIM', 'Maniktala · Salt Lake Bypass', 'Beleghata · CIT More', 'Beleghata ·Chaulpatty', 'Beleghata · Rashmoni Bazar',
  'Sealdah · Narkeldanga Main Rd', 'Beliaghata · Raja Rajendralal Mitra Rd', 'Raja Bazar · Gas Street', 'College Street · Presidency', 'Bowbazar · Medical College',
  'Chitpur · Nakhoda Mosque', 'Burrabazar · Canning Street', 'Tiretti Bazar · Poddar Court', 'Central Ave · Chandni Chowk', 'BBD Bag · Dalhousie Square',
  'Esplanade · Dharmatala', 'Janbazar · S.N. Banerjee Rd', 'Sealdah · Surya Sen St', 'Sealdah · Baithakkhana', 'Taltala · Lenin Sarani',
  'Moulali · AJC Bose Rd', 'Ripon Street · Wellesly', 'Entally · Doctor Lane', 'Entally · CIT Road', 'Moulali · Convent Road',
  'Tangra · Christopher Rd', 'Tangra · Pottery Rd', 'Topsia · China Town', 'Topsia · Tiljala Rd', 'Beniapukur · Park Circus',
  'Ripon Street · Park Street North', 'Park Street · Elliot Rd', 'Camac Street · Park Street', 'Park Circus · Seven Point', 'Ballygunge · Beckbagan',
  'Tiljala · Picnic Garden', 'Kasba · Bosepukur', 'Ballygunge · Cornfield Rd', 'Ballygunge · Gariahat Rd', 'Bhawanipore · Elgin Rd',
  'Bhawanipore · Hazra Rd', 'Bhawanipore · Harish Mukherjee Rd', 'Bhawanipore · Kalighat North', 'Alipore · Judges Court Rd', 'Watgunge · Hastings',
  'Kidderpore · Karl Marx Sarani', 'Kidderpore · Fancy Market', 'Ekbalpur · Mominpur', 'Kidderpore · Dock Area', 'Garden Reach · Taratala',
  'Chetla · Alipore Bodyguard Lines', 'Chetla · Peary Mohan Roy Rd', 'Kalighat · Temple Precinct', 'Hazra · Sarat Bose Rd', 'Lansdowne · Ballygunge',
  'Gariahat · Hindustan Park', 'Ballygunge Phari · Bondel Rd', 'Tollygunge · Lake Market', 'Charu Market · Deshapran Sasmal Rd', 'Ballygunge · Dover Lane',
  'Kasba · Rajdanga Main Rd', 'Kasba · Ruby Hospital', 'Jodhpur Park · Dhakuria', 'Lake Gardens · Prince Anwar Shah Rd', 'Golf Green · Tollygunge',
  'Jadavpur · Bijoygarh', 'Tollygunge · Regent Park', 'Tollygunge · Netaji Nagar', 'Baghajatin · Azadgarh', 'Naktala · Garia Main Rd',
  'Patuli · Baishnabghata', 'Jadavpur · 8B Bus Stand', 'Santoshpur · Survey Park', 'Garfa · Haltu', 'Haltu · Kayasthapara',
  'Kalikapur · EM Bypass', 'Kasba · Acropolis Mall', 'Kasba · Anandapur', 'Mukundapur · Nayabad', 'Panchasayar · Peerless Hospital',
  'Garia · Kamdahari', 'Bansdroni · Brahmapur', 'Garia · Mahamayatala', 'Kudghat · Tollygunge', 'Tollygunge · Karunamoyee',
  'New Alipore · Sahapur', 'New Alipore · Block A-M', 'Behala · Manton', 'Behala · James Long Sarani', 'Behala · Roy Bahadur Rd',
  'Behala · Sakher Bazar', 'Thakurpukur · 3A Bus Stand', 'Behala · Barisha', 'Thakurpukur · Joka', 'Behala · Sarsuna',
  'Behala · Silpara', 'Behala · Chowrasta', 'Parnasree · Behala Airport', 'Parnasree · Dakshinpara', 'Parnasree · Majerhat',
  'Behala · Banerjeehat', 'Maheshtala Border · Taratala', 'Garden Reach · Bartala', 'Metiabruz · Paharpur', 'Metiabruz · Mudiali',
  'Garden Reach · Akra Rd', 'Metiabruz · Lichubagan', 'Metiabruz · Panchpara', 'Garden Reach · Santoshpur', 'Metiabruz · Badartala',
  'Joka · Diamond Harbour Rd', 'Thakurpukur · Kalipur', 'Kalikapur · Purbalok', 'Garia · Briji & Bagha Jatin East',
];

const HMC_AREAS = [
  'Sutahata · Khanjanchak', 'Bhabanipur · Haldia Link Rd', 'Durgachak · Colony Sector A', 'Durgachak · Super Market', 'Durgachak · Hospital More',
  'Debhog · Hatiberia', 'Haldia Township · Sector A', 'Haldia Township · Bus Terminus', 'Haldia Township · Sector B', 'Haldia Township · Port Colony',
  'Ranichak · City Centre', 'Ranichak · Haldia Bhawan', 'Kshudiram Nagar · Market', 'Durgachak · Block B & C', 'Manoharpur · Industrial Belt',
  'Purba Srikrishnapur · NH-116', 'Balughata · Riverfront', 'Geonkhali Road · Ferry Ghat', 'Chiranjibpur · Industrial Crossing', 'Chiranjibpur · Dock Gate',
  'Haldia Dock Complex · Zone 1', 'Haldia Petrochemicals · Gate', 'Barghasipur · Sutahata Rd', 'Basudevpur · Market', 'Brajalalchak · Crossing',
  'Chaitanyapur · Haldia Rd', 'Raghunathchak · Township Edge', 'Kumarchak · Riverside', 'Haldia Port · Gandhi Nagar',
];

const RMC_AREAS = [
  'Kanke Road · Rock Garden', 'Kanke Road · Gandhi Nagar', 'Morabadi · Tagore Hill', 'Morabadi · Stadium Rd', 'Bariatu · RIMS Hospital',
  'Bariatu · Booty More', 'Kokar · Industrial Area', 'Kokar · Chowk', 'Lalpur · Circular Road', 'Lalpur · Plaza Chowk',
  'Tharpakhna · H.B. Road', 'Lower Bazar · Church Road', 'Upper Bazar · Ratu Road', 'Piska More · Ratu Road', 'Hehal · Itki Road',
  'Lalpur · Dangratoli', 'Main Road · Albert Ekka Chowk', 'Main Road · Daily Market', 'Hindpiri · Central Street', 'Chutia · Station Road',
  'Bahubazar · Kantatoli', 'Kantatoli · Chowk', 'Khadgarha · Bus Stand', 'Namkum · Station Rd', 'Lowadih · Purulia Rd',
  'Harmu · Housing Colony', 'Harmu · Sahjanand Chowk', 'Argora · Chowk', 'Kadru · New AG Colony', 'Doranda · Secretariat',
  'Doranda · Hinoo Chowk', 'Hinoo · Birsa Munda Airport Rd', 'Shukla Colony · Hinoo', 'Ashok Nagar · Road 1-4', 'Pundag · Sail City',
  'Dhurwa · HEC Sector 2', 'Dhurwa · Golchakkar', 'Hatia · Railway Station', 'Tupudana · Industrial Estate', 'Jagannathpur · Temple Rd',
  'Kanke · Birsa Agricultural Univ', 'Ratu · Kathitand', 'Sukhdeo Nagar · Ratu Rd', 'Pahari Mandir · Kishoreganj', 'Harmu · Vidya Nagar',
  'Dipatoli · Cantonment', 'Bariatu · Cheshire Home Rd', 'Khelgaon · Hotwar', 'Tatisilwai · Industrial Zone', 'Namkum · Rampur',
  'Bahu Bazar · Karbala Tank', 'Ranchi Station · Overbridge', 'JSCA Stadium · Dhurwa',
];

const PMC_AREAS = [
  'Digha · Danapur Border', 'Digha · Ashiana Nagar', 'Kurji · Holy Family Hospital', 'Patliputra · Colony Sector 1', 'Patliputra · Industrial Area',
  'Rajiv Nagar · Keshri Nagar', 'Boring Road · Crossing', 'Boring Canal Road · Panchmukhi', 'Srikrishnapuri · Children Park', 'Kidwaipuri · Income Tax Golambar',
  'Rajbanshi Nagar · Bailey Rd', 'Shastri Nagar · IGIMS', 'Rukanpura · Bailey Road', 'Khajpura · Jagdeo Path', 'Phulwari Sharif · AIIMS Rd',
  'Anisabad · Golambar', 'Gardanibagh · Chitkohra', 'Mithapur · Bus Stand Rd', 'Jakkanpur · Karbigahiya', 'Fraser Road · Dakbungalow',
  'Exhibition Road · Gandhi Maidan', 'Kadamkuan · Nala Road', 'Kankarbagh · Main Road', 'Kankarbagh · Lohia Nagar', 'Kankarbagh · Hanuman Nagar',
  'Rajendra Nagar · Terminal', 'Maurya Lok · Kotwali', 'Ashok Rajpath · PMCH', 'Pirbahore · NIT Ghat', 'Mahendru · Sultanganj',
  'Saidpur · Bazar Samiti', 'Bahadurpur · Housing Colony', 'Kumhrar · Park Rd', 'Agamkuan · Zero Mile', 'Bhootnath Road · Kankarbagh',
  'Khemnichak · New Bypass', 'Sipara · Punpun Rd', 'Punaichak · Rajbansi Nagar', 'Patel Nagar · Energy Park', 'Sheikhpura · Bailey Rd',
  'Adalatganj · High Court', 'Buddha Marg · Museum', 'Lodipur · Police Line', 'Bankipur · Golghar', 'Dujra · Boring Rd',
  'Mandiri · Chhaju Bagh', 'Kadamkuan · Lohanipur', 'Machuatoli · Arya Kumar Rd', 'Naya Tola · Bhikna Pahari', 'Musallahpur Hat · Bazaar',
  'Alamganj · Gulzarbagh', 'Gaighat · Ganga Bridge', 'Gulzarbagh · Station Rd', 'Patna City · Chowk', 'Khajekalan · Ghat',
  'Chowk Shikarpur · Takht Harmandir', 'Marufganj · Mandi', 'Malsalami · Bypass', 'Didarganj · Toll Plaza', 'Ranipur · Khizarsarai',
  'Begumpur · Patna Sahib', 'Jhauganj · Gurudwara Rd', 'Nawab Bahadur Rd · City', 'Sultanganj · Law College', 'Dariyapur · Hathwa Market',
  'Kadamkuan · Congress Maidan', 'Salimpur Ahra · Fraser Rd', 'Chajjubagh · Gandhi Maidan', 'Boring Road · Alankar Place', 'Patliputra · Gosain Tola',
  'Kankarbagh · Doctors Colony', 'Kankarbagh · Ashok Nagar', 'Ramkrishna Nagar · Bypass', 'Transport Nagar · Zero Mile', 'Kankarbagh · PC Colony',
];

function buildWards(areas) {
  return areas.map((area, index) => ({
    wardNo: index + 1,
    area,
  }));
}

export const WARDS_BY_MUNICIPALITY = {
  kolkata: buildWards(KMC_AREAS),
  haldia: buildWards(HMC_AREAS),
  ranchi: buildWards(RMC_AREAS),
  patna: buildWards(PMC_AREAS),
};

export function getMunicipalityById(idOrCity) {
  if (!idOrCity) return MUNICIPALITIES[0];
  const normalized = String(idOrCity).toLowerCase().trim();
  return (
    MUNICIPALITIES.find(
      (m) =>
        m.id === normalized ||
        m.city.toLowerCase() === normalized ||
        m.shortCode.toLowerCase() === normalized
    ) || MUNICIPALITIES[0]
  );
}

export function getWardsForMunicipality(municipalityId) {
  const m = getMunicipalityById(municipalityId);
  return WARDS_BY_MUNICIPALITY[m.id] || [];
}

/**
 * Find nearest municipality and suggest a ward from GPS coordinates (lat, lng).
 */
export function detectNearestMunicipalityAndWard(lat, lng) {
  let nearest = MUNICIPALITIES[0];
  let minDistance = Infinity;

  for (const m of MUNICIPALITIES) {
    const dLat = lat - m.center[0];
    const dLng = lng - m.center[1];
    const dist = Math.sqrt(dLat * dLat + dLng * dLng);
    if (dist < minDistance) {
      minDistance = dist;
      nearest = m;
    }
  }

  const wards = WARDS_BY_MUNICIPALITY[nearest.id] || [];
  // Deterministic ward match around central ward based on coordinate offset
  const offsetIndex =
    Math.abs(Math.round((lat - nearest.center[0]) * 500 + (lng - nearest.center[1]) * 500)) %
    Math.max(1, wards.length);

  return {
    municipality: nearest,
    ward: wards[offsetIndex] || wards[0] || { wardNo: 1, area: nearest.city },
  };
}
