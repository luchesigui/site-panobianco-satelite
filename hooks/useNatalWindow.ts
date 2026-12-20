"use client";

import { useEffect, useState } from "react";

import { getMsUntilNextNatalChange, isNatalWindow } from "@/lib/natal";

/**
 * true só dentro da janela natalina. Seguro para SSR: servidor e primeira
 * renderização do cliente retornam false (sem divergência de hidratação);
 * depois de montar usa o relógio do navegador, reavalia na próxima fronteira,
 * ao voltar para a aba, ao focar e ao retomar do bfcache.
 */
export function useNatalWindow(): boolean {
	const [active, setActive] = useState(false);

	useEffect(() => {
		let timer: ReturnType<typeof setTimeout> | undefined;

		const sync = () => {
			clearTimeout(timer);
			const now = Date.now();
			setActive(isNatalWindow(now));
			const wait = getMsUntilNextNatalChange(now);
			if (wait !== null) timer = setTimeout(sync, wait);
		};
		const onVisible = () => {
			if (document.visibilityState === "visible") sync();
		};

		sync();
		document.addEventListener("visibilitychange", onVisible);
		window.addEventListener("focus", sync);
		window.addEventListener("pageshow", sync);
		return () => {
			clearTimeout(timer);
			document.removeEventListener("visibilitychange", onVisible);
			window.removeEventListener("focus", sync);
			window.removeEventListener("pageshow", sync);
		};
	}, []);

	return active;
}
