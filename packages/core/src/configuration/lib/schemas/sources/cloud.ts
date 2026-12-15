import z from 'zod';

export const cloud_source_schema = z.object({
	type: z.literal('cloud'),
	server: z.string(),
	secret: z.string(),
});
