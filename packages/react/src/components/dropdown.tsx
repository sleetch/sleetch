import styles from '@sleetch/styles/components/dropdown.module.css';
import clsx from 'clsx';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';

export interface DropdownItem {
	key: string;
	label: ReactNode;
	description?: ReactNode;
	icon?: ReactNode;
	onClick?: () => void;
	href?: string;
	/** Renders in a distinct (accent) style, for the primary action. */
	featured?: boolean;
}

export interface DropdownProps {
	label: ReactNode;
	/** Accessible name for the trigger, when `label` is not text. */
	ariaLabel?: string;
	items: DropdownItem[];
	align?: 'start' | 'end';
	/** Applied to the trigger button, so callers can size it. */
	buttonClassName?: string;
	className?: string;
}

export function Dropdown({ label, ariaLabel, items, align = 'start', buttonClassName, className }: DropdownProps) {
	const [open, setOpen] = useState(false);
	const rootRef = useRef<HTMLDivElement>(null);
	const menuId = useId();

	useEffect(() => {
		if (!open) return;

		const onPointerDown = (e: PointerEvent) => {
			if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
		};
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') setOpen(false);
		};
		const onBlur = () => setOpen(false);

		document.addEventListener('pointerdown', onPointerDown);
		document.addEventListener('keydown', onKeyDown);
		window.addEventListener('resize', onBlur);
		return () => {
			document.removeEventListener('pointerdown', onPointerDown);
			document.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('resize', onBlur);
		};
	}, [open]);

	return (
		<div ref={rootRef} className={clsx(styles.root, className)}>
			<button
				type="button"
				className={clsx(styles.trigger, buttonClassName)}
				aria-label={ariaLabel}
				aria-haspopup="menu"
				aria-expanded={open}
				aria-controls={menuId}
				data-open={open || undefined}
				onClick={() => setOpen((o) => !o)}
			>
				{label}
				<svg viewBox="0 0 16 16" className={styles.caret} aria-hidden="true">
					<path d="M4 6l4 4 4-4" />
				</svg>
			</button>

			{open && (
				<div id={menuId} role="menu" className={clsx(styles.menu, styles[align])}>
					{items.map((item) => (
						<div key={item.key}>
							{item.href ? (
								<a
									role="menuitem"
									href={item.href}
									target="_blank"
									rel="noreferrer"
									className={clsx(styles.item, item.featured && styles.featured)}
									onClick={() => setOpen(false)}
								>
									<ItemBody item={item} />
								</a>
							) : (
								<button
									role="menuitem"
									type="button"
									className={clsx(styles.item, item.featured && styles.featured)}
									onClick={() => {
										item.onClick?.();
										setOpen(false);
									}}
								>
									<ItemBody item={item} />
								</button>
							)}
						</div>
					))}
				</div>
			)}
		</div>
	);
}

function ItemBody({ item }: { item: DropdownItem }) {
	return (
		<>
			{item.icon && <span className={styles.itemIcon}>{item.icon}</span>}
			<span className={styles.itemText}>
				<span className={styles.itemLabel}>{item.label}</span>
				{item.description && <span className={styles.itemDescription}>{item.description}</span>}
			</span>
		</>
	);
}
