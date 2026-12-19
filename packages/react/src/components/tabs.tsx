import styles from '@sleetch/styles/components/tabs.module.css';
import clsx from 'clsx';
import { Children, isValidElement, type KeyboardEvent, type ReactElement, type ReactNode, useId, useRef, useState } from 'react';

export interface TabProps {
	label: string;
	children?: ReactNode;
}

export function Tab({ children }: TabProps) {
	return <>{children}</>;
}

export interface TabsProps {
	children?: ReactNode;
	defaultIndex?: number;
	ariaLabel?: string;
	className?: string;
}

export function Tabs({ children, defaultIndex = 0, ariaLabel = 'Tabs', className }: TabsProps) {
	const tabs = Children.toArray(children).filter((child): child is ReactElement<TabProps> => isValidElement<TabProps>(child) && child.type === Tab);
	const [selectedIndex, setSelectedIndex] = useState(defaultIndex);
	const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
	const id = useId();
	const activeIndex = Math.min(Math.max(selectedIndex, 0), Math.max(tabs.length - 1, 0));

	if (tabs.length === 0) return null;

	const selectTab = (index: number, focus = false) => {
		setSelectedIndex(index);
		if (focus) tabRefs.current[index]?.focus();
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
		let nextIndex: number;
		switch (event.key) {
			case 'ArrowRight':
				nextIndex = (index + 1) % tabs.length;
				break;
			case 'ArrowLeft':
				nextIndex = (index - 1 + tabs.length) % tabs.length;
				break;
			case 'Home':
				nextIndex = 0;
				break;
			case 'End':
				nextIndex = tabs.length - 1;
				break;
			default:
				return;
		}
		event.preventDefault();
		selectTab(nextIndex, true);
	};

	return (
		<div className={clsx(styles.root, className)}>
			<div className={styles.list} role="tablist" aria-label={ariaLabel}>
				{tabs.map((tab, index) => {
					const selected = index === activeIndex;
					return (
						<button
							key={tab.key ?? index}
							ref={(element) => {
								tabRefs.current[index] = element;
							}}
							id={`${id}-tab-${index}`}
							type="button"
							role="tab"
							className={styles.tab}
							aria-selected={selected}
							aria-controls={`${id}-panel-${index}`}
							tabIndex={selected ? 0 : -1}
							onClick={() => selectTab(index)}
							onKeyDown={(event) => handleKeyDown(event, index)}
						>
							{tab.props.label}
						</button>
					);
				})}
			</div>
			{tabs.map((tab, index) => (
				<div
					key={tab.key ?? index}
					id={`${id}-panel-${index}`}
					role="tabpanel"
					className={styles.panel}
					aria-labelledby={`${id}-tab-${index}`}
					hidden={index !== activeIndex}
				>
					{tab.props.children}
				</div>
			))}
		</div>
	);
}
