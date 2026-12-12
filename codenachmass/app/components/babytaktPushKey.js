// Öffentlicher Schlüssel für Mitteilungen (Web Push, VAPID). Darf öffentlich sein.
// Der passende private Schlüssel liegt nur bei Vercel (BABYTAKT_VAPID_PRIVATE).
export const VAPID_PUBLIC = process.env.NEXT_PUBLIC_BABYTAKT_VAPID_PUBLIC || "BH-Ige_tMYWWl601yL3CK2b3JSNl5PNNitvGOiC_tKc8v1pY-Zsro-OfZ6JibWmKqoJ5Zuz_RzfVoW1ScJKkM2A";
