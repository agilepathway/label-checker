export type ResolverIncrementNameDefaults = {
	"INPUT_MAJOR-INCREMENT-NAME": string;
	"INPUT_MINOR-INCREMENT-NAME": string;
	"INPUT_PATCH-INCREMENT-NAME": string;
};

export function readResolverIncrementNameDefaults(
	actionYaml: string,
): ResolverIncrementNameDefaults {
	const lines = actionYaml.replaceAll("\r\n", "\n").split("\n");
	return {
		"INPUT_MAJOR-INCREMENT-NAME": readInputDefault(
			lines,
			"major-increment-name",
		),
		"INPUT_MINOR-INCREMENT-NAME": readInputDefault(
			lines,
			"minor-increment-name",
		),
		"INPUT_PATCH-INCREMENT-NAME": readInputDefault(
			lines,
			"patch-increment-name",
		),
	};
}

function readInputDefault(lines: string[], inputName: string): string {
	const inputLines = findInputBlock(lines, inputName);
	const defaultLine = inputLines.find((line) => /^ {4}default:\s*/.test(line));
	if (defaultLine === undefined) {
		throw new Error(
			`Input "${inputName}" in action.yml is missing its required default.`,
		);
	}

	return parseDefaultScalar(
		inputName,
		defaultLine.replace(/^ {4}default:\s*/, "").trim(),
	);
}

function findInputBlock(lines: string[], inputName: string): string[] {
	const inputHeader = new RegExp(`^ {2}${inputName}:\\s*$`);
	const inputStart = lines.findIndex((line) => inputHeader.test(line));
	if (inputStart === -1) {
		throw new Error(`Could not find input "${inputName}" in action.yml.`);
	}

	const inputEnd = lines.findIndex(
		(line, index) => index > inputStart && /^ {2}[\w-]+:\s*$/.test(line),
	);
	return lines.slice(inputStart + 1, inputEnd === -1 ? undefined : inputEnd);
}

function parseDefaultScalar(inputName: string, rawValue: string): string {
	if (rawValue.length === 0) {
		throw new Error(`Input "${inputName}" in action.yml has an empty default.`);
	}
	if (rawValue.startsWith('"')) {
		throw new Error(
			`Input "${inputName}" in action.yml uses an unsupported double-quoted default.`,
		);
	}
	return rawValue.startsWith("'")
		? parseSingleQuotedDefault(inputName, rawValue)
		: parseUnquotedDefault(inputName, rawValue);
}

function parseUnquotedDefault(inputName: string, rawValue: string): string {
	if (rawValue.endsWith("'")) {
		throw new Error(
			`Input "${inputName}" in action.yml has a malformed quoted default.`,
		);
	}
	return rawValue;
}

function parseSingleQuotedDefault(inputName: string, rawValue: string): string {
	if (!rawValue.endsWith("'") || rawValue.length < 2) {
		throw new Error(
			`Input "${inputName}" in action.yml has an unterminated single-quoted default.`,
		);
	}
	const value = rawValue.slice(1, -1);
	if (!/^(?:[^']|'')*$/.test(value)) {
		throw new Error(
			`Input "${inputName}" in action.yml has a malformed single-quoted default.`,
		);
	}
	return value.replaceAll("''", "'");
}
