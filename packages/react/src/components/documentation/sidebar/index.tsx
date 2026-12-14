import type { tree_object } from '@sleetch/core/compiler';
import styles from '@sleetch/styles/components/documentation/sidebar/index.module.css';
import clsx from 'clsx';
import { useDocumentationContext } from 'packages/react/src/contexts/documentation';
import type { BaseHTMLAttributes, ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';

export interface DocumentationSidebarProps extends BaseHTMLAttributes<HTMLBaseElement> { }

export function DocumentationSidebar({ className, children, ...props }: DocumentationSidebarProps) {
	const { is_sidebar_open, close_sidebar, tree } = useDocumentationContext();

	// Lock page scroll and allow Escape to close while the drawer is open.
	useEffect(() => {
		if (!is_sidebar_open) return;
		const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && close_sidebar();
		document.body.style.overflow = 'hidden';
		window.addEventListener('keydown', onKeyDown);
		return () => {
			document.body.style.overflow = '';
			window.removeEventListener('keydown', onKeyDown);
		};
	}, [is_sidebar_open, close_sidebar]);

	return (
		<>
			{is_sidebar_open && <div className={styles.overlay} onClick={close_sidebar} aria-hidden="true" />}
			<aside className={clsx(styles.sidebar, is_sidebar_open && styles['sidebar-open'], className)} {...props}>
				<nav className={styles.nav}>
					<SidebarTree nodes={tree} onLinkClick={close_sidebar} />
				</nav>
				{children}
			</aside>
		</>
	);
}

type category_node = Extract<tree_object, { type: 'category' }>;

/* ── Helpers ──────────────────────────────────────────────────────────── */

function getOrder(node: tree_object): number {
	if (node.type === 'data') return Number.POSITIVE_INFINITY;
	return (node.frontmatter as { order?: number } | undefined)?.order ?? Number.POSITIVE_INFINITY;
}

/** Stable sort by frontmatter `order`; nodes without one keep their original position, after the ordered ones. */
function sortNodes(nodes: tree_object[]): tree_object[] {
	return nodes
		.map((node, index) => ({ node, index, order: getOrder(node) }))
		.sort((a, b) => (a.order === b.order ? a.index - b.index : a.order - b.order))
		.map(({ node }) => node);
}

const resolveTitle = (title: string | undefined, fallbackPath: string) => (title && title !== 'No title.' ? title : fallbackPath);

/* ── The flower marker: same petal as the page TOC mascot ────────────── */
const PETAL = 'M0 0C-1.6-2.2-4.4-5.4-3.6-8.2C-3-10.4 3-10.4 3.6-8.2C4.4-5.4 1.6-2.2 0 0Z';
const PETAL_ANGLES = [0, 72, 144, 216, 288];
const EYES = [-1, 1];

type mark_state = 'dot' | 'active';

function Mark({ state }: { state: mark_state }) {
	return (
		<span className={styles.mark} data-state={state} aria-hidden="true">
			<svg viewBox="-11 -11 22 22" className={styles.bloom}>
				<circle r={7} className={styles.halo} />
				{PETAL_ANGLES.map((angle) => (
					<g key={angle} transform={`rotate(${angle})`}>
						<path d={PETAL} className={styles.petal} />
					</g>
				))}
				<circle r={4} className={styles.core} />
				<g className={styles.face}>
					{EYES.map((side) => (
						<g key={side} className={styles.eye}>
							<ellipse cx={side * 2.9} rx={2.4} ry={3} className={styles['eye-white']} />
							<circle cx={side * 2.9 + 0.5} cy={0.4} r={1.25} className={styles.pupil} />
						</g>
					))}
				</g>
			</svg>
		</span>
	);
}

/* ── Chevron: the inline toggle control for categories ─────────────── */

function ChevronGlyph() {
	return (
		<svg viewBox="0 0 16 16" className={styles.chevron} aria-hidden="true">
			<path d="M6 4l4 4-4 4" />
		</svg>
	);
}

function Chevron({ expanded, onClick }: { expanded: boolean; onClick: () => void }) {
	return (
		<button
			type="button"
			className={styles.toggle}
			data-state={expanded ? 'open' : 'closed'}
			aria-label={expanded ? 'Collapse' : 'Expand'}
			aria-expanded={expanded}
			onClick={onClick}
		>
			<ChevronGlyph />
		</button>
	);
}

/** A non-interactive chevron placeholder, keeping label alignment across rows. */
/** A non-interactive chevron placeholder is no longer used. */

/* ── Tree ─────────────────────────────────────────────────────────────── */

interface SidebarTreeProps {
	nodes: tree_object[];
	onLinkClick?: () => void;
}

function SidebarTree({ nodes, onLinkClick }: SidebarTreeProps) {
	const { icon_transformer, current_path } = useDocumentationContext();
	const sorted = useMemo(() => sortNodes(nodes), [nodes]);

	return (
		<ul className={styles.list}>
			{sorted.map((node) => {
				if (node.type === 'category') {
					return <CategoryItem key={node.path} category={node} onLinkClick={onLinkClick} />;
				}
				if (node.type !== 'page') return null;

				const active = node.path === current_path;
				return (
					<li key={node.path} className={styles.item}>
						<div className={styles.row}>
							{active ? <Mark state="active" /> : <span className={styles.markSpacer} aria-hidden="true" />}
							<NodeLink
								path={node.path}
								title={resolveTitle(node.frontmatter.title, node.path)}
								icon={icon_transformer(node.frontmatter.icon)}
								active={active}
								onClick={onLinkClick}
							/>
						</div>
					</li>
				);
			})}
		</ul>
	);
}

interface NodeLinkProps {
	path: string;
	title: string;
	icon?: ReactNode;
	active?: boolean;
	category?: boolean;
	onClick?: () => void;
}

function NodeLink({ path, title, icon, active, category, onClick }: NodeLinkProps) {
	const { path_transformer, language } = useDocumentationContext();

	return (
		<a
			href={path_transformer({ language, path })}
			className={clsx(styles.link, category && styles.category, active && styles.active)}
			aria-current={active ? 'page' : undefined}
			onClick={onClick}
		>
			{icon && <span className={styles.icon}>{icon}</span>}
			<span className={styles.label}>{title}</span>
		</a>
	);
}

interface CategoryItemProps {
	category: category_node;
	onLinkClick?: () => void;
}

function CategoryItem({ category, onLinkClick }: CategoryItemProps) {
	const { icon_transformer, current_path } = useDocumentationContext();
	const [open, setOpen] = useState(true);

	const { page, children } = category;
	const count = children.length;
	const hasChildren = count > 0;
	const indexActive = page ? page.path === current_path : false;
	const title = category.frontmatter?.title ?? (page ? resolveTitle(page.frontmatter.title, category.path) : category.path);
	const icon = icon_transformer(category.frontmatter?.icon ?? page?.frontmatter?.icon);
	const toggle = () => setOpen((o) => !o);

	return (
		<li className={styles.item}>
			<div className={styles.row}>
				{hasChildren ? (
					<Chevron expanded={open} onClick={toggle} />
				) : indexActive ? (
					<Mark state="active" />
				) : (
					<span className={styles.markSpacer} aria-hidden="true" />
				)}
				{page ? (
					<NodeLink path={page.path} title={title} icon={icon} active={indexActive} category onClick={onLinkClick} />
				) : (
					<button
						type="button"
						className={clsx(styles.link, styles.category)}
						aria-expanded={hasChildren ? open : undefined}
						disabled={!hasChildren}
						onClick={toggle}
					>
						{icon && <span className={styles.icon}>{icon}</span>}
						<span className={styles.label}>{title}</span>
					</button>
				)}
			</div>

			{hasChildren && (
				<div className={clsx(styles.collapse, open && styles['collapse-open'])}>
					<div className={styles['collapse-inner']}>
						<SidebarTree nodes={children} onLinkClick={onLinkClick} />
					</div>
				</div>
			)}
		</li>
	);
}
