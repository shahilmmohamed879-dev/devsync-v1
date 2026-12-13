import { supabase } from '@/lib/supabaseClient';

export type ChatMode = 'general' | 'repository';

export interface ChatSource {
  file_path: string;
  symbol_name: string | null;
  start_line: number | null;
  end_line: number | null;
  similarity: number;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  sources: ChatSource[];
  created_at: string;
}

export interface ChatConversation {
  id: string;
  project_id: string | null;
  repository_id: string | null;
  title: string;
  mode: ChatMode;
  created_at: string;
  updated_at: string;
}

function getClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  return supabase;
}

// Create a conversation.

export async function createConversation(data: {
  projectId: string | null;
  repositoryId: string | null;
  title?: string;
  mode: ChatMode;
}): Promise<ChatConversation> {
  const client = getClient();

  const { data: conversation, error } = await client
    .from('assistant_conversations')
    .insert({
      project_id: data.projectId,
      repository_id: data.repositoryId,
      title: data.title || 'New conversation',
      mode: data.mode,
    })
    .select()
    .single();

  if (error) throw error;

  return conversation as ChatConversation;
}

// Retrieve all conversations.

export async function getConversations(
  projectId: string | null,
): Promise<ChatConversation[]> {
  const client = getClient();

  let query = client
    .from('assistant_conversations')
    .select('*')
    .order('updated_at', { ascending: false });

  if (projectId) {
    query = query.eq('project_id', projectId);
  } else {
    query = query.is('project_id', null);
  }

  const { data, error } = await query;

  if (error) throw error;

  return (data || []) as ChatConversation[];
}

// Retrieve messages from a conversation.

export async function getConversationMessages(
  conversationId: string,
): Promise<ChatMessage[]> {
  const client = getClient();

  const { data, error } = await client
    .from('assistant_messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });

  if (error) throw error;

  return (data || []) as ChatMessage[];
}

// Save a message.

export async function saveChatMessage(data: {
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
}): Promise<ChatMessage> {
  const client = getClient();

  const { data: message, error } = await client
    .from('assistant_messages')
    .insert({
      conversation_id: data.conversationId,
      role: data.role,
      content: data.content,
      sources: data.sources || [],
    })
    .select()
    .single();

  if (error) throw error;

  const { error: updateError } = await client
    .from('assistant_conversations')
    .update({
      updated_at: new Date().toISOString(),
    })
    .eq('id', data.conversationId);

  if (updateError) throw updateError;

  return message as ChatMessage;
}

// Rename a conversation.

export async function renameConversation(
  conversationId: string,
  title: string,
): Promise<void> {
  const client = getClient();

  const { error } = await client
    .from('assistant_conversations')
    .update({
      title,
      updated_at: new Date().toISOString(),
    })
    .eq('id', conversationId);

  if (error) throw error;
}

// Delete a conversation.

export async function deleteConversation(
  conversationId: string,
): Promise<void> {
  const client = getClient();

  const { error } = await client
    .from('assistant_conversations')
    .delete()
    .eq('id', conversationId);

  if (error) throw error;
}