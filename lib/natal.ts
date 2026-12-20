/**
 * Microdecoração natalina (touca no logo + neve na fachada).
 *
 * Janela: 20/12/2026 00h até 26/12/2026 00h (exclusivo), horário de São Paulo
 * (UTC-3 fixo, sem horário de verão desde 2019). Puro: quem chama decide o
 * "agora". Para desfazer, remova este módulo, o hook e os dois usos.
 */

/** setTimeout estoura acima de 2^31 - 1 ms (~24,8 dias). */
export const NATAL_MAX_TIMER_MS = 2 ** 31 - 1;

export const NATAL_START = Date.parse("2026-12-20T00:00:00-03:00");
export const NATAL_END = Date.parse("2026-12-26T00:00:00-03:00");

function toMs(now: Date | number): number {
	return typeof now === "number" ? now : now.getTime();
}

/** true em [20/12/2026 00h, 26/12/2026 00h) de São Paulo. */
export function isNatalWindow(now: Date | number): boolean {
	const t = toMs(now);
	return t >= NATAL_START && t < NATAL_END;
}

/**
 * Milissegundos até o próximo limite (início ou fim), limitado a
 * NATAL_MAX_TIMER_MS. null depois do fim.
 */
export function getMsUntilNextNatalChange(now: Date | number): number | null {
	const t = toMs(now);
	const next = [NATAL_START, NATAL_END].find((b) => b > t);
	if (next === undefined) return null;
	return Math.min(next - t, NATAL_MAX_TIMER_MS);
}
