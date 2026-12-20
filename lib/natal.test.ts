// Rodar: node --import tsx --test lib/natal.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	getMsUntilNextNatalChange,
	isNatalWindow,
	NATAL_MAX_TIMER_MS,
} from "./natal";

const sp = (iso: string) => new Date(`${iso}-03:00`);

describe("isNatalWindow", () => {
	it("fica desligada até 19/12 23:59:59.999", () => {
		assert.equal(isNatalWindow(sp("2026-12-19T23:59:59.999")), false);
	});
	it("liga exatamente em 20/12 00h", () => {
		assert.equal(isNatalWindow(sp("2026-12-20T00:00:00.000")), true);
		assert.equal(isNatalWindow(sp("2026-12-25T23:59:59.999")), true);
	});
	it("desliga exatamente em 26/12 00h (exclusivo)", () => {
		assert.equal(isNatalWindow(sp("2026-12-26T00:00:00.000")), false);
		assert.equal(isNatalWindow(sp("2027-01-05T12:00:00")), false);
	});
	it("usa horário de São Paulo, não UTC", () => {
		assert.equal(isNatalWindow(new Date("2026-12-20T02:59:59.999Z")), false);
		assert.equal(isNatalWindow(new Date("2026-12-20T03:00:00.000Z")), true);
		assert.equal(isNatalWindow(new Date("2026-12-26T02:59:59.999Z")), true);
		assert.equal(isNatalWindow(new Date("2026-12-26T03:00:00.000Z")), false);
	});
	it("aceita timestamp numérico", () => {
		assert.equal(isNatalWindow(sp("2026-12-22T10:00:00").getTime()), true);
	});
});

describe("getMsUntilNextNatalChange", () => {
	it("conta até o início", () => {
		assert.equal(
			getMsUntilNextNatalChange(sp("2026-12-19T23:59:59.000")),
			1000,
		);
	});
	it("dentro da janela conta até o fim", () => {
		assert.equal(
			getMsUntilNextNatalChange(sp("2026-12-25T23:59:59.000")),
			1000,
		);
	});
	it("em cada limite aponta para o próximo", () => {
		assert.equal(
			getMsUntilNextNatalChange(sp("2026-12-20T00:00:00.000")),
			6 * 24 * 3600 * 1000,
		);
		assert.equal(
			getMsUntilNextNatalChange(sp("2026-12-26T00:00:00.000")),
			null,
		);
	});
	it("limita ao máximo do setTimeout", () => {
		assert.equal(
			getMsUntilNextNatalChange(sp("2026-01-01T00:00:00")),
			NATAL_MAX_TIMER_MS,
		);
	});
});
