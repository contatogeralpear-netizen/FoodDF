'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, CheckCheck, ExternalLink, LoaderCircle, MessageSquareText, Plus, Save, Search, SendHorizontal, Trash2, X, Zap } from 'lucide-react';
import { adminClient, type AdminRestaurant } from '@/lib/admin';
import { formatPhone } from '@/lib/domain';
import {
  CHAT_MAX_LENGTH,
  chatDay,
  chatDayKey,
  chatListTime,
  chatTime,
  DEFAULT_QUICK_REPLIES,
  initials,
  mergeMessages,
  type ChatMessage,
  type ChatThread,
} from '@/lib/chat';
import { whatsappLink } from '@/lib/reservations';
import { WhatsAppLogo } from '../whatsapp-logo';
import { PremiumLock, WHATSAPP_LOCK } from './premium-lock';

type Row = { id: number; sender: ChatMessage['sender']; body: string; created_at: string };
const toMessage = (r: Row): ChatMessage => ({ id: r.id, sender: r.sender, body: r.body, createdAt: r.created_at });
const phoneLabel = (p: string) => formatPhone(p.startsWith('55') && p.length > 11 ? p.slice(2) : p);

/** Menu "WhatsApp" do painel: conversas com os clientes vindas do balão do cardápio (somente texto). */
export function WhatsAppPanel({
  restaurant,
  unlimited,
  onUpgrade,
  onRestaurantSaved,
  onUnreadChange,
}: {
  restaurant: AdminRestaurant;
  unlimited: boolean;
  onUpgrade: () => void;
  onRestaurantSaved: (r: AdminRestaurant) => void;
  onUnreadChange: (n: number) => void;
}) {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [enabled, setEnabled] = useState(restaurant.chat_enabled !== false);
  const [replies, setReplies] = useState<string[]>(() => (restaurant.chat_quick_replies?.length ? restaurant.chat_quick_replies : DEFAULT_QUICK_REPLIES));
  const [newReply, setNewReply] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const lastId = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const active = threads.find(t => t.id === activeId) || null;

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const loadThreads = useCallback(async () => {
    const { data, error } = await adminClient()
      .from('chat_threads')
      .select('*')
      .eq('restaurant_id', restaurant.id)
      .order('last_message_at', { ascending: false })
      .limit(200);
    setLoading(false);
    if (error) return;
    const list = (data || []) as ChatThread[];
    setThreads(list);
    onUnreadChange(list.reduce((s, t) => s + (t.restaurant_unread || 0), 0));
  }, [restaurant.id, onUnreadChange]);

  const loadMessages = useCallback(async (threadId: string, after: number) => {
    const { data, error } = await adminClient()
      .from('chat_messages')
      .select('id,sender,body,created_at')
      .eq('thread_id', threadId)
      .gt('id', after)
      .order('id', { ascending: true })
      .limit(500);
    if (error || !data) return [];
    return (data as Row[]).map(toMessage);
  }, []);

  // Lista de conversas a cada 5s (com a aba visível).
  useEffect(() => {
    if (!unlimited) return;
    void loadThreads();
    const timer = setInterval(() => document.visibilityState === 'visible' && void loadThreads(), 5000);
    return () => clearInterval(timer);
  }, [unlimited, loadThreads]);

  // Conversa aberta: carrega tudo, marca como lida e busca novas a cada 4s.
  useEffect(() => {
    if (!activeId) return;
    let alive = true;
    setMessages([]);
    lastId.current = 0;
    setLoadingMessages(true);
    setConfirmDelete(false);
    const pull = async () => {
      const fresh = await loadMessages(activeId, lastId.current);
      if (!alive) return;
      setLoadingMessages(false);
      if (fresh.length) {
        setMessages(old => mergeMessages(old, fresh));
        lastId.current = Math.max(lastId.current, ...fresh.map(m => m.id));
        if (fresh.some(m => m.sender === 'customer')) {
          await adminClient().rpc('fooddf_chat_mark_read', { p_thread: activeId });
          setThreads(old => old.map(t => (t.id === activeId ? { ...t, restaurant_unread: 0 } : t)));
        }
      }
    };
    void pull();
    const timer = setInterval(() => document.visibilityState === 'visible' && void pull(), 4000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [activeId, loadMessages]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length, activeId]);

  // A conversa foi apagada em outra aba: fecha.
  useEffect(() => {
    if (activeId && !loading && !threads.some(t => t.id === activeId)) setActiveId('');
  }, [threads, activeId, loading]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('pt-BR');
    const digits = q.replace(/\D/g, '');
    if (!q) return threads;
    return threads.filter(t => t.customer_name.toLocaleLowerCase('pt-BR').includes(q) || (digits && t.customer_phone.includes(digits)));
  }, [threads, search]);

  async function send(body = text) {
    const msg = body.trim();
    if (!msg || !active || sending) return;
    setSending(true);
    setError('');
    const { data, error } = await adminClient().rpc('fooddf_chat_reply', { p_thread: active.id, p_body: msg });
    setSending(false);
    if (error || !data) return setError(error?.message || 'Não foi possível enviar a mensagem. Tente novamente.');
    const m = toMessage(data as Row);
    setMessages(old => mergeMessages(old, [m]));
    lastId.current = Math.max(lastId.current, m.id);
    setThreads(old =>
      [{ ...active, last_message: msg.slice(0, 140), last_sender: 'restaurant' as const, last_message_at: m.createdAt, restaurant_unread: 0 }, ...old.filter(t => t.id !== active.id)],
    );
    if (body === text) setText('');
    inputRef.current?.focus();
  }

  async function deleteContact() {
    if (!active) return;
    setDeleting(true);
    const { error } = await adminClient().from('chat_threads').delete().eq('id', active.id).eq('restaurant_id', restaurant.id);
    setDeleting(false);
    if (error) return setError('Não foi possível apagar o contato. Tente novamente.');
    setThreads(old => old.filter(t => t.id !== active.id));
    setActiveId('');
    setConfirmDelete(false);
    flash(`Contato ${active.customer_name} apagado com toda a conversa.`);
  }

  async function saveSettings(nextEnabled = enabled, nextReplies = replies) {
    setSavingSettings(true);
    setError('');
    const clean = nextReplies.map(r => r.trim()).filter(Boolean).slice(0, 10).map(r => r.slice(0, 300));
    const { data, error } = await adminClient()
      .from('restaurants')
      .update({ chat_enabled: nextEnabled, chat_quick_replies: clean })
      .eq('id', restaurant.id)
      .select()
      .single();
    setSavingSettings(false);
    if (error) return setError('Não foi possível salvar as configurações do WhatsApp.');
    setEnabled(nextEnabled);
    setReplies(clean);
    onRestaurantSaved(data as AdminRestaurant);
    return true;
  }

  if (!unlimited) return <PremiumLock {...WHATSAPP_LOCK} onUpgrade={onUpgrade} />;

  const unreadTotal = threads.reduce((s, t) => s + (t.restaurant_unread || 0), 0);

  return (
    <div className="wa-admin">
      {notice && (
        <div className="reservations-notice" role="status">
          <Check size={17} /> {notice}
        </div>
      )}
      {error && (
        <div className="admin-alert" role="alert">
          {error}
        </div>
      )}

      <div className={`wa-admin-status ${enabled ? 'is-on' : 'is-off'}`}>
        <span className="wa-admin-status-icon">
          <WhatsAppLogo size={22} />
        </span>
        <p>
          <strong>{enabled ? 'Balão do WhatsApp ativo no seu cardápio' : 'Balão do WhatsApp desligado'}</strong>
          <small>
            {enabled
              ? `${threads.length} ${threads.length === 1 ? 'conversa' : 'conversas'} · ${unreadTotal} ${unreadTotal === 1 ? 'mensagem não lida' : 'mensagens não lidas'}`
              : 'Seus clientes não veem o balão. Ligue para receber mensagens aqui no painel.'}
          </small>
        </p>
        <button
          type="button"
          className={`button small ${enabled ? 'outline' : 'primary'}`}
          disabled={savingSettings}
          onClick={() => void saveSettings(!enabled).then(ok => ok && flash(enabled ? 'Balão do WhatsApp desligado.' : 'Balão do WhatsApp ligado no cardápio.'))}
        >
          {enabled ? 'Desligar balão' : 'Ligar balão'}
        </button>
      </div>

      <div className={`wa-admin-layout ${active ? 'has-active' : ''}`}>
        <section className="admin-card wa-admin-list" aria-label="Conversas">
          <label className="wa-admin-search">
            <Search size={17} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar nome ou número" aria-label="Buscar conversa" />
          </label>
          {loading ? (
            <p className="wa-admin-empty">
              <LoaderCircle size={18} className="spin" /> Carregando conversas…
            </p>
          ) : !filtered.length ? (
            <div className="wa-admin-empty">
              <MessageSquareText size={34} />
              <strong>{threads.length ? 'Nenhuma conversa encontrada' : 'Nenhuma conversa ainda'}</strong>
              <small>{threads.length ? 'Tente outro nome ou número.' : 'Quando um cliente tocar no balão do WhatsApp do seu cardápio, a conversa aparece aqui.'}</small>
            </div>
          ) : (
            <ul>
              {filtered.map(t => (
                <li key={t.id}>
                  <button type="button" className={`${t.id === activeId ? 'is-active' : ''} ${t.restaurant_unread ? 'is-unread' : ''}`} onClick={() => setActiveId(t.id)}>
                    <span className="wa-admin-avatar">{initials(t.customer_name)}</span>
                    <span className="wa-admin-row">
                      <span>
                        <strong>{t.customer_name}</strong>
                        <time>{chatListTime(t.last_message_at)}</time>
                      </span>
                      <span>
                        <small>
                          {t.last_sender === 'restaurant' && <CheckCheck size={14} className={t.customer_read_at && t.customer_read_at >= t.last_message_at ? 'is-read' : ''} />}
                          {t.last_message || 'Nova conversa'}
                        </small>
                        {t.restaurant_unread > 0 && <b>{t.restaurant_unread}</b>}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-card wa-admin-chat" aria-label="Conversa">
          {!active ? (
            <div className="wa-admin-placeholder">
              <WhatsAppLogo size={46} />
              <strong>WhatsApp interno do FOODDF</strong>
              <small>As mensagens dos clientes chegam aqui no painel, não no seu aplicativo WhatsApp. Escolha uma conversa ao lado para responder; as mensagens novas aparecem sozinhas, sem atualizar a página.</small>
            </div>
          ) : (
            <>
              <header className="wa-admin-chat-head">
                <button type="button" className="wa-admin-back" onClick={() => setActiveId('')} aria-label="Voltar para as conversas">
                  <ArrowLeft size={20} />
                </button>
                <span className="wa-admin-avatar">{initials(active.customer_name)}</span>
                <div>
                  <strong>{active.customer_name}</strong>
                  <small>{phoneLabel(active.customer_phone)}</small>
                </div>
                <a className="button outline small" href={whatsappLink(active.customer_phone, `Olá, ${active.customer_name.split(' ')[0]}!`)} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={15} /> <span>Abrir no WhatsApp</span>
                </a>
                <button type="button" className="button outline small wa-admin-delete" onClick={() => setConfirmDelete(true)}>
                  <Trash2 size={15} /> <span>Apagar contato</span>
                </button>
              </header>
              {confirmDelete && (
                <div className="wa-admin-confirm" role="alertdialog" aria-label="Apagar contato">
                  <p>
                    <strong>Apagar {active.customer_name}?</strong> A conversa inteira será apagada e não pode ser recuperada. Se o cliente escrever de
                    novo, começa uma conversa nova.
                  </p>
                  <div>
                    <button type="button" className="button outline small" onClick={() => setConfirmDelete(false)} disabled={deleting}>
                      <X size={15} /> Cancelar
                    </button>
                    <button type="button" className="button small wa-admin-delete-confirm" onClick={() => void deleteContact()} disabled={deleting}>
                      {deleting ? <LoaderCircle size={15} className="spin" /> : <Trash2 size={15} />} Apagar contato
                    </button>
                  </div>
                </div>
              )}
              <div className="wa-admin-messages" ref={listRef}>
                {loadingMessages && (
                  <p className="wa-admin-empty">
                    <LoaderCircle size={18} className="spin" /> Carregando mensagens…
                  </p>
                )}
                {messages.map((m, i) => {
                  const showDay = i === 0 || chatDayKey(messages[i - 1].createdAt) !== chatDayKey(m.createdAt);
                  const read = m.sender === 'restaurant' && active.customer_read_at && new Date(active.customer_read_at) >= new Date(m.createdAt);
                  return (
                    <Fragment key={m.id}>
                      {showDay && <span className="wa-day">{chatDay(m.createdAt)}</span>}
                      <div className={`wa-bubble ${m.sender === 'restaurant' ? 'is-me' : 'is-them'}`}>
                        {m.body}
                        <span className="wa-meta">
                          {chatTime(m.createdAt)}
                          {m.sender === 'restaurant' && (read ? <CheckCheck size={14} className="is-read" aria-label="Lida" /> : <Check size={14} aria-label="Enviada" />)}
                        </span>
                      </div>
                    </Fragment>
                  );
                })}
              </div>
              {replies.length > 0 && (
                <div className="wa-admin-quick" aria-label="Respostas rápidas">
                  <Zap size={15} />
                  {replies.map(r => (
                    <button key={r} type="button" onClick={() => void send(r)} disabled={sending} title="Enviar esta resposta">
                      {r}
                    </button>
                  ))}
                </div>
              )}
              <form
                className="wa-compose"
                onSubmit={e => {
                  e.preventDefault();
                  void send();
                }}
              >
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={text}
                  maxLength={CHAT_MAX_LENGTH}
                  placeholder="Digite uma resposta"
                  aria-label="Resposta"
                  onChange={e => setText(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                />
                <button type="submit" className="wa-send" disabled={sending || !text.trim()} aria-label="Enviar resposta">
                  {sending ? <LoaderCircle size={20} className="spin" /> : <SendHorizontal size={20} />}
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      <section className="admin-card wa-admin-settings">
        <h2>
          <Zap size={18} /> Respostas rápidas
        </h2>
        <p>Mensagens prontas que você envia com um toque dentro da conversa. Até 10 respostas.</p>
        <ul>
          {replies.map((r, i) => (
            <li key={`${i}-${r}`}>
              <span>{r}</span>
              <button type="button" aria-label="Remover resposta" onClick={() => setReplies(old => old.filter((_, j) => j !== i))}>
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
        <div className="wa-admin-add">
          <input
            value={newReply}
            maxLength={300}
            onChange={e => setNewReply(e.target.value)}
            placeholder="Ex.: Nosso horário é das 11h às 23h."
            aria-label="Nova resposta rápida"
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (newReply.trim() && replies.length < 10) {
                  setReplies(old => [...old, newReply.trim()]);
                  setNewReply('');
                }
              }
            }}
          />
          <button
            type="button"
            className="button outline small"
            disabled={!newReply.trim() || replies.length >= 10}
            onClick={() => {
              setReplies(old => [...old, newReply.trim()]);
              setNewReply('');
            }}
          >
            <Plus size={15} /> Adicionar
          </button>
        </div>
        <button type="button" className="button primary small" disabled={savingSettings} onClick={() => void saveSettings().then(ok => ok && flash('Respostas rápidas salvas.'))}>
          {savingSettings ? <LoaderCircle size={15} className="spin" /> : <Save size={15} />} Salvar respostas
        </button>
      </section>
    </div>
  );
}

/** Som curto de mensagem nova (dois toques), sem arquivo de áudio. */
export function playChatSound() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [0, 0.16].forEach((at, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = i ? 1046 : 784;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + 0.15);
    });
    setTimeout(() => void ctx.close(), 600);
  } catch {}
}
