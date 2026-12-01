const test = require('node:test');
const assert = require('node:assert/strict');
const {
  escapeHTML,
  pixelToGeo,
  haversineMeters,
  generateDeterministicPlan
} = require('../core.js');

test('escapeHTML neutralizes XSS script injection', () => {
  const malicious = '<script>alert("xss")</script>';
  const safe = escapeHTML(malicious);
  assert.equal(safe, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
});

test('pixelToGeo projects center pixel close to UAV GNSS position', () => {
  const geo = pixelToGeo(320, 170, 12.9792, 80.2201, 85, 140, -65);
  assert.equal(geo.lat, 12.9792);
  assert.equal(geo.lon, 80.2201);
  assert.equal(geo.alt, 12.0);
});

test('haversineMeters computes accurate short-range distance', () => {
  const dist = haversineMeters(12.9792, 80.2201, 12.9792, 80.2201);
  assert.equal(dist, 0);

  const distStep = haversineMeters(12.9792, 80.2201, 12.9801, 80.2201);
  assert.ok(distStep > 95 && distStep < 105, `Expected ~100m, got ${distStep}`);
});

test('3-Agent pipeline switches to Helicopter Airlift when all roads are blocked', () => {
  const roads = [
    { id: 'RD-1', name: 'Bypass', blocked: true },
    { id: 'RD-2', name: 'Taramani', blocked: true },
    { id: 'RD-3', name: 'Vijay Nagar', blocked: true }
  ];
  const plan = generateDeterministicPlan([], roads, null);
  assert.equal(plan.agent_3_commander.priorities[0].deployment, 'Chetak Helicopter Airlift');
  assert.equal(plan.agent_2_routing.blocked_corridors.length, 3);
});

test('Citizen Voice SOS triggers P0 override at top of dispatch queue', () => {
  const roads = [
    { id: 'RD-1', name: 'Bypass', blocked: true },
    { id: 'RD-2', name: 'Taramani', blocked: false },
    { id: 'RD-3', name: 'Vijay Nagar', blocked: false }
  ];
  const sos = {
    id: 'SOS-112',
    timestamp: '09:15:00',
    transcript: '3 people trapped on 2nd floor',
    latitude: 12.9781,
    longitude: 80.2219,
    sector: 'Velachery Indoor SOS'
  };
  const plan = generateDeterministicPlan([], roads, sos);
  assert.equal(plan.agent_3_commander.priorities[0].rank, 'P0 — VOICE SOS OVERRIDE');
  assert.equal(plan.agent_3_commander.priorities[0].severity, '9.9 / 10');
});
