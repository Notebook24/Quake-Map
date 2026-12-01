// layers.js - every layer's name, color and group in ONE place.
// To add a facility type: add it here AND to TAG_RULES in backend/scripts/ingest_osm.py.
// `id` must equal the backend `type` value.
// USED BY: LayerControl.jsx (checkboxes), FacilityLayer.jsx (marker color), Legend.jsx, RoutePanel.jsx.

export const FACILITY_LAYERS = [
  { id: "hospital", label: "Hospitals", color: "#c1121f", group: "Health" },
  { id: "clinic", label: "Clinics", color: "#e5707e", group: "Health" },
  { id: "pharmacy", label: "Pharmacies", color: "#f08c00", group: "Health" },
  { id: "fire_station", label: "Fire stations", color: "#e8590c", group: "Emergency services" },
  { id: "police", label: "Police stations", color: "#1c5d99", group: "Emergency services" },
  { id: "evacuation", label: "Evacuation centers", color: "#1b8a6b", group: "Shelter" },
  { id: "school", label: "Schools", color: "#7048a8", group: "Education" },
  { id: "park", label: "Parks and open space", color: "#5c940d", group: "Open space" },
  { id: "fuel", label: "Fuel stations", color: "#495057", group: "Utilities" },
  { id: "substation", label: "Power substations", color: "#f59f00", group: "Utilities" },
  { id: "water_tower", label: "Water towers", color: "#1098ad", group: "Utilities" },
  { id: "cell_tower", label: "Cell towers", color: "#868e96", group: "Utilities" },
  { id: "supermarket", label: "Supermarkets", color: "#a61e4d", group: "Relief supplies" },
  { id: "warehouse", label: "Warehouses", color: "#8d6e63", group: "Relief supplies" },
  { id: "helipad", label: "Helipads", color: "#364fc7", group: "Transport" },
  { id: "dam", label: "Dams", color: "#0b7285", group: "Water" },
  { id: "landmark", label: "Landmarks", color: "#ae3ec9", group: "Landmarks" },
];

// Facility types that make sense as "take me to the nearest ..."
export const NEAREST_TARGETS = ["hospital", "clinic", "pharmacy", "fire_station", "police", "evacuation"];

export const HAZARD_LAYERS = [
  { id: "fault", label: "Active faults", color: "#b5179e" },
  { id: "liquefaction", label: "Liquefaction", color: "#d9480f" },
  { id: "ground_shaking", label: "Ground shaking", color: "#e67700" },
];

export const COVERAGE_TYPES = ["hospital", "fire_station", "evacuation"];
export const COVERAGE_THRESHOLDS = [1000, 2000, 3000];

export const DEFAULT_ACTIVE = ["hospital", "evacuation"];
export const ROUTE_COLOR = "#0b5fff";

export const layerById = (id) => FACILITY_LAYERS.find((l) => l.id === id);
