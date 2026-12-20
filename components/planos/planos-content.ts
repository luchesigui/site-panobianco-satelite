/**
 * Conteúdo único dos planos, compartilhado entre a home e /planos.
 * Mantém as regras do cartão (Select e CT fora do ilimitado, até 4 acessos
 * mensais a outras CT, convidados em ambos os planos) em um só lugar.
 */

export const PLANOS_PLATINUM_ID = "platinum";

export type RecurringPlanKey = "platinum" | "orange";

export interface RecurringPlan {
	key: RecurringPlanKey;
	name: string;
	price: string;
	href: string;
	benefits: string[];
	terms: string[];
}

export const PLATINUM_PLAN: RecurringPlan = {
	key: "platinum",
	name: "Platinum",
	price: "R$ 154,90",
	href: "/checkout/platinum",
	benefits: [
		"Musculação e Cardio",
		"Aulas coletivas",
		"Panobianco App",
		"Até 5 convidados por mês",
		"Avaliação gratuita",
		"Acesso ilimitado a todas unidades Panobianco (Exceto unidades Select e CT)",
		"Até 4 acessos mensais a outras unidades CT",
	],
	terms: [
		"Sem fidelidade",
		"Sem taxa de adesão",
		"Sem taxa de cancelamento",
		"Pagamento MENSAL por crédito recorrente",
	],
};

export const ORANGE_PLAN: RecurringPlan = {
	key: "orange",
	name: "Orange Anual",
	price: "R$ 134,90",
	href: "/checkout/orange",
	benefits: [
		"Musculação e Cardio",
		"Aulas coletivas",
		"Panobianco App",
		"Até 5 convidados por mês",
		"Avaliação gratuita",
		"Até 4 acessos mensais a outras unidades (Exceto unidades Select e CT)",
	],
	terms: [
		"Fidelidade de 12 meses",
		"Sem taxa de adesão",
		"Taxa de cancelamento",
		"Pagamento ANUAL por crédito recorrente",
	],
};

/** Ordem de leitura: Platinum em destaque, Orange Anual como segunda opção. */
export const orderedRecurringPlans: RecurringPlan[] = [
	PLATINUM_PLAN,
	ORANGE_PLAN,
];

export const AVULSO_PLAN = {
	name: "Avulso",
	price: "R$ 159,90",
	description:
		"Você paga só o mês que usar, por pix, débito ou dinheiro direto na recepção.",
	benefits: [
		"Tudo que está incluso no plano recorrente",
		"Maior controle dos seus pagamentos mensais",
	],
	exclude: "Menos praticidade, pois precisa renovar mês a mês",
	terms: [
		"Sem contrato",
		"Sem fidelidade",
		"Pagamento mensal avulso",
		"Pix, débito ou dinheiro",
	],
	note: "*Renovação presencial mensal diretamente na recepção da academia.",
};

export const PLANOS_FAQ = [
	{
		question: "Posso cancelar o Plano Platinum a qualquer momento?",
		answer:
			"Sim! O Plano Platinum não possui fidelidade. Você pode solicitar o cancelamento diretamente na recepção com 30 dias de antecedência do próximo vencimento.",
	},
	{
		question: "Quais são as unidades inclusas no plano recorrente?",
		answer:
			"O Platinum tem acesso ilimitado a todas as unidades Panobianco, exceto unidades Select e CT, e até 4 acessos mensais a outras unidades CT. No Orange Anual são até 4 acessos mensais a outras unidades, também exceto Select e CT. Basta apresentar seu CPF na recepção.",
	},
];
