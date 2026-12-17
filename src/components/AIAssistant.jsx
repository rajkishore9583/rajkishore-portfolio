import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Send,
  X,
  Bot,
  User,
  RotateCcw,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';
import { usePortfolio, DEFAULT_AI_SETTINGS } from '../context/PortfolioContext';

const PROMPT_CHIP_MAP = {
  'SAP Skills': "What are Rajkishore's core SAP S/4HANA, BTP, and Functional Consulting skills?",
  Projects: "Tell me about Rajkishore's featured projects and case studies.",
  Experience: "Summarize Rajkishore's work experience, internships, and technical training.",
  'Education & Contact': "What is Rajkishore's educational background and how can I contact him?",
};

function renderInlineMarkdown(text, darkMode) {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)]+|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`${match.index}-b`} className={darkMode ? 'font-bold text-white' : 'font-bold text-[#1e1b4b]'}>
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`${match.index}-c`}
          className={`px-1.5 py-0.5 rounded text-[11px] font-mono ${
            darkMode
              ? 'bg-purple-950/90 text-cyan-300 border border-purple-500/30'
              : 'bg-purple-100 text-purple-800 border border-purple-200'
          }`}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      parts.push(
        <a
          key={`${match.index}-u`}
          href={token}
          target="_blank"
          rel="noreferrer"
          className="underline text-cyan-400 hover:text-cyan-300 break-all"
        >
          {token}
        </a>
      );
    } else if (token.includes('@')) {
      parts.push(
        <a
          key={`${match.index}-e`}
          href={`mailto:${token}`}
          className="underline text-purple-400 hover:text-purple-300"
        >
          {token}
        </a>
      );
    } else {
      parts.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

function FormattedMarkdown({ content, darkMode }) {
  const lines = String(content || '').split('\n');
  const blocks = [];
  let listItems = [];
  let listType = null;

  const flushList = (keySuffix) => {
    if (listItems.length === 0) return;
    if (listType === 'ol') {
      blocks.push(
        <ol key={`ol-${keySuffix}`} className="list-decimal list-inside space-y-1 my-1.5 pl-1">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineMarkdown(item, darkMode)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${keySuffix}`} className="list-disc list-inside space-y-1 my-1.5 pl-1">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineMarkdown(item, darkMode)}
            </li>
          ))}
        </ul>
      );
    }
    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(index);
      return;
    }

    if (/^[-*•]\s+/.test(line)) {
      if (listType && listType !== 'ul') flushList(index);
      listType = 'ul';
      listItems.push(line.replace(/^[-*•]\s+/, ''));
      return;
    }

    if (/^\d+\.\s+/.test(line)) {
      if (listType && listType !== 'ol') flushList(index);
      listType = 'ol';
      listItems.push(line.replace(/^\d+\.\s+/, ''));
      return;
    }

    flushList(index);

    if (/^#{1,3}\s+/.test(line)) {
      blocks.push(
        <p key={`h-${index}`} className={`font-bold text-xs uppercase tracking-wider mt-2 mb-1 ${darkMode ? 'text-purple-300' : 'text-purple-700'}`}>
          {renderInlineMarkdown(line.replace(/^#{1,3}\s+/, ''), darkMode)}
        </p>
      );
      return;
    }

    blocks.push(
      <p key={`p-${index}`} className="leading-relaxed mb-1.5 last:mb-0">
        {renderInlineMarkdown(line, darkMode)}
      </p>
    );
  });

  flushList('end');
  return <div className="text-xs sm:text-[13px] space-y-1">{blocks}</div>;
}

export default function AIAssistant({ darkMode }) {
  const { data, aiSettings } = usePortfolio();
  const settings = aiSettings || DEFAULT_AI_SETTINGS;

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [interactionId, setInteractionId] = useState(null);
  const [messages, setMessages] = useState(() => [
    {
      id: 'welcome-1',
      role: 'assistant',
      content: settings.assistantBio,
    },
  ]);

  const scrollEndRef = useRef(null);
  const inputRef = useRef(null);

  // Sync updated welcome bio when edited in Admin CMS and chat has only the initial welcome message
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome-1') {
        return [{ id: 'welcome-1', role: 'assistant', content: settings.assistantBio }];
      }
      return prev;
    });
  }, [settings.assistantBio]);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 200);
    }
  }, [messages, isTyping, isOpen]);

  // Build concise live portfolio summary from CMS data so dynamic Admin edits reflect in AI replies
  const livePortfolioSummary = useMemo(() => {
    if (!data) return '';
    const info = data.personalInfo || {};
    const skills = (data.skillsData || [])
      .map((cat) => `${cat.category}: ${(cat.skills || []).map((s) => s.name).join(', ')}`)
      .join(' | ');
    const projects = (data.projectsData || [])
      .map((p) => `${p.title} (${p.role}): ${p.description}`)
      .join(' | ');
    const exp = (data.experienceData || [])
      .map((e) => `${e.role} at ${e.company} (${e.period})`)
      .join(' | ');
    const edu = (data.educationData || [])
      .map((ed) => `${ed.degree} at ${ed.institution} (${ed.period}, ${ed.grade})`)
      .join(' | ');

    return [
      `Name: ${info.name || 'Rajkishore Pradhan'}, Title: ${info.title || 'SAP Technology Consultant & Software Engineer'}, Available: ${info.availableForRoles !== false ? 'Yes' : 'Busy'}`,
      `Bio: ${info.shortBio || ''}`,
      `Email: ${info.email || 'rajkishorepradhan59@gmail.com'}, Phone: ${info.phone || '+91 8117959869'}, Location: ${info.location || 'Balasore, Odisha, India'}`,
      skills ? `Skills: ${skills}` : '',
      exp ? `Experience: ${exp}` : '',
      edu ? `Education: ${edu}` : '',
      projects ? `Projects: ${projects}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }, [data]);

  if (settings.enabled === false) {
    return null;
  }

  const sendMessage = async (customText) => {
    const textToSend = (typeof customText === 'string' ? customText : input).trim();
    if (!textToSend || isTyping) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: textToSend,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (typeof customText !== 'string') {
      setInput('');
    }
    setIsTyping(true);

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'chat',
          message: textToSend,
          previousInteractionId: interactionId,
          history: nextMessages.slice(-8).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          assistantBio: settings.assistantBio,
          customSystemPrompt: settings.customSystemPrompt,
          livePortfolioSummary,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      const payload = contentType.includes('application/json')
        ? await response.json()
        : { error: 'AI service endpoint unavailable.' };

      if (!response.ok) {
        throw new Error(payload.error || 'Failed to get response from Gemini AI.');
      }

      if (payload.interactionId) {
        setInteractionId(payload.interactionId);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: payload.reply,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          isError: true,
          content:
            err?.message ||
            'Unable to connect to the Gemini AI assistant right now. You can reach Rajkishore directly at rajkishorepradhan59@gmail.com.',
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleResetChat = () => {
    setInteractionId(null);
    setMessages([
      {
        id: 'welcome-1',
        role: 'assistant',
        content: settings.assistantBio,
      },
    ]);
  };

  const quickChips =
    Array.isArray(settings.quickPrompts) && settings.quickPrompts.length > 0
      ? settings.quickPrompts
      : DEFAULT_AI_SETTINGS.quickPrompts;

  return (
    <div className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end pointer-events-none">
      {/* Slide-Up AI Chat Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className={`pointer-events-auto mb-4 w-[calc(100vw-2.5rem)] sm:w-[400px] h-[520px] max-h-[75vh] rounded-3xl overflow-hidden flex flex-col border backdrop-blur-2xl ${
              darkMode
                ? 'bg-[#0e061f]/95 border-purple-500/40 shadow-[0_0_50px_rgba(168,85,247,0.3)] text-slate-100'
                : 'bg-white/95 border-purple-300 shadow-[0_20px_50px_rgba(124,58,237,0.22)] text-[#1e1b4b]'
            }`}
          >
            {/* Header */}
            <div
              className={`px-5 py-4 flex items-center justify-between border-b ${
                darkMode
                  ? 'bg-gradient-to-r from-purple-950/90 via-[#170b33]/90 to-indigo-950/90 border-purple-500/25'
                  : 'bg-gradient-to-r from-purple-50 via-white to-indigo-50 border-purple-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-cyan-500 flex items-center justify-center text-white shadow-glow-sm">
                    <Bot className="w-5 h-5" />
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#0e061f] animate-pulse" />
                </div>
                <div>
                  <h3 className={`text-sm font-extrabold tracking-tight ${darkMode ? 'text-white' : 'text-[#1e1b4b]'}`}>
                    {settings.assistantName || "Rajkishore's AI Assistant"}
                  </h3>
                  <div className="flex items-center gap-1.5 text-[10px] font-mono text-purple-400">
                    <Sparkles className="w-3 h-3 text-cyan-400" />
                    <span>Powered by Gemini AI</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleResetChat}
                  title="New Conversation"
                  className={`p-2 rounded-xl transition-colors ${
                    darkMode
                      ? 'text-purple-300 hover:text-white hover:bg-purple-800/40'
                      : 'text-purple-700 hover:bg-purple-100'
                  }`}
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close AI Assistant"
                  className={`p-2 rounded-xl transition-colors ${
                    darkMode
                      ? 'text-slate-400 hover:text-white hover:bg-purple-800/40'
                      : 'text-slate-500 hover:text-[#1e1b4b] hover:bg-purple-100'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Prompt Chips Bar */}
            <div
              className={`px-4 py-2.5 flex items-center gap-2 overflow-x-auto scrollbar-none border-b ${
                darkMode ? 'border-purple-500/15 bg-[#120826]/70' : 'border-purple-100 bg-purple-50/60'
              }`}
            >
              {quickChips.map((chipLabel) => (
                <button
                  key={chipLabel}
                  type="button"
                  disabled={isTyping}
                  onClick={() => sendMessage(PROMPT_CHIP_MAP[chipLabel] || chipLabel)}
                  className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold border transition-all ${
                    darkMode
                      ? 'bg-purple-950/70 border-purple-500/30 text-purple-200 hover:bg-purple-600/40 hover:border-cyan-400/60 hover:text-white'
                      : 'bg-white border-purple-200 text-purple-700 hover:bg-purple-600 hover:text-white'
                  } disabled:opacity-50`}
                >
                  {chipLabel}
                </button>
              ))}
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className={`flex items-end gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                  >
                    {/* Avatar */}
                    <div
                      className={`w-7 h-7 rounded-xl shrink-0 flex items-center justify-center ${
                        isUser
                          ? 'bg-gradient-to-tr from-purple-600 to-indigo-600 text-white'
                          : msg.isError
                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            : darkMode
                              ? 'bg-purple-950 border border-purple-500/40 text-cyan-400'
                              : 'bg-purple-100 border border-purple-300 text-purple-700'
                      }`}
                    >
                      {isUser ? (
                        <User className="w-3.5 h-3.5" />
                      ) : msg.isError ? (
                        <AlertCircle className="w-3.5 h-3.5" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                    </div>

                    {/* Message Bubble */}
                    <div
                      className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl ${
                        isUser
                          ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-br-sm shadow-glow-sm'
                          : msg.isError
                            ? darkMode
                              ? 'bg-rose-950/50 border border-rose-500/35 text-rose-200 rounded-bl-sm'
                              : 'bg-rose-50 border border-rose-200 text-rose-800 rounded-bl-sm'
                            : darkMode
                              ? 'bg-[#170c2e] border border-purple-500/25 text-slate-200 rounded-bl-sm'
                              : 'bg-slate-100 border border-purple-200/80 text-slate-800 rounded-bl-sm'
                      }`}
                    >
                      {isUser ? (
                        <p className="text-xs sm:text-[13px] leading-relaxed">{msg.content}</p>
                      ) : (
                        <FormattedMarkdown content={msg.content} darkMode={darkMode} />
                      )}
                    </div>
                  </motion.div>
                );
              })}

              {/* Animated Typing Indicator */}
              {isTyping && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-end gap-2.5"
                >
                  <div
                    className={`w-7 h-7 rounded-xl shrink-0 flex items-center justify-center ${
                      darkMode
                        ? 'bg-purple-950 border border-purple-500/40 text-cyan-400'
                        : 'bg-purple-100 border border-purple-300 text-purple-700'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                  </div>
                  <div
                    className={`px-4 py-3 rounded-2xl rounded-bl-sm flex items-center gap-1.5 ${
                      darkMode
                        ? 'bg-[#170c2e] border border-purple-500/25'
                        : 'bg-slate-100 border border-purple-200/80'
                    }`}
                  >
                    {[0, 1, 2].map((dot) => (
                      <motion.span
                        key={dot}
                        animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
                        transition={{
                          duration: 0.75,
                          repeat: Infinity,
                          delay: dot * 0.16,
                          ease: 'easeInOut',
                        }}
                        className="w-1.5 h-1.5 rounded-full bg-purple-400"
                      />
                    ))}
                  </div>
                </motion.div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className={`p-3 border-t flex items-center gap-2 ${
                darkMode
                  ? 'border-purple-500/20 bg-[#120826]/90'
                  : 'border-purple-200 bg-purple-50/70'
              }`}
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about SAP S/4HANA, projects, or CV..."
                maxLength={1000}
                disabled={isTyping}
                className={`flex-1 px-4 py-2.5 rounded-full text-xs sm:text-sm outline-none transition-all ${
                  darkMode
                    ? 'bg-[#0b0418] border border-purple-500/30 text-white placeholder-slate-500 focus:border-cyan-400'
                    : 'bg-white border border-purple-200 text-[#1e1b4b] placeholder-slate-400 focus:border-purple-500'
                }`}
              />
              <motion.button
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                type="submit"
                disabled={isTyping || !input.trim()}
                aria-label="Send message"
                className="p-2.5 rounded-full bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-600 text-white shadow-glow-sm hover:shadow-glow disabled:opacity-45 transition-all"
              >
                <Send className="w-4 h-4" />
              </motion.button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Launcher Pill / Button */}
      <motion.button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={{ scale: 1.06, y: -2 }}
        whileTap={{ scale: 0.95 }}
        aria-label="Toggle AI Portfolio Assistant"
        className="pointer-events-auto relative group flex items-center gap-2.5 px-4 py-3.5 rounded-full text-white bg-gradient-to-r from-purple-600 via-purple-700 to-indigo-600 shadow-[0_0_30px_rgba(168,85,247,0.5)] hover:shadow-[0_0_40px_rgba(6,182,212,0.6)] border border-purple-400/50 transition-all duration-300"
      >
        <span className="absolute -inset-1 rounded-full bg-gradient-to-r from-purple-600 to-cyan-500 opacity-35 blur-md group-hover:opacity-65 transition duration-300 pointer-events-none" />
        <span className="relative flex items-center gap-2 font-bold text-xs sm:text-sm">
          {isOpen ? (
            <>
              <X className="w-5 h-5" />
              <span className="hidden sm:inline">Close Assistant</span>
            </>
          ) : (
            <>
              <span className="relative flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-cyan-300 animate-pulse" />
              </span>
              <span>Ask AI Assistant</span>
              <MessageSquare className="w-4 h-4 opacity-80 hidden sm:inline" />
            </>
          )}
        </span>
      </motion.button>
    </div>
  );
}
