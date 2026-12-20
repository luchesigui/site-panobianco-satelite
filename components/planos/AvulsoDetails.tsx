import { Check, ChevronDown, X } from "lucide-react";

import PlanCTAButton from "@/components/PlanCTAButton";
import { WHATSAPP_AVULSO } from "@/lib/constants";
import { AVULSO_PLAN } from "./planos-content";

/**
 * Plano Avulso recolhido: <details> nativo, acessível por teclado e leitor de
 * tela, sem JavaScript. Fica abaixo dos planos recorrentes.
 */
export default function AvulsoDetails() {
	return (
		<details className="shape-chanfrado-menor group bg-pb-black text-white">
			<summary className="flex cursor-pointer items-center justify-between gap-4 px-8 py-6 text-[1.5rem] leading-tight focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white">
				<span>
					Prefere pagar mês a mês, sem recorrência? Veja o plano Avulso
				</span>
				<ChevronDown
					aria-hidden="true"
					className="size-5 shrink-0 transition-transform group-open:rotate-180"
				/>
			</summary>
			<div className="grid gap-10 px-8 pb-10 pt-2 lg:grid-cols-2">
				<div>
					<p className="text-sm leading-snug text-white/90">
						{AVULSO_PLAN.description}
					</p>
					<ul className="mt-6 space-y-4">
						{AVULSO_PLAN.benefits.map((item) => (
							<li
								key={item}
								className="flex items-start gap-3 text-sm leading-snug"
							>
								<Check className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
								<span>{item}</span>
							</li>
						))}
						<li className="flex items-start gap-3 text-sm leading-snug text-white/70">
							<X className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
							<span>{AVULSO_PLAN.exclude}</span>
						</li>
					</ul>
				</div>
				<div className="flex flex-col">
					<p className="leading-none">
						<span className="text-[3rem]">{AVULSO_PLAN.price}</span>
						<span className="text-sm">/MÊS</span>
					</p>
					<PlanCTAButton
						plan="avulso"
						href={WHATSAPP_AVULSO}
						destination="whatsapp"
						className="botao-chanfrado mt-6 flex items-center justify-center bg-white px-8 py-4 text-sm uppercase tracking-wide text-pb-black transition-colors hover:bg-pb-off-white"
					>
						Falar no WhatsApp
					</PlanCTAButton>
					<div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-2 border-t border-white/40 pt-6 text-xs leading-snug sm:grid-cols-2">
						{AVULSO_PLAN.terms.map((term) => (
							<span key={term}>{term}</span>
						))}
						<span className="text-[11px] text-white/80 sm:col-span-2">
							{AVULSO_PLAN.note}
						</span>
					</div>
				</div>
			</div>
		</details>
	);
}
