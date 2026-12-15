import z from 'zod';

export const git_file_system_source_schema = z.object({
	type: z.literal('git-file-system'),
	url: z.string(),
	secret: z.string().optional(),
	language: z.string().optional(),
	branch: z.string().optional(),
});
