import GuideArticle, { guideMetadata, type GuideFaq } from '@/components/guide-article';
import { getGuide } from '@/lib/guides';

const guide = getGuide('como-escolher-cardapio-digital');

export const metadata = guideMetadata(guide, [
  'melhor cardápio digital',
  'qual o melhor site para cardápio digital',
  'aplicativo para fazer cardápio de restaurante',
  'cardápio digital para restaurante',
  'cardápio digital com pedido no WhatsApp',
]);

const FAQ: readonly GuideFaq[] = [
  {
    question: 'Qual o melhor site para cardápio digital?',
    answer:
      'O melhor é o que cabe no seu jeito de vender. Compare o custo total no mês (mensalidade ou comissão), onde os pedidos chegam, se o pagamento cai direto na sua conta, se a página aparece no Google e se dá para cancelar sem multa.',
  },
  {
    question: 'Qual aplicativo usar para fazer o cardápio do restaurante?',
    answer:
      'Para o restaurante, o ideal é uma ferramenta que funcione no navegador do celular, sem o cliente precisar instalar nada. O cliente abre o link, monta o pedido e envia pelo WhatsApp. O FOODDF funciona assim, com cadastro 100% grátis.',
  },
  {
    question: 'Cardápio digital ajuda a aparecer no Google?',
    answer:
      'Ajuda quando cada restaurante tem uma página própria que o Google consegue ler, com nome, endereço, horários e pratos. No FOODDF cada restaurante publicado ganha uma página com esses dados estruturados e aparece na lista da sua cidade.',
  },
  {
    question: 'Posso testar antes de pagar?',
    answer:
      'No FOODDF, sim: o cadastro e o cardápio com até 10 itens são grátis, sem prazo. Só é preciso contratar um plano se você quiser cadastrar mais itens.',
  },
];

export default function GuiaComoEscolherCardapioPage() {
  return (
    <GuideArticle
      guide={guide}
      kicker="GUIA DE ESCOLHA"
      title="Como escolher o melhor cardápio digital para o seu restaurante"
      lead="Existem muitas opções de cardápio digital e quase todas parecem iguais na página de vendas. Estes são os critérios que fazem diferença no dia a dia de quem vende delivery e retirada."
      quickAnswer={
        <>
          compare o custo total no mês, onde o pedido chega, se o pagamento vai direto para você, se o restaurante aparece no Google, se
          o cadastro é simples pelo celular e se dá para cancelar sem multa.
        </>
      }
      faq={FAQ}
      cta={{
        title: 'Teste o FOODDF sem compromisso',
        text: 'Cadastro 100% grátis e cardápio com até 10 itens sem custo e sem prazo. Você só paga se quiser mais itens.',
        label: 'Criar meu cardápio grátis',
        href: '/painel?cadastro=1',
      }}
    >
      <h2>Os 8 critérios que importam</h2>

      <h3>1. Custo total no mês</h3>
      <p>
        Some mensalidade, comissão por pedido e taxas de pagamento. Uma comissão pequena pesa muito quando o volume cresce. Veja os
        modelos de cobrança em <a href="/guias/quanto-custa-cardapio-digital">quanto custa um cardápio digital</a>.
      </p>

      <h3>2. Onde o pedido chega</h3>
      <p>
        Pedido que chega no WhatsApp da loja é fácil de confirmar e de conversar com o cliente. Prefira ferramentas em que a mensagem já
        chega organizada, com itens, observações, endereço e forma de pagamento.
      </p>

      <h3>3. Para onde vai o dinheiro</h3>
      <p>
        Quando o cliente paga por Pix direto na sua chave, o dinheiro cai na hora e sem intermediário. Se o pagamento passa pela
        plataforma, confira as tarifas e o prazo de repasse.
      </p>

      <h3>4. Facilidade de cadastrar e atualizar</h3>
      <p>
        Você vai mudar preço, pausar item e lançar promoção várias vezes por semana. Teste se dá para fazer isso pelo celular, em poucos
        toques, incluindo fotos e adicionais.
      </p>

      <h3>5. Experiência do cliente no celular</h3>
      <p>
        O cardápio precisa abrir rápido no navegador, sem instalar aplicativo, mostrar fotos e calcular o total com a taxa de entrega
        antes de o cliente enviar o pedido.
      </p>

      <h3>6. Aparecer no Google</h3>
      <p>
        Uma página própria por restaurante, com nome, cidade, horários e pratos legíveis pelo Google, ajuda o cliente da sua região a
        encontrar você quando busca &ldquo;cardápio&rdquo; ou o nome do seu restaurante.
      </p>

      <h3>7. Relacionamento com o cliente</h3>
      <p>
        No canal próprio, o contato do cliente fica com você. Isso permite avisar promoções, pedir avaliação e trazer o cliente de volta
        sem pagar comissão de novo.
      </p>

      <h3>8. Contrato e cancelamento</h3>
      <p>Prefira planos sem fidelidade e com cancelamento pelo próprio painel. Confira também o que acontece com o seu cardápio se você cancelar.</p>

      <h2>Como o FOODDF se encaixa nesses critérios</h2>
      <ul>
        <li><strong>Custo:</strong> cadastro 100% grátis, cardápio com até 10 itens sem custo e planos mensais opcionais, sem comissão por pedido.</li>
        <li><strong>Pedidos:</strong> chegam no WhatsApp da loja, já organizados, e ficam registrados no painel de pedidos.</li>
        <li><strong>Pagamento:</strong> Pix direto na sua chave (com QR Code e Copia e Cola gerados no pedido), dinheiro ou cartão na entrega.</li>
        <li><strong>Cardápio:</strong> fotos, categorias, adicionais, promoções, horários, bairros atendidos, taxa de entrega e pedido mínimo.</li>
        <li><strong>Google:</strong> página própria por restaurante, com dados estruturados, e listagem por cidade.</li>
        <li><strong>Cancelamento:</strong> pelo painel, a qualquer momento; os itens acima do limite ficam guardados, não são apagados.</li>
      </ul>
      <p>
        O que o FOODDF não faz: não entrega os pedidos (a entrega é do restaurante) e não processa o pagamento do pedido do cliente. Se
        você precisa de entregadores da plataforma, um marketplace de delivery pode complementar o canal próprio, como mostramos em{' '}
        <a href="/guias/como-vender-delivery-sem-ifood">como vender delivery sem iFood</a>.
      </p>
    </GuideArticle>
  );
}
