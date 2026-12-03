// layers.js - every layer's name, color and group in ONE place.
// To add a facility type: add it here AND to TAG_RULES in backend/scripts/ingest_osm.py
// (and give it an icon in components/FacilityIcon.jsx).
// `id` must equal the backend `type` value. `one` is the singular name used on place cards.
// USED BY: LayerControl.jsx (checkboxes), FacilityLayer.jsx (marker color), PlaceCard.jsx, Legend.jsx, RoutePanel.jsx.

export const FACILITY_LAYERS = [
  { id: "hospital", label: "Hospitals", one: "Hospital", color: "#c1121f", group: "Health" },
  { id: "clinic", label: "Clinics", one: "Clinic", color: "#e5707e", group: "Health" },
  { id: "pharmacy", label: "Pharmacies", one: "Pharmacy", color: "#f08c00", group: "Health" },
  { id: "fire_station", label: "Fire stations", one: "Fire station", color: "#e8590c", group: "Emergency services" },
  { id: "police", label: "Police stations", one: "Police station", color: "#1c5d99", group: "Emergency services" },
  { id: "evacuation", label: "Evacuation centers", one: "Evacuation center", color: "#1b8a6b", group: "Shelter" },
  { id: "school", label: "Schools", one: "School", color: "#7048a8", group: "Education" },
  { id: "park", label: "Parks and open space", one: "Park", color: "#5c940d", group: "Open space" },
  { id: "fuel", label: "Fuel stations", one: "Fuel station", color: "#495057", group: "Utilities" },
  { id: "substation", label: "Power substations", one: "Power substation", color: "#f59f00", group: "Utilities" },
  { id: "water_tower", label: "Water towers", one: "Water tower", color: "#1098ad", group: "Utilities" },
  { id: "cell_tower", label: "Cell towers", one: "Cell tower", color: "#868e96", group: "Utilities" },
  { id: "supermarket", label: "Supermarkets", one: "Supermarket", color: "#a61e4d", group: "Relief supplies" },
  { id: "warehouse", label: "Warehouses", one: "Warehouse", color: "#8d6e63", group: "Relief supplies" },
  { id: "helipad", label: "Helipads", one: "Helipad", color: "#364fc7", group: "Transport" },
  { id: "dam", label: "Dams", one: "Dam", color: "#0b7285", group: "Water" },
  { id: "landmark", label: "Landmarks", one: "Landmark", color: "#ae3ec9", group: "Landmarks" },
];

// Facility types offered in "Find nearest ...". Every facility type works (the backend accepts any
// `type`), so this is simply all of them. To hide one, filter it out here.
export const NEAREST_TARGETS = FACILITY_LAYERS.map((l) => l.id);

export const HAZARD_LAYERS = [
  { id: "fault", label: "Active faults", color: "#b5179e" },
  { id: "liquefaction", label: "Liquefaction", color: "#d9480f" },
  { id: "earthquake_landslide", label: "Earthquake-induced landslide", color: "#7f5539" },
];

// Every facility type can be analysed; scripts/precompute.py must list the same types (COVERAGE_TYPES there).
export const COVERAGE_TYPES = FACILITY_LAYERS.map((l) => l.id);
// 1.0 km ... 10.0 km in 0.1 km steps (metres). Must equal THRESHOLDS_M in backend/scripts/precompute.py.
export const COVERAGE_THRESHOLDS = Array.from({ length: 91 }, (_, i) => 1000 + i * 100);

export const DEFAULT_ACTIVE = ["hospital", "evacuation"];
export const ROUTE_COLOR = "#0b5fff";       // "nearest facility" route
export const DIRECTIONS_COLOR = "#d9480f";  // Directions panel route (different so they never get confused)

export const layerById = (id) => FACILITY_LAYERS.find((l) => l.id === id);