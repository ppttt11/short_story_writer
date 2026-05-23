'use client';

import { useState } from 'react';
import { useStoryStore } from '@/store/useStoryStore';
import { FilePlus, FileText, Brain, PenLine, Trash2, CheckCircle, Loader, Circle, ChevronDown, RefreshCw } from 'lucide-react';
import type { Chapter } from '@/types';
import { apiChat, apiChatStream } from '@/lib/api';
import { loadPrompt } from '@/lib/prompts';

function toChineseNum(n: number): string {
  const nums = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  if (n <= 10) return nums[n];
  return String(n);
}

function getWordCount(content: string): number {
  return content.replace(/\s/g, '').length;
}

/** Parse chapter headings from Markdown outline output */
function parseChaptersFromOutline(text: string): Chapter[] {
  const headingRegex = /(?:^|\n)\s*(?:#{1,4}\s*)?\*{0,2}\s*(第[一二三四五六七八九十\d]+章)\s*[：:]\s*([^\n]*)/gm;
  const simpleRegex = /(?:^|\n)\s*(?:#{1,4}\s*)?\*{0,2}\s*(第[一二三四五六七八九十\d]+章)\s*[：:]?\s*([^\n]*)/gm;

  const matches: { index: number; title: string; subtitle: string }[] = [];
  let m: RegExpExecArray | null;

  // Try strict matching first (with subtitle), fallback to simple
  while ((m = headingRegex.exec(text)) !== null) {
    matches.push({ index: m.index, title: m[1], subtitle: m[2].trim() });
  }
  if (matches.length === 0) {
    while ((m = simpleRegex.exec(text)) !== null) {
      matches.push({ index: m.index, title: m[1], subtitle: (m[2] || '').trim() });
    }
  }
  if (matches.length === 0) return [];

  return matches.map((match, idx) => {
    const startIdx = match.index + text.slice(match.index).indexOf('\n');
    const endIdx = idx < matches.length - 1 ? matches[idx + 1].index : text.length;
    const sectionContent = text.slice(startIdx, endIdx).trim();

    const outline = sectionContent
      .replace(/^[#*\-•·]\s*/gm, '')
      .replace(/\*\*/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    const title = match.subtitle
      ? match.title + '：' + match.subtitle
      : match.title;

    return {
      id: 'ch-' + (idx + 1),
      title,
      content: '',
      status: 'pending' as const,
      number: idx + 1,
      outline,
    };
  });
}

export default function Sidebar() {
  const project = useStoryStore((s) => s.project);
  const currentChapterId = useStoryStore((s) => s.currentChapterId);
  const isGenerating = useStoryStore((s) => s.isGenerating);
  const apiKey = useStoryStore((s) => s.apiKey);
  const expandedChapter = useStoryStore((s) => s.expandedChapter);
  const editorMode = useStoryStore((s) => s.editorMode);
  const useReasoner = useStoryStore((s) => s.useReasoner);

  const setEditorMode = useStoryStore((s) => s.setEditorMode);
  const setCurrentChapterId = useStoryStore((s) => s.setCurrentChapterId);
  const setExpandedChapter = useStoryStore((s) => s.setExpandedChapter);
  const clearProject = useStoryStore((s) => s.clearProject);
  const updateChapter = useStoryStore((s) => s.updateChapter);
  const setIsGenerating = useStoryStore((s) => s.setIsGenerating);
  const setProjectOutline = useStoryStore((s) => s.setProjectOutline);
  const addChapter = useStoryStore((s) => s.addChapter);
  const setChapters = useStoryStore((s) => s.setChapters);
  const incrementNextChapterNum = useStoryStore((s) => s.incrementNextChapterNum);
  const getBibleContext = useStoryStore((s) => s.getBibleContext);
  const pushMessage = useStoryStore((s) => s.pushMessage);
  const appendOutlineContent = useStoryStore((s) => s.appendOutlineContent);

  const hasOutline = !!project.outlineContent;
  const allDone = project.chapters.length > 0 && project.chapters.every((c) => c.status === 'done');
  const doneCount = project.chapters.filter((c) => c.status === 'done').length;

  const handleGenerateOutline = async () => {
    if (isGenerating || !apiKey) return;
    setIsGenerating(true);
    setProjectOutline('');
    pushMessage({ role: 'assistant', content: '正在生成大纲...' });

    try {
      const systemPrompt = await loadPrompt('outline-system');
      const bibleCtx = getBibleContext();

      // Use non-streaming for outline (supports R1 reasoning model)
      const content = await apiChat(
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `请根据以下设定生成小说大纲：\n\n${bibleCtx || '请自由创作一个爽文故事大纲，包含世界观、主角设定和核心矛盾。'}` },
        ],
        apiKey,
        useReasoner ? 'deepseek-reasoner' : 'deepseek-chat'
      );

      setProjectOutline(content);

      // Parse Markdown chapters from outline output
      const parsedChapters = parseChaptersFromOutline(content);

      if (parsedChapters.length > 0) {
        // Merge: update outlines from new parse, preserve written content
        const existingChapters = [...project.chapters];
        parsedChapters.forEach((pc, idx) => {
          const existing = existingChapters[idx];
          if (existing) {
            existingChapters[idx] = { ...existing, outline: pc.outline, title: pc.title };
          } else {
            existingChapters.push(pc);
          }
        });
        // Re-number
        existingChapters.forEach((ch, i) => {
          ch.number = i + 1;
          ch.id = 'ch-' + (i + 1);
        });
        setChapters(existingChapters);
      } else if (project.chapters.length === 0) {
        // Fallback: generic 5 chapters
        const fallback: Chapter[] = [];
        for (let i = 1; i <= 5; i++) {
          fallback.push({
            id: 'ch-' + i,
            title: `第${toChineseNum(i)}章`,
            content: '',
            status: 'pending' as const,
            number: i,
            outline: '',
          });
        }
        setChapters(fallback);
      }

      pushMessage({ role: 'assistant', content: '大纲生成完成！点击左侧章节开始创作。' });
    } catch (err: any) {
      pushMessage({ role: 'assistant', content: `大纲生成失败：${err.message}` });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateChapter = async () => {
    if (isGenerating || !apiKey) return;
    setIsGenerating(true);

    const num = project.nextChapterNum;
    const chId = 'ch-' + num;
    const chTitle = `第${toChineseNum(num)}章`;

    addChapter({
      id: chId,
      title: chTitle,
      content: '',
      status: 'generating',
      number: num,
      outline: '',
    });

    setCurrentChapterId(chId);
    setEditorMode('chapter');

    pushMessage({ role: 'assistant', content: `正在撰写${chTitle}...` });

    try {
      const systemPrompt = await loadPrompt('chapter-system');
      const bibleCtx = getBibleContext();
      const prevChapters = project.chapters
        .filter((c) => c.number < num && c.content)
        .map((c) => `【${c.title}】\n${c.content.slice(0, 500)}...`)
        .join('\n\n');

      const userMsg = `【当前设定】\n${bibleCtx}\n\n【本章细纲】\n${project.chapters.find((c) => c.id === chId)?.outline || '请根据故事发展自然推进'}\n\n${prevChapters ? `【前情提要】\n${prevChapters}\n\n` : ''}请撰写${chTitle}。`;

      let fullContent = '';
      await apiChatStream(
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMsg },
        ],
        apiKey,
        (token) => {
          fullContent += token;
          useStoryStore.getState().appendChapterContent(chId, token);
        },
        'deepseek-chat'
      );

      updateChapter(chId, { status: 'done' });
      incrementNextChapterNum();
      pushMessage({ role: 'assistant', content: `${chTitle} 完成！共 ${getWordCount(fullContent)} 字。` });
    } catch (err: any) {
      updateChapter(chId, { status: 'pending' });
      pushMessage({ role: 'assistant', content: `${chTitle} 生成失败：${err.message}` });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleClearProject = () => {
    if (!confirm('确定清空当前项目？所有内容将被删除。')) return;
    clearProject();
  };

  const handleLoadOutline = () => {
    setEditorMode('outline');
    setCurrentChapterId(null);
  };

  const handleLoadChapter = (ch: Chapter) => {
    setEditorMode('chapter');
    setCurrentChapterId(ch.id);
  };

  const handleRegenerate = async (idx: number) => {
    const ch = project.chapters[idx];
    if (!ch || !apiKey || isGenerating) return;
    setIsGenerating(true);
    updateChapter(ch.id, { status: 'generating', content: '' });
    pushMessage({ role: 'assistant', content: `正在重新撰写${ch.title}...` });

    try {
      const systemPrompt = await loadPrompt('chapter-system');
      const bibleCtx = getBibleContext();

      const userMsg = `【当前设定】\n${bibleCtx}\n\n【本章细纲】\n${ch.outline || '请根据故事发展自然推进'}\n\n请重新撰写${ch.title}。`;

      let fullContent = '';
      await apiChatStream(
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMsg },
        ],
        apiKey,
        (token) => {
          fullContent += token;
          useStoryStore.getState().appendChapterContent(ch.id, token);
        },
        'deepseek-chat'
      );

      updateChapter(ch.id, { status: 'done' });
      pushMessage({ role: 'assistant', content: `${ch.title} 重写完成！共 ${getWordCount(fullContent)} 字。` });
    } catch (err: any) {
      updateChapter(ch.id, { status: 'pending' });
      pushMessage({ role: 'assistant', content: `${ch.title} 重写失败：${err.message}` });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <aside className="w-64 flex flex-col shrink-0">
      <div className="px-3 pb-2 pt-2 flex justify-between items-center">
        <span className="font-semibold text-[13px] text-gray-500 uppercase tracking-widest">
          大纲结构
        </span>
        <button
          onClick={handleClearProject}
          className="text-gray-400 hover:text-[#007AFF] ios-btn"
          title="新建项目"
        >
          <FilePlus className="w-4 h-4" />
        </button>
      </div>

      {/* Outline Entry */}
      <div
        onClick={handleLoadOutline}
        className={`flex items-center px-3 py-2 rounded-xl cursor-pointer transition-colors mb-1 ${
          editorMode === 'outline' && !currentChapterId
            ? 'bg-[#007AFF]/10'
            : 'text-gray-400 hover:bg-gray-100/60'
        }`}
      >
        <FileText className="w-4 h-4 mr-2 shrink-0" />
        <span className="text-[13px] truncate">故事大纲</span>
        <span className="ml-auto">
          {hasOutline && <CheckCircle className="w-3.5 h-3.5 text-green-500" />}
        </span>
      </div>

      {/* Chapter List */}
      <div className="flex-1 overflow-y-auto px-1 space-y-0.5">
        {project.chapters.map((ch, idx) => {
          const isActive = currentChapterId === ch.id;
          const wc = getWordCount(ch.content);
          const isExpanded = expandedChapter === ch.id;

          const StatusIcon = ch.status === 'done' ? CheckCircle : ch.status === 'generating' ? Loader : Circle;
          const statusColor = ch.status === 'done' ? 'text-green-500' : ch.status === 'generating' ? 'text-[#007AFF]' : 'text-gray-300';

          return (
            <div key={ch.id} className={`chapter-item-wrapper mb-0.5 ${isActive ? 'bg-[#007AFF]/10' : ''}`}>
              <div
                onClick={() => handleLoadChapter(ch)}
                className="flex items-center px-2 py-1.5 rounded-xl cursor-pointer transition-colors hover:bg-gray-100/60"
              >
                <span className="ch-number mr-1 text-[11px] text-[#8e8e93] min-w-[16px]">{ch.number}.</span>
                <StatusIcon className={`w-3 h-3 mr-1.5 shrink-0 ${statusColor}`} />
                <input
                  className="bg-transparent border-none text-[13px] font-medium text-[#1D1D1F] outline-none flex-1 min-w-[30px] px-1 rounded transition-colors hover:bg-black/5 focus:bg-[#007AFF]/10"
                  value={ch.title}
                  onChange={(e) => updateChapter(ch.id, { title: e.target.value || `第${toChineseNum(ch.number)}章` })}
                  onClick={(e) => e.stopPropagation()}
                  spellCheck={false}
                />
                {wc > 0 && (
                  <span className="text-[11px] text-gray-400 ml-1 shrink-0">
                    {wc < 10000 ? wc : (wc / 1000).toFixed(1) + 'k'}字
                  </span>
                )}
                {ch.status === 'done' && (
                  <button
                    onClick={(e) => { e.stopPropagation(); handleRegenerate(idx); }}
                    className="ml-0.5 text-gray-300 hover:text-red-400 ios-btn shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedChapter(isExpanded ? null : ch.id);
                  }}
                  className="ml-0.5 text-gray-300 hover:text-gray-500 ios-btn shrink-0"
                >
                  <ChevronDown className={`w-3 h-3 transition-transform duration-150 ${isExpanded ? '' : '-rotate-90'}`} />
                </button>
              </div>
              {isExpanded && (
                <div className="px-3 pb-2 pt-0.5">
                  <textarea
                    className="w-full text-[12px] leading-relaxed text-[#8e8e93] bg-[#f7f7f9] border border-transparent rounded-lg p-2 min-h-[50px] resize-vertical outline-none transition-all focus:border-[#007AFF] focus:bg-white font-inherit"
                    placeholder="章节细纲（可编辑，Agent 将读取此内容进行创作）"
                    value={ch.outline || ''}
                    onChange={(e) => updateChapter(ch.id, { outline: e.target.value })}
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pipeline Status */}
      {hasOutline && !isGenerating && (
        <div className="px-3 py-1 text-[11px] text-gray-400 text-center">
          {allDone ? '✅ 全部完成' : project.chapters.length > 0 ? `📖 ${doneCount}/${project.chapters.length} 章` : '📋 大纲已就绪'}
        </div>
      )}

      {/* Pipeline Actions */}
      <div className="px-1 pt-2 space-y-1.5 border-t border-gray-100 mt-2">
        <button
          onClick={handleGenerateOutline}
          disabled={isGenerating || !apiKey}
          className="ios-btn w-full flex items-center justify-center space-x-1.5 px-3 py-2 text-sm font-medium text-white bg-[#007AFF] rounded-xl hover:bg-blue-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isGenerating ? (
            <span className="loading-spinner" />
          ) : (
            <Brain className="w-4 h-4" />
          )}
          <span>{isGenerating ? '生成中...' : '生成大纲'}</span>
        </button>
        <button
          onClick={handleGenerateChapter}
          disabled={isGenerating || !apiKey || !hasOutline || allDone}
          className="ios-btn w-full flex items-center justify-center space-x-1.5 px-3 py-2 text-sm font-medium text-[#007AFF] bg-white border border-[#007AFF]/30 rounded-xl hover:bg-blue-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isGenerating ? (
            <span className="loading-spinner" />
          ) : (
            <PenLine className="w-4 h-4" />
          )}
          <span>{isGenerating ? '生成中...' : '撰写下一章'}</span>
        </button>
        <button
          onClick={handleClearProject}
          className="ios-btn w-full flex items-center justify-center space-x-1.5 px-3 py-1.5 text-xs font-medium text-gray-400 hover:text-red-500 rounded-xl transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>清空项目</span>
        </button>
      </div>
    </aside>
  );
}
