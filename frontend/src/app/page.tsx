'use client';

import { useEffect } from 'react';
import { useStoryStore } from '@/store/useStoryStore';
import Header from '@/components/layout/Header';
import Sidebar from '@/components/layout/Sidebar';
import EditorPanel from '@/components/editor/EditorPanel';
import ChatPanel from '@/components/chat/ChatPanel';
import StoryBiblePanel from '@/components/bible/StoryBiblePanel';
import ApiKeyModal from '@/components/modal/ApiKeyModal';

export default function Home() {
  const loadFromStorage = useStoryStore((s) => s.loadFromStorage);
  const saveToStorage = useStoryStore((s) => s.saveToStorage);

  useEffect(() => {
    loadFromStorage();
  }, [loadFromStorage]);

  // Auto-save every 5 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      saveToStorage();
    }, 5000);
    return () => clearInterval(interval);
  }, [saveToStorage]);

  // Ctrl+S to save
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        saveToStorage();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [saveToStorage]);

  return (
    <div className="flex flex-col h-full bg-[#F2F2F7] text-[#1D1D1F] overflow-hidden selection:bg-blue-200">
      <Header />
      <main className="flex flex-1 overflow-hidden p-4 gap-4">
        <Sidebar />
        <section className="flex-1 flex flex-col min-w-0 gap-4">
          <EditorPanel />
          <ChatPanel />
        </section>
        <StoryBiblePanel />
      </main>
      <ApiKeyModal />
    </div>
  );
}
