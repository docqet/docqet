// docqet:implements capability:constraints
import Box from "@mui/material/Box";
import { ConstraintIcon } from "../../components/names";
import { InlineMarkdown } from "../../components/markdown/Markdown";
import { ReadinessMark, readinessLabel } from "../../components/Readiness";
import { docHref, type Route } from "../../routes";
import { capabilitiesById, gapsById, readyShare, keeping, type Constraint, type DocqetState } from "../../state";
import { NameLink, Num, byName, faintSx } from "../../components/indexParts";
import { Listing, type ListColumn } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { ExposureCell, OpenCell, leastReady, readinessFilter, readinessParts } from "../../components/list/cells";

/*
 * What the software must keep to that nobody on the team chose: a table,
 * read to compare how ready what keeps to each is. Those nothing keeps to
 * yet first, then those with nothing started, then the least ready, with
 * where it comes from, the exposure and product gaps of the capabilities it
 * bears on, and how many things keep to it: the capabilities that follow
 * it, and the rules, mechanisms and components that respect it. A phone
 * leaves out where it comes from and how many keep to it.
 */
export default function ConstraintsPage({ state }: { state: DocqetState; route: Route }) {
  const constraints = state.constraints;
  const kept = constraints.filter((c) => keeping(c));
  const unkept = constraints.length - kept.length;
  const least = leastReady(kept, (c) => c.readiness);
  return (
    <ListPage
      title="Constraints"
      lede="What must it keep to that nobody here can change, and is what keeps to each ready? Constraints nothing keeps to yet first, then the least ready."
      cards={[
        <SpreadStat
          key="spread"
          label="Constraints"
          term="constraint"
          value={constraints.length}
          parts={[
            ...readinessParts(kept.map((c) => c.readiness)),
            { key: "unkept", name: "nothing keeps to it", n: unkept, color: "warning.main", href: listHref(undefined, { kept: "no" }) },
          ]}
          none="No constraints written down yet"
        />,
        <FirstStat
          key="first"
          label="Least ready"
          term="readiness"
          name={least?.name ?? null}
          note={least ? `What keeps to it is ${readinessLabel(least.readiness)}` : undefined}
          href={least ? docHref("constraint", least.id) : undefined}
          none={{ value: "Nothing started", note: "Nothing keeping to a constraint is started yet" }}
          quiet
        />,
        <CountStat
          key="count"
          label="Nothing keeps to it"
          n={unkept}
          note={unkept === 1 ? "Constraint nothing follows or respects yet" : "Constraints nothing follows or respects yet"}
          none="Something keeps to every constraint"
          href={listHref(undefined, { kept: "no" })}
        />,
      ]}
    >
      <Listing
        rows={constraints}
        rowKey={(c) => c.id}
        href={(c) => docHref("constraint", c.id)}
        of={{ one: "constraint", many: "constraints" }}
        term="constraint"
        search={(c) => `${c.name} ${c.id} ${c.description} ${c.source ?? ""}`}
        filters={[
          readinessFilter((c: Constraint) => c.readiness),
          {
            id: "kept",
            label: "Kept",
            values: ["yes", "no"],
            name: (v) => (v === "yes" ? "Something keeps to it" : "Nothing keeps to it yet"),
            of: (c: Constraint) => (keeping(c) ? "yes" : "no"),
          },
        ]}
        orders={[
          { id: "readiness", name: "Least ready", note: "Those nothing keeps to yet first, then the least ready.", sort: byStanding },
          { id: "name", name: "Name", note: "By name.", sort: byName },
        ]}
        columns={columns(state)}
        empty="No constraints are written down yet."
      />
    </ListPage>
  );
}

/* Those nothing keeps to first, then those with nothing started, then the least ready, then by name. */
const standing = (c: Constraint) => (keeping(c) ? (readyShare(c.readiness) ?? -1) : -2);
const byStanding = (a: Constraint, b: Constraint) => standing(a) - standing(b) || a.name.localeCompare(b.name);

function columns(state: DocqetState): ListColumn<Constraint>[] {
  return [
    {
      id: "constraint",
      head: "Constraint",
      term: "constraint",
      cell: (c) => <NameLink href={docHref("constraint", c.id)} mark={<ConstraintIcon size={20} />} name={c.name} wrap />,
    },
    {
      id: "source",
      head: "Where it comes from",
      wide: true,
      cell: (c) =>
        c.source ? (
          <Box component="span" sx={{ color: "text.secondary" }}>
            <InlineMarkdown text={c.source} />
          </Box>
        ) : (
          <Box component="span" sx={faintSx}>
            Not written down
          </Box>
        ),
    },
    {
      id: "readiness",
      head: "Readiness",
      term: "readiness",
      cell: (c) =>
        keeping(c) ? (
          <ReadinessMark readiness={c.readiness} of={`Readiness of what keeps to “${c.name}”`} />
        ) : (
          <Box component="span" sx={{ color: "text.secondary", fontWeight: 500 }}>
            Nothing keeps to it yet
          </Box>
        ),
    },
    {
      id: "exposure",
      head: "Exposure",
      term: "exposure",
      cell: (c) => <ExposureCell exposure={c.exposure} risk={c.readiness.gaps} decisions={c.readiness.decisions} of="what keeps to it" />,
    },
    {
      id: "gaps",
      head: "Product gaps",
      term: "product-gap",
      cell: (c) => <OpenCell gaps={gapsById(state, [...new Set(capabilitiesById(state, c.capabilities).flatMap((x) => x.gaps))]).length} kind="product-gap" />,
    },
    { id: "kept", head: "Kept by", align: "right", wide: true, cell: (c) => <Num n={keeping(c)} /> },
  ];
}
