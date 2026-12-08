import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  Bot,
  LoaderCircle,
  Send,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';

import { useWorkspace } from '@/contexts/WorkspaceContext';
import { PageHeader, PageBody } from '@/components/layout/PageHeader';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatResponse {
  reply: string;
  model: string;
}

const API_URL = (
  import.meta.env.VITE_AI_API_URL || 'http://localhost:8000'
).replace(/\/$/, '');

const suggestions = [
  'Help me understand my project architecture.',
  'How should I structure a scalable backend?',
  'Explain how RAG works in production.',
  'Help me debug a software engineering problem.',
];

export default function AssistantPage() {
  const { activeProject } = useWorkspace();

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
    });
  }, [messages, loading]);

  async function sendMessage(
    event?: FormEvent<HTMLFormElement>,
    suggestedMessage?: string,
  ) {
    event?.preventDefault();

    const content = (suggestedMessage ?? input).trim();

    if (!content || loading) return;

    const userMessage: Message = {
      role: 'user',
      content,
    };

    const updatedMessages = [...messages, userMessage];

    setMessages(updatedMessages);
    setInput('');
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: updatedMessages,
          active_project: activeProject
            ? {
                name: activeProject.name,
                slug: activeProject.slug,
                description: activeProject.description,
                status: activeProject.status,
                languages: activeProject.languages,
              }
            : null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || 'Unable to get a response from DevSync AI.',
        );
      }

      const result = data as ChatResponse;

      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: result.reply,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.',
      );
    } finally {
      setLoading(false);
      textareaRef.current?.focus();
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  }

  function clearConversation() {
    setMessages([]);
    setError('');
    setInput('');
    textareaRef.current?.focus();
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="AI Assistant"
        description="Your project-aware software engineering assistant."
      />

      <PageBody>
        <div className="mx-auto flex h-full min-h-[600px] w-full max-w-5xl flex-col">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#292F36] pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#292F36] bg-[#171B20]">
                <Bot size={20} className="text-[#7C9EFF]" />
              </div>

              <div>
                <h2 className="text-sm font-semibold text-[#F1F3F5]">
                  DevSync AI
                </h2>
                <div className="mt-1 flex items-center gap-2 text-xs text-[#929AA5]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#3FB950]" />
                  Gemini connected through FastAPI
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={clearConversation}
              disabled={messages.length === 0 || loading}
              className="flex items-center gap-2 rounded-lg border border-[#292F36] px-3 py-2 text-xs text-[#929AA5] transition hover:bg-[#171B20] hover:text-[#F1F3F5] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 size={14} />
              Clear chat
            </button>
          </div>

          {/* Active project context */}
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#292F36] bg-[#111418] px-4 py-3 text-xs">
            <Sparkles size={14} className="text-[#7C9EFF]" />

            <span className="text-[#929AA5]">
              Project context:
            </span>

            <span className="font-medium text-[#F1F3F5]">
              {activeProject?.name || 'No project selected'}
            </span>

            {!activeProject && (
              <span className="ml-auto text-[#69727D]">
                Select a project for contextual assistance.
              </span>
            )}
          </div>

          {/* Conversation */}
          <div className="my-4 flex-1 space-y-6 overflow-y-auto py-2">
            {messages.length === 0 && (
              <div className="flex min-h-[350px] flex-col items-center justify-center px-4 text-center">
                <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#292F36] bg-[#171B20]">
                  <Sparkles size={25} className="text-[#7C9EFF]" />
                </div>

                <h3 className="text-xl font-semibold text-[#F1F3F5]">
                  What are we building today?
                </h3>

                <p className="mt-2 max-w-md text-sm leading-6 text-[#929AA5]">
                  Ask about architecture, code, debugging, AI engineering,
                  databases, or your development workflow.
                </p>

                <div className="mt-8 grid w-full max-w-2xl gap-2 sm:grid-cols-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void sendMessage(undefined, suggestion)}
                      disabled={loading}
                      className="rounded-xl border border-[#292F36] bg-[#111418] p-3 text-left text-xs leading-5 text-[#929AA5] transition hover:border-[#7C9EFF]/50 hover:bg-[#171B20] hover:text-[#F1F3F5] disabled:opacity-40"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                key={`${index}-${message.role}`}
                className={`flex gap-3 ${
                  message.role === 'user' ? 'flex-row-reverse' : ''
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                    message.role === 'assistant'
                      ? 'border-[#292F36] bg-[#171B20] text-[#7C9EFF]'
                      : 'border-[#7C9EFF]/30 bg-[#7C9EFF]/10 text-[#7C9EFF]'
                  }`}
                >
                  {message.role === 'assistant' ? (
                    <Bot size={16} />
                  ) : (
                    <User size={16} />
                  )}
                </div>

                <div
                  className={`max-w-[85%] rounded-xl border px-4 py-3 ${
                    message.role === 'assistant'
                      ? 'border-[#292F36] bg-[#111418]'
                      : 'border-[#7C9EFF]/20 bg-[#171B20]'
                  }`}
                >
                  <div className="mb-2 text-xs font-medium text-[#929AA5]">
                    {message.role === 'assistant' ? 'DevSync AI' : 'You'}
                  </div>

                  <div className="whitespace-pre-wrap break-words text-sm leading-7 text-[#F1F3F5]">
                    {message.content}
                  </div>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#292F36] bg-[#171B20]">
                  <Bot size={16} className="text-[#7C9EFF]" />
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-[#292F36] bg-[#111418] px-4 py-3 text-xs text-[#929AA5]">
                  <LoaderCircle size={14} className="animate-spin" />
                  DevSync AI is thinking...
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Error */}
          {error && (
            <div className="mb-3 flex items-start gap-2 rounded-lg border border-[#F85149]/30 bg-[#F85149]/5 px-4 py-3 text-xs text-[#F85149]">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(event) => void sendMessage(event)}
            className="border-t border-[#292F36] pt-4"
          >
            <div className="flex items-end gap-3 rounded-xl border border-[#292F36] bg-[#111418] p-3 transition focus-within:border-[#7C9EFF]/60">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask DevSync anything about software development..."
                rows={2}
                maxLength={12000}
                disabled={loading}
                className="max-h-40 min-h-[48px] flex-1 resize-y bg-transparent px-2 py-2 text-sm text-[#F1F3F5] outline-none placeholder:text-[#69727D] disabled:opacity-50"
              />

              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#7C9EFF] text-[#090A0C] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Send message"
              >
                {loading ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Send size={17} />
                )}
              </button>
            </div>

            <div className="mt-2 flex justify-between text-[11px] text-[#69727D]">
              <span>Enter to send · Shift + Enter for a new line</span>
              <span>DevSync AI · Gemini</span>
            </div>
          </form>
        </div>
      </PageBody>
    </div>
  );
}