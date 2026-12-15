import z from 'zod';
import { cloud_source_schema } from './cloud';
import { file_system_source_schema } from './file-system';
import { git_file_system_source_schema } from './git-file-system';

export const source_schema = z.discriminatedUnion('type', [
	file_system_source_schema,
	cloud_source_schema,
	git_file_system_source_schema,
]);
export const sources_schema = z.array(source_schema).default([]);
