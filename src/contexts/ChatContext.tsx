import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  createConversation,
  deleteConversation,
  getConversationMessages,
  getConversations,
  renameConversation,
  saveChatMessage,
  type ChatConversation,
  type ChatMessage,
  type ChatMode,
  type ChatSource,
} from '@/lib/chatService';

interface ChatContextValue {
  conversations: ChatConversation[];
  messages: ChatMessage[];
  activeConversationId: string | null;
  activeConversation: ChatConversation | null;
  loadingConversations: boolean;
  loadingMessages: boolean;

  loadConversations: (projectId: string | null) => Promise<void>;
  selectConversation: (id: string) => Promise<void>;

  startConversation: (data: {
    projectId: string | null;
    repositoryId: string | null;
    mode: ChatMode;
  }) => Promise<ChatConversation>;

  addMessage: (
    data: {
      role: 'user' | 'assistant';
      content: string;
      sources?: ChatSource[];
    },
    conversationId?: string,
  ) => Promise<void>;

  renameChat: (id: string, title: string) => Promise<void>;
  removeConversation: (id: string) => Promise<void>;
  clearActiveMessages: () => void;
}

const ChatContext = createContext<ChatContextValue | undefined>(undefined);

const STORAGE_KEY = 'devsync_active_conversation';

export function ChatProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const activeConversation =
    conversations.find(
      (conversation) => conversation.id === activeConversationId,
    ) ?? null;

  const loadConversations = useCallback(async (projectId: string | null) => {
    setLoadingConversations(true);

    try {
      const result = await getConversations(projectId);

      setConversations(result);

      const storedId = localStorage.getItem(STORAGE_KEY);

      const nextConversation =
        result.find((item) => item.id === storedId) ??
        result[0] ??
        null;

      if (!nextConversation) {
        setActiveConversationId(null);
        setMessages([]);
        localStorage.removeItem(STORAGE_KEY);
        return;
      }

      setActiveConversationId(nextConversation.id);
      localStorage.setItem(STORAGE_KEY, nextConversation.id);

      setLoadingMessages(true);

      try {
        const history = await getConversationMessages(nextConversation.id);
        setMessages(history);
      } finally {
        setLoadingMessages(false);
      }
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  const selectConversation = useCallback(async (id: string) => {
    setLoadingMessages(true);

    try {
      const history = await getConversationMessages(id);

      setMessages(history);
      setActiveConversationId(id);
      localStorage.setItem(STORAGE_KEY, id);
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const startConversation = useCallback(async (data: {
    projectId: string | null;
    repositoryId: string | null;
    mode: ChatMode;
  }) => {
    const conversation = await createConversation({
      projectId: data.projectId,
      repositoryId: data.repositoryId,
      mode: data.mode,
    });

    setConversations((current) => [
      conversation,
      ...current,
    ]);

    setMessages([]);
    setActiveConversationId(conversation.id);

    localStorage.setItem(STORAGE_KEY, conversation.id);

    return conversation;
  }, []);

  const addMessage = useCallback(async (
    data: {
      role: 'user' | 'assistant';
      content: string;
      sources?: ChatSource[];
    },
    conversationId?: string,
  ) => {
    const targetId = conversationId ?? activeConversationId;

    if (!targetId) {
      throw new Error('No active conversation.');
    }

    const message = await saveChatMessage({
      conversationId: targetId,
      role: data.role,
      content: data.content,
      sources: data.sources,
    });

    if (targetId === activeConversationId) {
      setMessages((current) => [...current, message]);
    }

    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === targetId
          ? {
              ...conversation,
              updated_at: message.created_at,
              title:
                conversation.title === 'New conversation' &&
                data.role === 'user'
                  ? data.content.slice(0, 55)
                  : conversation.title,
            }
          : conversation,
      ),
    );

    if (data.role === 'user') {
      const existing = conversations.find(
        (conversation) => conversation.id === targetId,
      );

      if (existing?.title === 'New conversation') {
        await renameConversation(targetId, data.content.slice(0, 55));
      }
    }
  }, [activeConversationId, conversations]);

  const renameChat = useCallback(async (id: string, title: string) => {
    await renameConversation(id, title);

    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === id
          ? { ...conversation, title }
          : conversation,
      ),
    );
  }, []);

  const removeConversation = useCallback(async (id: string) => {
    await deleteConversation(id);

    setConversations((current) =>
      current.filter((conversation) => conversation.id !== id),
    );

    if (activeConversationId === id) {
      setActiveConversationId(null);
      setMessages([]);
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [activeConversationId]);

  const clearActiveMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const value = useMemo(
    () => ({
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
      renameChat,
      removeConversation,
      clearActiveMessages,
    }),
    [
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
      renameChat,
      removeConversation,
      clearActiveMessages,
    ],
  );

  return (
    <ChatContext.Provider value={value}>
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const context = useContext(ChatContext);

  if (!context) {
    throw new Error('useChat must be used inside ChatProvider.');
  }

  return context;
}