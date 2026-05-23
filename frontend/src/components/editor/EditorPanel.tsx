'use client';

import { useStoryStore } from '@/store/useStoryStore';
import { Anchor } from 'lucide-react';

export default function EditorPanel() {
  const project = useStoryStore((s) => s.project);
  const editorMode = useStoryStore((s) => s.editorMode);
  const currentChapterId = useStoryStore((s) => s.currentChapterId);
  const setProjectOutline = useStoryStore((s) => s.setProjectOutline);
  const updateChapter = useStoryStore((s) => s.updateChapter);

  const isOutline = editorMode === 'outline' && !currentChapterId;
  const title = isOutline
    ? '故事大纲'
    : currentChapterId
      ? (project.chapters.find((c) => c.id === currentChapterId)?.title ?? '编辑区')
      : '编辑区';

  const content = isOutline
    ? project.outlineContent
    : currentChapterId
      ? (project.chapters.find((c) => c.id === currentChapterId)?.content ?? '')
      : '';

  const placeholder = isOutline
    ? '大纲将在生成后显示在此处...'
    : '等待生成内容...';

  const handleChange = (value: string) => {
    if (isOutline) {
      setProjectOutline(value);
    } else if (currentChapterId) {
      updateChapter(currentChapterId, { content: value });
    }
  };

  const handleInsertHook = () => {
    if (!currentChapterId) return;
    const ch = project.chapters.find((c) => c.id === currentChapterId);
    if (ch && ch.status === 'done') {
      const newContent = ch.content + '\n\n【断章钩子：此处插入悬念，吸引读者看下一章】';
      updateChapter(currentChapterId, { content: newContent });
    }
  };

  return (
    <section className="flex-1 flex flex-col min-w-0 bg-white rounded-2xl shadow-sm border border-gray-200/50 overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-6 py-2 border-b border-gray-100">
        <span className="text-[13px] font-medium text-gray-400">{title}</span>
        <div className="flex items-center space-x-2">
          <button
            onClick={handleInsertHook}
            className="ios-btn text-[11px] px-2 py-1 text-gray-400 hover:text-[#007AFF] rounded-lg transition-colors"
            title="插入断章钩子提示"
          >
            <Anchor className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 overflow-y-auto p-8 md:p-12 flex justify-center">
        <div className="w-full max-w-2xl min-h-full">
          <textarea
            className="w-full min-h-full resize-none textarea-focus text-[#1D1D1F] leading-[1.9] font-[Noto_Serif_SC] text-[16px] bg-transparent"
            placeholder={placeholder}
            value={content}
            onChange={(e) => handleChange(e.target.value)}
          />
        </div>
      </div>
    </section>
  );
}
