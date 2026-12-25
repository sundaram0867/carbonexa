const storagePrefix = 'carbonexa-assistant-conversations:v1';
const maxConversations = 30;
const maxMessagesPerConversation = 100;

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function sanitizeMessage(message) {
  if (!isObject(message) || !['ai', 'user'].includes(message.sender) || typeof message.text !== 'string') {
    return null;
  }

  return {
    id: typeof message.id === 'string' || typeof message.id === 'number' ? message.id : `${Date.now()}`,
    sender: message.sender,
    text: message.text.slice(0, 20000),
    time: typeof message.time === 'string' ? message.time.slice(0, 40) : '',
    ...(message.localOnly ? { localOnly: true } : {}),
    ...(isObject(message.destination) && typeof message.destination.path === 'string'
      ? { destination: { label: String(message.destination.label || '').slice(0, 120), path: message.destination.path.slice(0, 500) } }
      : {}),
    ...(Array.isArray(message.files) ? { files: message.files.slice(0, 6).map((file) => ({
      id: String(file.id || ''),
      name: String(file.name || '').slice(0, 240),
      folder: String(file.folder || '').slice(0, 120),
      category: String(file.category || '').slice(0, 120),
      size: String(file.size || '').slice(0, 40),
      folderExists: Boolean(file.folderExists),
    })) } : {}),
  };
}

function sanitizeConversation(conversation) {
  if (!isObject(conversation) || typeof conversation.id !== 'string' || !Array.isArray(conversation.messages)) {
    return null;
  }

  const messages = conversation.messages
    .slice(-maxMessagesPerConversation)
    .map(sanitizeMessage)
    .filter(Boolean);
  if (messages.length === 0) return null;

  return {
    id: conversation.id.slice(0, 100),
    title: typeof conversation.title === 'string' ? conversation.title.slice(0, 100) : 'Conversation',
    updatedAt: typeof conversation.updatedAt === 'string' ? conversation.updatedAt : new Date().toISOString(),
    messages,
  };
}

export function getAssistantConversationStorageKey(user, role) {
  const identity = user?.email || user?.name || 'workspace-user';
  return `${storagePrefix}:${encodeURIComponent(String(identity).trim().toLowerCase())}:${encodeURIComponent(role || 'default')}`;
}

export function loadAssistantConversationState(storageKey) {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (!saved) return { conversations: [], activeId: null };

    const parsed = JSON.parse(saved);
    if (!isObject(parsed) || parsed.version !== 1 || !Array.isArray(parsed.conversations)) {
      return { conversations: [], activeId: null };
    }

    const conversations = parsed.conversations
      .map(sanitizeConversation)
      .filter(Boolean)
      .sort((first, second) => Date.parse(second.updatedAt) - Date.parse(first.updatedAt))
      .slice(0, maxConversations);
    const activeId = parsed.activeId === null
      ? null
      : conversations.some((conversation) => conversation.id === parsed.activeId)
        ? parsed.activeId
        : conversations[0]?.id || null;

    return { conversations, activeId };
  } catch {
    return { conversations: [], activeId: null };
  }
}

export function saveAssistantConversationState(storageKey, state) {
  try {
    const conversations = (state?.conversations || [])
      .map(sanitizeConversation)
      .filter(Boolean)
      .sort((first, second) => Date.parse(second.updatedAt) - Date.parse(first.updatedAt))
      .slice(0, maxConversations);
    const activeId = state?.activeId === null
      ? null
      : conversations.some((conversation) => conversation.id === state?.activeId)
        ? state.activeId
        : conversations[0]?.id || null;
    window.localStorage.setItem(storageKey, JSON.stringify({ version: 1, conversations, activeId }));
    return true;
  } catch {
    return false;
  }
}
