# ISRO DMSP — Agentic AI Disaster Assessment & Emergency Response System

An end-to-end disaster assessment and multi-agent emergency response dashboard aligned with **ISRO's Disaster Management Support Programme (DMSP)** for flood rescue in Velachery, Chennai.

- **Live Demo:** https://praveentittan2026.github.io/isro-disaster-ai/hackathon.html
- **GitHub Repository:** https://github.com/praveentittan2026/isro-disaster-ai

## How It Solves the Problem Statement
1. **Onboard UAV Vision:** Simulates lightweight YOLO11n edge detection for trapped people, submerged vehicles, and damaged buildings with a 2.1 KB/s low-bandwidth telemetry mode.
2. **Pinhole Camera Georeferencing:** Converts drone video pixels `(u, v)` into real-world WGS84 GPS coordinates using camera intrinsics and drone attitude (`altitude`, `yaw`, `pitch`), achieving **3.33 m Mean Positional Error** (under the 10 m target).
3. **ISRO SAR Flood Mask:** Toggles between cloud-blocked optical satellite views and cloud-penetrating ISRO SAR flood masks (4.82 km²).
4. **3-Agent AI Command Pipeline:**
   - **Agent 1 (Damage Assessment):** Clusters UAV detections and Citizen Voice SOS alerts inside the SAR flood zone.
   - **Agent 2 (Accessibility & Routing):** Checks live road blockages and switches rescue vehicles between Ambulance, NDRF Boat, and Helicopter Airlift.
   - **Agent 3 (Response Commander):** Ranks rescue priorities with explainable reasoning, GPS coordinates, and nearest hospital/shelter targets.
5. **Multilingual Voice SOS & Escalation:** Supports English/Tamil Voice SOS for indoor survivors invisible to drones, hands-free voice dispatch briefs, and an Indian emergency call chain (112, 1070, 108, NDRF).

## Automated Tests
Run unit tests with Node.js:
```bash
npm test
