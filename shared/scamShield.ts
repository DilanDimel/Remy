// Scam shield for Community chat (Dec 12, combined proposal §4.3, feature "chat"). Fake recruiters and fake alumni ask
// for money, codes or private details, or try to move the talk to Telegram or WhatsApp; job-scam losses passed $220M in
// half of 2024 (FTC). Every chat message goes through shieldOf() on the server before it's stored, and the composer runs
// the same check while the student types. "stop": the other person sees it hidden behind a warning and owners get a
// report. "warn": shown with a warning line. Rules, not AI: same answer every time, and it works with no AI budget.
export type ShieldLevel = "ok" | "warn" | "stop";
export interface ShieldFlag { id: string; level: Exclude<ShieldLevel, "ok">; say: string }
export interface Shield { level: ShieldLevel; flags: ShieldFlag[] }

const RULES: { id: string; level: "warn" | "stop"; re: RegExp; say: string }[] = [
  { id: "code", level: "stop", re: /\b(verification|security|sign[- ]?in|login|one[- ]time|6[- ]digit|2fa|auth(entication)?)\s+(code|pin)\b|\bcode (we|i) (just )?(sent|texted)\b|\bsend (me )?(the|your) code\b/i,
    say: "It asks for a code. Nobody needs a code you were sent: that's how accounts get stolen." },
  { id: "secret", level: "stop", re: /\b(ssn|social security( number)?|bank (account|login|details|info)|routing (number|no)|account number|password|passcode|pin number|credit card|debit card|card number|cvv|mother'?s maiden)\b/i,
    say: "It asks for private details (bank, Social Security number, password or card). An employer collects those only through official HR forms after an offer." },
  { id: "pay", level: "stop", re: /\b(gift ?cards?|itunes card|steam card|google play card|bitcoin|btc|crypto(currency)?|usdt|ethereum|wire (the )?(money|funds)|western union|moneygram|zelle|venmo|cash ?app|paypal (me|it))\b|\b(pay|send|transfer)\b.{0,40}\b(fee|deposit|\$\s?\d)/i,
    say: "It talks about sending money, gift cards or crypto. Real jobs and real alumni never ask you to pay." },
  { id: "check", level: "stop", re: /\b(deposit|cash) (this|the|a) (check|cheque)\b|\b(check|cheque)\b.{0,60}\b(send|return|wire) (back|the (rest|difference|balance))\b|\b(buy|purchase|order) (your |the )?(equipment|laptop|supplies)\b.{0,60}\b(reimburs|check|refund)/i,
    say: "It's the fake-check pattern: deposit a check, buy equipment or send the rest back. The check bounces and the money you sent is gone." },
  { id: "offapp", level: "warn", re: /\b(telegram|whats ?app|signal app|wechat|kik|google chat|hangouts|text me|dm me on|message me on|add me on)\b/i,
    say: "It moves you to another app. Scammers do that to leave Remy's protections; keep it here until you've checked who they are." },
  { id: "phone", level: "warn", re: /(\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/,
    say: "It has a phone number. Look the person up on their company's own website before you call or text it." },
  { id: "short", level: "warn", re: /\b(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|rb\.gy|cutt\.ly|shorturl\.at|t\.me|wa\.me)\/\S+/i,
    say: "It has a shortened link that hides where it goes. Don't sign in or download anything from it." },
  { id: "rawlink", level: "warn", re: /\bhttps?:\/\/(\d{1,3}\.){3}\d{1,3}\b|\bhttps?:\/\/[^\s/]*@|\bhttp:\/\//i,
    say: "It has a link that isn't a normal secure web address. Don't open it." },
  { id: "toogood", level: "warn", re: /\b(no interview( needed| required)?|hired (on the spot|immediately|today)|guaranteed (job|offer|income)|\$\s?\d{3,}\s*(\/|per|a)\s*(hour|hr|day))\b/i,
    say: "It promises too much (hired with no interview, guaranteed money, very high pay for little work). That's a common scam opener." },
];

/** Every warning in a message, strongest first. */
export function shieldOf(text: string): Shield {
  const flags: ShieldFlag[] = RULES.filter((r) => r.re.test(text)).map(({ id, level, say }) => ({ id, level, say }));
  flags.sort((a, b) => (a.level === b.level ? 0 : a.level === "stop" ? -1 : 1));
  return { level: flags[0]?.level ?? "ok", flags };
}

// A first message (a request) is text only: no links, emails or phone numbers until the other person has replied.
const LINKY = /\bhttps?:\/\/|\bwww\.|\b[a-z0-9-]+\.(com|org|net|io|co|me|ly|gg|app|xyz|info|biz)\b|[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const PHONE = /(\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/;
export const requestProblem = (text: string): string =>
  LINKY.test(text) ? "First messages are text only: no links or email addresses until they reply."
    : PHONE.test(text) ? "First messages are text only: no phone numbers until they reply." : "";

/** The topic a chat start is recorded under in alumni_asks (it uses one of the alum's asks); chats show in Messages instead. */
export const CHAT_TOPIC = "Message on Remy";
export const CHAT = { max: 1000, perDay: 40, newPerDay: 5 } as const;
export const REPORT_WHY = ["Asked for money, a code or private details", "Pretending to be someone else", "Harassment or something unsafe", "Spam", "Something else"] as const;
