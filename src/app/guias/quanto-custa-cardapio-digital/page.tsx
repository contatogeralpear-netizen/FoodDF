import GuideArticle, { guideMetadata, type GuideFaq } from '@/components/guide-article';
import { getGuide } from '@/lib/guides';

const guide = getGuide('quanto-custa-cardapio-digital');

export const metadata = guideMetadata(guide, [
  'quanto custa um cardápio digital',
  'preço cardápio digital',
  'cardápio digital grátis',
  'cardápio digital sem comissão',
  'cardápio online para restaurante',
]);

const FAQ: readonly GuideFaq[] = [
  {
    question: 'Quanto custa criar um cardápio digital?',
    answer:
      'Pode custar nada: há plataformas com plano grátis. As pagas costumam cobrar mensalidade fixa, comissão sobre cada pedido ou taxa de configuração. No FOODDF o cadastro é 100% grátis, o cardápio com até 10 itens não tem custo e os planos para mais itens vão de R$ 19,90 a R$ 119,90 por mês, sem comissão.',
  },
  {
    question: 'Existe cardápio digital grátis?',
    answer:
      'Sim. Em geral o plano grátis tem algum limite, como número de itens ou de recursos. No FOODDF o limite grátis é de 10 itens no cardápio, com link próprio e pedidos pelo WhatsApp.',
  },
  {
    question: 'Cardápio digital cobra comissão por pedido?',
    answer:
      'Depende da plataforma. Marketplaces de delivery costumam cobrar uma porcentagem de cada pedido; cardápios próprios costumam cobrar mensalidade fixa ou nada. O FOODDF não cobra comissão sobre os pedidos.',
  },
  {
    question: 'Receber por Pix no cardápio digital tem taxa?',
    answer:
      'No FOODDF o Pix vai direto para a chave do restaurante e o FOODDF não cobra nada sobre ele. A única tarifa possível é a do seu banco: algumas contas de pessoa jurídica cobram por Pix recebido, então confira a tabela da sua conta.',
  },
];

export default function GuiaQuantoCustaCardapioPage() {
  return (
    <GuideArticle
      guide={guide}
      kicker="CUSTOS E GESTÃO"
      title="Quanto custa um cardápio digital? Modelos de cobrança e como escolher"
      lead="O preço de um cardápio digital vai de zero a uma porcentagem de cada venda. O que muda é o modelo de cobrança. Entender os modelos ajuda a comparar o custo real no fim do mês, não só o valor anunciado."
      quickAnswer={
        <>
          um cardápio digital pode ser gratuito ou custar uma mensalidade fixa, uma comissão por pedido ou uma taxa de configuração. No
          FOODDF o cadastro é 100% grátis, o cardápio com até 10 itens não tem custo e não há comissão por pedido.
        </>
      }
      faq={FAQ}
      cta={{
        title: 'Comece sem custo',
        text: 'Cadastro 100% grátis e cardápio com até 10 itens sem pagar nada, com pedidos direto no seu WhatsApp e Pix na sua conta.',
        label: 'Criar meu cardápio grátis',
        href: '/painel?cadastro=1',
      }}
    >
      <h2>1. Os quatro modelos de cobrança</h2>
      <div className="institutional-card-box">
        <h3>Grátis com limite</h3>
        <p>Você não paga nada, mas há um limite de itens ou de recursos. Bom para começar e para cardápios enxutos.</p>
      </div>
      <div className="institutional-card-box">
        <h3>Mensalidade fixa</h3>
        <p>Um valor por mês, independentemente de quantos pedidos você recebe. Fica mais barato quanto mais você vende.</p>
      </div>
      <div className="institutional-card-box">
        <h3>Comissão por pedido</h3>
        <p>
          Uma porcentagem de cada venda, comum em marketplaces de delivery. Você só paga quando vende, mas o custo cresce junto com o
          faturamento.
        </p>
      </div>
      <div className="institutional-card-box">
        <h3>Taxa de configuração</h3>
        <p>Um valor único para montar o cardápio, cadastrar fotos ou personalizar a página. Pode vir sozinho ou junto com os outros modelos.</p>
      </div>

      <h2>2. Custos que nem sempre aparecem no anúncio</h2>
      <ul>
        <li><strong>Taxa de pagamento online:</strong> quando o pagamento passa pela plataforma, costuma haver uma tarifa por transação.</li>
        <li><strong>Fidelidade e multa:</strong> confira se o plano pode ser cancelado a qualquer momento.</li>
        <li><strong>Fotos e cadastro:</strong> o tempo da sua equipe para cadastrar os pratos também é custo.</li>
        <li><strong>Limite de itens:</strong> o plano barato pode não caber no seu cardápio completo.</li>
      </ul>

      <h2>3. Quanto custa no FOODDF</h2>
      <div className="institutional-table-wrap" style={{ overflowX: 'auto' }}>
        <table>
          <thead>
            <tr><th>O que</th><th>Preço</th></tr>
          </thead>
          <tbody>
            <tr><td>Cadastro do restaurante</td><td>Grátis</td></tr>
            <tr><td>Cardápio com até 10 itens</td><td>Grátis</td></tr>
            <tr><td>Plano até 20 itens</td><td>R$ 19,90 por mês</td></tr>
            <tr><td>Plano até 50 itens</td><td>R$ 49,90 por mês</td></tr>
            <tr><td>Itens ilimitados</td><td>R$ 119,90 por mês</td></tr>
            <tr><td>Comissão sobre pedidos</td><td>Nenhuma</td></tr>
            <tr><td>Criação de imagens (opcional)</td><td>R$ 74,90, pagamento único</td></tr>
            <tr><td>Configuração completa do restaurante (opcional)</td><td>R$ 149,90, pagamento único</td></tr>
            <tr><td>Destaque do restaurante por 30 dias (opcional)</td><td>R$ 49,90</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        Os planos são cobrados todo mês no cartão e podem ser cancelados no painel a qualquer momento, sem multa. Ao cancelar, o
        cardápio volta para 10 itens e os excedentes ficam guardados, não são apagados.
      </p>

      <h2>4. Como calcular o que compensa</h2>
      <p>Faça a conta com os números do seu restaurante. Um exemplo hipotético, só para ilustrar:</p>
      <ul>
        <li>100 pedidos por mês com ticket médio de R$ 50 dão R$ 5.000 de faturamento.</li>
        <li>Uma comissão hipotética de 10% custaria R$ 500 no mês.</li>
        <li>Uma mensalidade fixa de R$ 49,90 custaria o mesmo valor com 100 ou com 300 pedidos.</li>
      </ul>
      <p>
        Quanto maior o volume de pedidos, mais a mensalidade fixa (ou o plano grátis) ganha da comissão. Muitos restaurantes combinam os
        dois: usam o aplicativo para ser descobertos e o cardápio próprio para os clientes que voltam. Veja como no guia{' '}
        <a href="/guias/como-vender-delivery-sem-ifood">como vender delivery sem iFood</a> e compare as opções em{' '}
        <a href="/guias/como-escolher-cardapio-digital">como escolher um cardápio digital</a>.
      </p>
    </GuideArticle>
  );
}
