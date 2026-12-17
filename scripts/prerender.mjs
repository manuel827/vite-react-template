import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server.js";
import { createServer } from "vite";

const root = process.cwd();
const outputDirectory = resolve(root, "dist");
const origin = "https://soccerpalpites.com";
const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => ({
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;",
})[character]);
const escapeXml = (value) => escapeHtml(value).replace(/&#39;/g, "&apos;");

function headMarkup(metadata) {
	const alternateTags = ["pt-AO", "x-default"]
		.map((language) => `<link rel="alternate" hreflang="${language}" href="${escapeHtml(metadata.canonical)}">`)
		.join("\n");
	const faqJsonLd = metadata.faq
		? `<script type="application/ld+json">${JSON.stringify({
			"@context": "https://schema.org",
			"@type": "FAQPage",
			mainEntity: metadata.faq.map(({ question, answer }) => ({
				"@type": "Question",
				name: question,
				acceptedAnswer: { "@type": "Answer", text: answer },
			})),
		}).replace(/</g, "\\u003c")}</script>`
		: "";
	return `
		<link rel="canonical" href="${escapeHtml(metadata.canonical)}">
		${alternateTags}
		<meta name="description" content="${escapeHtml(metadata.description)}">
		<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
		<meta name="theme-color" content="#1b4332">
		<meta property="og:type" content="${metadata.faq ? "article" : "website"}">
		<meta property="og:locale" content="pt_AO">
		<meta property="og:site_name" content="Soccer-Palpites">
		<meta property="og:title" content="${escapeHtml(metadata.title)}">
		<meta property="og:description" content="${escapeHtml(metadata.description)}">
		<meta property="og:url" content="${escapeHtml(metadata.canonical)}">
		<meta name="twitter:card" content="summary">
		<meta name="twitter:title" content="${escapeHtml(metadata.title)}">
		<meta name="twitter:description" content="${escapeHtml(metadata.description)}">
		<title>${escapeHtml(metadata.title)}</title>
		${faqJsonLd}
	`;
}

function replaceHead(html, metadata) {
	const seoTags = /<title>[\s\S]*?<\/title>|<meta\s+(?:name|property)="(?:description|robots|theme-color|og:[^"]+|twitter:[^"]+)"[^>]*>|<link\s+rel="(?:canonical|alternate)"[^>]*>/g;
	return html.replace(seoTags, "").replace("</head>", `${headMarkup(metadata)}\n\t</head>`);
}

const vite = await createServer({
	configFile: resolve(root, "vite.config.ts"),
	server: { middlewareMode: true },
	appType: "custom",
});

try {
	const [{ default: App }, { getSeoPaths, seoMetadata, editorialMatches }] = await Promise.all([
		vite.ssrLoadModule("/src/react-app/App.tsx"),
		vite.ssrLoadModule("/src/react-app/seo-site.tsx"),
	]);
	const template = await readFile(resolve(outputDirectory, "index.html"), "utf8");
	const routes = getSeoPaths();
	const fixtureSlugs = new Set();
	for (const match of editorialMatches) {
		if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(match.slug) || fixtureSlugs.has(match.slug)) {
			throw new Error(`Invalid or duplicate editorial match slug: ${match.slug}`);
		}
		fixtureSlugs.add(match.slug);
		if (!match.timeA || !match.timeB || !match.liga || !match.mercado || !match.analise || !Number.isFinite(match.odd) || match.odd <= 0 || !Number.isFinite(Date.parse(match.dataHora))) {
			throw new Error(`Incomplete or invalid editorial match data: ${match.slug}`);
		}
		const sentenceCount = match.analise.split(/[.!?]+/).filter((sentence) => sentence.trim()).length;
		if (sentenceCount < 4 || sentenceCount > 8) {
			throw new Error(`Match analysis for ${match.slug} must contain 4–8 sentences.`);
		}
	}
	const seenTitles = new Set();

	for (const path of routes) {
		const metadata = seoMetadata(path);
		if (!metadata) throw new Error(`Missing SEO metadata for ${path}`);
		if (metadata.title.length < 50 || metadata.title.length > 60) {
			throw new Error(`SEO title for ${path} must be 50–60 characters; received ${metadata.title.length}.`);
		}
		if (metadata.description.length < 140 || metadata.description.length > 160) {
			throw new Error(`SEO description for ${path} must be 140–160 characters; received ${metadata.description.length}.`);
		}
		if (seenTitles.has(metadata.title)) throw new Error(`Duplicate SEO title: ${metadata.title}`);
		seenTitles.add(metadata.title);
		const appMarkup = renderToString(createElement(
			StaticRouter,
			{ location: path },
			createElement(App),
		));
		if ((appMarkup.match(/<h1\b/g) ?? []).length !== 1) {
			throw new Error(`Expected exactly one H1 in the prerendered route ${path}.`);
		}
		const html = replaceHead(template, metadata).replace(
			'<div id="root"></div>',
			`<div id="root">${appMarkup}</div>`,
		);
		const outputFile = path === "/"
			? resolve(outputDirectory, "index.html")
			: resolve(outputDirectory, `${path.slice(1)}.html`);
		await mkdir(dirname(outputFile), { recursive: true });
		await writeFile(outputFile, html);
	}

	const sitemapUrls = routes.map((path) => {
		const priority = path === "/" ? "1.0"
			: ["/hoje", "/amanha", "/resultados"].includes(path) ? "0.9"
				: ["/guia-completo", "/comparacao"].includes(path) ? "0.8" : "0.7";
		const changefreq = ["/hoje", "/amanha", "/resultados"].includes(path) ? "daily" : "weekly";
		return `  <url><loc>${escapeXml(`${origin}${path}`)}</loc><changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;
	}).join("\n");
	const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}\n</urlset>\n`;
	await writeFile(resolve(outputDirectory, "sitemap.xml"), sitemap);
	await writeFile(resolve(outputDirectory, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${origin}/sitemap.xml\n`);
} finally {
	await vite.close();
}
