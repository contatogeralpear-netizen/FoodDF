'use client';

import { useEffect, useRef } from 'react';
import { CirclePlay, X } from 'lucide-react';

const STEPS = [
  'Favorite o painel para nunca perder o acesso',
  'Configure os recebimentos e a taxa de entrega (R$ 0,00 = frete grátis)',
  'Preencha os dados da loja, a logo e a capa',
  'Monte o cardápio com categorias e produtos',
];

/** Vídeo "Passo a passo" do painel do restaurante (menu lateral, acima de Ajuda). */
export default function TutorialVideoModal({ onClose }: { onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Aberto por um clique: o navegador permite tocar com som. Se bloquear, fica o botão play.
  useEffect(() => {
    void videoRef.current?.play().catch(() => undefined);
  }, []);

  return (
    <div className="admin-modal-backdrop" onClick={onClose}>
      <section
        className="admin-modal admin-tutorial-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-tutorial-title"
        onClick={event => event.stopPropagation()}
      >
        <button autoFocus className="admin-modal-close" aria-label="Fechar vídeo" onClick={onClose}>
          <X size={21} />
        </button>
        <div className="admin-tutorial-video">
          <video
            ref={videoRef}
            src="/videos/passo-a-passo.mp4"
            poster="/videos/passo-a-passo-capa.webp"
            width={720}
            height={1280}
            controls
            playsInline
            preload="metadata"
          >
            Seu navegador não reproduz este vídeo.
          </video>
        </div>
        <div className="admin-tutorial-text">
          <CirclePlay size={30} />
          <h2 id="admin-tutorial-title">Passo a passo</h2>
          <p>Sua loja no ar em poucos minutos. Pegue um café e siga junto com o vídeo:</p>
          <ol>
            {STEPS.map((step, index) => (
              <li key={step}>
                <b aria-hidden="true">{index + 1}</b>
                {step}
              </li>
            ))}
          </ol>
          <p>
            Pronto! Agora é só receber pedidos e acompanhar suas vendas. Ficou com dúvida ou tem uma sugestão? Use o
            botão <strong>Reportar</strong> no menu.
          </p>
        </div>
      </section>
    </div>
  );
}
