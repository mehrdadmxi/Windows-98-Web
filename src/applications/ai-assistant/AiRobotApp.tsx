import React, { useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { Win98Icon } from '../../components/icons/Win98Icons';
import { useOSStore } from '../../state/useOSStore';
import { vfs } from '../../filesystem/vfs';
import { soundEngine } from '../../utils/sounds';
import { getProfileStorageKey } from '../../utils/userProfiles';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  error?: boolean;
}

type AiModel = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';

const CHAT_BASE_KEY = 'win98_ai_chat_v1';

const WELCOME_MSG: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'سلام! من PixelBot هستم — دستیار هوش مصنوعی شما داخل ویندوز.\nمی‌تونی به فارسی یا انگلیسی هر سوالی داری بپرسی (برنامه‌نویسی، ترجمه، خلاصه‌سازی، ایده‌پردازی و...).',
  timestamp: Date.now(),
};

const QUICK_PROMPTS = [
  'یک جوک برنامه‌نویسی بگو',
  'تفاوت ویندوز ۹۸ و ۲۰۰۰ چیه؟',
  'یک متن کوتاه برای یادداشت روزانه بنویس',
  'Write a haiku about retro computers',
];

function loadChatHistory(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(CHAT_BASE_KEY));
    if (!raw) return [WELCOME_MSG];
    const parsed = JSON.parse(raw) as ChatMessage[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [WELCOME_MSG];
  } catch {
    return [WELCOME_MSG];
  }
}

function saveChatHistory(messages: ChatMessage[]) {
  try {
    localStorage.setItem(getProfileStorageKey(CHAT_BASE_KEY), JSON.stringify(messages.slice(-50)));
  } catch {}
}

export const AiRobotApp: React.FC<{ win: WindowInstance }> = () => {
  const userName = useOSStore((s) => s.preferences.userName || 'User');
  const bumpVfsVersion = useOSStore((s) => s.bumpVfsVersion);
  const showMessage = useOSStore((s) => s.showMessage);

  const [messages, setMessages] = useState<ChatMessage[]>(loadChatHistory);
  const [input, setInput] = useState('');
  const [model, setModel] = useState<AiModel>('gemini-4-hydrogen');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    saveChatHistory(messages);
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: Date.now(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    soundEngine.play('click');

    try {
      const payloadMessages = nextMessages
        .filter((m) => m.id !== 'welcome' && !m.error)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: payloadMessages, model }),
      });

      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };

      if (!res.ok || !data.reply) {
        const errText = data.error || `Request failed (${res.status}).`;
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: errText,
            timestamp: Date.now(),
            error: true,
          },
        ]);
        soundEngine.play('error');
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply!,
          timestamp: Date.now(),
        },
      ]);
      soundEngine.play('info');
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'اتصال به سرور هوش مصنوعی برقرار نشد. لطفاً دوباره تلاش کنید.',
          timestamp: Date.now(),
          error: true,
        },
      ]);
      soundEngine.play('error');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setMessages([WELCOME_MSG]);
    soundEngine.play('click');
  };

  const handleSaveToDocs = async () => {
    const content = messages
      .filter((m) => !m.error)
      .map((m) => `[${m.role === 'user' ? userName : 'PixelBot AI'} - ${new Date(m.timestamp).toLocaleTimeString()}]\n${m.text}`)
      .join('\n\n-------------------------\n\n');

    const docs = vfs.resolvePath('C:\\My Documents');
    const parentId = docs?.id ?? 'drive-c';
    const fileName = `PixelBot Chat ${new Date().toISOString().slice(0, 10)}.txt`;
    await vfs.createFile(parentId, fileName, content);
    bumpVfsVersion();
    showMessage({
      title: 'PixelBot AI',
      message: `Saved conversation to C:\\My Documents\\${fileName}.`,
      severity: 'info',
    });
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    }).catch(() => {});
  };

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 border-b border-[var(--win-shadow)] shadow-[0_1px_0_var(--win-highlight)] shrink-0">
        <div className="flex items-center gap-2">
          <Win98Icon name="ai-robot" size={24} />
          <div className="leading-tight">
            <div className="font-bold text-[12px]">PixelBot AI</div>
            <div className="text-[10px] text-[#404040]">Free AI Assistant • Profile: {userName}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <select
            value={model}
            onChange={(e) => setModel(e.target.value as AiModel)}
            className="win98-sunken bg-white px-1 py-0.5 text-[11px]"
            title="Select free AI model"
          >
            <option value="gemini-4-hydrogen">Standard (Hydrogen)</option>
            <option value="gemini-3.5-flash-lite">Fast (Flash Lite)</option>
          </select>
          <button type="button" className="win98-btn px-2 py-0.5 text-[11px]" onClick={handleSaveToDocs}>
            Save
          </button>
          <button type="button" className="win98-btn px-2 py-0.5 text-[11px]" onClick={handleClear}>
            Clear
          </button>
        </div>
      </div>

      {/* Chat History */}
      <div className="win98-sunken flex-1 m-2 mb-1 bg-white p-2.5 overflow-y-auto space-y-2.5">
        {messages.map((m) => {
          const isUser = m.role === 'user';
          return (
            <div
              key={m.id}
              className={`flex gap-2 items-start ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!isUser && <Win98Icon name="ai-robot" size={20} className="mt-0.5" />}
              <div
                className={`max-w-[82%] px-2.5 py-1.5 border text-[12px] leading-relaxed ${
                  m.error
                    ? 'bg-[#fff0f0] border-[#cc0000] text-[#7a0000]'
                    : isUser
                      ? 'bg-[#dce8ff] border-[#316ac5] text-[#000]'
                      : 'bg-[#f4f6fa] border-[#808080] text-[#000]'
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-0.5 text-[9px] text-[#555]">
                  <span className="font-bold">{isUser ? userName : 'PixelBot AI'}</span>
                  <div className="flex items-center gap-1.5">
                    <span>{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {!isUser && !m.error && (
                      <button
                        type="button"
                        onClick={() => handleCopy(m.id, m.text)}
                        className="underline hover:text-[#000080] cursor-pointer"
                      >
                        {copiedId === m.id ? 'Copied' : 'Copy'}
                      </button>
                    )}
                  </div>
                </div>
                <div dir="auto" className="whitespace-pre-wrap break-words">
                  {m.text}
                </div>
              </div>
              {isUser && <Win98Icon name="users" size={18} className="mt-0.5" />}
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 text-[11px] text-[#000080] px-1">
            <Win98Icon name="ai-robot" size={18} className="animate-bounce" />
            <span>PixelBot is thinking...</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Starter Prompts */}
      {messages.length <= 2 && (
        <div className="px-2 pb-1 flex flex-wrap gap-1 shrink-0">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              dir="auto"
              disabled={loading}
              onClick={() => void sendMessage(prompt)}
              className="win98-btn px-2 py-0.5 text-[10px]"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Input Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="flex gap-1.5 px-2 pb-2 pt-1 shrink-0"
      >
        <input
          type="text"
          dir="auto"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          placeholder="پیام خود را بنویسید... / Ask PixelBot anything..."
          className="win98-sunken bg-white flex-1 px-2 py-1 text-[12px]"
          autoFocus
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="win98-btn win98-btn-default px-4 py-1 font-bold text-[11px] disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
};

export default AiRobotApp;
