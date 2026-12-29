/* ==========================================================================
   AÉRO — Firebase & Cloud Firestore Service (Modular Web SDK v11 via CDN)
   ========================================================================== */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import { getAnalytics, isSupported } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-analytics.js';
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';

// Firebase configuration
const firebaseConfig = {
  apiKey: 'AIzaSyCYvYEpjcNjXn3MZuVSp6DkX8ZEyT294F4',
  authDomain: 'flight-ticket-booking-658dc.firebaseapp.com',
  projectId: 'flight-ticket-booking-658dc',
  storageBucket: 'flight-ticket-booking-658dc.firebasestorage.app',
  messagingSenderId: '370289710434',
  appId: '1:370289710434:web:dfc41771e33beb9572083b',
  measurementId: 'G-M337QTW75P'
};

let app = null;
let db = null;
let analytics = null;
let initError = null;

try {
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  isSupported()
    .then((yes) => {
      if (yes) analytics = getAnalytics(app);
    })
    .catch(() => {
      // Analytics is optional and may be blocked in private/local contexts
    });
} catch (err) {
  initError = err;
  console.error('[AÉRO Firebase] Initialization error:', err);
}

const BOOKINGS_COLLECTION = 'bookings';

function serializeBooking(booking) {
  return {
    pnr: booking.pnr,
    status: 'confirmed',
    tripType: booking.tripType,
    currency: booking.currency,
    departDate: booking.departDate,
    returnDate: booking.returnDate || null,
    flight: {
      flightNo: booking.flight.flightNo,
      airlineName: booking.flight.airline.name,
      airlineCode: booking.flight.airline.code,
      aircraft: booking.flight.airline.aircraft,
      fromCode: booking.flight.from.code,
      fromCity: booking.flight.from.city,
      toCode: booking.flight.to.code,
      toCity: booking.flight.to.city,
      depTime: booking.flight.depTime,
      arrTime: booking.flight.arrTime,
      durationMins: booking.flight.durationMins,
      stops: booking.flight.stops,
      stopCity: booking.flight.stopCity || null
    },
    cabin: {
      id: booking.cabin.id,
      name: booking.cabin.name
    },
    passengers: booking.passengers.map((p) => ({
      title: p.title,
      firstName: p.firstName,
      lastName: p.lastName,
      dob: p.dob,
      gender: p.gender,
      passport: p.passport || '',
      seatPref: p.seatPref,
      mealPref: p.mealPref,
      seat: p.seat
    })),
    contact: {
      email: booking.email,
      phone: booking.phone,
      emergencyName: booking.emergencyName || '',
      specialNotes: booking.specialNotes || ''
    },
    addons: booking.addons || [],
    promoCode: booking.promoCode || null,
    pricing: booking.pricing,
    gate: booking.gate,
    terminal: booking.terminal,
    createdAt: serverTimestamp()
  };
}

async function saveBooking(booking) {
  if (!db) {
    throw initError || new Error('Firestore is not initialized.');
  }
  const payload = serializeBooking(booking);
  const docRef = await addDoc(collection(db, BOOKINGS_COLLECTION), payload);
  return { id: docRef.id, pnr: booking.pnr };
}

async function getRecentBookings(maxCount = 20) {
  if (!db) {
    throw initError || new Error('Firestore is not initialized.');
  }
  const q = query(
    collection(db, BOOKINGS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(maxCount)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function getBookingByPnr(pnr) {
  if (!db) {
    throw initError || new Error('Firestore is not initialized.');
  }
  const normalized = (pnr || '').trim().toUpperCase();
  if (!normalized) return null;
  const q = query(
    collection(db, BOOKINGS_COLLECTION),
    where('pnr', '==', normalized),
    limit(1)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const doc = snap.docs[0];
  return { id: doc.id, ...doc.data() };
}

window.AeroDB = {
  isReady: () => Boolean(db),
  projectId: firebaseConfig.projectId,
  saveBooking,
  getRecentBookings,
  getBookingByPnr
};

window.dispatchEvent(new CustomEvent('aero-firebase-ready', { detail: { ready: Boolean(db) } }));
