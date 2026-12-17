import { app } from "../src/worker";

type PagesEnvironment = {
	SUPABASE_URL: string;
	SUPABASE_ANON_KEY: string;
};

type PagesContext = {
	request: Request;
	env: PagesEnvironment;
	next(request?: RequestInfo, init?: RequestInit): Promise<Response>;
};

export async function onRequest(context: PagesContext) {
	const path = new URL(context.request.url).pathname;
	if (/^\/admin(?:\/|$)/.test(path)) {
		const response = await context.next(new Request(new URL("/", context.request.url)));
		if (!response.ok) return response;

		const html = (await response.text())
			.replace(/<div id="root">[\s\S]*(?=<\/body>)/, '<div id="root"></div>\n\t')
			.replace(/<title>[\s\S]*?<\/title>/, "<title>Administração | Soccer-Palpites</title>")
			.replace(/<meta name="description"[^>]*>/, '<meta name="description" content="Acesso restrito à gestão editorial do Soccer-Palpites.">')
			.replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex, nofollow">')
			.replace(/<link rel="canonical"[^>]*>\s*/g, "")
			.replace(/<link rel="alternate" hreflang="[^"]+"[^>]*>\s*/g, "");
		const headers = new Headers(response.headers);
		headers.delete("Content-Length");
		headers.delete("Content-Encoding");
		headers.delete("ETag");
		headers.set("Content-Type", "text/html; charset=utf-8");
		headers.set("Cache-Control", "no-store");
		headers.set("X-Robots-Tag", "noindex, nofollow");
		return new Response(html, { status: response.status, headers });
	}

	const handledByApp =
		path === "/sitemap.xml" ||
		path === "/robots.txt" ||
		path === "/api/" ||
		["/hoje", "/amanha", "/resultados"].includes(path) ||
		/^\/palpite\/[^/]+\/?$/.test(path) ||
		/^\/palpite\/[^/]+\/[^/]+\/?$/.test(path);

	if (!handledByApp) return context.next();

	return app.fetch(context.request, {
		...context.env,
		ASSETS: {
			fetch: (request: RequestInfo | URL, init?: RequestInit) => {
				const requestUrl = typeof request === "string" ? request : "url" in request ? request.url : request.href;
				const requestOptions = init ?? (typeof request !== "string" && "method" in request ? {
					method: request.method,
					headers: request.headers,
					body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
				} : undefined);
				const assetRequest = new Request(requestUrl, requestOptions);
				return context.next(assetRequest);
			},
		},
	});
}
