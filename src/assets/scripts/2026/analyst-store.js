import { normalizeFilters, salesUrl } from './sales-data.mjs';

const prefix = 'adminator-analyst-v1:';
const activeKey = 'adminator-analyst-active';
const validId = /^[a-z0-9-]{1,64}$/;

export function conversationUrl(chat) {
  const page = salesUrl('analyst.html', chat.filters);
  return `${page}${page.includes('?') ? '&' : '?'}chat=${chat.id}`;
}

function chatId() {
  return crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function newConversation(name, filters) {
  const id = chatId();
  return { id, name, filters: normalizeFilters(filters), draft: '', turns: [], updated: Date.now() };
}

// Never restore markup or destinations from storage. Evidence is rebuilt from the report.
function readTurn(turn) {
  if (!turn || typeof turn.question !== 'string' || !turn.question.trim()) return null;
  const { question, answer } = turn;
  const saved = { question: question.slice(0, 1600), answer: null };
  if (typeof answer?.title === 'string' && typeof answer.text === 'string') {
    saved.answer = {
      title: answer.title, text: answer.text, hasEvidence: answer.hasEvidence === true,
      showChart: answer.showChart === true, filters: answer.filters && normalizeFilters(answer.filters),
      channel: typeof answer.channel === 'string' ? answer.channel : undefined,
      orderId: typeof answer.orderId === 'string' ? answer.orderId : undefined,
      metric: typeof answer.metric === 'string' ? answer.metric : undefined,
    };
  }
  return saved;
}

function readChat(raw, id) {
  try {
    const data = JSON.parse(raw);
    if (!data || !validId.test(id) || data.id !== id || !Array.isArray(data.turns) ||
        typeof data.name !== 'string' || !data.name.trim()) return null;
    return {
      id, name: data.name.trim().slice(0, 64), filters: normalizeFilters(data.filters),
      draft: typeof data.draft === 'string' ? data.draft.slice(0, 1600) : '',
      turns: data.turns.map(readTurn).filter(Boolean),
      updated: Number.isFinite(data.updated) ? data.updated : 0,
    };
  } catch { return null; }
}

export function readConversations(versions = new Map()) {
  const chats = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      const raw = localStorage.getItem(key);
      const chat = readChat(raw, key.slice(prefix.length));
      if (chat) {
        versions.set(chat.id, raw);
        chats.push(chat);
      }
    }
  } catch { /* The analyst can also run entirely in memory. */ }
  return chats.sort((a, b) => b.updated - a.updated);
}

export function openLibrary(params, panel) {
  const versions = new Map();
  const chats = readConversations(versions);
  let active;
  let notice = '';
  const unavailable = () => { notice = 'Storage unavailable. Changes will last only on this page.'; };
  const filters = normalizeFilters(params);
  const scope = salesUrl('sales.html', filters);
  const matches = chat => salesUrl('sales.html', chat.filters) === scope;
  const hasScope = panel || ['period', 'channel', 'day'].some(key => params.has(key));
  try {
    const last = localStorage.getItem(activeKey);
    active = chats.find(chat => chat.id === params.get('chat')) ||
      chats.find(chat => chat.id === last && (!hasScope || matches(chat)));
  } catch { unavailable(); }
  active ||= hasScope ? chats.find(matches) : chats[0];

  // Keep the comparison briefings useful in a fresh demo without inventing user messages.
  if (!chats.length) {
    for (const [name, channel] of [['Weekly sales', 'all'], ['Online store', 'online'], ['Retail review', 'retail']]) {
      const chat = newConversation(name, { channel });
      chat.updated = 3 - chats.length;
      chats.push(chat);
      try {
        const raw = JSON.stringify(chat);
        localStorage.setItem(prefix + chat.id, raw);
        versions.set(chat.id, raw);
      } catch { unavailable(); }
    }
    active = chats.find(matches);
  }

  return {
    chats,
    active,
    get notice() { return notice; },
    select(chat) {
      this.active = chat;
      try { localStorage.setItem(activeKey, chat.id); } catch { unavailable(); }
    },
    save(chat) {
      // Only write this chat. If another tab changed it, preserve both edits.
      try {
        const raw = localStorage.getItem(prefix + chat.id);
        if (versions.has(chat.id) && versions.get(chat.id) !== raw) {
          const latest = readChat(raw, chat.id);
          versions.set(chat.id, raw);
          const index = chats.indexOf(chat);
          if (latest) chats.splice(index, 1, latest);
          else chats.splice(index, 1);
          chat.id = chatId();
          chat.name = `${chat.name.slice(0, 57)} (copy)`;
          notice = 'This chat changed in another tab. Your edits are in a separate copy.';
        }
        chat.updated = Math.max(Date.now(), chat.updated + 1);
        const value = JSON.stringify(chat);
        localStorage.setItem(prefix + chat.id, value);
        versions.set(chat.id, value);
      } catch { unavailable(); }
      if (!chats.includes(chat)) chats.unshift(chat);
      this.select(chat);
    },
    remove(chat) {
      try {
        if (versions.has(chat.id) && localStorage.getItem(prefix + chat.id) !== versions.get(chat.id)) {
          notice = 'This chat changed in another tab. Reload before deleting it.';
          return false;
        }
        localStorage.removeItem(prefix + chat.id);
        versions.delete(chat.id);
      } catch { unavailable(); }
      chats.splice(chats.indexOf(chat), 1);
      return true;
    },
  };
}
