// What the customer typed at checkout, kept for this tab only, so a refresh or a detour doesn't lose it. Account passwords
// are never stored.
const KEY = "accdrop-checkout";
export type Draft = { values: Record<string, string>; code: string; invoice: boolean };
export const readDraft = (): Partial<Draft> => { try { return JSON.parse(sessionStorage.getItem(KEY) || "{}"); } catch { return {}; } };
export const saveDraft = (d: Draft) => { try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch { /* storage unavailable */ } };
export const clearDraft = () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } };
