"use strict";

/* ============================================================
   AgroSat — Kalkulator Nawożenia Satelitarnego
   Algorytm oparty na:
   - Fabbri et al. 2024 (European Journal of Agronomy)
   - Wójcik-Gront 2022 (Agriculture MDPI, Poland)
   - Alabama Cooperative Extension 2025
   - OneSoil VRA Methodology 2023
   ============================================================ */

// ---- THEME TOGGLE ----
(function () {
  const t = document.querySelector('[data-theme-toggle]');
  const r = document.documentElement;
  let d = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  r.setAttribute('data-theme', d);
  const icons = {
    dark: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`,
    light: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`
  };
  if (t) {
    t.innerHTML = icons[d === 'dark' ? 'dark' : 'light'];
    t.addEventListener('click', () => {
      d = d === 'dark' ? 'light' : 'dark';
      r.setAttribute('data-theme', d);
      t.innerHTML = icons[d === 'dark' ? 'dark' : 'light'];
    });
  }
})();

// ---- SYNC SLIDERS WITH NUMBER INPUTS ----
function syncInputs(sliderId, inputId, badgeId) {
  const slider = document.getElementById(sliderId);
  const input = document.getElementById(inputId);
  const badge = document.getElementById(badgeId);

  function update(val) {
    const v = parseFloat(val);
    if(isNaN(v)) {
      if (badge) badge.textContent = "—";
      if (badge) badge.className = 'index-badge';
      return;
    }
    slider.value = v;
    input.value = v;
    if (badge) {
      badge.textContent = v.toFixed(2);
      const max = parseFloat(slider.max);
      const pct = v / max;
      badge.className = 'index-badge ' + (pct > 0.65 ? 'good' : pct > 0.35 ? 'warning' : 'bad');
    }
    updateStatusRow();
  }

  slider.addEventListener('input', () => update(slider.value));
  input.addEventListener('input', () => update(input.value));
}

syncInputs('ndvi-slider', 'ndvi-value', 'ndvi-badge');
syncInputs('ndre-slider', 'ndre-value', 'ndre-badge');
syncInputs('msavi-slider', 'msavi-value', 'msavi-badge');

// ---- STATUS ROW UPDATE ----
function getNdviInterp(v) {
  if (v < 0.2) return ['Roślinność martwa / naga gleba', 'bad'];
  if (v < 0.35) return ['Słaba witalność', 'bad'];
  if (v < 0.5) return ['Umiarkowana witalność', 'warning'];
  if (v < 0.65) return ['Dobra witalność', 'warning'];
  if (v < 0.8) return ['Wysoka witalność', 'good'];
  return ['Bardzo wysoka witalność', 'good'];
}

function getNdreInterp(v) {
  if (v < 0.15) return ['Silny niedobór N', 'bad'];
  if (v < 0.2) return ['Niedobór azotu', 'bad'];
  if (v < 0.28) return ['Obniżony status N', 'warning'];
  if (v < 0.4) return ['Umiarkowany N', 'warning'];
  if (v < 0.55) return ['Dobry status N', 'good'];
  return ['Optymalny status N', 'good'];
}

function getMsaviInterp(v) {
  if (v < 0.15) return ['Słabe pokrycie', 'bad'];
  if (v < 0.3) return ['Niskie pokrycie', 'warning'];
  if (v < 0.5) return ['Dobre pokrycie', 'warning'];
  return ['Wysokie pokrycie', 'good'];
}

function updateStatusRow() {
  const ndvi = parseFloat(document.getElementById('ndvi-value').value);
  const ndre = parseFloat(document.getElementById('ndre-value').value);
  const msavi = parseFloat(document.getElementById('msavi-value').value);

  if (isNaN(ndvi) || isNaN(ndre) || isNaN(msavi)) return;

  document.getElementById('sv-ndvi').textContent = ndvi.toFixed(2);
  document.getElementById('sv-ndre').textContent = ndre.toFixed(2);
  document.getElementById('sv-msavi').textContent = msavi.toFixed(2);

  const [ni, nc] = getNdviInterp(ndvi);
  const [nri, nrc] = getNdreInterp(ndre);
  const [mi, mc] = getMsaviInterp(msavi);

  document.getElementById('si-ndvi').textContent = ni;
  document.getElementById('si-ndre').textContent = nri;
  document.getElementById('si-msavi').textContent = mi;

  // status bar fills (proportional)
  document.getElementById('sb-ndvi').style.width = (ndvi * 100).toFixed(0) + '%';
  document.getElementById('sb-ndre').style.width = (ndre / 0.8 * 100).toFixed(0) + '%';
  document.getElementById('sb-msavi').style.width = (msavi * 100).toFixed(0) + '%';

  // alert card
  const alertEl = document.getElementById('alert-text');
  const alertDetail = document.getElementById('alert-detail');
  if (ndre < 0.2) {
    alertEl.textContent = '⚠ Niedobór N!';
    alertDetail.textContent = 'NDRE wskazuje krytyczny brak azotu';
    document.getElementById('status-alert').className = 'status-card alert-card';
  } else if (ndre < 0.3) {
    alertEl.textContent = 'Uzupełnij N';
    alertDetail.textContent = 'Obniżony status azotu w łanie';
    document.getElementById('status-alert').className = 'status-card alert-card';
  } else if (ndvi < 0.4) {
    alertEl.textContent = 'Słaba kondycja';
    alertDetail.textContent = 'Ogólna witalność łanu niska';
    document.getElementById('status-alert').className = 'status-card alert-card';
  } else {
    alertEl.textContent = '✓ Dobry stan';
    alertDetail.textContent = 'Wskaźniki w normie';
    document.getElementById('status-alert').className = 'status-card';
    document.getElementById('status-alert').style.borderColor = '';
    document.getElementById('status-alert').style.background = '';
  }
}

// ---- CROP NUTRIENT DATABASE ----
// Bazowe normy NPK (kg/ha) dla plonu referencyjnego
// Źródło: IUNG-PIB Puławy normy nawozowe, oraz dane naukowe (Fabbri 2024, SciElo)
const CROP_DATA = {
  wheat: {
    name: 'Pszenica ozima',
    refYield: 7.5, // t/ha
    N_base: 175, P_base: 80, K_base: 100,
    N_per_t: 25, P_per_t: 10, K_per_t: 20,
    ndreOptimal: 0.42, ndviOptimal: 0.70,
    note: 'Pszenica jest bardzo wrażliwa na N w fazie kłoszenia (BBCH 50-59)'
  },
  'winter-rapeseed': {
    name: 'Rzepak ozimy',
    refYield: 4.0,
    N_base: 200, P_base: 90, K_base: 130,
    N_per_t: 55, P_per_t: 22, K_per_t: 40,
    ndreOptimal: 0.45, ndviOptimal: 0.72,
    note: 'Rzepak wymaga wysokich dawek N, szczególnie wiosną'
  },
  maize: {
    name: 'Kukurydza',
    refYield: 10.0,
    N_base: 180, P_base: 85, K_base: 120,
    N_per_t: 22, P_per_t: 9, K_per_t: 26,
    ndreOptimal: 0.40, ndviOptimal: 0.75,
    note: 'NDRE silnie koreluje ze statusem N w fazie V6-V10'
  },
  'spring-barley': {
    name: 'Jęczmień jary',
    refYield: 5.5,
    N_base: 130, P_base: 65, K_base: 85,
    N_per_t: 22, P_per_t: 12, K_per_t: 22,
    ndreOptimal: 0.38, ndviOptimal: 0.65,
    note: 'Niższe bazowe normy N; wrażliwy na przeazotowanie'
  },
  'winter-rye': {
    name: 'Żyto ozime',
    refYield: 5.0,
    N_base: 120, P_base: 60, K_base: 80,
    N_per_t: 22, P_per_t: 11, K_per_t: 20,
    ndreOptimal: 0.36, ndviOptimal: 0.65,
    note: 'Niższe wymagania N niż pszenica'
  },
  'sugar-beet': {
    name: 'Burak cukrowy',
    refYield: 60.0,
    N_base: 160, P_base: 100, K_base: 200,
    N_per_t: 2.5, P_per_t: 1.5, K_per_t: 4.5,
    ndreOptimal: 0.40, ndviOptimal: 0.70,
    note: 'Wysoka potrzeba K; N ma wpływ na zawartość cukru'
  },
  potato: {
    name: 'Ziemniak',
    refYield: 40.0,
    N_base: 140, P_base: 90, K_base: 200,
    N_per_t: 3.5, P_per_t: 2.0, K_per_t: 6.0,
    ndreOptimal: 0.42, ndviOptimal: 0.70,
    note: 'Wysoka potrzeba K i P; N wpływa na jakość bulw'
  },
  'spring-wheat': {
    name: 'Pszenica jara',
    refYield: 5.5,
    N_base: 140, P_base: 70, K_base: 85,
    N_per_t: 24, P_per_t: 10, K_per_t: 18,
    ndreOptimal: 0.40, ndviOptimal: 0.68,
    note: 'Krótszy sezon wymaga szybkiego pobierania N'
  }
};

// Czynnik korekcji dla przedplonu
const PREV_CROP_N = { legume: 40, rapeseed: 10, cereal: 0, maize: -20, root: -15 };

// Czynnik korekcji dla gleby (zdolność retencji N)
const SOIL_TYPE_FACTOR = { sandy: 1.20, 'loamy-sand': 1.10, loam: 1.0, 'silt-loam': 0.95, 'clay-loam': 0.90 };

// Normy NDVI stref VRA (Fabbri 2024): ±20% od dawki bazowej
const ZONE_FACTORS = {
  high:   { label: 'Wysoka witalność', pctile: '67–100%', ndviFactor: 1.0, correction: '-20% N', color: '#1b5e20', badge: 'badge-high' },
  medium: { label: 'Średnia witalność', pctile: '33–67%',  ndviFactor: 1.0, correction: '±0%',    color: '#f9a825', badge: 'badge-med' },
  low:    { label: 'Niska witalność',  pctile: '0–33%',   ndviFactor: 1.0, correction: '+20% N', color: '#c62828', badge: 'badge-low' }
};

// ---- MAIN CALCULATION ----
function calculate() {
  const crop = document.getElementById('crop-type').value;
  const area = parseFloat(document.getElementById('field-area').value) || 10;
  const stage = document.getElementById('growth-stage').value;
  const targetYield = parseFloat(document.getElementById('target-yield').value) || 7.5;
  const ndvi = parseFloat(document.getElementById('ndvi-value').value);
  const ndre = parseFloat(document.getElementById('ndre-value').value);
  const msavi = parseFloat(document.getElementById('msavi-value').value);
  const soilType = document.getElementById('soil-type').value;
  const ph = parseFloat(document.getElementById('soil-ph').value) || 6.5;
  const prevCrop = document.getElementById('prev-crop').value;
  const om = parseFloat(document.getElementById('organic-matter').value) || 2.0;
  const nPrev = parseFloat(document.getElementById('n-prev-applied').value) || 0;

  if (isNaN(ndvi) || isNaN(ndre)) {
    return { error: "Brak odczytów satelitarnych. Narysuj najpierw obszar (AOI) na mapie, aby wygenerować niezbędne wskaźniki NDVI oraz NDRE." };
  }

  const cd = CROP_DATA[crop];

  // --- N Calculation ---
  // Bazowa N wg plonu:
  let N_base = cd.N_base + (targetYield - cd.refYield) * cd.N_per_t;
  N_base = Math.max(0, N_base);

  // Korekta NDRE (Fabbri 2024, Alabama Extension 2025):
  // Jeśli NDRE < NDRE_optimal → roślina potrzebuje więcej N
  // alpha = 0.5 (siła korekcji)
  const ndreOptimal = cd.ndreOptimal;
  let ndreCorrection = 1.0;
  if (ndre < ndreOptimal) {
    const deficit = (ndreOptimal - ndre) / ndreOptimal;
    ndreCorrection = 1.0 + 0.5 * deficit; // max +50% jeśli NDRE=0
  } else {
    const surplus = (ndre - ndreOptimal) / ndreOptimal;
    ndreCorrection = Math.max(0.7, 1.0 - 0.3 * surplus); // max -30% jeśli NDRE wysoki
  }

  // Korekta MSAVI dla wczesnych faz (krzewienie)
  let msaviCorrection = 1.0;
  if (stage === 'tillering') {
    const msaviOptimal = 0.45;
    if (msavi < msaviOptimal) {
      msaviCorrection = 1.0 + 0.3 * ((msaviOptimal - msavi) / msaviOptimal);
    }
  }

  // Korekta gleby
  const soilFactor = SOIL_TYPE_FACTOR[soilType] || 1.0;

  // Korekta przedplonu
  const prevCropN = PREV_CROP_N[prevCrop] || 0;

  // Korekta materii organicznej (każde 1% OM uwalnia ~20 kg N/ha)
  const omRelease = (om - 2.0) * 15;

  // pH korekta (optymalne pH 6.0-7.0)
  let phFactor = 1.0;
  if (ph < 5.5) phFactor = 1.15;
  else if (ph < 6.0) phFactor = 1.07;
  else if (ph > 7.5) phFactor = 1.05;

  // Odjęcie już zastosowanego N
  let N_total = (N_base * ndreCorrection * msaviCorrection * soilFactor * phFactor)
    - prevCropN + prevCropN * 0 // subtract correction from precrop
    - omRelease
    - prevCropN; // already applied

  // Korekta przedplonu
  N_total = N_total - PREV_CROP_N[prevCrop];

  N_total = Math.max(0, Math.round(N_total));

  // --- P Calculation (Wójcik-Gront 2022, NDVI correlation) ---
  // NDVI vs P: r=0.61 → zones with lower NDVI get more P
  let P_base = cd.P_base + (targetYield - cd.refYield) * cd.P_per_t;
  P_base = Math.max(0, P_base);

  // Low NDVI → może wskazywać na niższy P w glebie
  let ndviPFactor = 1.0;
  if (ndvi < 0.35) ndviPFactor = 1.20;
  else if (ndvi < 0.5) ndviPFactor = 1.10;
  else if (ndvi > 0.75) ndviPFactor = 0.90;

  let P_total = P_base * ndviPFactor * phFactor;
  P_total = Math.max(0, Math.round(P_total));

  // --- K Calculation (Wójcik-Gront 2022, NDVI correlation) ---
  let K_base = cd.K_base + (targetYield - cd.refYield) * cd.K_per_t;
  K_base = Math.max(0, K_base);

  // NDVI vs K: r=0.58
  let ndviKFactor = 1.0;
  if (ndvi < 0.35) ndviKFactor = 1.25;
  else if (ndvi < 0.5) ndviKFactor = 1.12;
  else if (ndvi > 0.75) ndviKFactor = 0.88;

  let K_total = K_base * ndviKFactor;
  K_total = Math.max(0, Math.round(K_total));

  // --- VRA Zones (Fabbri 2024: ±20% for 3 NDVI percentile zones) ---
  // Symulacja 3 stref z losowymi, ale sensownymi wartościami
  const ndviSpread = Math.min(0.15, ndvi * 0.25);
  const zones = [
    {
      id: 'Z1', zone: 'high', label: 'Wysoka witalność', pctile: '67–100%',
      ndvi: Math.min(1, ndvi + ndviSpread).toFixed(2),
      ndre: Math.min(0.8, ndre + ndviSpread * 0.4).toFixed(2),
      area: (area * 0.30).toFixed(1),
      nFactor: 0.80, pFactor: 0.85, kFactor: 0.85,
    },
    {
      id: 'Z2', zone: 'medium', label: 'Średnia witalność', pctile: '33–67%',
      ndvi: ndvi.toFixed(2),
      ndre: ndre.toFixed(2),
      area: (area * 0.45).toFixed(1),
      nFactor: 1.00, pFactor: 1.00, kFactor: 1.00,
    },
    {
      id: 'Z3', zone: 'low', label: 'Niska witalność', pctile: '0–33%',
      ndvi: Math.max(0, ndvi - ndviSpread).toFixed(2),
      ndre: Math.max(0, ndre - ndviSpread * 0.5).toFixed(2),
      area: (area * 0.25).toFixed(1),
      nFactor: 1.20, pFactor: 1.15, kFactor: 1.15,
    }
  ];

  return { N_total, P_total, K_total, area, zones, crop, cd, ndvi, ndre, msavi, stage,
           N_base_calc: N_base, ndreCorrection, msaviCorrection, soilFactor, phFactor };
}

// ---- UPDATE UI ----
function updateUI(r) {
  const { N_total, P_total, K_total, area, zones, cd } = r;

  // Preserve rates for SHP export
  lastRates = {};
  zones.forEach(z => {
     let zid = "2"; // medium
     if(z.zone === 'low') zid = "1";
     if(z.zone === 'high') zid = "3";
     lastRates[zid] = {
       "N": Math.round(N_total * z.nFactor),
       "P": Math.round(P_total * z.pFactor),
       "K": Math.round(K_total * z.kFactor),
       "name": z.label
     };
  });

  // NPK cards
  document.getElementById('n-dose').textContent = `${N_total} kg N/ha`;
  document.getElementById('n-total').textContent = `${Math.round(N_total * area)} kg łącznie`;
  document.getElementById('n-note').textContent = cd.note;

  document.getElementById('p-dose').textContent = `${P_total} kg P₂O₅/ha`;
  document.getElementById('p-total').textContent = `${Math.round(P_total * area)} kg łącznie`;
  document.getElementById('p-note').textContent = 'Na podstawie NDVI wg Wójcik-Gront 2022 (Polska)';

  document.getElementById('k-dose').textContent = `${K_total} kg K₂O/ha`;
  document.getElementById('k-total').textContent = `${Math.round(K_total * area)} kg łącznie`;
  document.getElementById('k-note').textContent = 'Korekta NDVI wg EC i NDVI (r=0.58)';

  // Gauge bars (relative to max ~250)
  const maxN = 250, maxP = 150, maxK = 200;
  document.getElementById('n-gauge').style.height = Math.min(100, (N_total / maxN * 100)).toFixed(0) + '%';
  document.getElementById('p-gauge').style.height = Math.min(100, (P_total / maxP * 100)).toFixed(0) + '%';
  document.getElementById('k-gauge').style.height = Math.min(100, (K_total / maxK * 100)).toFixed(0) + '%';

  // Map
  const mapAreaEl = document.getElementById('map-area');
  if (mapAreaEl) mapAreaEl.textContent = area + ' ha';
  
  const zonesCountEl = document.getElementById('zones-count');
  if (zonesCountEl) zonesCountEl.textContent = zones.length;
  
  // Usunięto drawFieldMap(r) - używamy teraz Leaflet

  // Zone table
  const tbody = document.getElementById('zone-tbody');
  const badgeClass = { high: 'badge-high', medium: 'badge-med', low: 'badge-low' };
  const zoneLabel = { high: 'Wysoka', medium: 'Średnia', low: 'Niska' };
  const corrLabel = { high: '−20% N', medium: '±0%', low: '+20% N' };
  tbody.innerHTML = zones.map(z => {
    const nz = Math.round(N_total * z.nFactor);
    const pz = Math.round(P_total * z.pFactor);
    const kz = Math.round(K_total * z.kFactor);
    return `<tr>
      <td><span class="zone-dot" style="background:${zoneColors[z.zone]}"></span>${z.id}</td>
      <td>${z.pctile}</td>
      <td><span class="badge-zone ${badgeClass[z.zone]}">${zoneLabel[z.zone]}</span></td>
      <td class="mono">${z.ndre}</td>
      <td>${z.area}</td>
      <td class="mono" style="color:var(--color-n);font-weight:700;">${nz}</td>
      <td class="mono" style="color:var(--color-p);font-weight:700;">${pz}</td>
      <td class="mono" style="color:var(--color-k);font-weight:700;">${kz}</td>
      <td><span style="color:var(--color-text-muted);font-size:var(--text-xs)">${corrLabel[z.zone]}</span></td>
    </tr>`;
  }).join('');

  // Chart
  drawNpkChart(r);

  // Products
  renderProducts(r);
}

const zoneColors = { high: '#1b5e20', medium: '#f9a825', low: '#c62828' };

// ---- LEAFLET MAP & GEE INTEGRATION ----
let map;
let geeLayers = {};
let activeGeeLayer = null;
let drawnItems = null;
let currentAoiLayer = null;
let lastAOI = null;
let lastPercentiles = null;
let lastRates = null;

const API_BASE = "http://127.0.0.1:8000"; // Lokalny adres fastapi

function initMap() {
  const lat = parseFloat(document.getElementById('map-lat').value);
  const lng = parseFloat(document.getElementById('map-lng').value);

  map = L.map('leaflet-map').setView([lat, lng], 13);
  
  // Basemaps
  const esriOrtho = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    attribution: '© Esri'
  }).addTo(map);

  const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap'
  });

  // Layer control (will populate with GEE later)
  window.layerControl = L.control.layers({
    "Satelita (Esri - Szybka)": esriOrtho,
    "OpenStreetMap": osm
  }, {}).addTo(map);

  // Draw setup
  drawnItems = new L.FeatureGroup();
  map.addLayer(drawnItems);
  
  const drawControl = new L.Control.Draw({
    edit: {
      featureGroup: drawnItems,
      edit: false,
      remove: true
    },
    draw: {
      polygon: {
        allowIntersection: false,
        showArea: true,
        shapeOptions: { color: '#f9a825', weight: 2 }
      },
      polyline: false, circle: false, rectangle: false, marker: false, circlemarker: false
    }
  });
  map.addControl(drawControl);

  // Opacity slider
  const opacityInput = document.getElementById('layer-opacity');
  opacityInput.addEventListener('input', (e) => {
    const ob = parseFloat(e.target.value);
    Object.values(geeLayers).forEach(layer => layer.setOpacity(ob));
  });

  // Custom Fullscreen control
  const fullscreenControl = L.control({ position: 'topleft' });
  fullscreenControl.onAdd = function() {
    const btn = L.DomUtil.create('a', 'leaflet-bar leaflet-control leaflet-control-custom');
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-top:8px;"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>';
    btn.style.width = '34px';
    btn.style.height = '34px';
    btn.style.backgroundColor = '#fff';
    btn.style.textDecoration = 'none';
    btn.style.cursor = 'pointer';
    btn.style.display = 'block';
    btn.style.color = '#333';
    btn.style.textAlign = 'center';
    btn.title = "Pełen ekran";
    btn.href = '#';

    btn.onclick = function(e) {
      e.preventDefault();
      const container = document.querySelector('.field-map-container');
      if (!document.fullscreenElement) {
        if (container.requestFullscreen) {
          container.requestFullscreen();
        } else if (container.webkitRequestFullscreen) {
          container.webkitRequestFullscreen();
        } else if (container.msRequestFullscreen) {
          container.msRequestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        } else if (document.msExitFullscreen) {
          document.msExitFullscreen();
        }
      }
    };
    return btn;
  };
  fullscreenControl.addTo(map);

  document.addEventListener('fullscreenchange', function() {
    const container = document.querySelector('.field-map-container');
    const mapEl = document.getElementById('leaflet-map');
    if (document.fullscreenElement === container || document.webkitFullscreenElement === container) {
      container.classList.add('is-fullscreen');
      mapEl.style.height = '100%';
      mapEl.style.borderRadius = '0';
    } else {
      container.classList.remove('is-fullscreen');
      mapEl.style.height = '350px';
      mapEl.style.borderRadius = 'var(--radius-lg)';
    }
    setTimeout(() => map.invalidateSize(), 150);
  });

  // Draw event handler -> fetch stats
  map.on(L.Draw.Event.CREATED, async function (e) {
    const layer = e.layer;
    drawnItems.clearLayers();
    drawnItems.addLayer(layer);
    
    // Calc area approx
    const latlngs = layer.getLatLngs()[0];
    let areaCoords = [];
    if(latlngs && latlngs.length) {
      // Very basic rect-area formula or Leaflet area for display
      const geojson = layer.toGeoJSON();
      // Obliczenie w miarę dokładnej powierzchni tylko informacyjnie
      let calcArea = L.GeometryUtil.geodesicArea(layer.getLatLngs()[0]) / 10000;
      const areaStr = calcArea.toFixed(2);
      document.getElementById('map-area').textContent = areaStr + ' ha';
      
      // Zaktualizuj input odpowiedzialny za dawkę nawozową
      const fieldAreaInput = document.getElementById('field-area');
      if (fieldAreaInput) {
         fieldAreaInput.value = areaStr;
      }
      
      await fetchAOIStats(geojson);
    }
  });

  // Load layer button handler
  document.getElementById('load-area-btn').addEventListener('click', () => {
    const currentLat = parseFloat(document.getElementById('map-lat').value);
    const currentLng = parseFloat(document.getElementById('map-lng').value);
    fetchGEELayers(currentLat, currentLng);
  });
  
  // Watch checkbox unlocks
  document.getElementById('unlock-ndvi').addEventListener('change', (e) => {
    document.getElementById('ndvi-slider').disabled = !e.target.checked;
    document.getElementById('ndvi-value').readOnly = !e.target.checked;
  });
  document.getElementById('unlock-ndre').addEventListener('change', (e) => {
    document.getElementById('ndre-slider').disabled = !e.target.checked;
    document.getElementById('ndre-value').readOnly = !e.target.checked;
  });
  document.getElementById('unlock-msavi').addEventListener('change', (e) => {
    document.getElementById('msavi-slider').disabled = !e.target.checked;
    document.getElementById('msavi-value').readOnly = !e.target.checked;
  });

  // Initial load
  fetchGEELayers(lat, lng);
}

function updateLoader(show, text="Pobieranie danych...") {
  const loader = document.getElementById('map-loader');
  const txt = document.getElementById('map-loader-text');
  loader.style.display = show ? 'flex' : 'none';
  if(txt) txt.textContent = text;
}

// Pobieranie warstw kafelkowych z Fast API
async function fetchGEELayers(lat, lng) {
  updateLoader(true, "Rozmawiam z Google Earth Engine...");
  
  try {
    const res = await fetch(`${API_BASE}/api/layers?lat=${lat}&lng=${lng}`);
    if(!res.ok) throw new Error("Błąd podczas pobierania kafelków");
    const data = await res.json();
    
    if(data.status === 'success') {
      // Usun istniejace warstwy z GEE
      Object.keys(geeLayers).forEach(k => {
        window.layerControl.removeLayer(geeLayers[k]);
        map.removeLayer(geeLayers[k]);
      });
      geeLayers = {};
      
      const opac = parseFloat(document.getElementById('layer-opacity').value) || 0.8;
      
      // Dodaj nowe
      for(const [name, url] of Object.entries(data.layers)) {
        const layer = L.tileLayer(url, { opacity: opac });
        geeLayers[name] = layer;
        window.layerControl.addOverlay(layer, name);
      }
      
      // Domyślnie nałoz NDVI
      if(geeLayers['NDVI']) {
        geeLayers['NDVI'].addTo(map);
        activeGeeLayer = geeLayers['NDVI'];
      }
      
      // Centruj mape na punkt by użytkownik widział wczytaną scenę 
      map.setView([lat, lng], 13);
    }
  } catch(e) {
    console.error(e);
    alert("Wystąpił błąd komunikacji z GEE: " + e.message);
  } finally {
    updateLoader(false);
  }
}

// Odpytanie o uśrednione wskaźniki dla obrysowanej figury 
async function fetchAOIStats(geojson) {
  lastAOI = geojson;
  updateLoader(true, "Trwa kalkulacja w Earth Engine...");
  try {
    const lat = document.getElementById('map-lat').value;
    const lng = document.getElementById('map-lng').value;
    
    const res = await fetch(`${API_BASE}/api/stats?lat=${lat}&lng=${lng}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(geojson)
    });
    
    if(!res.ok) throw new Error("Błąd podczas wyliczania statystyk dla poligonu.");
    const data = await res.json();
    
    if(data.status === 'success') {
      // Wstrzyknij pobrane wyniki z satelity w zablokowane domyślnie inputs
      const fetchNdvi = data.stats.NDVI;
      const fetchNdre = data.stats.NDRE;
      
      if(fetchNdvi !== null && fetchNdvi !== undefined) {
         document.getElementById('ndvi-slider').value = fetchNdvi.toFixed(2);
         document.getElementById('ndvi-value').value = fetchNdvi.toFixed(2);
      }
      
      if(fetchNdre !== null && fetchNdre !== undefined) {
         document.getElementById('ndre-slider').value = fetchNdre.toFixed(2);
         document.getElementById('ndre-value').value = fetchNdre.toFixed(2);
         // trigger input events manually to ensure UI badges sync up
         document.getElementById('ndvi-slider').dispatchEvent(new Event('input'));
         document.getElementById('ndre-slider').dispatchEvent(new Event('input'));
      }

      const fetchMsavi = data.stats.MSAVI;
      if(fetchMsavi !== null && fetchMsavi !== undefined) {
         document.getElementById('msavi-slider').value = fetchMsavi.toFixed(2);
         document.getElementById('msavi-value').value = fetchMsavi.toFixed(2);
         document.getElementById('msavi-slider').dispatchEvent(new Event('input'));
      }
      
      if(data.vra_layer) {
        lastPercentiles = data.vra_percentiles;
        if(geeLayers['Strefy VRA']) {
          window.layerControl.removeLayer(geeLayers['Strefy VRA']);
          map.removeLayer(geeLayers['Strefy VRA']);
        }
        const opac = parseFloat(document.getElementById('layer-opacity').value) || 0.8;
        const vraLayer = L.tileLayer(data.vra_layer, { opacity: opac });
        geeLayers['Strefy VRA'] = vraLayer;
        window.layerControl.addOverlay(vraLayer, 'Strefy VRA (Dla wybranego AOI)');
        
        // Wyłączamy ewentualną aktywną nakładkę, żeby skupić wzrok na Strefach VRA
        if(activeGeeLayer && map.hasLayer(activeGeeLayer)) {
          map.removeLayer(activeGeeLayer);
        }
        vraLayer.addTo(map);
        activeGeeLayer = vraLayer;
      }
      
      // Odpal magię kalkulatora
      const btn = document.getElementById('calculate-btn');
      btn.click();

    }
  } catch (e) {
    console.error(e);
    alert("Błąd: " + e.message);
  } finally {
    updateLoader(false);
  }
}

// ---- NPK CHART ----
let chartInstance = null;

function drawNpkChart(r) {
  const ctx = document.getElementById('npk-chart').getContext('2d');
  if (chartInstance) { chartInstance.destroy(); chartInstance = null; }

  const { N_total, P_total, K_total, zones } = r;
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#d4e0cf' : '#1e2a1a';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';

  const labels = zones.map(z => z.id + ' ' + z.label.split(' ')[0]);

  chartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'N (kg/ha)',
          data: zones.map(z => Math.round(N_total * z.nFactor)),
          backgroundColor: 'rgba(33, 150, 243, 0.8)',
          borderColor: '#2196f3', borderWidth: 1, borderRadius: 5,
        },
        {
          label: 'P₂O₅ (kg/ha)',
          data: zones.map(z => Math.round(P_total * z.pFactor)),
          backgroundColor: 'rgba(230, 81, 0, 0.8)',
          borderColor: '#e65100', borderWidth: 1, borderRadius: 5,
        },
        {
          label: 'K₂O (kg/ha)',
          data: zones.map(z => Math.round(K_total * z.kFactor)),
          backgroundColor: 'rgba(106, 21, 148, 0.7)',
          borderColor: '#6a1594', borderWidth: 1, borderRadius: 5,
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: true,
      plugins: {
        legend: { labels: { color: textColor, font: { family: 'Inter', size: 11 } } },
        tooltip: {
          callbacks: {
            label: ctx => `${ctx.dataset.label}: ${ctx.parsed.y} kg/ha`
          }
        }
      },
      scales: {
        x: { ticks: { color: textColor }, grid: { color: gridColor } },
        y: {
          ticks: { color: textColor, callback: v => v + ' kg' },
          grid: { color: gridColor },
          beginAtZero: true
        }
      }
    }
  });
}

// ---- PRODUCTS ----
const FERTILIZER_PRODUCTS = {
  N: [
    { name: 'Saletra amonowa', content: '34% N', type: 'n' },
    { name: 'Mocznik', content: '46% N', type: 'n' },
    { name: 'RSM (Solution 32)', content: '32% N (płynny)', type: 'n' },
    { name: 'Salmag', content: '27% N', type: 'n' },
  ],
  P: [
    { name: 'Superfosfat potrójny (TSP)', content: '46% P₂O₅', type: 'p' },
    { name: 'MAP (Monoamonowy)', content: '12% N + 52% P₂O₅', type: 'p' },
    { name: 'Superfosfat prosty', content: '18% P₂O₅', type: 'p' },
  ],
  K: [
    { name: 'Chlorek potasu (KCl 60)', content: '60% K₂O', type: 'k' },
    { name: 'Siarczan potasu (SOP)', content: '50% K₂O', type: 'k' },
    { name: 'Kainit', content: '14% K₂O + Mg + S', type: 'k' },
  ]
};

function renderProducts(r) {
  const { N_total, P_total, K_total } = r;
  const grid = document.getElementById('products-grid');

  const products = [
    ...FERTILIZER_PRODUCTS.N.slice(0, 2).map(p => ({
      ...p,
      dose: Math.round(N_total / (parseFloat(p.content) / 100)) + ' kg/ha'
    })),
    ...FERTILIZER_PRODUCTS.P.slice(0, 1).map(p => ({
      ...p,
      dose: Math.round(P_total / (parseFloat(p.content) / 100)) + ' kg/ha'
    })),
    ...FERTILIZER_PRODUCTS.K.slice(0, 1).map(p => ({
      ...p,
      dose: Math.round(K_total / (parseFloat(p.content) / 100)) + ' kg/ha'
    })),
  ];

  grid.innerHTML = products.map(p => `
    <div class="product-card">
      <div class="product-type ${p.type}">${p.type === 'n' ? 'AZOT' : p.type === 'p' ? 'FOSFOR' : 'POTAS'}</div>
      <div class="product-name">${p.name}</div>
      <div class="product-content">${p.content}</div>
      <div class="product-dose">Dawka: <strong>${p.dose}</strong></div>
    </div>
  `).join('');
}

// ---- CSV/SHP EXPORT ----
document.getElementById('export-shp-btn').addEventListener('click', async () => {
   if (!lastAOI || !lastPercentiles || !lastRates) {
       alert("Najpierw narysuj obszar (AOI) na mapie i poczekaj na odpowiedź serwera, upewniając się, że strefy VRA i wyliczone dawki są widoczne.");
       return;
   }
   
   const btn = document.getElementById('export-shp-btn');
   const originalText = btn.innerHTML;
   btn.innerHTML = 'Generowanie SHP...';
   btn.disabled = true;
   
   try {
     const lat = document.getElementById('map-lat').value;
     const lng = document.getElementById('map-lng').value;
     
     const res = await fetch(`${API_BASE}/api/export_shapefile?lat=${lat}&lng=${lng}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
           geojson: lastAOI,
           p33: lastPercentiles.p33,
           p67: lastPercentiles.p67,
           rates: lastRates
        })
     });
     
     if(!res.ok) throw new Error("Błąd z generowaniem: " + res.statusText);
     const data = await res.json();
     if(data.status === 'success') {
       window.location.href = data.download_url;
     } else {
       throw new Error(data.message || 'Nieudane generowanie.');
     }
   } catch(e) {
     alert("Błąd tworzenia opcji SHAPEFILE: " + e.message);
   } finally {
     btn.innerHTML = originalText;
     btn.disabled = false;
   }
});

document.getElementById('export-btn').addEventListener('click', () => {
  const result = calculate();
  const { N_total, P_total, K_total, zones, crop, area } = result;

  const header = 'Strefa,Percentyl NDVI,Klasa,NDVI,NDRE,Pow (ha),N (kg/ha),P2O5 (kg/ha),K2O (kg/ha),Korekta\n';
  const zoneLabel = { high: 'Wysoka', medium: 'Średnia', low: 'Niska' };
  const corrLabel = { high: '-20% N', medium: '±0%', low: '+20% N' };

  const rows = zones.map(z =>
    `${z.id},${z.pctile},${zoneLabel[z.zone]},${z.ndvi},${z.ndre},${z.area},${Math.round(N_total * z.nFactor)},${Math.round(P_total * z.pFactor)},${Math.round(K_total * z.kFactor)},${corrLabel[z.zone]}`
  ).join('\n');

  const meta = `\n\nUprawa,${CROP_DATA[crop].name}\nPowierzchnia,${area} ha\nData,${new Date().toLocaleDateString('pl-PL')}\n`;
  const csv = '\uFEFF' + header + rows + meta;

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `agrosat_nawozenie_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

// ---- CALCULATE BUTTON ----
document.getElementById('calculate-btn').addEventListener('click', () => {
  const btn = document.getElementById('calculate-btn');
  btn.textContent = '...przeliczam';
  btn.disabled = true;

  setTimeout(() => {
    const result = calculate();
    if (result.error) {
       alert(result.error);
       btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/></svg> Oblicz Dawki Nawozów`;
       btn.disabled = false;
       return;
    }
    updateUI(result);
    btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/></svg> Przelicz ponownie`;
    btn.disabled = false;

    // Scroll to results
    document.getElementById('results-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 350);
});

// ---- LOAD CHART.JS ----
function loadChartJs(cb) {
  if (window.Chart) { cb(); return; }
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.2/dist/chart.umd.min.js';
  s.onload = cb;
  document.head.appendChild(s);
}

// ---- INITIAL RENDER / BOOTSTRAP ----
function loadLeafletThenChart(cb) {
  // Leaflet is already included in head. Leaflet.draw is also there.
  // We just wait for DOM to load, chart is needed for chart canvas
  loadChartJs(() => {
    initMap();
    if(cb) cb();
  });
}

function bootApp() {
  loadLeafletThenChart(() => {
    // Aplikacja ładuje się we wczesnym stadium z pustym interfejsem. Oczekuje na narysowanie AOI.
  });
}

if(document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootApp);
} else {
  bootApp();
}

// Redraw map on theme change
const observer = new MutationObserver(() => {
  const result = calculate();
  if (chartInstance) { drawNpkChart(result); }
});
observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
