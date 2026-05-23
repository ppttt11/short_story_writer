'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useStoryStore } from '@/store/useStoryStore';
import { ArrowUp, MessageCircle, Brain } from 'lucide-react';
import { apiChatStreamFull, apiChat } from '@/lib/api';
import { loadPrompt } from '@/lib/prompts';
import type { StreamChunk } from '@/lib/api';

export default function ChatPanel() {
  const messages = useStoryStore((s) => s.project.messages);
  const isGenerating = useStoryStore((s) => s.isGenerating);
  const pushMessage = useStoryStore((s) => s.pushMessage);
  const apiKey = useStoryStore((s) => s.apiKey);
  const getBibleContext = useStoryStore((s) => s.getBibleContext);
  const setIsGenerating = useStoryStore((s) => s.setIsGenerating);
  const addCharacter = useStoryStore((s) => s.addCharacter);
  const setBibleField = useStoryStore((s) => s.setBibleField);

  const [input, setInput] = useState('');
  const [streamingContent, setStreamingContent] = useState('');
  const [reasoningContent, setReasoningContent] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages, streamingContent, reasoningContent]);

  // Background extraction from user chat messages
  const extractSettings = useCallback(async (userText: string) => {
    if (!apiKey) return;
    try {
      const systemPrompt = await loadPrompt('extraction-system');
      const data = await apiChat(
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userText },
        ],
        apiKey,
        'deepseek-chat',
        { jsonMode: true, temperature: 0.1, maxTokens: 1024 }
      );

      const jsonMatch = data.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return;
      const result = JSON.parse(jsonMatch[0]);

      if (result.characters?.length) {
        const store = useStoryStore.getState();
        const existing = store.project.bible.characters;
        for (const ch of result.characters) {
          if (!ch.name || ch.name === '佚名' || ch.name === '未知') continue;
          const exists = existing.some(
            (c: any) => c.name.includes(ch.name) || ch.name.includes(c.name)
          );
          if (!exists) {
            addCharacter({ name: ch.name, role: ch.role || '未知', traits: ch.traits || '待补充' });
          }
        }
      }
      if (result.setting_update) {
        const store = useStoryStore.getState();
        const current = store.project.bible.setting;
        if (!current) {
          setBibleField('setting', result.setting_update);
        } else if (!current.includes(result.setting_update.slice(0, 20))) {
          setBibleField('setting', current + '\n' + result.setting_update);
        }
      }
      if (result.outline_update && !useStoryStore.getState().project.bible.outline) {
        setBibleField('outline', result.outline_update);
      }
      if (result.hook_update && !useStoryStore.getState().project.bible.hook) {
        setBibleField('hook', result.hook_update);
      }
    } catch {
      // silent fail for extraction
    }
  }, [apiKey, addCharacter, setBibleField]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || isGenerating) return;

    setInput('');
    pushMessage({ role: 'user', content: text });
    setIsGenerating(true);
    setStreamingContent('');
    setReasoningContent('');

    // Background extraction
    extractSettings(text);

    try {
      const systemPrompt = await loadPrompt('chat-system');
      const bibleCtx = getBibleContext();
      const contextMsg = bibleCtx
        ? `当前故事设定：\n${bibleCtx}\n\n---\n请结合以上故事设定回答用户的问题或指令。`
        : '';

      const fullPrompt = systemPrompt + (contextMsg ? '\n\n' + contextMsg : '');

      abortRef.current = new AbortController();

      let fullContent = '';
      let lastReasoning = '';

      await apiChatStreamFull(
        [
          { role: 'system', content: fullPrompt },
          ...messages.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
          { role: 'user', content: text },
        ],
        apiKey,
        (chunk: StreamChunk) => {
          if (chunk.type === 'reasoning') {
            lastReasoning += chunk.content;
            setReasoningContent(lastReasoning);
          } else {
            fullContent += chunk.content;
            setStreamingContent(fullContent);
          }
        },
        'deepseek-chat',
        { signal: abortRef.current.signal }
      );

      pushMessage({ role: 'assistant', content: fullContent });
      setStreamingContent('');
      setReasoningContent('');
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        pushMessage({ role: 'assistant', content: `错误：${err.message}` });
      }
    } finally {
      setIsGenerating(false);
      setStreamingContent('');
      abortRef.current = null;
    }
  }, [input, isGenerating, apiKey, messages, pushMessage, getBibleContext, setIsGenerating, extractSettings]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
    // Ctrl+Enter also sends
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="h-72 bg-white/80 backdrop-blur-md flex flex-col shrink-0 border-t border-gray-100/50">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-2">
        <span className="text-[12px] font-semibold text-gray-400 uppercase tracking-wider">
          Agent 助理
        </span>
        {isGenerating && (
          <span className="text-[11px] text-[#007AFF]">生成中...</span>
        )}
      </div>

      {/* Messages */}
      <div ref={containerRef} className="flex-1 overflow-y-auto px-6 pb-2 space-y-3">
        {messages.length === 0 && !streamingContent ? (
          <div className="flex justify-center py-8">
            <div className="text-center">
              <MessageCircle className="w-8 h-8 text-gray-200 mx-auto mb-2" />
              <p className="text-[13px] text-gray-300">
                在下方输入灵感，或点击左侧「生成大纲」开始创作
              </p>
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={idx}
                  className={`flex msg-fade-in ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'bg-[#007AFF] text-white rounded-[20px] rounded-br-sm'
                        : 'bg-[#E9E9EB] text-[#1D1D1F] rounded-[20px] rounded-bl-sm'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })}
            {reasoningContent && (
              <div className="flex justify-start msg-fade-in">
                <div className="max-w-[85%]">
                  <div className="flex items-center space-x-1 mb-1 text-[11px] text-gray-400">
                    <Brain className="w-3 h-3" />
                    <span>推理过程</span>
                  </div>
                  <div className="text-[13px] text-[#8e8e93] bg-[#F2F2F7] rounded-xl p-3 whitespace-pre-wrap leading-relaxed max-h-[200px] overflow-y-auto">
                    {reasoningContent}
                  </div>
                </div>
              </div>
            )}
            {streamingContent && (
              <div className="flex justify-start msg-fade-in">
                <div className="max-w-[85%] px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap bg-[#E9E9EB] text-[#1D1D1F] rounded-[20px] rounded-bl-sm">
                  {streamingContent}
                  <span className="inline-block w-[2px] h-[1em] bg-[#007AFF] ml-0.5 animate-pulse" />
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Input */}
      <div className="p-4 bg-white/90 backdrop-blur-xl">
        <div className="relative flex items-center bg-[#767680]/10 rounded-full border border-transparent focus-within:border-gray-300 focus-within:bg-white transition-all shadow-sm">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            type="text"
            placeholder="输入灵感、设定或指令... (Ctrl+Enter 发送)"
            className="w-full bg-transparent pl-5 pr-12 py-3 text-[15px] focus:outline-none"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isGenerating || !apiKey}
            className="absolute right-1.5 p-2 text-white bg-[#007AFF] rounded-full ios-btn shadow-sm disabled:opacity-50 disabled:bg-gray-400"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
