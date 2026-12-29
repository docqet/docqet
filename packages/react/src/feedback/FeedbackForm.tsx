import { useEffect, useId, useMemo, useState, type DragEvent, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { DEFAULT_TYPES, resolveType, themeStyle } from "./config";
import { Icon } from "./icons";
import { useFeedbackContext, type Place } from "./provider";
import { BusyError, MAX_FILES, MAX_FILE_BYTES, send } from "./send";

const size = (bytes: number) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);

/* What's been said so far, kept while the form is closed, so closing it loses nothing. */
type Draft = { type: number | null; words: string; summary: string; files: File[] };
const EMPTY: Draft = { type: null, words: "", summary: "", files: [] };

/* How sending it is going. Kept with the draft, so a form closed while it sends still says how that went when it's opened again. */
type Status = "writing" | "sending" | "failed" | "busy" | "sent";

/*
 * The form: one large box to say it in, with whatever pictures and documents
 * help, and, where the app asks, what type it is and a line to sum it up. It
 * floats over the app without blocking it, and on a phone it's a sheet along
 * the bottom. Nothing in it names Docqet.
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
  const { config, text, close } = useFeedbackContext();
  const [dragging, setDragging] = useState(false);
  const [refused, setRefused] = useState("");
  const id = useId();
  /* What had focus as it opened, which gets it back as it closes. */
  const [opener] = useState(() => document.activeElement);

  const types = useMemo(() => (config.types === false ? [] : (config.types ?? DEFAULT_TYPES).map(resolveType)), [config.types]);
  const picked = draft.type === null ? undefined : types[draft.type];
  const empty = !draft.words.trim() && !draft.files.length;
  const sending = status === "sending";
  const unsent = status === "failed" || status === "busy";
  const email = config.email ? text.email(<a href={`mailto:${config.email}`}>{config.email}</a>) : null;

  useEffect(
    () => () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    },
    [opener],
  );

  const add = (added: File[]) => {
    const large = added.find((f) => f.size > MAX_FILE_BYTES);
    const files = [...draft.files, ...added.filter((f) => f.size <= MAX_FILE_BYTES)];
    setRefused(large ? text.tooLarge(large.name) : files.length > MAX_FILES ? text.tooMany : "");
    setDraft({ ...draft, files: files.slice(0, MAX_FILES) });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (empty || sending) return;
    setStatus("sending");
    try {
      const { page, address, about, update } = place;
      await send(config, { type: picked?.as ?? null, words: draft.words, summary: draft.summary, page, address, about, update, files: draft.files });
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
        if (e.key === "Escape") close();
      }}
    >
      <div className="fbk-scrim" onClick={close} />
      <section className="fbk-panel" role="dialog" aria-labelledby={`${id}-title`}>
        <header className="fbk-head">
          {config.logo ? <span className="fbk-logo">{config.logo}</span> : null}
          <div className="fbk-names">
            {config.app ? <span className="fbk-app">{config.app}</span> : null}
            <h2 id={`${id}-title`}>{place.title ?? text.title}</h2>
          </div>
          <button type="button" className="fbk-quiet fbk-square" aria-label={text.close} onClick={close}>
            <Icon name="close" />
          </button>
        </header>

        {status === "sent" ? (
          <div className="fbk-sent">
            <div role="status">
              <span className="fbk-check">
                <Icon name="check" size={26} />
              </span>
              <strong>{text.sent}</strong>
              <span>
                {text.sentMore(config.app ?? "this")} {email}
              </span>
            </div>
            <div className="fbk-row">
              <button type="button" className="fbk-button fbk-line" autoFocus onClick={() => setStatus("writing")}>
                {text.again}
              </button>
              <button type="button" className="fbk-button fbk-main" onClick={close}>
                {text.close}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit}>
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
                {picked?.question ?? text.question}
              </label>
              <textarea
                autoFocus
                id={`${id}-words`}
                rows={4}
                maxLength={10000}
                placeholder={picked?.question ?? text.question}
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

            <div className="fbk-foot">
              <span className="fbk-where">
                <Icon name="place" size={16} />
                <span>{text.sentWith(place.page || place.address)}</span>
              </span>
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
