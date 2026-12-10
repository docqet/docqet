import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import type { TabDef } from "../../../components/shell/layout";
import type { GuideDoc } from "../../../services/docqet/guide";

/*
 * What the guide's pages share: how their text and cards look, and which
 * tabs a doc type's guidance takes.
 */

/* Reading text: the size and leading of a doc's body. */
export const readingSx: SystemStyleObject<Theme> = { fontSize: 14.5, lineHeight: 1.6 };

/* No wider than a comfortable line. */
export const measureSx: SystemStyleObject<Theme> = { maxWidth: "72ch" };

/* A card the guide groups something in, such as a field, a flowchart or a list of values. */
export const guideCardSx: SystemStyleObject<Theme> = {
  px: { xs: 1.75, sm: 2.25 },
  py: 2,
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
};

/* The fields with questions for revisiting them. */
export const fieldsRevisited = (doc: GuideDoc) => (doc.fields ?? []).filter((f) => f.revisiting?.length);

export const isGroup = (doc: GuideDoc) => !!doc.includes;

/* The tabs a doc type's or a group's guidance takes, each only where it has something to say, with how many questions or fields it holds. */
export function guideTabs(doc: GuideDoc): TabDef[] {
  const tabs: TabDef[] = [];
  const asked = (doc.choosing ?? []).filter((s) => !s.otherwise).length;
  if (doc.choosing?.length) tabs.push({ id: "choosing", label: "Choosing", count: asked || undefined });
  if (!isGroup(doc) && (doc.prose?.length || doc.links || doc.fields?.length || doc.body || doc.namedBy?.length))
    tabs.push({ id: "writing", label: "Writing", count: doc.fields?.length || undefined });
  if (doc.revisiting?.length || fieldsRevisited(doc).length) tabs.push({ id: "revisiting", label: "Revisiting" });
  return tabs;
}
