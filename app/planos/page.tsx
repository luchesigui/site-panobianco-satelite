import { ChevronDown, Clock, MapPin, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import AbTestImpression from "@/components/AbTestImpression";
import ContactCtaSection from "@/components/ContactCtaSection";
import AvulsoDetails from "@/components/planos/AvulsoDetails";
import PlanCard from "@/components/planos/PlanCard";
import {
	ORANGE_PLAN,
	PLANOS_FAQ,
	PLANOS_PLATINUM_ID,
	PLATINUM_PLAN,
} from "@/components/planos/planos-content";
import QuizCtaCard from "@/components/QuizCtaCard";
import { PHONE_DISPLAY, PLANS, SITE_URL } from "@/lib/constants";
import { promoOrangeFlag } from "@/lib/flags";

export const metadata: Metadata = {
	title: "Planos | Panobianco Jardim Satélite",
	description:
		"Platinum Recorrente sem fidelidade, Orange Anual e Avulso na unidade Jardim Satélite. Dropa o peso, não a vontade: escolha o plano que cabe na sua rotina.",
	alternates: { canonical: "/planos" },
};

const webPageSchema = {
	"@context": "https://schema.org",
	"@type": "WebPage",
	name: "Planos | Panobianco Jardim Satélite",
	description:
		"Platinum Recorrente, Orange Anual e Avulso na unidade Jardim Satélite. Escolha o plano que cabe na sua rotina.",
	url: `${SITE_URL}/planos`,
};

const faqSchema = {
	"@context": "https://schema.org",
	"@type": "FAQPage",
	mainEntity: [
		...PLANOS_FAQ.map((item) => ({
			"@type": "Question",
			name: item.question,
			acceptedAnswer: { "@type": "Answer", text: item.answer },
		})),
		{
			"@type": "Question",
			name: "Aceita Wellhub/Gympass?",
			acceptedAnswer: {
				"@type": "Answer",
				text: "Sim! Aceitamos Wellhub (antigo Gympass). Entre em contato ou venha nos visitar para saber quais planos estão disponíveis para a sua categoria. Se for o seu caso, preencha o pré-cadastro em panobiancosatelite.com.br/parceiros.",
			},
		},
	],
};

const plansSchema = {
	"@context": "https://schema.org",
	"@type": "Service",
	name: "Planos Academia Panobianco Jardim Satélite",
	serviceType: "Plano de Academia",
	provider: { "@id": `${SITE_URL}#organization` },
	url: `${SITE_URL}/planos`,
	offers: [
		{
			"@type": "Offer",
			name: PLANS.platinum.label,
			price: PLANS.platinum.price,
			priceCurrency: "BRL",
			url: `${SITE_URL}/checkout/platinum`,
			availability: "https://schema.org/InStock",
		},
		{
			"@type": "Offer",
			name: PLANS.orange.label,
			price: PLANS.orange.price,
			priceCurrency: "BRL",
			url: `${SITE_URL}/checkout/orange`,
			availability: "https://schema.org/InStock",
		},
	],
};

export default async function Planos() {
	const isPromoB =
		Date.now() < Date.parse("2026-07-01T00:00:00-03:00") &&
		(await promoOrangeFlag());

	return (
		<div className="font-display min-h-screen overflow-x-hidden bg-pb-off-white text-pb-graphite">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{
					__html: JSON.stringify(webPageSchema),
				}}
			/>
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{
					__html: JSON.stringify(faqSchema),
				}}
			/>
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{
					__html: JSON.stringify(plansSchema),
				}}
			/>
			<main>
				{/* Hero */}
				{/* Sem foto de topo: o bloco hexagonal laranja carrega a chamada,
				    com folga para o header fixo de 80px. */}
				<section className="bg-pb-off-white pb-12 pt-20 lg:pb-14 lg:pt-28">
					<div className="container-main">
						<div className="shape-chanfrado bg-pb-orange px-10 py-14 text-white lg:px-14 lg:py-16">
							<h1 className="text-[3.5rem] leading-[0.96] tracking-tight">
								Escolha o plano que cabe na sua rotina
							</h1>
							<p className="mt-6 max-w-3xl text-[1.5rem] leading-tight">
								Feitos de força e vontade. Sem letra miúda, sem surpresa na
								recepção, só o treino que você veio fazer.
							</p>
						</div>
					</div>
				</section>

				{/* Planos recorrentes */}
				{/* Platinum em destaque primeiro, Orange Anual como segunda opção e o
				    Avulso recolhido abaixo. Mesma ordem no mobile. */}
				<section id="planos-grade" className="bg-pb-off-white pb-12 lg:pb-14">
					<div className="container-main space-y-8">
						<div className="grid grid-cols-1 gap-8 lg:grid-cols-[3fr_2fr]">
							<PlanCard plan={PLATINUM_PLAN} featured id={PLANOS_PLATINUM_ID} />
							{/* Orange Anual: A/B test, variante B exibe promoção R$0,99 primeiro mês */}
							<PlanCard
								plan={ORANGE_PLAN}
								badge={
									isPromoB ? (
										<span className="selo-chanfrado bg-pb-black px-3 py-1.5 text-xs uppercase tracking-wider text-white">
											Promoção
										</span>
									) : undefined
								}
								priceSlot={
									isPromoB ? (
										<div>
											<p className="leading-none">
												<span className="text-[3rem]">R$ 0,99</span>
												<span className="text-sm uppercase">
													/1ª mensalidade
												</span>
											</p>
											<p className="mt-2 text-xs text-white/90">
												R$ 134,90/mês a partir da 2ª mensalidade
											</p>
											<span className="selo-chanfrado mt-2 inline-block bg-pb-black px-2.5 py-1 text-[11px] uppercase tracking-wider text-white">
												Válido até 30/06/2026
											</span>
										</div>
									) : undefined
								}
								footnote="*Válido para quem não teve contrato promocional nos últimos 12 meses. Em caso de cancelamento antes de 1 ano, multa rescisória de 20% do saldo restante."
							/>
						</div>
						<AvulsoDetails />
					</div>
				</section>

				{/* Quiz CTA, pós-grade (resgate de indecisão) */}
				<section className="bg-pb-off-white pb-12 pt-10 lg:pb-14 lg:pt-12">
					<div className="container-main">
						<QuizCtaCard
							variant="default"
							source="planos_pos_grid"
							headline="Ainda na dúvida?"
							subhead="Em 60 segundos, te ajudamos a escolher o plano certo, sem compromisso, com a recomendação personalizada chegando no seu e-mail."
							ctaLabel="Fazer o quiz"
						/>
					</div>
				</section>

				{/* Horários, localização e dúvidas */}
				<section className="bg-pb-off-white pb-12 pt-10 lg:pb-14 lg:pt-12">
					<div className="container-main">
						<div className="grid gap-8 grid-cols-[repeat(auto-fit,minmax(min(380px,100%),1fr))]">
							<div className="card-hex-light px-12 py-16">
								<span className="shape-octagon-regular mb-6 flex size-12 items-center justify-center bg-pb-orange text-white">
									<Clock className="size-6" />
								</span>
								<h2 className="mb-6 text-[3.5rem] leading-none tracking-tight">
									Horários
								</h2>
								<div className="space-y-1 text-pb-graphite/80">
									<p>Seg a Sex: 05h às 23h</p>
									<p>Sáb: 08h às 18h</p>
									<p>Dom e Feriados: 09h às 13h</p>
								</div>
							</div>
							<div className="card-hex-light px-12 py-16">
								<span className="shape-octagon-regular mb-6 flex size-12 items-center justify-center bg-pb-orange text-white">
									<MapPin className="size-6" />
								</span>
								<h2 className="mb-6 text-[3.5rem] leading-none tracking-tight">
									Localização
								</h2>
								<div className="space-y-1 text-pb-graphite/80">
									<p>Av. Cidade Jardim, 391 - Jardim Satélite</p>
									<p>São José dos Campos - SP, 12231-675</p>
								</div>
							</div>
							<div className="card-hex-light px-12 py-16">
								<span className="shape-octagon-regular mb-6 flex size-12 items-center justify-center bg-pb-orange text-white">
									<MessageCircle className="size-6" />
								</span>
								<h2 className="mb-6 text-[3.5rem] leading-none tracking-tight">
									Dúvidas?
								</h2>
								<div className="space-y-1 text-pb-graphite/80">
									<p>Fale com nossa equipe</p>
									<p>pelo WhatsApp oficial</p>
									<p>{PHONE_DISPLAY}</p>
								</div>
							</div>
						</div>
					</div>
				</section>

				{/* FAQ */}
				{/* Fecha curto: o ContactCtaSection já entra com o topo apertado. */}
				<section className="bg-pb-off-white pb-6 pt-10 lg:pb-8 lg:pt-12">
					<div className="container-main">
						<h2 className="mb-[7.5rem] text-center text-[3.5rem] leading-none tracking-tight text-pb-orange-warm">
							Dúvidas frequentes
						</h2>
						<div className="mx-auto max-w-4xl space-y-4">
							{PLANOS_FAQ.map((item) => (
								<details
									key={item.question}
									className="shape-chanfrado-menor group bg-white"
								>
									<summary className="flex cursor-pointer items-center justify-between gap-4 px-8 py-6 text-[1.5rem] leading-tight">
										<span>{item.question}</span>
										<ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" />
									</summary>
									<div className="px-8 pb-8 leading-relaxed text-pb-graphite/80">
										{item.answer}
									</div>
								</details>
							))}
							<details className="shape-chanfrado-menor group bg-white">
								<summary className="flex cursor-pointer items-center justify-between gap-4 px-8 py-6 text-[1.5rem] leading-tight">
									<span>Aceita Wellhub/Gympass?</span>
									<ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" />
								</summary>
								<div className="px-8 pb-8 leading-relaxed text-pb-graphite/80">
									Sim! Aceitamos Wellhub (antigo Gympass). Entre em contato ou
									venha nos visitar para saber quais planos estão disponíveis
									para a sua categoria. Se for o seu caso,{" "}
									<Link
										href="/parceiros"
										className="text-pb-orange-warm underline"
									>
										preencha o pré-cadastro aqui
									</Link>
									.
								</div>
							</details>
						</div>
					</div>
				</section>

				<AbTestImpression
					experiment="promo-orange"
					variant={isPromoB ? "b" : "a"}
				/>
			</main>

			<ContactCtaSection />
		</div>
	);
}
