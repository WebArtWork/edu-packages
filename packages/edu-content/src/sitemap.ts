import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { type Company, PATHS, readJson } from './files.js';

const escapeXml = (value: string) =>
	value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&apos;');

/** Writes `sitemap.xml` and `robots.txt` into the built site. Pages marked `noindex` are left out. */
export async function writeSitemap(root: string): Promise<{ routes: number }> {
	const company = await readJson<Company>(root, PATHS.company);
	const siteUrl = company.siteUrl.replace(/\/$/, '');
	const lastmod = new Date().toISOString().slice(0, 10);
	// routes with parameters (/library/games/:id) have no single address
	const routes = Object.entries(company.pageSeo)
		.filter(([route, page]) => !route.includes(':') && !/noindex/i.test(page.robots ?? ''))
		.map(([route]) => route);
	const urls = routes.map(
		route =>
			`\t<url>\n\t\t<loc>${escapeXml(siteUrl + (route === '/' ? '' : route))}</loc>\n\t\t<lastmod>${lastmod}</lastmod>\n\t</url>`,
	);

	const dir = path.join(root, PATHS.built);
	await mkdir(dir, { recursive: true });
	await writeFile(
		path.join(dir, 'sitemap.xml'),
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
	);
	await writeFile(
		path.join(dir, 'robots.txt'),
		`User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
	);
	return { routes: routes.length };
}
