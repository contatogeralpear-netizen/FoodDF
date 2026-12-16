import GuideArticle, { guideMetadata, type GuideFaq } from '@/components/guide-article';
import { getGuide } from '@/lib/guides';

const guide = getGuide('como-divulgar-delivery-no-instagram');

export const metadata = guideMetadata(guide, [
  'como divulgar delivery no Instagram',
  'divulgar restaurante no Instagram',
  'link na bio cardápio',
  'Instagram para restaurante',
  'vender delivery pelo WhatsApp',
]);

const FAQ: readonly GuideFaq[] = [
  {
    question: 'O que colocar no link da bio de um restaurante?',
    answer:
      'O link do cardápio digital, que mostra pratos, fotos e preços e já leva o pedido para o seu WhatsApp. Um link só, sem páginas intermediárias, converte mais do que uma lista de links.',
  },
  {
    question: 'Quantas vezes por dia postar stories do delivery?',
    answer:
      'Uma sequência curta antes de cada horário de pico funciona bem: por exemplo, às 11h para o almoço e às 18h para o jantar, com foto do prato, preço e o link do cardápio.',
  },
  {
    question: 'Preciso pagar anúncio para vender pelo Instagram?',
    answer:
      'Não para começar. Link na bio, stories diários e destaques organizados já trazem pedidos dos seguidores. Anúncio local ajuda depois, quando o cardápio e o atendimento estiverem redondos.',
  },
  {
    question: 'Como saber se o Instagram está trazendo pedidos?',
    answer:
      'No painel do FOODDF você acompanha as visitas ao cardápio e os cliques no WhatsApp por dia. Compare os dias em que postou stories com os dias sem post.',
  },
];

export default function GuiaDivulgarDeliveryInstagramPage() {
  return (
    <GuideArticle
      guide={guide}
      kicker="MARKETING PARA RESTAURANTES"
      title="Como divulgar delivery no Instagram e transformar seguidor em pedido no WhatsApp"
      lead="Seguidor não paga conta: pedido paga. O objetivo do Instagram de um restaurante é levar a pessoa do post ao pedido no menor número de toques possível. Veja o passo a passo que funciona sem gastar com anúncio."
      quickAnswer={
        <>
          coloque o link do cardápio digital na bio, poste stories com foto, preço e link antes de cada horário de pico, organize destaques
          (cardápio, promoções, avaliações e como pedir) e responda rápido no WhatsApp. Meça visitas e cliques para repetir o que funciona.
        </>
      }
      faq={FAQ}
      cta={{
        title: 'Tenha um link na bio que recebe pedidos',
        text: 'Com o FOODDF o seguidor abre o cardápio, monta o pedido e envia pronto para o seu WhatsApp, com Pix direto na sua conta e 0% de comissão.',
        label: 'Criar meu cardápio grátis',
        href: '/painel?cadastro=1',
      }}
    >
      <h2>1. Arrume o perfil antes de postar</h2>
      <ul>
        <li><strong>Nome com a palavra-chave:</strong> &ldquo;Burger da Esquina | Hamburgueria em Taguatinga&rdquo; aparece na busca do Instagram.</li>
        <li><strong>Bio em três linhas:</strong> o que vende, onde entrega e o horário. Ex.: &ldquo;Smash burger artesanal · Entrega em Taguatinga e Águas Claras · Ter a dom, 18h às 23h&rdquo;.</li>
        <li><strong>Link do cardápio na bio:</strong> um link só, que já abre o cardápio e leva o pedido ao WhatsApp.</li>
        <li><strong>Botão de contato:</strong> ative o botão de WhatsApp no perfil comercial.</li>
      </ul>

      <h2>2. Stories que vendem (e não só aparecem)</h2>
      <ol>
        <li><strong>Poste antes do pico:</strong> uma sequência às 11h para o almoço e às 18h para o jantar.</li>
        <li><strong>Um prato por story:</strong> foto bonita, nome e preço em letra grande.</li>
        <li><strong>Figurinha de link para o cardápio</strong> em todos os stories de produto.</li>
        <li><strong>Prova social:</strong> repostar a marcação e o elogio de clientes vale mais que qualquer legenda.</li>
        <li><strong>Bastidores curtos:</strong> o hambúrguer na chapa ou a pizza saindo do forno despertam fome.</li>
      </ol>

      <h2>3. Destaques que respondem as perguntas</h2>
      <p>Os destaques são o &ldquo;atendente&rdquo; do perfil. Quatro bastam:</p>
      <ul>
        <li><strong>Cardápio:</strong> os pratos mais vendidos, com o link.</li>
        <li><strong>Como pedir:</strong> abrir o link, escolher, enviar no WhatsApp e pagar por Pix.</li>
        <li><strong>Entrega:</strong> bairros atendidos, taxa e horário.</li>
        <li><strong>Avaliações:</strong> prints de clientes satisfeitos.</li>
      </ul>

      <h2>4. Posts e Reels que puxam pedido</h2>
      <ul>
        <li><strong>Promoção com prazo:</strong> &ldquo;Só hoje: combo smash por R$ 39,90 pelo link da bio&rdquo;.</li>
        <li><strong>Lançamento de prato:</strong> mostre o preparo e diga onde pedir.</li>
        <li><strong>Pedido direto sem taxa de aplicativo:</strong> explique que pedir pelo link é mais rápido e fala direto com a loja.</li>
      </ul>

      <h2>5. Leve o cliente do aplicativo para o seu canal</h2>
      <p>
        Quem já pediu pelo aplicativo de delivery é o cliente mais fácil de trazer para o pedido direto. Coloque na embalagem um cartão
        com o @ do Instagram e o QR Code do cardápio. Veja como fazer em{' '}
        <a href="/guias/qr-code-para-cardapio">QR Code para cardápio grátis</a> e o passo a passo completo em{' '}
        <a href="/guias/como-vender-delivery-sem-ifood">como vender delivery sem iFood</a>.
      </p>

      <h2>6. Meça e repita o que funciona</h2>
      <p>
        No painel do FOODDF você vê as <strong>visitas ao cardápio</strong> e os <strong>cliques no WhatsApp</strong> de cada dia. Compare
        os dias com stories de produto e os dias sem post: em poucas semanas fica claro qual prato, horário e formato trazem pedido.
      </p>
    </GuideArticle>
  );
}
