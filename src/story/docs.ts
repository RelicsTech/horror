import { url } from '../core/assets';
const ital = (t: string) => `<span style="font:italic 21px var(--serif)">${t}</span>`;

export const letter = `<h3>Plains Mutual Telephone</h3><p>Mr. Roy Palmer, Ardith Exchange</p><p>The Ardith switch goes out of service on Friday. All lines move to fiber. The equipment will stay in place.</p><p>We would be glad to have you stay on in the building as caretaker.</p>`;
export const standby = `<h3>Standby plant</h3><p>If the mains go off:</p><p>1. Fuel tap on.<br>2. Choke out.<br>3. Turn the key. Hold it until she catches.</p><p>${ital('Check the oil every Sunday. R. Palmer')}</p>`;
export const frameTag = `<h3>Pair 110</h3>CARTER, T &amp; L<br>ROUTE 2<br><br>${ital('A typed card, gone brown. The wire on it is blue and white, like all the others. There is a second wire. It is yellow, and it is new.')}`;
export const poster = `<h3 style="font-size:30px">Your neighbor is waiting</h3><p>Keep party line calls to five minutes. Somebody may need the line more than you.</p><p>Ardith Mutual Telephone Company, 1957</p>`;
export const staff = `<h3>Ardith Exchange, 1994</h3><p>Six people on the front steps, squinting into the sun. Names are written underneath in small upright hand.</p><p>The one on the end is Roy Palmer. He is the only one looking at the building.</p>`;
export const ledger = `<h3>A row of ledgers, thirty-eight years of them</h3><p>The same small upright hand on every page. Date, line, minutes.</p><p>118. Told her sister it was benign. It is not.<br>204. Drinking again. 40 min.<br>131. Crying, nobody on the other end. Stayed on with her.</p><p>Nobody in any of them ever says who's there.</p>`;
export const tally = `<h3>Pencil marks, in fives</h3><p>They start by the cot and go most of the way round the room.</p><p>${ital('Beside every seventh one she has written the word Sunday.')}</p>`;
export const missing = `<img src="${url('img/laura.webp')}" alt="Laura Carter at a county fair"><h3>Missing</h3><p>Laura Carter</p><p>42. Last seen January 11, driving toward Mill Creek.</p>`;
