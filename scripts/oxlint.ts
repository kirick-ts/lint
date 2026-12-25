import { $ } from 'bun';
import * as v from 'valibot';
import { PATH } from '../src/utils.js';
import {
	catalogRule,
	getEslintRules,
	oxlintRuleEntries,
	printRules,
	ruleId,
} from './rules.js';

/** Read rule metadata from the project's installed Oxlint version. */
async function getCatalog() {
	const json: unknown = await $`bunx --no-install oxlint --rules --format json`
		.cwd(PATH)
		.json();
	const rules = v.parse(v.array(catalogRule), json);
	return new Map(rules.map((rule) => [`${rule.scope}/${rule.value}`, rule]));
}

const [catalog, remaining] = await Promise.all([
	getCatalog(),
	getEslintRules(),
]);

// Explicitly disabled Oxlint rules have already been reviewed too.
for (const [name] of oxlintRuleEntries) {
	remaining.delete(ruleId(name));
}

printRules('Oxlint', remaining, catalog);
