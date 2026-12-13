// transformerTwoslashCompletionLine AI Generated

import {
	transformerMetaHighlight,
	transformerMetaWordHighlight,
	transformerNotationDiff,
	transformerNotationErrorLevel,
	transformerNotationFocus,
	transformerNotationHighlight,
	transformerNotationWordHighlight,
} from '@shikijs/transformers';
import { rendererRich, transformerTwoslash } from '@shikijs/twoslash';
import type { ShikiTransformer } from 'shiki';

export function transformerTitle(): ShikiTransformer {
	return {
		name: 'sleetch:title',
		pre(node) {
			const raw = this.options.meta?.__raw;
			const match = raw?.match(/title=["']([^"']+)["']/);
			if (!match) return;
			this.addClassToHast(node, 'has-title');
			node.children.unshift({
				type: 'element',
				tagName: 'div',
				properties: { class: 'code-title' },
				children: [{ type: 'text', value: match[1] }],
			});
		},
	};
}

export function transformerLineNumbers(): ShikiTransformer {
	return {
		name: 'sleetch:line-numbers',
		pre(node) {
			const raw = this.options.meta?.__raw;
			if (!raw?.match(/(?:^|\s)lineNumbers(?:\s|$)/)) return;

			this.addClassToHast(node, 'line-numbers');
		},
	};
}

function parseRangeString(rangeStr: string): number[] {
	const result: number[] = [];
	for (const part of rangeStr.split(',')) {
		if (part.includes('-')) {
			const [start, end] = part.split('-').map(Number);
			for (let i = start; i <= end; i++) result.push(i);
		} else {
			result.push(Number(part));
		}
	}
	return result;
}

function hastClassName(node: { properties?: Record<string, unknown> }): string[] {
	const cls = node.properties?.class ?? node.properties?.className;
	if (typeof cls === 'string') return cls.split(/\s+/);
	if (Array.isArray(cls)) return cls.map(String);
	return [];
}

function hastIs(node: unknown, tagName: string, className?: string): boolean {
	const el = node as { type?: string; tagName?: string; properties?: Record<string, unknown> };
	if (el?.type !== 'element' || el.tagName !== tagName) return false;
	return !className || hastClassName(el).includes(className);
}

export function transformerTwoslashCompletionLine(): ShikiTransformer {
	return {
		name: 'sleetch:twoslash-completion-line',
		pre(node) {
			const code = node.children.find((child) => hastIs(child, 'code'));
			if (!code) return;

			const lines = (code as { children: unknown[] }).children;
			for (let i = 0; i < lines.length; i++) {
				const line = lines[i];
				if (!hastIs(line, 'span', 'line')) continue;
				let indent = 0;
				let popup: unknown | undefined;
				const walk = (el: { children?: unknown[] }): boolean => {
					const children = el.children ?? [];
					for (let c = 0; c < children.length; c++) {
						const child = children[c];
						if (hastIs(child, 'span', 'twoslash-completion-cursor')) {
							popup = (child as { children: unknown[] }).children.find((n) =>
								hastIs(n, 'ul', 'twoslash-completion-list'),
							);
							if (popup) {
								children.splice(c, 1);
								return true;
							}
							continue;
						}
						const node = child as { type?: string; value?: string; children?: unknown[] };
						if (node?.type === 'text') {
							indent += node.value?.length ?? 0;
						} else if (node?.type === 'element' && !isPopupNode(node as never) && walk(node)) {
							return true;
						}
					}
					return false;
				};
				walk(line as { children?: unknown[] });
				if (!popup) continue;
				const spaces = ' '.repeat(indent);
				lines.splice(i + 1, 0, {
					type: 'element',
					tagName: 'div',
					properties: { class: 'twoslash-meta-line twoslash-completion-line' },
					children: [{ type: 'text', value: spaces }, popup],
				});
				i++;
			}
		},
	};
}

function isPopupNode(el: { properties?: Record<string, unknown> }): boolean {
	return hastClassName(el).some((c) => c.startsWith('twoslash-popup'));
}

export function transformerMetaDiff(): ShikiTransformer {
	return {
		name: 'sleetch:meta-diff',
		line(node, line) {
			const raw = this.options.meta?.__raw;
			if (!raw) return;
			const insMatch = raw.match(/ins=["']?([\d,-]+)["']?/);
			const delMatch = raw.match(/del=["']?([\d,-]+)["']?/);
			if (insMatch && parseRangeString(insMatch[1]).includes(line)) {
				this.addClassToHast(node, ['diff', 'add']);
			}
			if (delMatch && parseRangeString(delMatch[1]).includes(line)) {
				this.addClassToHast(node, ['diff', 'remove']);
			}
		},
	};
}

const renderer = rendererRich({
	queryRendering: 'line',
});

export const shiki_transformers = [
	transformerTwoslash({
		explicitTrigger: true,
		renderer,
	}),
	transformerTwoslashCompletionLine(),
	transformerTitle(), // title="src/index.ts"
	transformerLineNumbers(),
	transformerMetaHighlight(), // {1,3}
	transformerMetaWordHighlight(), // /pattern/
	transformerMetaDiff(), // ins={3} del={1}
	transformerNotationDiff(), // [!code ++] / [!code --]
	transformerNotationHighlight(), // [!code highlight]
	transformerNotationWordHighlight(), // [!code word:xxx]
	transformerNotationFocus(), // [!code focus]
	transformerNotationErrorLevel(), // [!code error] / [!code warning]
];
