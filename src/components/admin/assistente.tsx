'use client';

import { useState, type FormEvent } from 'react';
import { adminClient } from '@/lib/admin';

export function Assistente({ restaurantId }: { restaurantId: string }) {
  const [tarefa, setTarefa] = useState('descricao');
  const [contexto, setContexto] = useState('');
  const [resultado, setResultado] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function gerar(event: FormEvent) {
    event.preventDefault();
    if (ocupado) return;
    setOcupado(true); setErro(''); setResultado('');
    try {
      const { data } = await adminClient().auth.getSession();
      if (!data.session) throw new Error('Entre novamente na conta.');
      const response = await fetch('/api/assistente', { method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token },
        body: JSON.stringify({ restaurantId, tarefa, contexto }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Tente novamente.');
      setResultado(body.texto);
    } catch (error) { setErro(error instanceof Error ? error.message : 'Falha ao consultar a IA.'); }
    finally { setOcupado(false); }
  }
  return <details className="admin-card"><summary><strong>Assistente de IA do restaurante</strong></summary>
    <form onSubmit={gerar} style={{ display: 'grid', gap: 12, marginTop: 16 }}>
      <label className="field"><span>Tarefa</span><select value={tarefa} disabled={ocupado} onChange={e => setTarefa(e.target.value)}>
        <option value="descricao">Descrever um prato</option><option value="promocao">Escrever uma promoção</option><option value="gestao">Analisar custos ou vendas</option>
      </select></label>
      <label className="field"><span>Informações para a sugestão</span><textarea rows={5} style={{ width: '100%', resize: 'vertical' }} required minLength={5} maxLength={1600} value={contexto} disabled={ocupado}
        onChange={e => setContexto(e.target.value)} placeholder="Informe ingredientes, condições da oferta ou valores agregados." /></label>
      <small>O texto informado será enviado à OpenRouter. Evite dados de clientes. Revise a sugestão antes de utilizá-la.</small>
      <button type="submit" className="button primary" disabled={ocupado || contexto.trim().length < 5}>{ocupado ? 'Gerando…' : 'Gerar sugestão'}</button>
      {erro && <p role="alert">{erro}</p>}{resultado && <p role="status" style={{ whiteSpace: 'pre-wrap' }}>{resultado}</p>}
    </form></details>;
}
