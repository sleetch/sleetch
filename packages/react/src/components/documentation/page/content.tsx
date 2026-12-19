import { type MouseEvent, use } from 'react';
import '@sleetch/styles/markdown.css';
import '@sleetch/styles/katex.css';
import { run } from '@mdx-js/mdx';
import type { page_module } from '@sleetch/core/compiler';
import type { MDXComponents } from 'mdx/types';
import * as runtime from 'react/jsx-runtime';
import { Slot, Slots } from '../../slots';
import { Tab, Tabs } from '../../tabs';

const mdxCache = new Map<string, ReturnType<typeof compileMDX>>();

function compileMDX(code: string, baseUrl: string) {
	return run(code, {
		...runtime,
		baseUrl,
	});
}

function getCompiledMDX(code: string, baseUrl: string) {
	let promise = mdxCache.get(code);

	if (!promise) {
		promise = compileMDX(code, baseUrl);
		mdxCache.set(code, promise);
	}

	return promise;
}
async function handleCopyCode(event: MouseEvent<HTMLDivElement>) {
	const target = event.target;
	if (!(target instanceof Element)) return;

	const button = target.closest<HTMLButtonElement>('.sleetch-code-copy');
	if (!button) return;
	event.preventDefault();

	const code = button.closest('.sleetch-code-block')?.querySelector('pre code')?.textContent ?? '';
	try {
		await navigator.clipboard.writeText(code);
		button.dataset.copied = 'true';
		button.setAttribute('aria-label', 'Copied');
		button.title = 'Copied';
	} catch {
		button.setAttribute('aria-label', 'Copy failed');
		button.title = 'Copy failed';
	}
	window.setTimeout(() => {
		delete button.dataset.copied;
		button.setAttribute('aria-label', 'Copy code');
		button.title = 'Copy code';
	}, 1600);
}

export function PageContent({ page, components, baseUrl }: { page: page_module['default']; components?: MDXComponents; baseUrl: string }) {
	if (page.parsed.type === 'html') {
		return (
			<div className="sleetch-markdown" onClick={handleCopyCode}>
				<div dangerouslySetInnerHTML={{ __html: page.parsed.html }} />
			</div>
		);
	}

	const { default: Content } = use(getCompiledMDX(page.parsed.code, baseUrl));

	return (
		<div className="sleetch-markdown" onClick={handleCopyCode}>
			<Content baseUrl={baseUrl} components={{ Slot, Slots, Tab, Tabs, ...components }} />
		</div>
	);
}
