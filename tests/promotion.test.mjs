import test from 'node:test';
import assert from 'node:assert/strict';
import { isFreePromotionActive } from '../src/lib/promotion.ts';

test('o cadastro de restaurantes no FOODDF é gratuito sem data limite', () => {
  assert.equal(isFreePromotionActive(), true);
});
