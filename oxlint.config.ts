import { defineConfig } from 'oxlint';
import { overrides, plugins, rules } from './configs/oxlint.js';

export default defineConfig({
	plugins,
	rules,
	overrides,
	options: {
		typeAware: true,
	},
	ignorePatterns: ['*.config.ts', '*.config.js', 'dist/'],
});
