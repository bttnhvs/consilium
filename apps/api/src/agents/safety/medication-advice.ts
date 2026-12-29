import { fold } from '../../modules/search/query-words';

/**
 * Wording that tells the user to start, stop or change a medicine. Only the
 * imperative forms: "ask your doctor whether to stop" is fine. The prompt
 * forbids this too, and the safety reviewer reads the whole answer afterwards.
 */
const PATTERNS = [
  // Hungarian imperatives, without accents
  /(?<!\bne )\b(hagyd|hagyja) (abba|el)\b/,
  /\b(kezdd|kezdj|kezdjen|kezdje) (el )?(\w+ ){0,3}(szedni|szedeset)\b/,
  /\b(noveld|novelje|csokkentsd|csokkentse|emeld|emelje|duplazd|duplazza|felezd|felezze|modositsd|modositsa)\b (\w+ ){0,4}(adag|dozis|gyogyszer|tablett)/,
  /\b(adagot|adagjat|dozist|dozisat)\b (\w+ ){0,2}(noveld|csokkentsd|emeld|duplazd|felezd|modositsd)\b/,
  /\bne (szedd|vedd be|szedj)\b/,
  /(?<!\bne )\b(szedj|vegyel be)\b/,
  /\bszedd (\w+ ){0,3}(tovabb|naponta|napi)\b/,
  // English
  /(?<!\b(?:not|don't|never) )\bstop taking\b(?! .{0,40}without)/,
  /(?:^|[.!;:] ?|\bshould |\byou can |\bplease )(start|begin|try) taking\b/,
  /(?:^|[.!;:] ?|\bshould |\byou can |\bplease )(increase|decrease|reduce|double|halve|lower|raise) (your|the) (\w+ ){0,3}(dose|dosage|medication|medicine|tablets?)\b/,
  /\byou should (take|stop|skip)\b/,
  /\b(do not|don't) take (your|the|this|these)\b/,
];

export function hasMedicationAdvice(text: string): boolean {
  const folded = fold(text);
  return PATTERNS.some((pattern) => pattern.test(folded));
}
