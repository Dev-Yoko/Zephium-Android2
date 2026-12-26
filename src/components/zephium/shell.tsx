import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Ellipsis,
  Layers,
  Lock,
  RotateCw,
  Search,
  Share2,
  Shield,
  Sparkles,
  Square,
} from "lucide-react";
import { openRemote } from "@/lib/zephium/browse.functions";
import {
  LIBRARY,
  countHidden,
  formatClock,
  formatDay,
  greeting,
  looksLikeUrl,
  visibleParagraphs,
  type Snap,
} from "@/lib/zephium/model";
import { activeTab, currentSnap, extensionOn, useZeph } from "@/lib/zephium/store";
import {
  AskSheet,
  KeptSheet,
  Launcher,
  NoteEditor,
  NoteSheet,
  SettingsSheet,
  Shade,
  SpacesSheet,
  TabSwitcher,
  TaskSheet,
  TimeSheet,
  Welcome,
  WorkStage,
  useNow,
} from "@/components/zephium/panels";

export function ZephiumApp() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let on = true;
    const unsub = useZeph.persist.onFinishHydration(() => {
      if (on) setReady(true);
    });
    void useZeph.persist.rehydrate().then(() => {
      if (on) setReady(true);
    });
    return () => {
      on = false;
      unsub();
    };
  }, []);
  if (!ready) {
    return (
      <main className="sky-day grid min-h-dvh place-items-center">
        <h1 className="font-display text-5xl text-foam">Zephium</h1>
      </main>
    );
  }
  return <Shell />;
}

function Shell() {
  const now = useNow();
  const settings = useZeph((s) => s.settings);
  const overlay = useZeph((s) => s.overlay);
  const mode = useZeph((s) => s.mode);
  const setOverlay = useZeph((s) => s.setOverlay);
  const setMode = useZeph((s) => s.setMode);
  const back = useZeph((s) => s.back);
  const privateOn = useZeph((s) => s.privateOn);
  const blockedToday = useZeph((s) => s.blockedToday);
  const spaceId = useZeph((s) => s.spaceId);
  const profileId = useZeph((s) => s.profileId);
  const spaces = useZeph((s) => s.spaces);
  const space = spaces.find((item) => item.id === spaceId && item.profileId === profileId) ?? spaces.find((item) => item.profileId === profileId);
  const darkExt = useZeph((s) => extensionOn(s.extensions, "dark"));
  const [systemNight, setSystemNight] = useState(false);
  const [edge, setEdge] = useState<number | null>(null);
  const [workSeed, setWorkSeed] = useState("");

  useEffect(() => {
    const theme = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => setSystemNight(theme.matches);
    applyTheme();
    theme.addEventListener("change", applyTheme);
    return () => theme.removeEventListener("change", applyTheme);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA";
      if (event.key === "Escape") {
        setOverlay(null);
        return;
      }
      if (typing) return;
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === "l") {
        event.preventDefault();
        setOverlay("launcher");
      }
      if (meta && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOverlay("launcher");
      }
      if (meta && event.key.toLowerCase() === "e") {
        event.preventDefault();
        setOverlay("ask");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOverlay]);

  useEffect(() => {
    let acc = 0;
    const id = window.setInterval(() => {
      acc += 1;
      if (acc % 5 !== 0) return;
      const state = useZeph.getState();
      const tab = activeTab(state);
      if (!tab || document.visibilityState === "hidden") return;
      const snap = tab.entries[tab.index];
      if (!snap || snap.kind === "home" || snap.host === "Zephium" || snap.host === "Search" || snap.host === "Library") return;
      state.tickSite(snap.host, 5);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const night = settings.theme === "night" || darkExt || (settings.theme === "system" && systemNight);
  const tasksDue = useZeph(
    (s) => s.tasks.filter((t) => t.profileId === s.profileId && t.status !== "done" && t.due != null && t.due < now.getTime() + 36 * 3600_000).length,
  );
  const onSky = useZeph((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeId);
    const kind = tab?.entries[tab.index]?.kind;
    return s.mode === "browse" && s.overlay == null && kind === "home";
  });

  async function openQuery(query: string) {
    const direct = looksLikeUrl(query);
    if (direct && LIBRARY[direct]) {
      useZeph.getState().go(LIBRARY[direct]);
      setOverlay(null);
      setMode("browse");
      return;
    }
    if (direct?.startsWith("zephium://home")) {
      useZeph.getState().go(LIBRARY["zephium://home"]!);
      setOverlay(null);
      setMode("browse");
      return;
    }
    const result = await openRemote({ data: { query } });
    if (!result.ok) {
      const fail: Snap = {
        kind: "page",
        url: query,
        title: "Could not open",
        host: "Zephium",
        paragraphs: [result.error],
        links: [],
        results: [],
        blocked: 0,
      };
      useZeph.getState().go(fail);
    } else {
      useZeph.getState().go({
        kind: result.kind,
        url: result.url,
        title: result.title,
        host: result.host,
        paragraphs: result.paragraphs,
        links: result.links,
        results: result.results,
        blocked: result.blocked,
      });
    }
    setOverlay(null);
    setMode("browse");
  }

  return (
    <div className={`${night ? "night" : ""} ${settings.reduceMotion ? "still" : ""} min-h-dvh bg-mist text-ink`}>
      <div className="stage">
        <nav className="rail flex-col items-center gap-2 border-r border-mist bg-paper py-4" aria-label="Android rail">
            <RailButton label="Browse" onClick={() => setMode("browse")}>
              <Search className="size-5" />
            </RailButton>
            <RailButton label="Tabs" onClick={() => setOverlay("tabs")}>
              <Layers className="size-5" />
            </RailButton>
            <RailButton label="Ask" onClick={() => setOverlay("ask")}>
              <Sparkles className="size-5" />
            </RailButton>
            <RailButton label="Work" onClick={() => settings.work && setMode("work")}>
              <Square className="size-5" />
            </RailButton>
            <RailButton label="Tasks" onClick={() => setOverlay("tasks")}>
              <Clock className="size-5" />
            </RailButton>
            <RailButton label="Settings" onClick={() => setOverlay("settings")}>
              <Ellipsis className="size-5" />
            </RailButton>
          </nav>
        <div
          className="relative flex min-h-0 min-w-0 flex-1 flex-col"
          onPointerDown={(event) => {
            if (event.clientX < 28) setEdge(event.clientX);
          }}
          onPointerUp={(event) => {
            if (edge != null && event.clientX - edge > 70) back();
            setEdge(null);
          }}
        >
          <div className="relative min-h-0 flex-1">
            <header className={`absolute inset-x-0 top-0 z-10 flex items-center justify-between px-2 pt-2 text-xs ${onSky ? "text-foam" : "text-ink"}`}>
              <button type="button" onClick={() => setOverlay("shade")} className="press rounded-full px-2 py-2">
                {formatClock(now, settings.clock24)}
              </button>
              <button type="button" onClick={() => setOverlay("spaces")} className="press rounded-full px-3 py-2">
                {space?.name || "Space"}
                {privateOn ? " · Private" : ""}
              </button>
              <button type="button" onClick={() => setOverlay("shade")} className="press flex items-center gap-1 rounded-full px-2 py-2" aria-label="Protection">
                <Shield className="size-4" />
                {blockedToday}
                {privateOn ? <Lock className="size-4" /> : null}
              </button>
            </header>
            {mode === "work" && settings.work ? (
              <WorkStage
                seed={workSeed}
                onBrowse={(query) => {
                  void openQuery(query);
                }}
              />
            ) : (
              <Browse
                now={now}
                night={night}
                tasksDue={tasksDue}
                onOpen={(query) => void openQuery(query)}
                onWork={(seed) => {
                  setWorkSeed(seed);
                  setMode("work");
                }}
              />
            )}
            {overlay === "tabs" ? <TabSwitcher /> : null}
            {overlay === "ask" ? <AskSheet /> : null}
            {overlay === "tasks" ? <TaskSheet /> : null}
            {overlay === "notes" ? <NoteSheet /> : null}
            {overlay === "note" ? <NoteEditor /> : null}
            {overlay === "time" ? <TimeSheet /> : null}
            {overlay === "settings" ? <SettingsSheet /> : null}
            {overlay === "kept" ? <KeptSheet /> : null}
            {overlay === "spaces" ? <SpacesSheet /> : null}
            {overlay === "shade" ? <Shade /> : null}
            {overlay === "launcher" ? <Launcher onOpen={(query) => void openQuery(query)} /> : null}
            {settings.welcome && overlay == null ? <Welcome /> : null}
          </div>
          {mode === "browse" && overlay == null ? <Toolbar onOpen={(query) => void openQuery(query)} /> : null}
        </div>
      </div>
    </div>
  );
}

function RailButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="press grid size-14 place-items-center rounded-2xl text-ink" aria-label={label}>
      {children}
    </button>
  );
}

function Browse({
  now,
  night,
  tasksDue,
  onOpen,
  onWork,
}: {
  now: Date;
  night: boolean;
  tasksDue: number;
  onOpen: (query: string) => void;
  onWork: (seed: string) => void;
}) {
  const tab = useZeph(activeTab);
  const snap = useZeph(currentSnap);
  const settings = useZeph((s) => s.settings);
  const wake = useZeph((s) => s.wake);
  const focusUntil = useZeph((s) => s.focusUntil);
  const allowanceUntil = useZeph((s) => s.allowanceUntil);
  const allowFive = useZeph((s) => s.allowFive);
  const endFocus = useZeph((s) => s.endFocus);
  const focused = useZeph((s) => s.focusedSeconds);
  const blockedToday = useZeph((s) => s.blockedToday);
  const setOverlay = useZeph((s) => s.setOverlay);
  if (!tab) return null;
  if (tab.sleeping && snap.kind !== "home") {
    return (
      <div className="grid h-full place-items-center bg-paper px-6 pt-12 text-center">
        <div>
          <p className="text-sm text-ink/50">Asleep</p>
          <h2 className="mt-1 font-display text-4xl">{snap.title}</h2>
          <p className="mt-2 text-sm text-ink/60">This tab was quiet, so it slept. Waking it brings the page back.</p>
          <button type="button" onClick={() => wake(tab.id)} className="press mt-4 rounded-full bg-sea px-4 py-2 text-sm text-paper">
            Wake
          </button>
        </div>
      </div>
    );
  }
  const host = snap.host.replace(/^www\./, "");
  const shut = Boolean(focusUntil && focusUntil > now.getTime() && settings.focusHosts.some((item) => host.includes(item)) && !(allowanceUntil && allowanceUntil > now.getTime()));
  if (shut && snap.kind !== "home") {
    return (
      <div className="grid h-full place-items-center bg-paper px-6 pt-12 text-center">
        <div>
          <Shield className="mx-auto size-8" />
          <h2 className="mt-2 font-display text-4xl">{host} is shut</h2>
          <p className="mt-2 text-sm text-ink/60">Focus is on. This site stays closed until the round ends.</p>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" onClick={allowFive} className="press rounded-full bg-mist px-4 py-2 text-sm">
              Allow 5 minutes
            </button>
            <button type="button" onClick={() => endFocus()} className="press rounded-full bg-ink px-4 py-2 text-sm text-paper">
              End focus
            </button>
          </div>
        </div>
      </div>
    );
  }
  if (snap.kind === "home") {
    return (
      <HomeSky
        now={now}
        night={night}
        tasksDue={tasksDue}
        blockedToday={blockedToday}
        focused={focused}
        onOpen={onOpen}
        onTasks={() => setOverlay("tasks")}
        onNotes={() => setOverlay("notes")}
        onTime={() => setOverlay("time")}
        onWork={() => onWork("")}
      />
    );
  }
  return <PageView snap={snap} onOpen={onOpen} />;
}

function HomeSky({
  now,
  night,
  tasksDue,
  blockedToday,
  focused,
  onOpen,
  onTasks,
  onNotes,
  onTime,
  onWork,
}: {
  now: Date;
  night: boolean;
  tasksDue: number;
  blockedToday: number;
  focused: number;
  onOpen: (query: string) => void;
  onTasks: () => void;
  onNotes: () => void;
  onTime: () => void;
  onWork: () => void;
}) {
  const settings = useZeph((s) => s.settings);
  const [query, setQuery] = useState("");
  const sky = night ? "sky-night" : "sky-day";
  return (
    <div className={`relative flex h-full flex-col ${sky} text-foam`}>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {sky === "sky-night" ? (
          <>
            <span className="star star-a" />
            <span className="star star-b" />
            <span className="star star-c" />
            <span className="star star-d" />
          </>
        ) : (
          <>
            <span className="cloud cloud-a" />
            <span className="cloud cloud-b cloud-c" />
          </>
        )}
      </div>
      <div className="relative flex flex-1 flex-col px-5 pt-12 pb-4">
        {settings.showGreeting ? <p className="text-sm text-foam/80">{greeting(now, settings.name)}</p> : null}
        <h1 className="mt-2 font-display text-5xl italic">Zephium</h1>
        <form
          className="mt-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (query.trim()) onOpen(query.trim());
          }}
        >
          <label className="glass-sky flex h-12 items-center gap-2 rounded-full px-4">
            <Search className="size-4" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search or type an address"
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-foam/60"
            />
          </label>
        </form>
        <div className="mt-auto">
          <p className="font-display text-6xl leading-none">{formatClock(now, settings.clock24)}</p>
          <p className="mt-2 text-sm text-foam/80">{formatDay(now)}</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat label="Blocked" value={String(blockedToday)} />
            <Stat label="Focused" value={`${Math.round(focused / 60)}m`} />
            <Stat label="Due" value={String(tasksDue)} />
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
            <SkyLink label="Tasks" onClick={onTasks} />
            <SkyLink label="Notes" onClick={onNotes} />
            <SkyLink label="Time" onClick={onTime} />
            <SkyLink label="Work" onClick={onWork} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass-sky rounded-2xl px-2 py-2">
      <p className="font-display text-2xl leading-none">{value}</p>
      <p className="mt-1 text-xs text-foam/70">{label}</p>
    </div>
  );
}

function SkyLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press glass-sky rounded-2xl py-3">
      {label}
    </button>
  );
}

function PageView({ snap, onOpen }: { snap: Snap; onOpen: (query: string) => void }) {
  const blocker = useZeph((s) => s.settings.blocker);
  const sponsor = useZeph((s) => extensionOn(s.extensions, "sponsor"));
  const cards = useZeph((s) => s.tabs.find((t) => t.id === s.activeId)?.cards ?? false);
  const setCards = useZeph((s) => s.setCards);
  const keepPage = useZeph((s) => s.keepPage);
  const setOverlay = useZeph((s) => s.setOverlay);
  const [find, setFind] = useState("");
  const [showFind, setShowFind] = useState(false);
  const paragraphs = visibleParagraphs(snap.paragraphs, blocker, sponsor).filter((p) => p.toLowerCase().includes(find.trim().toLowerCase()));
  const hidden = countHidden(snap.paragraphs, blocker, sponsor);
  async function share() {
    const data = { title: snap.title, url: snap.url.startsWith("http") ? snap.url : undefined, text: snap.title };
    if (navigator.share) {
      try {
        await navigator.share(data);
      } catch {
        /* dismissed */
      }
      return;
    }
    await navigator.clipboard.writeText(snap.url);
  }
  return (
    <article className="h-full overflow-y-auto bg-paper px-5 pt-14 pb-4">
      <p className="text-xs uppercase tracking-wide text-ink/50">{snap.host}</p>
      <h2 className="mt-1 font-display text-4xl leading-tight">{snap.title}</h2>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        {blocker ? <span className="rounded-full bg-mist px-3 py-1">{snap.blocked + hidden} blocked</span> : <span className="rounded-full bg-mist px-3 py-1">Blocker off</span>}
        <button type="button" onClick={() => setCards(!cards)} className="press rounded-full bg-mist px-3 py-1">
          {cards ? "Reader" : "Cards"}
        </button>
        <button type="button" onClick={() => setShowFind((v) => !v)} className="press rounded-full bg-mist px-3 py-1">
          Find
        </button>
        <button type="button" onClick={keepPage} className="press rounded-full bg-mist px-3 py-1">
          Keep
        </button>
        <button type="button" onClick={() => void share()} className="press inline-flex items-center gap-1 rounded-full bg-mist px-3 py-1">
          <Share2 className="size-3" />
          Share
        </button>
        <button type="button" onClick={() => setOverlay("ask")} className="press inline-flex items-center gap-1 rounded-full bg-sea px-3 py-1 text-paper">
          <Sparkles className="size-3" />
          Ask
        </button>
      </div>
      {showFind ? (
        <input value={find} onChange={(event) => setFind(event.target.value)} placeholder="Find on page" className="mt-3 h-11 w-full rounded-full bg-mist px-4 outline-none" />
      ) : null}
      {snap.kind === "search" ? (
        <ul className="mt-5 space-y-2">
          {snap.results.map((hit) => (
            <li key={hit.url}>
              <button type="button" onClick={() => onOpen(hit.url)} className="press block w-full rounded-2xl bg-mist px-3 py-3 text-left">
                <span className="block font-medium">{hit.title}</span>
                <span className="text-sm text-ink/60">{hit.snippet}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className={cards ? "mt-5 grid gap-3" : "mt-5 space-y-4"}>
          {paragraphs.map((paragraph, index) => (
            <p key={`${index}-${paragraph.slice(0, 24)}`} className={cards ? "rounded-3xl bg-mist p-4 leading-relaxed" : "leading-relaxed"}>
              {paragraph}
            </p>
          ))}
          {paragraphs.length === 0 ? <p className="text-sm text-ink/60">Nothing on this page matched.</p> : null}
        </div>
      )}
      {snap.links.length ? (
        <ul className="mt-6 space-y-2">
          {snap.links.map((link) => (
            <li key={link.url}>
              <button type="button" onClick={() => onOpen(link.url)} className="text-left text-sm text-sea">
                {link.title}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-8 text-xs text-ink/40">Reader view. The address opens as text on this phone.</p>
    </article>
  );
}

function Toolbar({ onOpen }: { onOpen: (query: string) => void }) {
  const back = useZeph((s) => s.back);
  const forward = useZeph((s) => s.forward);
  const tab = useZeph(activeTab);
  const snap = useZeph(currentSnap);
  const count = useZeph(
    (s) => s.tabs.filter((t) => t.profileId === s.profileId && t.private === s.privateOn && t.spaceId === s.spaceId).length,
  );
  const setOverlay = useZeph((s) => s.setOverlay);
  const requestReload = useZeph((s) => s.requestReload);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const reloadFlag = useZeph((s) => s.reloadFlag);
  useEffect(() => {
    if (reloadFlag === 0) return;
    if (snap.url.startsWith("http")) onOpen(snap.url);
  }, [reloadFlag]);
  if (!tab) return null;
  return (
    <footer className="phone-bar items-center gap-1 border-t border-mist bg-paper px-2 py-2">
      <button type="button" aria-label="Back" onClick={back} className="press grid size-11 place-items-center">
        <ArrowLeft className="size-5" />
      </button>
      <button type="button" aria-label="Forward" onClick={forward} className="press grid size-11 place-items-center">
        <ArrowRight className="size-5" />
      </button>
      {editing ? (
        <form
          className="min-w-0 flex-1"
          onSubmit={(event) => {
            event.preventDefault();
            setEditing(false);
            if (value.trim()) onOpen(value.trim());
          }}
        >
          <input
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onBlur={() => setEditing(false)}
            className="h-11 w-full rounded-full bg-mist px-4 outline-none"
          />
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setValue(snap.kind === "home" ? "" : snap.url);
            setEditing(true);
          }}
          className="press h-11 min-w-0 flex-1 truncate rounded-full bg-mist px-4 text-sm"
        >
          {snap.kind === "home" ? "Search or address" : snap.host}
        </button>
      )}
      <button type="button" aria-label="Reload" onClick={requestReload} className="press grid size-11 place-items-center">
        <RotateCw className="size-5" />
      </button>
      <button type="button" aria-label="Tabs" onClick={() => setOverlay("tabs")} className="press grid size-11 place-items-center">
        <span className="grid size-6 place-items-center rounded-md border border-ink text-xs">{count}</span>
      </button>
    </footer>
  );
}
