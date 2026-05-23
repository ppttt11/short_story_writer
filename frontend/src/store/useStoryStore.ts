import { create } from 'zustand';
import type { Project, Chapter, Character, Bible, EditorMode } from '@/types';

const DEFAULT_BIBLE: Bible = {
  characters: [],
  setting: '',
  outline: '',
  hook: '',
};

function freshProject(): Project {
  return {
    title: '未命名作品',
    bible: JSON.parse(JSON.stringify(DEFAULT_BIBLE)),
    chapters: [],
    messages: [],
    outlineContent: '',
    nextChapterNum: 1,
  };
}

// ---- localStorage keys ----
const LS_KEY_API = 'lingjing_api_key';
const LS_KEY_REASONER = 'lingjing_use_reasoner';
const LS_KEY_PROJECT = 'lingjing_project';

export interface StoryStore {
  // --- State ---
  apiKey: string;
  useReasoner: boolean;
  project: Project;
  editorMode: EditorMode;
  currentChapterId: string | null;
  isGenerating: boolean;
  totalTokens: number;
  expandedChapter: string | null;
  isApiModalOpen: boolean;

  // --- Actions ---
  // API Key
  setApiKey: (key: string) => void;
  setUseReasoner: (use: boolean) => void;
  toggleApiModal: (open?: boolean) => void;

  // Bible / Settings
  addCharacter: (char: Character) => void;
  updateCharacter: (index: number, field: keyof Character, value: string) => void;
  deleteCharacter: (index: number) => void;
  setBibleField: <K extends keyof Bible>(field: K, value: Bible[K]) => void;
  getBibleContext: () => string;

  // Chapters
  setChapters: (chapters: Chapter[]) => void;
  updateChapter: (id: string, updates: Partial<Chapter>) => void;
  addChapter: (chapter: Chapter) => void;
  mergeParsedChapters: (parsed: Chapter[]) => void;

  // Editor
  setEditorMode: (mode: EditorMode) => void;
  setCurrentChapterId: (id: string | null) => void;
  setExpandedChapter: (id: string | null) => void;
  appendOutlineContent: (text: string) => void;
  appendChapterContent: (id: string, text: string) => void;

  // Project
  clearProject: () => void;
  setProjectOutline: (content: string) => void;
  incrementNextChapterNum: () => void;

  // Generation state
  setIsGenerating: (val: boolean) => void;
  addTokens: (count: number) => void;

  // Messages
  pushMessage: (msg: { role: 'user' | 'assistant'; content: string }) => void;

  // Persistence
  loadFromStorage: () => void;
  saveToStorage: () => void;

  // Getter helper (for non-reactive reads)
  getState: () => {
    apiKey: string;
    project: Project;
    editorMode: EditorMode;
    currentChapterId: string | null;
    isGenerating: boolean;
    totalTokens: number;
    expandedChapter: string | null;
    useReasoner: boolean;
  };
}

export const useStoryStore = create<StoryStore>((set, get) => ({
  // ---- Initial state ----
  apiKey: '',
  useReasoner: true,
  project: freshProject(),
  editorMode: 'outline',
  currentChapterId: null,
  isGenerating: false,
  totalTokens: 0,
  expandedChapter: null,
  isApiModalOpen: false,

  // ---- API Key ----
  setApiKey: (key) => {
    set({ apiKey: key });
    localStorage.setItem(LS_KEY_API, key);
  },
  setUseReasoner: (use) => {
    set({ useReasoner: use });
    localStorage.setItem(LS_KEY_REASONER, use ? 'true' : 'false');
  },
  toggleApiModal: (open) => set({ isApiModalOpen: open ?? !get().isApiModalOpen }),

  // ---- Bible ----
  addCharacter: (char) =>
    set((s) => ({
      project: {
        ...s.project,
        bible: { ...s.project.bible, characters: [...s.project.bible.characters, char] },
      },
    })),
  updateCharacter: (index, field, value) =>
    set((s) => {
      const chars = [...s.project.bible.characters];
      if (chars[index]) chars[index] = { ...chars[index], [field]: value };
      return { project: { ...s.project, bible: { ...s.project.bible, characters: chars } } };
    }),
  deleteCharacter: (index) =>
    set((s) => ({
      project: {
        ...s.project,
        bible: {
          ...s.project.bible,
          characters: s.project.bible.characters.filter((_, i) => i !== index),
        },
      },
    })),
  setBibleField: (field, value) =>
    set((s) => ({
      project: { ...s.project, bible: { ...s.project.bible, [field]: value } },
    })),
  getBibleContext: () => {
    const { project } = get();
    const b = project.bible;
    let ctx = '【故事设定】\n';
    if (b.characters.length > 0) {
      ctx += '人物：\n';
      b.characters.forEach((c) => {
        ctx += `- ${c.name}（${c.role}）：${c.traits}\n`;
      });
    }
    if (b.setting) ctx += `世界观：${b.setting}\n`;
    if (b.outline) ctx += `核心主线：${b.outline}\n`;
    if (b.hook) ctx += `风格基调：${b.hook}\n`;
    if (project.chapters.length > 0) {
      ctx += '\n【章节细纲】\n';
      project.chapters.forEach((ch) => {
        if (ch.outline) ctx += `${ch.title}细纲：${ch.outline}\n`;
      });
    }
    return ctx;
  },

  // ---- Chapters ----
  setChapters: (chapters) =>
    set((s) => ({ project: { ...s.project, chapters } })),
  updateChapter: (id, updates) =>
    set((s) => ({
      project: {
        ...s.project,
        chapters: s.project.chapters.map((ch) =>
          ch.id === id ? { ...ch, ...updates } : ch
        ),
      },
    })),
  addChapter: (chapter) =>
    set((s) => ({
      project: { ...s.project, chapters: [...s.project.chapters, chapter] },
    })),
  mergeParsedChapters: (parsed) =>
    set((s) => {
      const merged = [...s.project.chapters];
      parsed.forEach((pc, idx) => {
        if (merged[idx]) {
          merged[idx] = { ...merged[idx], outline: pc.outline, title: pc.title };
        } else {
          merged.push(pc);
        }
      });
      // Re-number
      merged.forEach((ch, i) => {
        ch.number = i + 1;
        ch.id = 'ch-' + (i + 1);
      });
      return { project: { ...s.project, chapters: merged } };
    }),

  // ---- Editor ----
  setEditorMode: (mode) => set({ editorMode: mode }),
  setCurrentChapterId: (id) => set({ currentChapterId: id }),
  setExpandedChapter: (id) => set({ expandedChapter: id }),
  appendOutlineContent: (text) =>
    set((s) => ({
      project: { ...s.project, outlineContent: s.project.outlineContent + text },
    })),
  appendChapterContent: (id, text) =>
    set((s) => ({
      project: {
        ...s.project,
        chapters: s.project.chapters.map((ch) =>
          ch.id === id ? { ...ch, content: ch.content + text } : ch
        ),
      },
    })),

  // ---- Project ----
  clearProject: () =>
    set({
      project: freshProject(),
      editorMode: 'outline',
      currentChapterId: null,
      expandedChapter: null,
    }),
  setProjectOutline: (content) =>
    set((s) => ({
      project: { ...s.project, outlineContent: content },
    })),
  incrementNextChapterNum: () =>
    set((s) => ({
      project: { ...s.project, nextChapterNum: s.project.nextChapterNum + 1 },
    })),

  // ---- Generation ----
  setIsGenerating: (val) => set({ isGenerating: val }),
  addTokens: (count) =>
    set((s) => ({ totalTokens: s.totalTokens + count })),

  // ---- Messages ----
  pushMessage: (msg) =>
    set((s) => ({
      project: { ...s.project, messages: [...s.project.messages, msg] },
    })),

  // ---- Persistence ----
  loadFromStorage: () => {
    const apiKey = localStorage.getItem(LS_KEY_API) || '';
    const useReasoner = localStorage.getItem(LS_KEY_REASONER) !== 'false';
    set({ apiKey, useReasoner });

    try {
      const raw = localStorage.getItem(LS_KEY_PROJECT);
      if (raw) {
        const data = JSON.parse(raw);
        if (data.project) {
          const p = data.project;
          // Ensure fields
          if (!p.bible.setting) p.bible.setting = '';
          if (!p.bible.outline) p.bible.outline = '';
          if (!p.bible.hook) p.bible.hook = '';
          if (!p.messages) p.messages = [];
          if (!p.chapters) p.chapters = [];
          p.chapters.forEach((ch: Chapter) => {
            if (ch.outline === undefined) ch.outline = '';
          });
          if (!p.outlineContent) p.outlineContent = '';
          if (!p.nextChapterNum) p.nextChapterNum = 1;
          set({ project: p });
        }
        if (data.totalTokens) set({ totalTokens: data.totalTokens });
      }
    } catch {
      // ignore corrupt data
    }
  },
  saveToStorage: () => {
    try {
      const { project, totalTokens } = get();
      localStorage.setItem(
        LS_KEY_PROJECT,
        JSON.stringify({ project, totalTokens })
      );
    } catch {
      // storage full or unavailable
    }
  },

  // ---- Getter ----
  getState: () => {
    const s = get();
    return {
      apiKey: s.apiKey,
      project: s.project,
      editorMode: s.editorMode,
      currentChapterId: s.currentChapterId,
      isGenerating: s.isGenerating,
      totalTokens: s.totalTokens,
      expandedChapter: s.expandedChapter,
      useReasoner: s.useReasoner,
    };
  },
}));
