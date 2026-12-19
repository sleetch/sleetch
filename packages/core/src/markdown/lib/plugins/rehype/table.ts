import type { Element, Root } from 'hast';
import type { Plugin } from 'unified';
import { visit } from 'unist-util-visit';

export const wrap_table_elements = (tree: Root) => {
	const targets: { node: Element; parent: { children: unknown[] }; index: number }[] = [];

	visit(tree, 'element', (node: Element, index, parent) => {
		if (node.tagName !== 'table' || index === undefined || !parent) return;
		targets.push({ node, parent, index });
	});

	for (const { node, parent, index } of targets) {
		parent.children[index] = {
			type: 'element',
			tagName: 'div',
			properties: { className: ['sleetch-markdown-table'] },
			children: [node],
		};
	}
};

export const rehype_table_wrapper_plugin: Plugin<[], Root> = () => wrap_table_elements;
