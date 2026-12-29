import { refusal } from "../services/docqet/client";
import { useToast, type Toast } from "./toasts/Toasts";

/*
 * What to say once a change is sent: `done` when it was kept, for one whose
 * result wouldn't be seen, and `again`, which runs when someone tries again
 * after it wasn't. Leave `again` out where the page still has what they wrote
 * and the button to send it, since that can do more than send it.
 */
export type After = { done?: Toast; again?: () => void };
export type Save = (work: (part: () => void) => Promise<void>, after?: After) => Promise<boolean>;

/*
 * Sends changes to the server, then has everything read again with `reread`,
 * so what shows is what the server kept. It gives whether it all was, and
 * says why, in a toast, when it wasn't. The work calls `part` as each of
 * several changes is kept, so a failure after that says some of it was.
 */
export function useSaving(reread: () => void): Save {
  const toast = useToast();
  return async (work, { done, again } = {}) => {
    let kept = true;
    let some = false;
    try {
      await work(() => (some = true));
      /* The last failure is behind them once something is saved. */
      toast("failed", null);
      if (done) toast("done", done);
    } catch (e) {
      kept = false;
      const why = e instanceof Error ? refusal(e) : null;
      toast("failed", {
        what: some ? "Only some of that was saved" : "That wasn’t saved",
        detail: why ? `The server said: ${why}` : "Check that the server is running.",
        action: again && { label: "Try again", run: again },
      });
    }
    reread();
    return kept;
  };
}
