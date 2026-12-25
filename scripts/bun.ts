import { $ } from 'bun';
import * as v from 'valibot';
import {
	catalogRule,
	getEslintRules,
	oxlintRuleEntries,
	printRules,
	ruleId,
} from './rules.js';

const bunRule = v.object({
	...catalogRule.entries,
	id: v.string(),
	aliases: v.array(v.string()),
	modes: v.array(v.string()),
	type_aware: v.boolean(),
	deprecated: v.boolean(),
});

/** Index built-in rules by their canonical names and supported aliases. */
async function getCatalog() {
	const json: unknown =
		await $`${process.execPath} lint --no-script --rules -f json`.json();
	const rules = v.parse(v.pipe(v.array(bunRule), v.nonEmpty()), json);
	const catalog = new Map<string, v.InferOutput<typeof bunRule>>();
	for (const rule of rules) {
		if (!rule.modes.includes('native')) {
			continue;
		}

		catalog.set(`${rule.scope}/${rule.value}`, rule);
		for (const name of [rule.id, ...rule.aliases]) {
			catalog.set(ruleId(name), rule);
		}
	}

	return catalog;
}

// Older Bun versions can run the project's "lint" script even with --no-script.
const help = await $`${process.execPath} --help`.text();
if (!/^\s*lint\s/mu.test(Bun.stripANSI(help))) {
	throw new Error(
		`Bun ${Bun.version} does not include the built-in linter. Use Bun 1.5.0 or later.`,
	);
}

const [catalog, active] = await Promise.all([getCatalog(), getEslintRules()]);
for (const [name, setting] of oxlintRuleEntries) {
	const level = Array.isArray(setting) ? setting[0] : setting;
	if (!level || level === 'off' || level === 'allow') {
		continue;
	}

	const id = ruleId(name);
	const levels = active.get(id) ?? {};

	// The report has one Oxlint column, so keep the highest level across files.
	if (levels.Oxlint !== 'error') {
		levels.Oxlint = level === 'warn' || level === 1 ? 'warn' : 'error';
	}

	active.set(id, levels);
}

printRules('Bun', active, catalog);
