import { readFileSync } from "node:fs";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

type WranglerConfig = {
	vars?: Record<string, string>;
};

function legacyArticleRedirects(): Plugin {
	const paths = new Map([
		["amanha.html", "/amanha"],
		["hoje.html", "/hoje"],
		["resultados.html", "/resultados"],
		["guia-completo.html", "/guia-completo"],
		["comparacao.html", "/comparacao"],
		["criar-conta.html", "/criar-conta"],
		["verificar-conta.html", "/verificar-conta"],
		["depositar-elephantbet.html", "/depositar-elephantbet"],
		["depositar-premierbet.html", "/depositar-premierbet"],
		["depositar-bantubet.html", "/depositar-bantubet"],
		["levantar-elephantbet.html", "/levantar-elephantbet"],
		["levantar-premierbet.html", "/levantar-premierbet"],
		["levantar-bantubet.html", "/levantar-bantubet"],
		["levantamento-recusado.html", "/levantamento-recusado"],
		["fichas-rapidas.html", "/fichas-rapidas"],
		["fichas-zone-elephant.html", "/fichas-zone-elephant"],
		["fichas-zone-premier.html", "/fichas-zone-premier"],
		["metodos-pagamento.html", "/metodos-pagamento"],
		["unitel-money.html", "/unitel-money"],
		["limites-depositos.html", "/limites-depositos"],
		["como-levantar.html", "/como-levantar"],
		["conteudo-seo.html", "/guia-completo"],
		["modelo-palpite-jogo.html", "/guia-completo"],
		["palpite-exemplo-time-a-vs-time-b.html", "/guia-completo"],
		["checklist-seo.html", "/guia-completo"],
	]);
	return {
		name: "legacy-article-redirects",
		configureServer(server) {
			server.middlewares.use((request, response, next) => {
				const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
				const redirectPath = paths.get(pathname.slice(1));
				if (!redirectPath) return next();
				response.statusCode = 301;
				response.setHeader("Location", redirectPath);
				response.end();
			});
		},
	};
}

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), "VITE_");
	const wrangler = JSON.parse(readFileSync(new URL("./wrangler.json", import.meta.url), "utf8")) as WranglerConfig;
	const supabaseUrl = wrangler.vars?.SUPABASE_URL ?? env.VITE_SUPABASE_URL;
	const supabaseAnonKey = wrangler.vars?.SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY;

	return {
		plugins: [react(), legacyArticleRedirects()],
		define: {
			"import.meta.env.VITE_SUPABASE_URL": JSON.stringify(supabaseUrl),
			"import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(supabaseAnonKey),
		},
	};
});
