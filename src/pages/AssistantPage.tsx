import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';

import {
  AlertCircle,
  Bot,
  Code2,
  FileCode2,
  LoaderCircle,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';

import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useChat } from '@/contexts/ChatContext';

import { PageHeader, PageBody } from '@/components/layout/PageHeader';

import type {
  ChatMode,
  ChatSource,
} from '@/lib/chatService';

interface Source {
  file_path: string;
  symbol_name: string | null;
  start_line: number | null;
  end_line: number | null;
  similarity: number;
}

interface ChatResponse {
  reply: string;
  model: string;
}

interface RagResponse {
  success: boolean;
  question: string;
  answer: string;
  model: string;
  embedding_model: string;
  retrieved_chunks: number;
  retrieved_memories: number;
  retrieved_history_messages: number;
  conversation_id: string | null;
  sources: Source[];
  memory_sources: {
    id: string;
    category: string;
    title: string;
    created_at: string;
    similarity: number;
  }[];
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

const repositorySuggestions = [
  'Explain the overall architecture of this repository.',
  'Where is authentication implemented?',
  'Explain the main functions in this codebase.',
  'Find potential code quality issues.',
];

export default function AssistantPage() {
  const {
    activeProject,
    repositories,
    loading: workspaceLoading,
  } = useWorkspace();

  const {
    conversations,
    messages,
    activeConversationId,
    activeConversation,
    loadingConversations,
    loadingMessages,
    loadConversations,
    selectConversation,
    startConversation,
    addMessage,
    removeConversation,
  } = useChat();

  const [mode, setMode] = useState<ChatMode>('general');
  const [selectedRepositoryId, setSelectedRepositoryId] = useState('');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Display every connected repository, regardless of active project.
  const availableRepositories = useMemo(
    () => repositories,
    [repositories],
  );

  const selectedRepository = availableRepositories.find(
    (repository) => repository.id === selectedRepositoryId,
  );

  // Load conversations for the active project.
  useEffect(() => {
    void loadConversations(activeProject?.id ?? null).catch((err) => {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load conversations.',
      );
    });
  }, [activeProject?.id, loadConversations]);

  // Restore mode and repository when switching conversations.
  useEffect(() => {
    if (!activeConversation) return;

    setMode(activeConversation.mode);
    setSelectedRepositoryId(
      activeConversation.repository_id ?? '',
    );
  }, [activeConversation]);

  // Validate repository selection only after workspace loading finishes.
  useEffect(() => {
    if (workspaceLoading) return;

    const selectedExists = availableRepositories.some(
      (repository) => repository.id === selectedRepositoryId,
    );

    if (selectedExists) return;

    const conversationRepositoryId =
      activeConversation?.repository_id ?? '';

    const restoredRepositoryExists = availableRepositories.some(
      (repository) => repository.id === conversationRepositoryId,
    );

    if (restoredRepositoryExists) {
      setSelectedRepositoryId(conversationRepositoryId);
      return;
    }

    setSelectedRepositoryId(
      availableRepositories[0]?.id ?? '',
    );
  }, [
    workspaceLoading,
    availableRepositories,
    selectedRepositoryId,
    activeConversation?.repository_id,
  ]);

  // Automatically scroll to the latest message.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
    });
  }, [messages, loading]);

  // Create a new conversation.
  async function handleNewChat(nextMode: ChatMode = 'general') {
    if (loading) return;

    if (
      nextMode === 'repository' &&
      !selectedRepositoryId
    ) {
      setError('Select a repository before starting a repository conversation.');
      return;
    }

    try {
      setError('');
      setInput('');
      setMode(nextMode);

      await startConversation({
        projectId: activeProject?.id ?? null,
        repositoryId:
          nextMode === 'repository'
            ? selectedRepositoryId
            : null,
        mode: nextMode,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create a conversation.',
      );
    }
  }

  // Switch conversation.
  async function handleSelectConversation(id: string) {
    if (loading || id === activeConversationId) return;

    try {
      setError('');
      setInput('');

      await selectConversation(id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load conversation.',
      );
    }
  }

  // Delete conversation.
  async function handleDeleteConversation(
    event: React.MouseEvent,
    id: string,
  ) {
    event.stopPropagation();

    if (loading) return;

    const confirmed = window.confirm(
      'Delete this conversation permanently?',
    );

    if (!confirmed) return;

    try {
      await removeConversation(id);
      setError('');

      if (id === activeConversationId) {
        setInput('');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete conversation.',
      );
    }
  }

  // Send a message.
  async function sendMessage(
    event?: FormEvent<HTMLFormElement>,
    suggestedMessage?: string,
  ) {
    event?.preventDefault();

    const content = (suggestedMessage ?? input).trim();

    if (!content || loading) return;

    if (
      mode === 'repository' &&
      !selectedRepositoryId
    ) {
      setError('Select a repository before asking code questions.');
      return;
    }

    setLoading(true);
    setError('');
    setInput('');

    let conversationId = activeConversationId;

    try {
      // Create a conversation automatically when required.
      if (
        !conversationId ||
        activeConversation?.mode !== mode ||
        activeConversation.project_id !== (activeProject?.id ?? null) ||
        (
          mode === 'repository' &&
          activeConversation.repository_id !== selectedRepositoryId
        )
      ) {
        const conversation = await startConversation({
          projectId: activeProject?.id ?? null,
          repositoryId:
            mode === 'repository'
              ? selectedRepositoryId
              : null,
          mode,
        });

        conversationId = conversation.id;
      }

      // Persist the user message.
      await addMessage(
        {
          role: 'user',
          content,
        },
        conversationId,
      );

      let assistantContent = '';
      let assistantSources: Source[] = [];

      if (mode === 'repository') {
        // Repository RAG with conversation awareness.
        const response = await fetch(`${API_URL}/api/code/ask`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            question: content,
            repository_id: selectedRepositoryId,
            conversation_id: conversationId,
            match_count: 5,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.detail || 'Unable to search repository code.',
          );
        }

        const result = data as RagResponse;

        assistantContent = result.answer;
        assistantSources = result.sources ?? [];
      } else {
        // Reconstruct conversation history for general Gemini chat.
        const history = [
          ...messages.map((message) => ({
            role: message.role,
            content: message.content,
          })),
          {
            role: 'user' as const,
            content,
          },
        ];

        const response = await fetch(`${API_URL}/api/ai/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messages: history,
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

        assistantContent = result.reply;
      }

      // Persist the AI response and its sources.
      await addMessage(
        {
          role: 'assistant',
          content: assistantContent,
          sources: assistantSources as ChatSource[],
        },
        conversationId,
      );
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

  function handleKeyDown(
    event: KeyboardEvent<HTMLTextAreaElement>,
  ) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  }

  async function changeMode(nextMode: ChatMode) {
    if (loading) return;

    setMode(nextMode);
    setError('');
    setInput('');

    if (nextMode === mode) return;

    await handleNewChat(nextMode);
  }

  const currentSuggestions =
    mode === 'repository'
      ? repositorySuggestions
      : suggestions;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="AI Assistant"
        description="Your project-aware software engineering assistant."
      />

      <PageBody>
        <div className="mx-auto flex h-full min-h-[600px] w-full max-w-7xl flex-col">
          <div className="flex min-h-0 flex-1 gap-4">

            {/* Conversation History */}
            <aside className="hidden w-64 shrink-0 flex-col border-r border-[#292F36] pr-4 md:flex">
              <button
                type="button"
                onClick={() => void handleNewChat('general')}
                disabled={loading}
                className="mb-4 flex items-center justify-center gap-2 rounded-lg border border-[#7C9EFF]/30 bg-[#7C9EFF]/10 px-3 py-3 text-xs font-medium text-[#7C9EFF] transition hover:bg-[#7C9EFF]/20 disabled:opacity-40"
              >
                <Plus size={15} />
                New conversation
              </button>

              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#69727D]">
                  Recent chats
                </span>

                <span className="text-[11px] text-[#69727D]">
                  {conversations.length}
                </span>
              </div>

              <div className="flex-1 space-y-1 overflow-y-auto">
                {loadingConversations && (
                  <div className="flex items-center gap-2 px-2 py-3 text-xs text-[#69727D]">
                    <LoaderCircle size={13} className="animate-spin" />
                    Loading history...
                  </div>
                )}

                {!loadingConversations &&
                  conversations.length === 0 && (
                    <p className="px-2 py-4 text-xs leading-5 text-[#69727D]">
                      Your conversations will appear here.
                    </p>
                  )}

                {conversations.map((conversation) => (
                  <button
                    key={conversation.id}
                    type="button"
                    onClick={() =>
                      void handleSelectConversation(conversation.id)
                    }
                    className={`group flex w-full items-center gap-2 rounded-lg px-2 py-3 text-left transition ${
                      activeConversationId === conversation.id
                        ? 'border border-[#292F36] bg-[#171B20]'
                        : 'border border-transparent hover:bg-[#171B20]'
                    }`}
                  >
                    <MessageSquare
                      size={14}
                      className="shrink-0 text-[#7C9EFF]"
                    />

                    <span className="min-w-0 flex-1 truncate text-xs text-[#C5CBD3]">
                      {conversation.title}
                    </span>

                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(event) =>
                        void handleDeleteConversation(
                          event as unknown as React.MouseEvent,
                          conversation.id,
                        )
                      }
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.stopPropagation();
                        }
                      }}
                      className="hidden shrink-0 rounded p-1 text-[#69727D] hover:bg-[#F85149]/10 hover:text-[#F85149] group-hover:block"
                    >
                      <Trash2 size={13} />
                    </span>
                  </button>
                ))}
              </div>

              <div className="border-t border-[#292F36] pt-3 text-[11px] text-[#69727D]">
                Conversations are saved automatically.
              </div>
            </aside>

            {/* Main Assistant */}
            <div className="flex min-w-0 flex-1 flex-col">

              {/* Assistant Header */}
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

                      {mode === 'repository'
                        ? 'Repository intelligence · RAG'
                        : 'Gemini connected through FastAPI'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleNewChat(mode)}
                  disabled={
                    loading ||
                    (mode === 'repository' && !selectedRepositoryId)
                  }
                  className="flex items-center gap-2 rounded-lg border border-[#292F36] px-3 py-2 text-xs text-[#929AA5] transition hover:bg-[#171B20] hover:text-[#F1F3F5] disabled:opacity-40"
                >
                  <Plus size={14} />
                  New Chat
                </button>
              </div>

              {/* Mode Selector */}
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => void changeMode('general')}
                  disabled={loading}
                  className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium transition ${
                    mode === 'general'
                      ? 'border-[#7C9EFF]/50 bg-[#7C9EFF]/10 text-[#7C9EFF]'
                      : 'border-[#292F36] text-[#929AA5] hover:bg-[#171B20]'
                  }`}
                >
                  <Sparkles size={14} />
                  General Assistant
                </button>

                <button
                  type="button"
                  onClick={() => void changeMode('repository')}
                  disabled={loading}
                  className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium transition ${
                    mode === 'repository'
                      ? 'border-[#7C9EFF]/50 bg-[#7C9EFF]/10 text-[#7C9EFF]'
                      : 'border-[#292F36] text-[#929AA5] hover:bg-[#171B20]'
                  }`}
                >
                  <Code2 size={14} />
                  Ask Repository
                </button>
              </div>

              {/* Context Selector */}
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-[#292F36] bg-[#111418] px-4 py-3 text-xs">
                {mode === 'general' ? (
                  <>
                    <Sparkles size={14} className="text-[#7C9EFF]" />

                    <span className="text-[#929AA5]">
                      Project context:
                    </span>

                    <span className="font-medium text-[#F1F3F5]">
                      {activeProject?.name || 'No project selected'}
                    </span>
                  </>
                ) : (
                  <>
                    <FileCode2
                      size={15}
                      className="text-[#7C9EFF]"
                    />

                    <span className="text-[#929AA5]">
                      Repository:
                    </span>

                    <select
                      value={selectedRepositoryId}
                      onChange={(event) =>
                        setSelectedRepositoryId(event.target.value)
                      }
                      disabled={
                        loading ||
                        workspaceLoading ||
                        availableRepositories.length === 0
                      }
                      className="min-w-0 flex-1 rounded-md border border-[#292F36] bg-[#171B20] px-3 py-2 text-xs text-[#F1F3F5] outline-none focus:border-[#7C9EFF]/60 disabled:opacity-50"
                    >
                      {availableRepositories.length === 0 && (
                        <option value="">
                          {workspaceLoading
                            ? 'Loading repositories...'
                            : 'No connected repositories'}
                        </option>
                      )}

                      {availableRepositories.map((repository) => (
                        <option
                          key={repository.id}
                          value={repository.id}
                        >
                          {repository.name}
                        </option>
                      ))}
                    </select>

                    {selectedRepository && (
                      <span className="text-[#69727D]">
                        {selectedRepository.default_branch}
                      </span>
                    )}
                  </>
                )}
              </div>

              {/* Messages */}
              <div className="my-4 flex-1 space-y-6 overflow-y-auto py-2">
                {loadingMessages && (
                  <div className="flex items-center justify-center py-12 text-xs text-[#929AA5]">
                    <LoaderCircle
                      size={15}
                      className="mr-2 animate-spin"
                    />
                    Restoring conversation...
                  </div>
                )}

                {!loadingMessages && messages.length === 0 && (
                  <div className="flex min-h-[350px] flex-col items-center justify-center px-4 text-center">
                    <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#292F36] bg-[#171B20]">
                      {mode === 'repository' ? (
                        <Code2
                          size={25}
                          className="text-[#7C9EFF]"
                        />
                      ) : (
                        <Sparkles
                          size={25}
                          className="text-[#7C9EFF]"
                        />
                      )}
                    </div>

                    <h3 className="text-xl font-semibold text-[#F1F3F5]">
                      {mode === 'repository'
                        ? 'Explore your repository'
                        : 'What are we building today?'}
                    </h3>

                    <p className="mt-2 max-w-md text-sm leading-6 text-[#929AA5]">
                      {mode === 'repository'
                        ? 'Ask questions about your indexed source code. DevSync retrieves relevant code and generates grounded answers.'
                        : 'Ask about architecture, debugging, AI engineering, databases, or your development workflow.'}
                    </p>

                    <div className="mt-8 grid w-full max-w-2xl gap-2 sm:grid-cols-2">
                      {currentSuggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() =>
                            void sendMessage(undefined, suggestion)
                          }
                          disabled={
                            loading ||
                            (mode === 'repository' &&
                              !selectedRepositoryId)
                          }
                          className="rounded-xl border border-[#292F36] bg-[#111418] p-3 text-left text-xs leading-5 text-[#929AA5] transition hover:border-[#7C9EFF]/50 hover:bg-[#171B20] hover:text-[#F1F3F5] disabled:opacity-40"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((message) => (
                  <div
                    key={message.id}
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
                        {message.role === 'assistant'
                          ? 'DevSync AI'
                          : 'You'}
                      </div>

                      <div className="whitespace-pre-wrap break-words text-sm leading-7 text-[#F1F3F5]">
                        {message.content}
                      </div>

                      {message.sources && message.sources.length > 0 && (
                        <div className="mt-4 border-t border-[#292F36] pt-3">
                          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#929AA5]">
                            <FileCode2
                              size={13}
                              className="text-[#7C9EFF]"
                            />
                            Retrieved sources ({message.sources.length})
                          </div>

                          <div className="space-y-2">
                            {message.sources.map((source, index) => (
                              <div
                                key={`${source.file_path}-${index}`}
                                className="rounded-lg border border-[#292F36] bg-[#171B20] px-3 py-2"
                              >
                                <div className="break-all text-xs font-medium text-[#7C9EFF]">
                                  {source.file_path}
                                </div>

                                <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-[#929AA5]">
                                  {source.symbol_name && (
                                    <span>{source.symbol_name}</span>
                                  )}

                                  {source.start_line != null && (
                                    <span>
                                      Lines {source.start_line}
                                      {source.end_line != null &&
                                        source.end_line !== source.start_line &&
                                        `–${source.end_line}`}
                                    </span>
                                  )}

                                  {typeof source.similarity === 'number' && (
                                    <span>
                                      Similarity{' '}
                                      {(source.similarity * 100).toFixed(1)}%
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#292F36] bg-[#171B20]">
                      <Bot
                        size={16}
                        className="text-[#7C9EFF]"
                      />
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border border-[#292F36] bg-[#111418] px-4 py-3 text-xs text-[#929AA5]">
                      <LoaderCircle
                        size={14}
                        className="animate-spin"
                      />
                      {mode === 'repository'
                        ? 'Searching code and generating answer...'
                        : 'DevSync AI is thinking...'}
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Error */}
              {error && (
                <div className="mb-3 flex items-start gap-2 rounded-lg border border-[#F85149]/30 bg-[#F85149]/5 px-4 py-3 text-xs text-[#F85149]">
                  <AlertCircle
                    size={15}
                    className="mt-0.5 shrink-0"
                  />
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
                    placeholder={
                      mode === 'repository'
                        ? 'Ask a question about the selected repository...'
                        : 'Ask DevSync anything about software development...'
                    }
                    rows={2}
                    maxLength={12000}
                    disabled={loading || loadingMessages}
                    className="max-h-40 min-h-[48px] flex-1 resize-y bg-transparent px-2 py-2 text-sm text-[#F1F3F5] outline-none placeholder:text-[#69727D] disabled:opacity-50"
                  />

                  <button
                    type="submit"
                    disabled={
                      !input.trim() ||
                      loading ||
                      loadingMessages ||
                      (mode === 'repository' && !selectedRepositoryId)
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#7C9EFF] text-[#090A0C] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Send message"
                  >
                    {loading ? (
                      <LoaderCircle
                        size={17}
                        className="animate-spin"
                      />
                    ) : (
                      <Send size={17} />
                    )}
                  </button>
                </div>

                <div className="mt-2 flex justify-between text-[11px] text-[#69727D]">
                  <span>Enter to send · Shift + Enter for a new line</span>

                  <span>
                    {mode === 'repository'
                      ? 'DevSync RAG · Gemini'
                      : 'DevSync AI · Gemini'}
                  </span>
                </div>
              </form>
            </div>
          </div>
        </div>
      </PageBody>
    </div>
  );
}