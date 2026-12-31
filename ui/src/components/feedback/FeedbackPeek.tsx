// docqet:implements capability:view-feedback
import { useState, type ReactNode } from "react";
import ChatBubbleOutlineRoundedIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import LinkRoundedIcon from "@mui/icons-material/LinkRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { ellipsisSx } from "../indexParts";
import { Cells, Fold, OpenPage, relationSx } from "../peek/PeekBody";
import { PEEK_KINDS } from "../peek/summary";
import { feedbackGroupHref, feedbackHref, peekRef, type FeedbackAt, type PeekAt } from "../../routes";
import type { DocqetState } from "../../state";
import type { Feedback } from "../../services/docqet/feedback";
import { objectHref } from "../../services/docqet/objects";
import { FilePicture } from "../../pages/feedback/View";
import { UpdateLines, useUpdatesOf } from "../updates/parts";
import { useFeedback, type FeedbackData } from "./data";
import { EmailRow, ErrorDetails } from "./Came";
import { StabilityMark } from "../stability/StabilityMark";
import { FeedbackPending, Within } from "./FeedbackListing";
import { DocRows, EditableText, MetadataTags, TypeIcon, TypeMenu, When, metadataOf, typeOf, useClose } from "./parts";
import { docsIn, errorName, mix, stands, titleOf, users, whereOf } from "./pieces";

/*
 * A peek at a piece of feedback or a group of it, in the same window as a
 * peek at a doc: what it says, how it relates to the page under it, how it
 * stands, and what it's about, with the sorting that takes one click.
 */

export const FEEDBACK_KINDS: Record<FeedbackAt["kind"], string> = { feedback: "Feedback", "feedback-group": "Feedback group" };

export function FeedbackIcon({ kind, size }: { kind: FeedbackAt["kind"]; size: number }) {
  const Icon = kind === "feedback" ? ChatBubbleOutlineRoundedIcon : LayersOutlinedIcon;
  return <Icon sx={{ fontSize: size, flex: "none", color: "primary.main" }} />;
}

/* The pieces a peek is of: the one, or the group's. None when it isn't there, such as a group that ended. */
const piecesAt = (all: Feedback[], at: FeedbackAt) => all.filter((f) => (at.kind === "feedback" ? f.id : f.group?.id) === at.id);

/* What a peek at feedback is called: a piece's summary or words, or its group's name. */
export function feedbackName({ all }: FeedbackData, at: FeedbackAt): string {
  const [first] = piecesAt(all, at);
  if (!first) return FEEDBACK_KINDS[at.kind];
  return at.kind === "feedback" ? titleOf(first) : first.group!.name;
}

export function FeedbackPeekHead({ at, after }: { at: FeedbackAt; after: ReactNode }) {
  return (
    <Box component="header" sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0, fontSize: 12.5, fontWeight: 600, color: "text.secondary" }}>
      <FeedbackIcon kind={at.kind} size={15} />
      <span>{FEEDBACK_KINDS[at.kind]}</span>
      <StabilityMark level="prototype" feature="Feedback" />
      <Box sx={{ flex: 1 }} />
      {after}
    </Box>
  );
}

export function FeedbackPeekBody({ state, at, here }: { state: DocqetState; at: FeedbackAt; /* The doc whose page it's over, if any. */ here?: PeekAt }) {
  const { on, all, items } = useFeedback();
  const pieces = piecesAt(all, at);
  if (on !== false && !items) return <FeedbackPending />;
  if (!pieces.length)
    return (
      <Box component="p" sx={{ color: "text.secondary" }}>
        {!on ? "This server doesn’t take feedback." : at.kind === "feedback" ? "There’s no such feedback." : "This group has ended. A group takes two or more."}
      </Box>
    );
  const about = here && pieces.some((f) => f.docs.includes(peekRef(here))) ? `Is about this ${PEEK_KINDS[here.kind].one.toLowerCase()}` : null;
  const relation = about ? (
    <Box sx={relationSx}>
      <LinkRoundedIcon sx={{ fontSize: 16, flex: "none", mt: "1px", color: "primary.main" }} />
      <Box component="span" sx={{ fontWeight: 600 }}>
        {about}
      </Box>
    </Box>
  ) : null;
  return at.kind === "feedback" ? (
    <PiecePeek state={state} piece={pieces[0]} relation={relation} />
  ) : (
    <GroupPeek state={state} items={pieces} relation={relation} />
  );
}

/* Which folds are open, all of them to start with. */
function useFolds(ids: string[]) {
  const [open, setOpen] = useState(ids);
  return (id: string, label: string, count?: number) => ({
    section: { id, label, count },
    open: open.includes(id),
    onToggle: () => setOpen(open.includes(id) ? open.filter((x) => x !== id) : [...open, id]),
  });
}

function PiecePeek({ state, piece: f, relation }: { state: DocqetState; piece: Feedback; relation: ReactNode }) {
  const { all, change, product } = useFeedback();
  const { closed, flip } = useClose([f]);
  const fold = useFolds(["error", "about", "answered", "from-update", "metadata"]);
  const updates = useUpdatesOf([f]);
  return (
    <>
      <Box>
        <Box component="h2" sx={{ m: 0, fontSize: 17, fontWeight: 650, lineHeight: 1.3, letterSpacing: "-0.01em" }}>
          <EditableText value={f.summary} label="Summary" placeholder="Add a summary" onSave={(summary) => change([f.id], { summary })} />
        </Box>
        <Box
          component="p"
          tabIndex={0}
          sx={{ maxHeight: 168, mt: 0.75, overflowY: "auto", whiteSpace: "pre-line", overflowWrap: "anywhere", fontSize: 14, lineHeight: 1.5 }}
        >
          {f.words}
        </Box>
        <Box sx={{ mt: 0.5 }}>
          <When at={f.givenAt} />
        </Box>
      </Box>
      {relation}
      {f.files.length ? (
        <Box role="group" aria-label="Attached" sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          {f.files.map((file) => (
            <Box
              component="a"
              key={file.objectId}
              href={objectHref(product, file.objectId)}
              target="_blank"
              rel="noopener"
              aria-label={file.name}
              sx={{
                display: "block",
                width: 84,
                overflow: "hidden",
                border: 1,
                borderColor: "divider",
                borderRadius: "8px",
                "&:hover": { borderColor: "surface.borderStrong" },
              }}
            >
              <FilePicture href={file.image ? objectHref(product, file.objectId) : null} height={56} />
            </Box>
          ))}
        </Box>
      ) : null}
      <Cells
        cells={[
          {
            label: "Type",
            value: (
              <TypeMenu value={f.type} onPick={(type) => change([f.id], { type })}>
                {(menu) => (
                  <Box
                    component="button"
                    type="button"
                    {...menu}
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.5,
                      p: 0,
                      font: "inherit",
                      color: "inherit",
                      bgcolor: "transparent",
                      border: 0,
                      cursor: "pointer",
                    }}
                  >
                    <TypeIcon type={f.type} size={16} />
                    {typeOf(f.type).name}
                    <ExpandMoreRoundedIcon sx={{ fontSize: 14 }} />
                  </Box>
                )}
              </TypeMenu>
            ),
          },
          { label: "State", value: closed ? "Closed" : "Open" },
          { label: "Given", value: <Box sx={{ overflowWrap: "anywhere" }}>{whereOf(f)}</Box> },
        ]}
      />
      {f.email ? <EmailRow email={f.email} agreed={f.canBeEmailed} /> : null}
      {f.group ? (
        <Box
          component="a"
          href={feedbackGroupHref(f.group.id)}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.25,
            px: 1.25,
            py: 1,
            fontSize: 13.5,
            color: "text.primary",
            textDecoration: "none",
            border: 1,
            borderColor: "surface.borderStrong",
            borderRadius: "8px",
            "&:hover": { bgcolor: "surface.accentSoft" },
          }}
        >
          <LayersOutlinedIcon sx={{ fontSize: 18, color: "primary.main" }} />
          <Box component="span" sx={{ flex: 1, minWidth: 0, fontWeight: 600 }}>
            <Box component="span" sx={{ display: "block", fontSize: 12, fontWeight: 500, color: "text.secondary" }}>
              In the group
            </Box>
            <Box component="span" sx={[ellipsisSx, { display: "block" }]}>
              {f.group.name}
            </Box>
          </Box>
          <Box component="span" sx={{ color: "text.secondary" }}>
            {users(all.filter((x) => x.group?.id === f.group!.id))}
          </Box>
        </Box>
      ) : null}
      <Box sx={{ borderTop: 1, borderColor: "divider" }}>
        {f.error ? (
          <Fold {...fold("error", errorName(f.error))}>
            <ErrorDetails error={f.error} lines={2} />
          </Fold>
        ) : null}
        <Fold {...fold("about", "About", f.docs.length)}>
          <DocRows state={state} docs={f.docs} />
        </Fold>
        {updates.answers.length ? (
          <Fold {...fold("answered", "Answered by", updates.answers.length)}>
            <UpdateLines updates={updates.answers} />
          </Fold>
        ) : null}
        {updates.about.length ? (
          <Fold {...fold("from-update", "Said about the update", updates.about.length)}>
            <UpdateLines updates={updates.about} />
          </Fold>
        ) : null}
        <Fold {...fold("metadata", "Metadata", metadataOf(state, f).length)}>
          <MetadataTags state={state} feedback={f} />
        </Fold>
      </Box>
      <Box component="footer" sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, pt: 0.5 }}>
        <OpenPage href={feedbackHref(f.id)} />
        <Button size="small" variant="outlined" onClick={flip}>
          {closed ? "Reopen" : "Close feedback"}
        </Button>
      </Box>
    </>
  );
}

/* A group has no page: all of it is here. Closing it closes each piece in it. */
function GroupPeek({ state, items, relation }: { state: DocqetState; items: Feedback[]; relation: ReactNode }) {
  const { rename } = useFeedback();
  const { closed, flip } = useClose(items);
  const fold = useFolds(["items", "about", "answered"]);
  const { answers } = useUpdatesOf(items);
  const group = items[0].group!;
  const docs = docsIn(items);
  return (
    <>
      <Box>
        <Box component="h2" sx={{ m: 0, fontSize: 19, fontWeight: 700, lineHeight: 1.25, letterSpacing: "-0.01em" }}>
          <EditableText value={group.name} label="The group’s name" required onSave={(name) => rename(group.id, name)} />
        </Box>
        <Box sx={{ mt: 0.5, fontSize: 13, color: "text.secondary" }}>{mix(items)}</Box>
      </Box>
      {relation}
      <Cells
        cells={[
          { label: "Said by", value: users(items) },
          { label: "State", value: stands(items) },
          { label: "Latest", value: <When at={items[0].givenAt} /> },
        ]}
      />
      <Box sx={{ borderTop: 1, borderColor: "divider" }}>
        <Fold {...fold("items", "Feedback", items.length)}>
          <Within items={items} />
        </Fold>
        <Fold {...fold("about", "About", docs.length)}>
          <DocRows state={state} docs={docs} />
        </Fold>
        {answers.length ? (
          <Fold {...fold("answered", "Answered by", answers.length)}>
            <UpdateLines updates={answers} />
          </Fold>
        ) : null}
      </Box>
      <Box component="footer" sx={{ display: "flex", justifyContent: "flex-end", pt: 0.5 }}>
        <Button size="small" variant="outlined" onClick={flip}>
          {closed ? "Reopen all" : "Close all"}
        </Button>
      </Box>
    </>
  );
}
