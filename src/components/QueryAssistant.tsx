import React, { useEffect, useRef, useState } from 'react';
import { Check, Mail, MessageSquare, Phone, Send, Sparkles, X } from 'lucide-react';
import { STORE_CONTACT } from '../data/catalog';
import { getTranslations } from '../i18n/translations';
import type { AssistantClientAction, LanguageCode, ServiceMode } from '../types/atelier';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  actionsTaken?: string[];
}

const STARTER_PROMPTS = [
  'Add 2m Giza white shirt sample to my bag',
  'Design a men’s 3-piece suit with peak lapel',
  'Book a home visit measurement for tomorrow',
  'Switch website language to Hindi',
];

interface QueryAssistantProps {
  lang: LanguageCode;
  serviceMode: ServiceMode;
  ownerToken?: string | null;
  cartCount: number;
  cartSummary: string[];
  onExecuteActions: (actions: AssistantClientAction[]) => void;
  onRefreshState: () => Promise<void>;
}

const TOOL_LABELS: Record<string, string> = {
  search_cloth_catalog: 'Searched cloths & styles',
  set_language: 'Changed site language',
  set_service_mode: 'Updated visit mode',
  navigate_to_section: 'Opened section',
  add_cloth_sample_to_bag: 'Added sample to bag',
  customize_garment: 'Configured outfit design',
  book_appointment: 'Saved appointment booking',
  save_measurement_profile: 'Saved measurement card',
  submit_order_request: 'Submitted tailoring request',
  lookup_store_records: 'Checked store records',
};

export const QueryAssistant: React.FC<QueryAssistantProps> = ({
  lang,
  serviceMode,
  ownerToken,
  cartCount,
  cartSummary,
  onExecuteActions,
  onRefreshState,
}) => {
  const t = getTranslations(lang);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hello from Idrisian Bros! I am your full AI Tailoring Assistant. Ask me to recommend cloth types or samples, design any men’s, women’s, or kids’ outfit, add items to your bag, book a home or Lucknow shop visit, check saved orders, or switch languages — or contact ${STORE_CONTACT.email} / 8853584405.`,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  const sendQuery = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome' && m.role !== 'error')
      .slice(-8)
      .map((m) => ({
        role: m.role === 'user' ? ('user' as const) : ('model' as const),
        text: m.text,
      }));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(ownerToken ? { Authorization: `Bearer ${ownerToken}` } : {}),
        },
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          context: {
            lang,
            serviceMode,
            cartCount,
            cartSummary,
          },
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        error?: string;
        clientActions?: AssistantClientAction[];
        stateUpdated?: boolean;
        executedTools?: string[];
      };

      if (!res.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'error',
            text:
              data.error ||
              `Please reach our tailoring desk directly at ${STORE_CONTACT.email} or 8853584405.`,
          },
        ]);
        return;
      }

      if (Array.isArray(data.clientActions) && data.clientActions.length > 0) {
        onExecuteActions(data.clientActions);
      }
      if (data.stateUpdated) {
        await onRefreshState();
      }

      const readableActions = Array.from(
        new Set(
          (data.executedTools || []).map((toolName) => TOOL_LABELS[toolName] || toolName)
        )
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply!,
          actionsTaken: readableActions.length > 0 ? readableActions : undefined,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          text: `Unable to reach the AI assistant right now. Connect directly with ${STORE_CONTACT.email} or call 8853584405.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const lastUserQuestion =
    [...messages].reverse().find((m) => m.role === 'user')?.text ||
    'Inquiry for Idrisian Bros';

  const mailtoRedirect = `mailto:${STORE_CONTACT.email}?subject=${encodeURIComponent(
    'Idrisian Bros — Customer Query'
  )}&body=${encodeURIComponent(`Hello Idrisian Bros,\n\nMy query: ${lastUserQuestion}\n`)}`;

  const whatsappRedirect = `https://wa.me/918853584405?text=${encodeURIComponent(
    `Hello Idrisian Bros, I have a query: ${lastUserQuestion}`
  )}`;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed right-5 bottom-5 z-40 inline-flex items-center gap-2 rounded-lg bg-[#1B271F] px-4 py-3 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-[#27392D]"
        >
          <Sparkles className="h-4 w-4" />
          <span>{t.assistantBtn} · AI</span>
        </button>
      )}

      {open && (
        <div
          className="fixed right-4 bottom-4 z-50 flex h-[540px] w-[calc(100vw-2rem)] max-w-md flex-col overflow-hidden rounded-xl border border-[#CEC7BA] bg-white shadow-2xl"
          role="dialog"
          aria-label="Idrisian Bros AI Assistant"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#DCD6CC] bg-[#1B271F] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-white/90" />
              <div>
                <p className="font-display text-lg font-semibold leading-tight">{t.assistantTitle}</p>
                <p className="text-[11px] text-white/80">{t.assistantSub}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close AI assistant"
              className="flex h-8 w-8 items-center justify-center rounded-md text-white/85 hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Direct Contact Redirect Strip */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#DCD6CC] bg-[#F5F3F0] px-3 py-2">
            <a
              href={mailtoRedirect}
              className="inline-flex items-center gap-1 rounded-md border border-[#CEC7BA] bg-white px-2 py-1 text-[11px] font-medium text-[#141916] hover:bg-[#ECE8E2]"
            >
              <Mail className="h-3 w-3 text-[#1B271F]" />
              <span>Email {STORE_CONTACT.email}</span>
            </a>
            <a
              href="tel:+918853584405"
              className="inline-flex items-center gap-1 rounded-md border border-[#CEC7BA] bg-white px-2 py-1 font-mono-tabular text-[11px] font-medium text-[#141916] hover:bg-[#ECE8E2]"
            >
              <Phone className="h-3 w-3 text-[#1B271F]" />
              <span>8853584405</span>
            </a>
            <a
              href={whatsappRedirect}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-[#1B271F]/30 bg-white px-2 py-1 text-[11px] font-medium text-[#1B271F] hover:bg-[#ECE8E2]"
            >
              <span>WhatsApp</span>
            </a>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-lg px-3.5 py-2.5 leading-relaxed whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'ml-8 bg-[#1B271F] text-white'
                    : msg.role === 'error'
                      ? 'mr-4 border border-amber-200 bg-amber-50 text-[#141916]'
                      : 'mr-6 border border-[#DCD6CC] bg-[#F5F3F0] text-[#141916]'
                }`}
              >
                <div>{msg.text}</div>
                {msg.actionsTaken && msg.actionsTaken.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-[#DCD6CC] pt-1.5 text-[11px] font-medium text-[#1B271F]">
                    {msg.actionsTaken.map((act) => (
                      <span key={act} className="inline-flex items-center gap-1">
                        <Check className="h-3 w-3 shrink-0" />
                        <span>{act}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="mr-6 rounded-lg border border-[#DCD6CC] bg-[#F5F3F0] px-3.5 py-2.5 text-[#59605A]">
                Working on your request...
              </div>
            )}

            {messages.length <= 2 && (
              <div className="pt-1">
                <p className="mb-1.5 text-[11px] font-medium text-[#59605A]">
                  Try asking me to do anything
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {STARTER_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendQuery(q)}
                      className="rounded-md border border-[#CEC7BA] bg-white px-2.5 py-1.5 text-left text-[11px] font-medium text-[#141916] hover:bg-[#ECE8E2]"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery(input);
            }}
            className="flex items-center gap-2 border-t border-[#DCD6CC] bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.assistantPlaceholder}
              aria-label="Ask Idrisian Bros AI Assistant"
              className="h-9 flex-1 rounded-lg border border-[#CEC7BA] px-3 text-xs focus:border-[#1B271F] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#1B271F] text-white hover:bg-[#27392D] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
