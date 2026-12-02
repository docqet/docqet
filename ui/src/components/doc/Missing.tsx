import Box from "@mui/material/Box";
import { PageHeader, View } from "../shell/layout";
import { SCOPE_PARAMS, isScoped, scopeOf } from "../../scope";
import { withParams } from "../../routes";

/* The address with some params changed, or removed with null. */
function hrefWith(changes: Record<string, string | null>): string {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) params.delete(key);
    else params.set(key, value);
  }
  return withParams(params);
}

/*
 * What a doc page shows when its ID isn't in what's showing. Through a
 * scope, that's most often because the doc is outside it, so it says so and
 * links to the same page with no scope, or to
 * `instead` where something better fits, such as looking through an
 * initiative that isn't the one showing.
 */
export function Missing({ kind, id, instead }: { kind: string; id: string; instead?: { href: string; label: string } }) {
  const scope = scopeOf(window.location.search);
  const lensed = isScoped(scope);
  const lede = lensed
    ? `No ${kind} called “${id}” is in scope. It may be outside it, have been renamed, or be in a project that isn't showing.`
    : `No ${kind} called “${id}” is in the projects showing. It may have been renamed, or be in a project that isn't showing.`;
  const action = instead ?? (lensed ? { href: hrefWith(Object.fromEntries(SCOPE_PARAMS.map((k) => [k, null]))), label: "Look at it with no scope" } : null);
  return (
    <View title="Not found">
      <PageHeader title="Nothing by that name" lede={lede} />
      {action ? (
        <Box component="a" href={action.href} sx={{ fontSize: 14, fontWeight: 550, color: "primary.main" }}>
          {action.label}
        </Box>
      ) : null}
    </View>
  );
}

/* The address looking through one initiative, keeping any areas. */
export const throughInitiative = (id: string) => hrefWith({ scope: id });
