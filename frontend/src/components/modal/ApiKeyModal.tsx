'use client';

import { useStoryStore } from '@/store/useStoryStore';
import { useState, useEffect } from 'react';

export default function ApiKeyModal() {
  const isOpen = useStoryStore((s) => s.isApiModalOpen);
  const apiKey = useStoryStore((s) => s.apiKey);
  const useReasoner = useStoryStore((s) => s.useReasoner);
  const setApiKey = useStoryStore((s) => s.setApiKey);
  const setUseReasoner = useStoryStore((s) => s.setUseReasoner);
  const toggleApiModal = useStoryStore((s) => s.toggleApiModal);

  const [localKey, setLocalKey] = useState(apiKey);
  const [localReasoner, setLocalReasoner] = useState(useReasoner);

  useEffect(() => {
    if (isOpen) {
      setLocalKey(apiKey);
      setLocalReasoner(useReasoner);
    }
  }, [isOpen, apiKey, useReasoner]);

  const handleSave = () => {
    setApiKey(localKey);
    setUseReasoner(localReasoner);
    toggleApiModal(false);
  };

  const handleCancel = () => {
    toggleApiModal(false);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 transition-opacity duration-300"
      onClick={handleCancel}
    >
      <div
        className="bg-white/90 backdrop-blur-xl rounded-[24px] shadow-2xl w-full max-w-sm p-6 transform scale-100 transition-transform duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-xl font-semibold text-center text-[#1D1D1F] mb-2">
          配置 API Key
        </h2>
        <p className="text-[13px] text-center text-gray-500 mb-6 leading-relaxed">
          您的密钥仅存储在本地设备。
          <br />
          我们不会收集任何隐私数据。
        </p>

        <input
          type="password"
          placeholder="sk-..."
          className="w-full bg-[#767680]/10 border border-transparent rounded-xl px-4 py-3 mb-4 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50 text-center text-[15px]"
          value={localKey}
          onChange={(e) => setLocalKey(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); }}
        />

        <label className="flex items-center justify-center space-x-2 text-[13px] text-gray-400 mb-4">
          <input
            type="checkbox"
            checked={localReasoner}
            onChange={(e) => setLocalReasoner(e.target.checked)}
            className="rounded border-gray-300 text-[#007AFF] focus:ring-[#007AFF]/30"
          />
          <span>大纲生成使用 R1 推理模型</span>
        </label>

        <div className="flex flex-col space-y-2">
          <button
            onClick={handleSave}
            className="w-full py-3 text-[17px] font-semibold text-white bg-[#007AFF] rounded-xl ios-btn"
          >
            保存至本地
          </button>
          <button
            onClick={handleCancel}
            className="w-full py-3 text-[17px] font-medium text-[#007AFF] bg-transparent rounded-xl ios-btn"
          >
            取消
          </button>
        </div>
      </div>
    </div>
  );
}
