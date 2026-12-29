/* ==========================================================================
   AÉRO — Interactive Flight Booking Application Logic
   ========================================================================== */

(function () {
  'use strict';

  // -------------------- Application State --------------------
  const state = {
    step: 1,
    maxReachedStep: 1,
    currency: 'USD',
    tripType: 'oneway',
    preferredCabin: 'all',
    from: AIRPORTS[0], // DEL
    to: AIRPORTS[7],   // DXB
    departDate: '',
    returnDate: '',
    adults: 1,
    children: 0,
    flights: [],
    sortBy: 'recommended',
    stopsFilter: 'all',
    expandedFlightId: null,
    selectedFlight: null,
    selectedCabin: null,
    selectedAddons: new Set(),
    appliedPromo: null,
    booking: null
  };

  // -------------------- Utility Functions --------------------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function formatMoney(usdAmount) {
    const cfg = CURRENCY_CONFIG[state.currency];
    const converted = Math.round(usdAmount * cfg.rate);
    return `${cfg.symbol}${converted.toLocaleString('en-US')}`;
  }

  function showToast(message, type = 'info') {
    const container = $('#toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(20px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 3200);
  }

  function formatDateNice(iso) {
    if (!iso) return '';
    const d = new Date(`${iso}T12:00:00`);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatDayName(iso) {
    if (!iso) return 'Flexible dates';
    const d = new Date(`${iso}T12:00:00`);
    return d.toLocaleDateString('en-US', { weekday: 'long' });
  }

  function getTotalPax() {
    return state.adults + state.children;
  }

  function haversineKm(a, b) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(b.lat - a.lat);
    const dLon = toRad(b.lon - a.lon);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function formatDuration(totalMinutes) {
    const hrs = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return `${hrs}h ${mins.toString().padStart(2, '0')}m`;
  }

  function padTime(h, m) {
    return `${(h % 24).toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  }

  function seededRandom(seed) {
    let s = seed;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function generatePNR() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = 'AERO-';
    for (let i = 0; i < 5; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  // -------------------- Ambient Stars --------------------
  function initStars() {
    const container = $('#starsContainer');
    const count = 46;
    for (let i = 0; i < count; i++) {
      const star = document.createElement('span');
      star.className = 'star';
      const size = Math.random() * 2.2 + 1;
      star.style.width = `${size}px`;
      star.style.height = `${size}px`;
      star.style.left = `${Math.random() * 100}%`;
      star.style.top = `${Math.random() * 100}%`;
      star.style.setProperty('--dur', `${(Math.random() * 4 + 2.5).toFixed(1)}s`);
      star.style.setProperty('--delay', `${(Math.random() * 5).toFixed(1)}s`);
      container.appendChild(star);
    }
  }

  // -------------------- Navigation & Stepper --------------------
  function goToStep(stepNum) {
    state.step = stepNum;
    if (stepNum > state.maxReachedStep) {
      state.maxReachedStep = stepNum;
    }

    const viewMap = {
      1: '#view-search',
      2: '#view-flights',
      3: '#view-passengers',
      4: '#view-confirmation'
    };

    $$('.view-section').forEach((sec) => sec.classList.remove('active'));
    const target = $(viewMap[stepNum]);
    if (target) target.classList.add('active');

    $$('.step-item').forEach((btn) => {
      const n = Number(btn.dataset.step);
      btn.classList.remove('active', 'completed');
      if (n === stepNum) {
        btn.classList.add('active');
      } else if (n < stepNum) {
        btn.classList.add('completed');
      }
      btn.disabled = n > state.maxReachedStep || (state.step === 4 && n < 4 && n > 1);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // -------------------- Airport Display & Autocomplete --------------------
  function syncAirportInputs() {
    $('#fromInput').value = state.from.city;
    $('#fromCodeBadge').textContent = state.from.code;
    $('#fromSub').textContent = `${state.from.name}, ${state.from.country}`;

    $('#toInput').value = state.to.city;
    $('#toCodeBadge').textContent = state.to.code;
    $('#toSub').textContent = `${state.to.name}, ${state.to.country}`;
  }

  function setupAutocomplete(inputEl, dropdownEl, type) {
    function renderDropdown(query) {
      const q = (query || '').trim().toLowerCase();
      const filtered = AIRPORTS.filter(
        (a) =>
          !q ||
          a.city.toLowerCase().includes(q) ||
          a.code.toLowerCase().includes(q) ||
          a.country.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q)
      ).slice(0, 8);

      if (filtered.length === 0) {
        dropdownEl.innerHTML = `<div class="ac-item"><span class="ac-name">No airports found matching "${q}"</span></div>`;
        return;
      }

      dropdownEl.innerHTML = filtered
        .map(
          (a) => `
          <div class="ac-item" data-code="${a.code}" role="option">
            <div>
              <div class="ac-city">${a.city}, ${a.country}</div>
              <div class="ac-name">${a.name}</div>
            </div>
            <span class="ac-code">${a.code}</span>
          </div>`
        )
        .join('');

      $$('.ac-item[data-code]', dropdownEl).forEach((item) => {
        item.addEventListener('mousedown', (e) => {
          e.preventDefault();
          const chosen = AIRPORTS.find((x) => x.code === item.dataset.code);
          if (chosen) {
            state[type] = chosen;
            syncAirportInputs();
            dropdownEl.classList.remove('open');
          }
        });
      });
    }

    inputEl.addEventListener('focus', () => {
      inputEl.select();
      renderDropdown('');
      dropdownEl.classList.add('open');
    });

    inputEl.addEventListener('input', () => {
      renderDropdown(inputEl.value);
      dropdownEl.classList.add('open');
    });

    inputEl.addEventListener('blur', () => {
      setTimeout(() => {
        dropdownEl.classList.remove('open');
        syncAirportInputs();
      }, 150);
    });
  }

  // -------------------- Dates & Travelers --------------------
  function initDates() {
    const today = new Date();
    const depart = new Date(today);
    depart.setDate(today.getDate() + 3);
    const ret = new Date(depart);
    ret.setDate(depart.getDate() + 5);

    const toIso = (d) => d.toISOString().split('T')[0];
    state.departDate = toIso(depart);
    state.returnDate = toIso(ret);

    const departInput = $('#departDate');
    const returnInput = $('#returnDate');
    departInput.min = toIso(today);
    departInput.value = state.departDate;
    returnInput.min = state.departDate;
    returnInput.value = state.returnDate;

    $('#departDaySub').textContent = formatDayName(state.departDate);
    $('#returnDaySub').textContent = formatDayName(state.returnDate);

    departInput.addEventListener('change', () => {
      state.departDate = departInput.value;
      $('#departDaySub').textContent = formatDayName(state.departDate);
      returnInput.min = state.departDate;
      if (state.returnDate < state.departDate) {
        state.returnDate = state.departDate;
        returnInput.value = state.returnDate;
        $('#returnDaySub').textContent = formatDayName(state.returnDate);
      }
    });

    returnInput.addEventListener('change', () => {
      state.returnDate = returnInput.value;
      $('#returnDaySub').textContent = formatDayName(state.returnDate);
    });
  }

  function updatePaxUI() {
    const total = getTotalPax();
    $('#adultsCount').textContent = state.adults;
    $('#childrenCount').textContent = state.children;
    $('#paxSummaryText').textContent = `${total} Passenger${total > 1 ? 's' : ''}`;

    const parts = [`${state.adults} Adult${state.adults > 1 ? 's' : ''}`];
    if (state.children > 0) {
      parts.push(`${state.children} Child${state.children > 1 ? 'ren' : ''}`);
    }
    $('#paxSub').textContent = parts.join(', ');

    $('[data-pax="adults"][data-delta="-1"]').disabled = state.adults <= 1;
    $('[data-pax="children"][data-delta="-1"]').disabled = state.children <= 0;
  }

  // -------------------- Flight Generator --------------------
  function generateFlights() {
    const distKm = Math.max(420, haversineKm(state.from, state.to));
    const seedStr = `${state.from.code}${state.to.code}${state.departDate}`;
    let seed = 0;
    for (let i = 0; i < seedStr.length; i++) {
      seed += seedStr.charCodeAt(i) * (i + 7);
    }
    const rand = seededRandom(seed);

    const baseDirectMinutes = Math.round((distKm / 780) * 60 + 42);
    const baseUsdPerKm = distKm < 1500 ? 0.14 : distKm < 4500 ? 0.095 : 0.078;
    const tripMult = state.tripType === 'roundtrip' ? 1.82 : 1;
    const rawBaseFare = Math.max(88, Math.round(distKm * baseUsdPerKm * tripMult));

    const hubPool = ['DXB', 'DOH', 'SIN', 'IST', 'FRA', 'LHR', 'AMS'].filter(
      (c) => c !== state.from.code && c !== state.to.code
    );

    const shuffledAirlines = [...AIRLINES].sort(() => rand() - 0.5).slice(0, 6);

    const flights = shuffledAirlines.map((airline, idx) => {
      const isNonStop = idx < 4 || distKm < 2600 ? rand() > 0.22 : rand() > 0.55;
      const stops = isNonStop ? 0 : 1;
      const stopCity = stops ? hubPool[Math.floor(rand() * hubPool.length)] : null;
      const layoverMins = stops ? Math.round(75 + rand() * 145) : 0;
      const durationMins = baseDirectMinutes + Math.round((rand() - 0.3) * 28) + layoverMins;

      const depHour = 5 + idx * 3 + Math.floor(rand() * 2);
      const depMin = [0, 15, 25, 35, 45, 55][Math.floor(rand() * 6)];
      const totalDepMins = (depHour % 24) * 60 + depMin;
      const totalArrMins = totalDepMins + durationMins;
      const dayOffset = Math.floor(totalArrMins / 1440);

      const priceFactor = 0.86 + rand() * 0.42 + (stops === 0 ? 0.08 : -0.06);
      const economyUsd = Math.round(rawBaseFare * priceFactor);

      const flightNo = `${airline.code}-${104 + Math.floor(rand() * 880)}`;

      const seatsByCabin = {
        economy: Math.floor(rand() * 9) + 3,
        premium: Math.floor(rand() * 6) + 2,
        business: Math.floor(rand() * 5) + 1,
        first: Math.floor(rand() * 3) + 1
      };

      return {
        id: `${airline.code}-${idx}-${Date.now()}`,
        airline,
        flightNo,
        from: state.from,
        to: state.to,
        depTime: padTime(depHour, depMin),
        arrTime: padTime(Math.floor(totalArrMins / 60), totalArrMins % 60),
        depMinutes: totalDepMins,
        dayOffset,
        durationMins,
        stops,
        stopCity,
        economyUsd,
        seatsByCabin,
        badge: null
      };
    });

    // Assign Best / Fastest / Cheapest badges
    const cheapest = flights.reduce((a, b) => (a.economyUsd < b.economyUsd ? a : b));
    const fastest = flights.reduce((a, b) => (a.durationMins < b.durationMins ? a : b));
    cheapest.badge = { label: 'Best Value', cls: 'badge-cheap' };
    if (fastest.id !== cheapest.id) {
      fastest.badge = { label: 'Fastest', cls: 'badge-fast' };
    }
    const bestOverall = flights.find((f) => f.stops === 0 && !f.badge) || flights[0];
    if (!bestOverall.badge) {
      bestOverall.badge = { label: 'Recommended', cls: 'badge-best' };
    }

    state.flights = flights;
    state.expandedFlightId = null;
  }

  // -------------------- Render Flights List --------------------
  function renderResultsHeader() {
    $('#resFromCode').textContent = state.from.code;
    $('#resFromCity').textContent = state.from.city;
    $('#resToCode').textContent = state.to.code;
    $('#resToCity').textContent = state.to.city;

    const dateLabel =
      state.tripType === 'roundtrip'
        ? `${formatDateNice(state.departDate)} – ${formatDateNice(state.returnDate)}`
        : formatDateNice(state.departDate);
    $('#resDateChip').textContent = dateLabel;
    $('#resPaxChip').textContent = `${getTotalPax()} Passenger${getTotalPax() > 1 ? 's' : ''}`;
    $('#resTripChip').textContent = state.tripType === 'roundtrip' ? 'Round Trip' : 'One Way';
  }

  function getFilteredSortedFlights() {
    let list = [...state.flights];
    if (state.stopsFilter !== 'all') {
      const targetStops = Number(state.stopsFilter);
      list = list.filter((f) => f.stops === targetStops);
    }

    switch (state.sortBy) {
      case 'cheapest':
        list.sort((a, b) => a.economyUsd - b.economyUsd);
        break;
      case 'fastest':
        list.sort((a, b) => a.durationMins - b.durationMins);
        break;
      case 'earliest':
        list.sort((a, b) => a.depMinutes - b.depMinutes);
        break;
      default:
        list.sort((a, b) => a.economyUsd * 0.7 + a.durationMins * 0.5 - (b.economyUsd * 0.7 + b.durationMins * 0.5));
    }
    return list;
  }

  function renderFlights() {
    const listEl = $('#flightsList');
    const items = getFilteredSortedFlights();
    $('#resultsCount').textContent = `${items.length} flight${items.length !== 1 ? 's' : ''} found`;

    if (items.length === 0) {
      listEl.innerHTML = `
        <div class="glass-panel" style="padding: 48px 24px; text-align: center; border-radius: 24px;">
          <h3 style="margin-bottom: 8px;">No flights match this filter</h3>
          <p style="color: var(--text-secondary); font-size: 0.9rem;">Try selecting "All Stops" to view all available departures.</p>
        </div>`;
      return;
    }

    const totalPax = getTotalPax();
    const checkIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

    listEl.innerHTML = items
      .map((f, idx) => {
        const isExpanded = state.expandedFlightId === f.id;
        const fromPricePerPax =
          state.preferredCabin !== 'all'
            ? Math.round(f.economyUsd * CABIN_CLASSES.find((c) => c.id === state.preferredCabin).multiplier)
            : f.economyUsd;

        const displayPrice = fromPricePerPax * totalPax;
        const stopsLabel = f.stops === 0 ? 'Non-stop' : `1 Stop via ${f.stopCity}`;

        return `
        <article class="flight-card glass-panel ${isExpanded ? 'expanded' : ''}" data-flight-id="${f.id}" style="--delay: ${idx * 70}ms">
          <div class="flight-main-row">
            <div class="airline-info">
              <div class="airline-logo" style="background: ${f.airline.color}">${f.airline.code}</div>
              <div>
                <div class="airline-name">${f.airline.name}</div>
                <div class="flight-code">${f.flightNo} · ${f.airline.aircraft}</div>
                ${f.badge ? `<span class="badge-tag ${f.badge.cls}">${f.badge.label}</span>` : ''}
              </div>
            </div>

            <div>
              <div class="flight-timeline">
                <div class="time-block">
                  <div class="time-val">${f.depTime}</div>
                  <div class="airport-code">${f.from.code}</div>
                </div>

                <div class="duration-track">
                  <span class="duration-text">${formatDuration(f.durationMins)}</span>
                  <div class="track-line">
                    <span class="track-dot left"></span>
                    ${f.stops > 0 ? '<span class="track-stop-dot"></span>' : ''}
                    <svg class="track-plane" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>
                    </svg>
                    <span class="track-dot right"></span>
                  </div>
                  <span class="stops-text ${f.stops > 0 ? 'has-stop' : ''}">${stopsLabel}</span>
                </div>

                <div class="time-block end">
                  <div class="time-val">${f.arrTime}${f.dayOffset > 0 ? `<span class="day-plus">+${f.dayOffset}</span>` : ''}</div>
                  <div class="airport-code">${f.to.code}</div>
                </div>
              </div>

              <div class="amenities-row">
                ${f.airline.amenities.map((am) => `<span class="amenity-chip">${am}</span>`).join('')}
              </div>
            </div>

            <div class="flight-price-col">
              <div>
                <div class="price-from-label">${state.preferredCabin === 'all' ? 'From' : CABIN_CLASSES.find((c) => c.id === state.preferredCabin).name}</div>
                <div class="price-amount">${formatMoney(displayPrice)}</div>
                <div class="price-note">${totalPax > 1 ? `Total for ${totalPax} travelers` : 'Per traveler · incl. base'}</div>
              </div>
              <button type="button" class="select-flight-btn" data-toggle-flight="${f.id}">
                <span>${isExpanded ? 'Hide Classes' : 'Select Class'}</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M6 9l6 6 6-6"/>
                </svg>
              </button>
            </div>
          </div>

          <!-- Expandable Cabin Classes Selector -->
          <div class="cabin-drawer">
            <div class="cabin-drawer-inner">
              <div class="cabin-drawer-content">
                <div class="cabin-drawer-header">
                  <h4>Choose your cabin experience</h4>
                  <span>Prices shown for ${totalPax} passenger${totalPax > 1 ? 's' : ''} (${state.tripType === 'roundtrip' ? 'round trip' : 'one way'})</span>
                </div>
                <div class="cabin-grid">
                  ${CABIN_CLASSES.map((c) => {
                    const cabinTotalUsd = Math.round(f.economyUsd * c.multiplier) * totalPax;
                    const seatsLeft = f.seatsByCabin[c.id];
                    return `
                    <div class="cabin-card ${c.popular ? 'popular' : ''} ${c.firstClass ? 'first-class' : ''}" data-choose-flight="${f.id}" data-choose-cabin="${c.id}">
                      ${c.ribbon ? `<span class="cabin-ribbon ${c.ribbonClass}">${c.ribbon}</span>` : ''}
                      <div>
                        <div class="cabin-tier-name">${c.name}</div>
                        <div class="cabin-tier-sub">${c.subtitle} · ${c.seatPitch}</div>
                        <div class="cabin-price">${formatMoney(cabinTotalUsd)}</div>
                        <div class="cabin-seats-left ${seatsLeft <= 3 ? 'low' : ''}">${seatsLeft} seat${seatsLeft > 1 ? 's' : ''} remaining</div>
                        <ul class="cabin-perks">
                          ${c.perks.map((p) => `<li>${checkIcon}<span>${p}</span></li>`).join('')}
                        </ul>
                      </div>
                      <button type="button" class="cabin-choose-btn">Select ${c.name.split(' ')[0]}</button>
                    </div>`;
                  }).join('')}
                </div>
              </div>
            </div>
          </div>
        </article>`;
      })
      .join('');

    // Wire toggle buttons
    $$('[data-toggle-flight]', listEl).forEach((btn) => {
      btn.addEventListener('click', () => {
        const fid = btn.dataset.toggleFlight;
        state.expandedFlightId = state.expandedFlightId === fid ? null : fid;
        $$('.flight-card', listEl).forEach((card) => {
          const match = card.dataset.flightId === state.expandedFlightId;
          card.classList.toggle('expanded', match);
          const span = card.querySelector('[data-toggle-flight] span');
          if (span) span.textContent = match ? 'Hide Classes' : 'Select Class';
        });
      });
    });

    // Wire cabin selection cards
    $$('[data-choose-cabin]', listEl).forEach((card) => {
      card.addEventListener('click', () => {
        const flight = state.flights.find((x) => x.id === card.dataset.chooseFlight);
        const cabin = CABIN_CLASSES.find((x) => x.id === card.dataset.chooseCabin);
        if (!flight || !cabin) return;

        state.selectedFlight = flight;
        state.selectedCabin = cabin;
        state.selectedAddons.clear();
        state.appliedPromo = null;

        renderPassengerForms();
        renderAddons();
        renderFareSummary();
        goToStep(3);
      });
    });
  }

  // -------------------- Step 3: Passenger Forms & Fare Summary --------------------
  function renderPassengerForms() {
    const container = $('#passengerFormsContainer');
    const isIntl = state.from.country !== state.to.country;
    const paxList = [];

    for (let i = 1; i <= state.adults; i++) {
      paxList.push({ type: 'Adult', index: i, num: paxList.length + 1 });
    }
    for (let i = 1; i <= state.children; i++) {
      paxList.push({ type: 'Child', index: i, num: paxList.length + 1 });
    }

    container.innerHTML = paxList
      .map(
        (p) => `
      <div class="form-card glass-panel passenger-block" data-pax-index="${p.num}" data-pax-type="${p.type}">
        <div class="form-card-header">
          <div class="form-card-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
          </div>
          <div>
            <h3>Passenger ${p.num} · ${p.type} ${p.index}</h3>
            <p>${isIntl ? 'International route — passport details recommended.' : 'Domestic route — name as on government ID.'}</p>
          </div>
        </div>

        <div class="form-grid-3">
          <div class="input-group">
            <label for="paxTitle${p.num}">Title *</label>
            <select id="paxTitle${p.num}" name="title" required>
              <option value="Mr">Mr</option>
              <option value="Ms">Ms</option>
              <option value="Mrs">Mrs</option>
              <option value="Dr">Dr</option>
            </select>
          </div>
          <div class="input-group">
            <label for="paxFirst${p.num}">First Name *</label>
            <input type="text" id="paxFirst${p.num}" name="firstName" placeholder="e.g. Aarav" required />
            <span class="error-msg"></span>
          </div>
          <div class="input-group">
            <label for="paxLast${p.num}">Last Name *</label>
            <input type="text" id="paxLast${p.num}" name="lastName" placeholder="e.g. Sharma" required />
            <span class="error-msg"></span>
          </div>
        </div>

        <div class="form-grid-2" style="margin-top: 14px;">
          <div class="input-group">
            <label for="paxDob${p.num}">Date of Birth *</label>
            <input type="date" id="paxDob${p.num}" name="dob" required />
            <span class="error-msg"></span>
          </div>
          <div class="input-group">
            <label for="paxGender${p.num}">Gender *</label>
            <select id="paxGender${p.num}" name="gender" required>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Non-binary / Other</option>
            </select>
          </div>
        </div>

        <div class="form-grid-3" style="margin-top: 14px; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));">
          <div class="input-group">
            <label for="paxPassport${p.num}">Passport Number ${isIntl ? '*' : '(Optional)'}</label>
            <input type="text" id="paxPassport${p.num}" name="passport" placeholder="e.g. M1234567" ${isIntl ? 'required' : ''} />
            <span class="error-msg"></span>
          </div>
          <div class="input-group">
            <label for="paxSeat${p.num}">Seat Preference</label>
            <select id="paxSeat${p.num}" name="seatPref">
              <option value="Window">Window Seat</option>
              <option value="Aisle">Aisle Seat</option>
              <option value="Any">No Preference</option>
            </select>
          </div>
          <div class="input-group">
            <label for="paxMeal${p.num}">Meal Preference</label>
            <select id="paxMeal${p.num}" name="mealPref">
              <option value="Regular">Chef's Regular</option>
              <option value="Vegetarian">Vegetarian</option>
              <option value="Vegan">Vegan</option>
              <option value="Halal">Halal</option>
              <option value="Jain">Jain Meal</option>
              <option value="Gluten-Free">Gluten-Free</option>
            </select>
          </div>
        </div>
      </div>`
      )
      .join('');
  }

  function renderAddons() {
    const grid = $('#addonsGrid');
    grid.innerHTML = ADDONS.map(
      (a) => `
      <button type="button" class="addon-card ${state.selectedAddons.has(a.id) ? 'selected' : ''}" data-addon-id="${a.id}">
        <div>
          <div class="addon-title">${a.title}</div>
          <div class="addon-desc">${a.desc}</div>
        </div>
        <span class="addon-price">+${formatMoney(a.priceUsd)}</span>
      </button>`
    ).join('');

    $$('.addon-card', grid).forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.addonId;
        if (state.selectedAddons.has(id)) {
          state.selectedAddons.delete(id);
          card.classList.remove('selected');
        } else {
          state.selectedAddons.add(id);
          card.classList.add('selected');
        }
        renderFareSummary();
      });
    });
  }

  function calculateTotals() {
    const totalPax = getTotalPax();
    const basePerPaxUsd = Math.round(state.selectedFlight.economyUsd * state.selectedCabin.multiplier);
    const baseFareUsd = basePerPaxUsd * totalPax;
    const taxesUsd = Math.round(baseFareUsd * 0.14);

    let addonsUsd = 0;
    state.selectedAddons.forEach((id) => {
      const found = ADDONS.find((a) => a.id === id);
      if (found) addonsUsd += found.priceUsd * totalPax;
    });

    let discountUsd = 0;
    if (state.appliedPromo) {
      if (state.appliedPromo.type === 'percent') {
        discountUsd = Math.round((baseFareUsd * state.appliedPromo.value) / 100);
      } else {
        discountUsd = state.appliedPromo.value;
      }
    }

    const totalUsd = Math.max(0, baseFareUsd + taxesUsd + addonsUsd - discountUsd);
    return { baseFareUsd, taxesUsd, addonsUsd, discountUsd, totalUsd, totalPax };
  }

  function renderFareSummary() {
    if (!state.selectedFlight || !state.selectedCabin) return;
    const f = state.selectedFlight;
    const c = state.selectedCabin;
    const t = calculateTotals();

    $('#fareSummaryCard').innerHTML = `
      <h3 class="summary-title">Fare Summary</h3>
      <div class="summary-flight-box">
        <div class="summary-route">
          <span>${f.from.code}</span>
          <span class="summary-route-arrow">── ✈ ──</span>
          <span>${f.to.code}</span>
        </div>
        <div class="summary-flight-meta">
          <div>${f.airline.name} · ${f.flightNo}</div>
          <div>${formatDateNice(state.departDate)} · ${f.depTime} → ${f.arrTime}</div>
          <div>${formatDuration(f.durationMins)} · ${f.stops === 0 ? 'Non-stop' : `1 Stop (${f.stopCity})`}</div>
        </div>
        <span class="summary-cabin-pill">${c.name}</span>
      </div>

      <div class="promo-row">
        <input type="text" id="promoInput" placeholder="Promo code (AERO10)" value="${state.appliedPromo ? state.appliedPromo.code : ''}" />
        <button type="button" class="promo-apply-btn" id="applyPromoBtn">${state.appliedPromo ? 'Applied' : 'Apply'}</button>
      </div>

      <div class="fare-lines">
        <div class="fare-line">
          <span>Base Fare (${t.totalPax} pax)</span>
          <span>${formatMoney(t.baseFareUsd)}</span>
        </div>
        <div class="fare-line">
          <span>Taxes &amp; Airport Fees</span>
          <span>${formatMoney(t.taxesUsd)}</span>
        </div>
        ${
          t.addonsUsd > 0
            ? `<div class="fare-line">
                <span>Travel Upgrades</span>
                <span>${formatMoney(t.addonsUsd)}</span>
              </div>`
            : ''
        }
        ${
          t.discountUsd > 0
            ? `<div class="fare-line discount">
                <span>Promo (${state.appliedPromo.code})</span>
                <span>−${formatMoney(t.discountUsd)}</span>
              </div>`
            : ''
        }
      </div>

      <div class="fare-total-row">
        <span class="fare-total-label">Total Payable</span>
        <span class="fare-total-amount">${formatMoney(t.totalUsd)}</span>
      </div>
      <p class="summary-note">Instant digital boarding pass · Demo checkout</p>
    `;

    $('#applyPromoBtn').addEventListener('click', () => {
      const code = $('#promoInput').value.trim().toUpperCase();
      if (!code) return;
      if (PROMO_CODES[code]) {
        state.appliedPromo = { code, ...PROMO_CODES[code] };
        showToast(`Promo ${code} applied: ${PROMO_CODES[code].label}!`, 'success');
        renderFareSummary();
      } else {
        showToast('Invalid promo code. Try AERO10 or LUXE50.', 'error');
      }
    });
  }

  // -------------------- Validation & Submit --------------------
  function validatePassengerForm() {
    let valid = true;
    let firstInvalid = null;

    function flag(input, msg) {
      input.classList.add('invalid');
      const err = input.closest('.input-group')?.querySelector('.error-msg');
      if (err) err.textContent = msg;
      if (!firstInvalid) firstInvalid = input;
      valid = false;
    }

    function clear(input) {
      input.classList.remove('invalid');
      const err = input.closest('.input-group')?.querySelector('.error-msg');
      if (err) err.textContent = '';
    }

    $$('.passenger-block').forEach((block) => {
      const first = block.querySelector('[name="firstName"]');
      const last = block.querySelector('[name="lastName"]');
      const dob = block.querySelector('[name="dob"]');
      const passport = block.querySelector('[name="passport"]');

      if (!first.value.trim()) flag(first, 'First name is required');
      else clear(first);

      if (!last.value.trim()) flag(last, 'Last name is required');
      else clear(last);

      if (!dob.value) flag(dob, 'Date of birth is required');
      else clear(dob);

      if (passport.hasAttribute('required') && passport.value.trim().length < 5) {
        flag(passport, 'Valid passport number required');
      } else {
        clear(passport);
      }
    });

    const email = $('#contactEmail');
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(email.value.trim())) flag(email, 'Enter a valid email address');
    else clear(email);

    const phone = $('#contactPhone');
    const digits = phone.value.replace(/\D/g, '');
    if (digits.length < 7) flag(phone, 'Enter a valid mobile number');
    else clear(phone);

    const terms = $('#termsCheck');
    const termsErr = $('#termsError');
    if (!terms.checked) {
      termsErr.textContent = 'Please agree to the terms to continue.';
      if (!firstInvalid) firstInvalid = terms;
      valid = false;
    } else {
      termsErr.textContent = '';
    }

    if (!valid && firstInvalid) {
      firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast('Please complete all required passenger fields.', 'error');
    }

    return valid;
  }

  function assignSeat(seatPref, cabinId, index) {
    const rowBase =
      cabinId === 'first' ? 1 : cabinId === 'business' ? 6 : cabinId === 'premium' ? 14 : 21;
    const row = rowBase + Math.floor(index / 2);
    const letter = seatPref === 'Window' ? (index % 2 === 0 ? 'A' : 'F') : seatPref === 'Aisle' ? (index % 2 === 0 ? 'C' : 'D') : 'B';
    return `${row}${letter}`;
  }

  function generateBarcodeBars() {
    const widths = [2, 1, 3, 1, 2, 2, 1, 1, 3, 1, 2, 1, 1, 2, 3, 1, 2, 1, 2, 2, 1, 3, 1, 1, 2];
    return widths.map((w) => `<span class="bc-bar" style="width:${w}px"></span>`).join('');
  }

  function renderConfirmation() {
    const b = state.booking;
    const f = b.flight;
    const c = b.cabin;

    $('#pnrValue').textContent = b.pnr;
    $('#confirmEmailNote').textContent = `E-ticket & boarding pass prepared for ${b.email} (${b.phone}).`;

    $('#boardingPassesWrap').innerHTML = b.passengers
      .map(
        (p, idx) => `
      <div class="boarding-pass" style="animation-delay: ${idx * 120}ms">
        <div class="bp-main">
          <div class="bp-header">
            <div class="bp-airline">
              <div class="airline-logo" style="background: ${f.airline.color}; width: 38px; height: 38px; font-size: 0.78rem;">${f.airline.code}</div>
              <div>
                <div class="bp-airline-name">${f.airline.name}</div>
                <div class="flight-code">${f.flightNo} · ${f.airline.aircraft}</div>
              </div>
            </div>
            <span class="bp-class-badge">${c.name}</span>
          </div>

          <div class="bp-route">
            <div>
              <div class="bp-code">${f.from.code}</div>
              <div class="bp-city">${f.from.city}</div>
            </div>
            <div class="bp-mid">
              <svg viewBox="0 0 24 24" fill="currentColor" style="width: 18px; height: 18px; transform: rotate(90deg);">
                <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>
              </svg>
              <div class="bp-mid-line"></div>
              <div class="bp-mid-dur">${formatDuration(f.durationMins)}</div>
            </div>
            <div style="text-align: right;">
              <div class="bp-code">${f.to.code}</div>
              <div class="bp-city">${f.to.city}</div>
            </div>
          </div>

          <div class="bp-grid">
            <div>
              <div class="bp-label">Passenger</div>
              <div class="bp-val">${p.title} ${p.firstName} ${p.lastName}</div>
            </div>
            <div>
              <div class="bp-label">Date</div>
              <div class="bp-val">${formatDateNice(state.departDate)}</div>
            </div>
            <div>
              <div class="bp-label">Departure</div>
              <div class="bp-val mono">${f.depTime}</div>
            </div>
            <div>
              <div class="bp-label">Gate / Terminal</div>
              <div class="bp-val mono">${b.gate} · T${b.terminal}</div>
            </div>
          </div>
        </div>

        <div class="bp-stub">
          <div>
            <div class="bp-label">Seat</div>
            <div class="bp-stub-seat">${p.seat}</div>
          </div>
          <div style="margin: 12px 0;">
            <div class="bp-label">Boarding Ref</div>
            <div class="bp-val mono" style="font-size: 0.85rem;">${b.pnr}</div>
          </div>
          <div class="bp-barcode" aria-hidden="true">
            ${generateBarcodeBars()}
          </div>
        </div>
      </div>`
      )
      .join('');
  }

  // -------------------- Event Bindings --------------------
  function initEvents() {
    // Currency toggle
    $$('.currency-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.currency = btn.dataset.currency;
        $$('.currency-btn').forEach((b) => b.classList.toggle('active', b === btn));
        if (state.flights.length) renderFlights();
        if (state.step === 3) {
          renderAddons();
          renderFareSummary();
        }
      });
    });

    // Stepper navigation
    $$('.step-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const n = Number(btn.dataset.step);
        if (!btn.disabled) goToStep(n);
      });
    });

    // Brand logo resets to step 1
    $('#brandLogo').addEventListener('click', (e) => {
      e.preventDefault();
      goToStep(1);
    });

    // Trip type slider toggle
    $$('.trip-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tripType = btn.dataset.trip;
        $$('.trip-btn').forEach((b) => b.classList.toggle('active', b === btn));
        const toggle = btn.closest('.trip-toggle');
        toggle.classList.toggle('roundtrip', state.tripType === 'roundtrip');
        $('#returnFieldBox').classList.toggle('hidden', state.tripType !== 'roundtrip');
      });
    });

    // Cabin quick pills
    $$('.cabin-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        state.preferredCabin = pill.dataset.cabin;
        $$('.cabin-pill').forEach((p) => p.classList.toggle('active', p === pill));
      });
    });

    // Swap button
    $('#swapAirportsBtn').addEventListener('click', function () {
      this.classList.toggle('rotated');
      const tmp = state.from;
      state.from = state.to;
      state.to = tmp;
      syncAirportInputs();
    });

    // Travelers popover
    const paxBox = $('#paxFieldBox');
    $('#paxTrigger').addEventListener('click', (e) => {
      e.stopPropagation();
      paxBox.classList.toggle('open');
    });
    $('#paxDoneBtn').addEventListener('click', () => paxBox.classList.remove('open'));
    document.addEventListener('click', (e) => {
      if (!paxBox.contains(e.target)) paxBox.classList.remove('open');
    });

    $$('.qty-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.pax;
        const delta = Number(btn.dataset.delta);
        const total = getTotalPax();
        if (delta > 0 && total >= 6) {
          showToast('Maximum 6 passengers per online booking.', 'info');
          return;
        }
        state[type] = Math.max(type === 'adults' ? 1 : 0, state[type] + delta);
        updatePaxUI();
      });
    });

    // Popular routes chips
    $$('.route-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const from = AIRPORTS.find((a) => a.code === chip.dataset.from);
        const to = AIRPORTS.find((a) => a.code === chip.dataset.to);
        if (from && to) {
          state.from = from;
          state.to = to;
          syncAirportInputs();
          $('#searchForm').requestSubmit();
        }
      });
    });

    // Search submit
    $('#searchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (state.from.code === state.to.code) {
        $('#toFieldBox').classList.remove('shake');
        void $('#toFieldBox').offsetWidth;
        $('#toFieldBox').classList.add('shake');
        showToast('Departure and destination airports must be different.', 'error');
        return;
      }

      generateFlights();
      renderResultsHeader();
      goToStep(2);

      // Brief cinematic search animation
      $('#flightsLoading').classList.remove('hidden');
      $('#flightsList').classList.add('hidden');
      $('#loadingRouteText').textContent = `${state.from.code} → ${state.to.code} · Comparing fares across 4 cabin classes`;

      setTimeout(() => {
        $('#flightsLoading').classList.add('hidden');
        $('#flightsList').classList.remove('hidden');
        renderFlights();
      }, 650);
    });

    // Modify search & back buttons
    $('#modifySearchBtn').addEventListener('click', () => goToStep(1));
    $('#backToFlightsBtn').addEventListener('click', () => goToStep(2));

    // Sort & stop filters
    $$('.sort-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        state.sortBy = pill.dataset.sort;
        $$('.sort-pill').forEach((p) => p.classList.toggle('active', p === pill));
        renderFlights();
      });
    });

    $$('.filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.stopsFilter = chip.dataset.stops;
        $$('.filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
        renderFlights();
      });
    });

    // Passenger form submit
    $('#passengerForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validatePassengerForm()) return;

      const passengers = $$('.passenger-block').map((block, idx) => {
        const seatPref = block.querySelector('[name="seatPref"]').value;
        return {
          title: block.querySelector('[name="title"]').value,
          firstName: block.querySelector('[name="firstName"]').value.trim(),
          lastName: block.querySelector('[name="lastName"]').value.trim(),
          dob: block.querySelector('[name="dob"]').value,
          gender: block.querySelector('[name="gender"]').value,
          passport: block.querySelector('[name="passport"]').value.trim(),
          seatPref,
          mealPref: block.querySelector('[name="mealPref"]').value,
          seat: assignSeat(seatPref, state.selectedCabin.id, idx)
        };
      });

      const gates = ['A12', 'B04', 'C18', 'D07', 'E22', 'A08'];
      const pricing = calculateTotals();
      state.booking = {
        pnr: generatePNR(),
        tripType: state.tripType,
        currency: state.currency,
        departDate: state.departDate,
        returnDate: state.tripType === 'roundtrip' ? state.returnDate : null,
        flight: state.selectedFlight,
        cabin: state.selectedCabin,
        passengers,
        email: $('#contactEmail').value.trim(),
        phone: `${$('#countryCode').value} ${$('#contactPhone').value.trim()}`,
        emergencyName: $('#emergencyName').value.trim(),
        specialNotes: $('#specialNotes').value.trim(),
        addons: Array.from(state.selectedAddons),
        promoCode: state.appliedPromo ? state.appliedPromo.code : null,
        pricing,
        gate: gates[Math.floor(Math.random() * gates.length)],
        terminal: Math.floor(Math.random() * 3) + 1
      };

      const overlay = $('#processingOverlay');
      overlay.classList.remove('hidden');

      const syncPill = $('#dbSyncPill');
      const syncText = $('#dbSyncText');
      syncPill.className = 'db-sync-pill';
      syncText.textContent = 'Saving booking to Cloud Firestore…';

      const savePromise = window.AeroDB?.isReady()
        ? window.AeroDB.saveBooking(state.booking)
            .then((res) => ({ ok: true, id: res.id }))
            .catch((err) => ({ ok: false, error: err }))
        : Promise.resolve({ ok: false, error: new Error('Firestore SDK still loading or unavailable.') });

      Promise.all([savePromise, new Promise((r) => setTimeout(r, 1400))]).then(([saveResult]) => {
        overlay.classList.add('hidden');
        renderConfirmation();
        goToStep(4);

        if (saveResult.ok) {
          syncPill.className = 'db-sync-pill saved';
          syncText.textContent = `Saved to Firestore · Doc ID: ${saveResult.id.slice(0, 8)}…`;
          showToast('Booking saved to Cloud Firestore!', 'success');
        } else {
          syncPill.className = 'db-sync-pill failed';
          const code = saveResult.error?.code || 'unavailable';
          syncText.textContent =
            code === 'permission-denied'
              ? 'Firestore blocked write (check Firestore Security Rules)'
              : 'Could not sync to Firestore (displayed locally)';
          console.error('[AÉRO Firestore Save Error]', saveResult.error);
          showToast('Boarding pass ready, but Firestore save failed.', 'error');
        }
      });
    });

    // Copy PNR
    $('#copyPnrBtn').addEventListener('click', () => {
      if (!state.booking) return;
      navigator.clipboard?.writeText(state.booking.pnr).then(() => {
        showToast(`Copied booking ref: ${state.booking.pnr}`, 'success');
      });
    });

    // Print
    $('#printPassBtn').addEventListener('click', () => window.print());

    // Book another flight
    $('#bookAnotherBtn').addEventListener('click', () => {
      state.selectedFlight = null;
      state.selectedCabin = null;
      state.selectedAddons.clear();
      state.appliedPromo = null;
      state.maxReachedStep = 1;
      goToStep(1);
    });

    // Firebase status dot
    function updateDbStatusDot() {
      const dot = $('#dbStatusDot');
      if (!dot) return;
      if (window.AeroDB?.isReady()) {
        dot.classList.add('connected');
        dot.classList.remove('error');
      } else {
        dot.classList.remove('connected');
      }
    }
    window.addEventListener('aero-firebase-ready', updateDbStatusDot);
    setTimeout(updateDbStatusDot, 600);

    // My Bookings Modal (Firestore)
    const bookingsModal = $('#bookingsModal');
    const bookingsList = $('#bookingsModalList');

    function renderSavedBookings(records) {
      if (!records || records.length === 0) {
        bookingsList.innerHTML = `<div class="sb-empty">No bookings found in Firestore yet. Confirm a flight to see it here!</div>`;
        return;
      }
      bookingsList.innerHTML = records
        .map((r) => {
          const paxCount = r.passengers?.length || 1;
          const totalUsd = r.pricing?.totalUsd ?? 0;
          const route = r.flight ? `${r.flight.fromCode} → ${r.flight.toCode}` : '—';
          const lead = r.passengers?.[0]
            ? `${r.passengers[0].firstName} ${r.passengers[0].lastName}`
            : r.contact?.email || 'Traveler';
          return `
          <div class="saved-booking-item">
            <div>
              <div class="sb-route">${route}</div>
              <div class="sb-meta">${r.flight?.airlineName || 'AÉRO'} · ${r.flight?.flightNo || ''} · ${r.cabin?.name || ''} · ${r.departDate || ''}</div>
              <div class="sb-meta">${lead}${paxCount > 1 ? ` +${paxCount - 1} more` : ''} · ${r.contact?.email || ''}</div>
            </div>
            <div class="sb-right">
              <div class="sb-pnr">${r.pnr || '—'}</div>
              <div class="sb-price">${formatMoney(totalUsd)}</div>
            </div>
          </div>`;
        })
        .join('');
    }

    async function loadRecentBookings() {
      bookingsList.innerHTML = `<div class="sb-empty">Loading bookings from Cloud Firestore…</div>`;
      if (!window.AeroDB?.isReady()) {
        bookingsList.innerHTML = `<div class="sb-empty">Firebase is not ready yet. Make sure you opened this page via http://localhost:5500.</div>`;
        return;
      }
      try {
        const docs = await window.AeroDB.getRecentBookings(20);
        renderSavedBookings(docs);
      } catch (err) {
        console.error('[AÉRO Firestore Read Error]', err);
        bookingsList.innerHTML = `<div class="sb-empty">Unable to read Firestore bookings (${err.code || err.message}). Check your Firestore Security Rules.</div>`;
      }
    }

    $('#openBookingsBtn').addEventListener('click', () => {
      bookingsModal.classList.remove('hidden');
      loadRecentBookings();
    });

    $('#closeBookingsBtn').addEventListener('click', () => bookingsModal.classList.add('hidden'));
    bookingsModal.addEventListener('click', (e) => {
      if (e.target === bookingsModal) bookingsModal.classList.add('hidden');
    });

    $('#pnrResetBtn').addEventListener('click', () => {
      $('#pnrSearchInput').value = '';
      loadRecentBookings();
    });

    $('#pnrSearchBtn').addEventListener('click', async () => {
      const pnr = $('#pnrSearchInput').value.trim().toUpperCase();
      if (!pnr) {
        loadRecentBookings();
        return;
      }
      bookingsList.innerHTML = `<div class="sb-empty">Searching Firestore for ${pnr}…</div>`;
      try {
        const doc = await window.AeroDB.getBookingByPnr(pnr);
        renderSavedBookings(doc ? [doc] : []);
      } catch (err) {
        console.error('[AÉRO Firestore Search Error]', err);
        bookingsList.innerHTML = `<div class="sb-empty">Search failed (${err.code || err.message}).</div>`;
      }
    });
  }

  // -------------------- Initialize --------------------
  initStars();
  syncAirportInputs();
  initDates();
  updatePaxUI();
  setupAutocomplete($('#fromInput'), $('#fromDropdown'), 'from');
  setupAutocomplete($('#toInput'), $('#toDropdown'), 'to');
  initEvents();
})();
