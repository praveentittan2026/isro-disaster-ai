'use strict';

/**
 * UI Controller for ISRO DMSP Agentic AI Disaster Assessment Dashboard.
 * Connects Leaflet SAR map, UAV YOLO11n canvas, Web Speech API, and 3-Agent pipeline.
 */

const UAV_STATE = { lat: 12.9785, lon: 80.2215, alt: 85, yaw: 140, pitch: -65 };

const DETECTIONS = [
  { id: 'DET-01', label: 'Person (0.94)', u: 180, v: 120, color: '#ef4444' },
  { id: 'DET-02', label: 'Person (0.91)', u: 210, v: 135, color: '#ef4444' },
  { id: 'DET-03', label: 'Submerged Car (0.89)', u: 410, v: 210, color: '#f59e0b' },
  { id: 'DET-04', label: 'Damaged Bldg (0.87)', u: 460, v: 110, color: '#38bdf8' },
  { id: 'DET-05', label: 'Person (0.92)', u: 350, v: 240, color: '#ef4444' },
  { id: 'DET-06', label: 'Stalled Van (0.85)', u: 520, v: 260, color: '#f59e0b' },
  { id: 'DET-07', label: 'Person (0.88)', u: 540, v: 250, color: '#ef4444' },
  { id: 'DET-08', label: 'Flooded Bldg (0.90)', u: 150, v: 160, color: '#38bdf8' }
];

const ROADS = [
  { id: 'RD-1', name: '100ft Velachery Bypass Road', blocked: true },
  { id: 'RD-2', name: 'Taramani Link Road', blocked: false },
  { id: 'RD-3', name: 'Vijay Nagar Main Arterial', blocked: false }
];

let activeCitizenSOS = null;
let latestPlan = null;
let sarVisible = true;
let map, sarLayer, sosMarker;

function computeGeorefRecords() {
  return DETECTIONS.map((d) => {
    const geo = pixelToGeo(
      d.u,
      d.v,
      UAV_STATE.lat,
      UAV_STATE.lon,
      UAV_STATE.alt,
      UAV_STATE.yaw,
      UAV_STATE.pitch
    );
    return { ...d, latitude: geo.lat, longitude: geo.lon };
  });
}

function initMap(records) {
  map = L.map('map').setView([12.9782, 80.2215], 15);
  L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    { attribution: 'Tiles &copy; Esri | ISRO DMSP Simulation' }
  ).addTo(map);

  const sarCoords = [
    [12.982, 80.217],
    [12.982, 80.226],
    [12.974, 80.226],
    [12.974, 80.217]
  ];
  sarLayer = L.polygon(sarCoords, {
    color: '#38bdf8',
    fillColor: '#0284c7',
    fillOpacity: 0.35
  })
    .bindPopup('ISRO RISAT/EOS-04 SAR Flood Mask (4.82 km²)')
    .addTo(map);

  records.forEach((r) => {
    L.circleMarker([r.latitude, r.longitude], {
      radius: 6,
      color: r.color,
      fillColor: r.color,
      fillOpacity: 0.85
    })
      .bindPopup(`${escapeHTML(r.id)}: ${escapeHTML(r.label)}`)
      .addTo(map);
  });
}

function drawUAVFeed() {
  const canvas = document.getElementById('uav-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle tactical grid
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Draw YOLO11n bounding boxes
  DETECTIONS.forEach((d) => {
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(d.u - 22, d.v - 18, 44, 36);
    ctx.fillStyle = d.color;
    ctx.font = '11px monospace';
    ctx.fillText(`${d.id} ${d.label}`, d.u - 22, d.v - 22);
  });

  ctx.fillStyle = '#38bdf8';
  ctx.font = '12px monospace';
  ctx.fillText('UAV EDGE: YOLO11n INT8 | 2.1 KB/s GeoJSON | ALT 85m', 12, 20);
}

function renderPlan(plan) {
  latestPlan = plan;
  const container = document.getElementById('agent-output');
  if (!container) return;

  const cardsHtml = plan.agent_3_commander.priorities
    .map((p, idx) => {
      const cls = p.rank.startsWith('P0') ? 'card p0' : idx === 0 ? 'card p1' : 'card';
      return `
        <article class="${cls}">
          <strong>${escapeHTML(p.rank)} — ${escapeHTML(p.sector)}</strong><br />
          <span>Severity: ${escapeHTML(p.severity)} | GPS: ${escapeHTML(p.coords)}</span><br />
          <span><strong>Dispatch:</strong> ${escapeHTML(p.deployment)}</span><br />
          <span><strong>Evac Target:</strong> ${escapeHTML(p.evac_target)}</span><br />
          <span>${escapeHTML(p.reasoning)}</span>
        </article>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="card">
      <strong>Agent 1 (Damage):</strong> ${escapeHTML(plan.agent_1_damage.summary)}<br />
      <strong>Agent 2 (Routing):</strong> ${escapeHTML(plan.agent_2_routing.summary)}
    </div>
    ${cardsHtml}
  `;
}

function runPipeline() {
  const records = computeGeorefRecords();
  const plan = generateDeterministicPlan(records, ROADS, activeCitizenSOS);
  renderPlan(plan);
}

function triggerCitizenSOS(transcript) {
  const now = new Date().toLocaleTimeString('en-IN', { hour12: false });
  activeCitizenSOS = {
    id: 'SOS-112',
    timestamp: now,
    transcript: transcript || '3 people trapped on 2nd floor, water rising fast',
    latitude: 12.9781,
    longitude: 80.2219,
    sector: 'Velachery Indoor Voice SOS'
  };

  const statusEl = document.getElementById('sos-status');
  if (statusEl) {
    statusEl.textContent = `ACTIVE P0 SOS (${now}): "${activeCitizenSOS.transcript}"`;
  }

  if (map) {
    if (sosMarker) map.removeLayer(sosMarker);
    sosMarker = L.circleMarker([activeCitizenSOS.latitude, activeCitizenSOS.longitude], {
      radius: 9,
      color: '#ffffff',
      fillColor: '#ef4444',
      fillOpacity: 1
    })
      .bindPopup(`P0 VOICE SOS: ${escapeHTML(activeCitizenSOS.transcript)}`)
      .addTo(map)
      .openPopup();
  }

  runPipeline();
}

function setupEventListeners() {
  document.getElementById('btn-sar')?.addEventListener('click', (e) => {
    sarVisible = !sarVisible;
    e.currentTarget.setAttribute('aria-pressed', String(sarVisible));
    if (sarVisible) sarLayer.addTo(map);
    else map.removeLayer(sarLayer);
  });

  document.getElementById('btn-run-agents')?.addEventListener('click', runPipeline);

  document.querySelectorAll('.road-toggle').forEach((checkbox) => {
    checkbox.addEventListener('change', (e) => {
      const idx = Number(e.target.dataset.index);
      if (ROADS[idx]) ROADS[idx].blocked = e.target.checked;
      runPipeline();
    });
  });

  document.getElementById('btn-sim-sos')?.addEventListener('click', () => {
    triggerCitizenSOS('Family of 3 trapped indoors on 2nd floor near Vijay Nagar');
  });

  document.getElementById('btn-voice-sos')?.addEventListener('click', () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const statusEl = document.getElementById('sos-status');
    if (!SpeechRec) {
      if (statusEl) statusEl.textContent = 'Web Speech API not supported in this browser. Using simulated SOS.';
      triggerCitizenSOS('Voice fallback: 2 elderly persons stranded in Velachery');
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = document.getElementById('sos-lang')?.value || 'en-IN';
    recognition.onstart = () => {
      if (statusEl) statusEl.textContent = 'Listening for Voice SOS... Speak now.';
    };
    recognition.onresult = (event) => {
      const text = event.results[0][0].transcript;
      triggerCitizenSOS(text);
    };
    recognition.onerror = () => {
      if (statusEl) statusEl.textContent = 'Microphone unavailable. Try "Simulate Indoor SOS".';
    };
    recognition.start();
  });

  document.getElementById('btn-speak')?.addEventListener('click', () => {
    if (!latestPlan || !('speechSynthesis' in window)) return;
    const top = latestPlan.agent_3_commander.priorities[0];
    const msg = new SpeechSynthesisUtterance(
      `Priority dispatch for ${top.sector}. Deploy ${top.deployment}. Evacuate to ${top.evac_target}.`
    );
    msg.lang = 'en-IN';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(msg);
  });

  document.getElementById('btn-escalate')?.addEventListener('click', () => {
    const log = document.getElementById('escalation-log');
    if (!log) return;
    const steps = [
      'Tier 1: Alerted 112 ERSS Police & Fire...',
      'Tier 2: Escalated to 1070 TNSDMA Flood Control...',
      'Tier 3: Dispatched 108 Emergency Ambulance...',
      'Tier 4: NDRF Inflatable Boat / Airlift Confirmed.'
    ];
    let i = 0;
    log.textContent = steps[0];
    const timer = setInterval(() => {
      i += 1;
      if (i >= steps.length) {
        clearInterval(timer);
        return;
      }
      log.textContent = steps[i];
    }, 1200);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const records = computeGeorefRecords();
  initMap(records);
  drawUAVFeed();
  setupEventListeners();
  runPipeline();
});
