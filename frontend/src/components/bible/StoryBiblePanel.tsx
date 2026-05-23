'use client';

import { useState } from 'react';
import { useStoryStore } from '@/store/useStoryStore';
import { UserPlus, X, RefreshCw } from 'lucide-react';
import { apiChat } from '@/lib/api';
import { loadPrompt } from '@/lib/prompts';

export default function StoryBiblePanel() {
  const bible = useStoryStore((s) => s.project.bible);
  const totalTokens = useStoryStore((s) => s.totalTokens);
  const addCharacter = useStoryStore((s) => s.addCharacter);
  const updateCharacter = useStoryStore((s) => s.updateCharacter);
  const deleteCharacter = useStoryStore((s) => s.deleteCharacter);
  const setBibleField = useStoryStore((s) => s.setBibleField);
  const apiKey = useStoryStore((s) => s.apiKey);
  const project = useStoryStore((s) => s.project);

  const [syncing, setSyncing] = useState(false);

  const handleSync = async () => {
    if (syncing || !apiKey) return;
    setSyncing(true);

    try {
      const editorContent = project.outlineContent;
      const chapterContents = project.chapters
        .filter((c) => c.content)
        .map((c) => `【${c.title}】\n${c.content.slice(0, 1000)}`)
        .join('\n\n');

      // Include recent user messages for context
      const recentUser = project.messages.filter((m) => m.role === 'user').slice(-3);
      const userMessages = recentUser.length > 0
        ? '【近期用户输入】\n' + recentUser.map((m) => m.content).join('\n')
        : '';

      const sourceText = [editorContent, chapterContents, userMessages].filter(Boolean).join('\n\n');
      if (!sourceText.trim()) {
        setSyncing(false);
        return;
      }

      const systemPrompt = await loadPrompt('sync-bible');
      const existingBible = JSON.stringify({
        characters: bible.characters,
        setting: bible.setting || null,
        outline: bible.outline || null,
        hook: bible.hook || null,
      });

      const response = await apiChat(
        [
          {
            role: 'system',
            content: systemPrompt,
          },
          { role: 'user', content: `现有设定：\n${existingBible}\n\n---\n\n新内容：\n${sourceText}` },
        ],
        apiKey,
        'deepseek-chat'
      );

      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.characters?.length) {
          parsed.characters.forEach((c: any) => addCharacter(c));
        }
        if (parsed.setting_update) setBibleField('setting', parsed.setting_update);
        if (parsed.outline_update) setBibleField('outline', parsed.outline_update);
        if (parsed.hook_update) setBibleField('hook', parsed.hook_update);
      }
    } catch {
      // silent fail for sync
    } finally {
      setSyncing(false);
    }
  };

  return (
    <aside className="w-72 flex flex-col shrink-0 gap-4 overflow-y-auto pb-4">
      {/* Characters */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200/50 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[13px] font-semibold text-gray-500 uppercase tracking-widest">
            人物图鉴
          </h3>
          <div className="flex items-center space-x-1">
            <button
              onClick={() => addCharacter({ name: '新角色', role: '待定', traits: '待补充特征描述' })}
              className="text-gray-400 hover:text-[#007AFF] ios-btn"
            >
              <UserPlus className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div id="character-list" className="space-y-2 flex-1">
          {bible.characters.length === 0 ? (
            <p className="text-[13px] text-gray-400 text-center py-4">暂无人物</p>
          ) : (
            bible.characters.map((char, idx) => (
              <div
                key={idx}
                className="p-3 bg-[#F5F5F7] rounded-xl transition-all group"
              >
                <div className="flex justify-between items-start mb-1">
                  <input
                    className="font-semibold text-[#1D1D1F] text-[14px] bg-transparent border-b border-transparent focus:border-gray-300 outline-none w-2/5"
                    value={char.name}
                    onChange={(e) => updateCharacter(idx, 'name', e.target.value)}
                  />
                  <div className="flex items-center space-x-1">
                    <span className="text-[11px] px-2 py-0.5 bg-white text-gray-600 rounded-md shadow-sm border border-gray-100">
                      {char.role}
                    </span>
                    <button
                      onClick={() => deleteCharacter(idx)}
                      className="text-gray-300 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity ios-btn"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <input
                  className="text-[12px] text-gray-500 bg-transparent border-b border-transparent focus:border-gray-300 outline-none w-full"
                  value={char.traits}
                  onChange={(e) => updateCharacter(idx, 'traits', e.target.value)}
                />
              </div>
            ))
          )}
        </div>
      </div>

      {/* Core Setting */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200/50 editable-card">
        <h3 className="text-[13px] font-semibold text-gray-500 uppercase tracking-widest mb-2">
          核心设定
        </h3>
        <textarea
          className="w-full bg-transparent border border-transparent hover:border-gray-200/50 focus:border-[#007AFF] focus:bg-white transition-all rounded-lg p-2 text-[14px] leading-relaxed text-[#1D1D1F] min-h-[60px] resize-none outline-none"
          placeholder="世界观、力量体系、核心矛盾..."
          value={bible.setting}
          onChange={(e) => setBibleField('setting', e.target.value)}
        />
      </div>

      {/* Core Plot */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200/50 editable-card">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-[13px] font-semibold text-gray-500 uppercase tracking-widest">
            故事主线
          </h3>
          <button
            onClick={handleSync}
            disabled={syncing || !apiKey}
            className="ios-btn flex items-center space-x-1 px-2 py-1 text-[11px] text-gray-400 hover:text-[#007AFF] rounded-lg transition-colors disabled:opacity-40"
            title="从编辑区内容提取设定，同步更新人物/设定/主线/风格"
          >
            <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? '提取中...' : '同步'}</span>
          </button>
        </div>
        <textarea
          className="w-full bg-transparent border border-transparent hover:border-gray-200/50 focus:border-[#007AFF] focus:bg-white transition-all rounded-lg p-2 text-[14px] leading-relaxed text-[#1D1D1F] min-h-[60px] resize-none outline-none"
          placeholder="一句话概括故事主线..."
          value={bible.outline}
          onChange={(e) => setBibleField('outline', e.target.value)}
        />
      </div>

      {/* Style & Tone */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200/50 editable-card">
        <h3 className="text-[13px] font-semibold text-gray-500 uppercase tracking-widest mb-2">
          风格与基调
        </h3>
        <textarea
          className="w-full bg-transparent border border-transparent hover:border-gray-200/50 focus:border-[#007AFF] focus:bg-white transition-all rounded-lg p-2 text-[14px] leading-relaxed text-[#1D1D1F] min-h-[60px] resize-none outline-none"
          placeholder="爽点类型、情绪基调、文风要求..."
          value={bible.hook}
          onChange={(e) => setBibleField('hook', e.target.value)}
        />
      </div>

      {/* Token Usage */}
      <div className="bg-white/60 rounded-2xl p-3 shadow-sm border border-gray-200/30">
        <div className="flex justify-between text-[11px] text-gray-400">
          <span>本次会话 Token</span>
          <span>{totalTokens.toLocaleString()}</span>
        </div>
      </div>
    </aside>
  );
}
