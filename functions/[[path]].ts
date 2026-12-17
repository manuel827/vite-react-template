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
