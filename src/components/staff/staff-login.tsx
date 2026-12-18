'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import { KeyRound, LoaderCircle } from 'lucide-react';
import { normalizeStaffCode } from '@/lib/staff';

/** Tela de entrada da equipe: só o código (o restaurante vem do endereço). */
export function StaffLogin({
  title,
  subtitle,
  restaurantName,
  onLogin,
  numeric = false,
}: {
  /** Código só com números (monitor da cozinha: 5 dígitos). */
  numeric?: boolean;
  title: string;
  subtitle: string;
  restaurantName: string;
  onLogin: (code: string) => Promise<string | null>;
}) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (numeric ? code.length !== 5 : code.length < 6) {
      setError(numeric ? 'O código da cozinha tem 5 números.' : 'O código tem pelo menos 6 caracteres.');
      return;
    }
    setBusy(true);
    setError('');
    const message = await onLogin(code);
    setBusy(false);
    if (message) setError(message);
  }

  return (
    <main className="staff-login">
      <form className="staff-login-card" onSubmit={submit}>
        <Image src="/images/home/fooddf-logo-white-hd.webp" alt="FOODDF" width={140} height={37} style={{ height: 30, width: 'auto' }} />
        <p className="staff-login-restaurant">{restaurantName}</p>
        <h1>{title}</h1>
        <p className="staff-login-sub">{subtitle}</p>
        <label htmlFor="staff-code">Código de acesso</label>
        <div className="staff-code-field">
          <KeyRound size={20} />
          <input
            id="staff-code"
            inputMode={numeric ? 'numeric' : 'text'}
            pattern={numeric ? '[0-9]*' : undefined}
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder={numeric ? 'Ex.: 48213' : 'Ex.: K7M4QX'}
            value={code}
            onChange={e => setCode(numeric ? e.target.value.replace(/\D/g, '').slice(0, 5) : normalizeStaffCode(e.target.value))}
            maxLength={numeric ? 5 : 12}
            autoFocus
          />
        </div>
        {error && (
          <p className="staff-error" role="alert">
            {error}
          </p>
        )}
        <button className="staff-btn is-primary is-big" disabled={busy}>
          {busy ? <LoaderCircle className="spin" size={20} /> : null} Entrar
        </button>
        <small className="staff-login-foot">O código é fornecido pelo gerente do restaurante.</small>
      </form>
    </main>
  );
}

export async function staffFetch<T>(url: string, init?: { method?: 'GET' | 'POST'; body?: unknown }): Promise<{ data: T | null; error: string; status: number }> {
  try {
    const res = await fetch(url, {
      method: init?.method || 'GET',
      headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: 'no-store',
      credentials: 'same-origin',
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { data: null, error: (json && typeof json.error === 'string' && json.error) || 'Não foi possível concluir. Tente novamente.', status: res.status };
    return { data: json as T, error: '', status: res.status };
  } catch {
    return { data: null, error: 'Sem conexão. Verifique a internet e tente de novo.', status: 0 };
  }
}
