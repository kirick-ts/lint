import type { DummyRuleMap, OxlintConfig, OxlintOverride } from 'oxlint';

export const plugins: Exclude<OxlintConfig['plugins'], undefined>;
export const rules: DummyRuleMap;
export const overrides: OxlintOverride[];
