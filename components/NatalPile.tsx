"use client";

import { useNatalWindow } from "@/hooks/useNatalWindow";

type Variant = "header" | "button";

// Silhuetas próprias, irregulares, com montinhos em alturas diferentes. A base
// é reta (assenta na borda); o topo nunca é uma linha.
const SHAPES: Record<Variant, { viewBox: string; d: string }> = {
	header: {
		viewBox: "0 0 1200 16",
		d: "M0 16V12C18 9 34 11 52 8C70 4 92 6 118 9C150 13 176 10 206 7C236 3 262 5 290 9C318 12 340 8 372 6C402 4 424 9 452 11C486 13 514 7 548 5C580 3 606 8 640 10C672 12 698 6 730 4C764 2 790 7 822 10C850 13 880 9 912 6C944 3 970 6 1000 9C1030 12 1058 8 1090 5C1120 3 1146 8 1170 10C1184 11 1194 12 1200 13V16Z",
	},
	button: {
		viewBox: "0 0 100 10",
		d: "M0 10V8C4 7 7 8 10 6C14 3 19 4 23 6C27 8 31 5 36 3C41 1 46 3 50 5C54 7 58 4 63 2C68 0 73 3 77 6C81 8 85 6 89 5C93 4 97 6 100 8V10Z",
	},
};

/**
 * Acúmulo de neve (começa após 6s e cresce em 16s; só desktop) sobre uma borda. Decorativo, sem cliques.
 * O pai precisa ser `relative`. Só na janela natalina.
 */
export default function NatalPile({
	variant,
	className = "",
}: {
	variant: Variant;
	className?: string;
}) {
	const active = useNatalWindow();
	if (!active) return null;
	const shape = SHAPES[variant];

	return (
		<svg
			aria-hidden="true"
			focusable="false"
			viewBox={shape.viewBox}
			preserveAspectRatio="none"
			className={`natal-pile natal-desktop pointer-events-none absolute ${className}`}
		>
			<path d={shape.d} fill="#fff" />
		</svg>
	);
}
