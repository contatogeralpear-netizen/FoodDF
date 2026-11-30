import { getOrderReview, submitOrderReview, type MealRatingInput } from '@/lib/server/reviews';
import { checkOrigin, clientIp } from '@/lib/server/http';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const orderRef = url.searchParams.get('order')?.trim().toUpperCase();

  if (!orderRef) {
    return Response.json({ error: 'Informe a referência do pedido.' }, { status: 400 });
  }

  try {
    const data = await getOrderReview(orderRef);
    return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Erro ao consultar avaliação.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!checkOrigin(request)) {
    return Response.json({ error: 'Origem não permitida.' }, { status: 403 });
  }
  try {
    const body = await request.json();
    const { orderReference, rating, comment, customerName, phone, restaurantId, mealRatings } = body;

    if (!orderReference || !rating) {
      return Response.json(
        { error: 'Referência do pedido e nota de atendimento (1 a 5 estrelas) são obrigatórios.' },
        { status: 400 }
      );
    }

    const ip = clientIp(request);

    const result = await submitOrderReview({
      orderReference: String(orderReference),
      rating: Number(rating),
      comment: typeof comment === 'string' ? comment : undefined,
      customerName: typeof customerName === 'string' ? customerName : undefined,
      phone: typeof phone === 'string' ? phone : undefined,
      restaurantId: typeof restaurantId === 'string' ? restaurantId : undefined,
      mealRatings: Array.isArray(mealRatings) ? (mealRatings as MealRatingInput[]) : undefined,
      ip,
    });

    return Response.json(result, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao registrar avaliação.';
    const isConflict = message.includes('já foi avaliado');
    return Response.json({ error: message }, { status: isConflict ? 409 : 400 });
  }
}
