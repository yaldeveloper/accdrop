// Card-to-card payments: the card customers transfer to. Set in the environment, never in code:
//   CARD_NUMBER  16 digits (spaces or dashes are fine)   CARD_HOLDER  name on the card   CARD_BANK  bank name (optional)
// A number that is not 16 digits or fails the card checksum (Luhn) switches card payments off, so a typo never reaches
// a customer.

export type CardInfo = { number: string; holder: string; bank: string };

const luhn = (d: string) => {
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
};

let warned = false;
export function cardInfo(): CardInfo | null {
  const number = (process.env.CARD_NUMBER ?? "").replace(/[\s-]/g, "");
  if (!/^\d{16}$/.test(number) || !luhn(number)) {
    if (number && !warned) { warned = true; console.error("[card] CARD_NUMBER is not a valid 16-digit card number; card payments are off"); }
    return null;
  }
  return { number, holder: (process.env.CARD_HOLDER ?? "").trim(), bank: (process.env.CARD_BANK ?? "").trim() };
}
