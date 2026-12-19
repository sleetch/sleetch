import type { page_module } from '@sleetch/core/compiler';
import styles from '@sleetch/styles/components/documentation/toc/index.module.css';
import clsx from 'clsx';
import { type BaseHTMLAttributes, type CSSProperties, useEffect, useMemo, useRef } from 'react';

export interface DocumentationTocProps extends BaseHTMLAttributes<HTMLBaseElement> {
	page: page_module['default'];
	title?: string;
	topOffset?: number;
	/** Any CSS color. Defaults to the Sleetch primary color. */
	accent?: string;
}

type TocItem = page_module['default']['toc'][number];

/* ── Geometry (px, must match the css module expectations) ─────────────── */
const LANE = 16; // horizontal shift of the line per heading level
const PAD = 12; // space left/right of the outermost lanes
const TEXT_GAP = 22; // distance between the line and a title
const JOG = 0.7; // how much of the gap between two titles a sideways kink may use
const CORNER = 2.6; // rounding of each corner

/* ── Feel ──────────────────────────────────────────────────────────────── */
const STIFFNESS = 220; // spring: higher = snappier
const DAMPING = 2 * Math.sqrt(STIFFNESS) * 0.8; // < 1 of critical = slight overshoot
const ROLL = 0.7; // degrees the mascot's petals turn per px travelled
const READING_LINE = 0.3; // position of the "reading line" as a fraction of the viewport height

const ACCENT = 'var(--_sleetch-color-primary)';
const EYE_PUPIL = '#0a0a0a';

const PETAL = 'M0 0C-1.6-2.2-4.4-5.4-3.6-8.2C-3-10.4 3-10.4 3.6-8.2C4.4-5.4 1.6-2.2 0 0Z';
const PETAL_ANGLES = [0, 72, 144, 216, 288];
const EYE_SIDES = [-1, 1];

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Piecewise-linear map: finds x in xs, returns the matching value in ys. */
function interp(xs: number[], ys: number[], x: number) {
	const last = xs.length - 1;
	if (x <= xs[0]) return ys[0];
	if (x >= xs[last]) return ys[last];
	let i = 0;
	while (i < last - 1 && x > xs[i + 1]) i++;
	const t = (x - xs[i]) / (xs[i + 1] - xs[i] || 1);
	return ys[i] + (ys[i + 1] - ys[i]) * t;
}

/**
 * Turns raw heading levels into a continuous hierarchy: a heading is at most
 * one lane deeper than its closest shallower ancestor, whatever levels the author used.
 * h2 → h4 → h3 gives 0 → 1 → 1, and h4 → h2 gives 0 → 0.
 */
function depthsOf(toc: TocItem[]) {
	const stack: { level: number; depth: number }[] = [];

	return toc.map((item) => {
		// Pop everything that is not a strict ancestor of this heading.
		while (stack.length && stack[stack.length - 1].level >= item.level) stack.pop();

		const depth = stack.length ? stack[stack.length - 1].depth + 1 : 0;
		stack.push({ level: item.level, depth });

		return depth;
	});
}

/** Builds the rail: straight runs with a rounded diagonal kink in the gap wherever the level changes. */
function buildRail(xs: number[], ys: number[]) {
	let d = `M${xs[0]} ${ys[0]}`;
	const prefix = [0];

	for (let k = 0; k < xs.length - 1; k++) {
		const [x0, y0, x1, y1] = [xs[k], ys[k], xs[k + 1], ys[k + 1]];
		const dx = Math.abs(x1 - x0);
		let len = y1 - y0;

		if (dx === 0) {
			d += ` L${x1} ${y1}`;
		} else {
			const sx = Math.sign(x1 - x0);
			const h = Math.min(dx, len * JOG);
			const a = (y0 + y1) / 2 - h / 2;
			const b = a + h;
			const diag = Math.hypot(dx, h);
			const wx = (sx * dx) / diag;
			const wy = h / diag;

			const t = Math.min(CORNER, (a - y0) * 0.9, diag * 0.45);
			const theta = Math.atan2(dx, h);
			const r = t / Math.tan(theta / 2);

			d += ` L${x0} ${a - t}`;
			d += ` A${r} ${r} 0 0 ${sx < 0 ? 1 : 0} ${x0 + wx * t} ${a + wy * t}`;
			d += ` L${x1 - wx * t} ${b - wy * t}`;
			d += ` A${r} ${r} 0 0 ${sx > 0 ? 1 : 0} ${x1} ${b + t}`;
			d += ` L${x1} ${y1}`;

			len = a - t - y0 + 2 * r * theta + (diag - 2 * t) + (y1 - b - t);
		}

		prefix.push(prefix[k] + len);
	}

	return { d, prefix };
}

interface TocLinkStyle extends CSSProperties {
	'--depth'?: number;
}

export function DocumentationToc({
	className,
	children,
	page,
	title = 'On this page',
	topOffset = 80,
	accent = ACCENT,
	style,
	...props
}: DocumentationTocProps) {
	const toc = page.toc;
	const depths = useMemo(() => depthsOf(toc), [toc]);

	const navRef = useRef<HTMLElement>(null);
	const listRef = useRef<HTMLUListElement>(null);
	const gutterRef = useRef<HTMLDivElement>(null);
	const svgRef = useRef<SVGSVGElement>(null);

	useEffect(() => {
		const nav = navRef.current;
		const list = listRef.current;
		const gutter = gutterRef.current;
		const svg = svgRef.current;
		if (!nav || !list || !gutter || !svg || toc.length === 0) return;

		const part = (name: string) => svg.querySelector<SVGElement>(`[data-part="${name}"]`) as SVGElement;
		const parts = (name: string) => svg.querySelectorAll<SVGElement>(`[data-part="${name}"]`);
		const track = part('track') as SVGPathElement;
		const fill = part('fill') as SVGPathElement;
		const glow = part('glow') as SVGPathElement;
		const mascot = part('mascot');
		const body = part('body');
		const petals = part('petals');
		const pulse = part('pulse');
		const eyes = parts('eye');
		const pupils = parts('pupil');

		const n = toc.length;
		const rows = Array.from(list.children) as HTMLLIElement[];
		const links = rows.map((li) => li.firstElementChild as HTMLElement);
		const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
		let viewportH = window.innerHeight;
		const lineOffset = () => topOffset + viewportH * READING_LINE;

		const xs = [PAD + depths[0] * LANE, ...depths.map((d) => PAD + d * LANE), PAD + depths[n - 1] * LANE];
		const indices = range(n + 2);

		let ys: number[] = [];
		let docTops: number[] = [];
		let prefix: number[] = [];
		let rowTops: number[] = [];
		let rowBottoms: number[] = [];
		let height = 0;
		let total = 0;
		let railKey = '';
		let sampleXs: number[] = [];
		let sampleYs: number[] = [];
		let lastDocHeight = -1;

		let target = 0;
		let current = 0;
		let velocity = 0;
		let raf = 0;
		let docRaf = 0;
		let lastTime = 0;
		let currentIndex = -1;
		let lastLook = NaN;
		let lastDash = '';
		let lastMascot = '';
		let lastBody = '';
		let lastPetals = '';
		const states: string[] = [];

		/** Rail geometry: runs on resize and TOC list changes only, never on a scroll frame. */
		const measureRail = () => {
			const nextHeight = list.offsetHeight;
			const nextYs: number[] = [0];
			const nextTops: number[] = [];
			const nextBottoms: number[] = [];
			for (const li of rows) {
				const top = li.offsetTop;
				const bottom = top + li.offsetHeight;
				nextTops.push(top);
				nextBottoms.push(bottom);
				nextYs.push(top + li.offsetHeight / 2);
			}
			nextYs.push(nextHeight);

			const key = `${nextHeight}|${nextYs.join(',')}`;
			if (key === railKey) return;
			railKey = key;
			height = nextHeight;
			ys = nextYs;
			rowTops = nextTops;
			rowBottoms = nextBottoms;
			svg.setAttribute('height', String(height));

			const rail = buildRail(xs, ys);
			track.setAttribute('d', rail.d);
			fill.setAttribute('d', rail.d);
			glow.setAttribute('d', rail.d);

			// Single geometry pass per measure: total length plus a point lookup table,
			// so render() never calls the slow getPointAtLength() on a frame.
			total = fill.getTotalLength();
			const scale = total / (rail.prefix[n + 1] || 1);
			prefix = rail.prefix.map((v) => v * scale);

			const count = Math.max(2, Math.min(600, Math.ceil(total / 3)));
			sampleXs = new Array(count);
			sampleYs = new Array(count);
			for (let i = 0; i < count; i++) {
				const pt = fill.getPointAtLength((i / (count - 1)) * total);
				sampleXs[i] = pt.x;
				sampleYs[i] = pt.y;
			}
		};

		/** Heading positions: re-measured on resize and when the document height changes. */
		const measureDoc = () => {
			let prev = 0;
			const next: number[] = [0];
			for (const item of toc) {
				const el = document.getElementById(item.id);
				prev = Math.max(el ? el.getBoundingClientRect().top + window.scrollY : prev, prev + 1);
				next.push(prev);
			}
			const docHeight = document.documentElement.scrollHeight;
			next.push(Math.max(docHeight - viewportH + lineOffset(), prev + 1));
			docTops = next;
			lastDocHeight = docHeight;
		};

		/** Point on the rail at a given length, interpolated from the sample table. */
		const pointAt = (len: number) => {
			const last = sampleXs.length - 1;
			const t = clamp(len / total, 0, 1) * last;
			const i = Math.min(Math.floor(t), last - 1);
			const f = t - i;
			return {
				x: sampleXs[i] + (sampleXs[i + 1] - sampleXs[i]) * f,
				y: sampleYs[i] + (sampleYs[i + 1] - sampleYs[i]) * f,
			};
		};

		const computeTarget = () => interp(docTops, indices, window.scrollY + lineOffset());

		const render = (p: number) => {
			if (height === 0 || total === 0) return;
			const len = clamp(interp(indices, prefix, p), 0, total - 0.01);

			// Reads happen before any writes, so a frame never forces a reflow.
			const navScrollTop = nav.scrollTop;
			const navClientHeight = nav.clientHeight;

			const dash = `${len.toFixed(1)} ${(total + 20).toFixed(1)}`;
			if (dash !== lastDash) {
				lastDash = dash;
				fill.style.strokeDasharray = dash;
				glow.style.strokeDasharray = dash;
			}

			const pt = pointAt(len);
			const mascotTransform = `translate(${pt.x.toFixed(2)} ${pt.y.toFixed(2)})`;
			if (mascotTransform !== lastMascot) {
				lastMascot = mascotTransform;
				mascot.setAttribute('transform', mascotTransform);
			}

			if (!reduceMotion.matches) {
				const stretch = 1 + clamp(Math.abs(velocity) * 0.05, 0, 0.28);
				const bodyTransform = `scale(${(1 / stretch).toFixed(3)} ${stretch.toFixed(3)})`;
				if (bodyTransform !== lastBody) {
					lastBody = bodyTransform;
					body.setAttribute('transform', bodyTransform);
				}
				const petalsTransform = `rotate(${(len * ROLL).toFixed(1)})`;
				if (petalsTransform !== lastPetals) {
					lastPetals = petalsTransform;
					petals.setAttribute('transform', petalsTransform);
				}
			}

			const look = +(clamp(velocity * 0.35, -1, 1) * 1.3).toFixed(2);
			if (look !== lastLook) {
				lastLook = look;
				for (const pupil of pupils) pupil.setAttribute('transform', `translate(0.5 ${look})`);
			}

			const now = clamp(Math.round(p) - 1, 0, n - 1);
			for (let i = 0; i < n; i++) {
				const state = i === now ? 'current' : p >= i + 1 ? 'read' : 'unread';
				if (states[i] === state) continue;
				states[i] = state;
				links[i].dataset.state = state;
			}

			if (now === currentIndex) return;
			const first = currentIndex === -1;
			links[currentIndex]?.removeAttribute('aria-current');
			links[now].setAttribute('aria-current', 'location');
			currentIndex = now;

			if (!first && !reduceMotion.matches) {
				pulse.animate(
					[
						{ opacity: 0.7, transform: 'scale(0.8)' },
						{ opacity: 0, transform: 'scale(2.2)' },
					],
					{ duration: 520, easing: 'ease-out' },
				);
			}

			const top = rowTops[now];
			const bottom = rowBottoms[now];
			if (top < navScrollTop) nav.scrollTo({ top: top - 16, behavior: 'smooth' });
			else if (bottom > navScrollTop + navClientHeight) {
				nav.scrollTo({ top: bottom - navClientHeight + 16, behavior: 'smooth' });
			}
		};

		const tick = (time: number) => {
			const dt = Math.min((time - lastTime) / 1000, 1 / 30);
			lastTime = time;
			velocity += (STIFFNESS * (target - current) - DAMPING * velocity) * dt;
			current += velocity * dt;

			const settled = Math.abs(target - current) < 0.002 && Math.abs(velocity) < 0.01;
			if (settled) {
				current = target;
				velocity = 0;
				raf = 0;
			}
			render(current);
			if (!settled) raf = requestAnimationFrame(tick);
		};

		const retarget = () => {
			target = computeTarget();
			if (reduceMotion.matches) {
				current = target;
				velocity = 0;
				render(current);
			} else if (!raf) {
				lastTime = performance.now();
				raf = requestAnimationFrame(tick);
			}
		};

		const onResize = () => {
			viewportH = window.innerHeight;
			measureRail();
			measureDoc();
			retarget();
		};

		let blinkTimer = 0;
		let openTimer = 0;
		const setEyes = (closed: boolean) => {
			for (const eye of eyes) eye.classList.toggle(styles.blink, closed);
		};
		const blink = () => {
			setEyes(true);
			openTimer = window.setTimeout(() => setEyes(false), 130);
			blinkTimer = window.setTimeout(blink, 2200 + Math.random() * 3200);
		};
		if (!reduceMotion.matches) blinkTimer = window.setTimeout(blink, 1800);

		let scrubbing = false;
		const scrubTo = (clientY: number) => {
			const y = clamp(clientY - list.getBoundingClientRect().top, 0, height);
			window.scrollTo({ top: interp(ys, docTops, y) - lineOffset(), behavior: 'instant' });
		};

		measureRail();
		measureDoc();
		target = current = computeTarget();
		render(current);

		const ac = new AbortController();
		const { signal } = ac;
		let lastScrollY = window.scrollY;
		window.addEventListener(
			'scroll',
			() => {
				const y = window.scrollY;
				if (y === lastScrollY) return;
				lastScrollY = y;
				retarget();
			},
			{ passive: true, signal },
		);
		window.addEventListener('resize', onResize, { signal });
		gutter.addEventListener(
			'pointerdown',
			(e) => {
				scrubbing = true;
				gutter.setPointerCapture(e.pointerId);
				scrubTo(e.clientY);
			},
			{ signal },
		);
		gutter.addEventListener('pointermove', (e) => scrubbing && scrubTo(e.clientY), { signal });
		for (const type of ['pointerup', 'pointercancel']) {
			gutter.addEventListener(type, () => (scrubbing = false), { signal });
		}

		const resizeObserver = new ResizeObserver(() => {
			measureRail();
			retarget();
		});
		resizeObserver.observe(list);

		// Document height changes (images, fonts, expanded blocks) shift the headings.
		// Re-measure them in a rAF, never inside the observer callback itself.
		const docObserver = new ResizeObserver(() => {
			if (document.documentElement.scrollHeight === lastDocHeight) return;
			cancelAnimationFrame(docRaf);
			docRaf = requestAnimationFrame(() => {
				measureDoc();
				retarget();
			});
		});
		docObserver.observe(document.documentElement);

		return () => {
			ac.abort();
			resizeObserver.disconnect();
			docObserver.disconnect();
			cancelAnimationFrame(raf);
			cancelAnimationFrame(docRaf);
			clearTimeout(blinkTimer);
			clearTimeout(openTimer);
		};
	}, [toc, depths, topOffset]);

	if (toc.length === 0) return null;

	const svgWidth = PAD * 2 + Math.max(...depths) * LANE;

	return (
		<aside className={clsx(styles.default, className)} style={{ top: topOffset + 16, ...style }} {...props}>
			<h3 className={styles.title}>{title}</h3>
			<nav ref={navRef} aria-label={title} className={styles.nav}>
				<div className={styles.relative}>
					<div ref={gutterRef} aria-hidden="true" className={styles.gutter} style={{ width: svgWidth }}>
						<svg ref={svgRef} width={svgWidth} height={0} className={styles.svg}>
							<path data-part="track" fill="none" stroke="currentColor" strokeOpacity={0.18} strokeWidth={1.5} strokeLinejoin="round" />
							<path data-part="glow" fill="none" stroke={accent} strokeWidth={6} strokeOpacity={0.16} strokeLinecap="round" strokeLinejoin="round" />
							<path data-part="fill" fill="none" stroke={accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
							<g data-part="mascot">
								<circle data-part="pulse" r={10} fill="none" stroke={accent} strokeWidth={1.5} opacity={0} />
								<g data-part="body">
									<g data-part="petals" fill={accent}>
										{PETAL_ANGLES.map((angle) => (
											<path key={angle} d={PETAL} transform={`rotate(${angle})`} />
										))}
										<circle r={4} />
									</g>
									{EYE_SIDES.map((side) => (
										<g key={side} data-part="eye" className={styles.eye}>
											<ellipse cx={side * 2.9} cy={0} rx={2.4} ry={3} className={styles.eyeWhite} />
											<circle data-part="pupil" cx={side * 2.9} cy={0} r={1.25} fill={EYE_PUPIL} />
										</g>
									))}
								</g>
							</g>
						</svg>
					</div>
					<ul ref={listRef} className={styles.list}>
						{toc.map((item, i) => {
							const linkStyle: TocLinkStyle = { paddingLeft: PAD + depths[i] * LANE + TEXT_GAP };
							return (
								<li key={item.id} className={styles.item}>
									<a href={`#${item.id}`} title={item.title} className={styles.link} style={linkStyle}>
										{item.title}
									</a>
								</li>
							);
						})}
					</ul>
				</div>
			</nav>
		</aside>
	);
}
