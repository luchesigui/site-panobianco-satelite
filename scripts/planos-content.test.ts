import assert from "node:assert/strict";
import test from "node:test";

import {
	AVULSO_PLAN,
	ORANGE_PLAN,
	orderedRecurringPlans,
	PLANOS_FAQ,
	PLANOS_PLATINUM_ID,
	PLATINUM_PLAN,
} from "../components/planos/planos-content";

const allText = JSON.stringify({
	ORANGE_PLAN,
	PLATINUM_PLAN,
	AVULSO_PLAN,
	PLANOS_FAQ,
});

test("Platinum Recorrente vem primeiro e Orange Anual em segundo", () => {
	const [first, second] = orderedRecurringPlans;
	assert.equal(first.key, "platinum");
	assert.equal(second.key, "orange");
	assert.equal(PLANOS_PLATINUM_ID, "platinum");
});

test("Platinum não tem fidelidade e Orange tem 12 meses", () => {
	assert.ok(PLATINUM_PLAN.terms.includes("Sem fidelidade"));
	assert.ok(!PLATINUM_PLAN.terms.some((t) => /fidelidade de/i.test(t)));
	assert.ok(ORANGE_PLAN.terms.includes("Fidelidade de 12 meses"));
});

test("regras de acesso: Select e CT fora do ilimitado, 4 acessos a outras CT", () => {
	const platinum = PLATINUM_PLAN.benefits.join("|");
	assert.match(
		platinum,
		/ilimitado a todas unidades Panobianco \(Exceto unidades Select e CT\)/,
	);
	assert.match(platinum, /Até 4 acessos mensais a outras unidades CT/);
	const faq = PLANOS_FAQ.map((f) => f.answer).join("|");
	assert.match(faq, /Select e CT/);
	assert.match(faq, /4 acessos mensais/);
	assert.doesNotMatch(faq, /acesso livre a todas as unidades da rede/i);
});

test("convidados aparecem em Orange e Platinum, sem exclusividade", () => {
	for (const plan of [ORANGE_PLAN, PLATINUM_PLAN]) {
		assert.ok(plan.benefits.includes("Até 5 convidados por mês"));
	}
});

test("preços recorrentes reajustados e avulso preservado", () => {
	assert.equal(PLATINUM_PLAN.price, "R$ 154,90");
	assert.equal(ORANGE_PLAN.price, "R$ 134,90");
	assert.equal(AVULSO_PLAN.price, "R$ 159,90");
});

test("sem travessão, sem amarelo e sem conteúdo sazonal", () => {
	assert.doesNotMatch(allText, /[—–]/);
	assert.doesNotMatch(allText, /amarel|yellow|#ffd|#ff0/i);
	assert.doesNotMatch(
		allText,
		/natal|ano novo|dezembro|janeiro|black friday|verão/i,
	);
});
