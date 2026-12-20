/**
 * Campanha sazonal Dezembro/Janeiro 2026-2027.
 *
 * Tudo é calculado a partir de um instante (Date/timestamp), sem cron e sem
 * ler o relógio no módulo: quem chama decide o "agora". Os limites são
 * instantes UTC fixos equivalentes a 00h em São Paulo (UTC-3, sem horário
 * de verão desde 2019).
 */

export type CampaignPhase = "dezembro" | "janeiro";

/** setTimeout estoura acima de 2^31 - 1 ms (~24,8 dias). */
export const MAX_TIMER_MS = 2 ** 31 - 1;

interface CampaignWindow {
	phase: CampaignPhase;
	/** Inclusivo. */
	start: number;
	/** Exclusivo. */
	end: number;
}

// 00h de São Paulo = 03h UTC.
const DEZEMBRO_START = Date.parse("2026-12-16T00:00:00-03:00");
const JANEIRO_START = Date.parse("2027-01-01T00:00:00-03:00");
const CAMPAIGN_END = Date.parse("2027-01-16T00:00:00-03:00");

const WINDOWS: readonly CampaignWindow[] = [
	{ phase: "dezembro", start: DEZEMBRO_START, end: JANEIRO_START },
	{ phase: "janeiro", start: JANEIRO_START, end: CAMPAIGN_END },
];

export interface CampaignContent {
	title: string;
	subtitle: string;
	description: string;
	/** Fitas e detalhes natalinos. */
	festive: boolean;
	image: string;
	imageAlt: string;
	offer: {
		plan: string;
		enrollment: string;
		guests: string;
		network: string;
	};
	disclaimer: string;
	primaryCtaLabel: string;
	secondaryCta: { label: string; href: string };
}

const SHARED = {
	offer: {
		plan: "Platinum Recorrente",
		enrollment: "Matrícula R$ 0",
		guests: "Até 5 amigos por mês",
		network: "Mais de 500 unidades",
	},
	disclaimer:
		"Acesso ilimitado exceto Select e CT. Até 4 acessos por mês a outras unidades CT.",
	primaryCtaLabel: "Agendar aula experimental grátis",
	secondaryCta: { label: "Conhecer o Platinum", href: "/planos#platinum" },
} as const;

export const CAMPAIGNS: Record<CampaignPhase, CampaignContent> = {
	dezembro: {
		title: "Presente no treino,",
		subtitle: "fechado com a turma.",
		description: "Convide quem você gosta para treinar com você.",
		festive: true,
		image: "/images/modalidades/treino-personalizado.webp",
		imageAlt: "Professor acompanhando aluno no treino na Panobianco",
		...SHARED,
	},
	janeiro: {
		title: "Janeiro, o recomeço",
		subtitle: "Comunidade que treina junto",
		description: "Volte no seu ritmo e traga os amigos para treinar com você.",
		festive: false,
		image: "/images/modalidades/musculacao.webp",
		imageAlt: "Aluna treinando musculação na Panobianco",
		...SHARED,
	},
};

function toMs(now: Date | number): number {
	return typeof now === "number" ? now : now.getTime();
}

/** Fase ativa no instante `now`, ou null fora da campanha. */
export function getCampaignPhase(now: Date | number): CampaignPhase | null {
	const t = toMs(now);
	return WINDOWS.find((w) => t >= w.start && t < w.end)?.phase ?? null;
}

/**
 * Milissegundos até a próxima troca (início, troca de fase ou fim), limitado
 * a MAX_TIMER_MS para uso direto em setTimeout. null se não há mais trocas.
 */
export function getMsUntilNextCampaignChange(
	now: Date | number,
): number | null {
	const t = toMs(now);
	const boundaries = [DEZEMBRO_START, JANEIRO_START, CAMPAIGN_END];
	const next = boundaries.find((b) => b > t);
	if (next === undefined) return null;
	return Math.min(next - t, MAX_TIMER_MS);
}
