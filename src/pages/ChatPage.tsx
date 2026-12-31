import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Check,
  CheckCheck,
  Copy,
  Mail,
  MapPin,
  Package,
  Phone,
  Send,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CHATBOT_FALLBACK_MESSAGE, matchChatbotFaq } from '../lib/chatbotMatcher';
import type { ChatbotFaq } from '../types';

interface LiveMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  isFallback?: boolean;
}

const CHAT_SESSION_KEY = 'shopplaza_support_chat_v1';

function formatNowTime(): string {
  try {
    return new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'Now';
  }
}

export function ChatPage() {
  const { siteSettings, navigate, notify } = useStore();
  const [faqs, setFaqs] = useState<ChatbotFaq[]>([]);
  const [faqsLoaded, setFaqsLoaded] = useState(false);
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const [copiedField, setCopiedField] = useState<'phone' | 'email' | null>(null);

  const [messages, setMessages] = useState<LiveMessage[]>(() => {
    try {
      const raw = sessionStorage.getItem(CHAT_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [
      {
        id: 'welcome',
        sender: 'bot',
        text: `স্বাগতম! ${siteSettings.siteName} Support-এ আপনার প্রশ্ন লিখুন।`,
        timestamp: formatNowTime(),
      },
    ];
  });

  const endRef = useRef<HTMLDivElement>(null);
  const replyTimerRef = useRef<number | null>(null);

  // Real-time listener on Admin-managed active FAQs in Firestore
  useEffect(() => {
    const q = query(
      collection(db, 'chatbotFaqs'),
      where('isActive', '==', true),
      limit(200)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatbotFaq, 'id'>) }))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        setFaqs(list);
        setFaqsLoaded(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'chatbotFaqs');
        setFaqsLoaded(true);
      }
    );
    return unsub;
  }, []);

  // Persist current session conversation
  useEffect(() => {
    try {
      sessionStorage.setItem(CHAT_SESSION_KEY, JSON.stringify(messages.slice(-60)));
    } catch {
      // ignore storage quota errors
    }
  }, [messages]);

  // Smooth auto-scroll on new messages or typing state
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, typing]);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }
    };
  }, []);

  const quickQuestions = useMemo(() => faqs.slice(0, 6), [faqs]);

  const sendQuestion = (rawText: string) => {
    const text = rawText.trim().slice(0, 500);
    if (!text || typing) return;

    const userMsg: LiveMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'user',
      text,
      timestamp: formatNowTime(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setDraft('');
    setTyping(true);

    // Strictly deterministic lookup against saved Firestore FAQs only (no external AI)
    const matched = matchChatbotFaq(text, faqs);
    const replyText = matched ? matched.answer : CHATBOT_FALLBACK_MESSAGE;

    replyTimerRef.current = window.setTimeout(() => {
      const botMsg: LiveMessage = {
        id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'bot',
        text: replyText,
        timestamp: formatNowTime(),
        isFallback: !matched,
      };
      setMessages((prev) => [...prev, botMsg]);
      setTyping(false);
    }, 360);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuestion(draft);
  };

  const clearConversation = () => {
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    setTyping(false);
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'bot',
        text: `স্বাগতম! ${siteSettings.siteName} Support-এ আপনার প্রশ্ন লিখুন।`,
        timestamp: formatNowTime(),
      },
    ]);
  };

  const copyValue = async (field: 'phone' | 'email', value: string) => {
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedField(field);
      notify(`Copied ${value}`, 'success');
      window.setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1800);
    } catch {
      notify(value);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      {/* WhatsApp / Messenger-style Live Support Chat Card */}
      <section className="bg-white rounded-[26px] border border-[#E6E6E2] soft-card-shadow overflow-hidden flex flex-col h-[calc(100dvh-13.5rem)] min-h-[470px] max-h-[680px]">
        {/* Chat Top Header */}
        <header className="px-4 sm:px-6 py-3.5 bg-[#0F3A2B] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div className="w-10 h-10 rounded-full bg-[#16A34A] text-white flex items-center justify-center shadow-sm">
                <Bot className="w-5 h-5" strokeWidth={2} />
              </div>
              <span
                aria-hidden="true"
                className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#4ADE80] ring-2 ring-[#0F3A2B]"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold truncate leading-tight">
                {siteSettings.siteName} Support
              </h1>
              <p className="text-[11px] text-[#BBF7D0] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80] animate-pulse" />
                Live Auto-Reply
                {faqsLoaded && faqs.length > 0 && (
                  <span className="text-white/60 font-mono">· {faqs.length} FAQs</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('profile')}
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors cursor-pointer"
            >
              <Package className="w-3.5 h-3.5" />
              Track Order
            </button>
            <button
              type="button"
              onClick={clearConversation}
              aria-label="Clear chat"
              title="Clear chat"
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Chat Messages Stream */}
        <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-5 space-y-3 bg-[#EFECE6]/45">
          <div className="flex justify-center pb-1">
            <span className="px-3 py-1 rounded-full bg-white/90 border border-[#E6E6E2] text-[10px] font-semibold text-[#52665D] uppercase tracking-[0.06em]">
              Today
            </span>
          </div>

          <AnimatePresence initial={false}>
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-7 h-7 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0 mb-0.5">
                      <Bot className="w-3.5 h-3.5" strokeWidth={2.1} />
                    </div>
                  )}

                  <div
                    className={`max-w-[82%] sm:max-w-[72%] px-3.5 py-2.5 shadow-sm ${
                      isUser
                        ? 'bg-[#16A34A] text-white rounded-2xl rounded-br-sm'
                        : 'bg-white text-[#0E241C] border border-[#E6E6E2] rounded-2xl rounded-bl-sm'
                    }`}
                  >
                    <p className="text-[13.5px] sm:text-sm leading-relaxed whitespace-pre-line break-words">
                      {msg.text}
                    </p>
                    <div
                      className={`mt-1 flex items-center gap-1 text-[10px] font-mono tabular-nums ${
                        isUser ? 'justify-end text-white/80' : 'justify-end text-[#52665D]'
                      }`}
                    >
                      <span>{msg.timestamp}</span>
                      {isUser && <CheckCheck className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                </motion.div>
              );
            })}

            {typing && (
              <motion.div
                key="typing"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="flex items-end gap-2 justify-start"
              >
                <div className="w-7 h-7 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                  <Bot className="w-3.5 h-3.5" />
                </div>
                <div className="bg-white border border-[#E6E6E2] rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] animate-bounce" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div ref={endRef} />
        </div>

        {/* Dynamic Quick Suggestion Chips (Strictly from Admin-saved FAQs) */}
        {quickQuestions.length > 0 && (
          <div className="px-3.5 sm:px-5 pt-2.5 pb-1 bg-white border-t border-[#E6E6E2] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
            {quickQuestions.map((faq) => (
              <button
                key={faq.id}
                type="button"
                disabled={typing}
                onClick={() => sendQuestion(faq.question)}
                className="px-3 py-1.5 rounded-full bg-[#F7F7F5] hover:bg-[#ECFDF3] border border-[#E6E6E2] hover:border-[#16A34A] text-[11px] font-semibold text-[#0E241C] whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50"
              >
                {faq.question}
              </button>
            ))}
          </div>
        )}

        {/* Composer Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="px-3 sm:px-5 py-3 bg-white border-t border-[#E6E6E2] flex items-center gap-2.5 shrink-0"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={500}
            placeholder="আপনার প্রশ্ন লিখুন (বাংলা / English)..."
            aria-label="Write your support question"
            className="flex-1 h-11 px-4 rounded-full bg-[#F7F7F5] border border-[#E6E6E2] text-sm text-[#0E241C] placeholder:text-[#52665D]/75 focus:outline-none focus:border-[#16A34A] focus:bg-white transition-colors"
          />
          <motion.button
            type="submit"
            whileTap={{ scale: 0.92 }}
            disabled={typing || !draft.trim()}
            aria-label="Send message"
            className="w-11 h-11 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white flex items-center justify-center shrink-0 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer forest-glow-shadow"
          >
            <Send className="w-[18px] h-[18px] -translate-x-[1px]" strokeWidth={2} />
          </motion.button>
        </form>
      </section>

      {/* Compact Direct Contact Info Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {siteSettings.contactPhone && (
          <div className="bg-white rounded-[20px] border border-[#E6E6E2] soft-card-shadow px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#ECFDF3] text-[#16A34A] flex items-center justify-center shrink-0">
                <Phone className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#52665D]">Phone</p>
                <a
                  href={`tel:${siteSettings.contactPhone.replace(/[^0-9+]/g, '')}`}
                  className="text-xs font-bold font-mono text-[#0E241C] hover:text-[#16A34A] truncate block"
                >
                  {siteSettings.contactPhone}
                </a>
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyValue('phone', siteSettings.contactPhone)}
              aria-label="Copy phone"
              className="p-1.5 text-[#52665D] hover:text-[#16A34A] cursor-pointer"
            >
              {copiedField === 'phone' ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}

        {siteSettings.contactEmail && (
          <div className="bg-white rounded-[20px] border border-[#E6E6E2] soft-card-shadow px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#ECFDF3] text-[#16A34A] flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#52665D]">Email</p>
                <a
                  href={`mailto:${siteSettings.contactEmail}`}
                  className="text-xs font-bold text-[#0E241C] hover:text-[#16A34A] truncate block"
                >
                  {siteSettings.contactEmail}
                </a>
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyValue('email', siteSettings.contactEmail)}
              aria-label="Copy email"
              className="p-1.5 text-[#52665D] hover:text-[#16A34A] cursor-pointer"
            >
              {copiedField === 'email' ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}

        {siteSettings.contactAddress && (
          <div className="bg-white rounded-[20px] border border-[#E6E6E2] soft-card-shadow px-4 py-3.5 flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#F7F7F5] text-[#16A34A] flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#52665D]">Location</p>
              <p className="text-xs font-medium text-[#0E241C] truncate">{siteSettings.contactAddress}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
