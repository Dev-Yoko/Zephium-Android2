export type Priority = "low" | "normal" | "high";
export type TaskStatus = "todo" | "doing" | "blocked" | "done";

export type Profile = { id: string; name: string; mark: string };
export type Space = { id: string; profileId: string; name: string; mark: string };

export type LinkRef = { title: string; url: string };
export type SearchHit = { title: string; url: string; snippet: string };

export type Snap = {
  kind: "home" | "page" | "search";
  url: string;
  title: string;
  host: string;
  paragraphs: string[];
  links: LinkRef[];
  results: SearchHit[];
  blocked: number;
};

export type Tab = {
  id: string;
  profileId: string;
  spaceId: string;
  pinned: boolean;
  sleeping: boolean;
  private: boolean;
  cards: boolean;
  entries: Snap[];
  index: number;
  lastActive: number;
};

export type Task = {
  id: string;
  profileId: string;
  title: string;
  due: number | null;
  priority: Priority;
  status: TaskStatus;
  list: string;
  notes: string;
  linkedUrl: string;
  agent: boolean;
  subtasks: { id: string; title: string; done: boolean }[];
  sample: boolean;
};

export type Note = {
  id: string;
  profileId: string;
  title: string;
  body: string;
  pinned: boolean;
  updatedAt: number;
  sample: boolean;
};

export type KeptPage = {
  id: string;
  profileId: string;
  title: string;
  url: string;
  host: string;
  paragraphs: string[];
  savedAt: number;
};

export type Hist = {
  id: string;
  profileId: string;
  title: string;
  url: string;
  host: string;
  at: number;
  private: boolean;
};

export type HelperPage = { title: string; host: string; snippet: string };
export type Helper = {
  name: string;
  action: string;
  pages: HelperPage[];
  shown: number;
};

export type WorkRun = {
  id: string;
  profileId: string;
  prompt: string;
  title: string;
  status: "running" | "done" | "stopped" | "error" | "approval";
  helpers: Helper[];
  summary: string;
  columns: string[];
  rows: string[][];
  tasks: string[];
  sources: { title: string; host: string }[];
  approval: { action: string; detail: string } | null;
  approvalChoice: "pending" | "allowed" | "denied" | null;
  error: string;
  createdAt: number;
};

export type AskMessage = { id: string; role: "user" | "zephium"; text: string };

export type Skill = { id: string; name: string; when: string; body: string; custom: boolean };

export type Extension = { id: string; name: string; detail: string; on: boolean };

export type Settings = {
  name: string;
  theme: "day" | "night" | "system";
  reduceMotion: boolean;
  blocker: boolean;
  ai: boolean;
  work: boolean;
  effort: "low" | "medium" | "high";
  clock24: boolean;
  showGreeting: boolean;
  focusMinutes: number;
  focusHosts: string[];
  welcome: boolean;
};

export type Overlay =
  | null
  | "tabs"
  | "tasks"
  | "notes"
  | "time"
  | "settings"
  | "ask"
  | "launcher"
  | "shade"
  | "kept"
  | "spaces"
  | "note";

export const SKILLS: Skill[] = [
  {
    id: "trip",
    name: "Trip planning",
    when: "A journey, dates, and a place",
    body: "Split stay, visa, and travel into helpers. Leave a comparison and tasks.",
    custom: false,
  },
  {
    id: "research",
    name: "Research",
    when: "A question that needs sources",
    body: "Read a few public pages, then write a short answer with sources.",
    custom: false,
  },
  {
    id: "compare",
    name: "Compare and choose",
    when: "Two or more options",
    body: "Build a table. Mark anything uncertain as an estimate.",
    custom: false,
  },
  {
    id: "day",
    name: "Plan my day",
    when: "What to do today",
    body: "Turn the ask into a short ordered list of tasks.",
    custom: false,
  },
  {
    id: "bug",
    name: "Fix a bug",
    when: "Something broken in a project",
    body: "State the likely cause, the check, and the change. Do not apply it.",
    custom: false,
  },
  {
    id: "status",
    name: "Weekly status",
    when: "A recap for other people",
    body: "Write done, next, and blocked. Keep it to a page.",
    custom: false,
  },
  {
    id: "commute",
    name: "Commute brief",
    when: "Leaving the house",
    body: "Android extra. One screen: weather of the ask, one errand, one thing to read.",
    custom: false,
  },
  {
    id: "kept",
    name: "Reading list digest",
    when: "Pages you kept",
    body: "Android extra. Summarize kept pages into three things worth returning to.",
    custom: false,
  },
];

export const HOME: Snap = {
  kind: "home",
  url: "zephium://home",
  title: "New tab",
  host: "Zephium",
  paragraphs: [],
  links: [],
  results: [],
  blocked: 0,
};

const WIND: Snap = {
  kind: "page",
  url: "zephium://library/wind",
  title: "Wind along the coast",
  host: "Library",
  blocked: 2,
  links: [
    { title: "Kozhikode on Wikipedia", url: "https://en.wikipedia.org/wiki/Kozhikode" },
    { title: "Arabian Sea", url: "https://en.wikipedia.org/wiki/Arabian_Sea" },
  ],
  results: [],
  paragraphs: [
    "By late afternoon the wind comes in off the Arabian Sea and the city turns its shutters toward it. The light goes from white to brass without asking anyone.",
    "A browser can be the same kind of room. Quiet enough that the page is the loudest thing, and close enough to your tasks that a sentence can become something you will actually do.",
    "Zephium on Android keeps that room in a phone. Tabs sleep. The blocker stays on. Ask reads what is already open. Work sends helpers out where you can watch them.",
    "Sponsored: a louder browser that follows you into the next tab. You can skip this line.",
    "If you only remember one gesture: swipe in from the left edge. That is back, the way Android already taught your thumb.",
  ],
};

const CHECKLIST: Snap = {
  kind: "page",
  url: "zephium://library/checklist",
  title: "A short release list",
  host: "Library",
  blocked: 1,
  links: [{ title: "Zephium docs", url: "https://zephium.app/docs" }],
  results: [],
  paragraphs: [
    "Ship the sky, then the address field, then the thing that blocks the noise. Everything else can wait until those three feel inevitable.",
    "Write the note beside the page, not in another app. The page you were on should still be attached when you come back.",
    "Sponsored slot: an unrelated download. Hidden when the blocker is on.",
    "When a job is bigger than a chat, continue it in Work. Helpers browse in the open, and the result stays on the canvas instead of scrolling away.",
  ],
};

export const LIBRARY: Record<string, Snap> = {
  "zephium://library/wind": WIND,
  "zephium://library/checklist": CHECKLIST,
  "zephium://home": HOME,
};

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `z${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function snapOf(tab: Tab): Snap {
  return tab.entries[tab.index] ?? HOME;
}

export function hostOf(url: string): string {
  if (url.startsWith("zephium://")) return "Zephium";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function looksLikeUrl(input: string): string | null {
  const q = input.trim();
  if (/^https?:\/\//i.test(q)) return q;
  if (/^zephium:\/\//i.test(q)) return q;
  if (/^[\w.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(q) && !q.includes(" ")) {
    return `https://${q}`;
  }
  return null;
}

export function parseTask(
  input: string,
  now = new Date(),
): { title: string; due: number | null; priority: Priority } {
  let text = input.trim();
  let priority: Priority = "normal";
  if (/!(high|urgent)\b/i.test(text)) {
    priority = "high";
    text = text.replace(/!(high|urgent)\b/gi, "");
  } else if (/!low\b/i.test(text)) {
    priority = "low";
    text = text.replace(/!low\b/gi, "");
  }
  let due: Date | null = null;
  if (/\btomorrow\b/i.test(text)) {
    due = new Date(now);
    due.setDate(due.getDate() + 1);
    due.setHours(9, 0, 0, 0);
    text = text.replace(/\btomorrow\b/gi, "");
  } else if (/\btonight\b/i.test(text)) {
    due = new Date(now);
    due.setHours(20, 0, 0, 0);
    text = text.replace(/\btonight\b/gi, "");
  } else if (/\btoday\b/i.test(text)) {
    due = new Date(now);
    due.setHours(17, 0, 0, 0);
    text = text.replace(/\btoday\b/gi, "");
  } else if (/\bnext week\b/i.test(text)) {
    due = new Date(now);
    due.setDate(due.getDate() + 7);
    due.setHours(9, 0, 0, 0);
    text = text.replace(/\bnext week\b/gi, "");
  }
  const time = text.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (time) {
    if (!due) due = new Date(now);
    let h = Number(time[1]);
    const m = Number(time[2] ?? "0");
    const ap = time[3]?.toLowerCase();
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    if (!ap && h <= 7) h += 12;
    due.setHours(h, m, 0, 0);
    if (!/\b(today|tomorrow|tonight|next week)\b/i.test(input) && due.getTime() < now.getTime()) {
      due.setDate(due.getDate() + 1);
    }
    text = text.replace(/\bat\s+\d{1,2}(?::\d{2})?\s*(am|pm)?\b/gi, "");
  }
  const title = text.replace(/\s+/g, " ").trim();
  return { title: title || input.trim(), due: due ? due.getTime() : null, priority };
}

export function greeting(date: Date, name: string): string {
  const h = date.getHours();
  const part =
    h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  return name.trim() ? `${part}, ${name.trim()}` : part;
}

export function formatClock(date: Date, clock24: boolean): string {
  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    hour12: !clock24,
  });
}

export function formatDay(date: Date): string {
  return date.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
}

export function dueLabel(due: number | null, now = Date.now()): string {
  if (due == null) return "No day";
  const d = new Date(due);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const day = new Date(d);
  day.setHours(0, 0, 0, 0);
  const diff = Math.round((day.getTime() - start.getTime()) / 86_400_000);
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (diff === 0) return `Today · ${time}`;
  if (diff === 1) return `Tomorrow · ${time}`;
  if (diff === -1) return `Yesterday · ${time}`;
  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })} · ${time}`;
}

export function isSameDay(a: number, b: number): boolean {
  const da = new Date(a);
  const db = new Date(b);
  return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate();
}

export function visibleParagraphs(paragraphs: string[], blocker: boolean, sponsor: boolean): string[] {
  return paragraphs.filter((p) => {
    const ad = /^sponsored\b/i.test(p);
    if (ad && (blocker || sponsor)) return false;
    return true;
  });
}

export function countHidden(paragraphs: string[], blocker: boolean, sponsor: boolean): number {
  return paragraphs.length - visibleParagraphs(paragraphs, blocker, sponsor).length;
}

function homeTab(profileId: string, spaceId: string, privateTab = false): Tab {
  return {
    id: uid(),
    profileId,
    spaceId,
    pinned: false,
    sleeping: false,
    private: privateTab,
    cards: false,
    entries: [HOME],
    index: 0,
    lastActive: Date.now(),
  };
}

export function freshProfileTabs(profileId: string, spaceId: string): Tab {
  return homeTab(profileId, spaceId);
}

export type ZephState = {
  profileId: string;
  profiles: Profile[];
  spaces: Space[];
  spaceId: string;
  tabs: Tab[];
  activeId: string;
  privateOn: boolean;
  tasks: Task[];
  notes: Note[];
  openNoteId: string | null;
  kept: KeptPage[];
  history: Hist[];
  works: WorkRun[];
  activeWorkId: string | null;
  ask: AskMessage[];
  mode: "browse" | "work";
  overlay: Overlay;
  settings: Settings;
  extensions: Extension[];
  seconds: Record<string, number>;
  blockedToday: number;
  focusUntil: number | null;
  focusGoalMin: number;
  focusedSeconds: number;
  dayKey: string;
};

export function dayKey(date = new Date()): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export function initialState(): ZephState {
  const profile: Profile = { id: "main", name: "Personal", mark: "P" };
  const spaces: Space[] = [
    { id: "personal", profileId: profile.id, name: "Personal", mark: "P" },
    { id: "reading", profileId: profile.id, name: "Reading", mark: "R" },
  ];
  const wind = homeTab(profile.id, "personal");
  wind.entries = [HOME, WIND];
  wind.index = 1;
  wind.lastActive = Date.now();
  const home = homeTab(profile.id, "personal");
  const asleep = homeTab(profile.id, "reading");
  asleep.entries = [CHECKLIST];
  asleep.index = 0;
  asleep.sleeping = true;
  asleep.lastActive = Date.now() - 20 * 60_000;
  const call = parseTask("Sketch the Android dock tomorrow at 3");
  const read = parseTask("Reread the coast note tonight");
  return {
    profileId: profile.id,
    profiles: [profile],
    spaces,
    spaceId: "personal",
    tabs: [home, wind, asleep],
    activeId: home.id,
    privateOn: false,
    tasks: [
      {
        id: uid(),
        profileId: profile.id,
        title: call.title,
        due: call.due,
        priority: call.priority,
        status: "todo",
        list: "Personal",
        notes: "",
        linkedUrl: "",
        agent: false,
        subtasks: [],
        sample: true,
      },
      {
        id: uid(),
        profileId: profile.id,
        title: read.title,
        due: read.due,
        priority: "normal",
        status: "todo",
        list: "Reading",
        notes: "Kept beside the page.",
        linkedUrl: WIND.url,
        agent: false,
        subtasks: [
          { id: uid(), title: "Save it to Kept", done: false },
          { id: uid(), title: "Ask what to skip", done: false },
        ],
        sample: true,
      },
      {
        id: uid(),
        profileId: profile.id,
        title: "Compare two quiet browsers",
        due: null,
        priority: "low",
        status: "doing",
        list: "Studio",
        notes: "Created by an agent in the sample Work.",
        linkedUrl: "",
        agent: true,
        subtasks: [],
        sample: true,
      },
    ],
    notes: [
      {
        id: uid(),
        profileId: profile.id,
        title: "Release checklist",
        body: "Sky first.\nAddress field second.\nBlocker always on.\n\nA note is a file you can read beside the page. On Android it stays on this phone.",
        pinned: true,
        updatedAt: Date.now() - 3_600_000,
        sample: true,
      },
    ],
    openNoteId: null,
    kept: [],
    history: [
      {
        id: uid(),
        profileId: profile.id,
        title: WIND.title,
        url: WIND.url,
        host: WIND.host,
        at: Date.now() - 86_400_000,
        private: false,
      },
    ],
    works: [],
    activeWorkId: null,
    ask: [],
    mode: "browse",
    overlay: null,
    settings: {
      name: "",
      theme: "day",
      reduceMotion: false,
      blocker: true,
      ai: true,
      work: true,
      effort: "medium",
      clock24: false,
      showGreeting: true,
      focusMinutes: 25,
      focusHosts: ["youtube.com", "instagram.com", "reddit.com", "x.com", "twitter.com"],
      welcome: true,
    },
    extensions: [
      { id: "dark", name: "Dark Reader", detail: "Paints the phone in the night sky.", on: false },
      { id: "sponsor", name: "Sponsor skip", detail: "Hides sponsored lines in the reader.", on: true },
      { id: "grammar", name: "Writing hint", detail: "A quiet note when a draft is very long.", on: true },
      { id: "refine", name: "Refined reading", detail: "Opens library pages as calm cards.", on: false },
    ],
    seconds: {},
    blockedToday: 2,
    focusUntil: null,
    focusGoalMin: 25,
    focusedSeconds: 0,
    dayKey: dayKey(),
  };
}
