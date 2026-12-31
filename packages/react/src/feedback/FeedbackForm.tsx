import { useEffect, useId, useMemo, useRef, useState, type DragEvent, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { plan, type Agreed } from "./along";
import { DEFAULT_TYPES, resolveType, themeStyle } from "./config";
import { Icon } from "./icons";
import { useFeedbackContext, type Place } from "./provider";
import { BusyError, MAX_FILES, MAX_FILE_BYTES, send } from "./send";
import { WhatsSent } from "./WhatsSent";

const size = (bytes: number) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);

/* What's been said so far, kept while the form is closed, so closing it loses nothing. */
type Draft = { type: number | null; words: string; summary: string; files: File[] } & Agreed;
const EMPTY: Draft = { type: null, words: "", summary: "", files: [], contact: null, address: null, details: null };

/* How sending it is going. Kept with the draft, so a form closed while it sends still says how that went when it's opened again. */
type Status = "writing" | "sending" | "failed" | "busy" | "sent";

/*
 * The form: one large box to say it in, with whatever pictures and documents
 * help, and, where the app asks, what type it is, a line to sum it up, and
 * whether their email and an error's details can go too. It floats
 * over the app without blocking it, and on a phone it's a sheet along the
 * bottom. Nothing in it names Docqet.
 * docqet:implements capability:give-feedback rule:users-never-know-of-docqet
 */
export function FeedbackForm({ overCorner }: { overCorner: boolean }) {
  const { place } = useFeedbackContext();
  const [draft, setDraft] = useState(EMPTY);
  const [status, setStatus] = useState<Status>("writing");
  useEffect(() => {
    if (!place) setStatus((now) => (now === "sent" ? "writing" : now));
  }, [place]);
  if (!place) return null;
  return createPortal(<Panel place={place} draft={draft} setDraft={setDraft} status={status} setStatus={setStatus} overCorner={overCorner} />, document.body);
}

function Panel({
  place,
  draft,
  setDraft,
  status,
  setStatus,
  overCorner,
}: {
  place: Place;
  draft: Draft;
  setDraft: (draft: Draft) => void;
  status: Status;
  setStatus: (status: Status) => void;
  overCorner: boolean;
}) {
  const { config, text, close, again } = useFeedbackContext();
  const [dragging, setDragging] = useState(false);
  const [refused, setRefused] = useState("");
  const [looking, setLooking] = useState(false);
  const [badEmail, setBadEmail] = useState(false);
  /* The address they agreed to be emailed at, for the thanks. */
  const [writeTo, setWriteTo] = useState<string>();
  const emailField = useRef<HTMLInputElement>(null);
  /* Where focus goes back to once they've looked at what's sent. */
  const seeSent = useRef<HTMLButtonElement>(null);
  const looked = useRef(false);
  const id = useId();
  /* What had focus as it opened, which gets it back as it closes. */
  const [opener] = useState(() => document.activeElement);

  const types = useMemo(() => (config.types === false || place.broke ? [] : (config.types ?? DEFAULT_TYPES).map(resolveType)), [config.types, place.broke]);
  const picked = draft.type === null ? undefined : types[draft.type];
  const planned = plan(config, place, picked?.as ?? null, draft);
  const { type, contact, details, along } = planned;
  const always = {
    email: contact.way === "always" ? contact.address : undefined,
    details: details.way === "always" ? (place.broke ? ("error" as const) : ("technical" as const)) : undefined,
  };
  /* What broke says enough by itself, as long as it's going. */
  const empty = !draft.words.trim() && !draft.files.length && !(place.broke && along.error);
  const question = place.broke ? text.brokeQuestion : (picked?.question ?? text.question);
  const sending = status === "sending";
  const unsent = status === "failed" || status === "busy";
  const email = config.email ? text.email(<a href={`mailto:${config.email}`}>{config.email}</a>) : null;

  useEffect(
    () => () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    },
    [opener],
  );
  useEffect(() => {
    if (!looking && looked.current) seeSent.current?.focus();
    looked.current = looking;
  }, [looking]);

  const add = (added: File[]) => {
    const large = added.find((f) => f.size > MAX_FILE_BYTES);
    const files = [...draft.files, ...added.filter((f) => f.size <= MAX_FILE_BYTES)];
    setRefused(large ? text.tooLarge(large.name) : files.length > MAX_FILES ? text.tooMany : "");
    setDraft({ ...draft, files: files.slice(0, MAX_FILES) });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (empty || sending) return;
    if (contact.ticked && !contact.valid) {
      setBadEmail(true);
      emailField.current?.focus();
      return;
    }
    setStatus("sending");
    try {
      await send(config, { type, words: draft.words, summary: draft.summary, files: draft.files }, along);
      setWriteTo(along.canBeEmailed ? along.email : undefined);
      setDraft(EMPTY);
      setStatus("sent");
    } catch (error) {
      /* Why is for whoever builds the app: the person giving feedback can only try again. */
      console.error("Feedback didn’t send:", error);
      setStatus(error instanceof BusyError ? "busy" : "failed");
    }
  };

  const dropping = {
    onDragOver: (e: DragEvent) => {
      if (sending || !e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
    },
    onDrop: (e: DragEvent) => {
      if (sending || !e.dataTransfer.files.length) return;
      e.preventDefault();
      setDragging(false);
      add([...e.dataTransfer.files]);
    },
  };

  return (
    <div
      className="fbk fbk-layer"
      data-scheme={config.colorScheme ?? "light"}
      data-over-corner={overCorner || undefined}
      style={themeStyle(config.theme)}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        if (looking) setLooking(false);
        else close();
      }}
    >
      <div className="fbk-scrim" onClick={close} />
      <section className="fbk-panel" role="dialog" aria-labelledby={`${id}-title`}>
        <header className="fbk-head" data-over={looking || undefined}>
          {looking ? (
            <button type="button" className="fbk-quiet fbk-square fbk-back" aria-label={text.back} autoFocus onClick={() => setLooking(false)}>
              <Icon name="back" />
            </button>
          ) : config.logo ? (
            <span className="fbk-logo">{config.logo}</span>
          ) : null}
          <div className="fbk-names">
            {config.app && !looking ? <span className="fbk-app">{config.app}</span> : null}
            <h2 id={`${id}-title`}>{looking ? text.whatsSent : (place.title ?? (place.broke ? text.brokeTitle : text.title))}</h2>
          </div>
          <button type="button" className="fbk-quiet fbk-square" aria-label={text.close} onClick={close}>
            <Icon name="close" />
          </button>
        </header>

        {looking ? (
          <WhatsSent plan={planned} app={config.app} text={text} />
        ) : status === "sent" ? (
          <div className="fbk-sent">
            <div role="status">
              <span className="fbk-check">
                <Icon name="check" size={26} />
              </span>
              <strong>{text.sent}</strong>
              <span>
                {text.sentMore(config.app ?? "this", writeTo)} {email}
              </span>
            </div>
            <div className="fbk-row">
              <button
                type="button"
                className="fbk-button fbk-line"
                autoFocus
                onClick={() => {
                  again();
                  setStatus("writing");
                }}
              >
                {text.again}
              </button>
              <button type="button" className="fbk-button fbk-main" onClick={close}>
                {text.close}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            {types.length ? (
              <div role="group" aria-label={text.types} className="fbk-types">
                {types.map((t, i) => (
                  <button
                    key={i}
                    type="button"
                    className="fbk-type"
                    style={t.style}
                    aria-pressed={draft.type === i}
                    aria-describedby={`${id}-type-${i}`}
                    disabled={sending}
                    onClick={() => setDraft({ ...draft, type: draft.type === i ? null : i })}
                  >
                    {t.icon}
                    {t.name}
                    <span id={`${id}-type-${i}`} className="fbk-tip" aria-hidden="true">
                      {t.description}
                    </span>
                  </button>
                ))}
              </div>
            ) : null}

            {config.summary ? (
              <label className="fbk-summary">
                {text.summary}
                <input value={draft.summary} maxLength={120} disabled={sending} onChange={(e) => setDraft({ ...draft, summary: e.target.value })} />
              </label>
            ) : null}

            <div className="fbk-field" {...dropping}>
              <div aria-live="polite">
                {picked ? (
                  <div className="fbk-picked" style={picked.style}>
                    {picked.icon}
                    {picked.description}
                  </div>
                ) : null}
              </div>
              <label className="fbk-hidden" htmlFor={`${id}-words`}>
                {question}
              </label>
              <textarea
                autoFocus
                id={`${id}-words`}
                rows={4}
                maxLength={10000}
                placeholder={question}
                value={draft.words}
                disabled={sending}
                onChange={(e) => setDraft({ ...draft, words: e.target.value })}
              />
              {draft.files.length ? (
                <ul aria-label={text.attached}>
                  {draft.files.map((file, i) => (
                    <li key={`${i}:${file.name}`}>
                      <Thumb file={file} />
                      <span className="fbk-file">
                        <span>{file.name}</span>
                        <span>{size(file.size)}</span>
                      </span>
                      <button
                        type="button"
                        className="fbk-quiet fbk-square"
                        aria-label={text.remove(file.name)}
                        disabled={sending}
                        onClick={() => setDraft({ ...draft, files: draft.files.filter((_, n) => n !== i) })}
                      >
                        <Icon name="close" size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="fbk-tools">
                <label className="fbk-quiet fbk-attach">
                  <Icon name="attach" />
                  {text.attach}
                  <input
                    type="file"
                    multiple
                    disabled={sending}
                    onChange={(e) => {
                      add([...(e.target.files ?? [])]);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              {dragging ? (
                <div className="fbk-drop">
                  <Icon name="drop" size={28} />
                  <strong>{text.drop}</strong>
                  <span>{text.dropHint}</span>
                </div>
              ) : null}
            </div>

            {refused || unsent ? (
              <p role="alert" className="fbk-alert">
                <Icon name="warning" />
                <span>
                  {status === "busy" ? text.busy : status === "failed" ? text.failed : refused} {unsent ? email : null}
                </span>
              </p>
            ) : null}

            {contact.way === "ask" || details.way === "ask" ? (
              <div className="fbk-asks">
                {details.way === "ask" ? (
                  <label className="fbk-tick">
                    <input type="checkbox" checked={details.ticked} disabled={sending} onChange={(e) => setDraft({ ...draft, details: e.target.checked })} />
                    {place.broke ? text.sendError : text.sendTechnical}
                  </label>
                ) : null}
                {contact.way === "ask" ? (
                  <label className="fbk-tick">
                    <input
                      type="checkbox"
                      checked={contact.ticked}
                      disabled={sending}
                      onChange={(e) => {
                        setBadEmail(false);
                        setDraft({ ...draft, contact: e.target.checked });
                      }}
                    />
                    {text.canEmail}
                  </label>
                ) : null}
                {contact.ticked ? (
                  <div className="fbk-address">
                    <input
                      ref={emailField}
                      type="email"
                      autoComplete="email"
                      aria-label={text.yourEmail}
                      placeholder={text.yourEmail}
                      aria-invalid={badEmail || undefined}
                      aria-describedby={badEmail ? `${id}-bad-email` : undefined}
                      value={draft.address ?? contact.address}
                      disabled={sending}
                      onChange={(e) => {
                        setBadEmail(false);
                        setDraft({ ...draft, address: e.target.value });
                      }}
                    />
                    {badEmail ? (
                      <p role="alert" id={`${id}-bad-email`}>
                        {text.badEmail}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="fbk-foot">
              <div className="fbk-with">
                {always.email || always.details ? <span>{text.alsoSend(always)}</span> : null}
                <button type="button" ref={seeSent} className="fbk-link fbk-see" onClick={() => setLooking(true)}>
                  {text.seeSent}
                </button>
              </div>
              <button type="submit" className="fbk-button fbk-main" disabled={empty || sending}>
                {sending ? text.sending : unsent ? text.retry : text.send}
              </button>
            </div>

            {/* When it didn't send, the alert says it instead. */}
            {email && !unsent ? <p className="fbk-email">{email}</p> : null}
          </form>
        )}
      </section>
    </div>
  );
}

/* A picture, small, or a document's icon. */
function Thumb({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file.type.startsWith("image/")) return;
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);
  return url ? (
    <img className="fbk-thumb" src={url} alt="" />
  ) : (
    <span className="fbk-thumb">
      <Icon name="file" size={20} />
    </span>
  );
}
