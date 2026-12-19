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
}

export function Slot({ children, className }: SlotProps) {
	return <div className={clsx(styles.slot, className)}>{children}</div>;
}
