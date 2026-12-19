import styles from '@sleetch/styles/components/slots.module.css';
import clsx from 'clsx';
import type { ReactNode } from 'react';

export interface SlotsProps {
	children?: ReactNode;
	className?: string;
}

export function Slots({ children, className }: SlotsProps) {
	return <div className={clsx(styles.root, className)}>{children}</div>;
}

export interface SlotProps {
	children?: ReactNode;
	className?: string;
	border?: boolean;
}

export function Slot({ children, className, border = false }: SlotProps) {
	return <div className={clsx(styles.slot, border && styles.bordered, className)}>{children}</div>;
}
