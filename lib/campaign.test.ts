// Rodar: node --import tsx --test lib/campaign.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	CAMPAIGNS,
	getCampaignPhase,
	getMsUntilNextCampaignChange,
	MAX_TIMER_MS,
} from "./campaign";

// São Paulo é UTC-3 fixo (sem horário de verão desde 2019).
const sp = (iso: string) => new Date(`${iso}-03:00`);

describe("getCampaignPhase", () => {
	it("fica fora da campanha antes de 16/12/2026 00h", () => {
		assert.equal(getCampaignPhase(sp("2026-12-15T23:59:59.999")), null);
		assert.equal(getCampaignPhase(sp("2026-06-01T12:00:00")), null);
	});

	it("dezembro começa exatamente em 16/12/2026 00h", () => {
		assert.equal(getCampaignPhase(sp("2026-12-16T00:00:00.000")), "dezembro");
		assert.equal(getCampaignPhase(sp("2026-12-31T23:59:59.999")), "dezembro");
	});

	it("janeiro começa exatamente em 01/01/2027 00h", () => {
		assert.equal(getCampaignPhase(sp("2027-01-01T00:00:00.000")), "janeiro");
		assert.equal(getCampaignPhase(sp("2027-01-15T23:59:59.999")), "janeiro");
	});

	it("volta ao normal exatamente em 16/01/2027 00h", () => {
		assert.equal(getCampaignPhase(sp("2027-01-16T00:00:00.000")), null);
		assert.equal(getCampaignPhase(sp("2027-02-01T00:00:00")), null);
	});

	it("usa horário de São Paulo, não UTC", () => {
		// 16/12 02:59:59Z ainda é 15/12 23:59:59 em SP
		assert.equal(getCampaignPhase(new Date("2026-12-16T02:59:59.999Z")), null);
		assert.equal(
			getCampaignPhase(new Date("2026-12-16T03:00:00.000Z")),
			"dezembro",
		);
	});

	it("aceita timestamp numérico", () => {
		assert.equal(
			getCampaignPhase(sp("2026-12-20T10:00:00").getTime()),
			"dezembro",
		);
	});
});

describe("getMsUntilNextCampaignChange", () => {
	it("conta até o início antes da campanha", () => {
		assert.equal(
			getMsUntilNextCampaignChange(sp("2026-12-15T23:59:59.000")),
			1000,
		);
	});

	it("conta até a troca de fase em dezembro", () => {
		assert.equal(
			getMsUntilNextCampaignChange(sp("2026-12-31T23:59:59.999")),
			1,
		);
	});

	it("conta até o fim em janeiro", () => {
		assert.equal(
			getMsUntilNextCampaignChange(sp("2027-01-15T23:59:59.000")),
			1000,
		);
	});

	it("no instante exato da fronteira aponta para a próxima", () => {
		const ms = getMsUntilNextCampaignChange(sp("2027-01-01T00:00:00.000"));
		assert.equal(ms, 15 * 24 * 60 * 60 * 1000);
	});

	it("retorna null depois do fim", () => {
		assert.equal(getMsUntilNextCampaignChange(sp("2027-01-16T00:00:00")), null);
	});

	it("limita ao máximo seguro do setTimeout", () => {
		const ms = getMsUntilNextCampaignChange(sp("2026-01-01T00:00:00"));
		assert.equal(ms, MAX_TIMER_MS);
		assert.ok(MAX_TIMER_MS <= 2 ** 31 - 1);
	});
});

describe("conteúdo das fases", () => {
	const phases = ["dezembro", "janeiro"] as const;

	it("ambas as fases trazem a oferta Platinum Recorrente", () => {
		for (const p of phases) {
			const c = CAMPAIGNS[p];
			assert.match(c.offer.plan, /Platinum Recorrente/);
			assert.match(c.offer.enrollment, /R\$ 0/);
			assert.match(c.offer.guests, /5 amigos por mês/);
			assert.match(c.offer.network, /500 unidades/);
			assert.match(c.disclaimer, /Select e CT.*4 acessos/i);
		}
	});

	it("títulos conforme briefing", () => {
		assert.equal(CAMPAIGNS.dezembro.title, "Presente no treino,");
		assert.equal(CAMPAIGNS.dezembro.subtitle, "fechado com a turma.");
		assert.match(CAMPAIGNS.janeiro.title, /recomeço/i);
		assert.match(
			CAMPAIGNS.janeiro.title + CAMPAIGNS.janeiro.subtitle,
			/comunidade/i,
		);
	});

	it("só dezembro tem tema natalino", () => {
		assert.equal(CAMPAIGNS.dezembro.festive, true);
		assert.equal(CAMPAIGNS.janeiro.festive, false);
		assert.doesNotMatch(JSON.stringify(CAMPAIGNS.janeiro), /natal|natalin/i);
	});

	it("sem travessão nem amarelo, CTA secundário aponta ao Platinum", () => {
		for (const p of phases) {
			const c = CAMPAIGNS[p];
			assert.doesNotMatch(JSON.stringify(c), /[—–]/);
			assert.doesNotMatch(JSON.stringify(c), /yellow|amarel|#ff0|#fc0|#ffd/i);
			assert.equal(c.secondaryCta.href, "/planos#platinum");
			assert.equal(c.secondaryCta.label, "Conhecer o Platinum");
			assert.equal(c.primaryCtaLabel, "Agendar aula experimental grátis");
			assert.equal(c.image, "/images/fachada.webp");
		}
	});
});
