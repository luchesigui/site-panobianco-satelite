"use client";

import type { CSSProperties } from "react";

import { useNatalWindow } from "@/hooks/useNatalWindow";

// Posições fixas (sem Math.random): leve, esparso e estável entre renders.
// `m: true` = também aparece no celular (menos da metade dos flocos).
const FLAKES = [
	{ x: 4, s: 5, d: 14, l: 0, m: true },
	{ x: 11, s: 4, d: 18, l: 6, m: false },
	{ x: 19, s: 6, d: 16, l: 3, m: false },
	{ x: 27, s: 4, d: 20, l: 9, m: true },
	{ x: 35, s: 5, d: 15, l: 12, m: false },
	{ x: 43, s: 4, d: 19, l: 2, m: false },
	{ x: 51, s: 6, d: 17, l: 8, m: true },
	{ x: 59, s: 4, d: 21, l: 5, m: false },
	{ x: 67, s: 5, d: 15, l: 11, m: false },
	{ x: 75, s: 4, d: 18, l: 1, m: true },
	{ x: 83, s: 6, d: 16, l: 7, m: false },
	{ x: 91, s: 5, d: 20, l: 4, m: true },
	{ x: 96, s: 4, d: 17, l: 10, m: false },
] as const;

/**
 * Neve decorativa só sobre a foto da fachada (fica dentro do bloco da imagem,
 * atrás do painel). Só na janela natalina (ver lib/natal.ts). Escondida com
 * prefers-reduced-motion.
 */
export default function NatalSnow() {
	const active = useNatalWindow();
	if (!active) return null;

	return (
		<div
			aria-hidden="true"
			className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden"
		>
			{FLAKES.map((f) => (
				<span
					key={f.x}
					className={`natal-flake absolute rounded-full bg-white ${f.m ? "" : "hidden sm:block"}`}
					style={
						{
							left: `${f.x}%`,
							width: f.s,
							height: f.s,
							animationDuration: `${f.d}s`,
							animationDelay: `-${f.l}s`,
						} as CSSProperties
					}
				/>
			))}
		</div>
	);
}
