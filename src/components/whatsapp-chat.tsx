'use client';

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Check, CheckCheck, LoaderCircle, Lock, SendHorizontal, X } from 'lucide-react';
import { formatPhone, type Restaurant } from '@/lib/domain';
import { CHAT_MAX_LENGTH, chatDay, chatDayKey, chatTime, initials, mergeMessages, type ChatMessage } from '@/lib/chat';
import { WhatsAppLogo } from './whatsapp-logo';

type Saved = { token: string; name: string; phone: string };
type FetchResult = { messages?: ChatMessage[]; unread?: number; restaurantReadAt?: string | null; available?: boolean; error?: string; code?: string };

const storageKey = (rid: string) => `fooddf-chat:${rid}`;

function loadSaved(rid: string): Saved | null {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey(rid)) || 'null');
    return raw && typeof raw.token === 'string' && /^[a-f0-9]{64}$/.test(raw.token) ? raw : null;
  } catch {
    return null;
  }
}

/** Balão do WhatsApp no canto da tela + janela de conversa com o restaurante (somente texto). */
export function WhatsAppChat({ restaurant, raised }: { restaurant: Restaurant; raised?: boolean }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unread, setUnread] = useState(0);
  const [readAt, setReadAt] = useState<string | null>(null);
  const [available, setAvailable] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loaded, setLoaded] = useState(false);
  const lastId = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const openRef = useRef(open);
  openRef.current = open;

  // Conversa já iniciada neste navegador e contato usado nas reservas.
  useEffect(() => {
    const s = loadSaved(restaurant.id);
    setSaved(s);
    try {
      const contact = JSON.parse(localStorage.getItem('fooddf-reservation-contact') || 'null');
      setName(s?.name || (typeof contact?.name === 'string' ? contact.name : ''));
      setPhone(s?.phone || (typeof contact?.phone === 'string' ? contact.phone : ''));
    } catch {}
  }, [restaurant.id]);

  const forget = useCallback(
    (message: string) => {
      try {
        localStorage.removeItem(storageKey(restaurant.id));
      } catch {}
      setSaved(null);
      setMessages([]);
      setUnread(0);
      lastId.current = 0;
      setNotice(message);
    },
    [restaurant.id],
  );

  const poll = useCallback(
    async (token: string, markRead: boolean) => {
      try {
        const res = await fetch(`/api/chat?after=${lastId.current}${markRead ? '&read=1' : ''}`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json().catch(() => ({}))) as FetchResult;
        if (data.code === 'gone') return forget('Esta conversa foi encerrada pelo restaurante. Você pode iniciar uma nova quando quiser.');
        if (!res.ok) return;
        if (data.messages?.length) {
          setMessages(old => mergeMessages(old, data.messages!));
          lastId.current = Math.max(lastId.current, ...data.messages.map(m => m.id));
        }
        setUnread(data.unread || 0);
        setReadAt(data.restaurantReadAt || null);
        setAvailable(data.available !== false);
      } catch {
      } finally {
        setLoaded(true);
      }
    },
    [forget],
  );

  // Janela aberta: busca a cada 4s. Fechada: só confere as não lidas a cada 30s.
  const token = saved?.token;
  useEffect(() => {
    if (!token) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (stop) return;
      if (document.visibilityState === 'visible') await poll(token, openRef.current);
      if (!stop) timer = setTimeout(tick, openRef.current ? 4000 : 30000);
    };
    void tick();
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        clearTimeout(timer);
        void tick();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [token, open, poll]);

  useEffect(() => {
    if (open) listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [open, messages.length]);

  useEffect(() => {
    if (!open) return;
    if (saved) setTimeout(() => inputRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saved]);

  async function post(body: object, tok?: string) {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data } as { ok: boolean; data: { error?: string; code?: string; token?: string; message?: ChatMessage } };
  }

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const first = text.trim();
    if (name.trim().length < 2) return setError('Informe seu nome.');
    if (!/^(?:55)?[1-9]{2}\d{8,9}$/.test(phone.replace(/\D/g, ''))) return setError('Informe seu número de WhatsApp com DDD.');
    if (!first) return setError('Escreva sua mensagem.');
    setBusy(true);
    try {
      const started = await post({ action: 'start', restaurantId: restaurant.id, name: name.trim(), phone });
      if (!started.ok || !started.data.token) {
        if (started.data.code === 'unavailable') setAvailable(false);
        return setError(started.data.error || 'Não foi possível iniciar a conversa. Tente novamente.');
      }
      const next = { token: started.data.token, name: name.trim(), phone };
      try {
        localStorage.setItem(storageKey(restaurant.id), JSON.stringify(next));
        localStorage.setItem('fooddf-reservation-contact', JSON.stringify({ name: next.name, phone }));
      } catch {}
      setNotice('');
      const sent = await post({ action: 'send', body: first }, next.token);
      if (sent.ok && sent.data.message) {
        setMessages([sent.data.message]);
        lastId.current = sent.data.message.id;
        setText('');
      } else setError(sent.data.error || 'Não foi possível enviar. Tente novamente.');
      setSaved(next);
    } catch {
      setError('Sem conexão. Confira sua internet e tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (!body || !saved || busy) return;
    setBusy(true);
    setError('');
    try {
      const sent = await post({ action: 'send', body }, saved.token);
      if (sent.data.code === 'gone') return forget('Esta conversa foi encerrada pelo restaurante. Você pode iniciar uma nova quando quiser.');
      if (!sent.ok || !sent.data.message) {
        if (sent.data.code === 'unavailable') setAvailable(false);
        return setError(sent.data.error || 'Não foi possível enviar. Tente novamente.');
      }
      setMessages(old => mergeMessages(old, [sent.data.message!]));
      lastId.current = Math.max(lastId.current, sent.data.message.id);
      setText('');
      inputRef.current?.focus();
    } catch {
      setError('Sem conexão. Confira sua internet e tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  const status = restaurant.isOpen ? 'Aberto agora · responde por aqui' : 'Fechado agora · responderemos assim que abrir';

  return (
    <>
      <button
        type="button"
        className={`wa-fab ${raised ? 'is-raised' : ''} ${open ? 'is-open' : ''}`}
        onClick={() => setOpen(v => !v)}
        aria-label={open ? 'Fechar conversa' : `Conversar com ${restaurant.name} pelo WhatsApp interno do site`}
        aria-expanded={open}
      >
        {open ? <X size={26} /> : <WhatsAppLogo size={30} />}
        {!open && unread > 0 && <b className="wa-fab-badge">{unread > 9 ? '9+' : unread}</b>}
      </button>

      {open && (
        <section className={`wa-panel ${raised ? 'is-raised' : ''}`} role="dialog" aria-label={`Conversa com ${restaurant.name}`}>
          <header className="wa-head">
            <span className="wa-avatar" aria-hidden="true">
              {restaurant.logo && /^(https?:)?\//.test(restaurant.logo) ? <img src={restaurant.logo} alt="" /> : initials(restaurant.name)}
            </span>
            <div>
              <strong>{restaurant.name}</strong>
              <small className={restaurant.isOpen ? 'is-online' : ''}>{status}</small>
            </div>
            <button type="button" className="wa-close" onClick={() => setOpen(false)} aria-label="Fechar conversa">
              <X size={20} />
            </button>
          </header>

          <div className="wa-body" ref={listRef}>
            <p className="wa-secure">
              <Lock size={11} /> WhatsApp interno do FOODDF: a conversa acontece só aqui no site, não no aplicativo WhatsApp
            </p>
            <div className="wa-bubble is-them">
              Olá{saved?.name ? `, ${saved.name.split(' ')[0]}` : ''}! Bem-vindo ao {restaurant.name}. Envie sua mensagem e acompanhe a resposta aqui mesmo, neste chat do cardápio.
            </div>
            {notice && <p className="wa-notice">{notice}</p>}
            {saved && !loaded && (
              <p className="wa-loading">
                <LoaderCircle size={16} className="spin" /> Carregando conversa…
              </p>
            )}
            {messages.map((m, i) => {
              const showDay = i === 0 || chatDayKey(messages[i - 1].createdAt) !== chatDayKey(m.createdAt);
              const read = m.sender === 'customer' && readAt && new Date(readAt) >= new Date(m.createdAt);
              return (
                <Fragment key={m.id}>
                  {showDay && <span className="wa-day">{chatDay(m.createdAt)}</span>}
                  <div className={`wa-bubble ${m.sender === 'customer' ? 'is-me' : 'is-them'}`}>
                    {m.body}
                    <span className="wa-meta">
                      {chatTime(m.createdAt)}
                      {m.sender === 'customer' &&
                        (read ? <CheckCheck size={14} className="is-read" aria-label="Lida" /> : <Check size={14} aria-label="Enviada" />)}
                    </span>
                  </div>
                </Fragment>
              );
            })}
          </div>

          {!available ? (
            <p className="wa-unavailable">Este restaurante não está recebendo mensagens no momento.</p>
          ) : saved ? (
            <form className="wa-compose" onSubmit={send}>
              {error && <p className="wa-error" role="alert">{error}</p>}
              <textarea
                ref={inputRef}
                rows={1}
                value={text}
                maxLength={CHAT_MAX_LENGTH}
                placeholder="Digite uma mensagem"
                aria-label="Mensagem"
                onChange={e => setText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
              />
              <button type="submit" className="wa-send" disabled={busy || !text.trim()} aria-label="Enviar mensagem">
                {busy ? <LoaderCircle size={20} className="spin" /> : <SendHorizontal size={20} />}
              </button>
            </form>
          ) : (
            <form className="wa-start" onSubmit={start}>
              <p>Este é um WhatsApp interno do site: as respostas aparecem aqui no cardápio, não no seu aplicativo WhatsApp. Informe seu nome e seu número para o restaurante saber quem é você. Só o restaurante vê seu número.</p>
              <div className="wa-start-row">
                <input value={name} onChange={e => setName(e.target.value)} placeholder="Seu nome" autoComplete="name" maxLength={100} aria-label="Seu nome" />
                <input
                  value={phone}
                  onChange={e => setPhone(formatPhone(e.target.value))}
                  placeholder="WhatsApp com DDD"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={16}
                  aria-label="Seu número de WhatsApp"
                />
              </div>
              <textarea value={text} onChange={e => setText(e.target.value)} rows={2} maxLength={CHAT_MAX_LENGTH} placeholder="Escreva sua mensagem" aria-label="Mensagem" />
              {error && <p className="wa-error" role="alert">{error}</p>}
              <button type="submit" className="wa-start-btn" disabled={busy}>
                {busy ? <LoaderCircle size={18} className="spin" /> : <WhatsAppLogo size={18} />} Iniciar conversa
              </button>
            </form>
          )}
        </section>
      )}
    </>
  );
}
