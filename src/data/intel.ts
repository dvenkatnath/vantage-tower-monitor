/* Vantage data: sites, briefing chapters, jobs, findings, Sri Lanka rules. */
export type FocusId = "orbit" | "visual" | "thermal" | "twin" | "hazard" | "antenna" | "storm" | "ai" | "rules";
export type CameraMode = "orbit" | "crown" | "bay" | "chase";
export type Variant = "rooftop" | "harbour" | "hill" | "plain" | "guyed";
export type Site = {
  id: string; name: string; kind: string; variant: Variant; heightM: number;
  climbMin: number; droneMin: number; climbCost: number; droneCost: number;
  setting: string; air: string; noObjection: boolean;
};
export type Chapter = { focus: FocusId; kicker: string; title: string; body: string; speak: string };
export type Findings = { month: string; corrosion: number; hardware: number; thermal: number; alignment: number };
export const SITES: Site[] = [
  {
    id: "cmb", name: "Colombo", kind: "Rooftop mast", variant: "rooftop", heightM: 36,
    climbMin: 260, droneMin: 30, climbCost: 100, droneCost: 34,
    setting: "on a seven-storey office roof, two streets back from the Galle Road",
    air: "City centre. Controlled airspace and security zones are common, so check the CAASL zone map before filing.",
    noObjection: false,
  },
  {
    id: "gal", name: "Galle", kind: "Lattice by the harbour", variant: "harbour", heightM: 48,
    climbMin: 400, droneMin: 46, climbCost: 100, droneCost: 40,
    setting: "on the harbour edge, where salt air works on every bolt",
    air: "Harbour and old town. A flight near Galle Fort needs a no-objection from the archaeological authority as well.",
    noObjection: true,
  },
  {
    id: "kdy", name: "Kandy", kind: "Lattice on the hill", variant: "hill", heightM: 44,
    climbMin: 370, droneMin: 40, climbCost: 100, droneCost: 38,
    setting: "on a hilltop above the lake, with steep ground on two sides",
    air: "City and hills. Security zones are common around the centre, so check the zone map first.",
    noObjection: false,
  },
  {
    id: "jfn", name: "Jaffna", kind: "Lattice on the coastal plain", variant: "plain", heightM: 50,
    climbMin: 430, droneMin: 50, climbCost: 100, droneCost: 42,
    setting: "on the open coastal plain, among palmyra palms and long sightlines",
    air: "Coastal plain. Harbour and security zones are common in the north, so check the zone map before filing.",
    noObjection: false,
  },
  {
    id: "nwe", name: "Nuwara Eliya", kind: "Guyed mast on the ridge", variant: "guyed", heightM: 54,
    climbMin: 460, droneMin: 54, climbCost: 100, droneCost: 45,
    setting: "on a misty ridge, held up by three sets of stays",
    air: "Upcountry ridge. If the flight crosses a forest reserve or park, a no-objection is needed too.",
    noObjection: true,
  },
];

export const CHAPTERS: Chapter[] = [
  {
    focus: "orbit", kicker: "The first look", title: "See the mast before anyone climbs it",
    body: "Routine tower work still starts with a person at height. Falls, radio-frequency exposure, weather and live steel make it one of the riskier jobs in the field. A drone takes the first look from the ground, so a climb happens only when the pictures say it must.",
    speak: "This is {site}: a {h} metre {kind}, {setting}. Most tower work still begins with a person on the steel. Falls, radio energy and weather make that one of the most dangerous routine jobs there is. So the first look now comes from the air, and a climb happens only when the pictures say it must.",
  },
  {
    focus: "visual", kicker: "Close visual", title: "Every face, held steady",
    body: "A high-resolution camera works up each face of the structure: bolts, welds, coatings, cable runs, ladders and antenna hardware. The standoff is close enough to read a fastener, and the path is saved, so the next visit can be compared frame for frame.",
    speak: "Now the camera works up each face. At this standoff it can read a single bolt. Welds, coatings, cable runs and ladders all go on the record. And because the flight path is saved, next quarter's pass will line up with this one, frame for frame.",
  },
  {
    focus: "thermal", kicker: "Thermal", title: "Heat, while the site stays on air",
    body: "A radiometric camera turns temperature into a map. Hot radio units, loose connectors and overloaded feeders show up without shutting the sector down or sending anyone into the near field.",
    speak: "Switch to thermal, and the mast becomes a map of heat. That glow on the radio unit is a connector running warmer than its pair. The site stays on air, no sector goes down, and nobody has to stand in front of a live antenna to find it.",
  },
  {
    focus: "twin", kicker: "Digital twin", title: "A model you can measure",
    body: "Photogrammetry and lidar from the same flight become a model with true scale. Antenna height, azimuth and mechanical tilt come off the model: the as-built, not the drawing. It is exactly the record a second operator needs before asking for space.",
    speak: "From the same flight, lidar and photographs build a model with true scale. Watch the scan climb the mast. Antenna height, direction and tilt can be measured straight off it. That is the as-built record, and in Sri Lanka, where shared masts are now the rule, it is what the next operator asks for first.",
  },
  {
    focus: "hazard", kicker: "Before the climb", title: "Know the hazard, and pack the parts",
    body: "The flight checks the climb path itself: nests, damaged ladders, missing members, loose grating. The crew sees what to carry before leaving the ground, so nobody is halfway up and a tool short.",
    speak: "If a climb is needed, the drone checks the route first. Here it has flagged a nest on the ladder cage and a bent rung lower down. The crew knows before they leave the van, and they carry the right parts the first time.",
  },
  {
    focus: "antenna", kicker: "Crown audit", title: "What is actually mounted",
    body: "At the headframe the drone audits each panel and dish: height, face, azimuth and tilt. Quiet coverage loss is often a few degrees of mechanical drift, not a failed radio.",
    speak: "Up at the crown, every panel is checked against the plan. One sector is pointing about two degrees off. That small drift is a common cause of quiet coverage loss, and it is found here, without a rigger and without a shutdown.",
  },
  {
    focus: "storm", kicker: "After the monsoon", title: "Wind and rain, then a quick answer",
    body: "After a monsoon squall the question is simple: did anything move, and is the structure safe to touch? A short flight answers it while the steel is still a bad place to be.",
    speak: "When the monsoon passes through, the question is simple. Did anything move, and is it safe to touch? A short flight answers that while the steel is still wet and the wind is still gusting, long before any climb window opens.",
  },
  {
    focus: "ai", kicker: "Exception review", title: "Exceptions, not a shift of pictures",
    body: "Models flag missing fasteners, corrosion and drift, so a person reviews the exceptions instead of every frame. Published programmes often put inspection cost down by about half, sometimes more, because the climb, the crane and the return visit stop being the default.",
    speak: "A single flight can return thousands of frames. Detection models go through them first and box what matters: a missing bolt, a patch of rust that has grown since last time. An engineer reviews only the exceptions. That is how published programmes reach about half the cost, and minutes on site instead of a shift.",
  },
  {
    focus: "rules", kicker: "Sri Lanka rules", title: "Cleared to fly, built to share",
    body: "In Sri Lanka the mast answers to TRCSL and the aircraft answers to CAASL. Structures over 30 metres are built to be shared, and the 2024 sharing rules give owners seven working days to answer a request. The flight needs Ministry of Defence clearance five days ahead and a CAASL approval two working days ahead.",
    speak: "One last thing: the rules. In Sri Lanka the mast answers to the telecom regulator, and the aircraft answers to civil aviation. A mast over thirty metres must be built to carry other operators, and a sharing request must be answered within seven working days. The drone needs defence clearance five days ahead, aviation approval two working days ahead, and insurance. A clean inspection record is what makes all of that quick.",
  },
];

export const FUNCTIONS: { id: FocusId; label: string; hint: string; finds: string[] }[] = [
  { id: "orbit", label: "Full orbit", hint: "The pass as a whole", finds: ["Safe standoff", "All faces", "Crew on the ground"] },
  { id: "visual", label: "Close visual", hint: "Steel, welds, cables", finds: ["Coating failure", "Cracked welds", "Loose hardware", "Cable rub"] },
  { id: "thermal", label: "Thermal", hint: "Heat on live gear", finds: ["Hot radio units", "Loose connectors", "Feeder load"] },
  { id: "twin", label: "Digital twin", hint: "Lidar and photos", finds: ["Heights", "Azimuth", "Tilt", "As-built inventory"] },
  { id: "hazard", label: "Climb check", hint: "Before anyone clips in", finds: ["Nests", "Ladder damage", "Missing members"] },
  { id: "antenna", label: "Crown audit", hint: "Panels and dishes", finds: ["Face and height", "Azimuth drift", "Mount hardware"] },
  { id: "storm", label: "After the monsoon", hint: "Wind, rain, impact", finds: ["Shifted members", "Loose dishes", "Stay tension"] },
  { id: "ai", label: "Exception review", hint: "Models, then a person", finds: ["Missing fasteners", "Corrosion growth", "Drift over time"] },
  { id: "rules", label: "Sri Lanka rules", hint: "TRCSL and CAASL", finds: ["Shared by design", "MOD clearance", "CAASL approval"] },
];

export const LINES: Record<FocusId, string[]> = {
  orbit: ["Orbit holding a 12 metre standoff. All faces in frame.", "Wind inside limits. The pass stays on the planned ring."],
  visual: ["Coating loss on leg B, level 3, along the weld toe.", "Missing lock nut on the south grating.", "Cable drip loop rubbing a brace near 18 metres."],
  thermal: ["Radio unit on the north face running warmer than its pair.", "Feeder connector well above ambient. Re-terminate on next visit."],
  twin: ["Model updated. Panel heights within a metre of the drawing.", "Point cloud closed around the headframe. Azimuths measurable."],
  hazard: ["Bird nest on the ladder cage at platform 2. Climb path blocked.", "Bent rung on the west ladder, flagged before the crew leaves the ground."],
  antenna: ["Panel 4 azimuth off plan by about two degrees.", "Dish mount shows a loose clamp. Tilt still inside the sheet."],
  storm: ["No new member bend after the squall. One dish slightly cocked.", "Stay anchor on the south side needs a closer look. Not a climb yet."],
  ai: ["Fastener model: two bolts missing from the pattern on platform 2.", "Corrosion patch on leg A has grown since the previous orbit."],
  rules: ["Flight volume inside the approved CAASL area. MOD clearance on file.", "Structure over 30 m: sharing design confirmed for two more operators."],
};

export const BENEFITS: { axis: string; score: number; note: string }[] = [
  { axis: "Safety", score: 96, note: "Crew stays off the steel for the routine pass." },
  { axis: "Speed", score: 92, note: "A shift of climbing becomes well under an hour." },
  { axis: "Data quality", score: 90, note: "Repeatable pictures, heat and a measurable model." },
  { axis: "Access", score: 88, note: "Rooftops, harbours and ridge masts." },
  { axis: "Cadence", score: 86, note: "Often enough to watch a fault grow, not just find it." },
  { axis: "Cost", score: 84, note: "Field reports often cite cuts of half to two thirds." },
];

export const PERMITS: { when: string; what: string; detail: string }[] = [
  { when: "Once", what: "Register the aircraft with CAASL", detail: "Form CAA/AS/019 or the CAASL drone portal. Most inspection drones are Category B, 1 to 25 kg." },
  { when: "5 days before", what: "Security clearance from the Ministry of Defence", detail: "Filed for each flight. Registration alone does not authorise a flight." },
  { when: "2 working days before", what: "Operation approval from CAASL", detail: "Form CAA/AS/017, with the MOD letter and third-party insurance attached." },
  { when: "If it applies", what: "No-objection for protected ground", detail: "Archaeological sites, forests and parks. Galle Fort is the obvious case on this board." },
];

export const MAST_RULES: { rule: string; detail: string; test: (s: Site) => boolean }[] = [
  { rule: "Built to be shared above 30 m", detail: "Designed for two more operators, with at least 16 m² of wind-load area at the top, strengthenable to 20 m².", test: (s: Site) => s.heightM > 30 },
  { rule: "Radio power inside ICNIRP limits", detail: "Checked at commissioning, after any antenna change, and at least every five years.", test: () => true },
  { rule: "150 m from schools and hospitals", detail: "Set by the October 2017 antenna structure guideline.", test: () => true },
  { rule: "Aircraft warning light on top", detail: "To CAASL specification. It is the red beacon blinking on this mast.", test: () => true },
  { rule: "Sharing answered in 7 working days", detail: "Infrastructure Sharing Regulations No. 1 of 2024. Agreement within 7 more, sharing live within 30.", test: () => true },
];

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function siteSeed(id: string) {
  return id.split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
}

export function findingsSeries(seed: number): Findings[] {
  return MONTHS.map((month, i) => ({
    month,
    corrosion: 3 + ((seed + i * 5) % 6),
    hardware: 1 + ((seed + i * 3) % 5),
    thermal: 1 + ((seed + i * 2) % 4),
    alignment: (seed + i) % 3,
  }));
}

export function fillSpeech(text: string, site: Site) {
  return text
    .replace("{site}", site.name)
    .replace("{h}", String(site.heightM))
    .replace("{kind}", site.kind.toLowerCase())
    .replace("{setting}", site.setting);
}
