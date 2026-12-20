import { Check } from "lucide-react";
import type { ReactNode } from "react";

import PlanCTAButton from "@/components/PlanCTAButton";
import type { RecurringPlan } from "./planos-content";

interface PlanCardProps {
	plan: RecurringPlan;
	/** Platinum em destaque: grená, selo e bloco maior. Orange fica laranja. */
	featured?: boolean;
	/** Âncora da seção, por exemplo "platinum". */
	id?: string;
	/** Nível do título, para respeitar a hierarquia de cada página. */
	headingAs?: "h2" | "h3";
	/** Selo ao lado do título (o selo Platinum vem pronto quando em destaque). */
	badge?: ReactNode;
	/** Substitui o bloco de preço padrão (ex.: variante B do teste A/B). */
	priceSlot?: ReactNode;
	/** Nota de rodapé do cartão. */
	footnote?: string;
	className?: string;
}

export default function PlanCard({
	plan,
	featured = false,
	id,
	headingAs: Heading = "h2",
	badge,
	priceSlot,
	footnote,
	className = "",
}: PlanCardProps) {
	const surface = featured
		? "bg-pb-grena px-10 py-14 lg:px-14 lg:py-20"
		: "bg-pb-orange px-10 py-14 lg:px-12 lg:py-20";
	const ctaColor = featured ? "text-pb-grena" : "text-pb-orange-warm";

	return (
		<div
			id={id}
			className={`shape-chanfrado flex scroll-mt-24 flex-col text-white ${surface} ${className}`}
		>
			<div className="flex flex-wrap items-start justify-between gap-4">
				<Heading className="text-[clamp(1.75rem,8vw,2.625rem)] uppercase leading-[0.98] tracking-tight">
					Plano
					<br />
					{plan.name}
					{featured && <span className="mt-1 block text-xl">Recorrente</span>}
				</Heading>
				{featured && (
					<span className="selo-chanfrado bg-pb-orange px-3 py-1.5 text-xs uppercase tracking-wider text-white">
						Mais vantajoso
					</span>
				)}
				{badge}
			</div>

			<ul className="mt-10 space-y-4">
				{plan.benefits.map((benefit) => (
					<li
						key={benefit}
						className="flex items-start gap-3 text-sm leading-snug"
					>
						<Check className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
						<span>{benefit}</span>
					</li>
				))}
			</ul>

			<div className="mt-auto pt-14 leading-none">
				{priceSlot ?? (
					<p className="leading-none">
						<span className="text-[3rem]">{plan.price}</span>
						<span className="text-sm">/MÊS</span>
					</p>
				)}
			</div>

			<PlanCTAButton
				plan={plan.key}
				href={plan.href}
				destination="checkout"
				className={`botao-chanfrado mt-6 flex items-center justify-center bg-white px-8 py-4 text-sm uppercase tracking-wide transition-colors hover:bg-pb-off-white ${ctaColor}`}
			>
				Contratar agora
			</PlanCTAButton>

			<div className="mt-10 grid grid-cols-1 gap-x-6 gap-y-2 border-t border-white/40 pt-6 text-xs leading-snug sm:grid-cols-2">
				{plan.terms.map((term) => (
					<span key={term}>{term}</span>
				))}
				{footnote && (
					<span className="text-[11px] text-white/80 sm:col-span-2">
						{footnote}
					</span>
				)}
			</div>
		</div>
	);
}
