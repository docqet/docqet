import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { projectsChosen, type DocqetState } from "../../state";

/* Whose users are told: one of the projects showing, asked only when there's more than one. */
export function ProjectChoice({ state, value, onChange }: { state: DocqetState; value: string; onChange: (project: string) => void }) {
  const projects = projectsChosen(state);
  if (projects.length < 2) return null;
  return (
    <TextField select size="small" label="Project whose users are told" value={value} onChange={(e) => onChange(e.target.value)}>
      {projects.map((p) => (
        <MenuItem key={p.id} value={p.id}>
          {p.name}
        </MenuItem>
      ))}
    </TextField>
  );
}
