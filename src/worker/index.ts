import { Hono, type Context } from "hono";
import editorialMatches from "../../data/palpites.json";

type WorkerBindings = Env & {
	ASSETS: { fetch: typeof fetch };
	SUPABASE_URL?: string;
	SUPABASE_ANON_KEY?: string;
	VITE_SUPABASE_URL?: string;
	VITE_SUPABASE_ANON_KEY?: string;
};

type PublicTip = {
	id: string;
	league: string;
	match_date: string;
	kickoff: string;
	home_team: string;
	away_team: string;
	pick: string;
	odds: number;
	confidence: number;
	analysis: string | null;
	result: "pending" | "won" | "lost";
	score: string | null;
};

type EditorialMatch = {
	slug: string;
	timeA: string;
	timeB: string;
	liga: string;
	dataHora: string;
	mercado: string;
	odd: number;
	analise: string;
	resultado?: string;
};

const staticMatches = editorialMatches as EditorialMatch[];

export const app = new Hono<{ Bindings: WorkerBindings }>();

app.get("/api/", (c) => c.json({ name: "Cloudflare" }));

const staticArticlePaths = [
	"/",
	"/hoje",
	"/amanha",
	"/resultados",
	"/guia-completo",
	"/comparacao",
	"/criar-conta",
	"/verificar-conta",
	"/depositar-elephantbet",
	"/depositar-premierbet",
	"/depositar-bantubet",
	"/levantar-elephantbet",
	"/levantar-premierbet",
	"/levantar-bantubet",
	"/levantamento-recusado",
	"/fichas-rapidas",
	"/fichas-zone-elephant",
	"/fichas-zone-premier",
	"/metodos-pagamento",
	"/unitel-money",
	"/limites-depositos",
	"/como-levantar",
	...(editorialMatches as { slug: string }[]).map((match) => `/palpite/${match.slug}`),
];

const slugify = (value: string) =>
	value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

type PublishedTipSlug = Pick<PublicTip, "id" | "home_team" | "away_team" | "match_date">;

const tipPaths = (tips: PublishedTipSlug[]) => {
	const baseCounts = new Map<string, number>();
	for (const tip of tips) {
		const base = slugify(`${tip.home_team}-vs-${tip.away_team}`) || "jogo";
		baseCounts.set(base, (baseCounts.get(base) ?? 0) + 1);
	}
	return tips.map((tip) => {
		const base = slugify(`${tip.home_team}-vs-${tip.away_team}`) || "jogo";
		const uniqueSlug = (baseCounts.get(base) ?? 0) > 1 ? `${base}-${slugify(tip.match_date)}` : base;
		return { tip, path: `/palpite/${uniqueSlug}` };
	});
};

const escapeHtml = (value: string) =>
	value.replace(/[&<>"']/g, (character) => ({
		"&": "&amp;",
		"<": "&lt;",
		">": "&gt;",
		'"': "&quot;",
		"'": "&#39;",
	})[character] ?? character);

const escapeXml = (value: string) =>
	value.replace(/[&<>"']/g, (character) => ({
		"&": "&amp;",
		"<": "&lt;",
		">": "&gt;",
		'"': "&quot;",
		"'": "&apos;",
	})[character] ?? character);

function supabaseConfig(env: WorkerBindings) {
	const url = env.SUPABASE_URL ?? env.VITE_SUPABASE_URL;
	const key = env.SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY;
	if (!url || !key) return null;
	return { url: url.replace(/\/+$/, ""), key };
}

async function getPublishedTips(env: WorkerBindings) {
	const config = supabaseConfig(env);
	if (!config) throw new Error("Supabase Worker bindings are missing.");
	const tips: PublishedTipSlug[] = [];
	const pageSize = 1000;
	for (let offset = 0; ; offset += pageSize) {
		const endpoint = new URL("/rest/v1/tips", config.url);
		endpoint.searchParams.set("select", "id,home_team,away_team,match_date");
		endpoint.searchParams.set("published", "eq.true");
		endpoint.searchParams.set("order", "match_date.desc,id.asc");
		const response = await fetch(endpoint, {
			headers: {
				apikey: config.key,
				Authorization: `Bearer ${config.key}`,
				Range: `${offset}-${offset + pageSize - 1}`,
			},
		});
		if (!response.ok) throw new Error(`Supabase sitemap query failed (${response.status}).`);
		const page = await response.json() as PublishedTipSlug[];
		tips.push(...page);
		if (page.length < pageSize || tips.length >= 50_000) break;
	}
	return tips;
}

async function getPublishedTip(env: WorkerBindings, id: string) {
	const config = supabaseConfig(env);
	if (!config) throw new Error("Supabase Worker bindings are missing.");
	const endpoint = new URL("/rest/v1/tips", config.url);
	endpoint.searchParams.set("select", "id,league,match_date,kickoff,home_team,away_team,pick,odds,confidence,analysis,result,score");
	endpoint.searchParams.set("id", `eq.${id}`);
	endpoint.searchParams.set("published", "eq.true");
	endpoint.searchParams.set("limit", "1");
	const response = await fetch(endpoint, {
		headers: { apikey: config.key, Authorization: `Bearer ${config.key}` },
	});
	if (!response.ok) throw new Error(`Supabase tip query failed (${response.status}).`);
	const tips = await response.json() as PublicTip[];
	return tips[0] ?? null;
}

async function getPublishedPageTips(env: WorkerBindings, path: string, date: string) {
	const config = supabaseConfig(env);
	if (!config) throw new Error("Supabase Worker bindings are missing.");
	const tips: PublicTip[] = [];
	const pageSize = 1000;
	for (let offset = 0; ; offset += pageSize) {
		const endpoint = new URL("/rest/v1/tips", config.url);
		endpoint.searchParams.set("select", "id,league,match_date,kickoff,home_team,away_team,pick,odds,confidence,analysis,result,score");
		endpoint.searchParams.set("published", "eq.true");
		if (path === "/resultados") {
			endpoint.searchParams.set("result", "neq.pending");
			endpoint.searchParams.set("order", "match_date.desc,kickoff.desc");
		} else {
			endpoint.searchParams.set("match_date", `eq.${date}`);
			endpoint.searchParams.set("order", "kickoff.asc");
		}
		const response = await fetch(endpoint, {
			headers: {
				apikey: config.key,
				Authorization: `Bearer ${config.key}`,
				Range: `${offset}-${offset + pageSize - 1}`,
			},
		});
		if (!response.ok) throw new Error(`Supabase public tips query failed (${response.status}).`);
		const pageOfTips = await response.json() as PublicTip[];
		tips.push(...pageOfTips);
		if (pageOfTips.length < pageSize || tips.length >= 50_000) break;
	}
	return tips;
}

const formatDate = (value: string) => new Intl.DateTimeFormat("pt-AO", {
	day: "2-digit",
	month: "long",
	year: "numeric",
}).format(new Date(`${value}T12:00:00`));

function dateInLuanda(offset = 0) {
	const parts = new Intl.DateTimeFormat("en-CA", {
		timeZone: "Africa/Luanda",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(new Date());
	const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
	const date = new Date(`${values.year}-${values.month}-${values.day}T12:00:00Z`);
	date.setUTCDate(date.getUTCDate() + offset);
	return date.toISOString().slice(0, 10);
}

function renderListMatch(tip: PublicTip, showResult: boolean, tipUrl: string) {
	const result = tip.result === "won" ? "Acertou" : "Falhou";
	return `<article class="seo-match-card">
<div class="seo-match-top"><span class="seo-match-league">${escapeHtml(tip.league)}</span><time>${escapeHtml(tip.match_date)} · ${escapeHtml(tip.kickoff.slice(0, 5))}</time></div>
<h2><a href="${tipUrl}"><span>${escapeHtml(tip.home_team)}</span><em>VS</em><span>${escapeHtml(tip.away_team)}</span></a></h2>
<div class="seo-pick-row"><div><small>PALPITE</small><strong class="seo-pick-text">${escapeHtml(tip.pick)}</strong></div>${showResult ? `<div class="seo-outcome ${tip.result}"><small>RESULTADO</small><strong>${result}${tip.score ? ` · ${escapeHtml(tip.score)}` : ""}</strong></div>` : `<div class="seo-odd"><small>ODD</small><strong>${Number(tip.odds).toFixed(2)}</strong></div>`}</div>
${tip.analysis ? `<p class="seo-match-analysis">${escapeHtml(tip.analysis)}</p>` : ""}
<a class="seo-card-link" href="${tipUrl}">Abrir análise completa <span aria-hidden="true">→</span></a>
</article>`;
}

function renderEditorialListMatch(match: EditorialMatch, showResult: boolean) {
	const resultIsWin = /acert|won/i.test(match.resultado ?? "");
	const kickoff = new Intl.DateTimeFormat("pt-AO", {
		timeZone: "Africa/Luanda",
		hour: "2-digit",
		minute: "2-digit",
	}).format(new Date(match.dataHora));
	return `<article class="seo-match-card">
<div class="seo-match-top"><span class="seo-match-league">${escapeHtml(match.liga)}</span><time>${escapeHtml(match.dataHora.slice(0, 10))} · ${escapeHtml(kickoff)}</time></div>
<h2><a href="/palpite/${encodeURIComponent(match.slug)}"><span>${escapeHtml(match.timeA)}</span><em>VS</em><span>${escapeHtml(match.timeB)}</span></a></h2>
<div class="seo-pick-row"><div><small>PALPITE</small><strong class="seo-pick-text">${escapeHtml(match.mercado)}</strong></div>${showResult ? `<div class="seo-outcome ${resultIsWin ? "won" : "lost"}"><small>RESULTADO</small><strong>${escapeHtml(match.resultado ?? "")}</strong></div>` : `<div class="seo-odd"><small>ODD</small><strong>${Number(match.odd).toFixed(2)}</strong></div>`}</div>
<p class="seo-match-analysis">${escapeHtml(match.analise)}</p>
<a class="seo-card-link" href="/palpite/${encodeURIComponent(match.slug)}">Abrir análise completa <span aria-hidden="true">→</span></a>
</article>`;
}

async function renderPublicList(c: Context<{ Bindings: WorkerBindings }>) {
	const path = c.req.path.replace(/\/$/, "");
	try {
		const date = dateInLuanda(path === "/amanha" ? 1 : 0);
		const [tips, publishedTips, assetResponse] = await Promise.all([
			getPublishedPageTips(c.env, path, date),
			getPublishedTips(c.env),
			c.env.ASSETS.fetch(new Request(new URL(path, c.req.url))),
		]);
		if (!assetResponse.ok) throw new Error(`Static page asset unavailable (${assetResponse.status}).`);
		let html = await assetResponse.text();
		const todayDate = dateInLuanda();
		const tomorrowDate = dateInLuanda(1);
		const todayCount = publishedTips.filter((tip) => tip.match_date === todayDate).length
			+ staticMatches.filter((match) => match.dataHora.startsWith(todayDate)).length;
		const tomorrowCount = publishedTips.filter((tip) => tip.match_date === tomorrowDate).length
			+ staticMatches.filter((match) => match.dataHora.startsWith(tomorrowDate)).length;
		const editorialForPage = staticMatches.filter((match) => path === "/resultados"
			? Boolean(match.resultado && !/^pendente$/i.test(match.resultado))
			: match.dataHora.startsWith(date));
		html = html.replace(/(<a[^>]*data-count="today"[^>]*>[\s\S]*?<b[^>]*>)[^<]*(<\/b>)/, `$1${todayCount}$2`);
		html = html.replace(/(<a[^>]*data-count="tomorrow"[^>]*>[\s\S]*?<b[^>]*>)[^<]*(<\/b>)/, `$1${tomorrowCount}$2`);
		const totalMatches = tips.length + editorialForPage.length;
		html = html.replace(/(<span class="seo-list-count">)[\s\S]*?(<\/span>)/, `$1${totalMatches} ${totalMatches === 1 ? "jogo" : "jogos"}$2`);
		const tipPathsById = new Map(tipPaths(publishedTips).map((entry) => [entry.tip.id, entry.path]));
		const matchMarkup = [
			...tips.map((tip) => renderListMatch(tip, path === "/resultados", tipPathsById.get(tip.id) ?? `/palpite/${slugify(`${tip.home_team}-vs-${tip.away_team}`)}`)),
			...editorialForPage.map((match) => renderEditorialListMatch(match, path === "/resultados")),
		].join("");
		const statusPlaceholder = '<p role="status">A carregar palpites publicados…</p>';
		if (html.includes(statusPlaceholder)) {
			html = html.replace(statusPlaceholder, matchMarkup
				? `<div class="seo-match-list">${matchMarkup}</div>`
				: `<p class="seo-empty">Ainda não há ${path === "/resultados" ? "resultados confirmados" : "palpites publicados"} para esta data. Consulte novamente mais tarde.</p>`);
		} else if (matchMarkup) {
			html = html.replace('<div class="seo-match-list">', `<div class="seo-match-list">${matchMarkup}`);
		}
		html = html.replace(/<script type="module"[^>]*>\s*<\/script>/, "");
		return c.html(html, 200, { "Cache-Control": "public, max-age=120" });
	} catch (error) {
		console.error(`Unable to render public tip listing for ${path}:`, error);
		return c.text("A lista de palpites está temporariamente indisponível.", 503);
	}
}

app.get("/hoje", renderPublicList);
app.get("/amanha", renderPublicList);
app.get("/resultados", renderPublicList);

function renderBottomNav(todayCount: number, tomorrowCount: number) {
	return `<nav class="seo-bottom-nav" aria-label="Navegação inferior">
<a class="seo-bottom-link" href="/"><span class="seo-bottom-icon" aria-hidden="true"><span>⌂</span></span><span class="seo-bottom-label">Início</span></a>
<a class="seo-bottom-link" href="/hoje"><span class="seo-bottom-icon"><span aria-hidden="true">⚽</span><b class="seo-bottom-count">${todayCount}</b></span><span class="seo-bottom-label">Hoje</span></a>
<a class="seo-bottom-link" href="/amanha"><span class="seo-bottom-icon"><span aria-hidden="true">▦</span><b class="seo-bottom-count">${tomorrowCount}</b></span><span class="seo-bottom-label">Amanhã</span></a>
<a class="seo-bottom-link" href="/resultados"><span class="seo-bottom-icon" aria-hidden="true"><span>✓</span></span><span class="seo-bottom-label">Resultados</span></a>
<a class="seo-direct" href="https://uplcm.com/4/12217803" aria-label="Abrir Direct Link" title="Direct Link" target="_blank" rel="noopener noreferrer">→</a>
</nav>`;
}

function matchPageTitle(home: string, away: string) {
	let title = `Palpite ${home} vs ${away}: Análise e Prognóstico | Angola`;
	if (title.length > 60) {
		const shorten = (name: string) => name.length > 12 ? `${name.slice(0, 11).trimEnd()}…` : name;
		title = `Palpite ${shorten(home)} vs ${shorten(away)}: Análise | Angola`;
	}
	if (title.length < 50) title += " | Hoje";
	if (title.length < 50) title += " futebol";
	return title;
}

function matchPageDescription(value: string) {
	let result = value;
	for (const suffix of [" Mais no guia.", " Confira os dados.", " Saiba mais."]) {
		if (result.length >= 140 || result.length + suffix.length > 160) break;
		result += suffix;
	}
	if (result.length > 160) return `${result.slice(0, 157)}…`;
	return result;
}

app.get("/sitemap.xml", async (c) => {
	try {
		const tips = await getPublishedTips(c.env);
		const dynamicPaths = tipPaths(tips).map(({ path }) => path);
		const paths = [...new Set([...staticArticlePaths, ...dynamicPaths])];
		const urls = paths
			.map((path) => {
				const changefreq = ["/hoje", "/amanha", "/resultados"].includes(path) ? "daily" : "weekly";
				const priority = path === "/" ? "1.0"
					: ["/hoje", "/amanha", "/resultados"].includes(path) ? "0.9"
						: ["/guia-completo", "/comparacao"].includes(path) ? "0.8" : "0.7";
				return `\t<url><loc>${escapeXml(`https://soccerpalpites.com${path}`)}</loc><changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;
			})
			.join("\n");
		const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
		return c.body(xml, 200, {
			"Content-Type": "application/xml; charset=utf-8",
			"Cache-Control": "public, max-age=900",
		});
	} catch (error) {
		console.error("Unable to generate published-tip sitemap:", error);
		return c.text("Sitemap is temporarily unavailable.", 503);
	}
});

app.get("/robots.txt", (c) => {
	return c.body("User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: https://soccerpalpites.com/sitemap.xml\n", 200, {
		"Content-Type": "text/plain; charset=utf-8",
		"Cache-Control": "public, max-age=3600",
	});
});

app.get("/palpite/:slug", async (c) => {
	const { slug } = c.req.param();
	if ((editorialMatches as { slug: string }[]).some((match) => match.slug === slug) || !supabaseConfig(c.env)) {
		return c.env.ASSETS.fetch(c.req.raw);
	}
	try {
		const tips = await getPublishedTips(c.env);
		const match = tipPaths(tips).find((entry) => entry.path === `/palpite/${slug}`);
		if (!match) return c.env.ASSETS.fetch(c.req.raw);
		const tip = await getPublishedTip(c.env, match.tip.id);
		if (!tip) return c.env.ASSETS.fetch(c.req.raw);
		const todayDate = dateInLuanda();
		const tomorrowDate = dateInLuanda(1);
		const todayCount = tips.filter((item) => item.match_date === todayDate).length
			+ staticMatches.filter((item) => item.dataHora.startsWith(todayDate)).length;
		const tomorrowCount = tips.filter((item) => item.match_date === tomorrowDate).length
			+ staticMatches.filter((item) => item.dataHora.startsWith(tomorrowDate)).length;

		const canonicalUrl = `https://soccerpalpites.com/palpite/${slug}`;
		const title = matchPageTitle(tip.home_team, tip.away_team);
		const description = matchPageDescription(`Palpite de futebol para ${tip.home_team} vs ${tip.away_team}: jogos de hoje, análise do confronto, mercado e prognóstico. Consulte as cotações na casa.`);
		const indexResponse = await c.env.ASSETS.fetch(new Request("https://soccerpalpites.com/"));
		const indexHtml = await indexResponse.text();
		const stylesheet = indexHtml.match(/<link[^>]+href="([^"]+\.css)"[^>]*>/)?.[1] ?? "";
		const stylesheetTag = stylesheet ? `<link rel="stylesheet" href="${escapeHtml(stylesheet)}">` : "";
		const outcome = tip.result === "won" ? "Acertou" : tip.result === "lost" ? "Falhou" : "Pendente";
		const safeTitle = escapeHtml(title);
		const safeDescription = escapeHtml(description);
		const html = `<!doctype html>
<html lang="pt-AO">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="canonical" href="${escapeHtml(canonicalUrl)}">
<link rel="alternate" hreflang="pt-AO" href="${escapeHtml(canonicalUrl)}">
<link rel="alternate" hreflang="x-default" href="${escapeHtml(canonicalUrl)}">
<meta name="description" content="${safeDescription}">
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
<meta name="theme-color" content="#1b4332">
<meta property="og:type" content="article"><meta property="og:locale" content="pt_AO">
<meta property="og:site_name" content="Soccer-Palpites"><meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${safeDescription}"><meta property="og:url" content="${escapeHtml(canonicalUrl)}">
<meta name="twitter:card" content="summary"><meta name="twitter:title" content="${safeTitle}">
<meta name="twitter:description" content="${safeDescription}">
${stylesheetTag}<title>${safeTitle}</title><script>(function(s){s.dataset.zone='12217796',s.src='https://n6wxm.com/vignette.min.js'})([document.documentElement, document.body].filter(Boolean).pop().appendChild(document.createElement('script')))</script></head>
<body><div class="seo-site"><header class="seo-header"><a class="seo-brand" href="/"><span class="seo-brand-mark" aria-hidden="true">⚽</span><span class="seo-brand-copy"><strong>SOCCER-PALPITES</strong><small>Futebol em Angola</small></span><span class="seo-free-badge">100% grátis</span></a></header>
<aside class="seo-ad" aria-label="Espaço publicitário"><script>(function(s){s.dataset.zone='12217647',s.src='https://nap5k.com/tag.min.js'})([document.documentElement, document.body].filter(Boolean).pop().appendChild(document.createElement('script')))</script></aside><main class="seo-main"><article class="seo-article">
<p class="seo-breadcrumb"><a href="/">Início</a> / <a href="/hoje">Palpites de hoje</a> / ${escapeHtml(tip.home_team)} vs ${escapeHtml(tip.away_team)}</p>
<h1>Palpite ${escapeHtml(tip.home_team)} vs ${escapeHtml(tip.away_team)} – Análise e Prognóstico</h1>
<div class="seo-game-summary"><p><strong>Liga:</strong> ${escapeHtml(tip.league)}</p><p><strong>Data e hora:</strong> ${escapeHtml(formatDate(tip.match_date))} · ${escapeHtml(tip.kickoff.slice(0, 5))} (Angola)</p><p><strong>Palpite:</strong> ${escapeHtml(tip.pick)}</p><p><strong>Odd publicada:</strong> ${Number(tip.odds).toFixed(2)} (confirme na casa)</p></div>
<h2>Análise do confronto</h2><p>${escapeHtml(tip.analysis ?? `Análise editorial de ${tip.home_team} vs ${tip.away_team}. Confirme escalações, contexto do jogo e informações actualizadas antes de considerar o prognóstico.`)}</p>
<h2>Porque este palpite?</h2><p>O prognóstico considera o mercado indicado e a informação disponível na publicação. As odds e as circunstâncias do jogo podem mudar; este conteúdo não garante resultados.</p>
<h2>Onde consultar métodos de pagamento</h2><div class="seo-related"><a href="/depositar-elephantbet">Depósitos ElephantBet</a><a href="/depositar-premierbet">Depósitos PremierBet</a><a href="/depositar-bantubet">Depósitos BantuBet</a></div>
<h2>Resultado</h2><p>${outcome}${tip.score ? ` · ${escapeHtml(tip.score)}` : ""}</p><p><a href="/hoje">Ver palpites de hoje</a> · <a href="/resultados">Consultar resultados publicados</a></p>
<p class="seo-disclaimer">Conteúdo apenas informativo. Não há garantia de resultado; aposte com responsabilidade e dentro dos seus limites.</p>
</article></main><footer class="seo-footer">Soccer-Palpites · Conteúdo gratuito e informativo. <a href="/admin">Área do administrador</a></footer>${renderBottomNav(todayCount, tomorrowCount)}</div></body></html>`;
		return c.html(html, 200, { "Cache-Control": "public, max-age=300" });
	} catch (error) {
		console.error("Unable to render clean published tip page:", error);
		return c.text("Página do palpite temporariamente indisponível.", 503);
	}
});

app.get("/palpite/:id/:slug", async (c) => {
	const { id, slug } = c.req.param();
	if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
		return c.text("Palpite não encontrado.", 404);
	}
	try {
		const tip = await getPublishedTip(c.env, id);
		if (!tip) return c.text("Palpite não encontrado.", 404);
		const matchingPath = tipPaths(await getPublishedTips(c.env)).find((entry) => entry.tip.id === tip.id)?.path;
		const canonicalPath = matchingPath ?? `/palpite/${slugify(`${tip.home_team}-vs-${tip.away_team}`)}`;
		if (`/palpite/${id}/${slug}` !== canonicalPath) return c.redirect(canonicalPath, 301);

		const origin = new URL(c.req.url).origin;
		const canonicalUrl = `${origin}${canonicalPath}`;
		const title = `${tip.home_team} vs ${tip.away_team}: Palpite e Prognóstico | Palpites`;
		const description = `Palpite e análise de ${tip.home_team} vs ${tip.away_team}, ${tip.league}, em ${formatDate(tip.match_date)}. Conteúdo gratuito e apenas informativo.`;
		const indexResponse = await c.env.ASSETS.fetch(new Request(new URL("/", c.req.url)));
		const indexHtml = await indexResponse.text();
		const stylesheet = indexHtml.match(/<link[^>]+href="([^"]+\.css)"[^>]*>/)?.[1] ?? "";
		const stylesheetTag = stylesheet ? `<link rel="stylesheet" href="${escapeHtml(stylesheet)}">` : "";
		const outcome = tip.result === "won" ? "Acertou" : tip.result === "lost" ? "Falhou" : "Pendente";
		const safeTitle = escapeHtml(title);
		const safeDescription = escapeHtml(description);
		const html = `<!doctype html>
<html lang="pt-AO">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="description" content="${safeDescription}">
<meta name="robots" content="index,follow">
<meta property="og:type" content="article">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${safeDescription}">
<meta property="og:url" content="${escapeHtml(canonicalUrl)}">
<link rel="canonical" href="${escapeHtml(canonicalUrl)}">
${stylesheetTag}
<title>${safeTitle}</title>
</head>
<body>
<header class="nav"><div class="in"><a class="logo" href="/"><span class="brand-copy"><strong class="brand-name">PALPITES</strong><span class="brand-tagline">Palpites de futebol 100% grátis</span></span></a></div></header>
<aside class="seo-ad" aria-label="Espaço publicitário"><script>(function(s){s.dataset.zone='12217647',s.src='https://nap5k.com/tag.min.js'})([document.documentElement, document.body].filter(Boolean).pop().appendChild(document.createElement('script')))</script></aside>
<main>
<section class="hero"><span class="kick">ANÁLISE DE FUTEBOL</span><h1>${escapeHtml(tip.home_team)} vs ${escapeHtml(tip.away_team)}</h1><p>${escapeHtml(tip.league)} · ${escapeHtml(formatDate(tip.match_date))} · ${escapeHtml(tip.kickoff.slice(0, 5))}</p></section>
<div class="date-heading">Palpite e prognóstico</div>
<div class="grid"><article class="card tip-card"><div class="ch"><span class="lg">${escapeHtml(tip.league)}</span><span>${escapeHtml(formatDate(tip.match_date))} · ${escapeHtml(tip.kickoff.slice(0, 5))}</span></div>
<div class="mt"><div class="tmx"><i class="cr">${escapeHtml(tip.home_team.slice(0, 3).toUpperCase())}</i><b>${escapeHtml(tip.home_team)}</b></div><div class="mid"><span class="vs">VS</span><span class="cdn">${escapeHtml(tip.kickoff.slice(0, 5))}</span></div><div class="tmx"><i class="cr">${escapeHtml(tip.away_team.slice(0, 3).toUpperCase())}</i><b>${escapeHtml(tip.away_team)}</b></div></div>
<div class="pk"><div><small>PALPITE</small><strong class="pick-text">${escapeHtml(tip.pick)}</strong></div><div class="od"><small>ODD</small><b>${Number(tip.odds).toFixed(2)}</b></div></div>
<div class="cf"><span>CONFIANÇA</span><span class="seg" aria-label="${tip.confidence} de 3">${[1, 2, 3].map((level) => `<i class="${level <= tip.confidence ? "on" : ""}"></i>`).join("")}</span><span>${tip.confidence}/3</span></div>
${tip.analysis ? `<p class="an">${escapeHtml(tip.analysis)}</p>` : ""}
${tip.result !== "pending" ? `<p class="an"><strong>Resultado:</strong> ${outcome}${tip.score ? ` · ${escapeHtml(tip.score)}` : ""}</p>` : ""}
</article></div>
<p class="tip-page-disclaimer">Não somos uma casa de apostas. Este palpite e prognóstico são apenas informativos e não garantem resultados.</p>
<p><a href="/">Ver todos os palpites no site</a></p>
</main>
<footer class="site-footer"><p>Palpites de Futebol · Conteúdo gratuito e apenas informativo. Não somos uma casa de apostas.</p><a href="/sobre-nos">Sobre nós</a> · <a href="/termos-de-uso">Termos de uso</a></footer>
<nav class="seo-bottom-nav" aria-label="Navegação inferior"><a class="seo-bottom-link" href="/">⌂<span>Início</span></a><a class="seo-bottom-link" href="/hoje">⚽<span>Hoje</span></a><a class="seo-bottom-link" href="/amanha">▦<span>Amanhã</span></a><a class="seo-bottom-link" href="/resultados">✓<span>Resultados</span></a><a class="seo-direct" href="https://uplcm.com/4/12217803" aria-label="Abrir Direct Link" title="Direct Link" target="_blank" rel="noopener noreferrer">→</a></nav>
</body>
</html>`;
		return c.html(html, 200, {
			"Cache-Control": "public, max-age=300",
		});
	} catch (error) {
		console.error("Unable to render published tip page:", error);
		return c.text("Página do palpite temporariamente indisponível.", 503);
	}
});

export default app;
