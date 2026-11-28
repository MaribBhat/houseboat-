import React, { useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useSite } from '../../context/SiteContext';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

const QUICK_PROMPTS = [
  'What are check-in and check-out times?',
  'Which room categories do you offer?',
  'Can you arrange Srinagar airport transfer?',
  'Tell me about dining and Kahwa service.',
];

export function ConciergeWidget() {
  const { data } = useSite();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Welcome aboard New Bombay Heritage Group Of HouseBoats (Ghat No. 9, Dal Lake). Ask about our Budget Standard & Deluxe cedar cabins, 12:00 PM check-in/out, 24-hour dining, or share dates (YYYY-MM-DD) to check live availability.',
    },
  ]);

  const hotelName = data?.settings.hotel_name || 'New Bombay Heritage Group Of HouseBoats';

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;
    const nextHistory = [...messages, { role: 'user' as const, text: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setSending(true);
    try {
      const res = await apiFetch<{ reply: string }>('/api/concierge', {
        method: 'POST',
        body: JSON.stringify({ message: trimmed, history: nextHistory.slice(-6) }),
      });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply }]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            err?.message ||
            `I could not reach the concierge service right now. Please contact our reception directly at ${data?.settings.phone || 'the front desk'}.`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Guest Concierge"
          className="fixed bottom-[70px] md:bottom-5 right-3 md:right-5 z-40 h-10 md:h-11 px-3 md:px-3.5 bg-[#123F38] text-[#F7F3EC] border border-[#B79A65]/40 shadow-lg flex items-center gap-2 text-xs tracking-[0.12em] uppercase hover:bg-[#172B3A] transition-colors cursor-pointer"
        >
          <MessageSquare className="w-4 h-4 text-[#B79A65]" />
          <span className="hidden sm:inline">Concierge</span>
        </button>
      )}

      {open && (
        <aside
          aria-label="Guest Concierge"
          className="fixed bottom-16 md:bottom-6 right-4 md:right-6 z-50 w-[calc(100vw-2rem)] sm:w-96 max-h-[75vh] bg-[#F7F3EC] border border-[#252724]/18 shadow-2xl flex flex-col"
        >
          <div className="bg-[#172B3A] text-[#F7F3EC] px-5 py-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] tracking-[0.18em] uppercase text-[#B79A65]">Guest Concierge</p>
              <p className="font-serif text-lg leading-tight">{hotelName}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Guest Concierge"
              className="h-9 w-9 flex items-center justify-center text-[#EDE6DA]/80 hover:text-[#FFFFFF] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[240px] max-h-[380px]">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`text-sm leading-relaxed whitespace-pre-line p-3.5 ${
                  m.role === 'user'
                    ? 'ml-8 bg-[#123F38] text-[#F7F3EC]'
                    : 'mr-6 bg-[#FFFFFF] border border-[#252724]/10 text-[#252724]'
                }`}
              >
                {m.text}
              </div>
            ))}
            {sending && (
              <div className="mr-6 bg-[#FFFFFF] border border-[#252724]/10 p-3 text-xs text-[#77746C]">
                Checking verified hotel details…
              </div>
            )}
          </div>

          <div className="px-4 py-2 border-t border-[#252724]/10 flex flex-wrap gap-1.5 bg-[#EDE6DA]/50">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                className="text-[11px] text-left px-2.5 py-1 border border-[#252724]/15 bg-[#FFFFFF] text-[#252724] hover:border-[#123F38] transition-colors cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="p-3 border-t border-[#252724]/12 bg-[#FFFFFF] flex gap-2">
            <label htmlFor="concierge-input" className="sr-only">
              Ask the hotel concierge
            </label>
            <input
              id="concierge-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about rooms, policies, or dates…"
              className="flex-1 h-10 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15 text-[#252724] focus:border-[#123F38] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="h-10 w-10 flex items-center justify-center bg-[#123F38] text-[#F7F3EC] hover:bg-[#172B3A] disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
