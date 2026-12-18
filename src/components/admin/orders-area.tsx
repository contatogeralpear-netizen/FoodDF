'use client';

import { useState, type ComponentProps } from 'react';
import { ChefHat, ShoppingBag } from 'lucide-react';
import OrdersPanel from './orders-panel';
import { KitchenTab } from './kitchen-tab';
import { PremiumLock, KITCHEN_LOCK } from './premium-lock';

/** Menu Pedidos com as abas "Pedidos" e "Cozinha". */
export function OrdersArea({
  unlimited,
  onUpgrade,
  onOpenWaiters,
  ...orders
}: ComponentProps<typeof OrdersPanel> & { unlimited: boolean; onUpgrade: () => void; onOpenWaiters: () => void }) {
  const [tab, setTab] = useState<'orders' | 'kitchen'>('orders');
  return (
    <div className="orders-area">
      <div className="reservations-tabs" role="tablist" aria-label="Pedidos e cozinha">
        <button type="button" role="tab" aria-selected={tab === 'orders'} className={tab === 'orders' ? 'active' : ''} onClick={() => setTab('orders')}>
          <ShoppingBag size={17} /> Pedidos
        </button>
        <button type="button" role="tab" aria-selected={tab === 'kitchen'} className={tab === 'kitchen' ? 'active' : ''} onClick={() => setTab('kitchen')}>
          <ChefHat size={17} /> Cozinha
        </button>
      </div>
      {tab === 'orders' && <OrdersPanel {...orders} />}
      {tab === 'kitchen' &&
        (unlimited ? (
          <KitchenTab restaurantId={orders.restaurantId} restaurantSlug={orders.restaurantSlug || ''} onOpenWaiters={onOpenWaiters} />
        ) : (
          <PremiumLock {...KITCHEN_LOCK} onUpgrade={onUpgrade} />
        ))}
    </div>
  );
}
