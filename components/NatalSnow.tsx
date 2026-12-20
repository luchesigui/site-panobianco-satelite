"use client";

import type { CSSProperties } from "react";

import { useNatalWindow } from "@/hooks/useNatalWindow";

type Flake = {
	id: number;
	x: number;
	s: number;
	d: number;
	l: number;
	sw: number;
	o: number;
	crystal: boolean;
	m: boolean;
};

// Gerador determinístico (sem Math.random): mesmo resultado no servidor e no
// cliente, e nenhum loop JS por frame. A animação é só CSS.
function buildFlakes(count: number): Flake[] {
	let seed = 20261220;
	const rnd = () => {
		seed = (seed * 1664525 + 1013904223) % 4294967296;
		return seed / 4294967296;
	};
	return Array.from({ length: count }, (_, i) => {
		const crystal = i % 6 === 2;
		const s = crystal ? 8 + Math.round(rnd() * 4) : 3 + Math.round(rnd() * 6);
		const d = 9 + rnd() * 11;
		return {
			id: i,
			x: ((i + rnd() * 0.9) / count) * 100,
			s,
			d,
			l: rnd() * d,
			sw: (rnd() < 0.5 ? -1 : 1) * (12 + rnd() * 34),
			o: 0.72 + rnd() * 0.28,
			crystal,
			m: i % 2 === 0,
		};
	});
}

const FLAKES = buildFlakes(54);

/**
 * Neve decorativa em camada fixa sobre o viewport inteiro (todas as páginas,
 * mesmo após rolar). Não captura cliques. Só na janela natalina
 * (lib/natal.ts); escondida com prefers-reduced-motion.
 */
export default function NatalSnow() {
	const active = useNatalWindow();
	if (!active) return null;

	return (
		<div
			aria-hidden="true"
			className="pointer-events-none fixed inset-0 z-[2147483000] overflow-hidden motion-reduce:hidden"
		>
			{FLAKES.map((f) => {
				const style = {
					left: `${f.x}%`,
					width: f.s,
					height: f.s,
					opacity: f.o,
					animationDuration: `${f.d}s`,
					animationDelay: `-${f.l}s`,
					"--natal-sway": `${f.sw}px`,
				} as CSSProperties;
				const cls = `natal-flake absolute ${f.m ? "" : "hidden sm:block"}`;
				return f.crystal ? (
					<svg
						key={f.id}
						aria-hidden="true"
						viewBox="-6 -6 12 12"
						focusable="false"
						className={`${cls} natal-crystal`}
						style={style}
					>
						<g stroke="#fff" strokeWidth="1.2" strokeLinecap="round">
							<path d="M0 -5.5V5.5M-4.8 -2.75L4.8 2.75M-4.8 2.75L4.8 -2.75" />
							<path
								d="M-1.4 -4L0 -2.6L1.4 -4M-1.4 4L0 2.6L1.4 4"
								strokeWidth="0.8"
								fill="none"
							/>
						</g>
					</svg>
				) : (
					<span
						key={f.id}
						className={`${cls} rounded-full bg-white`}
						style={style}
					/>
				);
			})}
		</div>
	);
}
