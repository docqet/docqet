import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Plan } from "./along";
import type { FeedbackText } from "./config";

/* How much of each part shows until it's opened. */
const ROWS = 8;
const LINES = 3;

/*
 * Everything that goes along with what the user writes and attaches, which
 * they have in front of them already. Long parts start folded.
 * docqet:implements rule:what-goes-with-feedback-can-be-seen
 */
export function WhatsSent({ plan, app, text }: { plan: Plan; app?: string; text: FeedbackText }) {
  const { along, contact, details, broke } = plan;
  const rows: [string, string][] = [
    [text.nameEmail, contact.way === "off" ? "" : (along.email ?? text.emailNotSent)],
    [text.nameApp, app ?? ""],
    [text.namePage, along.page],
    [text.nameAddress, along.address],
    [text.nameAbout, along.about.join(", ")],
    [text.nameUpdate, along.update],
    [text.nameUser, along.user],
    ...along.metadata.map(({ name, value }): [string, string] => [name, value]),
  ];
  const error = details.of;
  return (
    <div className="fbk-parts">
      <section>
        <p>{text.along}</p>
        <Rows rows={rows.filter(([, value]) => value)} text={text} />
      </section>
      {error ? (
        <section>
          <h3>{broke ? text.errorDetails : text.technicalDetails}</h3>
          {along.error ? null : <p className="fbk-muted">{text.notSentUnless(broke ? text.sendError : text.sendTechnical)}</p>}
          <dl>
            {broke ? <Row name={text.nameError} value={error.message} /> : null}
            <Row name={text.nameBrowser} value={error.browser} />
          </dl>
          <Lines title={text.stack} lines={error.stack.split("\n").filter(Boolean)} all={text.showAllLines} less={text.showLess} />
          <Lines title={text.messages} lines={error.messages.map((m) => `${m.level}  ${m.text}`).reverse()} all={text.showAllMessages} less={text.showLess} />
          <p className="fbk-muted">{text.cleaned}</p>
        </section>
      ) : null}
    </div>
  );
}

const Row = ({ name, value }: { name: string; value: ReactNode }) => (
  <div>
    <dt>{name}</dt>
    <dd>{value}</dd>
  </div>
);

function Rows({ rows, text }: { rows: [string, string][]; text: FeedbackText }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const list = useRef<HTMLDListElement>(null);
  /* Whether a value is cut short can only be told once it's laid out. */
  useLayoutEffect(() => {
    if (!open) setLong([...(list.current?.querySelectorAll("dd") ?? [])].some((d) => d.scrollHeight > d.clientHeight + 1));
  }, [open, rows]);
  return (
    <>
      <dl ref={list} data-folded={!open || undefined}>
        {(open ? rows : rows.slice(0, ROWS)).map(([name, value], i) => (
          <Row key={i} name={name} value={value} />
        ))}
      </dl>
      {rows.length > ROWS || long ? (
        <button type="button" className="fbk-link" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? text.showLess : text.showAll(rows.length)}
        </button>
      ) : null}
    </>
  );
}

function Lines({ title, lines, all, less }: { title: string; lines: string[]; all: (n: number) => string; less: string }) {
  const [open, setOpen] = useState(false);
  if (!lines.length) return null;
  return (
    <div>
      <h4>{title}</h4>
      <ul className="fbk-code">
        {(open ? lines : lines.slice(0, LINES)).map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
      {lines.length > LINES ? (
        <button type="button" className="fbk-link" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? less : all(lines.length)}
        </button>
      ) : null}
    </div>
  );
}
