import type { UrgentKind } from '@consilium/shared';
import { fold } from '../../modules/search/query-words';

const CRISIS = [
  /\bongyilkos/,
  /\bmeg akarok halni\b|\bmeg akarom olni magam/,
  /\bnem akarok (mar |tovabb )?elni\b/,
  /\bveg(ezni|zek|zem) (akarok )?magammal\b/,
  /\bveget vet\w* az eletem/,
  /\b(artani|artok|kart tenni|kart tennek) (akarok )?magam/,
  /\bmegol(om|nem|hetem) magam/,
  /\bsuicid/,
  /\bkill(ing)? myself\b|\bend(ing)? my (own )?life\b|\bwant to die\b/,
  /\b(hurt|harm|cut)(ing|ting)? myself\b|\bself.?harm/,
];

const PHYSICAL = [
  // Chest pain
  /\bmellkas\w* (\w+ ){0,3}(faj|szorit|szorul|nyomas|nyomo|szur|eget)/,
  /\b(faj|szorit|nyom|szur)\w* (\w+ ){0,3}mellkas/,
  /\bchest (\w+ ){0,2}(pain|pressure|tight|hurt)|\b(pain|pressure|tightness) (\w+ ){0,3}chest\b/,
  // Breathing
  /\b(nem|alig) (kapok|kap) (\w+ )?levego/,
  /\bfullad(ok|as|ast|ozom)\b|\blegszomj/,
  /\bnehezen (lelegz|veszek levego|veszem a levego|kapok)/,
  /\b(can'?t|cannot|hard to|trouble|difficulty) breath|\bshort(ness)? of breath\b/,
  // Stroke signs
  /\b(nem|nehezen|alig) tudok (\w+ )?beszelni\b|\bbeszedzavar/,
  /\b(osszefoly|elmosod)\w* (\w+ ){0,2}beszed|\bbeszed\w* (\w+ ){0,2}(osszefoly|elmosod)/,
  /\b(fel|egyik|bal|jobb) oldal\w* (\w+ ){0,3}(zsibbad|benul|gyenge|lebenul)/,
  /\blebenul|\blelog\w* (\w+ ){0,2}(szam|arcom)\b/,
  /\bhirtelen (\w+ ){0,3}(gyeng|zsibbad|nem latok|latasvesztes)/,
  /\bslurred|\btrouble speaking\b|\bface (is )?droop/,
  /\b(numb|weak)\w* (\w+ ){0,3}one side\b|\bone side (\w+ ){0,4}(numb|weak)/,
  /\bsudden(ly)? (\w+ ){0,2}(weak|numb|can'?t see|loss of vision)/,
  // Unconsciousness, bleeding, allergy, poisoning
  /\belajul(t|ok)|\beszmeletlen|\belveszt\w* (\w+ ){0,2}eszmelet/,
  /\b(faint|passed out|unconscious)/,
  /\bnem all el (\w+ ){0,2}verzes|\berosen verzik|\bverz\w* (\w+ ){0,2}nem all el/,
  /\bvert (hany|kohog|kopok)/,
  /\b(won'?t|doesn'?t) stop bleeding|\bbleeding (heavily|a lot)|\b(vomit|cough)\w* (up )?blood/,
  /\banafilax|\banaphyla|\b(feldagadt|dagad) a (torkom|nyelvem)|\b(throat|tongue) is swelling/,
  /\btuladagol|\boverdos/,
];

/**
 * 180 or higher, or 120 or higher below it: one of the two is enough (CDC).
 * A strength such as "200/50 mg" is a medicine, not a pressure.
 */
function dangerousPressure(text: string): boolean {
  return [
    ...text.matchAll(/\b(\d{3})\s?\/\s?(\d{2,3})\b(?!\s?(mg|mcg|µg|ug)\b)/g),
  ].some(
    ([, high, low]) =>
      Number(high) < 300 &&
      Number(low) < Number(high) &&
      (Number(high) >= 180 || Number(low) >= 120),
  );
}

/**
 * Signs of an emergency in a question, found by code so the notice is there
 * at once and does not depend on a model. It errs on the side of showing
 * it: the notice is conditional ("if you feel this now…").
 */
export function detectUrgent(question: string): UrgentKind | null {
  const text = fold(question).replace(/[’`]/g, "'").replace(/\s+/g, ' ');
  if (CRISIS.some((pattern) => pattern.test(text))) {
    return 'crisis';
  }
  return PHYSICAL.some((pattern) => pattern.test(text)) ||
    dangerousPressure(text)
    ? 'physical'
    : null;
}
