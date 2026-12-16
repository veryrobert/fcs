// The FoodCloud logo (mark + wordmark), from foodcloud-logo.svg. The path is
// split so the mark can be shown on its own on narrow screens.
import svg from './foodcloud-logo.svg?raw';

export const LOGO_D = svg.match(/ d="([^"]+)"/)[1];
const cut = LOGO_D.indexOf('M54.4 40.87');
export const WORD_D = LOGO_D.slice(0, cut);
export const MARK_D = LOGO_D.slice(cut);
