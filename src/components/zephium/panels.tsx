import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  Lock,
  Moon,
  Plus,
  Search,
  Shield,
  Sparkles,
  Sun,
  Timer,
  X,
} from "lucide-react";
import { askZephium, planWork } from "@/lib/zephium/ai.functions";
import {
  dueLabel,
  greeting,
  isSameDay,
  uid,
  type Snap,
  type TaskStatus,
  type WorkRun,
} from "@/lib/zephium/model";
import { currentSnap, extensionOn, useZeph } from "@/lib/zephium/store";

const STATUSES: TaskStatus[] = ["todo", "doing", "blocked", "done"];
const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "To do",
  doing: "In progress",
  blocked: "Blocked",
  done: "Done",
};

function Sheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-paper text-ink sheet-in">
      <header className="flex items-center gap-2 px-3 pt-3">
        <button type="button" aria-label="Close" onClick={onClose} className="press grid size-11 place-items-center rounded-full">
          <X className="size-5" />
        </button>
        <h2 className="font-display text-2xl">{title}</h2>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8">{children}</div>
    </div>
  );
}

export function TabSwitcher() {
  const tabs = useZeph((s) => s.tabs);
  const profileId = useZeph((s) => s.profileId);
  const privateOn = useZeph((s) => s.privateOn);
  const spaceId = useZeph((s) => s.spaceId);
  const visible = tabs.filter((t) => t.profileId === profileId && t.private === privateOn && t.spaceId === spaceId);
  const activeId = useZeph((s) => s.activeId);
  const setActive = useZeph((s) => s.setActive);
  const closeTab = useZeph((s) => s.closeTab);
  const newTab = useZeph((s) => s.newTab);
  const togglePin = useZeph((s) => s.togglePin);
  const setOverlay = useZeph((s) => s.setOverlay);
  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-ink text-paper sheet-in">
      <header className="flex items-center justify-between px-4 pt-4">
        <p className="text-sm text-paper/70">{privateOn ? "Private tabs" : "Open tabs"}</p>
        <button type="button" onClick={() => setOverlay(null)} className="press text-sm text-paper/80">
          Done
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {visible.map((tab) => {
          const snap = tab.entries[tab.index];
          const on = tab.id === activeId;
          return (
            <article key={tab.id} className={`card-in rounded-3xl p-4 ${on ? "bg-paper text-ink" : "bg-paper/12 text-paper"}`}>
              <button type="button" onClick={() => setActive(tab.id)} className="block w-full text-left">
                <p className="text-xs uppercase tracking-wide opacity-60">{snap?.host || "Zephium"}</p>
                <h3 className="mt-1 font-display text-2xl leading-tight">{snap?.title || "Tab"}</h3>
                {tab.sleeping ? <p className="mt-2 text-sm opacity-70">Asleep. It will wake when you return.</p> : null}
              </button>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => togglePin(tab.id)} className="press rounded-full bg-ink/10 px-3 py-2 text-sm">
                  {tab.pinned ? "Unpin" : "Pin"}
                </button>
                <button type="button" onClick={() => closeTab(tab.id)} className="press rounded-full bg-ink/10 px-3 py-2 text-sm">
                  Close
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <div className="p-4">
        <button type="button" onClick={() => newTab()} className="press flex h-12 w-full items-center justify-center gap-2 rounded-full bg-paper text-ink">
          <Plus className="size-5" />
          New tab
        </button>
      </div>
    </div>
  );
}

export function AskSheet() {
  const ask = useZeph((s) => s.ask);
  const pushAsk = useZeph((s) => s.pushAsk);
  const clearAsk = useZeph((s) => s.clearAsk);
  const setOverlay = useZeph((s) => s.setOverlay);
  const setMode = useZeph((s) => s.setMode);
  const settings = useZeph((s) => s.settings);
  const snap = useZeph(currentSnap);
  const setCards = useZeph((s) => s.setCards);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setText("");
    pushAsk({ id: uid(), role: "user", text: q });
    if (!settings.ai) {
      pushAsk({ id: uid(), role: "zephium", text: "AI is off. Turn it on in Settings if you want Ask to read the page." });
      return;
    }
    setBusy(true);
    const res = await askZephium({
      data: {
        question: q,
        title: snap.title,
        page: snap.paragraphs.join("\n\n"),
        effort: settings.effort,
      },
    });
    pushAsk({ id: uid(), role: "zephium", text: res.ok ? res.text : res.error });
    setBusy(false);
    if (/card/i.test(q)) setCards(true);
  }

  return (
    <Sheet title="Ask" onClose={() => setOverlay(null)}>
      <p className="text-sm text-ink/60">Reading {snap.title}. Nothing is sent until you ask.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {["What is worth reading?", "Summarize this page", "Restyle as calm cards"].map((prompt) => (
          <button key={prompt} type="button" onClick={() => void send(prompt)} className="press rounded-full bg-mist px-3 py-2 text-sm">
            {prompt}
          </button>
        ))}
      </div>
      <div className="mt-4 space-y-3">
        {ask.map((message) => (
          <p key={message.id} className={`rounded-2xl px-3 py-2 text-sm leading-relaxed ${message.role === "user" ? "bg-sea text-paper" : "bg-mist"}`}>
            {message.text}
          </p>
        ))}
        {busy ? <p className="text-sm text-ink/60">Reading…</p> : null}
      </div>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ask about this page"
          className="h-12 min-w-0 flex-1 rounded-full bg-mist px-4 outline-none"
        />
        <button type="submit" className="press grid size-12 place-items-center rounded-full bg-sea text-paper" aria-label="Send">
          <Sparkles className="size-5" />
        </button>
      </form>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={clearAsk} className="press rounded-full px-3 py-2 text-sm text-ink/70">
          Clear
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("work");
            setOverlay(null);
          }}
          className="press rounded-full bg-mist px-3 py-2 text-sm"
        >
          Continue in Work
        </button>
      </div>
    </Sheet>
  );
}

export function TaskSheet() {
  const tasks = useZeph((s) => s.tasks);
  const profileId = useZeph((s) => s.profileId);
  const mine = tasks.filter((t) => t.profileId === profileId);
  const addTask = useZeph((s) => s.addTask);
  const setTaskStatus = useZeph((s) => s.setTaskStatus);
  const toggleSubtask = useZeph((s) => s.toggleSubtask);
  const removeTask = useZeph((s) => s.removeTask);
  const setOverlay = useZeph((s) => s.setOverlay);
  const [text, setText] = useState("");
  const [view, setView] = useState<"today" | "upcoming" | "board">("today");
  const now = Date.now();
  const today = mine.filter((t) => t.due != null && isSameDay(t.due, now) && t.status !== "done");
  const upcoming = mine.filter((t) => t.status !== "done" && (t.due == null || t.due >= now));

  return (
    <Sheet title="Tasks" onClose={() => setOverlay(null)}>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          addTask(text);
          setText("");
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Call Anna tomorrow at 3"
          className="h-12 min-w-0 flex-1 rounded-full bg-mist px-4 outline-none"
        />
        <button type="submit" className="press h-12 rounded-full bg-sea px-4 text-paper">
          Add
        </button>
      </form>
      <div className="mt-3 flex gap-2">
        {(["today", "upcoming", "board"] as const).map((key) => (
          <button key={key} type="button" onClick={() => setView(key)} className={`press rounded-full px-3 py-2 text-sm ${view === key ? "bg-ink text-paper" : "bg-mist"}`}>
            {key === "today" ? "Today" : key === "upcoming" ? "Upcoming" : "Board"}
          </button>
        ))}
      </div>
      {view === "board" ? (
        <div className="mt-4 grid gap-3">
          {STATUSES.map((status) => (
            <section key={status}>
              <h3 className="text-xs uppercase tracking-wide text-ink/50">{STATUS_LABEL[status]}</h3>
              <div className="mt-2 space-y-2">
                {mine
                  .filter((t) => t.status === status)
                  .map((task) => (
                    <TaskRow key={task.id} taskId={task.id} />
                  ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {(view === "today" ? today : upcoming).map((task) => (
            <li key={task.id} className="rounded-2xl bg-mist p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="leading-snug">{task.title}</p>
                  <p className="mt-1 text-xs text-ink/60">
                    {dueLabel(task.due)}
                    {task.agent ? " · Created by an agent" : ""}
                    {task.priority === "high" ? " · High" : ""}
                  </p>
                </div>
                <button type="button" aria-label="Mark done" onClick={() => setTaskStatus(task.id, task.status === "done" ? "todo" : "done")} className="press grid size-11 place-items-center rounded-full bg-paper">
                  <Check className="size-5" />
                </button>
              </div>
              {task.subtasks.length ? (
                <ul className="mt-2 space-y-1">
                  {task.subtasks.map((sub) => (
                    <li key={sub.id}>
                      <button type="button" onClick={() => toggleSubtask(task.id, sub.id)} className={`text-sm ${sub.done ? "text-ink/40 line-through" : ""}`}>
                        {sub.done ? "Done" : "Open"} · {sub.title}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="mt-2 flex gap-2">
                {STATUSES.filter((s) => s !== task.status).slice(0, 2).map((status) => (
                  <button key={status} type="button" onClick={() => setTaskStatus(task.id, status)} className="text-xs text-ink/60">
                    {STATUS_LABEL[status]}
                  </button>
                ))}
                <button type="button" onClick={() => removeTask(task.id)} className="text-xs text-clay">
                  Delete
                </button>
              </div>
            </li>
          ))}
          {(view === "today" ? today : upcoming).length === 0 ? <li className="text-sm text-ink/60">Nothing waiting. Write one the way you would say it.</li> : null}
        </ul>
      )}
    </Sheet>
  );
}

function TaskRow({ taskId }: { taskId: string }) {
  const task = useZeph((s) => s.tasks.find((t) => t.id === taskId));
  const setTaskStatus = useZeph((s) => s.setTaskStatus);
  if (!task) return null;
  const next = STATUSES[(STATUSES.indexOf(task.status) + 1) % STATUSES.length]!;
  return (
    <button type="button" onClick={() => setTaskStatus(task.id, next)} className="press block w-full rounded-2xl bg-mist px-3 py-3 text-left">
      <span className="block">{task.title}</span>
      <span className="text-xs text-ink/50">Tap to move · {dueLabel(task.due)}</span>
    </button>
  );
}

export function NoteSheet() {
  const allNotes = useZeph((s) => s.notes);
  const profileId = useZeph((s) => s.profileId);
  const notes = allNotes.filter((n) => n.profileId === profileId);
  const openNote = useZeph((s) => s.openNote);
  const addNote = useZeph((s) => s.addNote);
  const setOverlay = useZeph((s) => s.setOverlay);
  const snap = useZeph(currentSnap);
  return (
    <Sheet title="Notes" onClose={() => setOverlay(null)}>
      <div className="flex gap-2">
        <button type="button" onClick={() => addNote()} className="press rounded-full bg-sea px-4 py-2 text-sm text-paper">
          New note
        </button>
        <button
          type="button"
          onClick={() => addNote(snap.title, snap.paragraphs.slice(0, 3).join("\n\n"))}
          className="press rounded-full bg-mist px-4 py-2 text-sm"
        >
          From this page
        </button>
      </div>
      <ul className="mt-4 space-y-2">
        {notes
          .slice()
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
          .map((note) => (
            <li key={note.id}>
              <button type="button" onClick={() => openNote(note.id)} className="press block w-full rounded-2xl bg-mist px-3 py-3 text-left">
                <span className="block font-medium">{note.title}</span>
                <span className="line-clamp-2 text-sm text-ink/60">{note.body || "Empty"}</span>
              </button>
            </li>
          ))}
        {notes.length === 0 ? <li className="text-sm text-ink/60">Notes stay on this phone, beside the page.</li> : null}
      </ul>
    </Sheet>
  );
}

export function NoteEditor() {
  const id = useZeph((s) => s.openNoteId);
  const note = useZeph((s) => s.notes.find((n) => n.id === id));
  const patchNote = useZeph((s) => s.patchNote);
  const removeNote = useZeph((s) => s.removeNote);
  const openNote = useZeph((s) => s.openNote);
  const grammar = useZeph((s) => extensionOn(s.extensions, "grammar"));
  if (!note) return null;
  return (
    <Sheet title="Note" onClose={() => openNote(null)}>
      <input
        value={note.title}
        onChange={(e) => patchNote(note.id, { title: e.target.value })}
        className="w-full bg-transparent font-display text-3xl outline-none"
      />
      <textarea
        value={note.body}
        onChange={(e) => patchNote(note.id, { body: e.target.value })}
        rows={12}
        className="mt-3 w-full resize-none rounded-2xl bg-mist p-3 leading-relaxed outline-none"
      />
      {grammar && note.body.length > 280 ? <p className="mt-2 text-sm text-ink/60">Writing hint: this is getting long. A shorter note is easier to find later.</p> : null}
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => patchNote(note.id, { pinned: !note.pinned })} className="press rounded-full bg-mist px-4 py-2 text-sm">
          {note.pinned ? "Unpin" : "Pin"}
        </button>
        <button type="button" onClick={() => removeNote(note.id)} className="press rounded-full px-4 py-2 text-sm text-clay">
          Delete
        </button>
      </div>
    </Sheet>
  );
}

export function TimeSheet() {
  const seconds = useZeph((s) => s.seconds);
  const focusedSeconds = useZeph((s) => s.focusedSeconds);
  const focusUntil = useZeph((s) => s.focusUntil);
  const startFocus = useZeph((s) => s.startFocus);
  const endFocus = useZeph((s) => s.endFocus);
  const settings = useZeph((s) => s.settings);
  const patchSettings = useZeph((s) => s.patchSettings);
  const setOverlay = useZeph((s) => s.setOverlay);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const rows = Object.entries(seconds).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((sum, [, n]) => sum + n, 0);
  const left = focusUntil ? Math.max(0, focusUntil - now) : 0;
  return (
    <Sheet title="Time" onClose={() => setOverlay(null)}>
      <p className="font-display text-4xl">{formatMinutes(total)}</p>
      <p className="text-sm text-ink/60">On the web today, on this phone. Private tabs are not counted.</p>
      <div className="mt-4 space-y-2">
        {rows.length === 0 ? <p className="text-sm text-ink/60">Time starts when you stay with a page.</p> : null}
        {rows.map(([host, secs]) => (
          <div key={host}>
            <div className="flex justify-between text-sm">
              <span>{host}</span>
              <span className="text-ink/60">{formatMinutes(secs)}</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-mist">
              <div className="h-2 rounded-full bg-sea" style={{ width: `${Math.max(8, Math.round((secs / Math.max(total, 1)) * 100))}%` }} />
            </div>
          </div>
        ))}
      </div>
      <section className="mt-6 rounded-3xl bg-mist p-4">
        <div className="flex items-center gap-2">
          <Timer className="size-5" />
          <h3 className="font-medium">Focus</h3>
        </div>
        {left > 0 ? (
          <>
            <p className="mt-2 font-display text-3xl">{formatClockLeft(left)}</p>
            <p className="text-sm text-ink/60">{settings.focusHosts.join(", ")} stay shut.</p>
            <button type="button" onClick={() => endFocus()} className="press mt-3 rounded-full bg-ink px-4 py-2 text-sm text-paper">
              End focus
            </button>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-ink/70">Focused {formatMinutes(focusedSeconds)} toward a {settings.focusMinutes} minute round.</p>
            <label className="mt-3 block text-sm">
              Round length
              <input
                type="range"
                min={15}
                max={50}
                step={5}
                value={settings.focusMinutes}
                onChange={(e) => patchSettings({ focusMinutes: Number(e.target.value) })}
                className="mt-1 w-full"
              />
            </label>
            <button type="button" onClick={() => startFocus()} className="press mt-3 rounded-full bg-sea px-4 py-2 text-sm text-paper">
              Start focus
            </button>
          </>
        )}
      </section>
    </Sheet>
  );
}

function formatMinutes(seconds: number): string {
  const m = Math.round(seconds / 60);
  if (m < 1) return seconds ? "<1 min" : "0 min";
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

function formatClockLeft(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function KeptSheet() {
  const kept = useZeph((s) => s.kept);
  const profileId = useZeph((s) => s.profileId);
  const mine = kept.filter((k) => k.profileId === profileId);
  const removeKept = useZeph((s) => s.removeKept);
  const go = useZeph((s) => s.go);
  const setOverlay = useZeph((s) => s.setOverlay);
  return (
    <Sheet title="Kept" onClose={() => setOverlay(null)}>
      <p className="text-sm text-ink/60">Pages saved on this phone, so you can read them without the network.</p>
      <ul className="mt-4 space-y-2">
        {mine.map((item) => (
          <li key={item.id} className="rounded-2xl bg-mist p-3">
            <button
              type="button"
              className="block text-left"
              onClick={() => {
                const snap: Snap = {
                  kind: "page",
                  url: item.url,
                  title: item.title,
                  host: item.host,
                  paragraphs: item.paragraphs,
                  links: [],
                  results: [],
                  blocked: 0,
                };
                go(snap);
                setOverlay(null);
              }}
            >
              <span className="block font-medium">{item.title}</span>
              <span className="text-xs text-ink/50">{item.host}</span>
            </button>
            <button type="button" onClick={() => removeKept(item.id)} className="mt-2 text-xs text-clay">
              Remove
            </button>
          </li>
        ))}
        {mine.length === 0 ? <li className="text-sm text-ink/60">Nothing kept yet. Use the bookmark on a page.</li> : null}
      </ul>
    </Sheet>
  );
}

export function SpacesSheet() {
  const spaces = useZeph((s) => s.spaces);
  const profileId = useZeph((s) => s.profileId);
  const mine = spaces.filter((sp) => sp.profileId === profileId);
  const spaceId = useZeph((s) => s.spaceId);
  const setSpace = useZeph((s) => s.setSpace);
  const addSpace = useZeph((s) => s.addSpace);
  const setOverlay = useZeph((s) => s.setOverlay);
  const [name, setName] = useState("");
  return (
    <Sheet title="Spaces" onClose={() => setOverlay(null)}>
      <ul className="space-y-2">
        {mine.map((space) => (
          <li key={space.id}>
            <button type="button" onClick={() => setSpace(space.id)} className={`press flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left ${space.id === spaceId ? "bg-ink text-paper" : "bg-mist"}`}>
              <span className="grid size-10 place-items-center rounded-full bg-paper/20 font-display">{space.mark}</span>
              {space.name}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          addSpace(name);
          setName("");
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New space" className="h-12 min-w-0 flex-1 rounded-full bg-mist px-4 outline-none" />
        <button type="submit" className="press h-12 rounded-full bg-sea px-4 text-paper">
          Add
        </button>
      </form>
    </Sheet>
  );
}

export function Shade() {
  const settings = useZeph((s) => s.settings);
  const patchSettings = useZeph((s) => s.patchSettings);
  const togglePrivate = useZeph((s) => s.togglePrivate);
  const privateOn = useZeph((s) => s.privateOn);
  const startFocus = useZeph((s) => s.startFocus);
  const endFocus = useZeph((s) => s.endFocus);
  const focusUntil = useZeph((s) => s.focusUntil);
  const setOverlay = useZeph((s) => s.setOverlay);
  const blocked = useZeph((s) => s.blockedToday);
  const night = settings.theme === "night";
  return (
    <div className="absolute inset-x-0 top-0 z-40 rounded-b-3xl bg-ink p-4 text-paper sheet-in">
      <div className="flex items-center justify-between">
        <p className="text-sm text-paper/70">Quick settings</p>
        <button type="button" aria-label="Close settings shade" onClick={() => setOverlay(null)} className="press grid size-11 place-items-center">
          <X className="size-5" />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <ShadeButton label={settings.blocker ? "Blocker on" : "Blocker off"} icon={<Shield className="size-5" />} onClick={() => patchSettings({ blocker: !settings.blocker })} hot={settings.blocker} />
        <ShadeButton label={privateOn ? "Private" : "Private off"} icon={<Lock className="size-5" />} onClick={() => togglePrivate()} hot={privateOn} />
        <ShadeButton label={night ? "Night sky" : "Day sky"} icon={night ? <Moon className="size-5" /> : <Sun className="size-5" />} onClick={() => patchSettings({ theme: night ? "day" : "night" })} hot={night} />
        <ShadeButton
          label={focusUntil ? "End focus" : "Start focus"}
          icon={<Timer className="size-5" />}
          onClick={() => (focusUntil ? endFocus() : startFocus())}
          hot={Boolean(focusUntil)}
        />
      </div>
      <p className="mt-3 text-sm text-paper/70">{blocked} ads and trackers stopped today</p>
      <button type="button" onClick={() => setOverlay("settings")} className="press mt-2 text-sm text-paper/80">
        All settings
      </button>
    </div>
  );
}

function ShadeButton({ label, icon, onClick, hot }: { label: string; icon: ReactNode; onClick: () => void; hot: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`press flex h-16 items-center gap-2 rounded-2xl px-3 text-left text-sm ${hot ? "bg-sea text-paper" : "bg-paper/10"}`}>
      {icon}
      {label}
    </button>
  );
}

export function Launcher({ onOpen }: { onOpen: (query: string) => void }) {
  const setOverlay = useZeph((s) => s.setOverlay);
  const tabs = useZeph((s) => s.tabs);
  const profileId = useZeph((s) => s.profileId);
  const privateOn = useZeph((s) => s.privateOn);
  const spaceId = useZeph((s) => s.spaceId);
  const history = useZeph((s) => s.history);
  const notes = useZeph((s) => s.notes);
  const visibleTabs = tabs.filter((t) => t.profileId === profileId && t.private === privateOn && t.spaceId === spaceId);
  const recent = history.filter((h) => h.profileId === profileId).slice(0, 6);
  const myNotes = notes.filter((n) => n.profileId === profileId);
  const addTask = useZeph((s) => s.addTask);
  const openNote = useZeph((s) => s.openNote);
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const tabHits = visibleTabs.filter((t) => (t.entries[t.index]?.title || "").toLowerCase().includes(query));
  const noteHits = myNotes.filter((n) => n.title.toLowerCase().includes(query) || n.body.toLowerCase().includes(query));
  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-paper/95 text-ink sheet-in">
      <form
        className="flex items-center gap-2 px-3 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) onOpen(q.trim());
        }}
      >
        <Search className="size-5 text-ink/50" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tabs, notes, or the web" className="h-12 min-w-0 flex-1 bg-transparent outline-none" />
        <button type="button" aria-label="Close launcher" onClick={() => setOverlay(null)} className="press grid size-11 place-items-center">
          <X className="size-5" />
        </button>
      </form>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        {!q ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setOverlay("tasks")} className="press rounded-full bg-mist px-3 py-2 text-sm">Tasks</button>
            <button type="button" onClick={() => setOverlay("notes")} className="press rounded-full bg-mist px-3 py-2 text-sm">Notes</button>
            <button type="button" onClick={() => setOverlay("kept")} className="press rounded-full bg-mist px-3 py-2 text-sm">Kept</button>
            <button type="button" onClick={() => onOpen("news.ycombinator.com")} className="press rounded-full bg-mist px-3 py-2 text-sm">Hacker News</button>
          </div>
        ) : null}
        <ul className="mt-3 space-y-2">
          {tabHits.map((tab) => (
            <li key={tab.id}>
              <button type="button" onClick={() => useZeph.getState().setActive(tab.id)} className="block w-full rounded-2xl bg-mist px-3 py-3 text-left text-sm">
                Tab · {tab.entries[tab.index]?.title}
              </button>
            </li>
          ))}
          {noteHits.map((note) => (
            <li key={note.id}>
              <button type="button" onClick={() => openNote(note.id)} className="block w-full rounded-2xl bg-mist px-3 py-3 text-left text-sm">
                Note · {note.title}
              </button>
            </li>
          ))}
          {recent
            .filter((h) => h.title.toLowerCase().includes(query))
            .map((h) => (
              <li key={h.id}>
                <button type="button" onClick={() => onOpen(h.url)} className="block w-full rounded-2xl bg-mist px-3 py-3 text-left text-sm">
                  History · {h.title}
                </button>
              </li>
            ))}
        </ul>
        {q.trim() ? (
          <button type="button" onClick={() => addTask(q.trim())} className="press mt-3 text-sm text-sea">
            Add “{q.trim()}” to Tasks
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function SettingsSheet() {
  const settings = useZeph((s) => s.settings);
  const patchSettings = useZeph((s) => s.patchSettings);
  const extensions = useZeph((s) => s.extensions);
  const toggleExtension = useZeph((s) => s.toggleExtension);
  const skills = useZeph((s) => s.skills);
  const addSkill = useZeph((s) => s.addSkill);
  const profiles = useZeph((s) => s.profiles);
  const profileId = useZeph((s) => s.profileId);
  const addProfile = useZeph((s) => s.addProfile);
  const switchProfile = useZeph((s) => s.switchProfile);
  const clearSample = useZeph((s) => s.clearSample);
  const setOverlay = useZeph((s) => s.setOverlay);
  const [skillName, setSkillName] = useState("");
  const [profileName, setProfileName] = useState("");
  return (
    <Sheet title="Settings" onClose={() => setOverlay(null)}>
      <label className="block text-sm">
        Name on the new tab
        <input value={settings.name} onChange={(e) => patchSettings({ name: e.target.value })} className="mt-1 h-11 w-full rounded-2xl bg-mist px-3 outline-none" />
      </label>
      <fieldset className="mt-4">
        <legend className="text-sm">Sky</legend>
        <div className="mt-2 flex gap-2">
          {(["day", "night", "system"] as const).map((theme) => (
            <button key={theme} type="button" onClick={() => patchSettings({ theme })} className={`press rounded-full px-3 py-2 text-sm ${settings.theme === theme ? "bg-ink text-paper" : "bg-mist"}`}>
              {theme}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="mt-4 flex items-center justify-between text-sm">
        24-hour clock
        <input type="checkbox" checked={settings.clock24} onChange={(e) => patchSettings({ clock24: e.target.checked })} />
      </label>
      <label className="mt-3 flex items-center justify-between text-sm">
        Reduce motion
        <input type="checkbox" checked={settings.reduceMotion} onChange={(e) => patchSettings({ reduceMotion: e.target.checked })} />
      </label>
      <label className="mt-3 flex items-center justify-between text-sm">
        Blocker
        <input type="checkbox" checked={settings.blocker} onChange={(e) => patchSettings({ blocker: e.target.checked })} />
      </label>
      <label className="mt-3 flex items-center justify-between text-sm">
        AI
        <input type="checkbox" checked={settings.ai} onChange={(e) => patchSettings({ ai: e.target.checked })} />
      </label>
      <label className="mt-3 flex items-center justify-between text-sm">
        Work
        <input type="checkbox" checked={settings.work} onChange={(e) => patchSettings({ work: e.target.checked })} />
      </label>
      <fieldset className="mt-4">
        <legend className="text-sm">Effort</legend>
        <div className="mt-2 flex gap-2">
          {(["low", "medium", "high"] as const).map((effort) => (
            <button key={effort} type="button" onClick={() => patchSettings({ effort })} className={`press rounded-full px-3 py-2 text-sm ${settings.effort === effort ? "bg-sea text-paper" : "bg-mist"}`}>
              {effort}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink/50">This phone uses Grok. Effort only changes how long the answer may be.</p>
      </fieldset>
      <h3 className="mt-6 font-medium">Extensions</h3>
      <ul className="mt-2 space-y-2">
        {extensions.map((ext) => (
          <li key={ext.id} className="flex items-center justify-between gap-3 rounded-2xl bg-mist px-3 py-3">
            <span>
              <span className="block text-sm">{ext.name}</span>
              <span className="text-xs text-ink/60">{ext.detail}</span>
            </span>
            <input type="checkbox" checked={ext.on} onChange={() => toggleExtension(ext.id)} aria-label={ext.name} />
          </li>
        ))}
      </ul>
      <h3 className="mt-6 font-medium">Profiles</h3>
      <div className="mt-2 flex flex-wrap gap-2">
        {profiles.map((profile) => (
          <button key={profile.id} type="button" onClick={() => switchProfile(profile.id)} className={`press rounded-full px-3 py-2 text-sm ${profile.id === profileId ? "bg-ink text-paper" : "bg-mist"}`}>
            {profile.name}
          </button>
        ))}
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!profileName.trim()) return;
          addProfile(profileName);
          setProfileName("");
        }}
      >
        <input value={profileName} onChange={(e) => setProfileName(e.target.value)} placeholder="New profile" className="h-11 min-w-0 flex-1 rounded-full bg-mist px-3 outline-none" />
        <button type="submit" className="press rounded-full bg-mist px-3 text-sm">
          Create
        </button>
      </form>
      <h3 className="mt-6 font-medium">Skills</h3>
      <ul className="mt-2 space-y-2">
        {skills.map((skill) => (
          <li key={skill.id} className="rounded-2xl bg-mist px-3 py-3">
            <p className="text-sm font-medium">{skill.name}</p>
            <p className="text-xs text-ink/60">{skill.when}</p>
          </li>
        ))}
      </ul>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!skillName.trim()) return;
          addSkill({ id: uid(), name: skillName.trim(), when: "When you ask for it", body: skillName.trim(), custom: true });
          setSkillName("");
        }}
      >
        <input value={skillName} onChange={(e) => setSkillName(e.target.value)} placeholder="New skill name" className="h-11 min-w-0 flex-1 rounded-full bg-mist px-3 outline-none" />
        <button type="submit" className="press rounded-full bg-mist px-3 text-sm">
          Add
        </button>
      </form>
      <button type="button" onClick={clearSample} className="press mt-6 text-sm text-clay">
        Clear sample tasks and notes
      </button>
      <p className="mt-4 text-xs leading-relaxed text-ink/50">
        Zephium Android keeps history, tasks, notes and time on this phone. Pages open in a reader, because this preview cannot host a system webview. Ask and Work call Grok only when you send them.
      </p>
    </Sheet>
  );
}

export function WorkStage({ seed, onBrowse }: { seed: string; onBrowse: (query: string) => void }) {
  const works = useZeph((s) => s.works);
  const profileId = useZeph((s) => s.profileId);
  const activeWorkId = useZeph((s) => s.activeWorkId);
  const mine = works.filter((w) => w.profileId === profileId);
  const settings = useZeph((s) => s.settings);
  const startWork = useZeph((s) => s.startWork);
  const patchWork = useZeph((s) => s.patchWork);
  const advanceHelpers = useZeph((s) => s.advanceHelpers);
  const revealWork = useZeph((s) => s.revealWork);
  const tasksFromWork = useZeph((s) => s.tasksFromWork);
  const noteFromWork = useZeph((s) => s.noteFromWork);
  const skills = useZeph((s) => s.skills);
  const snap = useZeph(currentSnap);
  const setMode = useZeph((s) => s.setMode);
  const [prompt, setPrompt] = useState(seed);
  const [skill, setSkill] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const work = mine.find((w) => w.id === activeWorkId) ?? mine[0];

  useEffect(() => {
    setPrompt(seed);
  }, [seed]);

  useEffect(() => {
    if (!work || work.status !== "running") return;
    const id = window.setInterval(() => {
      const current = useZeph.getState().works.find((w) => w.id === work.id);
      if (!current || current.status !== "running") return;
      if (current.helpers.some((h) => h.shown < h.pages.length)) advanceHelpers(work.id);
      else revealWork(work.id);
    }, 850);
    return () => window.clearInterval(id);
  }, [work?.id, work?.status, advanceHelpers, revealWork]);

  async function run(text: string) {
    const outcome = text.trim();
    if (!outcome || busy) return;
    setError("");
    if (!settings.ai || !settings.work) {
      setError("Work is off. Turn AI and Work on in Settings.");
      return;
    }
    setBusy(true);
    const res = await planWork({
      data: {
        prompt: outcome,
        skill,
        page: `${snap.title}\n${snap.paragraphs.slice(0, 2).join(" ")}`,
        effort: settings.effort,
      },
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    const plan = res.plan;
    const runItem: WorkRun = {
      id: uid(),
      profileId,
      prompt: outcome,
      title: plan.title,
      status: "running",
      helpers: plan.helpers.map((h) => ({ ...h, shown: 0 })),
      summary: plan.summary,
      columns: plan.columns,
      rows: plan.rows,
      tasks: plan.tasks,
      sources: plan.sources,
      approval: plan.approval,
      approvalChoice: plan.approval ? "pending" : null,
      error: "",
      createdAt: Date.now(),
    };
    startWork(runItem);
    setPrompt("");
  }

  return (
    <div className="flex h-full flex-col bg-paper pt-10">
      <header className="flex items-center gap-2 px-3 pt-2">
        <button type="button" onClick={() => setMode("browse")} className="press grid size-11 place-items-center" aria-label="Back to browse">
          <ArrowLeft className="size-5" />
        </button>
        <div>
          <p className="text-xs uppercase tracking-wide text-ink/50">Work</p>
          <h2 className="font-display text-2xl leading-none">{work?.title || "New work"}</h2>
        </div>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {!work ? <p className="text-sm text-ink/60">Describe an outcome. Helpers browse in the open, and the result stays here.</p> : null}
        {work?.helpers.map((helper) => (
          <article key={helper.name} className="card-in rounded-3xl bg-mist p-3">
            <p className="text-xs uppercase tracking-wide text-ink/50">{helper.action}</p>
            <h3 className="font-medium">{helper.name}</h3>
            <div className="mt-2 overflow-hidden rounded-2xl bg-paper">
              <div className="flex items-center gap-2 border-b border-mist px-3 py-2 text-xs text-ink/50">
                <span className="size-2 rounded-full bg-sea" />
                {helper.pages[Math.max(0, helper.shown - 1)]?.host || "Opening"}
              </div>
              <div className="px-3 py-3 text-sm">
                {helper.shown === 0 ? <p className="text-ink/50">Waiting to browse.</p> : null}
                {helper.pages.slice(0, helper.shown).map((page) => (
                  <button key={page.title} type="button" onClick={() => onBrowse(page.host)} className="block py-1 text-left">
                    <span className="block">{page.title}</span>
                    <span className="text-ink/60">{page.snippet}</span>
                  </button>
                ))}
              </div>
            </div>
          </article>
        ))}
        {work && (work.status === "done" || work.status === "approval") ? (
          <article className="card-in rounded-3xl bg-ink p-4 text-paper">
            <h3 className="font-display text-2xl">{work.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-paper/85">{work.summary}</p>
            {work.columns.length && work.rows.length ? (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr>
                      {work.columns.map((col) => (
                        <th key={col} className="px-2 py-1 font-medium text-paper/60">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {work.rows.map((row, index) => (
                      <tr key={index} className="border-t border-paper/15">
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex} className="px-2 py-2 align-top">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {work.sources.length ? (
              <ul className="mt-3 space-y-1 text-sm">
                {work.sources.map((source) => (
                  <li key={source.title}>
                    <button type="button" onClick={() => onBrowse(source.host)} className="text-left text-paper/80">
                      {source.title} · {source.host}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {work.approval && work.approvalChoice === "pending" ? (
              <div className="mt-3 rounded-2xl bg-paper/10 p-3">
                <p className="text-sm">{work.approval.action}</p>
                <p className="text-xs text-paper/70">{work.approval.detail}</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => patchWork(work.id, { approvalChoice: "allowed", status: "done" })} className="press rounded-full bg-paper px-3 py-2 text-sm text-ink">
                    Allow
                  </button>
                  <button type="button" onClick={() => patchWork(work.id, { approvalChoice: "denied", status: "done" })} className="press rounded-full px-3 py-2 text-sm">
                    Don’t allow
                  </button>
                </div>
              </div>
            ) : null}
            {work.approvalChoice === "allowed" ? <p className="mt-2 text-xs text-paper/70">Allowed on this phone. Nothing was sent.</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => tasksFromWork(work.id)} className="press rounded-full bg-paper px-3 py-2 text-sm text-ink">
                Make tasks
              </button>
              <button type="button" onClick={() => noteFromWork(work.id)} className="press rounded-full bg-paper/15 px-3 py-2 text-sm">
                Save as note
              </button>
              <button type="button" onClick={() => patchWork(work.id, { status: "stopped" })} className="press rounded-full px-3 py-2 text-sm text-paper/70">
                Stop
              </button>
            </div>
          </article>
        ) : null}
        {work?.status === "running" ? (
          <button type="button" onClick={() => revealWork(work.id)} className="text-sm text-ink/60">
            Skip the browsing
          </button>
        ) : null}
        {error ? <p className="text-sm text-clay">{error}</p> : null}
      </div>
      <form
        className="border-t border-mist p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void run(prompt);
        }}
      >
        <div className="mb-2 flex gap-2 overflow-x-auto">
          {skills.slice(0, 6).map((item) => (
            <button key={item.id} type="button" onClick={() => setSkill(item.name)} className={`press shrink-0 rounded-full px-3 py-1 text-xs ${skill === item.name ? "bg-sea text-paper" : "bg-mist"}`}>
              {item.name}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Message the agent…" className="h-12 min-w-0 flex-1 rounded-full bg-mist px-4 outline-none" />
          <button type="submit" disabled={busy} className="press h-12 rounded-full bg-sea px-4 text-sm text-paper disabled:opacity-50">
            {busy ? "…" : "Run"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function Welcome() {
  const dismiss = useZeph((s) => s.dismissWelcome);
  const name = useZeph((s) => s.settings.name);
  const steps = useMemo(
    () => [
      "The new tab opens onto the sky. Search, or open a page you already know.",
      "Ask reads the page in front of you. It does not run until you send a question.",
      "Work sends helpers out in the open. Anything that would post or pay waits for you.",
    ],
    [],
  );
  const [step, setStep] = useState(0);
  return (
    <div className="absolute inset-0 z-50 flex items-end bg-ink/40 p-4">
      <div className="sheet-in w-full rounded-3xl bg-paper p-4 text-ink">
        <p className="text-xs uppercase tracking-wide text-ink/50">{greeting(new Date(), name)}</p>
        <h2 className="mt-1 font-display text-3xl">Zephium on your phone</h2>
        <p className="mt-2 text-sm leading-relaxed">{steps[step]}</p>
        <div className="mt-4 flex gap-2">
          {step < steps.length - 1 ? (
            <button type="button" onClick={() => setStep(step + 1)} className="press rounded-full bg-sea px-4 py-2 text-sm text-paper">
              Next
            </button>
          ) : (
            <button type="button" onClick={dismiss} className="press rounded-full bg-sea px-4 py-2 text-sm text-paper">
              Start browsing
            </button>
          )}
          <button type="button" onClick={dismiss} className="press rounded-full px-4 py-2 text-sm">
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}

export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

