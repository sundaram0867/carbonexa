import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BarChart2, Check, Database, Edit3, FolderSearch, MessageSquare, Plus, Search, Send, ShieldCheck, Sparkles } from 'lucide-react';
import carbonexaLogo from '../assets/carbonexa-logo.png';
import { loadDocumentLibrary } from '../data/documentLibrary';
import { getAuthenticatedUser } from '../services/authService';
import { getAssistantConversationStorageKey, loadAssistantConversationState, saveAssistantConversationState } from '../services/assistantConversationService';
import { getReportsWorkspacePath, normalizeRole, roleNavItems, roles } from '../services/rbac';
import useActiveRole from '../hooks/useActiveRole';
import { runRoleFunction } from '../services/roleFunctionRegistry';
import './AIAssistant.css';

const navigationPages = [
  { label: 'Dashboard', path: '/' },
  { label: 'Intelligence', path: '/intelligence' },
  { label: 'Documents', path: '/documents' },
  { label: 'Analysis', path: '/analysis' },
  { label: 'Shift Handover', path: '/shift-handover' },
  { label: 'Archives', path: '/archives' },
  { label: 'Settings', path: '/settings' },
  { label: 'Notifications', path: '/notifications' },
];

const searchStopWords = new Set([
  'a', 'all', 'and', 'can', 'document', 'documents', 'file', 'files', 'find',
  'for', 'folder', 'folders', 'in', 'is', 'latest', 'locate', 'me', 'my', 'of', 'open', 'please',
  'search', 'show', 'the', 'to', 'where', 'which',
]);

function getAssistantResponse(prompt, role) {
  const normalizedPrompt = prompt.toLowerCase();
  const roleNavigationPages = [
    ...navigationPages,
    { label: roles[role].reportsLabel, path: getReportsWorkspacePath(role) },
  ];
  const destination = roleNavigationPages
    .filter((item) => roleNavItems[role].includes(item.path))
    .find((item) => (
      normalizedPrompt.includes(item.label.toLowerCase())
      && /\b(open|go|navigate|show|take me)\b/.test(normalizedPrompt)
    ));

  if (destination) {
    return { handled: true, text: `Open ${destination.label} to continue.`, destination };
  }

  if (/\b(file|files|document|documents|folder|folders|find|search|locate|where)\b/.test(normalizedPrompt)) {
    const terms = normalizedPrompt
      .replace(/[^a-z0-9._-]+/g, ' ')
      .split(/\s+/)
      .filter((term) => term && !searchStopWords.has(term));
    const { files, folders, error } = loadDocumentLibrary();
    const matchingFiles = files.filter((file) => {
      const searchableText = `${file.name.replace(/[_-]/g, ' ')} ${file.folder} ${file.category}`.toLowerCase();
      return terms.length === 0 || terms.every((term) => searchableText.includes(term));
    });
    const matches = matchingFiles.slice(0, 6);

    return {
      handled: true,
      text: `${error ? `${error} ` : ''}${matchingFiles.length
        ? `Found ${matchingFiles.length} matching ${matchingFiles.length === 1 ? 'file' : 'files'} in your saved library${matchingFiles.length > matches.length ? `; showing the first ${matches.length}` : ''}:`
        : 'No files matched that search in the saved library. Try a file name, category, or folder such as “safety”, “water”, or “geological”.'}`,
      files: matches.map((file) => ({
        ...file,
        folderExists: folders.some((folder) => folder.name === file.folder),
      })),
    };
  }

  return {
    handled: false,
  };
}

function createLocalId(prefix) {
  const uniquePart = globalThis.crypto?.randomUUID?.()
    || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  return `${prefix}-${uniquePart}`;
}

function AIAssistant() {
  const user = getAuthenticatedUser();
  const activeRole = normalizeRole(user?.role);
  const storageKey = getAssistantConversationStorageKey(user, activeRole);
  return <AssistantWorkspace key={storageKey} activeRole={activeRole} storageKey={storageKey} />;
}

function AssistantWorkspace({ activeRole, storageKey }) {
  const { activeRole: workMapRole, canAccess, hasFunction } = useActiveRole(activeRole);
  const canQueryRag = canAccess('rag', 'read');
  const reportGuidance = activeRole === 'mining_engineer'
    ? { prompt: 'What should a mine design review cover?', summary: 'Review design assumptions, sequencing and production plans' }
    : activeRole === 'geologist'
    ? { prompt: 'What sections should I include in a geological survey report?', summary: 'Get guidance for surveys, boreholes and technical findings' }
    : activeRole === 'compliance_reporting'
      ? { prompt: 'What evidence should I include in an environmental compliance report?', summary: 'Get guidance for evidence, validation and regulatory submissions' }
      : { prompt: 'How should I structure a monthly production report?', summary: 'Get guidance for production, operations and project results' };
  const [conversationState, setConversationState] = useState(() => ({
    storageKey,
    ...loadAssistantConversationState(storageKey),
  }));
  const [inputValue, setInputValue] = useState('');
  const [conversationSearch, setConversationSearch] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState(null);
  const inputRef = useRef(null);
  const messages = conversationState.storageKey === storageKey
    ? conversationState.conversations.find((conversation) => conversation.id === conversationState.activeId)?.messages || []
    : [];
  const currentMessages = messages.length > 0 ? messages : [{
    id: 'welcome',
    sender: 'ai',
    text: `Hello! I can help with the ${roles[activeRole].shortLabel} workspace.\n\nI can search saved document names, categories and folders, and open pages available to your role. Gemini-generated answers are available when the service is connected.`,
    time: 'Ready',
    localOnly: true,
  }];
  const visibleConversations = conversationState.storageKey === storageKey
    ? conversationState.conversations.filter((conversation) => conversation.title.toLowerCase().includes(conversationSearch.trim().toLowerCase()))
    : [];

  useEffect(() => {
    if (conversationState.storageKey !== storageKey) return;
    saveAssistantConversationState(storageKey, conversationState);
  }, [conversationState, storageKey]);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((response) => response.ok ? response.json() : null)
      .then((status) => {
        if (active) setGeminiConfigured(Boolean(status?.geminiConfigured));
      })
      .catch(() => {
        if (active) setGeminiConfigured(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputValue.trim() || isSending) return;
    const prompt = inputValue.trim();
    const localResponse = getAssistantResponse(prompt, activeRole);

    const userMsg = {
      id: createLocalId('message'),
      sender: 'user',
      text: prompt,
      time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      localOnly: localResponse.handled,
    };
    const conversationId = conversationState.activeId || createLocalId('conversation');
    const startingMessages = currentMessages;
    const saveMessages = (nextMessages) => {
      setConversationState((currentState) => {
        if (currentState.storageKey !== storageKey) return currentState;
        const existing = currentState.conversations.find((conversation) => conversation.id === conversationId);
        const title = existing?.title || (prompt.length > 56 ? `${prompt.slice(0, 53).trimEnd()}…` : prompt);
        const updatedConversation = {
          id: conversationId,
          title,
          updatedAt: new Date().toISOString(),
          messages: nextMessages,
        };
        const conversations = [updatedConversation, ...currentState.conversations.filter((conversation) => conversation.id !== conversationId)]
          .slice(0, 30);
        return { ...currentState, conversations, activeId: conversationId };
      });
    };
    setInputValue('');

    if (!canQueryRag) {
      return;
    }
    const ragFn = hasFunction('queryTroubleshootingRag')
      ? 'queryTroubleshootingRag'
      : hasFunction('querySopRag')
        ? 'querySopRag'
        : hasFunction('getGradeControlPrompts')
          ? 'getGradeControlPrompts'
          : null;
    if (ragFn) {
      runRoleFunction(workMapRole.id, ragFn, {
        question: prompt,
        topic: prompt,
      });
    }

    if (localResponse.handled) {
      const assistantResponse = { ...localResponse };
      delete assistantResponse.handled;
      saveMessages([...startingMessages, userMsg, {
        id: createLocalId('message'),
        sender: 'ai',
        ...assistantResponse,
        time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      }]);
      return;
    }

    const history = startingMessages
      .filter((message) => (
        !message.localOnly
        && !message.files
        && !message.destination
        && (message.sender === 'user' || message.sender === 'ai')
      ))
      .slice(-12)
      .map((message) => ({
        role: message.sender === 'user' ? 'user' : 'model',
        text: message.text,
      }));

    saveMessages([...startingMessages, userMsg]);
    setIsSending(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: prompt, history, role: activeRole }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        const serverMessage = typeof result?.error === 'string' ? result.error : '';
        if (response.status === 502) {
          throw new Error(`The AI service gateway returned HTTP 502.${serverMessage ? ` ${serverMessage}` : ''} Check that Carbonexa is running on the URL printed by Vite and review its server logs.`);
        }
        if (response.status >= 500 && !serverMessage) {
          throw new Error('The Carbonexa backend is unavailable. Check that the frontend and API are running from this project.');
        }
        throw new Error(serverMessage || 'Gemini could not answer just now. Please try again.');
      }
      if (typeof result?.text !== 'string' || !result.text.trim()) {
        throw new Error('The AI service returned an invalid response. Please try again.');
      }

      saveMessages([...startingMessages, userMsg, {
        id: createLocalId('message'),
        sender: 'ai',
        text: result.text.trim(),
        time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      }]);
    } catch (error) {
      saveMessages([...startingMessages, userMsg, {
        id: createLocalId('message'),
        sender: 'ai',
        text: error instanceof TypeError
          ? 'The Carbonexa backend is unavailable. Check that the frontend and API are running, then try again.'
          : error.message || 'Gemini could not answer just now. Please try again.',
        time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      }]);
    } finally {
      setIsSending(false);
    }
  };

  const handleQuickPrompt = (promptText) => {
    setInputValue(promptText);
    inputRef.current?.focus();
  };

  const handleNewChat = () => {
    setConversationState((currentState) => currentState.storageKey === storageKey
      ? { ...currentState, activeId: null }
      : currentState);
  };

  const selectConversation = (conversationId) => {
    if (isSending) return;
    setConversationState((currentState) => currentState.storageKey === storageKey
      ? { ...currentState, activeId: conversationId }
      : currentState);
  };

  const suggestedPrompts = [
    { title: 'Find a safety file', detail: 'Search the saved document library', prompt: 'Find a safety file', icon: FolderSearch, tag: 'Saved files' },
    { title: roles[activeRole].reportsLabel, detail: 'Open your role-specific reporting page', prompt: `Open ${roles[activeRole].reportsLabel}`, icon: Edit3, tag: 'Workspace' },
    { title: 'Get report guidance', detail: reportGuidance.summary, prompt: reportGuidance.prompt, icon: BarChart2, tag: 'Gemini' },
  ];

  return (
    <main className="workspace-page assistant-page">
      <header className="assistant-page-heading workspace-photo-hero">
        <div>
          <span className="assistant-page-eyebrow"><Sparkles size={14} aria-hidden="true" /> WORKSPACE INTELLIGENCE</span>
          <h1>AI Assistant</h1>
          <p>Search saved files, open the right workspace, or ask a mining question.</p>
        </div>
        <div className="assistant-page-status">
          <span className={`assistant-connection-status${geminiConfigured ? ' is-connected' : geminiConfigured === null ? ' is-checking' : ''}`} role="status" aria-live="polite">
            <i aria-hidden="true" />
            {geminiConfigured === null ? 'Checking Gemini' : geminiConfigured ? 'Gemini connected' : 'Gemini not connected'}
          </span>
          <span className="assistant-role-context"><ShieldCheck size={14} aria-hidden="true" /> {roles[activeRole].shortLabel}</span>
        </div>
      </header>

      <div className="assistant-workbench-grid">
        <section className="assistant-chat-panel" aria-label="Carbonexa assistant chat">
          <header className="assistant-chat-header">
            <span className="assistant-chat-avatar"><img src={carbonexaLogo} alt="" /></span>
            <div className="assistant-chat-heading">
              <h2>Carbonexa Assistant</h2>
              <p>{geminiConfigured ? 'Ask a question or search the saved document library.' : geminiConfigured === null ? 'Checking AI availability; file search and workspace navigation are ready.' : 'Document search and workspace navigation are available. Gemini answers need a connection.'}</p>
            </div>
            <button className="assistant-new-chat" type="button" onClick={handleNewChat} disabled={isSending}>
              <Plus size={15} aria-hidden="true" /> New chat
            </button>
          </header>

          <div className="assistant-message-list" role="log" aria-label="Conversation messages" aria-live="polite" aria-busy={isSending}>
            {currentMessages.map((msg) => (
              <article className={`assistant-message${msg.sender === 'user' ? ' is-user' : ''}`} key={msg.id}>
                {msg.sender !== 'user' && <span className="assistant-message-avatar"><img src={carbonexaLogo} alt="" /></span>}
                <div className="assistant-message-content">
                  <span className="assistant-message-author">{msg.sender === 'user' ? 'You' : 'Carbonexa'}</span>
                  <div className="assistant-message-bubble">
                    <p>{msg.text}</p>
                    {msg.destination && (
                      <Link className="assistant-response-link" to={msg.destination.path}>
                        Open {msg.destination.label} <ArrowUpRight size={14} aria-hidden="true" />
                      </Link>
                    )}
                    {msg.files?.map((file) => (
                      <Link className="assistant-file-result" key={file.id} to={`/documents?search=${encodeURIComponent(file.name)}`}>
                        <span className="assistant-file-icon"><Database size={15} aria-hidden="true" /></span>
                        <span><strong>{file.name}</strong><small>{file.folderExists ? file.folder : 'Folder no longer exists'} · {file.category} · {file.size}</small></span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                  <time className="assistant-message-time">{msg.time}</time>
                </div>
              </article>
            ))}
            {isSending && (
              <div className="assistant-thinking" role="status">
                <span className="assistant-thinking-dots" aria-hidden="true"><i /><i /><i /></span>
                Gemini is preparing a response…
              </div>
            )}
          </div>

          <div className="assistant-composer-area">
            <form className="assistant-chat-input" onSubmit={handleSendMessage}>
              <label className="assistant-sr-only" htmlFor="assistant-message-input">Message Carbonexa Assistant</label>
              <textarea
                ref={inputRef}
                id="assistant-message-input"
                rows={2}
                placeholder="Ask about mining, geology, reports, or find a saved file…"
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                disabled={isSending || !canQueryRag}
              />
              <div className="assistant-composer-footer">
                <span>Enter to send <b>·</b> Shift + Enter for a new line</span>
                <button type="submit" disabled={isSending || !canQueryRag || !inputValue.trim()} aria-label="Send message">
                  {isSending ? <span className="assistant-send-spinner" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
                  <span>{isSending ? 'Sending' : 'Send'}</span>
                </button>
              </div>
            </form>
            <p className="assistant-composer-note">AI answers are generated only when Gemini is connected. Check operational or compliance decisions against source records.</p>
          </div>
        </section>

        <aside className="assistant-tools-column" aria-label="Assistant tools and prompts">
          <section className="assistant-role-card">
            <span className="assistant-role-card-icon"><ShieldCheck size={17} aria-hidden="true" /></span>
            <div>
              <span className="assistant-panel-eyebrow">ACTIVE WORKSPACE</span>
              <h2>{roles[activeRole].shortLabel}</h2>
              <p>Suggestions and workspace links follow this role.</p>
            </div>
            <Check size={16} aria-label="Role context active" />
          </section>

          <section className="assistant-history-card" aria-label="Saved conversations">
            <div className="assistant-section-title">
              <div><span className="assistant-panel-eyebrow">CHAT HISTORY</span><h2>Saved conversations <span>{visibleConversations.length}</span></h2></div>
            </div>
            <label className="assistant-history-search">
              <Search size={14} aria-hidden="true" />
              <span className="assistant-sr-only">Search saved conversations</span>
              <input
                type="search"
                value={conversationSearch}
                onChange={(event) => setConversationSearch(event.target.value)}
                placeholder="Search your chats"
                aria-label="Search saved conversations"
              />
            </label>
            {visibleConversations.length ? (
              <div className="assistant-history-list">
                {visibleConversations.map((conversation) => (
                  <button
                    className={`assistant-history-item${conversation.id === conversationState.activeId ? ' is-active' : ''}`}
                    type="button"
                    key={conversation.id}
                    onClick={() => selectConversation(conversation.id)}
                    disabled={isSending}
                    aria-current={conversation.id === conversationState.activeId ? 'true' : undefined}
                  >
                    <span className="assistant-history-item-icon"><MessageSquare size={14} aria-hidden="true" /></span>
                    <span className="assistant-history-item-copy">
                      <strong>{conversation.title}</strong>
                      <small>{new Date(conversation.updatedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="assistant-history-empty">{conversationSearch.trim() ? 'No saved chats match that search.' : 'Chats you start here will be saved for this role.'}</p>
            )}
            <p className="assistant-history-note">Saved locally in this browser and separated by role.</p>
          </section>

          <section className="assistant-tools-card">
            <div className="assistant-section-title">
              <div><span className="assistant-panel-eyebrow">AVAILABLE HERE</span><h2>What I can do</h2></div>
            </div>
            <div className="assistant-tool-list">
              <article><span><FolderSearch size={16} aria-hidden="true" /></span><div><strong>Search saved files</strong><small>Match filenames, categories and folders.</small></div><Check size={14} aria-hidden="true" /></article>
              <article><span><ArrowUpRight size={16} aria-hidden="true" /></span><div><strong>Navigate the workspace</strong><small>Open pages available to your role.</small></div><Check size={14} aria-hidden="true" /></article>
              <article className={geminiConfigured ? 'is-available' : 'is-unavailable'}><span><Sparkles size={16} aria-hidden="true" /></span><div><strong>Answer mining questions</strong><small>{geminiConfigured ? 'Gemini is ready to respond.' : 'Connect Gemini to enable generated answers.'}</small></div><i aria-label={geminiConfigured ? 'Available' : 'Unavailable'} /></article>
            </div>
          </section>

          <section className="assistant-suggestions-card">
            <div className="assistant-section-title">
              <div><span className="assistant-panel-eyebrow">START WITH A PROMPT</span><h2>Suggested for you</h2></div>
            </div>
            <div className="assistant-suggestion-list">
              {suggestedPrompts.map(({ title, detail, prompt, icon: Icon, tag }) => (
                <button className="assistant-suggestion-card" key={`side-${title}`} type="button" onClick={() => handleQuickPrompt(prompt)} disabled={isSending}>
                  <span className="assistant-suggestion-icon"><Icon size={16} aria-hidden="true" /></span>
                  <span className="assistant-suggestion-copy"><strong>{title}</strong><small>{detail}</small></span>
                  <span className="assistant-suggestion-tag">{tag}</span>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}

export default AIAssistant;
