'use client';

import { useStoryStore } from '@/store/useStoryStore';
import { HardDrive, Key } from 'lucide-react';

export default function Header() {
  const apiKey = useStoryStore((s) => s.apiKey);
  const toggleApiModal = useStoryStore((s) => s.toggleApiModal);

  return (
    <header className="flex items-center justify-between h-14 px-6 bg-white/70 backdrop-blur-xl border-b border-gray-200/50 shrink-0 z-20">
      <div className="flex items-center space-x-2">
        <h1 className="font-semibold text-[17px] tracking-tight">
          蓝创
        </h1>
      </div>

      <div className="flex items-center space-x-4">
        <button
          className="ios-btn flex items-center space-x-1.5 px-3 py-1.5 text-sm font-medium text-gray-500 hover:text-gray-900 rounded-full transition-colors"
          title="数据自动保存在本地"
        >
          <HardDrive className="w-4 h-4" />
          <span>已保存</span>
        </button>

        <button
          onClick={() => toggleApiModal()}
          className={`ios-btn flex items-center space-x-1.5 px-4 py-1.5 text-sm font-medium rounded-full shadow-sm transition-colors ${
            apiKey
              ? 'bg-[#F5F5F7] text-gray-900'
              : 'bg-[#007AFF] text-white hover:bg-blue-600'
          }`}
        >
          <Key className="w-4 h-4" />
          <span>{apiKey ? '已配置' : '配置 Key'}</span>
        </button>
      </div>
    </header>
  );
}
