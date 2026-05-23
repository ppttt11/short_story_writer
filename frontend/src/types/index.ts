export interface Character {
  name: string;
  role: string;
  traits: string;
}

export interface Bible {
  characters: Character[];
  setting: string;
  outline: string;
  hook: string;
}

export interface Chapter {
  id: string;
  title: string;
  content: string;
  status: 'pending' | 'generating' | 'done';
  number: number;
  outline: string;
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export interface Project {
  title: string;
  bible: Bible;
  chapters: Chapter[];
  messages: Message[];
  outlineContent: string;
  nextChapterNum: number;
}

export type EditorMode = 'outline' | 'chapter';
