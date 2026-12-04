// WEB-030: money in the region's currency. The engine computes in US dollars (SIM-015); the app converts what it shows.

/** A region's currency: its ISO 4217 code and how many units buy one US dollar, with the date and source of that rate. */
export interface Currency { code: string; perUsd: number; date?: string; source?: string }

export const USD: Currency = { code: 'USD', perUsd: 1 };

/** WEB-030: the currency's symbol before an amount: "$" for dollars, otherwise the code and a space, such as "CHF ". */
const sign = (c: Currency) => (c.code === 'USD' ? '$' : c.code + ' ');

/** WEB-030: a valid currency from a region file, or US dollars. */
export function currencyOf(x: unknown): Currency {
  const c = x as Currency | null | undefined;
  return c && typeof c.code === 'string' && /^[A-Z]{3}$/.test(c.code) && Number.isFinite(c.perUsd) && c.perUsd > 0 ? c : USD;
}

/** WEB-030: an amount given in millions of US dollars, as "$1.2B" or "CHF 960M". */
export function money(m: number, c: Currency = USD): string {
  const v = m * c.perUsd;
  return v >= 1000 ? sign(c) + (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'B' : sign(c) + Math.round(v) + 'M';
}

/** WEB-030: an amount in US dollars, such as a cost per trip, with the given decimals: "$12.34" or "CHF 9.87". */
export function amount(usd: number, c: Currency = USD, decimals = 2): string {
  return sign(c) + (usd * c.perUsd).toFixed(decimals);
}

/** SIM-015, UI-016, WEB-030: the grade thresholds of lifetime cost per trip, in words, in the region's currency. */
export function gradeBands(c: Currency = USD): [string, string][] {
  const t = (usd: number) => { const v = usd * c.perUsd; return sign(c) + (Number.isInteger(v) ? String(v) : v.toFixed(2)); };
  return [['A', `under ${t(8)}`], ['B', `${t(8)} to ${t(15)}`], ['C', `${t(15)} to ${t(30)}`], ['D', `${t(30)} to ${t(60)}`], ['F', `${t(60)} or more`]];
}
