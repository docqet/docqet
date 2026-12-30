import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { themeStyle, type UpdateKind } from "./config";
import { dates, dayOf, yearOf } from "./dates";
import { Icon } from "./icons";
import { objectAddress, type Loaded, type Release, type Update } from "./load";
import { useUpdatesContext } from "./provider";
import { isUnread } from "./read";
import { Words } from "./Words";

const KINDS: UpdateKind[] = ["new", "improved", "fixed"];
/* How many of the entries they've read show at once, and how many of a release's updates its card names. */
const PAGE = 10;
const NAMED = 6;

type View = { on: "updates" } | { on: "releases" } | { on: "release"; id: string; from: "updates" | "releases" };

/*
 * What's new, latest first. It floats over the app without blocking it, and
 * on a phone it's a sheet along the bottom. Nothing in it names Docqet.
 * docqet:implements capability:read-updates rule:users-never-know-of-docqet
 */
export function UpdatesPanel() {
  const { opened } = useUpdatesContext();
  if (!opened) return null;
  /* Opened on another update, it starts again. */
  return createPortal(<Panel key={opened.update ?? ""} only={opened.update} />, document.body);
}

function Panel({ only: asked }: { only?: string }) {
  const { config, text, loaded, failed, retry, close, open, read, markRead } = useUpdatesContext();
  const [view, setView] = useState<View>({ on: "updates" });
  /* What was unread when it opened, which stays marked until it closes. */
  const [fresh, setFresh] = useState<string[]>([]);
  const [firstTime] = useState(!read.opened);
  const [opener] = useState(() => document.activeElement);
  const panel = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const id = useId();

  const only = asked ? loaded?.updates.find((u) => u.id === asked) : undefined;

  useEffect(() => {
    panel.current?.focus();
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [opener]);

  useEffect(() => {
    if (!loaded) return;
    const seen = only ? [only] : loaded.updates;
    const unread = seen.filter((u) => isUnread(read, u)).map((u) => u.id);
    if (!unread.length) return;
    setFresh((now) => [...now, ...unread]);
    markRead(unread);
  }, [loaded, only, read, markRead]);

  /* Nothing is returned: scrollTo gives a promise in newer browsers, which React would call to clean up. */
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [view]);

  const isFresh = (u: Update) => fresh.includes(u.id) || isUnread(read, u);
  const shown = { isFresh, openRelease: (release: string) => setView({ on: "release", id: release, from: view.on === "releases" ? "releases" : "updates" }) };
  const release = view.on === "release" ? loaded?.releases.find((r) => r.id === view.id) : undefined;
  const anything = !!loaded?.updates.length;
  const tabs = anything && !only && loaded.releases.length > 0;

  let content: ReactNode;
  if (!loaded) {
    content = failed ? (
      <Message icon="warning" title={text.failed} more={text.failedMore}>
        <button type="button" className="upd-button" onClick={retry}>
          {text.retry}
        </button>
      </Message>
    ) : (
      <p className="upd-loading" role="status">
        {text.loading}
      </p>
    );
  } else if (!anything) content = <Message icon="news" title={text.empty} more={text.emptyMore} />;
  else if (only)
    content = (
      <>
        <button type="button" className="upd-link" onClick={() => open()}>
          {text.everything}
        </button>
        <div className="upd-card">
          <Note update={only} heading="h3" kind time />
        </div>
      </>
    );
  else if (release)
    content = <OneRelease loaded={loaded} release={release} isFresh={isFresh} back={() => setView({ on: view.on === "release" ? view.from : "updates" })} />;
  else if (view.on === "releases") content = <Releases loaded={loaded} {...shown} />;
  else content = <Latest loaded={loaded} firstTime={firstTime} {...shown} />;

  const freshIn = {
    updates: loaded?.updates.filter(isFresh).length ?? 0,
    releases: loaded?.releases.filter((r) => loaded.updates.some((u) => u.release === r.id && isFresh(u))).length ?? 0,
  };
  const tab = view.on === "release" ? view.from : view.on;

  return (
    <div
      className="upd upd-layer"
      data-scheme={config.colorScheme ?? "light"}
      style={themeStyle(config.theme)}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div className="upd-scrim" onClick={close} />
      <section ref={panel} tabIndex={-1} className="upd-panel" data-tabs={tabs || undefined} role="dialog" aria-labelledby={`${id}-title`}>
        <header className="upd-head">
          {config.logo ? <span className="upd-logo">{config.logo}</span> : null}
          <div className="upd-names">
            {config.app ? <span className="upd-app">{config.app}</span> : null}
            <h2 id={`${id}-title`}>{text.title}</h2>
          </div>
          <button type="button" className="upd-close" aria-label={text.close} onClick={close}>
            <Icon name="close" />
          </button>
        </header>
        {tabs ? (
          <div role="group" aria-label={text.show} className="upd-tabs">
            {(["updates", "releases"] as const).map((on) => (
              <button key={on} type="button" aria-pressed={tab === on} onClick={() => setView({ on })}>
                {text[on]}
                {freshIn[on] ? (
                  <span className="upd-pill" aria-label={text.unread(freshIn[on])}>
                    {freshIn[on]}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        ) : null}
        <div ref={body} className="upd-body">
          {content}
        </div>
        {config.onFeedback && anything ? (
          <footer className="upd-foot">
            <span>{text.feedbackAsk}</span>
            <button
              type="button"
              className="upd-link"
              onClick={() => {
                close();
                config.onFeedback?.(only?.id);
              }}
            >
              {text.feedback}
            </button>
          </footer>
        ) : null}
      </section>
    </div>
  );
}

const useDates = () => {
  const { config, text } = useUpdatesContext();
  return dates(config.locale, text);
};

type Shown = { loaded: Loaded; isFresh: (u: Update) => boolean; openRelease: (id: string) => void };

/* An update of its own, or a release with its updates, on the day it came out. */
type Entry = { at: string; fresh: boolean; update?: Update; release?: Release; updates: Update[] };

const newestFirst = (a: { at: string }, b: { at: string }) => Date.parse(b.at) - Date.parse(a.at);

/* Everything by the day it came out: first what they haven't read, then the rest, a page at a time. */
function Latest({ loaded, isFresh, openRelease, firstTime }: Shown & { firstTime: boolean }) {
  const { text } = useUpdatesContext();
  const [pages, setPages] = useState(1);
  const entries: Entry[] = [
    ...loaded.updates.filter((u) => !u.release).map((update) => ({ at: update.publishedAt, fresh: isFresh(update), update, updates: [update] })),
    ...loaded.releases.map((release) => {
      const updates = inRelease(loaded, release);
      return { at: release.publishedAt, fresh: updates.some(isFresh), release, updates };
    }),
  ].sort(newestFirst);
  const fresh = entries.filter((e) => e.fresh);
  const rest = entries.filter((e) => !e.fresh);
  const n = loaded.updates.filter(isFresh).length;
  return (
    <>
      {fresh.length ? (
        <p className="upd-rule" data-fresh>
          {firstTime ? text.sinceFirst(n) : text.since(n)}
        </p>
      ) : null}
      <Days entries={fresh} isFresh={isFresh} openRelease={openRelease} />
      {fresh.length && rest.length ? <p className="upd-rule">{text.readRest}</p> : null}
      <Days entries={rest.slice(0, pages * PAGE)} isFresh={isFresh} openRelease={openRelease} />
      {rest.length > pages * PAGE ? (
        <button type="button" className="upd-button" onClick={() => setPages(pages + 1)}>
          {text.earlier}
        </button>
      ) : null}
    </>
  );
}

function Days({ entries, isFresh, openRelease }: { entries: Entry[]; isFresh: (u: Update) => boolean; openRelease: (id: string) => void }) {
  const { text } = useUpdatesContext();
  const when = useDates();
  const days = new Map<string, Entry[]>();
  for (const e of entries) days.set(dayOf(e.at), [...(days.get(dayOf(e.at)) ?? []), e]);
  return [...days].map(([key, on]) => {
    const alone = on.filter((e) => e.update);
    return (
      <section key={key}>
        <div className="upd-heading">
          <h3>{when.day(on[0].at)}</h3>
          <When label={when.besideDay(on[0].at)} full={when.fullDay(on[0].at)} />
        </div>
        <div className="upd-stack">
          {alone.length ? (
            <div className="upd-card" data-fresh={alone[0].fresh || undefined}>
              {alone.map((e) => (
                <Note key={e.update!.id} update={e.update!} heading="h4" kind time />
              ))}
            </div>
          ) : null}
          {on
            .filter((e) => e.release)
            .map((e) => (
              <ReleaseCard
                key={e.release!.id}
                release={e.release!}
                updates={e.updates}
                sub={text.releaseWith(e.updates.length)}
                unread={e.updates.filter(isFresh).length}
                named
                open={openRelease}
              />
            ))}
        </div>
      </section>
    );
  });
}

/* The newest in full, then the rest by year. */
function Releases({ loaded, isFresh, openRelease }: Shown) {
  const { text } = useUpdatesContext();
  const when = useDates();
  const [newest, ...rest] = [...loaded.releases].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const years = [...new Set(rest.map((r) => yearOf(r.publishedAt)))];
  const card = (release: Release, named: boolean) => {
    const updates = inRelease(loaded, release);
    return (
      <ReleaseCard
        key={release.id}
        release={release}
        updates={updates}
        sub={text.releaseOn(when.day(release.publishedAt), updates.length)}
        unread={updates.filter(isFresh).length}
        named={named}
        intro
        open={openRelease}
      />
    );
  };
  return (
    <>
      <section>
        <div className="upd-heading">
          <h3>{text.newest}</h3>
        </div>
        {card(newest, true)}
      </section>
      {years.map((year) => (
        <section key={year}>
          <div className="upd-heading">
            <h3>{year === yearOf(newest.publishedAt) ? text.earlierIn(year) : year}</h3>
          </div>
          <div className="upd-stack">{rest.filter((r) => yearOf(r.publishedAt) === year).map((r) => card(r, false))}</div>
        </section>
      ))}
    </>
  );
}

/* A release as one button, naming what came in it when `named`. */
function ReleaseCard({
  release,
  updates,
  sub,
  unread,
  named,
  intro = false,
  open,
}: {
  release: Release;
  updates: Update[];
  sub: string;
  unread: number;
  named: boolean;
  intro?: boolean;
  open: (id: string) => void;
}) {
  const { text } = useUpdatesContext();
  return (
    <div className="upd-card" data-fresh={unread || undefined}>
      <button type="button" className="upd-release" data-named={named || undefined} onClick={() => open(release.id)}>
        <span className="upd-accent">
          <Icon name="release" size={20} />
        </span>
        <span className="upd-names">
          <span className="upd-release-name">
            {release.name}
            {unread ? <span className="upd-pill">{text.unread(unread)}</span> : null}
          </span>
          {intro && release.intro ? <span className="upd-intro">{release.intro}</span> : null}
          <span className="upd-sub">{sub}</span>
        </span>
        <Icon name="next" />
      </button>
      {named ? (
        <ul className="upd-named">
          {updates.slice(0, NAMED).map((u) => (
            <li key={u.id}>
              <KindIcon kind={u.kind} named />
              {u.title}
            </li>
          ))}
          {updates.length > NAMED ? <li className="upd-sub">{text.more(updates.length - NAMED)}</li> : null}
        </ul>
      ) : null}
    </div>
  );
}

/* All that came in one release, by kind. */
function OneRelease({ loaded, release, isFresh, back }: { loaded: Loaded; release: Release; isFresh: (u: Update) => boolean; back: () => void }) {
  const { text } = useUpdatesContext();
  const when = useDates();
  const updates = inRelease(loaded, release);
  const unread = updates.filter(isFresh).length;
  return (
    <>
      <button type="button" className="upd-link upd-back" onClick={back}>
        <Icon name="back" />
        {text.releases}
      </button>
      <div className="upd-about">
        <h3>
          {release.name}
          {unread ? <span className="upd-pill">{text.unread(unread)}</span> : null}
        </h3>
        {release.intro ? <p>{release.intro}</p> : null}
        <When
          label={text.releaseOn(when.day(release.publishedAt), updates.length)}
          full={when.full(release.publishedAt)}
          zone={when.zone(release.publishedAt)}
        />
      </div>
      {KINDS.map((kind) => {
        const of = updates.filter((u) => u.kind === kind);
        return of.length ? (
          <section key={kind}>
            <div className="upd-heading">
              <h4>
                <KindIcon kind={kind} />
                {text[kind]}
              </h4>
              <span className="upd-sub">{of.length}</span>
            </div>
            <div className="upd-card">
              {of.map((u) => (
                <Note key={u.id} update={u} heading="h5" />
              ))}
            </div>
          </section>
        ) : null;
      })}
    </>
  );
}

/* A release's updates, by kind and then the latest first. */
const inRelease = (loaded: Loaded, release: Release) =>
  loaded.updates
    .filter((u) => u.release === release.id)
    .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

/* One update: its kind and time where nothing around it says them, then its words and whatever's attached. */
function Note({ update, heading: Heading, kind = false, time = false }: { update: Update; heading: "h3" | "h4" | "h5"; kind?: boolean; time?: boolean }) {
  const { config, text } = useUpdatesContext();
  const when = useDates();
  return (
    <article className="upd-note">
      {kind || time ? (
        <div className="upd-top">
          {kind ? (
            <span className="upd-kind" data-kind={update.kind}>
              <Icon name={update.kind} size={15} />
              {text[update.kind]}
            </span>
          ) : null}
          {time ? <When label={when.time(update.publishedAt)} full={when.full(update.publishedAt)} zone={when.zone(update.publishedAt)} /> : null}
        </div>
      ) : null}
      <Heading>{update.title}</Heading>
      {update.askedFor ? (
        <span className="upd-asked">
          <Icon name="asked" size={15} />
          {text.asked}
        </span>
      ) : null}
      {update.body ? (
        <div className="upd-words">
          <Words>{update.body}</Words>
        </div>
      ) : null}
      {update.files.length ? (
        <div className="upd-files" data-many={update.files.length > 1 || undefined}>
          {update.files.map((f) => {
            const address = objectAddress(config, f.objectId);
            return f.video ? (
              <video key={f.objectId} controls playsInline preload="metadata" aria-label={f.description} src={address} />
            ) : (
              <img key={f.objectId} src={address} alt={f.description} loading="lazy" />
            );
          })}
        </div>
      ) : null}
    </article>
  );
}

function KindIcon({ kind, named = false }: { kind: UpdateKind; named?: boolean }) {
  const { text } = useUpdatesContext();
  return (
    <span className="upd-kind-icon" data-kind={kind} {...(named ? { role: "img", "aria-label": text[kind] } : {})}>
      <Icon name={kind} size={15} />
    </span>
  );
}

/* A date or time, and all of it, with the reader's time zone, when it's pointed at. */
function When({ label, full, zone }: { label: string; full: string; zone?: string }) {
  const id = useId();
  return (
    <span className="upd-when" tabIndex={0} aria-describedby={id}>
      {label}
      <span role="tooltip" id={id} className="upd-tip">
        {full}
        {zone ? <span>{zone}</span> : null}
      </span>
    </span>
  );
}

function Message({ icon, title, more, children }: { icon: "news" | "warning"; title: string; more: string; children?: ReactNode }) {
  return (
    <div className="upd-message">
      <span className="upd-round">
        <Icon name={icon} size={24} />
      </span>
      <strong>{title}</strong>
      <span>{more}</span>
      {children}
    </div>
  );
}
