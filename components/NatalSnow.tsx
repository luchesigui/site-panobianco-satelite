"use client";

import { type CSSProperties, useEffect, useRef } from "react";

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
		};
	});
}

const FLAKES = buildFlakes(54);

// A partir desta rolagem ficam só 8 flocos, distribuídos de forma uniforme.
const SCROLL_REDUCE_PX = 900;
const KEPT_FLAKES = new Set([1, 8, 15, 22, 29, 36, 43, 50]);
const DESKTOP_QUERY =
	"(min-width: 1024px) and (hover: hover) and (pointer: fine)";

/**
 * Neve decorativa em camada fixa sobre o viewport inteiro (todas as páginas,
 * mesmo após rolar). Não captura cliques. Só na janela natalina
 * (lib/natal.ts); escondida com prefers-reduced-motion.
 */
export default function NatalSnow() {
	const active = useNatalWindow();
	const rootRef = useRef<HTMLDivElement>(null);

	// Reduz/restaura flocos pela rolagem mexendo direto no DOM: nenhum rerender
	// por pixel, e o listener passivo só existe com natal ativo no desktop.
	useEffect(() => {
		if (!active) return;
		const root = rootRef.current;
		if (!root) return;
		const mq = window.matchMedia(DESKTOP_QUERY);
		let reduced: boolean | null = null;
		let listening = false;

		const apply = () => {
			const next = window.scrollY >= SCROLL_REDUCE_PX;
			if (next === reduced) return;
			reduced = next;
			const nodes = root.children;
			for (let i = 0; i < nodes.length; i++) {
				if (KEPT_FLAKES.has(i)) continue;
				(nodes[i] as HTMLElement).style.opacity = next
					? "0"
					: String(FLAKES[i].o);
			}
		};

		const sync = () => {
			if (mq.matches && !listening) {
				window.addEventListener("scroll", apply, { passive: true });
				listening = true;
			} else if (!mq.matches && listening) {
				window.removeEventListener("scroll", apply);
				listening = false;
			}
			if (mq.matches) apply();
		};

		sync();
		mq.addEventListener("change", sync);
		return () => {
			mq.removeEventListener("change", sync);
			if (listening) window.removeEventListener("scroll", apply);
		};
	}, [active]);

	if (!active) return null;

	return (
		<div
			ref={rootRef}
			aria-hidden="true"
			className="natal-desktop pointer-events-none fixed inset-0 z-[2147483000] overflow-hidden motion-reduce:hidden"
		>
			{FLAKES.map((f) => {
				const style = {
					left: `${f.x}%`,
					width: f.s,
					height: f.s,
					opacity: f.o,
					transition: KEPT_FLAKES.has(f.id) ? undefined : "opacity 500ms ease",
					animationDuration: `${f.d}s`,
					animationDelay: `-${f.l}s`,
					"--natal-sway": `${f.sw}px`,
				} as CSSProperties;
				const cls = "natal-flake absolute";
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
