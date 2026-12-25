import type { LogDay } from '../ui/ui';

const me = 'Speaker 1 (You)', S2 = 'SPEAKER 2', D = 'Dale';
const lo = (t: string, text: string, key = false) => ({ t, who: S2, text, lo: true, key });
const tag = (t: string, text: string) => ({ t, text: `[${text}]` });
const say = (t: string, who: string, text: string) => ({ t, who, text });

/**
 * What the base station heard before the glasses arrived. It is the only honest record of Lowell Pruss:
 * nobody had told him anything was listening. He does not mention Dale once in five weeks.
 */
const DAYS: [string, LogDay][] = [
  ['1209', { name: 'Tuesday, December 9', entries: [tag('4:10 PM', 'device on'), say('4:11 PM', me, 'Well, blink all you want.'), lo('4:26 PM', "What's that, now. Radio?"), tag('6:02 PM', 'water running'), lo('9:40 PM', 'Little green light. All right.')] }],
  ['1210', { name: 'Wednesday, December 10', entries: [tag('6:55 AM', 'kettle'), lo('7:20 AM', 'You sleep on your left. She did too.', true), tag('2:15 PM', 'switchboard key'), lo('2:16 PM', "That's it. Tip, then ring. Good girl.")] }],
  ['1211', { name: 'Thursday, December 11', entries: [say('10:04 AM', D, 'You in there? Hello? Right. Sorry. I brought a space heater.'), tag('10:30 AM', 'door closes'), lo('10:31 AM', "He's put on weight.")] }],
  ['1212', { name: 'Friday, December 12', entries: [lo('8:12 AM', "You're out of milk."), tag('8:40 AM', 'refrigerator door'), lo('8:41 AM', 'Told you.')] }],
  ['1213', { name: 'Saturday, December 13', entries: [tag('1:50 AM', 'footsteps'), tag('1:52 AM', 'refrigerator door'), tag('1:58 AM', 'footsteps'), tag('7:30 AM', 'kettle')] }],
  ['1214', { name: 'Sunday, December 14', entries: [lo('7:05 AM', "I said good morning. Nobody says it back. I don't take it personal."), lo('11:20 PM', 'Goodnight, Holly.')] }],
  ['1217', { name: 'Wednesday, December 17', entries: [tag('3:33 PM', 'plate breaking'), say('3:33 PM', me, 'Damn it.'), lo('3:34 PM', "Behind you. I was right behind you and you never... You can't hear a damn thing, can you."), lo('3:36 PM', "Oh, sweetheart. That's all right. That's just fine.", true)] }],
  ['1220', { name: 'Saturday, December 20', entries: [lo('7:15 PM', "I'm in the hall, Holly. I'm in the kitchen. I'm at the foot of your bed. See there? Not a flinch."), lo('9:02 PM', "Denise hummed when she did the books. You don't hum.", true)] }],
  ['1225', { name: 'Thursday, December 25', entries: [say('6:00 PM', me, 'Merry Christmas to the refrigerator.'), lo('6:00 PM', 'Merry Christmas.'), tag('11:14 PM', 'music, very quiet')] }],
  ['1229', { name: 'Monday, December 29', entries: [say('4:45 PM', D, "I'll look at those breakers for you. She always said the hall one ran hot."), lo('5:10 PM', "He's knocking on my wall again.", true)] }],
  ['0102', { name: 'Friday, January 2', entries: [lo('1:52 AM', "She'd have been all right if she'd just been quiet.", true), lo('1:53 AM', "That's all I ever asked of her.")] }],
  ['0104', { name: 'Sunday, January 4', entries: [lo('8:30 PM', "Nine days. That's a good long visit. Folks don't visit like that any more.", true)] }],
  ['0106', { name: 'Tuesday, January 6', entries: [lo('10:10 PM', 'I had four hundred pairs in reach of my hand. I could have rung anybody.'), lo('10:12 PM', "I've thought about that.")] }],
  ['0109', { name: 'Friday, January 9', entries: [tag('2:20 AM', 'footsteps'), lo('2:24 AM', 'You snore. Just a little. I would never tell.')] }],
  ['0111', { name: 'Sunday, January 11', entries: [lo('9:15 PM', "You're better company than she was. You don't holler.", true)] }],
  ['0115', { name: 'Thursday, January 15', entries: [tag('5:14 PM', 'cardboard'), say('5:22 PM', 'Sidenote', "Hi! I'm Sidenote. I put words to the world around you."), lo('5:23 PM', 'Now what have you got there.'), say('5:31 PM', 'Sidenote', 'Sounds show up where they come from.'), lo('5:32 PM', "Well. Isn't that clever.", true), lo('5:32 PM', "So you'll see me, then.", true), tag('5:33 PM', 'kettle boiling'), lo('5:48 PM', "I'll have to mind what I say.", true), lo('9:10 PM', 'Test. Test.', true)] }],
];
export const log = (from: string, to: string) => {
  const o = (k: string) => (k.startsWith('12') ? 0 : 1) * 10000 + +k;
  return DAYS.filter(([k]) => o(k) >= o(from) && o(k) <= o(to)).map(([, d]) => d);
};
