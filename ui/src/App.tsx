import { useEffect, useMemo, useState, type ReactNode } from "react";
import Logo from "./components/shell/Logo";
import TechnicalListPage from "./pages/built/List";
import DecisionPage from "./pages/decisions/View";
import DecisionsPage from "./pages/decisions/List";
import FeaturesPage from "./pages/features/List";
import GapPage from "./pages/gaps/View";
import GapsPage from "./pages/gaps/List";
import TradeoffPage from "./pages/tradeoffs/View";
import TradeoffsPage from "./pages/tradeoffs/List";
import GuidePage from "./pages/guide/View";
import RubricPage from "./pages/rubric/View";
import ConceptsPage from "./pages/concepts/List";
import EntriesPage from "./pages/entries/List";
import MapPage from "./pages/map/View";
import OverviewPage from "./pages/overview/View";
import InitiativesPage from "./pages/initiatives/List";
import PersonasPage from "./pages/personas/List";
import ProblemsPage from "./pages/problems/List";
import RulesPage from "./pages/rules/List";
import FeedbackPage from "./pages/feedback/List";
import UpdatesPage from "./pages/updates/List";
import FindingsPage from "./pages/findings/List";
import RulePage from "./pages/rules/View";
import CapabilityView from "./pages/capabilities/View";
import ConceptView from "./pages/concepts/View";
import EntryView from "./pages/entries/View";
import AreaView from "./pages/areas/View";
import FeatureView from "./pages/features/View";
import InitiativeView from "./pages/initiatives/View";
import PersonaView from "./pages/personas/View";
import ProblemView from "./pages/problems/View";
import TechnicalView from "./pages/built/View";
import type { ProductChoice } from "./components/shell/ProductPicker";
import { navigate, routeOf, upgradedHref, useLocation, withParams, type Route } from "./routes";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { FeedbackProvider } from "./components/feedback/data";
import { UpdatesProvider } from "./components/updates/data";
import { ToastsProvider } from "./components/toasts/Toasts";
import { ReadError, useDelayed } from "./components/ReadFallback";
import { ShellSkeleton } from "./components/shell/ShellSkeleton";
import { loadProduct, useRead } from "./model";
import { listProducts, type ProductResource } from "./services/docqet/products";
import { announceDropped, inProjects, scopeOf, scopeParams, withinParents, type ScopeChoices } from "./scope";
import { listAreas } from "./services/docqet/areas";
import { listFeatures } from "./services/docqet/features";
import { listInitiatives } from "./services/docqet/initiatives";
import { listPersonas } from "./services/docqet/personas";
import { isWhole, refusal, wholeProduct, type Showing } from "./services/docqet/client";
import Shell from "./components/shell/Shell";
import type { Doc, DocqetState, Feature, Initiative, Persona, Product } from "./state";

/* The product and projects named in the address, as `?product=<id>&project=<id>,<id>`. */
const showingIn = (search: string) => {
  const params = new URLSearchParams(search);
  return { product: params.get("product"), projects: (params.get("project") ?? "").split(",").filter(Boolean) };
};

/* A product and its projects, as the product filter offers them. */
const choiceOf = (p: ProductResource): ProductChoice => ({
  id: p.id,
  name: p.name,
  projects: p.projects.map((x) => ({
    ...x,
    maturity: x.maturity?.percent ?? null,
    declared: x.maturity?.declared ?? null,
    band: (x.maturity?.band ?? null) as Product["projects"][number]["band"],
  })),
});

/*
 * What the address names that the server doesn't have, and what shows in its
 * place, in a sentence or two, or null when it has it all. Without it, a link
 * to a product that's gone would pass another's docs off as its own.
 */
function missingFrom(products: ProductChoice[], product: ProductChoice, wanted: ReturnType<typeof showingIn>): string | null {
  const said: string[] = [];
  if (wanted.product && !products.some((p) => p.id === wanted.product)) {
    said.push(`This server has no product ${wanted.product}, so this is ${product.name} instead.`);
  }
  const gone = wanted.projects.filter((id) => !product.projects.some((p) => p.id === id));
  if (gone.length) {
    const rest = gone.length === wanted.projects.length ? "so all of its projects show" : "so only the others named show";
    said.push(`${product.name} has no project ${gone.join(" or ")}, ${rest}.`);
  }
  return said.join(" ") || null;
}

/* What a scope is chosen from. */
type Offered = {
  areas: Doc[];
  features: Pick<Feature, keyof Doc | "area">[];
  personas: Pick<Persona, keyof Doc | "role" | "title" | "features">[];
  initiatives: Pick<Initiative, keyof Doc | "features">[];
};

/*
 * Every area, feature, persona and initiative of the product showing, through
 * no scope, to choose a scope from: once some are chosen, what's read holds
 * only those. Each says the projects it's in, a feature its area, and a
 * persona or initiative the features it's for, so the scope can offer only
 * what's within the rest of it. A page seen through no scope has read them all
 * already, so they're read apart only for one opened through a scope. Null
 * until they're there.
 */
function useOffered(showing: Showing | null, read: DocqetState | null): Offered | null {
  const product = showing?.product ?? null;
  /* The last whole product read, kept while the page is seen through a scope. */
  const [whole, setWhole] = useState<DocqetState | null>(null);
  if (read && read !== whole && isWhole(read.showing)) setWhole(read);
  /* The product they were read apart for, kept once they were, so clearing the scope doesn't drop them while the whole product is read. */
  const [apart, setApart] = useState<string | null>(null);
  const had = whole?.showing.product === product ? whole : null;
  if (showing && !isWhole(showing) && !had && apart !== product) setApart(product);
  const readApart = useRead(product && apart === product ? `offered|${product}` : null, async (signal) => {
    const all = wholeProduct(product!);
    const [areas, features, personas, initiatives] = await Promise.all([
      listAreas(all, signal),
      listFeatures(all, signal),
      listPersonas(all, signal),
      listInitiatives(all, signal),
    ]);
    return { areas, features, personas, initiatives };
  });
  return had ?? readApart.data;
}

/*
 * Docqet: one product's projects at a time, in the shell's frame, at the view
 * or doc page the address names, all of it read from the server's API. The
 * page can be seen through a scope: some of the product's projects, by
 * initiative, and some areas, features and personas. The address says
 * which, and the server narrows what it serves to it.
 */
export default function App() {
  const { pathname, search } = useLocation();
  const wanted = useMemo(() => showingIn(search), [search]);
  const route = useMemo(() => routeOf(pathname, search), [pathname, search]);
  /* An older address, all in the query, such as `?capability=deposits`, is replaced with its path, so links from it nest. */
  useEffect(() => {
    const upgraded = upgradedHref(pathname, search, window.location.hash);
    if (upgraded) navigate(upgraded, true);
  }, [pathname, search]);
  const scope = useMemo(() => scopeOf(search), [search]);

  const listed = useRead("products", (signal) => listProducts(signal));
  const all = listed.data;

  /* Each product, and its projects, to choose from. */
  const products: ProductChoice[] = useMemo(() => (all ?? []).map(choiceOf), [all]);
  /*
   * The product showing: the one the address names, or else the one its
   * first named project is in, or else the first. And its projects showing:
   * those the address names, or else all of them.
   */
  const product = useMemo(() => {
    const named = products.find((p) => p.id === wanted.product) ?? products.find((p) => p.projects.some((x) => x.id === wanted.projects[0]));
    return named ?? products[0];
  }, [products, wanted]);
  const chosen = useMemo(() => {
    const known = product?.projects.map((p) => p.id) ?? [];
    const named = wanted.projects.filter((id) => known.includes(id));
    return named.length ? named : known;
  }, [product, wanted]);
  /* Some of the product's projects, or all of them, as the server is asked for them. */
  const projects = chosen.length === product?.projects.length ? "" : chosen.join(",");
  const missing = useMemo(() => (product ? missingFrom(products, product, wanted) : null), [products, product, wanted]);
  const { initiative, areas, features, personas } = scope;
  const showing: Showing | null = product
    ? { product: product.id, projects: projects ? projects.split(",") : [], initiative, areas, features, personas }
    : null;
  const loaded = useRead(
    product ? `${product.id}|${projects}|${initiative ?? ""}|${areas.join(",")}|${features.join(",")}|${personas.join(",")}` : null,
    (signal) => loadProduct(showing!, signal),
  );
  const offered = useOffered(showing, loaded.data);
  const ready = offered !== null;
  const choices: ScopeChoices = useMemo(() => {
    const projectsOf = (d: { from: { project: string }[] }) => d.from.map((c) => c.project);
    const areaName = (id: string | null) => (id ? (offered?.areas.find((a) => a.id === id)?.name ?? id) : undefined);
    return {
      area: (offered?.areas ?? []).map((a) => ({ id: a.id, name: a.name, hint: a.description || "Area", projects: projectsOf(a) })),
      feature: (offered?.features ?? []).map((f) => ({
        id: f.id,
        name: f.name,
        hint: areaName(f.area) ?? "In no area",
        projects: projectsOf(f),
        area: f.area,
      })),
      persona: (offered?.personas ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        hint: p.role || p.title || "Persona",
        projects: projectsOf(p),
        features: p.features,
      })),
      initiative: (offered?.initiatives ?? []).map((i) => ({
        id: i.id,
        name: i.name,
        hint: i.description || "Initiative",
        projects: projectsOf(i),
        features: i.features,
      })),
    };
  }, [offered]);
  /*
   * An address whose scope chooses something outside what holds it, such as
   * a feature in an area that isn't chosen, from an old link, is tidied as
   * soon as there's enough to tell, replacing its entry, and says what went.
   */
  useEffect(() => {
    if (!ready) return;
    const { scope: next, dropped } = withinParents(scope, chosen, choices);
    if (!dropped.length) return;
    const params = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(scopeParams(next))) {
      if (v === null) params.delete(k);
      else params.set(k, v);
    }
    navigate(withParams(params), true);
    announceDropped(dropped);
  }, [ready, scope, chosen, choices]);
  /*
   * What shows: the product as read for what's showing, or, while another
   * set of its projects or another initiative is read, what was showing
   * before, marked as refreshing. Another product's docs never show under
   * this one's frame while its own are read.
   */
  const state = loaded.data ?? (loaded.previous?.showing.product === product?.id ? loaded.previous : null);
  const refreshing = useDelayed(loaded.loading && state !== null);
  const slow = useDelayed(!state && !listed.error && !loaded.error);

  /*
   * Show a product, and some of its projects, or all of them with none
   * named, staying on the same view. The address names the product only
   * when there's a choice of them. Another product has different docs, so
   * a doc's page goes back to the overview.
   */
  const choose = (productId: string, ids: string[] = []) => {
    const of = products.find((p) => p.id === productId);
    if (!of) return;
    const projects = ids.length === of.projects.length ? [] : ids;
    const params = new URLSearchParams(window.location.search);
    const other = productId !== product?.id;
    if (other) for (const key of [...params.keys()]) params.delete(key);
    params.delete("product");
    params.delete("project");
    /*
     * What the projects left don't hold goes from the scope, a level at a
     * time, as everywhere the scope changes, saying what went.
     */
    if (productId === product?.id && ready) {
      const left = projects.length ? projects : of.projects.map((p) => p.id);
      const { scope: next, dropped } = withinParents(scope, left, choices);
      for (const [k, v] of Object.entries(scopeParams(next))) {
        if (v === null) params.delete(k);
        else params.set(k, v);
      }
      announceDropped(dropped);
    }
    if (products.length > 1) params.set("product", productId);
    if (projects.length) params.set("project", projects.join(","));
    const path = other && route.kind === "doc" ? "/" : other && route.kind === "section" && route.piece ? `/${route.section}` : window.location.pathname;
    navigate(`${path}${params.size ? `?${params}` : ""}`);
  };

  if (listed.error || (loaded.error && !state)) {
    const why = refusal(listed.error ?? loaded.error);
    return (
      <Box sx={{ p: { xs: 2, md: 6 }, maxWidth: 640 }}>
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={listed.error ? listed.retry : loaded.retry}>
              Retry
            </Button>
          }
        >
          {why ? (
            <>
              <AlertTitle>The server couldn&rsquo;t show this</AlertTitle>
              {why}
            </>
          ) : (
            <>
              <AlertTitle>The server couldn&rsquo;t be read</AlertTitle>
              Docqet reads everything it shows from the server&rsquo;s API, under <code>/api/v1</code>. Check that the server is running, then try again.
            </>
          )}
        </Alert>
      </Box>
    );
  }
  if (all && !all.length) {
    return (
      <Box sx={{ height: "100%", display: "grid", placeContent: "center", justifyItems: "start", gap: 1.5, p: 3, maxWidth: 520, mx: "auto" }}>
        <Logo />
        <Box component="h1" sx={{ fontSize: 20, fontWeight: "bold", letterSpacing: "-0.02em" }}>
          Nothing to show yet
        </Box>
        <p>
          No project has been applied to this server. Run <code>docqet apply</code> in one, then reload.
        </p>
      </Box>
    );
  }
  if (!state || !product) return slow ? <ShellSkeleton /> : null;

  /* Keyed by the product's projects, so each product has a canvas of its own and a different set starts it afresh. */
  const layoutKey = product.projects.map((p) => p.id).join(",");
  return (
    <ToastsProvider key={product.id}>
      <FeedbackProvider state={state}>
        <UpdatesProvider state={state}>
          <Shell
            state={state}
            product={product}
            products={products}
            scope={scope}
            choices={choices}
            route={route}
            onProduct={(id) => choose(id)}
            onProjects={(ids) => choose(product.id, ids)}
          >
            {refreshing ? <LinearProgress sx={{ position: "fixed", top: 0, left: 0, right: 0, height: 2, zIndex: "appBar" }} /> : null}
            {/* What's said over the page takes its height from it, so its end can still be scrolled to. */}
            <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
              {loaded.error ? <ReadError what="what's showing now. What you see is from before" onRetry={loaded.retry} error={loaded.error} /> : null}
              {missing ? (
                <Alert severity="warning" onClose={() => choose(product.id, chosen)}>
                  {missing}
                </Alert>
              ) : null}
              <Box sx={{ position: "relative", flex: 1, minHeight: 0 }}>
                <ErrorBoundary key={pageKey(route)}>{content(state, route, product.id, layoutKey, choices, chosen)}</ErrorBoundary>
              </Box>
            </Box>
          </Shell>
        </UpdatesProvider>
      </FeedbackProvider>
    </ToastsProvider>
  );
}

/*
 * Which page is showing, and which of its tabs: what a crash is contained to.
 * Not the whole address, since a page changes its own params, such as a
 * filter, or the map forgetting `show` once it has opened what it named, and
 * remounting it then would throw away what it just did.
 */
const pageKey = (route: Route) => (route.kind === "doc" ? `${route.doc}:${route.id}` : `${route.section}:${route.piece ?? ""}`) + `|${route.tab ?? ""}`;

/* The view or doc page the address names. */
function content(state: DocqetState, route: Route, product: string, layoutKey: string, choices: ScopeChoices, projects: string[]): ReactNode {
  if (route.kind === "doc") {
    const { doc, id } = route;
    const props = { state, id, route };
    switch (doc) {
      case "rule":
        return <RulePage key={id} {...props} />;
      case "gap":
        return <GapPage key={id} {...props} />;
      case "decision":
        return <DecisionPage key={id} {...props} />;
      case "tradeoff":
        return <TradeoffPage key={id} {...props} />;
      case "capability":
        return <CapabilityView key={id} {...props} />;
      case "feature":
        return <FeatureView key={id} {...props} />;
      case "area":
        return <AreaView key={id} {...props} />;
      case "persona":
        return <PersonaView key={id} {...props} />;
      case "problem":
        return <ProblemView key={id} {...props} />;
      case "initiative":
        return <InitiativeView key={id} {...props} choices={choices.initiative.filter((i) => inProjects(i, projects))} />;
      case "concept":
        return <ConceptView key={id} {...props} />;
      case "entry":
        return <EntryView key={id} {...props} />;
      case "mechanism":
      case "component":
        return <TechnicalView key={`${doc}:${id}`} kind={doc} {...props} />;
      case "quality":
      case "outcome":
        return <RubricPage state={state} />;
    }
  }
  switch (route.section) {
    case "overview":
      return <OverviewPage state={state} route={route} />;
    case "map":
      return <MapPage key={`${product}|${layoutKey}`} state={state} product={product} layoutKey={layoutKey} />;
    case "features":
      return <FeaturesPage state={state} route={route} />;
    case "personas":
      return <PersonasPage state={state} route={route} />;
    case "problems":
      return <ProblemsPage state={state} route={route} />;
    case "initiatives":
      return <InitiativesPage state={state} route={route} />;
    case "rules":
      return <RulesPage key="product" state={state} kind="product" />;
    case "technical-rules":
      return <RulesPage key="technical" state={state} kind="technical" />;
    case "concepts":
      return <ConceptsPage state={state} route={route} />;
    case "entries":
      return <EntriesPage state={state} route={route} />;
    case "mechanisms":
      return <TechnicalListPage state={state} kind="mechanism" />;
    case "components":
      return <TechnicalListPage state={state} kind="component" />;
    case "gaps":
      return <GapsPage state={state} />;
    case "decisions":
      return <DecisionsPage state={state} />;
    case "tradeoffs":
      return <TradeoffsPage state={state} />;
    case "feedback":
      return <FeedbackPage state={state} route={route} />;
    case "updates":
      return <UpdatesPage state={state} route={route} />;
    case "findings":
      return <FindingsPage state={state} route={route} />;
    case "rubric":
      return <RubricPage state={state} />;
    case "guide":
      return <GuidePage route={route} />;
  }
}
