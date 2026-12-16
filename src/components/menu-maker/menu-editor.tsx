'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowRight, ArrowUp, Eraser, Plus, Printer, RotateCcw, Trash2 } from 'lucide-react';
import { gtag } from '@/lib/consent-mode';

type Item = { id: string; name: string; desc: string; price: string };
type Section = { id: string; title: string; items: Item[] };
type ThemeId = 'classico' | 'vinho' | 'moderno' | 'quadro';
type MenuData = { name: string; tagline: string; contact: string; link: string; theme: ThemeId; columns: 1 | 2; sections: Section[] };

const STORAGE_KEY = 'fooddf:cardapio-para-editar:v1';
const MAX_SECTIONS = 12;
const MAX_ITEMS = 30;

const THEMES: { id: ThemeId; label: string }[] = [
  { id: 'classico', label: 'Clássico' },
  { id: 'vinho', label: 'Vinho' },
  { id: 'moderno', label: 'Moderno' },
  { id: 'quadro', label: 'Quadro-negro' },
];

let seq = 0;
const uid = () => `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const item = (name = '', desc = '', price = ''): Item => ({ id: uid(), name, desc, price });

function exampleMenu(): MenuData {
  return {
    name: 'Seu Restaurante',
    tagline: 'Hambúrgueres artesanais e porções',
    contact: 'Pedidos: (61) 90000-0000 · Ter a dom, 18h às 23h',
    link: '',
    theme: 'classico',
    columns: 1,
    sections: [
      {
        id: uid(),
        title: 'Lanches',
        items: [
          item('X-Burger', 'Pão brioche, burger 150 g, queijo e molho da casa.', '28,90'),
          item('X-Bacon', 'Pão brioche, burger 150 g, queijo, bacon crocante e cebola caramelizada.', '32,90'),
          item('Smash duplo', 'Dois smash de 90 g, cheddar e picles.', '34,90'),
        ],
      },
      {
        id: uid(),
        title: 'Porções',
        items: [item('Batata frita', 'Porção de 400 g, serve 2 pessoas.', '22,00'), item('Onion rings', '12 unidades com molho barbecue.', '24,00')],
      },
      {
        id: uid(),
        title: 'Bebidas',
        items: [item('Refrigerante lata', '350 ml.', '6,00'), item('Suco natural', 'Laranja, limão ou maracujá, 500 ml.', '10,00')],
      },
    ],
  };
}

function blankMenu(theme: ThemeId, columns: 1 | 2): MenuData {
  return { name: '', tagline: '', contact: '', link: '', theme, columns, sections: [{ id: uid(), title: '', items: [item()] }] };
}

/** "28,9" -> "R$ 28,90". Texto livre (ex.: "consulte") fica como foi digitado. */
function formatPrice(raw: string): string {
  const value = raw.trim();
  if (!value) return '';
  const numeric = value.replace(/^R\$\s*/i, '');
  if (/^\d{1,5}([.,]\d{1,2})?$/.test(numeric)) {
    const [int, dec = ''] = numeric.split(/[.,]/);
    return `R$ ${int},${dec.padEnd(2, '0')}`;
  }
  return value;
}

const isHttpUrl = (value: string) => /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(value.trim());

function loadSaved(): MenuData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as MenuData;
    if (!data || !Array.isArray(data.sections)) return null;
    return {
      ...data,
      theme: THEMES.some(t => t.id === data.theme) ? data.theme : 'classico',
      columns: data.columns === 2 ? 2 : 1,
      sections: data.sections.slice(0, MAX_SECTIONS).map(s => ({ ...s, id: s.id || uid(), items: (s.items || []).slice(0, MAX_ITEMS).map(i => ({ ...i, id: i.id || uid() })) })),
    };
  } catch {
    return null;
  }
}

export default function MenuEditor() {
  const [menu, setMenu] = useState<MenuData>(exampleMenu);
  const [loaded, setLoaded] = useState(false);
  const [qr, setQr] = useState('');

  useEffect(() => {
    const saved = loadSaved();
    if (saved) setMenu(saved);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(menu)); } catch { /* armazenamento cheio ou bloqueado */ }
  }, [menu, loaded]);

  useEffect(() => {
    let cancelled = false;
    if (!isHttpUrl(menu.link)) { setQr(''); return; }
    import('qrcode')
      .then(QRCode => QRCode.toDataURL(menu.link.trim(), { margin: 1, width: 320, errorCorrectionLevel: 'M' }))
      .then(url => { if (!cancelled) setQr(url); })
      .catch(() => { if (!cancelled) setQr(''); });
    return () => { cancelled = true; };
  }, [menu.link]);

  const itemCount = useMemo(() => menu.sections.reduce((sum, s) => sum + s.items.length, 0), [menu.sections]);

  const set = <K extends keyof MenuData>(key: K, value: MenuData[K]) => setMenu(m => ({ ...m, [key]: value }));
  const updateSection = (id: string, patch: Partial<Section>) =>
    setMenu(m => ({ ...m, sections: m.sections.map(s => (s.id === id ? { ...s, ...patch } : s)) }));
  const updateItem = (sectionId: string, itemId: string, patch: Partial<Item>) =>
    setMenu(m => ({ ...m, sections: m.sections.map(s => (s.id === sectionId ? { ...s, items: s.items.map(i => (i.id === itemId ? { ...i, ...patch } : i)) } : s)) }));
  const moveSection = (index: number, delta: number) =>
    setMenu(m => {
      const target = index + delta;
      if (target < 0 || target >= m.sections.length) return m;
      const sections = [...m.sections];
      [sections[index], sections[target]] = [sections[target], sections[index]];
      return { ...m, sections };
    });

  const print = () => {
    gtag('event', 'cardapio_impresso', { page_path: window.location.pathname, itens: itemCount, tema: menu.theme });
    window.print();
  };

  const sheet = (
  <div className="mm-sheet-wrap">
    <article className={`mm-sheet mm-sheet-${menu.theme}`} aria-label="Prévia do cardápio">
      <header className="mm-sheet-head">
        <h2>{menu.name || 'Nome do restaurante'}</h2>
        {menu.tagline && <p>{menu.tagline}</p>}
      </header>
      <div className={`mm-sheet-body ${menu.columns === 2 ? 'is-two' : ''}`}>
        {menu.sections.map(section => (
          <section key={section.id} className="mm-sheet-section">
            {section.title && <h3>{section.title}</h3>}
            <ul>
              {section.items.filter(i => i.name || i.price || i.desc).map(i => (
                <li key={i.id}>
                  <div className="mm-sheet-line">
                    <strong>{i.name}</strong>
                    <span className="mm-sheet-dots" aria-hidden="true" />
                    <b>{formatPrice(i.price)}</b>
                  </div>
                  {i.desc && <p>{i.desc}</p>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {(menu.contact || qr) && (
        <footer className="mm-sheet-foot">
          {menu.contact && <p>{menu.contact}</p>}
          {qr && (
            <div className="mm-sheet-qr">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="QR Code do cardápio digital" />
              <span>Veja fotos e peça pelo celular</span>
            </div>
          )}
        </footer>
      )}
    </article>
  </div>
  );

  return (
    <div className="mm-root">
      <div className="mm-editor" aria-label="Editor do cardápio">
        <div className="mm-toolbar">
          <button type="button" className="mm-btn mm-btn-primary" onClick={print}>
            <Printer size={18} /> Imprimir ou salvar em PDF
          </button>
          <button type="button" className="mm-btn" onClick={() => setMenu(m => blankMenu(m.theme, m.columns))}>
            <Eraser size={16} /> Começar em branco
          </button>
          <button type="button" className="mm-btn" onClick={() => setMenu(exampleMenu())}>
            <RotateCcw size={16} /> Usar exemplo
          </button>
        </div>
        <p className="mm-hint">Tudo fica salvo neste navegador. Para gerar o PDF, escolha &ldquo;Salvar como PDF&rdquo; na janela de impressão.</p>

        <fieldset className="mm-group">
          <legend>Restaurante</legend>
          <label className="mm-field"><span>Nome</span>
            <input value={menu.name} maxLength={60} placeholder="Ex.: Burger da Esquina" onChange={e => set('name', e.target.value)} />
          </label>
          <label className="mm-field"><span>Frase de apresentação</span>
            <input value={menu.tagline} maxLength={90} placeholder="Ex.: Hambúrgueres artesanais desde 2015" onChange={e => set('tagline', e.target.value)} />
          </label>
          <label className="mm-field"><span>Contato e horário (rodapé)</span>
            <input value={menu.contact} maxLength={120} placeholder="Ex.: WhatsApp (61) 90000-0000 · Ter a dom, 18h às 23h" onChange={e => set('contact', e.target.value)} />
          </label>
          <label className="mm-field"><span>Link do cardápio digital <small>(opcional, vira QR Code)</small></span>
            <input value={menu.link} maxLength={300} inputMode="url" placeholder="https://fooddf.com.br/restaurantes/seu-restaurante" onChange={e => set('link', e.target.value)} />
          </label>
          {menu.link.trim() && !isHttpUrl(menu.link) && <p className="mm-warn">Digite o link completo, começando com https://</p>}
        </fieldset>

        <fieldset className="mm-group">
          <legend>Visual</legend>
          <div className="mm-themes" role="radiogroup" aria-label="Modelo do cardápio">
            {THEMES.map(theme => (
              <button key={theme.id} type="button" role="radio" aria-checked={menu.theme === theme.id} className={`mm-theme mm-theme-${theme.id} ${menu.theme === theme.id ? 'is-active' : ''}`} onClick={() => set('theme', theme.id)}>
                <span className="mm-theme-swatch" aria-hidden="true" />
                {theme.label}
              </button>
            ))}
          </div>
          <div className="mm-columns" role="radiogroup" aria-label="Colunas">
            {([1, 2] as const).map(columns => (
              <button key={columns} type="button" role="radio" aria-checked={menu.columns === columns} className={`mm-chip ${menu.columns === columns ? 'is-active' : ''}`} onClick={() => set('columns', columns)}>
                {columns === 1 ? '1 coluna' : '2 colunas'}
              </button>
            ))}
          </div>
        </fieldset>

        {menu.sections.map((section, sIndex) => (
          <fieldset key={section.id} className="mm-group">
            <legend>Categoria {sIndex + 1}</legend>
            <div className="mm-section-head">
              <label className="mm-field mm-grow"><span className="sr-only">Nome da categoria</span>
                <input value={section.title} maxLength={40} placeholder="Ex.: Lanches, Pizzas, Bebidas" onChange={e => updateSection(section.id, { title: e.target.value })} />
              </label>
              <button type="button" className="mm-icon" aria-label="Subir categoria" disabled={sIndex === 0} onClick={() => moveSection(sIndex, -1)}><ArrowUp size={16} /></button>
              <button type="button" className="mm-icon" aria-label="Descer categoria" disabled={sIndex === menu.sections.length - 1} onClick={() => moveSection(sIndex, 1)}><ArrowDown size={16} /></button>
              <button type="button" className="mm-icon mm-danger" aria-label="Excluir categoria" disabled={menu.sections.length === 1} onClick={() => setMenu(m => ({ ...m, sections: m.sections.filter(s => s.id !== section.id) }))}><Trash2 size={16} /></button>
            </div>
            {section.items.map((it, iIndex) => (
              <div key={it.id} className="mm-item">
                <div className="mm-item-row">
                  <label className="mm-field mm-grow"><span className="sr-only">Nome do item {iIndex + 1}</span>
                    <input value={it.name} maxLength={60} placeholder="Nome do prato" onChange={e => updateItem(section.id, it.id, { name: e.target.value })} />
                  </label>
                  <label className="mm-field mm-price"><span className="sr-only">Preço do item {iIndex + 1}</span>
                    <input value={it.price} maxLength={16} inputMode="decimal" placeholder="Preço" onChange={e => updateItem(section.id, it.id, { price: e.target.value })} />
                  </label>
                  <button type="button" className="mm-icon mm-danger" aria-label={`Excluir ${it.name || 'item'}`} onClick={() => updateSection(section.id, { items: section.items.filter(i => i.id !== it.id) })}><Trash2 size={16} /></button>
                </div>
                <label className="mm-field"><span className="sr-only">Descrição do item {iIndex + 1}</span>
                  <input value={it.desc} maxLength={140} placeholder="Descrição curta (opcional)" onChange={e => updateItem(section.id, it.id, { desc: e.target.value })} />
                </label>
              </div>
            ))}
            <button type="button" className="mm-add" disabled={section.items.length >= MAX_ITEMS} onClick={() => updateSection(section.id, { items: [...section.items, item()] })}>
              <Plus size={16} /> Adicionar item
            </button>
          </fieldset>
        ))}
        <button type="button" className="mm-add mm-add-section" disabled={menu.sections.length >= MAX_SECTIONS} onClick={() => setMenu(m => ({ ...m, sections: [...m.sections, { id: uid(), title: '', items: [item()] }] }))}>
          <Plus size={16} /> Adicionar categoria
        </button>

        <div className="mm-upsell">
          <strong>E se esse cardápio também recebesse pedidos?</strong>
          <p>No FOODDF o mesmo cardápio vira um link com fotos, adicionais e pedido pronto no seu WhatsApp, com Pix direto na sua conta e 0% de comissão. Até 10 itens grátis.</p>
          <a className="mm-btn mm-btn-primary" href="/painel?cadastro=1">Criar meu cardápio digital grátis <ArrowRight size={17} /></a>
        </div>
      </div>

      <div className="mm-preview-col">
        <p className="mm-preview-label">Prévia (folha A4)</p>
        {sheet}
      </div>
      {/* Cópia só para impressão, direto no <body>: a folha sai sozinha, sem páginas em branco. */}
      {loaded && createPortal(<div className="mm-print-root" aria-hidden="true">{sheet}</div>, document.body)}
    </div>
  );
}
