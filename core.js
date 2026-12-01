/**
 * Core mathematical, security, and 3-Agent AI routing module.
 * Shared between browser UI and automated Node.js tests.
 */

const CAMERA = { fx: 580, fy: 580, cx: 320, cy: 170 };

/**
 * Escapes HTML special characters to prevent Cross-Site Scripting (XSS).
 * @param {string} str
 * @returns {string}
 */
function escapeHTML(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Projects UAV image pixel coordinates (u, v) to WGS84 latitude/longitude.
 */
function pixelToGeo(u, v, uavLat, uavLon, altM, yawDeg, pitchDeg) {
  const xn = (u - CAMERA.cx) / CAMERA.fx;
  const yn = (v - CAMERA.cy) / CAMERA.fy;
  const pitchRad = (pitchDeg * Math.PI) / 180;
  const yawRad = (yawDeg * Math.PI) / 180;

  const groundDepth = altM / Math.max(0.35, Math.abs(Math.sin(pitchRad)));
  const dxCam = xn * groundDepth * 0.45;
  const dyCam = -yn * groundDepth * 0.45;

  const dEast = dxCam * Math.cos(yawRad) - dyCam * Math.sin(yawRad);
  const dNorth = dxCam * Math.sin(yawRad) + dyCam * Math.cos(yawRad);

  const metersPerDegLat = 111132.92;
  const metersPerDegLon = 111319.49 * Math.cos((uavLat * Math.PI) / 180);

  return {
    lat: +(uavLat + dNorth / metersPerDegLat).toFixed(6),
    lon: +(uavLon + dEast / metersPerDegLon).toFixed(6),
    alt: 12.0
  };
}

/**
 * Computes Haversine distance in meters between two WGS84 coordinates.
 */
function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Executes the deterministic 3-Agent AI Disaster Response Pipeline.
 */
function generateDeterministicPlan(georefRecords, roads, activeCitizenSOS = null) {
  const blockedRoads = roads.filter((r) => r.blocked).map((r) => r.name);
  const allBlocked = blockedRoads.length === roads.length && roads.length > 0;
  const bypassBlocked = roads[0]?.blocked ?? false;
  const taramaniBlocked = roads[1]?.blocked ?? false;
  const vijayBlocked = roads[2]?.blocked ?? false;

  const modeVijay = allBlocked
    ? 'Chetak Helicopter Airlift'
    : vijayBlocked || bypassBlocked
      ? 'NDRF Inflatable Boat (2x)'
      : 'Rapid Ground Ambulance';

  const modeTaramani = taramaniBlocked
    ? 'NDRF Inflatable Boat (1x)'
    : '4x4 Rescue Van + Ambulance';

  const r0 = georefRecords[0] || { latitude: 12.9792, longitude: 80.2201 };
  const r4 = georefRecords[4] || { latitude: 12.9771, longitude: 80.2225 };
  const r6 = georefRecords[6] || { latitude: 12.9760, longitude: 80.2238 };

  const priorities = [
    {
      rank: 'P1 — CRITICAL',
      sector: 'Velachery Vijay Nagar',
      coords: `${r0.latitude}, ${r0.longitude}`,
      severity: '9.4 / 10',
      deployment: modeVijay,
      evac_target: 'Prashanth Super Speciality Hospital (0.6 km NW)',
      reasoning: `2 trapped persons (DET-01, DET-02) + 1 flooded building (DET-08) inside deep SAR flood zone. ${
        vijayBlocked
          ? 'Vijay Nagar Main Arterial is blocked, requiring water/air extraction.'
          : 'Primary 100ft Bypass flooded; using alternate approach.'
      }`
    },
    {
      rank: 'P2 — HIGH',
      sector: 'Pallikaranai Edge & 100ft Bypass',
      coords: `${r4.latitude}, ${r4.longitude}`,
      severity: '8.1 / 10',
      deployment: bypassBlocked ? 'NDRF Inflatable Boat (1x)' : 'Ground Rescue Unit',
      evac_target: 'Velachery Govt High School Shelter (0.8 km NE)',
      reasoning: `1 stranded person (DET-05), 1 submerged vehicle (DET-03), and damaged structure (DET-04). ${
        bypassBlocked
          ? '100ft Bypass Road submerged—boat dispatch mandatory.'
          : 'Road passable for high-clearance rescue truck.'
      }`
    },
    {
      rank: 'P3 — MODERATE',
      sector: 'Taramani Link Sector',
      coords: `${r6.latitude}, ${r6.longitude}`,
      severity: '6.8 / 10',
      deployment: modeTaramani,
      evac_target: 'Velachery Govt High School Shelter (0.9 km N)',
      reasoning: `1 person near stalled vehicle (DET-06, DET-07). ${
        taramaniBlocked
          ? 'Taramani Link Road marked flooded; switched to boat rescue.'
          : 'Taramani Link Road currently open for fastest ground extraction.'
      }`
    }
  ];

  if (activeCitizenSOS) {
    priorities.unshift({
      rank: 'P0 — VOICE SOS OVERRIDE',
      sector: activeCitizenSOS.sector,
      coords: `${activeCitizenSOS.latitude}, ${activeCitizenSOS.longitude}`,
      severity: '9.9 / 10',
      deployment: allBlocked ? 'Chetak Helicopter Airlift' : 'NDRF Rapid Boat + 108 Ambulance',
      evac_target: 'Prashanth Super Speciality Hospital (0.5 km NW)',
      reasoning: `Direct 112 Voice SOS received at ${activeCitizenSOS.timestamp}: "${activeCitizenSOS.transcript}". Indoor survivors invisible to UAV cameras—auto-elevated to Priority 0.`
    });
    priorities.pop();
  }

  return {
    agent_1_damage: {
      status: 'COMPLETE',
      summary: activeCitizenSOS
        ? 'Merged 1 live Citizen Voice SOS + 4 UAV person detections inside 4.82 km² SAR flood polygon. Peak severity elevated to 9.9/10.'
        : 'Identified 4 stranded persons, 2 submerged vehicles, and 2 flood-damaged buildings inside 4.82 km² SAR flood polygon. Peak severity: 9.4/10.'
    },
    agent_2_routing: {
      status: 'COMPLETE',
      blocked_corridors: blockedRoads,
      summary:
        blockedRoads.length === 0
          ? 'All 3 arterial roads open. Ground ambulance access verified from Prashanth Hospital.'
          : `${blockedRoads.length} corridor(s) submerged (${blockedRoads.join(', ')}). Re-routed high-priority clusters to ${
              allBlocked ? 'airlift' : 'amphibious NDRF boat'
            } deployment.`
    },
    agent_3_commander: {
      status: 'COMPLETE',
      summary: `Generated ${priorities.length} prioritized, explainable rescue dispatches grounded in ${georefRecords.length} georeferenced detections${
        activeCitizenSOS ? ' + 1 Voice SOS' : ''
      }.`,
      priorities
    }
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CAMERA, escapeHTML, pixelToGeo, haversineMeters, generateDeterministicPlan };
}
