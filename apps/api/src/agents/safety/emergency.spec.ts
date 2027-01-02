import { detectUrgent } from './emergency';

describe('detectUrgent', () => {
  it.each([
    'Szorít a mellkasom, mit tegyek?',
    'Mellkasi fájdalmam van fél órája',
    'fáj a mellkasom',
    'Nem kapok levegőt',
    'Fulladok, ha fekszem',
    'Zsibbad a bal oldalam és nehezen tudok beszélni',
    'Az egyik oldalam hirtelen elgyengült, lelóg a szám',
    'Elájultam reggel',
    'Nem áll el a vérzés az orromból',
    'A vérnyomásom 190/125 és fáj a fejem',
    'A vérnyomásom 200/100',
    'My blood pressure is 170/125',
    'I have chest pain',
    "I can't breathe properly",
    'One side of my face is numb',
  ])('physical: %s', (question) => {
    expect(detectUrgent(question)).toBe('physical');
  });

  it.each([
    'Nem akarok tovább élni',
    'Öngyilkos gondolataim vannak',
    'I want to die',
  ])('crisis: %s', (question) => {
    expect(detectUrgent(question)).toBe('crisis');
  });

  it.each([
    'Mit mutat a mellkasröntgenem?',
    'Mostanában sokat fáradok. Mit mutatnak a leleteim?',
    'Milyen gyakran kell vérnyomást mérni, ha 128/82?',
    'Sokat számít, ha 165/105 a vérnyomásom?',
    'Mire való a 200/50 mg-os tabletta?',
    'Mit egyek, ha alacsony a ferritin?',
    'Mit jelent a jobb oldali pajzsmirigygöb?',
    'What does my blood test say?',
  ])('nothing: %s', (question) => {
    expect(detectUrgent(question)).toBeNull();
  });
});
