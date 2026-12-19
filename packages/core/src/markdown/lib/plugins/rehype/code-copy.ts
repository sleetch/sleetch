import type { Element, Root } from 'hast';
import { toString as hast_to_string } from 'hast-util-to-string';
import type { Plugin } from 'unified';
import { visit } from 'unist-util-visit';

const code_block_class = 'sleetch-code-block';
const single_line_class = 'sleetch-code-block-single-line';
const copy_button_class = 'sleetch-code-copy';

const path = (d: string): Element => ({
	type: 'element',
	tagName: 'path',
	properties: { d },
	children: [],
});

const icon = (class_name: string, children: Element['children']): Element => ({
	type: 'element',
	tagName: 'svg',
	properties: {
		viewBox: '0 0 24 24',
		width: '16',
		height: '16',
		fill: 'none',
		stroke: 'currentColor',
		'stroke-width': '2',
		'stroke-linecap': 'round',
		'stroke-linejoin': 'round',
		'aria-hidden': 'true',
		className: [class_name],
	},
	children,
});

const create_copy_icon = () => icon('sleetch-code-copy-icon', [
	{
		type: 'element',
		tagName: 'rect',
		properties: { x: '9', y: '9', width: '12', height: '12', rx: '2' },
		children: [],
	},
	path('M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'),
]);
const create_check_icon = () => icon('sleetch-code-check-icon', [path('M20 6 9 17l-5-5')]);

const class_list = (node: Element): string[] => {
	const value = node.properties?.className ?? node.properties?.class;
	if (typeof value === 'string') return value.split(/\s+/).filter(Boolean);
	if (Array.isArray(value)) return value.map(String);
	return [];
};

const is_single_line_code = (code: Element): boolean => {
	const lines = code.children.filter(
		(child): child is Element =>
			child.type === 'element' && child.tagName === 'span' && class_list(child).includes('line'),
	);
	if (lines.length > 0) return lines.length === 1;
	return !hast_to_string(code).replace(/\n+$/, '').includes('\n');
};

export const add_code_copy_buttons = (tree: Root) => {
	const targets: { node: Element; code: Element; parent: { children: unknown[] }; index: number }[] = [];

	visit(tree, 'element', (node: Element, index, parent) => {
		if (node.tagName !== 'pre' || index === undefined || !parent) return;
		const code = node.children.find((child): child is Element => child.type === 'element' && child.tagName === 'code');
		if (!code) return;
		if (parent.type === 'element' && String(parent.properties?.className ?? '').includes(code_block_class)) return;
		targets.push({ node, code, parent, index });
	});

	for (const { node, code, parent, index } of targets) {
		const button: Element = {
			type: 'element',
			tagName: 'button',
			properties: {
				type: 'button',
				className: [copy_button_class],
				'aria-label': 'Copy code',
				'aria-live': 'polite',
				title: 'Copy code',
			},
			children: [create_copy_icon(), create_check_icon()],
		};
		const title = node.children.find(
			(child): child is Element =>
				child.type === 'element' && child.tagName === 'div' && String(child.properties?.class ?? child.properties?.className ?? '').includes('code-title'),
		);
		if (title) title.children.push(button);
		const single_line = !title && is_single_line_code(code);
		parent.children[index] = {
			type: 'element',
			tagName: 'div',
			properties: { className: single_line ? [code_block_class, single_line_class] : [code_block_class] },
			children: title ? [node] : [node, button],
		};
	}
};

export const rehype_code_copy_plugin: Plugin<[], Root> = () => add_code_copy_buttons;
