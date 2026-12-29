import { useState, type ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Snackbar from "@mui/material/Snackbar";
import { refusal } from "../services/docqet/client";

/*
 * Sends changes to the server, then has everything read again with `reread`,
 * so what shows is what the server kept. `save` gives whether it all was,
 * and `notSaved`, which goes on the page, says why when it wasn't. The work
 * calls `part` as each of several changes is kept, so a failure after that
 * says some of it was.
 */
export function useSaving(reread: () => void): { save: (work: (part: () => void) => Promise<void>) => Promise<boolean>; notSaved: ReactNode } {
  const [failed, setFailed] = useState<string | null>(null);
  const save = async (work: (part: () => void) => Promise<void>) => {
    let kept = true;
    let some = false;
    try {
      await work(() => (some = true));
    } catch (e) {
      kept = false;
      const why = e instanceof Error ? refusal(e) : null;
      const what = some ? "Only some of that was saved." : "That wasn’t saved.";
      setFailed(why ? `${what} The server said: ${why}` : `${what} Check that the server is running, then try again.`);
    }
    reread();
    return kept;
  };
  const notSaved = (
    <Snackbar
      open={failed !== null}
      onClose={(_e, reason) => reason !== "clickaway" && setFailed(null)}
      anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
    >
      <Alert severity="error" variant="filled" onClose={() => setFailed(null)}>
        {failed}
      </Alert>
    </Snackbar>
  );
  return { save, notSaved };
}
