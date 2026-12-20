/** @type {import('next').NextConfig} */
const nextConfig = {
	// Oferta de junho encerrada. Links antigos devem levar à tabela vigente.
	async redirects() {
		return [
			{ source: "/promo-orange", destination: "/planos", permanent: false },
		];
	},
	images: {
		unoptimized: false,
		remotePatterns: [
			{
				protocol: "https",
				hostname: "lh3.googleusercontent.com",
				pathname: "/**",
			},
			{
				protocol: "https",
				hostname: "cdn.prod.website-files.com",
				pathname: "/**",
			},
		],
	},
};

module.exports = nextConfig;
