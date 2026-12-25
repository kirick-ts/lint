/** @type {import('oxlint').DummyRuleMap} */
export const oxlintNodeRules = {
	'node/exports-style': ['error', 'exports'],
	'node/global-require': 'error',
	'node/handle-callback-err': 'error',
	'node/no-exports-assign': 'error',
	'node/no-new-require': 'error',
	'node/no-path-concat': 'error',
	'node/no-process-env': 'warn', // TODO: change to error
};
