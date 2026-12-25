import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
	{ path: 'profile', renderMode: RenderMode.Client },
	{ path: 'practice/**', renderMode: RenderMode.Client },
	{ path: 'climb', renderMode: RenderMode.Client },
	{ path: 'world', renderMode: RenderMode.Client },
	{ path: '**', renderMode: RenderMode.Prerender },
];
