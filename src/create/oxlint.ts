/* eslint-disable jsdoc/require-jsdoc */

import fs from 'node:fs/promises';
import nodePath from 'node:path';
import { isFileExists } from '../utils.js';

function renderConfig(fields: string[]) {
	return [
		`import { ${fields.join(', ')} } from '@kirick/lint/oxlint';`,
		`import { defineConfig } from 'oxlint';`,
		'',
		'export default defineConfig({',
		...fields.map((field) => `\t${field},`),
		`\tignorePatterns: ['dist'],`,
		'});',
	].join('\n');
}

export async function createOxlintConfig(dir: string) {
	const path = nodePath.join(dir, 'oxlint.config.ts');
	const current = (await isFileExists(path))
		? await fs.readFile(path, 'utf8')
		: null;

	// Only upgrade an existing config if it still matches the previous template.
	if (
		current === null
		|| current.trimEnd().replaceAll('\r\n', '\n')
			=== renderConfig(['plugins', 'rules'])
	) {
		await fs.writeFile(
			path,
			renderConfig(['plugins', 'rules', 'overrides']),
			'utf8',
		);
	}

	// rename old config
	{
		const old_config_path = nodePath.join(dir, '.oxlintrc.json');
		if (await isFileExists(old_config_path)) {
			await fs.rename(
				old_config_path,
				nodePath.join(dir, '_MIGRATE_OLD_oxlintrc.json'),
			);
		}
	}
}
