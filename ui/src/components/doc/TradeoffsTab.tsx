import { LeftLabel } from "../left/LeftMark";
import { tradeoffsById, type Doc } from "../../state";
import { TradeoffRows } from "../TradeoffRows";
import { Section } from "../shell/layout";
import { type DocGo } from "./DocPage";

/* The Tradeoffs tab: what was chosen on purpose, each with its benefit and drawback. The tab's badge counts them, so the section doesn't. */
export function TradeoffsTab({ doc, tradeoffs, note, ...go }: DocGo & { doc: Doc; tradeoffs: string[]; note: string }) {
  const { state } = go;
  return (
    <Section
      title={
        <LeftLabel kind="tradeoff" size={16}>
          Tradeoffs
        </LeftLabel>
      }
      note={note}
    >
      <TradeoffRows state={state} tradeoffs={tradeoffsById(state, tradeoffs)} here={doc} />
    </Section>
  );
}
