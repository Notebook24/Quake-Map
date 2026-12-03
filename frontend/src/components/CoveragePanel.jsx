// CoveragePanel.jsx - its own card in the sidebar, because it is an ANALYSIS tool, not a layer toggle:
// "which parts of the city have no <facility> within <distance>?"
// Switch it on, pick a facility type (all of them are offered) and a distance; the map shades the gaps
// (CoverageLayer.jsx) and the sentence at the bottom says what you are looking at, or why there is nothing.
// Data: hooks/useCoverage.js -> GET /coverage (precomputed by scripts/precompute.py).
// USED BY App.jsx. Styles: styles/place-panel.css (classes starting with "cov-").
import { COVERAGE_THRESHOLDS, COVERAGE_TYPES, layerById } from "../config/layers";
import FacilitySelect from "./FacilitySelect";

const OPTIONS = COVERAGE_TYPES.map(layerById).filter(Boolean);
const km = (m) => `${(m / 1000).toFixed(1)} km`;

// One sentence saying what the map is showing (or why it shows nothing).
function Status({ info, noun, km }) {
  if (info.loading) return <p className="cov-status">Loading...</p>;
  if (info.error) return <p className="cov-status error">Couldn't load coverage data: {info.error}</p>;
  const data = info.data;
  if (!data) return null;
  if (data.features.length > 0) {
    return (
      <p className="cov-status">
        <i className="swatch-gap" /> Shaded areas have no {noun} within {km} km.
      </p>
    );
  }
  if (data.computed) {
    return (
      <p className="cov-status">
        Every part of {info.city} is within {km} km of a {noun}. Try a shorter distance to see tighter gaps.
      </p>
    );
  }
  return (
    <p className="cov-status">
      No coverage data for this yet: it hasn't been calculated, or no {noun} places are loaded for this area.
    </p>
  );
}

export default function CoveragePanel({ on, onToggle, coverage, onChange, info }) {
  const noun = (layerById(coverage.type)?.one ?? coverage.type).toLowerCase();
  const stop = Math.max(0, COVERAGE_THRESHOLDS.indexOf(coverage.threshold)); // slider position
  return (
    <section className="panel cov-panel" aria-label="Coverage gaps">
      <div className="cov-head">
        <h2>Coverage gaps</h2>
        <button type="button" className="switch" role="switch" aria-checked={on}
          aria-label="Show coverage gaps on the map" onClick={onToggle} />
      </div>
      <p className="cov-about">Find parts of the city with no help nearby. Gaps are shaded red on the map.</p>

      {on && (
        <div className="cov-body">
          <div className="field">
            <span>Facility</span>
            <FacilitySelect value={coverage.type} options={OPTIONS} label="Coverage facility type"
              onChange={(type) => onChange({ ...coverage, type })} />
          </div>
          <div className="field">
            <div className="cov-range-head">
              <span>No facility within</span>
              <strong>{km(coverage.threshold)}</strong>
            </div>
            {/* A slider that snaps between the distances precompute.py calculated (COVERAGE_THRESHOLDS). */}
            <input
              type="range" min={0} max={COVERAGE_THRESHOLDS.length - 1} step={1} value={stop}
              aria-label="Distance" aria-valuetext={km(coverage.threshold)}
              onChange={(e) => onChange({ ...coverage, threshold: COVERAGE_THRESHOLDS[Number(e.target.value)] })}
            />
            <div className="cov-ticks" aria-hidden="true">
              {COVERAGE_THRESHOLDS.filter((m) => m % 1000 === 0).map((m) => (
                <span key={m} style={{ "--at": (m - COVERAGE_THRESHOLDS[0]) / (COVERAGE_THRESHOLDS.at(-1) - COVERAGE_THRESHOLDS[0]) }}>
                  {m / 1000}
                </span>
              ))}
            </div>
          </div>
          <Status info={info} noun={noun} km={(coverage.threshold / 1000).toFixed(1)} />
        </div>
      )}
    </section>
  );
}