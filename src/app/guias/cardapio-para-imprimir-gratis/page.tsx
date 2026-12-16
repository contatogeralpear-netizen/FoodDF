import GuideArticle, { guideMetadata, type GuideFaq } from '@/components/guide-article';
import { getGuide } from '@/lib/guides';

const guide = getGuide('cardapio-para-imprimir-gratis');

export const metadata = guideMetadata(guide, [
  'cardápio para imprimir',
  'criar cardápio online grátis para imprimir',
  'modelo de cardápio',
  'cardápio com QR Code',
  'cardápio de restaurante',
]);

const FAQ: readonly GuideFaq[] = [
  {
    question: 'Como fazer um cardápio para imprimir de graça?',
    answer:
      'Use um editor gratuito, como o cardápio para editar do FOODDF (sem cadastro), o Canva, o Google Docs ou o Word, escolha o tamanho A4 ou A5, organize os pratos por categorias com preço alinhado à direita e acrescente um QR Code que leva ao seu cardápio digital. Exporte em PDF e imprima em gráfica ou em casa.',
  },
  {
    question: 'Qual o tamanho ideal de um cardápio impresso?',
    answer:
      'Para mesa, A4 (frente e verso) costuma comportar o cardápio completo; A5 funciona bem para cardápios curtos e para enviar junto com o delivery. Use fonte de pelo menos 11 pt nos pratos e 9 pt nas descrições.',
  },
  {
    question: 'É melhor cardápio impresso ou digital?',
    answer:
      'Os dois juntos. O impresso é rápido de ler na mesa e na embalagem; o digital mostra fotos, adicionais e preços sempre atualizados e recebe o pedido pelo WhatsApp. Um QR Code no impresso liga um ao outro.',
  },
  {
    question: 'Como colocar QR Code no cardápio?',
    answer:
      'Copie o link do seu cardápio digital, gere o QR Code em um gerador gratuito, baixe a imagem em boa resolução e coloque no rodapé ou na capa do cardápio, com no mínimo 2 cm de lado. Teste com a câmera de dois celulares antes de imprimir.',
  },
];

export default function GuiaCardapioParaImprimirPage() {
  return (
    <GuideArticle
      guide={guide}
      kicker="CARDÁPIO E DIVULGAÇÃO"
      title="Cardápio para imprimir grátis: como criar e ligar ao cardápio digital"
      lead="Um cardápio impresso bem feito ainda vende muito na mesa, no balcão e dentro da embalagem do delivery. O segredo é fazer um impresso simples e deixar os detalhes (fotos, adicionais e preços do dia) no cardápio digital, ligado por um QR Code."
      quickAnswer={
        <>
          use o <a href="/cardapio-para-editar">editor de cardápio grátis do FOODDF</a> (sem cadastro) ou outro editor gratuito, em
          tamanho A4 ou A5, com categorias e preços bem alinhados, e coloque um QR Code que abre o seu cardápio digital. Assim o impresso
          não fica desatualizado.
        </>
      }
      faq={FAQ}
      cta={{
        title: 'Tenha o cardápio digital para o seu QR Code',
        text: 'Cadastro 100% grátis e cardápio com até 10 itens sem custo, com link próprio e pedidos direto no seu WhatsApp.',
        label: 'Criar meu cardápio digital',
        href: '/painel?cadastro=1',
      }}
    >
      <h2>1. O que um cardápio impresso precisa ter</h2>
      <ul>
        <li><strong>Nome e logo do restaurante</strong> no topo.</li>
        <li><strong>Categorias na ordem em que o cliente pensa:</strong> combos e pratos do dia, pratos principais, acompanhamentos, bebidas e sobremesas.</li>
        <li><strong>Nome do prato, descrição curta e preço.</strong> Uma linha de descrição basta: ingredientes principais e tamanho da porção.</li>
        <li><strong>Avisos importantes:</strong> pratos com glúten, lactose ou que podem ser apimentados.</li>
        <li><strong>Contato e horários:</strong> WhatsApp, horário de funcionamento e se faz entrega ou retirada.</li>
        <li><strong>QR Code do cardápio digital</strong>, com uma frase como &ldquo;Veja fotos e peça pelo WhatsApp&rdquo;.</li>
      </ul>

      <h2>2. Passo a passo para criar de graça</h2>
      <ol>
        <li><strong>Escolha o formato.</strong> A4 frente e verso para a mesa; A5 para cardápios curtos ou para colocar na sacola do delivery.</li>
        <li><strong>Abra um editor gratuito.</strong> O <a href="/cardapio-para-editar">cardápio para editar do FOODDF</a> já vem com modelos prontos, QR Code e opção de salvar em PDF, sem cadastro. Canva, Google Docs e Word também funcionam.</li>
        <li><strong>Use no máximo duas fontes.</strong> Uma para títulos e outra para o texto, com tamanho mínimo de 11 pt nos pratos.</li>
        <li><strong>Garanta contraste.</strong> Texto escuro em fundo claro é o mais fácil de ler, inclusive em ambientes com pouca luz.</li>
        <li><strong>Alinhe os preços à direita</strong> e evite pontilhados longos, que cansam a leitura.</li>
        <li><strong>Revise e exporte em PDF</strong> em alta qualidade antes de mandar para a gráfica.</li>
      </ol>

      <h2>3. Coloque um QR Code que leva ao cardápio digital</h2>
      <p>
        O impresso tem um problema: quando o preço muda, ele fica errado até a próxima impressão. O cardápio digital resolve isso, porque
        você atualiza no painel e a mudança aparece na hora. Para ligar os dois:
      </p>
      <ol>
        <li>Copie o link do seu cardápio digital (no FOODDF, o botão &ldquo;Compartilhar cardápio&rdquo; do painel copia o link).</li>
        <li>Gere o QR Code em qualquer gerador gratuito e baixe a imagem em PNG ou SVG.</li>
        <li>Coloque o QR Code com pelo menos 2 cm de lado, longe de dobras e com margem branca em volta.</li>
        <li>Teste com a câmera de dois celulares diferentes antes de imprimir a tiragem toda.</li>
      </ol>
      <p>
        No cardápio digital o cliente vê fotos, escolhe adicionais, calcula a taxa de entrega e envia o pedido pronto para o seu WhatsApp.
        Veja como montar o seu em <a href="/guias/como-montar-cardapio-digital-gratis">como montar um cardápio digital grátis</a>.
      </p>

      <h2>4. Onde usar o cardápio impresso</h2>
      <ul>
        <li><strong>Mesas e balcão:</strong> com o QR Code em destaque para quem prefere pedir pelo celular.</li>
        <li><strong>Dentro da embalagem do delivery:</strong> o cliente que pediu por aplicativo descobre que pode pedir direto na próxima vez.</li>
        <li><strong>Panfletos no bairro:</strong> versão reduzida com os pratos mais vendidos e o QR Code.</li>
      </ul>

      <h2>5. Erros comuns</h2>
      <ul>
        <li><strong>Itens demais:</strong> muitos pratos deixam a escolha mais lenta. Destaque os mais vendidos.</li>
        <li><strong>Preço desatualizado no papel:</strong> use o impresso para os pratos fixos e deixe as promoções no digital.</li>
        <li><strong>Fotos escuras ou pixeladas:</strong> no impresso, melhor sem foto do que com foto ruim.</li>
        <li><strong>QR Code pequeno ou sem teste:</strong> se não abrir na primeira tentativa, o cliente desiste.</li>
      </ul>
    </GuideArticle>
  );
}
