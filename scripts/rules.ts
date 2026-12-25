// oxlint-disable no-console

import { parseArgs } from 'node:util';
import { ESLint } from 'eslint';
import type { DummyRule } from 'oxlint';
import * as v from 'valibot';
import { overrides, rules as baseRules } from '../configs/oxlint.js';
import { PATH } from '../src/utils.js';

const FILE_TYPES = ['JS', 'TS', 'Vue'] as const;
const STATUSES = ['supported', 'nursery', 'unsupported'] as const;
const ESC = '\u{1B}';
const BEL = '\u{7}';
const HYPERLINK_PREFIX = `${ESC}]8;;`;

const { values } = parseArgs({
	options: { all: { type: 'boolean' } },
});

export const catalogRule = v.object({
	scope: v.string(),
	value: v.string(),
	category: v.nullable(v.string()),
	docs_url: v.string(),
});

type Rule = v.InferOutput<typeof catalogRule> & {
	type_aware?: boolean;
	deprecated?: boolean;
};

const eslintSetting = v.tuple([v.picklist([0, 1, 2])]);
const eslintConfig = v.object({ rules: v.record(v.string(), eslintSetting) });
type Levels = Partial<
	Record<(typeof FILE_TYPES)[number] | 'Oxlint', 'warn' | 'error'>
>;

/** Normalize core rules and local plugin aliases for both catalogs. */
export function ruleId(rule: string) {
	if (!rule.includes('/')) {
		return `eslint/${rule}`;
	}

	return rule
		.replace(/^(?:@typescript-eslint|ts)\//u, 'typescript/')
		.replace(/^n\//u, 'node/');
}

// Include file-specific rules even when their default level is off.
export const oxlintRuleEntries: [string, DummyRule | undefined][] = [
	...Object.entries(baseRules),
	...overrides.flatMap((override) => Object.entries(override.rules ?? {})),
];

/** Resolve the shared ESLint config once for each supported file type. */
export async function getEslintRules() {
	const { eslint } = await import('../configs/eslint.js');
	const linter = new ESLint({
		cwd: PATH,
		overrideConfigFile: true,
		overrideConfig: eslint,
	});
	const configs = await Promise.all(
		FILE_TYPES.map(async (type) => {
			const file = `src/example.${type.toLowerCase()}`;
			const { rules } = v.parse(
				eslintConfig,
				await linter.calculateConfigForFile(file),
			);
			return { type, rules };
		}),
	);

	const active = new Map<string, Levels>();
	for (const { type, rules } of configs) {
		for (const [name, [severity]] of Object.entries(rules)) {
			if (severity === 0) {
				continue;
			}

			const id = ruleId(name);
			const levels = active.get(id) ?? {};
			levels[type] = severity === 1 ? 'warn' : 'error';
			active.set(id, levels);
		}
	}

	return active;
}

/** Keep Oxlint levels separate from ESLint's file-specific levels. */
function source(levels: Levels) {
	if (!levels.Oxlint) {
		return 'ESLint';
	}

	return levels.JS || levels.TS || levels.Vue ? 'Both' : 'Oxlint';
}

/** Show supported rules first, then nursery, then optional unsupported rules. */
export function printRules(
	target: 'Bun' | 'Oxlint',
	active: Map<string, Levels>,
	catalog: ReadonlyMap<string, Rule>,
) {
	const groups = Object.groupBy(active, ([id]) => {
		const rule = catalog.get(id);
		if (!rule) {
			return 'unsupported';
		}

		return rule.category === 'nursery' ? 'nursery' : 'supported';
	});

	const rows = STATUSES.flatMap((status) => {
		if (status === 'unsupported' && !values.all) {
			return [];
		}

		const group = groups[status] ?? [];
		group.sort(([a], [b]) => a.localeCompare(b));
		return group.map(([id, levels]) => {
			const rule = catalog.get(id);
			return {
				Status: status,
				Rule:
					rule && process.stdout.isTTY
						? `${HYPERLINK_PREFIX}${rule.docs_url}${BEL}${id}${HYPERLINK_PREFIX}${BEL}`
						: id,
				...(target === 'Bun' && { Source: source(levels) }),
				JS: levels.JS ?? '-',
				TS: levels.TS ?? '-',
				Vue: levels.Vue ?? '-',
				...(target === 'Bun' && {
					Oxlint: levels.Oxlint ?? '-',
					Notes: [
						rule?.type_aware && 'type-aware',
						rule?.deprecated && 'deprecated',
					]
						.filter(Boolean)
						.join(', '),
				}),
			};
		});
	});

	if (rows.length > 0) {
		console.table(rows);
	}

	if (target === 'Bun') {
		const supported = groups.supported?.length ?? 0;
		const percent = active.size === 0 ? 0 : (100 * supported) / active.size;
		console.log(
			`Bun ${Bun.version}: ${supported}/${active.size} rules supported natively (${percent.toFixed(1)}%) · ${groups.nursery?.length ?? 0} nursery`,
		);
	}

	console.log(`${groups.unsupported?.length ?? 0} unsupported rules`);
}
