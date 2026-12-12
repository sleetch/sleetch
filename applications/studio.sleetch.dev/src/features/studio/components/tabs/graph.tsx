// Half-AI Generated

import type { tree_object } from '@sleetch/core/compiler';
import { ScanBox } from 'lucide-react';
import { lazy, type RefObject, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ForceGraphMethods, LinkObject, NodeObject } from 'react-force-graph-2d';
import { useSleeky } from '@/shared/components/use-sleeky';
import { useClientStore } from '@/shared/stores/client';

const ForceGraph2D = lazy(() => import('react-force-graph-2d'));

type page_object = Extract<tree_object, { type: 'page' }>;
type category_object = Extract<tree_object, { type: 'category' }>;

type node_type = 'language' | 'category' | 'page';
type graph_node = { id: string; name: string; path: string; type: node_type; x?: number; y?: number };
type graph_link = { source: string; target: string };
type graph_data = { nodes: graph_node[]; links: graph_link[] };

const NODE_REL_SIZE = 7;
const CHARGE_STRENGTH = -400;
const LABEL_OFFSET = 3;
const PAGE_LABEL_MIN_SCALE = 0.6;

const NODE_CONFIG: Record<node_type, { val: number; color: string; labelColor: string; labelSize: number; radius: number; linkDistance: number }> = {
	language: { val: 10, color: '#3D88CC', labelColor: '#3D88CC', labelSize: 14, radius: Math.sqrt(10) * NODE_REL_SIZE, linkDistance: 180 },
	category: { val: 5, color: '#7DE486', labelColor: '#7DE486', labelSize: 12, radius: Math.sqrt(5) * NODE_REL_SIZE, linkDistance: 120 },
	page: { val: 2, color: '#DCDCA0', labelColor: '#DCDCA0', labelSize: 11, radius: Math.sqrt(2) * NODE_REL_SIZE, linkDistance: 120 },
};

const node_val = (node: NodeObject) => NODE_CONFIG[(node as graph_node).type].val;
const node_color = (node: NodeObject) => NODE_CONFIG[(node as graph_node).type].color;
const link_color = (link: LinkObject) => NODE_CONFIG[(link.target as graph_node)?.type ?? 'page'].color;
const link_distance = (link: LinkObject) => NODE_CONFIG[(link.target as graph_node)?.type ?? 'page'].linkDistance;
const label_mode = () => 'after' as const;

function draw_label(node: NodeObject, ctx: CanvasRenderingContext2D, globalScale: number) {
	const { type, name, x, y } = node as graph_node;
	if (x === undefined || y === undefined) return;
	if (type === 'page' && globalScale < PAGE_LABEL_MIN_SCALE) return;
	const cfg = NODE_CONFIG[type];
	ctx.font = `${cfg.labelSize / globalScale}px sans-serif`;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'top';
	ctx.fillStyle = cfg.labelColor;
	ctx.fillText(name, x, y + cfg.radius + LABEL_OFFSET / globalScale);
}

function last_segment(path: string): string {
	return path.split('/').filter(Boolean).pop() ?? path;
}

function label_of(item: page_object | category_object): string {
	const title = item.frontmatter?.title;
	if (title) return title;
	if (item.type === 'category' && item.page?.frontmatter?.title) {
		return item.page.frontmatter.title;
	}
	return last_segment(item.path) || 'Untitled';
}

function build_graph(trees: Record<string, tree_object[]>): graph_data {
	const nodes: graph_node[] = [];
	const links: graph_link[] = [];
	const seen = new Set<string>();
	function add_node(id: string, name: string, path: string, type: node_type) {
		if (seen.has(id)) return;
		seen.add(id);
		nodes.push({ id, name, path, type });
	}
	function visit(items: tree_object[], parent_id: string, language: string) {
		for (const item of items) {
			if (item.frontmatter?.exclude) continue;
			const id = `${language}:${item.type}:${item.path}`;
			const is_page = item.type === 'page';
			add_node(id, label_of(item), item.path, is_page ? 'page' : 'category');
			links.push({ source: id, target: parent_id });
			if (!is_page) visit(item.children, id, language);
		}
	}
	for (const language in trees) {
		const language_id = `lang:${language}`;
		add_node(language_id, language, language, 'language');
		visit(trees[language], language_id, language);
	}
	return { nodes, links };
}

export function Graph() {
	const trees = useClientStore((s) => s.trees);
	const containerRef = useRef<HTMLDivElement>(null);
	const fitted_for = useRef<graph_data | null>(null);
	const [size, setSize] = useState({ width: 0, height: 0 });
	const [zoom, setZoom] = useState(100);
	const graphRef = useMemo<RefObject<ForceGraphMethods | undefined>>(() => {
		let graph: ForceGraphMethods | undefined;
		return {
			get current() {
				return graph;
			},
			set current(value) {
				graph = value;
				if (!value) return;
				value.d3Force('link')?.distance(link_distance);
				value.d3Force('charge')?.strength(CHARGE_STRENGTH);
				value.d3ReheatSimulation();
			},
		};
	}, []);

	const graphData = useMemo(() => build_graph(trees), [trees]);
	const handle_engine_stop = useCallback(() => {
		if (fitted_for.current === graphData) return;
		fitted_for.current = graphData;
		graphRef.current?.zoomToFit(400, 60);
	}, [graphData, graphRef]);
	const handle_zoom = useCallback(({ k }: { k: number }) => {
		setZoom(Math.round(k * 100));
	}, []);
	const handle_recenter = useCallback(() => {
		graphRef.current?.zoomToFit(400, 60);
	}, [graphRef]);
	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;
		const observer = new ResizeObserver(([entry]) => {
			const width = Math.round(entry.contentRect.width);
			const height = Math.round(entry.contentRect.height);
			setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
		});
		observer.observe(container);
		return () => observer.disconnect();
	}, []);

	const { Component, set_cursor_position } = useSleeky({ lerp_amount: 0.5 });

	return (
		<div className="flex w-full h-full min-w-0 gap-3" onMouseMove={(e) => {
			set_cursor_position({ x: e.clientX, y: e.clientY });
		}}
			onMouseLeave={(_e) => {
				set_cursor_position({ x: 0, y: 0 });
			}}
		>
			<div ref={containerRef} className="relative flex-1 min-w-0 h-full overflow-hidden rounded-xl">
				{size.width > 0 && size.height > 0 && (
					<Suspense fallback={null}>
						<ForceGraph2D
							ref={graphRef}
							width={size.width}
							height={size.height}
							graphData={graphData}
							nodeRelSize={NODE_REL_SIZE}
							nodeLabel="path"
							nodeVal={node_val}
							nodeColor={node_color}
							linkColor={link_color}
							nodeCanvasObjectMode={label_mode}
							nodeCanvasObject={draw_label}
							warmupTicks={40}
							cooldownTime={4000}
							onZoom={handle_zoom}
							onEngineStop={handle_engine_stop}
						/>
					</Suspense>
				)}

				<button
					type="button"
					onClick={handle_recenter}
					title="Recentrer le graphe"
					className="absolute bottom-3 right-0 cursor-pointer flex items-center gap-2 rounded-lg bg-accent px-3 py-1.5 text-accent-foreground hover:bg-accent/80"
				>
					<ScanBox className="size-5" />
					<span className="min-w-[3ch] text-right tabular-nums text-sm">
						{zoom}%
					</span>
				</button>
			</div>

			<div className="h-full w-100 shrink-0 p-3">
				<div className="size-full bg-secondary rounded-lg flex flex-col items-center justify-center gap-4">
					<Component className="size-30" />
					<p>Upcoming feature:<i> Realtime Visual AI chat MCP</i></p>
				</div>
			</div>
		</div>
	);
}
