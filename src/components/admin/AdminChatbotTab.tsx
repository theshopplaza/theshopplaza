import { useMemo, useState, type FormEvent } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Bot, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { parseKeywordsInput } from '../../lib/chatbotMatcher';
import { chatbotFaqSchema, makeSafeDocId, mapFirestoreError } from '../../lib/validation';
import type { ChatbotFaq } from '../../types';

interface AdminChatbotTabProps {
  faqs: ChatbotFaq[];
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function AdminChatbotTab({ faqs, notify }: AdminChatbotTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [keywordsInput, setKeywordsInput] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setQuestion('');
    setAnswer('');
    setKeywordsInput('');
    setSortOrder(String(faqs.length + 1));
    setIsActive(true);
  };

  const openEdit = (faq: ChatbotFaq) => {
    setEditingId(faq.id);
    setQuestion(faq.question);
    setAnswer(faq.answer);
    setKeywordsInput((faq.keywords || []).join(', '));
    setSortOrder(String(faq.sortOrder ?? 1));
    setIsActive(faq.isActive);
    setShowForm(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const keywords = parseKeywordsInput(keywordsInput);
    const parsed = chatbotFaqSchema.safeParse({
      question,
      answer,
      keywords,
      sortOrder: Number(sortOrder || 0),
      isActive,
    });

    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'Check question and answer fields', 'error');
      return;
    }

    setSaving(true);
    try {
      const id = editingId || makeSafeDocId('faq');
      if (editingId) {
        await updateDoc(doc(db, 'chatbotFaqs', id), {
          question: parsed.data.question,
          answer: parsed.data.answer,
          keywords: parsed.data.keywords,
          sortOrder: parsed.data.sortOrder,
          isActive: parsed.data.isActive,
          updatedAt: serverTimestamp(),
        });
        notify('প্রশ্ন ও উত্তর আপডেট হয়েছে', 'success');
      } else {
        await setDoc(doc(db, 'chatbotFaqs', id), {
          question: parsed.data.question,
          answer: parsed.data.answer,
          keywords: parsed.data.keywords,
          sortOrder: parsed.data.sortOrder,
          isActive: parsed.data.isActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('নতুন প্রশ্ন ও উত্তর যোগ হয়েছে', 'success');
      }
      resetForm();
      setShowForm(false);
    } catch (err) {
      notify(mapFirestoreError(err, 'Could not save Q&A.'), 'error');
      handleFirestoreError(err, OperationType.WRITE, 'chatbotFaqs');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (faq: ChatbotFaq) => {
    try {
      await updateDoc(doc(db, 'chatbotFaqs', faq.id), {
        isActive: !faq.isActive,
        updatedAt: serverTimestamp(),
      });
      notify(faq.isActive ? 'Q&A hidden from chatbot' : 'Q&A enabled in chatbot', 'neutral');
    } catch (err) {
      notify(mapFirestoreError(err, 'Update failed.'), 'error');
      handleFirestoreError(err, OperationType.UPDATE, `chatbotFaqs/${faq.id}`);
    }
  };

  const handleDelete = async (faq: ChatbotFaq) => {
    try {
      await deleteDoc(doc(db, 'chatbotFaqs', faq.id));
      if (editingId === faq.id) {
        resetForm();
        setShowForm(false);
      }
      notify('প্রশ্ন ও উত্তর মুছে ফেলা হয়েছে', 'neutral');
    } catch (err) {
      notify(mapFirestoreError(err, 'Delete failed.'), 'error');
      handleFirestoreError(err, OperationType.DELETE, `chatbotFaqs/${faq.id}`);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return faqs;
    return faqs.filter(
      (f) =>
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        (f.keywords || []).some((k) => k.toLowerCase().includes(q))
    );
  }, [faqs, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#15803D]">
            <Bot className="w-4 h-4" />
            Chatbot Question &amp; Answer Management
          </div>
          <h2 className="font-serif text-3xl text-[#0E241C]">Support Chatbot Q&amp;A</h2>
          <p className="text-xs text-[#52665D]">
            Live Support Chatbot শুধুমাত্র এখানে সংরক্ষিত প্রশ্ন, Keyword এবং উত্তরের ভিত্তিতেই অটো-রিপ্লাই দেবে ({faqs.filter((f) => f.isActive).length} active / {faqs.length} total)।
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm) {
              resetForm();
              setShowForm(false);
            } else {
              resetForm();
              setShowForm(true);
            }
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
        >
          {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          {showForm ? 'Close Form' : 'Add Question & Answer'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#E6E6E2] soft-card-shadow p-6 space-y-4">
          <h3 className="font-serif text-xl text-[#0E241C]">
            {editingId ? 'Edit Question & Answer' : 'New Question & Answer'}
          </h3>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#52665D]">Question (প্রশ্ন) *</span>
            <input
              required
              maxLength={300}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="উদাহরণ: ডেলিভারি চার্জ কত?"
              className="w-full h-11 px-3.5 bg-[#F7F7F5] border border-[#E6E6E2] text-sm focus:outline-none focus:border-[#16A34A]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#52665D]">
              Keywords (কমা দিয়ে আলাদা করুন, ঐচ্ছিক)
            </span>
            <input
              value={keywordsInput}
              onChange={(e) => setKeywordsInput(e.target.value)}
              placeholder="উদাহরণ: delivery, charge, ডেলিভারি, চার্জ, shipping"
              className="w-full h-11 px-3.5 bg-[#F7F7F5] border border-[#E6E6E2] text-sm focus:outline-none focus:border-[#16A34A]"
            />
            <span className="text-[11px] text-[#52665D]">
              প্রশ্ন বাংলায় যোগ করলেও কাস্টমার English বা Banglish-এ লিখলে Chatbot অটো-ম্যাচ করে এই উত্তরটি দেখাবে। অতিরিক্ত বিশেষ শব্দ থাকলে এখানে লিখুন।
            </span>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#52665D]">Answer (উত্তর) *</span>
            <textarea
              required
              rows={4}
              maxLength={2000}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="সঠিক উত্তর লিখুন — Chatbot ঠিক এই উত্তরটিই গ্রাহককে দেখাবে..."
              className="w-full p-3.5 bg-[#F7F7F5] border border-[#E6E6E2] text-sm focus:outline-none focus:border-[#16A34A]"
            />
          </label>

          <div className="flex flex-wrap items-center gap-6">
            <label className="inline-flex items-center gap-2 text-xs text-[#0E241C]">
              <span>Sort Order</span>
              <input
                type="number"
                min={0}
                max={1000}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-20 h-9 px-2.5 bg-[#F7F7F5] border border-[#E6E6E2] text-xs font-mono"
              />
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-[#0E241C] cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Active in Live Support Chatbot
            </label>
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold uppercase tracking-[0.05em] cursor-pointer disabled:opacity-50 transition-colors"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add to Chatbot'}
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="px-5 py-2.5 border border-[#E6E6E2] bg-white text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Search bar */}
      {faqs.length > 0 && (
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#52665D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="প্রশ্ন, উত্তর বা keyword খুঁজুন..."
            className="w-full h-10 pl-10 pr-4 bg-white border border-[#E6E6E2] text-xs focus:outline-none focus:border-[#16A34A]"
          />
        </div>
      )}

      {/* Saved Q&A List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E6E6E2] soft-card-shadow py-14 px-6 text-center space-y-3">
            <Bot className="w-9 h-9 text-[#16A34A]/50 mx-auto" strokeWidth={1.5} />
            <p className="text-sm font-semibold text-[#0E241C]">
              {faqs.length === 0
                ? 'এখনো কোনো প্রশ্ন ও উত্তর যোগ করা হয়নি'
                : 'এই সার্চে কোনো প্রশ্ন পাওয়া যায়নি'}
            </p>
            <p className="text-xs text-[#52665D] max-w-md mx-auto">
              {faqs.length === 0
                ? 'উপরের "Add Question & Answer" বাটনে ক্লিক করে আপনার প্রথম প্রশ্ন ও উত্তর যোগ করুন। এখন কোনো প্রশ্ন করলে Chatbot নির্ধারিত বার্তা দেখাবে।'
                : 'অন্য কোনো শব্দ দিয়ে সার্চ করুন।'}
            </p>
          </div>
        ) : (
          filtered.map((faq) => (
            <article
              key={faq.id}
              className="bg-white border border-[#E6E6E2] soft-card-shadow p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] text-[#52665D]">#{faq.sortOrder}</span>
                    <button
                      type="button"
                      onClick={() => handleToggle(faq)}
                      className={`text-[11px] font-semibold cursor-pointer ${
                        faq.isActive ? 'text-[#15803D]' : 'text-[#52665D]'
                      }`}
                    >
                      {faq.isActive ? 'Active' : 'Hidden'}
                    </button>
                  </div>
                  <h3 className="text-sm font-bold text-[#0E241C]">{faq.question}</h3>
                  <p className="text-xs text-[#52665D] leading-relaxed whitespace-pre-line">
                    {faq.answer}
                  </p>
                  {faq.keywords && faq.keywords.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {faq.keywords.map((kw, i) => (
                        <span
                          key={`${kw}-${i}`}
                          className="text-[10px] font-medium text-[#15803D] bg-[#ECFDF3] px-2 py-0.5 border border-[#DCFCE7]"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(faq)}
                    aria-label={`Edit ${faq.question}`}
                    className="p-2 border border-[#E6E6E2] text-[#52665D] hover:text-[#0E241C] hover:border-[#16A34A] cursor-pointer transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(faq)}
                    aria-label={`Delete ${faq.question}`}
                    className="p-2 border border-[#E6E6E2] text-[#52665D] hover:text-[#9F3A2F] hover:border-[#9F3A2F] cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
