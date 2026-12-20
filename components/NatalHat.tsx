"use client";

import { useNatalWindow } from "@/hooks/useNatalWindow";

/**
 * Touca de Papai Noel decorativa, apoiada no início do logo. Só aparece na
 * janela natalina (ver lib/natal.ts). Posicionada em absoluto: não altera o
 * tamanho nem o layout do logo.
 */
export default function NatalHat() {
	const active = useNatalWindow();
	if (!active) return null;

	return (
		<svg
			aria-hidden="true"
			focusable="false"
			viewBox="0 0 40 34"
			width={30}
			height={26}
			className="pointer-events-none absolute -top-[19px] -left-[5px] z-10 -rotate-[14deg]"
		>
			<path
				d="M5 26 C5 14 14 6 25 6 C30 6 33 9 34 14 C28 12 22 15 21 26 Z"
				fill="#FF6100"
			/>
			<path
				d="M21 26 C22 15 28 12 34 14 C35 17 35 21 35 26 Z"
				fill="#330000"
				opacity="0.55"
			/>
			<rect x="2" y="24" width="36" height="8" rx="4" fill="#FFFFFF" />
			<circle cx="34" cy="13" r="4.5" fill="#FFFFFF" />
		</svg>
	);
}
