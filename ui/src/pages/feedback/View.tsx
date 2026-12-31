// docqet:implements capability:view-feedback capability:close-feedback capability:relate-feedback-to-docs
import { useState, type ReactNode } from "react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { useFeedback } from "../../components/feedback/data";
import { EmailCard, ErrorSection } from "../../components/feedback/Came";
import { DeleteFeedback } from "../../components/feedback/DeleteFeedback";
import { Within, FeedbackPending } from "../../components/feedback/FeedbackListing";
import { GroupForm } from "../../components/feedback/GroupForm";
import { Closed, DocRows, EditableText, IconButtonTip, MetadataTags, TypeIcon, TypeMenu, When, typeOf, useClose } from "../../components/feedback/parts";
import { titleOf, users, whereOf } from "../../components/feedback/pieces";
import { TieToDoc } from "../../components/feedback/TieToDoc";
import { UpdateLines, useUpdatesOf } from "../../components/updates/parts";
import { Empty, TrailRow, View } from "../../components/shell/layout";
import { SECTION_ICONS } from "../../components/shell/sectionIcons";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { feedbackGroupHref, feedbackHref, navigate, sectionHref } from "../../routes";
import type { DocqetState } from "../../state";
import type { Feedback } from "../../services/docqet/feedback";
import { objectHref } from "../../services/docqet/objects";

/* A piece of feedback's page, or that it isn't there. */
export default function FeedbackView({ state, id }: { state: DocqetState; id: string }) {
  const { items, all } = useFeedback();
  const piece = all.find((f) => f.id === id);
  return (
    <View title={piece ? titleOf(piece) : "Feedback"}>
      <Box sx={{ mb: 1.25 }}>
        <TrailRow>
          <Box component="a" href={sectionHref("feedback")} sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, "& svg": { fontSize: 14 } }}>
            {SECTION_ICONS.feedback}
            Feedback
          </Box>
          <StabilityMark level="prototype" feature="Feedback" />
        </TrailRow>
      </Box>
      {piece ? <Piece state={state} piece={piece} /> : items ? <Empty>There&rsquo;s no such feedback.</Empty> : <FeedbackPending />}
    </View>
  );
}

/*
 * One piece: its summary, which the team writes here, over the words as the
 * user gave them, what they attached and what broke; then the group it's in, or a way
 * to start one. Beside them is everything the team says about it: whether
 * it's closed, how to write to them, its type and the docs it's about, and, last, what came with it.
 */
function Piece({ state, piece: f }: { state: DocqetState; piece: Feedback }) {
  const { change, product } = useFeedback();
  const { closed, flip } = useClose([f]);
  const updates = useUpdatesOf([f]);
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 300px" }, gap: 3, alignItems: "start" }}>
      <Box sx={{ minWidth: 0 }}>
        <Box component="h1" sx={{ m: 0, fontSize: { xs: 24, sm: 28 }, fontWeight: 650, lineHeight: 1.25, letterSpacing: "-0.025em" }}>
          <EditableText value={f.summary} label="Summary" placeholder="Add a summary" onSave={(summary) => change([f.id], { summary })} />
        </Box>
        <Box sx={{ mt: 0.75, fontSize: 14, color: "text.secondary" }}>
          {whereOf(f)}, <When at={f.givenAt} />
        </Box>
        <Box component="p" sx={{ maxWidth: 680, mt: 2.5, whiteSpace: "pre-line", overflowWrap: "anywhere", fontSize: 17, lineHeight: 1.6 }}>
          {f.words}
        </Box>
        {f.files.length ? (
          <Box component="ul" aria-label="Attached" sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, mt: 3 }}>
            {f.files.map((file) => (
              <Box component="li" key={file.objectId} sx={{ width: 220 }}>
                <Box
                  component="a"
                  href={objectHref(product, file.objectId)}
                  target="_blank"
                  rel="noopener"
                  sx={{
                    display: "block",
                    overflow: "hidden",
                    color: "text.primary",
                    textDecoration: "none",
                    bgcolor: "background.paper",
                    border: 1,
                    borderColor: "divider",
                    borderRadius: "10px",
                    "&:hover": { borderColor: "surface.borderStrong" },
                  }}
                >
                  <FilePicture href={file.image ? objectHref(product, file.objectId) : null} height={140} />
                  <Box component="span" sx={{ display: "block", px: 1.5, py: 1.25 }}>
                    <Box component="span" sx={{ display: "block", fontSize: 13.5, fontWeight: 550, overflowWrap: "anywhere" }}>
                      {file.name}
                    </Box>
                    <Box component="span" sx={{ display: "block", fontSize: 12.5, color: "text.secondary" }}>
                      {sizeOf(file.size)}
                    </Box>
                  </Box>
                </Box>
              </Box>
            ))}
          </Box>
        ) : null}
        {f.error ? <ErrorSection error={f.error} /> : null}
        <GroupSection piece={f} />
      </Box>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25, minWidth: 0 }}>
        <Card>
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.5 }}>
            <Box component="strong" sx={{ fontSize: 18, fontWeight: 650 }}>
              {closed ? "Closed" : "Open"}
            </Box>
            <Box sx={{ display: "flex", gap: 0.5 }}>
              <DeleteFeedback items={[f]} onDeleted={() => navigate(sectionHref("feedback"), true)} />
              <Button size="small" variant="outlined" onClick={flip}>
                {closed ? "Reopen" : "Close feedback"}
              </Button>
            </Box>
          </Box>
        </Card>
        {f.email ? (
          <Card title="Email">
            <EmailCard email={f.email} agreed={f.canBeEmailed} />
          </Card>
        ) : null}
        <Card title="Type">
          <TypeMenu value={f.type} onPick={(type) => change([f.id], { type })}>
            {(menu) => (
              <Button
                fullWidth
                variant="outlined"
                color="inherit"
                startIcon={<TypeIcon type={f.type} />}
                endIcon={<ExpandMoreRoundedIcon sx={{ color: "text.secondary" }} />}
                sx={{ justifyContent: "flex-start", borderColor: "surface.borderStrong", "& .MuiButton-endIcon": { ml: "auto" } }}
                {...menu}
              >
                {typeOf(f.type).name}
              </Button>
            )}
          </TypeMenu>
        </Card>
        <Card title="About">
          <DocRows
            state={state}
            docs={f.docs}
            after={(ref, name) => (
              <IconButtonTip label={`Untie ${name}`} onClick={() => change([f.id], (now) => ({ docs: now.docs.filter((d) => d !== ref) }))}>
                <CloseRoundedIcon />
              </IconButtonTip>
            )}
          />
          <TieToDoc state={state} tied={f.docs} onPick={(ref) => change([f.id], (now) => ({ docs: [...now.docs, ref] }))} />
        </Card>
        {updates.answers.length ? (
          <Card title="Answered by">
            <UpdateLines updates={updates.answers} />
          </Card>
        ) : null}
        {updates.about.length ? (
          <Card title="Said about the update">
            <UpdateLines updates={updates.about} />
          </Card>
        ) : null}
        <Card title="Metadata">
          <MetadataTags state={state} feedback={f} />
        </Card>
      </Box>
    </Box>
  );
}

/* How many pieces a search for more to group offers at once. */
const FOUND_MAX = 6;

/* The group it's in and the rest of it, and a search for more feedback that means the same. */
function GroupSection({ piece: f }: { piece: Feedback }) {
  const { all, change, group } = useFeedback();
  const [find, setFind] = useState("");
  /* The piece to start a group with, while the group is being named. */
  const [naming, setNaming] = useState<Feedback | null>(null);
  const mine = f.group;
  const members = mine ? all.filter((x) => x.group?.id === mine.id) : [];
  const word = find.trim().toLowerCase();
  const found = word
    ? all.filter((x) => x.id !== f.id && !(mine && x.group?.id === mine.id) && `${x.group?.name ?? ""} ${x.summary} ${x.words}`.toLowerCase().includes(word))
    : [];
  const pair = (x: Feedback) => {
    if (mine) return void group([x.id], mine);
    if (x.group) return void group([f.id], x.group);
    setNaming(x);
  };
  return (
    <Box component="section" aria-label="Group" sx={{ mt: 4.5 }}>
      {mine ? (
        <>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
            <LayersOutlinedIcon sx={{ fontSize: 20, color: "primary.main" }} />
            <Box component="h2" sx={{ m: 0, minWidth: 0, fontSize: 16, fontWeight: 650 }}>
              <Box component="a" href={feedbackGroupHref(mine.id)} sx={{ color: "inherit", textDecoration: "none", "&:hover": { color: "primary.main" } }}>
                {mine.name}
              </Box>
            </Box>
            <Box component="span" sx={{ flex: 1, fontSize: 13, color: "text.secondary" }}>
              {users(members)}
            </Box>
            <Button size="small" onClick={() => change([f.id], { group: null })}>
              Take this out
            </Button>
          </Box>
          <Within items={members.filter((x) => x.id !== f.id)} />
        </>
      ) : (
        <Box component="h2" sx={{ m: 0, fontSize: 16, fontWeight: 650 }}>
          Not in a group
        </Box>
      )}
      <TextField
        type="search"
        size="small"
        fullWidth
        value={find}
        onChange={(e) => setFind(e.target.value)}
        placeholder="Find feedback to group with this"
        slotProps={{ htmlInput: { "aria-label": "Find feedback to group with this" } }}
        sx={{ mt: 2 }}
      />
      {naming ? (
        <Box sx={{ mt: 1.25, p: 1.75, bgcolor: "background.paper", border: 1, borderColor: "primary.main", borderRadius: "10px" }}>
          <GroupForm
            chosen={[f, naming].map((x) => ({ id: x.id, group: null, items: [x] }))}
            onDone={(grouped) => {
              setNaming(null);
              if (grouped) setFind("");
            }}
          />
        </Box>
      ) : null}
      {word && !found.length ? <Empty>Nothing else matches.</Empty> : null}
      {found.length ? (
        <Box component="ul" aria-label="Found" sx={{ mt: 1.25, bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: "10px" }}>
          {found.slice(0, FOUND_MAX).map((x) => (
            <Box
              component="li"
              key={x.id}
              sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, px: 2, py: 1.5, fontSize: 14, "& + &": { borderTop: 1, borderColor: "divider" } }}
            >
              <Box component="span" sx={{ display: "inline-flex", pt: "1px" }}>
                <TypeIcon type={x.type} named />
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box component="a" href={feedbackHref(x.id)} sx={{ color: "text.primary", textDecoration: "none", "&:hover": { color: "primary.main" } }}>
                  {titleOf(x)}
                </Box>
                <Box sx={{ mt: 0.25, fontSize: 12.5, color: "text.secondary" }}>
                  {whereOf(x)}, <When at={x.givenAt} />
                  {x.group ? ` · In ${x.group.name}` : null}
                </Box>
              </Box>
              {x.closed ? <Closed /> : null}
              <Button size="small" variant="outlined" onClick={() => pair(x)} sx={{ flex: "none" }}>
                {mine ? "Add to group" : x.group ? "Join its group" : "Group with this"}
              </Button>
            </Box>
          ))}
        </Box>
      ) : null}
      {found.length > FOUND_MAX ? (
        <Box component="p" sx={{ mt: 1, fontSize: 13, color: "text.secondary" }}>
          {found.length - FOUND_MAX} more match. Type more to narrow them.
        </Box>
      ) : null}
    </Box>
  );
}

/* A picture that was attached, or, for anything else, that it's a document. */
export function FilePicture({ href, height }: { href: string | null; height: number }) {
  return href ? (
    <Box component="img" src={href} alt="" loading="lazy" sx={{ display: "block", width: "100%", height, objectFit: "cover" }} />
  ) : (
    <Box component="span" sx={{ display: "grid", placeItems: "center", height, color: "primary.main", bgcolor: "surface.accentSoft" }}>
      <InsertDriveFileOutlinedIcon sx={{ fontSize: Math.min(40, height / 2) }} />
    </Box>
  );
}

const sizeOf = (bytes: number) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`);

/* One of the cards beside a piece. */
function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <Box
      component="section"
      aria-label={title}
      sx={{ display: "flex", flexDirection: "column", gap: 1.25, p: 2, bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: "10px" }}
    >
      {title ? (
        <Box component="h2" sx={{ m: 0, fontSize: 14, fontWeight: 700 }}>
          {title}
        </Box>
      ) : null}
      {children}
    </Box>
  );
}
