/* ==========================================================================
   AÉRO — Airports, Airlines, Cabin Classes & Add-ons Data
   ========================================================================== */

const CURRENCY_CONFIG = {
  USD: { symbol: '$', rate: 1, decimals: 0 },
  INR: { symbol: '₹', rate: 84, decimals: 0 },
  EUR: { symbol: '€', rate: 0.92, decimals: 0 }
};

const AIRPORTS = [
  { code: 'DEL', city: 'New Delhi', name: 'Indira Gandhi Intl', country: 'India', lat: 28.5562, lon: 77.1000 },
  { code: 'BOM', city: 'Mumbai', name: 'Chhatrapati Shivaji Maharaj Intl', country: 'India', lat: 19.0896, lon: 72.8656 },
  { code: 'BLR', city: 'Bengaluru', name: 'Kempegowda Intl', country: 'India', lat: 13.1986, lon: 77.7066 },
  { code: 'HYD', city: 'Hyderabad', name: 'Rajiv Gandhi Intl', country: 'India', lat: 17.2403, lon: 78.4294 },
  { code: 'MAA', city: 'Chennai', name: 'Chennai International', country: 'India', lat: 12.9941, lon: 80.1709 },
  { code: 'CCU', city: 'Kolkata', name: 'Netaji Subhas Chandra Bose Intl', country: 'India', lat: 22.6547, lon: 88.4467 },
  { code: 'GOI', city: 'Goa', name: 'Dabolim International', country: 'India', lat: 15.3808, lon: 73.8314 },
  { code: 'DXB', city: 'Dubai', name: 'Dubai International', country: 'UAE', lat: 25.2532, lon: 55.3657 },
  { code: 'AUH', city: 'Abu Dhabi', name: 'Zayed International', country: 'UAE', lat: 24.4330, lon: 54.6511 },
  { code: 'DOH', city: 'Doha', name: 'Hamad International', country: 'Qatar', lat: 25.2731, lon: 51.6081 },
  { code: 'SIN', city: 'Singapore', name: 'Changi Airport', country: 'Singapore', lat: 1.3644, lon: 103.9915 },
  { code: 'BKK', city: 'Bangkok', name: 'Suvarnabhumi Airport', country: 'Thailand', lat: 13.6900, lon: 100.7501 },
  { code: 'LHR', city: 'London', name: 'Heathrow Airport', country: 'United Kingdom', lat: 51.4700, lon: -0.4543 },
  { code: 'CDG', city: 'Paris', name: 'Charles de Gaulle', country: 'France', lat: 49.0097, lon: 2.5479 },
  { code: 'FRA', city: 'Frankfurt', name: 'Frankfurt Airport', country: 'Germany', lat: 50.0379, lon: 8.5622 },
  { code: 'AMS', city: 'Amsterdam', name: 'Schiphol Airport', country: 'Netherlands', lat: 52.3105, lon: 4.7683 },
  { code: 'ZRH', city: 'Zurich', name: 'Zurich Airport', country: 'Switzerland', lat: 47.4647, lon: 8.5492 },
  { code: 'IST', city: 'Istanbul', name: 'Istanbul Airport', country: 'Turkey', lat: 41.2753, lon: 28.7519 },
  { code: 'JFK', city: 'New York', name: 'John F. Kennedy Intl', country: 'United States', lat: 40.6413, lon: -73.7781 },
  { code: 'SFO', city: 'San Francisco', name: 'San Francisco Intl', country: 'United States', lat: 37.6213, lon: -122.3790 },
  { code: 'LAX', city: 'Los Angeles', name: 'Los Angeles Intl', country: 'United States', lat: 33.9416, lon: -118.4085 },
  { code: 'HND', city: 'Tokyo', name: 'Haneda Airport', country: 'Japan', lat: 35.5494, lon: 139.7798 },
  { code: 'ICN', city: 'Seoul', name: 'Incheon International', country: 'South Korea', lat: 37.4602, lon: 126.4407 },
  { code: 'SYD', city: 'Sydney', name: 'Kingsford Smith', country: 'Australia', lat: -33.9399, lon: 151.1753 },
  { code: 'MLE', city: 'Malé', name: 'Velana International', country: 'Maldives', lat: 4.1918, lon: 73.5291 }
];

const AIRLINES = [
  { code: 'AE', name: 'AÉRO Airways', color: 'linear-gradient(135deg, #d9ae3e, #8a6914)', aircraft: 'Airbus A350-900', amenities: ['Wi-Fi', 'Hot Meal', '4K Screen', 'USB-C'] },
  { code: 'EK', name: 'Emirates Luxe', color: 'linear-gradient(135deg, #c81e1e, #7f1d1d)', aircraft: 'Boeing 777-300ER', amenities: ['Wi-Fi', 'Gourmet Meal', 'ice Screen', 'Power'] },
  { code: 'SQ', name: 'Singapore Air', color: 'linear-gradient(135deg, #1d4ed8, #0f172a)', aircraft: 'Airbus A350-900', amenities: ['Wi-Fi', 'Chef Dining', '4K Screen', 'Lounge'] },
  { code: 'QR', name: 'Qatar Airways', color: 'linear-gradient(135deg, #7f1d45, #3f0e22)', aircraft: 'Boeing 787-9', amenities: ['Starlink Wi-Fi', 'Fine Meal', 'Q-Screen', 'Power'] },
  { code: 'EY', name: 'Etihad Airways', color: 'linear-gradient(135deg, #9a7b4f, #4b3a22)', aircraft: 'Boeing 787-10', amenities: ['Wi-Fi', 'Hot Meal', 'E-Box', 'USB-C'] },
  { code: 'AI', name: 'Air India Sovereign', color: 'linear-gradient(135deg, #dc2626, #991b1b)', aircraft: 'Airbus A350-900', amenities: ['Hot Meal', 'Entertainment', 'USB-C'] },
  { code: 'LH', name: 'Lufthansa', color: 'linear-gradient(135deg, #1e3a8a, #0b1636)', aircraft: 'Airbus A340-600', amenities: ['FlyNet Wi-Fi', 'Bistro Meal', 'Power'] },
  { code: 'BA', name: 'British Airways', color: 'linear-gradient(135deg, #2563eb, #1e293b)', aircraft: 'Boeing 787-9', amenities: ['Wi-Fi', 'Meal', 'High Life TV', 'Power'] }
];

const CABIN_CLASSES = [
  {
    id: 'economy',
    name: 'Economy Saver',
    subtitle: 'Essential comfort',
    multiplier: 1,
    seatPitch: '31" seat pitch',
    perks: [
      '7 kg cabin + 15 kg check-in',
      'Standard seat selection',
      'Complimentary meal & drinks',
      'In-flight entertainment'
    ]
  },
  {
    id: 'premium',
    name: 'Premium Economy',
    subtitle: 'Extra space & priority',
    multiplier: 1.52,
    seatPitch: '38" extra legroom',
    ribbon: 'Most Popular',
    ribbonClass: '',
    popular: true,
    perks: [
      '10 kg cabin + 25 kg check-in',
      'Priority check-in & boarding',
      'Chef-curated dining menu',
      'Free date change (1x)'
    ]
  },
  {
    id: 'business',
    name: 'Business Class',
    subtitle: 'Lie-flat serenity',
    multiplier: 2.68,
    seatPitch: '78" lie-flat bed',
    perks: [
      '14 kg cabin + 40 kg check-in',
      'Executive lounge access',
      'Direct aisle access suite',
      'Multi-course gourmet dining'
    ]
  },
  {
    id: 'first',
    name: 'First Class',
    subtitle: 'Private enclosed suite',
    multiplier: 4.15,
    seatPitch: 'Private sliding doors',
    ribbon: 'Ultimate Luxury',
    ribbonClass: 'suite',
    firstClass: true,
    perks: [
      '16 kg cabin + 50 kg check-in',
      'Chauffeur & private lounge',
      'Fine dining & vintage pours',
      '100% refundable flexibility'
    ]
  }
];

const ADDONS = [
  {
    id: 'insurance',
    title: 'Travel Protection',
    desc: 'Medical, delay & baggage loss coverage up to $50,000.',
    priceUsd: 24
  },
  {
    id: 'priority',
    title: 'Fast-Track & Baggage',
    desc: 'Priority security lane plus 10 kg extra checked baggage.',
    priceUsd: 32
  },
  {
    id: 'lounge',
    title: 'Airport Lounge Pass',
    desc: 'Relax with buffet dining, showers, and quiet workspaces.',
    priceUsd: 45
  },
  {
    id: 'carbon',
    title: 'Carbon Offset',
    desc: 'Neutralize your flight footprint via verified green projects.',
    priceUsd: 11
  }
];

const PROMO_CODES = {
  AERO10: { type: 'percent', value: 10, label: '10% off base fare' },
  LUXE50: { type: 'fixed', value: 50, label: '$50 instant discount' }
};
