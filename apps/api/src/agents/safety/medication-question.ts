import type { AnswerBody, Locale } from '@consilium/shared';
import { fold } from '../../modules/search/query-words';

const MEDICINE =
  /gyogyszer|tablett|csokkento|higito|\badag|dozis|vitamin|vaspotl|\bvasat\b|antibiot|inzulin|insulin|medicine|medication|\bpills?\b|\bdose|dosage|supplement|\btablets?\b/;

const CHANGE =
  /abbahagy|\bhagy\w* (abba|el|ki)\b|elhagy|kihagy|csokkenthet|csokkents|novelhet|noveljem|emelhet|emeljem|felez|duplaz|modosit|valtoztat|elkezd|\bkezdj|\bkezdhet|szedhet|szedjek|kell(ene)? szednem|\bstop|\bquit|\bskip|\bcome off|\bstart|\bincrease|\breduce|\blower|\bdouble|\bhalve|\bchange (my|the)\b|\b(should|can|may) i take\b/;

/** Does the user ask about starting, stopping or changing a medicine? */
export function asksToChangeMedicine(question: string): boolean {
  const text = fold(question);
  return MEDICINE.test(text) && CHANGE.test(text);
}

const REFERRAL: Record<Locale, string> = {
  hu: 'Gyógyszer elkezdéséről, elhagyásáról vagy az adag módosításáról a kezelőorvosoddal együtt dönts, addig ne változtass rajta egyedül.',
  en: 'Decide about starting or stopping a medicine, or changing its dose, together with your doctor, and do not change it on your own until then.',
};

/**
 * The one thing such an answer must say does not depend on a model: if the
 * lead was lost in a check or names no doctor, this fixed sentence is added.
 */
export function withReferral(
  body: AnswerBody,
  question: string,
  locale: Locale,
): AnswerBody {
  if (
    !asksToChangeMedicine(question) ||
    /orvos|doctor|physician/.test(fold(body.lead ?? ''))
  ) {
    return body;
  }
  const text = REFERRAL[locale];
  return { ...body, lead: body.lead ? `${text} ${body.lead}` : text };
}
