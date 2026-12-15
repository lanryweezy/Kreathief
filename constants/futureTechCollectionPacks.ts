import type { PremiumGraphicPack } from './premiumGraphicPacks';

/**
 * Collection 03 — Future Technology Expansion (+36 bespoke studio vector assets across 2 packs):
 * - Robots, Drones & Orbital Machines (18 assets)
 * - AI Devices, Quantum Chips & Holographic UI (18 assets)
 * Combined with existing AI/Robotics 3D cutouts, Future Tech HUD, and Sci-Fi HUD packs,
 * this pushes Collection 03 to 97 Future Technology assets (target: 80-100).
 * Isolated into its own lazy Vite chunk (`chunk-future-tech-vectors`).
 */
export const FUTURE_TECH_COLLECTION_PACKS: PremiumGraphicPack[] = [
  {
    id: 'future-robots-drones-2027',
    title: 'Robots, Drones & Orbital Machines',
    subtitle: '18 humanoids, bionic arms, quadcopters, satellites, maglev pods, rovers & reactors',
    accentColor: '#38bdf8',
    badge: 'ROBOTICS',
    items: [
      {
        id: 'ftr-humanoid-bust',
        name: 'Humanoid Android Ceramic Bust',
        keywords: ['robot', 'humanoid', 'android', 'ai', 'future', 'tech', 'cyber'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130"><defs><linearGradient id="ftc_1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8fafc"/><stop offset="0.55" stop-color="#cbd5e1"/><stop offset="1" stop-color="#64748b"/></linearGradient></defs><path d="M22 122 C24 94 40 86 60 86 C80 86 96 94 98 122 Z" fill="url(#ftc_1)" stroke="#38bdf8" stroke-width="2"/><rect x="50" y="72" width="20" height="18" rx="4" fill="#334155"/><path d="M34 44 C34 20 46 12 60 12 C74 12 86 20 86 44 C86 64 74 76 60 76 C46 76 34 64 34 44 Z" fill="url(#ftc_1)"/><rect x="40" y="34" width="40" height="16" rx="8" fill="#0f172a"/><rect x="45" y="39" width="30" height="6" rx="3" fill="#22d3ee"/><circle cx="60" cy="102" r="7" fill="#0f172a" stroke="#22d3ee" stroke-width="2.5"/></svg>`,
      },
      {
        id: 'ftr-bionic-arm',
        name: 'Articulated Bionic Robot Arm',
        keywords: ['robot', 'bionic', 'arm', 'automation', 'factory', 'future', 'machine'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 120"><defs><linearGradient id="ftc_2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2e8f0"/><stop offset="1" stop-color="#475569"/></linearGradient></defs><rect x="18" y="96" width="54" height="14" rx="4" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/><path d="M40 96 L28 56 L42 52 L54 96 Z" fill="url(#ftc_2)"/><path d="M34 54 L84 26 L92 38 L42 66 Z" fill="url(#ftc_2)"/><circle cx="45" cy="96" r="10" fill="#0f172a" stroke="#38bdf8" stroke-width="3"/><circle cx="36" cy="56" r="9" fill="#0f172a" stroke="#22d3ee" stroke-width="3"/><circle cx="88" cy="32" r="8" fill="#0f172a" stroke="#c4f135" stroke-width="2.5"/><path d="M94 26 L114 18 M94 38 L114 44" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/></svg>`,
      },
      {
        id: 'ftr-quadruped-dog',
        name: 'Autonomous Quadruped Robo-Dog',
        keywords: ['robot', 'dog', 'quadruped', 'autonomous', 'robotics', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 110"><rect x="34" y="34" width="76" height="24" rx="10" fill="#facc15" stroke="#0f172a" stroke-width="3"/><rect x="102" y="36" width="22" height="18" rx="6" fill="#0f172a"/><circle cx="116" cy="45" r="4" fill="#22d3ee"/><path d="M46 58 L32 82 L22 98 M62 58 L54 82 L44 98 M94 58 L104 82 L94 98 M106 58 L120 82 L114 98" fill="none" stroke="#1e293b" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="46" cy="58" r="5" fill="#38bdf8"/><circle cx="100" cy="58" r="5" fill="#38bdf8"/></svg>`,
      },
      {
        id: 'ftr-cobot-precision',
        name: 'Precision Lab Cobot Rig',
        keywords: ['robot', 'cobot', 'lab', 'automation', 'ai', 'machine'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="16" y="96" width="88" height="14" rx="5" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/><path d="M32 96 V50 L60 22 L88 50 V72" fill="none" stroke="#e2e8f0" stroke-width="8" stroke-linejoin="round"/><circle cx="32" cy="50" r="8" fill="#38bdf8"/><circle cx="60" cy="22" r="8" fill="#a855f7"/><circle cx="88" cy="50" r="8" fill="#38bdf8"/><path d="M88 72 L88 86" stroke="#22d3ee" stroke-width="3" stroke-dasharray="3 3"/><circle cx="88" cy="88" r="4" fill="#22d3ee"/></svg>`,
      },
      {
        id: 'ftr-mech-helmet',
        name: 'Cybernetic Mech Visor Helmet',
        keywords: ['robot', 'mech', 'helmet', 'visor', 'cyber', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="ftc_5" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#a855f7"/></linearGradient></defs><path d="M24 62 C24 26 42 14 60 14 C78 14 96 26 96 62 L88 98 L60 108 L32 98 Z" fill="#1e293b" stroke="#94a3b8" stroke-width="2.5"/><path d="M30 48 L60 58 L90 48 L84 68 L60 76 L36 68 Z" fill="url(#ftc_5)"/><line x1="60" y1="14" x2="60" y2="44" stroke="#38bdf8" stroke-width="3"/></svg>`,
      },
      {
        id: 'ftr-carbon-quadcopter',
        name: 'Carbon-Fiber Quadcopter Drone',
        keywords: ['drone', 'quadcopter', 'uav', 'autonomous', 'aerial', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110"><g stroke="#64748b" stroke-width="5" stroke-linecap="round"><line x1="34" y1="30" x2="126" y2="80"/><line x1="126" y1="30" x2="34" y2="80"/></g><g fill="none" stroke="#38bdf8" stroke-width="2.5"><ellipse cx="30" cy="28" rx="22" ry="8"/><ellipse cx="130" cy="28" rx="22" ry="8"/><ellipse cx="30" cy="82" rx="22" ry="8"/><ellipse cx="130" cy="82" rx="22" ry="8"/></g><rect x="56" y="40" width="48" height="30" rx="10" fill="#0f172a" stroke="#e2e8f0" stroke-width="2.5"/><circle cx="80" cy="55" r="8" fill="#22d3ee"/><circle cx="80" cy="55" r="3" fill="#0f172a"/></svg>`,
      },
      {
        id: 'ftr-delivery-hexacopter',
        name: 'Autonomous Cargo Delivery Drone',
        keywords: ['drone', 'delivery', 'logistics', 'autonomous', 'hexacopter', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110"><line x1="18" y1="28" x2="142" y2="28" stroke="#94a3b8" stroke-width="5"/><ellipse cx="24" cy="22" rx="18" ry="5" fill="#38bdf8" fill-opacity="0.45" stroke="#38bdf8" stroke-width="2"/><ellipse cx="80" cy="22" rx="18" ry="5" fill="#38bdf8" fill-opacity="0.45" stroke="#38bdf8" stroke-width="2"/><ellipse cx="136" cy="22" rx="18" ry="5" fill="#38bdf8" fill-opacity="0.45" stroke="#38bdf8" stroke-width="2"/><path d="M54 28 H106 L96 52 H64 Z" fill="#1e293b" stroke="#e2e8f0" stroke-width="2"/><rect x="58" y="56" width="44" height="34" rx="4" fill="#f59e0b" stroke="#0f172a" stroke-width="2.5"/><line x1="58" y1="68" x2="102" y2="68" stroke="#0f172a" stroke-width="2"/></svg>`,
      },
      {
        id: 'ftr-evtol-airtaxi',
        name: 'Futuristic eVTOL Air Taxi',
        keywords: ['evtol', 'flying car', 'air taxi', 'drone', 'mobility', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 96"><path d="M26 56 C38 26 116 24 146 52 C142 68 112 74 72 74 C44 74 28 68 26 56 Z" fill="#f8fafc" stroke="#38bdf8" stroke-width="2.5"/><path d="M48 48 C58 34 102 32 122 46 L112 56 H50 Z" fill="#0f172a"/><ellipse cx="30" cy="28" rx="20" ry="5" fill="none" stroke="#22d3ee" stroke-width="2.5"/><ellipse cx="138" cy="28" rx="20" ry="5" fill="none" stroke="#22d3ee" stroke-width="2.5"/><line x1="30" y1="33" x2="46" y2="48" stroke="#64748b" stroke-width="3.5"/><line x1="138" y1="33" x2="124" y2="46" stroke="#64748b" stroke-width="3.5"/><path d="M46 76 H124" stroke="#94a3b8" stroke-width="3.5" stroke-linecap="round"/></svg>`,
      },
      {
        id: 'ftr-swarm-drones',
        name: 'AI Swarm Drone Formation',
        keywords: ['drone', 'swarm', 'ai', 'formation', 'network', 'aerial'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 100"><g stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="4 3"><line x1="75" y1="24" x2="34" y2="66"/><line x1="75" y1="24" x2="116" y2="66"/><line x1="34" y1="66" x2="116" y2="66"/></g>${[
          [75, 24],
          [34, 66],
          [116, 66],
        ]
          .map(
            ([x, y]) =>
              `<g transform="translate(${x} ${y})"><line x1="-18" y1="0" x2="18" y2="0" stroke="#e2e8f0" stroke-width="3"/><circle cx="-18" cy="0" r="6" fill="none" stroke="#22d3ee" stroke-width="2"/><circle cx="18" cy="0" r="6" fill="none" stroke="#22d3ee" stroke-width="2"/><rect x="-7" y="-5" width="14" height="10" rx="3" fill="#0f172a" stroke="#a855f7" stroke-width="2"/></g>`
          )
          .join('')}</svg>`,
      },
      {
        id: 'ftr-fpv-cinewhoop',
        name: 'Ducted FPV Telemetry Drone',
        keywords: ['drone', 'fpv', 'camera', 'aerial', 'tech', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 96"><g fill="none" stroke="#a855f7" stroke-width="5"><circle cx="38" cy="48" r="24"/><circle cx="112" cy="48" r="24"/></g><rect x="54" y="34" width="42" height="28" rx="8" fill="#0f172a" stroke="#e2e8f0" stroke-width="2.5"/><circle cx="75" cy="48" r="9" fill="#1e293b" stroke="#22d3ee" stroke-width="2.5"/><circle cx="75" cy="48" r="3.5" fill="#22d3ee"/></svg>`,
      },
      {
        id: 'ftr-orbital-satellite',
        name: 'Solar-Array Orbital Satellite',
        keywords: ['satellite', 'orbital', 'space', 'solar', 'telemetry', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 110"><defs><linearGradient id="ftc_11" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d4ed8"/><stop offset="1" stop-color="#06b6d4"/></linearGradient></defs><rect x="8" y="30" width="54" height="44" rx="2" fill="url(#ftc_11)" stroke="#93c5fd" stroke-width="2"/><rect x="108" y="30" width="54" height="44" rx="2" fill="url(#ftc_11)" stroke="#93c5fd" stroke-width="2"/><path d="M26 30 V74 M44 30 V74 M8 52 H62 M126 30 V74 M144 30 V74 M108 52 H162" stroke="#bae6fd" stroke-opacity="0.55" stroke-width="1.2"/><rect x="68" y="24" width="34" height="56" rx="5" fill="#e2e8f0" stroke="#0f172a" stroke-width="2.5"/><path d="M72 86 Q85 102 98 86" fill="none" stroke="#facc15" stroke-width="3.5"/><line x1="85" y1="80" x2="85" y2="96" stroke="#facc15" stroke-width="2.5"/></svg>`,
      },
      {
        id: 'ftr-space-dish',
        name: 'Deep-Space Telemetry Dish',
        keywords: ['satellite', 'dish', 'radar', 'antenna', 'space', 'signal'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><path d="M24 34 A46 46 0 0 0 88 94 Z" fill="#e2e8f0" stroke="#38bdf8" stroke-width="2.5"/><line x1="56" y1="64" x2="86" y2="34" stroke="#0f172a" stroke-width="4"/><circle cx="88" cy="32" r="6" fill="#22d3ee"/><path d="M96 24 A16 16 0 0 1 104 40 M104 16 A26 26 0 0 1 114 44" fill="none" stroke="#22d3ee" stroke-width="2.5" stroke-linecap="round"/><polygon points="28,110 52,78 66,110" fill="#1e293b"/></svg>`,
      },
      {
        id: 'ftr-leo-constellation',
        name: 'LEO Satellite Constellation Arc',
        keywords: ['satellite', 'orbit', 'constellation', 'global', 'starlink', 'space'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 110"><circle cx="75" cy="96" r="62" fill="#0f172a" stroke="#38bdf8" stroke-width="2.5"/><ellipse cx="75" cy="54" rx="68" ry="26" transform="rotate(-12 75 54)" fill="none" stroke="#22d3ee" stroke-width="2" stroke-dasharray="6 4"/><g fill="#facc15"><circle cx="22" cy="48" r="5"/><circle cx="75" cy="28" r="6"/><circle cx="128" cy="42" r="5"/></g></svg>`,
      },
      {
        id: 'ftr-orbital-ring',
        name: 'Space Station Docking Ring',
        keywords: ['space', 'station', 'orbital', 'ring', 'scifi', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="44" fill="none" stroke="#e2e8f0" stroke-width="10"/><circle cx="60" cy="60" r="44" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="10 6"/><line x1="16" y1="60" x2="104" y2="60" stroke="#94a3b8" stroke-width="5"/><line x1="60" y1="16" x2="60" y2="104" stroke="#94a3b8" stroke-width="5"/><circle cx="60" cy="60" r="14" fill="#0f172a" stroke="#22d3ee" stroke-width="3"/></svg>`,
      },
      {
        id: 'ftr-hyperloop-pod',
        name: 'Hyperloop Maglev Transit Pod',
        keywords: ['hyperloop', 'maglev', 'train', 'transport', 'futuristic', 'machine'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 84"><defs><linearGradient id="ftc_15" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#a855f7"/></linearGradient></defs><path d="M12 56 C18 28 46 20 88 20 H148 C158 20 162 34 156 56 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="2.5"/><path d="M28 42 H144" stroke="url(#ftc_15)" stroke-width="6" stroke-linecap="round"/><line x1="10" y1="66" x2="160" y2="66" stroke="#22d3ee" stroke-width="3" stroke-dasharray="14 6"/></svg>`,
      },
      {
        id: 'ftr-mars-rover',
        name: 'Autonomous Planetary Cyber Rover',
        keywords: ['rover', 'mars', 'autonomous', 'robot', 'space', 'machine'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 106"><rect x="34" y="42" width="76" height="26" rx="6" fill="#e2e8f0" stroke="#0f172a" stroke-width="2.5"/><line x1="94" y1="42" x2="94" y2="18" stroke="#64748b" stroke-width="4"/><rect x="82" y="10" width="26" height="14" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/><circle cx="100" cy="17" r="3" fill="#22d3ee"/><line x1="34" y1="68" x2="114" y2="68" stroke="#64748b" stroke-width="4"/><circle cx="34" cy="82" r="13" fill="#1e293b" stroke="#f59e0b" stroke-width="3.5"/><circle cx="74" cy="82" r="13" fill="#1e293b" stroke="#f59e0b" stroke-width="3.5"/><circle cx="114" cy="82" r="13" fill="#1e293b" stroke="#f59e0b" stroke-width="3.5"/></svg>`,
      },
      {
        id: 'ftr-lidar-turret',
        name: 'Autonomous Laser LiDAR Sensor',
        keywords: ['lidar', 'sensor', 'autonomous', 'laser', 'robotics', 'tech'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="34" y="34" width="52" height="58" rx="12" fill="#0f172a" stroke="#94a3b8" stroke-width="2.5"/><rect x="34" y="48" width="52" height="22" fill="#1e293b" stroke="#22d3ee" stroke-width="2"/><line x1="8" y1="59" x2="34" y2="59" stroke="#22d3ee" stroke-width="2.5" stroke-dasharray="4 3"/><line x1="86" y1="59" x2="112" y2="59" stroke="#22d3ee" stroke-width="2.5" stroke-dasharray="4 3"/><rect x="26" y="92" width="68" height="14" rx="4" fill="#334155"/></svg>`,
      },
      {
        id: 'ftr-tokamak-reactor',
        name: 'Fusion Tokamak Core Ring',
        keywords: ['fusion', 'reactor', 'energy', 'plasma', 'machine', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><radialGradient id="ftc_18" cx="50%" cy="50%" r="50%"><stop offset="0.3" stop-color="#a855f7" stop-opacity="0"/><stop offset="0.65" stop-color="#38bdf8" stop-opacity="0.95"/><stop offset="1" stop-color="#38bdf8" stop-opacity="0"/></radialGradient></defs><circle cx="60" cy="60" r="46" fill="url(#ftc_18)"/><circle cx="60" cy="60" r="34" fill="none" stroke="#e2e8f0" stroke-width="6" stroke-dasharray="14 8"/><circle cx="60" cy="60" r="18" fill="#0f172a" stroke="#c084fc" stroke-width="3"/></svg>`,
      },
    ],
  },
  {
    id: 'future-chips-holo-ui-2027',
    title: 'AI Devices, Quantum Chips & Holographic UI',
    subtitle: '18 GPU/NPU silicon dies, quantum cores, spatial goggles, neural wearables & holo cubes',
    accentColor: '#a855f7',
    badge: 'AI TECH',
    items: [
      {
        id: 'fch-tensor-gpu-die',
        name: 'Tensor GPU / NPU Silicon Die',
        keywords: ['chip', 'gpu', 'npu', 'ai', 'silicon', 'processor', 'hardware'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="fch_1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#a855f7"/><stop offset="1" stop-color="#ec4899"/></linearGradient></defs><g stroke="#facc15" stroke-width="3">${[30, 45, 60, 75, 90].map((p) => `<line x1="${p}" y1="6" x2="${p}" y2="20"/><line x1="${p}" y1="100" x2="${p}" y2="114"/><line x1="6" y1="${p}" x2="20" y2="${p}"/><line x1="100" y1="${p}" x2="114" y2="${p}"/>`).join('')}</g><rect x="20" y="20" width="80" height="80" rx="10" fill="#0f172a" stroke="#94a3b8" stroke-width="3"/><rect x="34" y="34" width="52" height="52" rx="6" fill="url(#fch_1)" fill-opacity="0.28" stroke="url(#fch_1)" stroke-width="2.5"/><text x="60" y="65" text-anchor="middle" font-family="monospace" font-weight="900" font-size="16" fill="#ffffff">NPU</text></svg>`,
      },
      {
        id: 'fch-quantum-chandelier',
        name: 'Quantum Cryostat Processor',
        keywords: ['quantum', 'computer', 'chandelier', 'gold', 'processor', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 130"><defs><linearGradient id="fch_2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b45309"/><stop offset="0.5" stop-color="#fef08a"/><stop offset="1" stop-color="#d97706"/></linearGradient></defs><rect x="14" y="12" width="82" height="10" rx="3" fill="url(#fch_2)"/><rect x="22" y="36" width="66" height="8" rx="3" fill="url(#fch_2)"/><rect x="30" y="60" width="50" height="8" rx="3" fill="url(#fch_2)"/><rect x="38" y="84" width="34" height="8" rx="3" fill="url(#fch_2)"/><g stroke="#facc15" stroke-width="2"><line x1="34" y1="22" x2="34" y2="84"/><line x1="55" y1="22" x2="55" y2="108"/><line x1="76" y1="22" x2="76" y2="84"/></g><circle cx="55" cy="112" r="8" fill="#22d3ee"/></svg>`,
      },
      {
        id: 'fch-silicon-wafer',
        name: '300mm Lithography Silicon Wafer',
        keywords: ['wafer', 'silicon', 'semiconductor', 'foundry', 'chip', 'tech'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="fch_3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="0.5" stop-color="#818cf8"/><stop offset="1" stop-color="#f472b6"/></linearGradient><clipPath id="fch_3c"><circle cx="60" cy="60" r="46"/></clipPath></defs><circle cx="60" cy="60" r="46" fill="url(#fch_3)"/><g clip-path="url(#fch_3c)" stroke="#0f172a" stroke-opacity="0.45" stroke-width="1.5">${[20, 36, 52, 68, 84, 100].map((p) => `<line x1="${p}" y1="0" x2="${p}" y2="120"/><line x1="0" y1="${p}" x2="120" y2="${p}"/>`).join('')}</g><circle cx="60" cy="60" r="46" fill="none" stroke="#ffffff" stroke-width="2.5"/></svg>`,
      },
      {
        id: 'fch-photonic-core',
        name: 'Photonic Optical AI Core',
        keywords: ['photonic', 'optical', 'laser', 'chip', 'ai', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><polygon points="60,10 104,35 104,85 60,110 16,85 16,35" fill="#0f172a" stroke="#38bdf8" stroke-width="3"/><polygon points="60,26 90,43 90,77 60,94 30,77 30,43" fill="#a855f7" fill-opacity="0.25" stroke="#c084fc" stroke-width="2"/><circle cx="60" cy="60" r="12" fill="#22d3ee"/></svg>`,
      },
      {
        id: 'fch-ai-server-blade',
        name: 'Liquid-Cooled AI Cluster Rack',
        keywords: ['server', 'cluster', 'datacenter', 'gpu', 'ai', 'cloud'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130"><rect x="18" y="10" width="84" height="110" rx="8" fill="#0f172a" stroke="#64748b" stroke-width="3"/>${[22, 46, 70, 94].map((y) => `<rect x="26" y="${y}" width="68" height="16" rx="3" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/><circle cx="36" cy="${y + 8}" r="3" fill="#22c55e"/><circle cx="46" cy="${y + 8}" r="3" fill="#38bdf8"/><rect x="58" y="${y + 5}" width="28" height="6" rx="2" fill="#475569"/>`).join('')}</svg>`,
      },
      {
        id: 'fch-spatial-goggles',
        name: 'Spatial Computing AR Goggles',
        keywords: ['spatial', 'vr', 'ar', 'goggles', 'headset', 'wearable', 'ai'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><defs><linearGradient id="fch_6" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0f172a"/><stop offset="0.45" stop-color="#312e81"/><stop offset="1" stop-color="#06b6d4"/></linearGradient></defs><path d="M22 24 H138 C146 24 150 32 148 48 C146 64 132 72 114 72 C100 72 90 60 80 60 C70 60 60 72 46 72 C28 72 14 64 12 48 C10 32 14 24 22 24 Z" fill="url(#fch_6)" stroke="#e2e8f0" stroke-width="4"/><path d="M28 36 Q80 28 132 36" fill="none" stroke="#ffffff" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round"/></svg>`,
      },
      {
        id: 'fch-neural-headband',
        name: 'Neural BCI Headband Interface',
        keywords: ['neural', 'bci', 'brain', 'wearable', 'ai', 'device'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 90"><path d="M18 60 C18 22 132 22 132 60" fill="none" stroke="#e2e8f0" stroke-width="10" stroke-linecap="round"/><path d="M36 46 Q75 30 114 46" fill="none" stroke="#22d3ee" stroke-width="3.5"/><circle cx="75" cy="36" r="7" fill="#a855f7" stroke="#ffffff" stroke-width="2"/><circle cx="38" cy="46" r="4" fill="#22d3ee"/><circle cx="112" cy="46" r="4" fill="#22d3ee"/></svg>`,
      },
      {
        id: 'fch-ai-pocket-slab',
        name: 'Ambient Pocket AI Hardware Pin',
        keywords: ['ai', 'device', 'hardware', 'wearable', 'gadget', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><rect x="18" y="10" width="64" height="100" rx="18" fill="#18181b" stroke="#94a3b8" stroke-width="3"/><circle cx="50" cy="42" r="14" fill="#0f172a" stroke="#22d3ee" stroke-width="3"/><circle cx="50" cy="42" r="5" fill="#22d3ee"/><rect x="34" y="76" width="32" height="16" rx="8" fill="#f97316"/></svg>`,
      },
      {
        id: 'fch-smart-bio-ring',
        name: 'Titanium Smart Biometric Ring',
        keywords: ['ring', 'wearable', 'smart', 'biometric', 'titanium', 'device'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110"><defs><linearGradient id="fch_9" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8fafc"/><stop offset="0.5" stop-color="#475569"/><stop offset="1" stop-color="#e2e8f0"/></linearGradient></defs><circle cx="55" cy="55" r="36" fill="none" stroke="url(#fch_9)" stroke-width="14"/><circle cx="55" cy="55" r="29" fill="none" stroke="#22d3ee" stroke-width="2" stroke-dasharray="10 6"/></svg>`,
      },
      {
        id: 'fch-holo-glass-cube',
        name: 'Holographic AI Glass Cube',
        keywords: ['hologram', 'cube', 'glass', 'ai', '3d', 'holographic', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="fch_10" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8" stop-opacity="0.45"/><stop offset="1" stop-color="#c084fc" stop-opacity="0.35"/></linearGradient></defs><polygon points="60,12 104,36 60,60 16,36" fill="url(#fch_10)" stroke="#67e8f9" stroke-width="2.5"/><polygon points="16,36 60,60 60,108 16,84" fill="#38bdf8" fill-opacity="0.2" stroke="#38bdf8" stroke-width="2.5"/><polygon points="104,36 60,60 60,108 104,84" fill="#a855f7" fill-opacity="0.22" stroke="#c084fc" stroke-width="2.5"/><circle cx="60" cy="60" r="10" fill="#ffffff" fill-opacity="0.85"/></svg>`,
      },
      {
        id: 'fch-spatial-os-window',
        name: 'Floating Spatial OS Interface',
        keywords: ['holographic', 'interface', 'spatial', 'ui', 'glass', 'os'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 110"><rect x="10" y="10" width="150" height="82" rx="16" fill="#0f172a" fill-opacity="0.72" stroke="#67e8f9" stroke-width="2.5"/><rect x="24" y="24" width="48" height="54" rx="10" fill="#38bdf8" fill-opacity="0.22" stroke="#38bdf8" stroke-width="1.5"/><rect x="82" y="24" width="64" height="22" rx="8" fill="#a855f7" fill-opacity="0.28"/><rect x="82" y="54" width="64" height="24" rx="8" fill="#22c55e" fill-opacity="0.22"/><rect x="54" y="98" width="62" height="5" rx="2.5" fill="#e2e8f0"/></svg>`,
      },
      {
        id: 'fch-neural-transformer',
        name: 'Neural Attention Layer Graph',
        keywords: ['neural', 'ai', 'llm', 'network', 'transformer', 'holographic'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><g stroke="#38bdf8" stroke-opacity="0.65" stroke-width="1.6">${[24, 50, 76].flatMap((y1) => [20, 50, 80].map((y2) => `<line x1="24" y1="${y1}" x2="80" y2="${y2}"/>`)).join('')}${[20, 50, 80].flatMap((y1) => [35, 65].map((y2) => `<line x1="80" y1="${y1}" x2="136" y2="${y2}"/>`)).join('')}</g>${[24, 50, 76].map((y) => `<circle cx="24" cy="${y}" r="7" fill="#38bdf8"/>`).join('')}${[20, 50, 80].map((y) => `<circle cx="80" cy="${y}" r="8" fill="#a855f7"/>`).join('')}${[35, 65].map((y) => `<circle cx="136" cy="${y}" r="8" fill="#c4f135"/>`).join('')}</svg>`,
      },
      {
        id: 'fch-volumetric-globe',
        name: 'Volumetric Hologram Globe HUD',
        keywords: ['hologram', 'globe', 'holographic', 'interface', 'data', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130"><ellipse cx="60" cy="112" rx="34" ry="8" fill="#38bdf8" fill-opacity="0.3" stroke="#22d3ee" stroke-width="2"/><polygon points="28,112 92,112 78,86 42,86" fill="#22d3ee" fill-opacity="0.16"/><g fill="none" stroke="#67e8f9" stroke-width="2"><circle cx="60" cy="52" r="34"/><ellipse cx="60" cy="52" rx="16" ry="34"/><ellipse cx="60" cy="52" rx="34" ry="14"/></g></svg>`,
      },
      {
        id: 'fch-gesture-wave-ring',
        name: 'Holographic Gesture Control Ring',
        keywords: ['holographic', 'gesture', 'ring', 'interface', 'spatial', 'ui'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="46" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="12 6"/><circle cx="60" cy="60" r="34" fill="none" stroke="#c084fc" stroke-width="4" stroke-dasharray="36 16"/><circle cx="60" cy="60" r="20" fill="#22d3ee" fill-opacity="0.22" stroke="#22d3ee" stroke-width="2"/><circle cx="60" cy="60" r="6" fill="#ffffff"/></svg>`,
      },
      {
        id: 'fch-laser-comm-prism',
        name: 'Optical Laser Relay Prism',
        keywords: ['laser', 'prism', 'optical', 'comm', 'holographic', 'tech'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><line x1="6" y1="54" x2="64" y2="48" stroke="#ffffff" stroke-width="3.5"/><line x1="94" y1="48" x2="154" y2="28" stroke="#22d3ee" stroke-width="3"/><line x1="94" y1="52" x2="154" y2="52" stroke="#a855f7" stroke-width="3"/><line x1="94" y1="56" x2="154" y2="76" stroke="#f472b6" stroke-width="3"/><polygon points="80,14 114,82 46,82" fill="#38bdf8" fill-opacity="0.2" stroke="#e2e8f0" stroke-width="3"/></svg>`,
      },
      {
        id: 'fch-sensor-pod',
        name: 'Autonomous Vision Camera Pod',
        keywords: ['camera', 'vision', 'ai', 'sensor', 'device', 'robotics'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="18" y="24" width="84" height="72" rx="22" fill="#0f172a" stroke="#94a3b8" stroke-width="3"/><circle cx="60" cy="60" r="24" fill="#1e293b" stroke="#38bdf8" stroke-width="3.5"/><circle cx="60" cy="60" r="12" fill="#06b6d4"/><circle cx="55" cy="55" r="3.5" fill="#ffffff"/></svg>`,
      },
      {
        id: 'fch-quantum-qubit',
        name: 'Quantum Entanglement Qubit Sphere',
        keywords: ['quantum', 'qubit', 'sphere', 'physics', 'ai', 'future'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="40" fill="none" stroke="#94a3b8" stroke-width="2"/><ellipse cx="60" cy="60" rx="40" ry="14" fill="none" stroke="#38bdf8" stroke-width="2"/><ellipse cx="60" cy="60" rx="40" ry="14" transform="rotate(60 60 60)" fill="none" stroke="#a855f7" stroke-width="2"/><ellipse cx="60" cy="60" rx="40" ry="14" transform="rotate(-60 60 60)" fill="none" stroke="#22d3ee" stroke-width="2"/><line x1="60" y1="60" x2="84" y2="28" stroke="#facc15" stroke-width="3.5" stroke-linecap="round"/><circle cx="84" cy="28" r="5" fill="#facc15"/></svg>`,
      },
      {
        id: 'fch-ai-badge-2027',
        name: 'AUTONOMOUS AI Core Emblem',
        keywords: ['ai', 'autonomous', 'badge', 'emblem', 'future', 'tech'],
        svgData: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 64"><rect x="4" y="6" width="152" height="52" rx="12" fill="#0f172a" stroke="#38bdf8" stroke-width="2.5"/><circle cx="30" cy="32" r="12" fill="#38bdf8" fill-opacity="0.2" stroke="#22d3ee" stroke-width="2"/><circle cx="30" cy="32" r="4.5" fill="#22d3ee"/><text x="96" y="30" text-anchor="middle" font-family="monospace" font-weight="900" font-size="14" fill="#ffffff">AI CORE</text><text x="96" y="46" text-anchor="middle" font-family="monospace" font-size="9" fill="#38bdf8">NEURAL // 2027</text></svg>`,
      },
    ],
  },
];
