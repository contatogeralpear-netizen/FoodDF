'use client';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, FileText, Inbox, Mail, PenLine, RotateCcw, Send, Trash2, Users } from 'lucide-react';
import { adminClient } from '@/lib/admin';
import { EMAIL_LIMITS, EMAIL_VARIABLES, renderEmail } from '@/lib/email-layout';

type Template = { key: string; name: string; description: string; subject: string; heading: string; body: string; cta_label: string | null; cta_url: string | null; automatic: boolean; updated_at: string };
type SentRecipient = { email: string; restaurant_name?: string | null; status: 'sent' | 'failed' };
type Message = { id: string; status: 'draft' | 'sent' | 'partial' | 'failed'; audience: 'all' | 'individual' | 'automatic'; restaurant_id: string | null; template_key: string | null; subject: string; heading: string; body: string; cta_label: string | null; cta_url: string | null; recipients: SentRecipient[]; recipient_count: number; sent_count: number; failed_count: number; created_at: string; updated_at: string; sent_at: string | null };
type Recipient = { restaurant_id: string; restaurant_name: string; email: string; city: string; state: string; status: string; active: boolean; is_demo: boolean };
type Stats = { sent_messages: number; delivered: number; failed: number; drafts: number; last_30_days: number; automatic: number };
type Draft = { id: string | null; audience: 'all' | 'individual'; restaurantId: string; templateKey: string | null; subject: string; heading: string; body: string; ctaLabel: string; ctaUrl: string };
type Tab = 'compose' | 'outbox' | 'drafts' | 'templates';

const emptyDraft: Draft = { id: null, audience: 'all', restaurantId: '', templateKey: null, subject: '', heading: '', body: '', ctaLabel: 'Acessar meu painel', ctaUrl: '{{painel}}' };
const STATUS_LABEL: Record<Message['status'], string> = { draft: 'Rascunho', sent: 'Enviado', partial: 'Parcial', failed: 'Falhou' };
const AUDIENCE_LABEL: Record<Message['audience'], string> = { all: 'Todos', individual: 'Individual', automatic: 'Automático' };
const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : 'https://fooddf.com.br');
const when = (iso: string | null) => iso ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(iso)) : '—';
const fromTemplate = (t: Template, base: Draft): Draft => ({ ...base, templateKey: t.key, subject: t.subject, heading: t.heading, body: t.body, ctaLabel: t.cta_label || '', ctaUrl: t.cta_url || '' });

function Preview({ subject, heading, body, ctaLabel, ctaUrl, recipient }: { subject: string; heading: string; body: string; ctaLabel: string; ctaUrl: string; recipient?: Recipient }) {
  const rendered = useMemo(
    () => renderEmail({ subject: subject || '(sem assunto)', heading: heading || '(sem título)', body: body || '(mensagem vazia)', ctaLabel, ctaUrl },
      { restaurante: recipient?.restaurant_name || 'Restaurante Exemplo', email: recipient?.email || 'contato@restaurante.com.br', siteUrl: siteUrl() }),
    [subject, heading, body, ctaLabel, ctaUrl, recipient]
  );
  return (
    <div className="master-email-preview">
      <span className="master-kicker">PRÉVIA{recipient ? ` · ${recipient.restaurant_name}` : ''}</span>
      <p className="master-email-preview-subject"><strong>Assunto:</strong> {rendered.subject}</p>
      <iframe title="Prévia do e-mail" sandbox="" srcDoc={rendered.html} />
    </div>
  );
}

function ContentFields({ value, onChange }: { value: Pick<Draft, 'subject' | 'heading' | 'body' | 'ctaLabel' | 'ctaUrl'>; onChange: (patch: Partial<Draft>) => void }) {
  return (
    <>
      <label className="master-label">Assunto<input value={value.subject} maxLength={EMAIL_LIMITS.subject} onChange={e => onChange({ subject: e.target.value })} placeholder="Ex.: Novidade no FOODDF para o {{restaurante}}" /></label>
      <label className="master-label">Título do e-mail<input value={value.heading} maxLength={EMAIL_LIMITS.heading} onChange={e => onChange({ heading: e.target.value })} /></label>
      <label className="master-label">Mensagem<textarea rows={11} value={value.body} maxLength={EMAIL_LIMITS.body} onChange={e => onChange({ body: e.target.value })} /></label>
      <div className="master-two">
        <label className="master-label">Texto do botão (opcional)<input value={value.ctaLabel} maxLength={EMAIL_LIMITS.ctaLabel} onChange={e => onChange({ ctaLabel: e.target.value })} /></label>
        <label className="master-label">Link do botão<input value={value.ctaUrl} maxLength={EMAIL_LIMITS.ctaUrl} onChange={e => onChange({ ctaUrl: e.target.value })} placeholder="{{painel}} ou https://..." /></label>
      </div>
      <div className="master-email-help">
        <p><strong>Variáveis:</strong> {EMAIL_VARIABLES.map(([v, label]) => <code key={v} title={label}>{v}</code>)}</p>
        <p><strong>Formatação:</strong> linha em branco separa parágrafos · linhas com <code>- </code> viram lista · <code>1. </code> lista numerada · <code>**texto**</code> em negrito.</p>
      </div>
    </>
  );
}

export function EmailCenter() {
  const [tab, setTab] = useState<Tab>('compose');
  const [templates, setTemplates] = useState<Template[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [stats, setStats] = useState<Stats>({ sent_messages: 0, delivered: 0, failed: 0, drafts: 0, last_30_days: 0, automatic: 0 });
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editing, setEditing] = useState<Template | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [confirmSend, setConfirmSend] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const db = adminClient();
    const [overview, people] = await Promise.all([db.rpc('fooddf_master_email_overview'), db.rpc('fooddf_master_email_recipients')]);
    if (overview.error || people.error) { setError('Não foi possível carregar a central de e-mails.'); return; }
    const data = overview.data as { templates: Template[]; messages: Message[]; stats: Stats };
    setTemplates(data.templates || []);
    setMessages(data.messages || []);
    setStats(data.stats);
    setRecipients((people.data || []) as Recipient[]);
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 5000); return () => clearTimeout(t); }, [notice]);

  const sent = messages.filter(m => m.status !== 'draft');
  const drafts = messages.filter(m => m.status === 'draft');
  const audienceCount = draft.audience === 'all' ? new Set(recipients.map(r => r.email)).size : draft.restaurantId ? 1 : 0;
  const previewRecipient = recipients.find(r => r.restaurant_id === draft.restaurantId) || recipients[0];
  const patch = (p: Partial<Draft>) => { setDraft(d => ({ ...d, ...p })); setConfirmSend(false); };

  async function run(action: () => Promise<void>) {
    setBusy(true); setError('');
    try { await action(); } catch (e) { setError((e as Error).message || 'Não foi possível concluir.'); } finally { setBusy(false); }
  }

  function validate(d: Pick<Draft, 'subject' | 'heading' | 'body'>) {
    if (d.subject.trim().length < 3) throw Error('Informe o assunto do e-mail.');
    if (d.heading.trim().length < 2) throw Error('Informe o título do e-mail.');
    if (d.body.trim().length < 10) throw Error('Escreva a mensagem (pelo menos 10 caracteres).');
  }

  const saveDraft = () => run(async () => {
    const { data, error: e } = await adminClient().rpc('fooddf_master_email_save_draft', {
      p_id: draft.id, p_audience: draft.audience, p_restaurant_id: draft.restaurantId || null, p_template_key: draft.templateKey,
      p_subject: draft.subject, p_heading: draft.heading, p_body: draft.body, p_cta_label: draft.ctaLabel, p_cta_url: draft.ctaUrl,
    });
    if (e) throw e;
    setDraft(d => ({ ...d, id: data as string }));
    await load();
    setNotice('Rascunho salvo.');
  });

  const send = () => run(async () => {
    validate(draft);
    if (draft.audience === 'individual' && !draft.restaurantId) throw Error('Escolha o restaurante destinatário.');
    const { data: { session } } = await adminClient().auth.getSession();
    if (!session) throw Error('Sessão expirada. Entre novamente.');
    const response = await fetch('/api/master/emails/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ draftId: draft.id, audience: draft.audience, restaurantId: draft.audience === 'individual' ? draft.restaurantId : null, templateKey: draft.templateKey, subject: draft.subject, heading: draft.heading, body: draft.body, ctaLabel: draft.ctaLabel || null, ctaUrl: draft.ctaUrl || null }),
    });
    const result = await response.json().catch(() => ({}));
    setConfirmSend(false);
    if (!response.ok) throw Error(result.error || 'Não foi possível enviar.');
    setNotice(result.failedCount ? `Enviado para ${result.sentCount} destinatário(s); ${result.failedCount} falharam.` : `E-mail enviado para ${result.sentCount} destinatário(s).`);
    setDraft(emptyDraft);
    await load();
    setTab('outbox');
  });

  const removeMessage = (id: string) => run(async () => {
    const { error: e } = await adminClient().rpc('fooddf_master_email_delete', { p_id: id });
    if (e) throw e;
    setConfirmDelete(null);
    if (draft.id === id) setDraft(emptyDraft);
    await load();
    setNotice('E-mail excluído.');
  });

  const saveTemplate = () => run(async () => {
    if (!editing) return;
    validate(editing);
    const { error: e } = await adminClient().rpc('fooddf_master_email_save_template', { p_key: editing.key, p_subject: editing.subject, p_heading: editing.heading, p_body: editing.body, p_cta_label: editing.cta_label, p_cta_url: editing.cta_url });
    if (e) throw Error(e.code === '23514' ? 'Confira os campos: o link do botão precisa começar com https://, / ou {{painel}}.' : e.message);
    await load();
    setNotice(`Modelo "${editing.name}" salvo.`);
  });

  const resetTemplate = (t: Template) => run(async () => {
    const { error: e } = await adminClient().rpc('fooddf_master_email_reset_template', { p_key: t.key });
    if (e) throw e;
    await load();
    setEditing(null);
    setNotice(`Modelo "${t.name}" restaurado para o texto padrão.`);
  });

  const openDraft = (m: Message) => {
    setDraft({ id: m.id, audience: m.audience === 'individual' ? 'individual' : 'all', restaurantId: m.restaurant_id || '', templateKey: m.template_key, subject: m.subject, heading: m.heading, body: m.body, ctaLabel: m.cta_label || '', ctaUrl: m.cta_url || '' });
    setConfirmSend(false);
    setTab('compose');
  };

  const DeleteButton = ({ id }: { id: string }) => confirmDelete === id
    ? <><button type="button" className="master-danger" disabled={busy} onClick={() => void removeMessage(id)}>Confirmar exclusão</button><button type="button" className="master-outline" onClick={() => setConfirmDelete(null)}>Cancelar</button></>
    : <button type="button" className="master-danger" onClick={() => setConfirmDelete(id)}><Trash2 size={13} /> Excluir</button>;

  return (
    <div className="master-fade master-email-center">
      <div className="master-stats">
        <article><span><Send /></span><p>E-mails enviados</p><strong>{stats.delivered}</strong><small>{stats.sent_messages} envio(s) · {stats.last_30_days} nos últimos 30 dias</small></article>
        <article><span className="purple"><FileText /></span><p>Rascunhos</p><strong>{stats.drafts}</strong><small>Prontos para revisar e enviar</small></article>
        <article><span className="green"><Users /></span><p>Destinatários</p><strong>{new Set(recipients.map(r => r.email)).size}</strong><small>Restaurantes com e-mail confirmado</small></article>
        <article><span className="orange"><AlertTriangle /></span><p>Falhas de entrega</p><strong>{stats.failed}</strong><small>{stats.automatic} boas-vindas automáticas</small></article>
      </div>

      {error && <div className="admin-alert" role="alert">{error}</div>}
      {notice && <div className="master-notice" role="status">{notice}</div>}

      <nav className="master-email-tabs" aria-label="Central de e-mails">
        {([['compose', 'Novo e-mail', PenLine], ['outbox', `Caixa de saída (${sent.length})`, Inbox], ['drafts', `Rascunhos (${drafts.length})`, FileText], ['templates', 'Modelos', Mail]] as const).map(([key, label, Icon]) => (
          <button key={key} type="button" className={tab === key ? 'active' : ''} onClick={() => setTab(key)}><Icon size={15} /> {label}</button>
        ))}
      </nav>

      {tab === 'compose' && (
        <section className="master-card master-email-grid">
          <form onSubmit={e => { e.preventDefault(); }}>
            <div className="master-card-title"><div><span className="master-kicker">{draft.id ? 'EDITANDO RASCUNHO' : 'NOVO E-MAIL'}</span><h2>Escrever e-mail</h2></div></div>
            <label className="master-label">Modelo
              <select value={draft.templateKey || ''} onChange={e => { const t = templates.find(x => x.key === e.target.value); setDraft(d => t ? fromTemplate(t, d) : { ...d, templateKey: null }); setConfirmSend(false); }}>
                <option value="">Em branco</option>
                {templates.map(t => <option key={t.key} value={t.key}>{t.name}</option>)}
              </select>
            </label>
            <div className="master-email-audience" role="radiogroup" aria-label="Destinatários">
              <label><input type="radio" checked={draft.audience === 'all'} onChange={() => patch({ audience: 'all' })} /> Todos os restaurantes ({new Set(recipients.map(r => r.email)).size})</label>
              <label><input type="radio" checked={draft.audience === 'individual'} onChange={() => patch({ audience: 'individual' })} /> Um restaurante</label>
            </div>
            {draft.audience === 'individual' && (
              <label className="master-label">Restaurante
                <select value={draft.restaurantId} onChange={e => patch({ restaurantId: e.target.value })}>
                  <option value="">Selecione…</option>
                  {recipients.map(r => <option key={r.restaurant_id} value={r.restaurant_id}>{r.restaurant_name} · {r.email}{r.is_demo ? ' (demo)' : ''}</option>)}
                </select>
              </label>
            )}
            <ContentFields value={draft} onChange={patch} />
            <div className="master-control-buttons">
              <button type="button" className="master-outline" disabled={busy} onClick={() => void saveDraft()}><FileText size={14} /> Salvar rascunho</button>
              {confirmSend
                ? <><button type="button" className="master-primary" style={{ marginTop: 0 }} disabled={busy} onClick={() => void send()}><Send size={15} /> Confirmar envio para {audienceCount}</button><button type="button" className="master-outline" onClick={() => setConfirmSend(false)}>Cancelar</button></>
                : <button type="button" className="master-primary" style={{ marginTop: 0 }} disabled={busy || audienceCount === 0} onClick={() => { try { validate(draft); setError(''); setConfirmSend(true); } catch (e) { setError((e as Error).message); } }}><Send size={15} /> Enviar para {audienceCount} destinatário(s)</button>}
              {(draft.id || draft.subject || draft.body) && <button type="button" className="master-outline" onClick={() => { setDraft(emptyDraft); setConfirmSend(false); }}>Limpar</button>}
            </div>
          </form>
          <Preview subject={draft.subject} heading={draft.heading} body={draft.body} ctaLabel={draft.ctaLabel} ctaUrl={draft.ctaUrl} recipient={draft.audience === 'individual' ? recipients.find(r => r.restaurant_id === draft.restaurantId) : previewRecipient} />
        </section>
      )}

      {tab === 'outbox' && (
        <section className="master-card">
          <div className="master-card-title"><div><span className="master-kicker">CAIXA DE SAÍDA</span><h2>E-mails enviados</h2></div></div>
          {sent.length ? <div className="master-table-wrap"><table><thead><tr><th>Data</th><th>Assunto</th><th>Público</th><th>Destinatários</th><th>Status</th><th>Ações</th></tr></thead><tbody>
            {sent.map(m => <Fragment key={m.id}>
              <tr>
                <td>{when(m.sent_at || m.created_at)}</td>
                <td className="master-email-subject">{m.subject}</td>
                <td>{AUDIENCE_LABEL[m.audience]}</td>
                <td>{m.sent_count}/{m.recipient_count}</td>
                <td><span className={`master-email-pill ${m.status}`}>{STATUS_LABEL[m.status]}</span></td>
                <td><div className="master-control-buttons" style={{ marginTop: 0 }}><button type="button" className="master-outline" onClick={() => setViewing(viewing === m.id ? null : m.id)}>{viewing === m.id ? 'Fechar' : 'Ver'}</button><DeleteButton id={m.id} /></div></td>
              </tr>
              {viewing === m.id && <tr><td colSpan={6} className="master-email-detail">
                <div className="master-email-grid">
                  <div>
                    <span className="master-kicker">DESTINATÁRIOS</span>
                    <ul>{(m.recipients || []).map(r => <li key={r.email}>{r.restaurant_name ? `${r.restaurant_name} · ` : ''}{r.email} — <span className={`master-email-pill ${r.status === 'sent' ? 'sent' : 'failed'}`}>{r.status === 'sent' ? 'Entregue ao Resend' : 'Falhou'}</span></li>)}</ul>
                  </div>
                  <Preview subject={m.subject} heading={m.heading} body={m.body} ctaLabel={m.cta_label || ''} ctaUrl={m.cta_url || ''} />
                </div>
              </td></tr>}
            </Fragment>)}
          </tbody></table></div> : <p className="master-empty">Nenhum e-mail enviado ainda.</p>}
        </section>
      )}

      {tab === 'drafts' && (
        <section className="master-card">
          <div className="master-card-title"><div><span className="master-kicker">RASCUNHOS</span><h2>E-mails não enviados</h2></div></div>
          {drafts.length ? <div className="master-table-wrap"><table><thead><tr><th>Atualizado</th><th>Assunto</th><th>Público</th><th>Ações</th></tr></thead><tbody>
            {drafts.map(m => <tr key={m.id}>
              <td>{when(m.updated_at)}</td>
              <td className="master-email-subject">{m.subject || '(sem assunto)'}</td>
              <td>{m.audience === 'individual' ? recipients.find(r => r.restaurant_id === m.restaurant_id)?.restaurant_name || 'Individual' : 'Todos'}</td>
              <td><div className="master-control-buttons" style={{ marginTop: 0 }}><button type="button" className="master-outline" onClick={() => openDraft(m)}><PenLine size={13} /> Editar</button><DeleteButton id={m.id} /></div></td>
            </tr>)}
          </tbody></table></div> : <p className="master-empty">Nenhum rascunho salvo.</p>}
        </section>
      )}

      {tab === 'templates' && (
        <section className="master-card">
          <div className="master-card-title"><div><span className="master-kicker">MODELOS PRONTOS</span><h2>Modelos de e-mail</h2><p>Edite os textos; o modelo de boas-vindas é enviado sozinho quando um restaurante confirma o cadastro.</p></div></div>
          {!editing ? (
            <div className="master-email-templates">
              {templates.map(t => (
                <article key={t.key}>
                  <span className="master-kicker">{t.automatic ? 'AUTOMÁTICO' : 'MODELO'}</span>
                  <h3>{t.name}</h3>
                  <p>{t.description}</p>
                  <small>Assunto: {t.subject}</small>
                  <div className="master-control-buttons">
                    <button type="button" className="master-outline" onClick={() => setEditing({ ...t })}><PenLine size={13} /> Editar</button>
                    {!t.automatic && <button type="button" className="master-outline" onClick={() => { setDraft(fromTemplate(t, { ...emptyDraft })); setTab('compose'); }}><Send size={13} /> Usar</button>}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="master-email-grid">
              <form onSubmit={e => { e.preventDefault(); void saveTemplate(); }}>
                <span className="master-kicker">EDITANDO MODELO</span>
                <h3>{editing.name}</h3>
                <ContentFields
                  value={{ subject: editing.subject, heading: editing.heading, body: editing.body, ctaLabel: editing.cta_label || '', ctaUrl: editing.cta_url || '' }}
                  onChange={p => setEditing(t => t && ({ ...t, subject: p.subject ?? t.subject, heading: p.heading ?? t.heading, body: p.body ?? t.body, cta_label: p.ctaLabel ?? t.cta_label, cta_url: p.ctaUrl ?? t.cta_url }))}
                />
                <div className="master-control-buttons">
                  <button className="master-primary" style={{ marginTop: 0 }} disabled={busy}>Salvar modelo</button>
                  <button type="button" className="master-outline" disabled={busy} onClick={() => void resetTemplate(editing)}><RotateCcw size={13} /> Restaurar padrão</button>
                  <button type="button" className="master-outline" onClick={() => setEditing(null)}>Voltar</button>
                </div>
              </form>
              <Preview subject={editing.subject} heading={editing.heading} body={editing.body} ctaLabel={editing.cta_label || ''} ctaUrl={editing.cta_url || ''} recipient={previewRecipient} />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
