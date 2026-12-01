// AreaSelector.jsx - switch between study areas (Marikina, Pasig, ...).
// The list comes from GET /areas, which reads config/areas.yaml. USED BY App.jsx.
export default function AreaSelector({ areas, value, onChange }) {
  return (
    <label className="field">
      <span>Area</span>
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        {areas.map((a) => (
          <option key={a.key} value={a.key}>
            {a.name.split(",")[0]}
          </option>
        ))}
      </select>
    </label>
  );
}
