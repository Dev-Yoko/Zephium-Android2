import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  type AskMessage,
  type Extension,
  type Hist,
  type KeptPage,
  type Note,
  type Overlay,
  type Priority,
  type Profile,
  type Settings,
  type Skill,
  type Snap,
  type Space,
  type Tab,
  type Task,
  type TaskStatus,
  type WorkRun,
  type ZephState,
  HOME,
  SKILLS,
  dayKey,
  freshProfileTabs,
  hostOf,
  initialState,
  parseTask,
  snapOf,
  uid,
} from "@/lib/zephium/model";

type ZephActions = {
  setOverlay: (overlay: Overlay) => void;
  setMode: (mode: "browse" | "work") => void;
  setSpace: (spaceId: string) => void;
  addSpace: (name: string) => void;
  patchSettings: (patch: Partial<Settings>) => void;
  toggleExtension: (id: string) => void;
  setActive: (id: string) => void;
  newTab: (opts?: { private?: boolean; spaceId?: string }) => void;
  closeTab: (id: string) => void;
  togglePin: (id: string) => void;
  wake: (id: string) => void;
  go: (snap: Snap, opts?: { replace?: boolean }) => void;
  back: () => void;
  forward: () => void;
  reloadFlag: number;
  requestReload: () => void;
  setCards: (on: boolean) => void;
  togglePrivate: () => void;
  addTask: (text: string, extra?: Partial<Pick<Task, "linkedUrl" | "agent" | "list">>) => void;
  setTaskStatus: (id: string, status: TaskStatus) => void;
  toggleSubtask: (taskId: string, subId: string) => void;
  removeTask: (id: string) => void;
  addNote: (title?: string, body?: string) => string;
  patchNote: (id: string, patch: Partial<Pick<Note, "title" | "body" | "pinned">>) => void;
  openNote: (id: string | null) => void;
  removeNote: (id: string) => void;
  keepPage: () => void;
  removeKept: (id: string) => void;
  pushAsk: (message: AskMessage) => void;
  clearAsk: () => void;
  startWork: (run: WorkRun) => void;
  patchWork: (id: string, patch: Partial<WorkRun>) => void;
  advanceHelpers: (id: string) => void;
  revealWork: (id: string) => void;
  tasksFromWork: (id: string) => void;
  noteFromWork: (id: string) => void;
  addSkill: (skill: Skill) => void;
  addProfile: (name: string) => void;
  switchProfile: (id: string) => void;
  tickSite: (host: string, seconds: number) => void;
  addBlocked: (n: number) => void;
  startFocus: () => void;
  endFocus: (allowance?: boolean) => void;
  allowFive: () => void;
  allowanceUntil: number | null;
  clearSample: () => void;
  dismissWelcome: () => void;
  skills: Skill[];
};

export type ZephStore = ZephState & ZephActions;

function rollDay(state: ZephState): Partial<ZephState> {
  const key = dayKey();
  if (state.dayKey === key) return {};
  return { dayKey: key, blockedToday: 0, seconds: {}, focusedSeconds: 0 };
}

function visibleTabs(state: Pick<ZephState, "tabs" | "profileId" | "privateOn" | "spaceId">, spaceOnly = true) {
  return state.tabs.filter(
    (t) =>
      t.profileId === state.profileId &&
      t.private === state.privateOn &&
      (!spaceOnly || t.spaceId === state.spaceId),
  );
}

export const useZeph = create<ZephStore>()(
  persist(
    (set, get) => ({
      ...initialState(),
      skills: SKILLS,
      reloadFlag: 0,
      allowanceUntil: null,
      setOverlay: (overlay) => set({ overlay }),
      setMode: (mode) => set({ mode, overlay: null }),
      setSpace: (spaceId) => {
        const state = get();
        const tabs = visibleTabs({ ...state, spaceId });
        set({
          spaceId,
          activeId: tabs[0]?.id ?? state.activeId,
          overlay: null,
        });
      },
      addSpace: (name) => {
        const state = get();
        const space: Space = {
          id: uid(),
          profileId: state.profileId,
          name: name.trim() || "Space",
          mark: (name.trim()[0] || "S").toUpperCase(),
        };
        const tab = freshProfileTabs(state.profileId, space.id);
        if (state.privateOn) tab.private = true;
        set({
          spaces: [...state.spaces, space],
          tabs: [...state.tabs, tab],
          spaceId: space.id,
          activeId: tab.id,
          overlay: null,
        });
      },
      patchSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),
      toggleExtension: (id) =>
        set({
          extensions: get().extensions.map((ext) => (ext.id === id ? { ...ext, on: !ext.on } : ext)),
        }),
      setActive: (id) =>
        set({
          activeId: id,
          overlay: null,
          tabs: get().tabs.map((t) => (t.id === id ? { ...t, lastActive: Date.now(), sleeping: false } : t)),
        }),
      newTab: (opts) => {
        const state = get();
        const tab = freshProfileTabs(state.profileId, opts?.spaceId ?? state.spaceId);
        tab.private = opts?.private ?? state.privateOn;
        set({ tabs: [...state.tabs, tab], activeId: tab.id, overlay: null, mode: "browse" });
      },
      closeTab: (id) => {
        const state = get();
        const nextTabs = state.tabs.filter((t) => t.id !== id);
        const room = visibleTabs({ ...state, tabs: nextTabs });
        let tabs = nextTabs;
        let activeId = state.activeId;
        if (room.length === 0) {
          const tab = freshProfileTabs(state.profileId, state.spaceId);
          tab.private = state.privateOn;
          tabs = [...nextTabs, tab];
          activeId = tab.id;
        } else if (state.activeId === id) {
          activeId = room[room.length - 1]!.id;
        }
        set({ tabs, activeId });
      },
      togglePin: (id) =>
        set({ tabs: get().tabs.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t)) }),
      wake: (id) =>
        set({
          tabs: get().tabs.map((t) => (t.id === id ? { ...t, sleeping: false, lastActive: Date.now() } : t)),
        }),
      go: (snap, opts) => {
        const state = get();
        const day = rollDay(state);
        const tabs = state.tabs.map((tab) => {
          if (tab.id !== state.activeId) return tab;
          const entries = opts?.replace ? tab.entries.slice(0, tab.index) : tab.entries.slice(0, tab.index + 1);
          const next = [...entries, snap].slice(-12);
          return {
            ...tab,
            entries: next,
            index: next.length - 1,
            sleeping: false,
            lastActive: Date.now(),
            cards: false,
          };
        });
        const hist: Hist[] =
          snap.kind === "home" || state.privateOn
            ? state.history
            : [
                {
                  id: uid(),
                  profileId: state.profileId,
                  title: snap.title,
                  url: snap.url,
                  host: snap.host || hostOf(snap.url),
                  at: Date.now(),
                  private: false,
                },
                ...state.history,
              ].slice(0, 40);
        const hidden = snap.paragraphs.filter((p) => /^sponsored\b/i.test(p)).length;
        set({
          ...day,
          tabs,
          history: hist,
          blockedToday: (day.blockedToday ?? state.blockedToday) + (state.settings.blocker ? snap.blocked + hidden : 0),
        });
      },
      back: () => {
        const state = get();
        if (state.overlay) {
          set({ overlay: state.overlay === "note" ? "notes" : null });
          return;
        }
        if (state.mode === "work") {
          set({ mode: "browse" });
          return;
        }
        set({
          tabs: state.tabs.map((tab) =>
            tab.id === state.activeId && tab.index > 0
              ? { ...tab, index: tab.index - 1, sleeping: false, lastActive: Date.now() }
              : tab,
          ),
        });
      },
      forward: () =>
        set({
          tabs: get().tabs.map((tab) =>
            tab.id === get().activeId && tab.index < tab.entries.length - 1
              ? { ...tab, index: tab.index + 1, lastActive: Date.now() }
              : tab,
          ),
        }),
      requestReload: () => set({ reloadFlag: get().reloadFlag + 1 }),
      setCards: (on) =>
        set({
          tabs: get().tabs.map((t) => (t.id === get().activeId ? { ...t, cards: on } : t)),
        }),
      togglePrivate: () => {
        const state = get();
        const next = !state.privateOn;
        if (!next) {
          const tabs = state.tabs.filter((t) => !t.private);
          const room = tabs.filter((t) => t.profileId === state.profileId && t.spaceId === state.spaceId);
          let activeId = room.find((t) => t.id === state.activeId)?.id ?? room[0]?.id;
          let all = tabs;
          if (!activeId) {
            const tab = freshProfileTabs(state.profileId, state.spaceId);
            all = [...tabs, tab];
            activeId = tab.id;
          }
          set({ privateOn: false, tabs: all, activeId, history: state.history.filter((h) => !h.private) });
          return;
        }
        const tab = freshProfileTabs(state.profileId, state.spaceId);
        tab.private = true;
        set({ privateOn: true, tabs: [...state.tabs, tab], activeId: tab.id, overlay: null });
      },
      addTask: (text, extra) => {
        const parsed = parseTask(text);
        if (!parsed.title) return;
        const task: Task = {
          id: uid(),
          profileId: get().profileId,
          title: parsed.title,
          due: parsed.due,
          priority: parsed.priority,
          status: "todo",
          list: extra?.list || "Inbox",
          notes: "",
          linkedUrl: extra?.linkedUrl || "",
          agent: extra?.agent || false,
          subtasks: [],
          sample: false,
        };
        set({ tasks: [task, ...get().tasks] });
      },
      setTaskStatus: (id, status) =>
        set({ tasks: get().tasks.map((t) => (t.id === id ? { ...t, status } : t)) }),
      toggleSubtask: (taskId, subId) =>
        set({
          tasks: get().tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  subtasks: t.subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s)),
                }
              : t,
          ),
        }),
      removeTask: (id) => set({ tasks: get().tasks.filter((t) => t.id !== id) }),
      addNote: (title, body) => {
        const note: Note = {
          id: uid(),
          profileId: get().profileId,
          title: title?.trim() || "Untitled note",
          body: body ?? "",
          pinned: false,
          updatedAt: Date.now(),
          sample: false,
        };
        set({ notes: [note, ...get().notes], openNoteId: note.id, overlay: "note" });
        return note.id;
      },
      patchNote: (id, patch) =>
        set({
          notes: get().notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)),
        }),
      openNote: (id) => set({ openNoteId: id, overlay: id ? "note" : "notes" }),
      removeNote: (id) =>
        set({ notes: get().notes.filter((n) => n.id !== id), openNoteId: null, overlay: "notes" }),
      keepPage: () => {
        const state = get();
        const tab = state.tabs.find((t) => t.id === state.activeId);
        if (!tab) return;
        const snap = snapOf(tab);
        if (snap.kind === "home") return;
        const item: KeptPage = {
          id: uid(),
          profileId: state.profileId,
          title: snap.title,
          url: snap.url,
          host: snap.host,
          paragraphs: snap.paragraphs.slice(0, 8),
          savedAt: Date.now(),
        };
        set({ kept: [item, ...state.kept].slice(0, 30) });
      },
      removeKept: (id) => set({ kept: get().kept.filter((k) => k.id !== id) }),
      pushAsk: (message) => set({ ask: [...get().ask, message].slice(-24) }),
      clearAsk: () => set({ ask: [] }),
      startWork: (run) => set({ works: [run, ...get().works].slice(0, 12), activeWorkId: run.id, mode: "work", overlay: null }),
      patchWork: (id, patch) =>
        set({ works: get().works.map((w) => (w.id === id ? { ...w, ...patch } : w)) }),
      advanceHelpers: (id) =>
        set({
          works: get().works.map((w) => {
            if (w.id !== id || w.status !== "running") return w;
            let moved = false;
            const helpers = w.helpers.map((h) => {
              if (!moved && h.shown < h.pages.length) {
                moved = true;
                return { ...h, shown: h.shown + 1 };
              }
              return h;
            });
            return { ...w, helpers };
          }),
        }),
      revealWork: (id) =>
        set({
          works: get().works.map((w) => {
            if (w.id !== id) return w;
            return {
              ...w,
              status: w.approval ? "approval" : "done",
              helpers: w.helpers.map((h) => ({ ...h, shown: h.pages.length })),
            };
          }),
        }),
      tasksFromWork: (id) => {
        const work = get().works.find((w) => w.id === id);
        if (!work) return;
        const made: Task[] = work.tasks.map((title) => ({
          id: uid(),
          profileId: get().profileId,
          title,
          due: null,
          priority: "normal" as Priority,
          status: "todo" as TaskStatus,
          list: "From Work",
          notes: work.title,
          linkedUrl: "",
          agent: true,
          subtasks: [],
          sample: false,
        }));
        set({ tasks: [...made, ...get().tasks], overlay: "tasks", mode: "browse" });
      },
      noteFromWork: (id) => {
        const work = get().works.find((w) => w.id === id);
        if (!work) return;
        const body = [work.summary, "", ...work.tasks.map((t) => `- ${t}`)].join("\n");
        get().addNote(work.title || "Work note", body);
      },
      addSkill: (skill) => set({ skills: [...get().skills, skill] }),
      addProfile: (name) => {
        const profile: Profile = {
          id: uid(),
          name: name.trim() || "Profile",
          mark: (name.trim()[0] || "Z").toUpperCase(),
        };
        const space: Space = { id: uid(), profileId: profile.id, name: "Personal", mark: profile.mark };
        const tab = freshProfileTabs(profile.id, space.id);
        set({
          profiles: [...get().profiles, profile],
          spaces: [...get().spaces, space],
          tabs: [...get().tabs, tab],
          profileId: profile.id,
          spaceId: space.id,
          activeId: tab.id,
          privateOn: false,
          overlay: null,
          mode: "browse",
        });
      },
      switchProfile: (id) => {
        const state = get();
        const spaces = state.spaces.filter((s) => s.profileId === id);
        const spaceId = spaces[0]?.id;
        if (!spaceId) return;
        const tabs = state.tabs.filter((t) => t.profileId === id && !t.private && t.spaceId === spaceId);
        let all = state.tabs;
        let activeId = tabs[0]?.id;
        if (!activeId) {
          const tab = freshProfileTabs(id, spaceId);
          all = [...state.tabs, tab];
          activeId = tab.id;
        }
        set({ profileId: id, spaceId, activeId, tabs: all, privateOn: false, overlay: null, mode: "browse" });
      },
      tickSite: (host, seconds) => {
        if (!host || host === "Zephium") return;
        const state = get();
        const day = rollDay(state);
        const base = day.seconds ?? state.seconds;
        const focused = state.focusUntil && state.focusUntil > Date.now();
        set({
          ...day,
          seconds: { ...base, [host]: (base[host] ?? 0) + seconds },
          focusedSeconds: (day.focusedSeconds ?? state.focusedSeconds) + (focused ? seconds : 0),
        });
      },
      addBlocked: (n) => set({ blockedToday: get().blockedToday + n }),
      startFocus: () => {
        const mins = get().settings.focusMinutes;
        set({ focusUntil: Date.now() + mins * 60_000, allowanceUntil: null });
      },
      endFocus: () => set({ focusUntil: null, allowanceUntil: null }),
      allowFive: () => set({ allowanceUntil: Date.now() + 5 * 60_000 }),
      clearSample: () =>
        set({
          tasks: get().tasks.filter((t) => !t.sample),
          notes: get().notes.filter((n) => !n.sample),
          blockedToday: 0,
        }),
      dismissWelcome: () => set({ settings: { ...get().settings, welcome: false } }),
    }),
    {
      name: "zephium-android",
      version: 1,
      skipHydration: true,
      partialize: (state) => {
        const {
          setOverlay: _a,
          setMode: _b,
          setSpace: _c,
          addSpace: _d,
          patchSettings: _e,
          toggleExtension: _f,
          setActive: _g,
          newTab: _h,
          closeTab: _i,
          togglePin: _j,
          wake: _k,
          go: _l,
          back: _m,
          forward: _n,
          requestReload: _o,
          setCards: _p,
          togglePrivate: _q,
          addTask: _r,
          setTaskStatus: _s,
          toggleSubtask: _t,
          removeTask: _u,
          addNote: _v,
          patchNote: _w,
          openNote: _x,
          removeNote: _y,
          keepPage: _z,
          removeKept: _aa,
          pushAsk: _ab,
          clearAsk: _ac,
          startWork: _ad,
          patchWork: _ae,
          advanceHelpers: _af,
          revealWork: _ag,
          tasksFromWork: _ah,
          noteFromWork: _ai,
          addSkill: _aj,
          addProfile: _ak,
          switchProfile: _al,
          tickSite: _am,
          addBlocked: _an,
          startFocus: _ao,
          endFocus: _ap,
          allowFive: _aq,
          clearSample: _ar,
          dismissWelcome: _as,
          reloadFlag: _at,
          ...rest
        } = state;
        return rest;
      },
    },
  ),
);

export function activeTab(state: ZephStore): Tab | undefined {
  return state.tabs.find((t) => t.id === state.activeId);
}

export function currentSnap(state: ZephStore): Snap {
  const tab = activeTab(state);
  return tab ? snapOf(tab) : HOME;
}

export function extensionOn(list: Extension[], id: string): boolean {
  return list.find((e) => e.id === id)?.on ?? false;
}

export function profileSpaces(state: ZephStore): Space[] {
  return state.spaces.filter((s) => s.profileId === state.profileId);
}

export function spaceTabs(state: ZephStore): Tab[] {
  return state.tabs.filter(
    (t) => t.profileId === state.profileId && t.private === state.privateOn && t.spaceId === state.spaceId,
  );
}
