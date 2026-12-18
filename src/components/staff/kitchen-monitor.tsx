'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChefHat, LogOut } from 'lucide-react';
import { startVisiblePolling, type KitchenTicket, type TicketStatus } from '@/lib/staff';
import { KitchenBoard } from './kitchen-board';
import { StaffLogin, staffFetch } from './staff-login';

type Me = {
  restaurant: { id: string; name: string; slug: string; logo: string | null };
  settings: { kitchen_warn_minutes: number; kitchen_late_minutes: number };
};

/** Monitor da cozinha: /{slug}/cozinha, com código próprio (sem o login do dono). */
export default function KitchenMonitor({ slug, restaurantName }: { slug: string; restaurantName: string }) {
  const [me, setMe] = useState<Me | null>(null);
  const [state, setState] = useState<'loading' | 'login' | 'ready' | 'unavailable'>('loading');
  const [tickets, setTickets] = useState<KitchenTicket[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const loadMe = useCallback(async () => {
    const res = await staffFetch<Me>('/api/cozinha?view=me');
    if (res.status === 503) return setState('unavailable');
    if (!res.data) return setState('login');
    setMe(res.data);
    setState('ready');
  }, []);

  const loadQueue = useCallback(async () => {
    const res = await staffFetch<KitchenTicket[]>('/api/cozinha?view=queue');
    if (res.status === 401) {
      setState('login');
      return;
    }
    if (res.data) {
      setTickets(res.data);
      setError('');
    } else setError(res.error);
    setLoaded(true);
  }, []);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  useEffect(() => {
    if (state !== 'ready') return;
    void loadQueue();
    return startVisiblePolling(() => void loadQueue(), 4000);
  }, [state, loadQueue]);

  async function login(code: string) {
    const res = await staffFetch('/api/cozinha', { method: 'POST', body: { action: 'login', slug, code } });
    if (res.error) return res.error;
    await loadMe();
    return null;
  }

  async function logout() {
    await staffFetch('/api/cozinha', { method: 'POST', body: { action: 'logout' } });
    setMe(null);
    setTickets([]);
    setLoaded(false);
    setState('login');
  }

  async function onStatus(ticket: KitchenTicket, status: TicketStatus) {
    const res = await staffFetch('/api/cozinha', { method: 'POST', body: { action: 'status', ticketId: ticket.id, status } });
    if (res.status === 401) setState('login');
    else if (res.error) setError(res.error);
    await loadQueue();
  }

  if (state === 'loading') return <main className="staff-loading">Carregando…</main>;
  if (state === 'unavailable')
    return (
      <main className="staff-loading">
        <p>O monitor da cozinha ainda não está disponível. Fale com o gerente.</p>
      </main>
    );
  if (state === 'login' || !me)
    return <StaffLogin numeric title="Monitor da cozinha" subtitle="Digite o código de 5 números gerado no painel do restaurante, em Pedidos → Cozinha." restaurantName={restaurantName} onLogin={login} />;

  const wrongStore = me.restaurant.slug !== slug;
  return (
    <div className="staff-shell is-kitchen">
      <header className="staff-topbar">
        <div>
          <ChefHat size={22} />
          <strong>Cozinha</strong>
          <span>{me.restaurant.name}</span>
        </div>
        <button type="button" className="staff-btn is-ghost" onClick={() => void logout()}>
          <LogOut size={17} /> Sair
        </button>
      </header>
      {wrongStore && <p className="staff-warning">Este monitor está conectado ao restaurante {me.restaurant.name}. Saia para entrar em outro.</p>}
      <KitchenBoard
        standalone
        tickets={tickets}
        warnMinutes={me.settings.kitchen_warn_minutes}
        lateMinutes={me.settings.kitchen_late_minutes}
        loaded={loaded}
        error={error}
        onStatus={onStatus}
        onRefresh={() => void loadQueue()}
      />
    </div>
  );
}
