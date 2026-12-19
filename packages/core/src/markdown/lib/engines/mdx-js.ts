import { compile } from '@mdx-js/mdx';
import type { PluggableList } from 'unified';
import { get_configuration } from '@/configuration';
import { rehype_code_copy_plugin } from '@/markdown/lib/plugins/rehype/code-copy';
import { rehype_table_wrapper_plugin } from '@/markdown/lib/plugins/rehype/table';
import { remark_anchors_plugin } from '@/markdown/lib/plugins/remark/anchors';
import { remark_gfm_plugin } from '@/markdown/lib/plugins/remark/gfm';
import type { parser } from '@/markdown/types/engine';

export const mdx_js: parser = async (content: string) => {
	const remarkPlugins: PluggableList = [[remark_anchors_plugin], [remark_gfm_plugin]];
	const rehypePlugins: PluggableList = [[rehype_table_wrapper_plugin]];
	const configuration = get_configuration();
	if (configuration.markdown.plugins.mermaid) {
		const { rehype_mermaid_plugin } = await import('@/markdown/lib/plugins/rehype/mermaid');
		rehypePlugins.push([rehype_mermaid_plugin]);
	}
	if (configuration.markdown.plugins.syntax_highlighting) {
		const { rehype_shiki_plugin } = await import('@/markdown/lib/plugins/rehype/shiki');
		rehypePlugins.push([rehype_shiki_plugin]);
	}
	if (configuration.markdown.plugins.latex) {
		const { remark_math_plugin } = await import('@/markdown/lib/plugins/remark/math');
		const { rehype_katex_plugin } = await import('@/markdown/lib/plugins/rehype/katex');
		remarkPlugins.push([remark_math_plugin]);
		rehypePlugins.push([rehype_katex_plugin]);
	}
	rehypePlugins.push([rehype_code_copy_plugin]);
	const compiled = await compile(content, {
		outputFormat: 'function-body',
		//	baseUrl: pathToFileURL(`${ROOT_FOLDER}/`).href,
		remarkPlugins,
		rehypePlugins,
	});
	return { type: 'module', code: String(compiled) };
};
