import { LEVELS, type StabilityLevel } from "./config";

/* A cell for each level, lit up to this one. The mark around it says the level's name. */
export const Track = ({ level }: { level: StabilityLevel }) => (
  <span className="stb-track" aria-hidden="true">
    {LEVELS.map((id, i) => (
      <span key={id} data-lit={i <= LEVELS.indexOf(level) || undefined} />
    ))}
  </span>
);
