import type { page_module } from '@sleetch/core/compiler';
import styles from '@sleetch/styles/components/documentation/page/header.module.css';
import clsx from 'clsx';
import { type BaseHTMLAttributes, useCallback, useState } from 'react';
import { Dropdown, type DropdownItem } from '../../dropdown';

export interface PageHeaderProps extends BaseHTMLAttributes<HTMLDivElement> {
	page: page_module['default'];
	/** Raw markdown source of the page, if known. Used by "Copy for LLM" / "View as markdown". */
	raw?: string;
	/** Absolute URL used to build the share / llms links. Defaults to the current location. */
	shareUrl?: string;
	/** Path to the site-wide llms.txt. Defaults to `/llms.txt`. */
	llmsUrl?: string;
}

/* ── Icons (inline, currentColor) ──────────────────────────────────────── */
const Icon = ({ children }: { children: React.ReactNode }) => (
	<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
		{children}
	</svg>
);

const CopyIcon = () => (
	<Icon>
		<rect x="9" y="9" width="12" height="12" rx="2" />
		<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
	</Icon>
);

const FileIcon = () => (
	<Icon>
		<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
		<path d="M14 2v6h6" />
	</Icon>
);

const BotIcon = () => (
	<Icon>
		<rect x="4" y="8" width="16" height="12" rx="2" />
		<path d="M12 8V4" />
		<circle cx="12" cy="3" r="1" />
		<path d="M9 13h.01M15 13h.01" />
	</Icon>
);

const ShareIcon = () => (
	<Icon>
		<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
		<path d="M16 6l-4-4-4 4" />
		<path d="M12 2v14" />
	</Icon>
);

const LinkIcon = () => (
	<Icon>
		<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" />
		<path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
	</Icon>
);

const ClaudeIcon = () => (
	<Icon>
		<path d="M12 3v18M3 8l18 8M3 16l18-8" />
	</Icon>
);

const ChatGPTIcon = () => (
	<Icon>
		<circle cx="12" cy="12" r="9" />
		<path d="M12 8v4l3 2" />
	</Icon>
);

const CheckIcon = () => (
	<Icon>
		<path d="M20 6L9 17l-5-5" />
	</Icon>
);

/* ── Helpers ───────────────────────────────────────────────────────────── */

const stripFrontmatter = (raw: string) => raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');

/** A plain-text rendition for LLMs: title, description, then body without frontmatter. */
function buildLlmText(page: page_module['default'], raw: string | undefined, url: string) {
	const title = page.frontmatter.title;
	const description = page.frontmatter.description;
	if (raw) {
		const body = stripFrontmatter(raw);
		return [`# ${title}`, description, '', body, '', `Source: ${url}`].filter((line) => line !== undefined).join('\n');
	}
	return [`# ${title}`, description, '', url].filter((line) => line !== undefined).join('\n');
}

async function copyText(text: string) {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return false;
	}
}

export function PageHeader({ page, raw, shareUrl, llmsUrl = '/llms.txt', className, children, ...props }: PageHeaderProps) {
	const [copied, setCopied] = useState<string | null>(null);

	const url = shareUrl ?? (typeof window !== 'undefined' ? window.location.href : '');
	const llmText = buildLlmText(page, raw, url);
	const markdown = raw ? stripFrontmatter(raw) : llmText;

	const flash = useCallback((key: string) => {
		setCopied(key);
		window.setTimeout(() => setCopied((c) => (c === key ? null : c)), 1600);
	}, []);

	const copyLlm = useCallback(async () => {
		if (await copyText(llmText)) flash('llm');
	}, [llmText, flash]);

	const copyPageUrl = useCallback(async () => {
		if (await copyText(url)) flash('url');
	}, [url, flash]);

	const askIn = (target: 'claude' | 'chatgpt') => {
		const prompt = `Read this documentation page and summarize the key points:\n\n${llmText}`;
		const link =
			target === 'claude'
				? `https://claude.ai/new?q=${encodeURIComponent(prompt)}`
				: `https://chatgpt.com/?q=${encodeURIComponent(prompt)}`;
		window.open(link, '_blank', 'noopener,noreferrer');
	};

	const items: DropdownItem[] = [
		{
			key: 'copy',
			label: copied === 'llm' ? 'Copied to clipboard' : 'Copy page for LLM',
			description: 'Markdown, ready to paste into any model',
			icon: copied === 'llm' ? <CheckIcon /> : <CopyIcon />,
			onClick: copyLlm,
			featured: true,
		},
		{
			key: 'url',
			label: copied === 'url' ? 'Link copied' : 'Copy page link',
			description: 'Share this exact page',
			icon: copied === 'url' ? <CheckIcon /> : <LinkIcon />,
			onClick: copyPageUrl,
		},
		{
			key: 'claude',
			label: 'Ask in Claude',
			description: 'Open a chat pre-filled with this page',
			icon: <ClaudeIcon />,
			onClick: () => askIn('claude'),
		},
		{
			key: 'chatgpt',
			label: 'Ask in ChatGPT',
			description: 'Open a chat pre-filled with this page',
			icon: <ChatGPTIcon />,
			onClick: () => askIn('chatgpt'),
		},
		{
			key: 'llms',
			label: 'View llms.txt',
			description: 'The full documentation index for LLMs',
			icon: <BotIcon />,
			href: llmsUrl,
		},
		{
			key: 'raw',
			label: 'View as markdown',
			description: raw ? 'Open the raw source in a new tab' : 'Copy the text version',
			icon: <FileIcon />,
			onClick: raw ? () => openRaw(markdown) : copyLlm,
		},
	];

	return (
		<div className={clsx(styles.default, 'sleetch-markdown', className)} {...props}>
			<div className={styles.topline}>
				<h1 className={styles.title}>{page.frontmatter.title}</h1>
				<div className={styles.actions}>
					<button type="button" className={styles.primary} onClick={copyLlm} data-copied={copied === 'llm' || undefined}>
						{copied === 'llm' ? <CheckIcon /> : <CopyIcon />}
						<span>{copied === 'llm' ? 'Copied' : 'Copy for LLM'}</span>
					</button>
					<Dropdown
						label={
							<>
								<ShareIcon />
								<span>Share</span>
							</>
						}
						items={items}
						align="end"
						className={styles.dropdown}
						buttonClassName={styles.shareTrigger}
					/>
				</div>
			</div>
			{page.frontmatter.description && <p className={styles.description}>{page.frontmatter.description}</p>}
			{children}
			<hr className={styles.rule} />
		</div>
	);
}

function openRaw(markdown: string) {
	const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
	const objectUrl = URL.createObjectURL(blob);
	const win = window.open(objectUrl, '_blank', 'noopener,noreferrer');
	// Revoke after the tab has had a chance to load the blob.
	window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
	return win;
}
