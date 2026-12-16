import GuideArticle, { guideMetadata, type GuideFaq } from '@/components/guide-article';
import { getGuide } from '@/lib/guides';

const guide = getGuide('qr-code-para-cardapio');

export const metadata = guideMetadata(guide, [
  'QR Code para cardápio',
  'QR Code cardápio grátis',
  'como fazer QR Code do cardápio',
  'cardápio com QR Code',
  'QR Code para restaurante',
]);

const FAQ: readonly GuideFaq[] = [
  {
    question: 'Como fazer QR Code do cardápio de graça?',
    answer:
      'Copie o link do seu cardápio digital, cole em um gerador de QR Code gratuito e baixe a imagem em PNG ou SVG. Se for imprimir o cardápio, o editor grátis do FOODDF já coloca o QR Code no rodapé da folha.',
  },
  {
    question: 'Qual o tamanho mínimo do QR Code na mesa?',
    answer:
      'Use pelo menos 2 cm de lado para leitura a até 20 cm de distância. Em cartaz de parede ou de vitrine, aumente para 5 a 10 cm. Deixe sempre uma margem branca em volta.',
  },
  {
    question: 'O QR Code do cardápio expira?',
    answer:
      'O QR Code em si não expira: ele só guarda o link. O que pode parar de funcionar é o link, por isso use um endereço fixo do cardápio e atualize os pratos no painel, sem trocar o link.',
  },
  {
    question: 'Preciso de aplicativo para ler o QR Code?',
    answer:
      'Não. A câmera dos celulares atuais lê o QR Code e abre o link no navegador. No FOODDF o cardápio abre sem instalar nada e o pedido vai para o WhatsApp do restaurante.',
  },
];

export default function GuiaQrCodeParaCardapioPage() {
  return (
    <GuideArticle
      guide={guide}
      kicker="CARDÁPIO E DIVULGAÇÃO"
      title="QR Code para cardápio grátis: como fazer e onde usar no restaurante"
      lead="O QR Code é a ponte entre o mundo físico do restaurante (mesa, balcão, embalagem e panfleto) e o cardápio no celular do cliente. Feito do jeito certo, ele não custa nada e leva a pessoa direto ao pedido."
      quickAnswer={
        <>
          copie o link fixo do seu cardápio digital, gere o QR Code em um gerador gratuito (ou use o{' '}
          <a href="/cardapio-para-editar">editor de cardápio grátis</a>, que já coloca o QR Code na folha), imprima com pelo menos 2 cm de
          lado e teste em dois celulares antes de espalhar pela loja.
        </>
      }
      faq={FAQ}
      cta={{
        title: 'Tenha o link fixo para o seu QR Code',
        text: 'Crie o cardápio digital grátis no FOODDF: um link que não muda, com fotos, adicionais e pedido pronto no seu WhatsApp, sem comissão.',
        label: 'Criar meu cardápio digital',
        href: '/painel?cadastro=1',
      }}
    >
      <h2>1. Antes do QR Code: um link que não muda</h2>
      <p>
        O QR Code só guarda um endereço. Se o endereço mudar, todo cartaz e toda embalagem impressa ficam inúteis. Por isso, o primeiro
        passo é ter um <strong>link fixo do cardápio</strong>, em que você muda pratos e preços sem mudar o endereço.
      </p>
      <p>
        No FOODDF cada restaurante tem um link próprio, no formato <em>fooddf.com.br/restaurantes/nome-do-restaurante</em>. Você copia
        esse link no botão &ldquo;Compartilhar cardápio&rdquo; do painel e atualiza o cardápio quando quiser: o QR Code continua valendo.
      </p>

      <h2>2. Como gerar o QR Code de graça</h2>
      <ol>
        <li><strong>Copie o link do cardápio</strong> completo, começando com https://.</li>
        <li><strong>Cole em um gerador gratuito de QR Code</strong> e escolha o tipo &ldquo;URL&rdquo; ou &ldquo;Link&rdquo;.</li>
        <li><strong>Baixe em PNG ou SVG</strong> em alta resolução. Evite tirar print da tela.</li>
        <li><strong>Prefira QR Code estático.</strong> Alguns geradores criam um link intermediário que pode deixar de funcionar ou virar pago depois.</li>
        <li><strong>Teste em dois celulares diferentes</strong> antes de mandar para a gráfica.</li>
      </ol>
      <p>
        Vai imprimir o cardápio também? No <a href="/cardapio-para-editar">editor de cardápio para imprimir</a> você cola o link e o QR
        Code aparece no rodapé da folha, pronto para salvar em PDF.
      </p>

      <h2>3. Tamanho e posição certos</h2>
      <ul>
        <li><strong>Mesa e balcão:</strong> no mínimo 2 cm de lado, em um display na altura dos olhos de quem está sentado.</li>
        <li><strong>Cartaz e vitrine:</strong> de 5 a 10 cm, para ler de mais longe.</li>
        <li><strong>Contraste:</strong> QR Code escuro em fundo claro, com margem branca em volta. Não coloque sobre foto.</li>
        <li><strong>Frase de ação ao lado:</strong> &ldquo;Aponte a câmera, veja as fotos e peça pelo WhatsApp&rdquo; funciona melhor que só o código.</li>
      </ul>

      <h2>4. Onde colocar o QR Code para vender mais</h2>
      <ul>
        <li><strong>Dentro da embalagem do delivery:</strong> o cliente que pediu por aplicativo descobre que pode pedir direto na próxima vez, sem comissão para você.</li>
        <li><strong>Nas mesas:</strong> o cliente vê fotos e preços enquanto espera, e o garçom ganha tempo.</li>
        <li><strong>No balcão e no caixa:</strong> para quem quer pedir para viagem ou conhecer o delivery.</li>
        <li><strong>Em panfletos no bairro:</strong> com os pratos mais vendidos e o QR Code em destaque.</li>
      </ul>

      <h2>5. Erros que fazem o cliente desistir</h2>
      <ul>
        <li><strong>QR Code que abre um PDF pesado:</strong> demora a carregar no 4G e não deixa pedir. Prefira um cardápio digital leve.</li>
        <li><strong>Link sem pedido:</strong> o cliente vê o cardápio, mas precisa sair e procurar o WhatsApp. No FOODDF o pedido sai pronto do próprio cardápio.</li>
        <li><strong>Código pequeno, borrado ou dobrado:</strong> se não ler na primeira tentativa, a maioria desiste.</li>
      </ul>
      <p>
        Para montar o cardápio que vai por trás do QR Code, veja <a href="/guias/como-montar-cardapio-digital-gratis">como montar um cardápio digital grátis</a>.
      </p>
    </GuideArticle>
  );
}
