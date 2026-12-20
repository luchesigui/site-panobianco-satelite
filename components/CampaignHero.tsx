"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import SchedulingLink from "@/components/SchedulingLink";
import {
	CAMPAIGNS,
	type CampaignPhase,
	getCampaignPhase,
	getMsUntilNextCampaignChange,
} from "@/lib/campaign";

interface CampaignHeroProps {
	/** Hero normal, exibido fora da campanha. */
	children: React.ReactNode;
}

/**
 * Hero sazonal. No servidor e na primeira renderização do cliente a fase é
 * null (renderiza `children`), então a hidratação nunca diverge e a página
 * pode continuar estática. Depois de montar, a fase vem do relógio do
 * navegador e é reavaliada na próxima fronteira, ao voltar para a aba e ao
 * retomar do bfcache.
 */
export default function CampaignHero({ children }: CampaignHeroProps) {
	const [phase, setPhase] = useState<CampaignPhase | null>(null);

	useEffect(() => {
		let timer: ReturnType<typeof setTimeout> | undefined;

		const sync = () => {
			clearTimeout(timer);
			const now = Date.now();
			setPhase(getCampaignPhase(now));
			const wait = getMsUntilNextCampaignChange(now);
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

	if (phase === null) return <>{children}</>;

	const c = CAMPAIGNS[phase];
	const panel = c.festive ? "bg-pb-orange" : "bg-pb-grena";
	const primaryCta = c.festive
		? "bg-white text-pb-orange-warm hover:bg-pb-off-white"
		: "bg-pb-orange text-white hover:bg-white hover:text-pb-orange-warm";
	const secondaryCta = c.festive
		? "bg-pb-black text-white hover:bg-pb-grena"
		: "bg-white text-pb-grena hover:bg-pb-off-white";

	return (
		<section
			data-campaign={phase}
			className="relative flex min-h-screen items-center overflow-hidden pt-20"
		>
			<div className="absolute inset-0 z-0">
				<Image
					src={c.image}
					alt={c.imageAlt}
					fill
					className="object-cover object-left"
					priority
					unoptimized
					sizes="100vw"
				/>
			</div>
			<div className="container-main relative z-10 flex w-full justify-end">
				<div
					className={`shape-chanfrado relative mt-20 w-full max-w-2xl overflow-hidden px-6 py-12 text-white sm:px-10 lg:px-14 lg:py-16 ${panel}`}
				>
					{c.festive && (
						<>
							{/* Fitas de presente: faixas brancas em 45º nos cantos. */}
							<span
								aria-hidden="true"
								className="pointer-events-none absolute -right-10 top-6 block h-4 w-40 rotate-45 bg-white"
							/>
							<span
								aria-hidden="true"
								className="pointer-events-none absolute -right-10 top-12 block h-2 w-40 rotate-45 bg-pb-grena"
							/>
							<span
								aria-hidden="true"
								className="pointer-events-none absolute -left-12 bottom-6 block h-4 w-40 rotate-45 bg-white"
							/>
							<span
								aria-hidden="true"
								className="pointer-events-none absolute -left-12 bottom-12 block h-2 w-40 rotate-45 bg-pb-grena"
							/>
						</>
					)}
					<p className="selo-chanfrado mb-6 inline-block bg-white px-3 py-1 text-xs uppercase tracking-wide text-pb-orange-warm">
						{c.offer.plan}
					</p>
					<h1 className="mb-3 text-[2.25rem] leading-[0.96] tracking-tight sm:text-[3.5rem]">
						{c.title}
					</h1>
					<p className="mb-4 text-[1.5rem] leading-tight">{c.subtitle}</p>
					<p className="text-base leading-snug sm:text-lg">{c.description}</p>

					<ul className="mt-6 grid gap-2 text-base sm:grid-cols-2">
						{[c.offer.enrollment, c.offer.guests, c.offer.network].map(
							(item) => (
								<li key={item} className="flex items-center gap-2">
									<Check className="size-4 shrink-0" aria-hidden="true" />
									{item}
								</li>
							),
						)}
					</ul>

					<div className="mt-8 flex flex-col gap-4 sm:flex-row">
						<SchedulingLink
							className={`botao-chanfrado inline-flex items-center justify-center px-6 py-4 text-center text-sm uppercase tracking-wide transition-colors sm:px-8 ${primaryCta}`}
						>
							{c.primaryCtaLabel}
						</SchedulingLink>
						<Link
							href={c.secondaryCta.href}
							className={`botao-chanfrado inline-flex items-center justify-center px-6 py-4 text-center text-sm uppercase tracking-wide transition-colors sm:px-8 ${secondaryCta}`}
						>
							{c.secondaryCta.label}
						</Link>
					</div>

					<p className="mt-6 text-xs leading-snug">{c.disclaimer}</p>
				</div>
			</div>
		</section>
	);
}
