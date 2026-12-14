import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { renderSpecification } from "../../../../shared/specification-by-example/src/markdown-renderer.ts";
import type {
	Example,
	Row,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";
import {
	allTables,
	allText,
	cellAt,
	expandText,
	materialiseTabularExamples,
	soleTable,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";
import { registerSpecificationTests } from "../../../../shared/specification-by-example/src/specification-test-registration.ts";

import { semanticVersionIncrementResolverSpecification } from "./semantic-version-increment-resolver-specification.ts";

const defaultNames = readDefaultNames(
	await readFile(new URL("../action.yml", import.meta.url), "utf8"),
);

function readDefaultNames(actionYaml: string): Record<string, string> {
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

	const quote = rawValue[0];
	if (quote === "'" || quote === '"') {
		return parseQuotedDefault(inputName, rawValue, quote);
	}
	if (rawValue.endsWith("'") || rawValue.endsWith('"')) {
		throw new Error(
			`Input "${inputName}" in action.yml has an invalid quoted default.`,
		);
	}
	return rawValue;
}

function parseQuotedDefault(
	inputName: string,
	rawValue: string,
	quote: string,
): string {
	if (!rawValue.endsWith(quote) || rawValue.length < 2) {
		throw new Error(
			`Input "${inputName}" in action.yml has an unterminated quoted default.`,
		);
	}
	const value = rawValue.slice(1, -1);
	return quote === "'" ? value.replaceAll("''", "'") : value;
}

test("reads action defaults from LF and CRLF metadata with quoted and unquoted scalars", () => {
	const expected = {
		"INPUT_MAJOR-INCREMENT-NAME": "release:major",
		"INPUT_MINOR-INCREMENT-NAME": "release:minor",
		"INPUT_PATCH-INCREMENT-NAME": "release:patch",
	};
	const actionMetadata = (lineEnding: string, quote: string): string =>
		[
			"inputs:",
			"  major-increment-name:",
			`    default: ${quote}release:major${quote}`,
			"  minor-increment-name:",
			`    default: ${quote}release:minor${quote}`,
			"  patch-increment-name:",
			`    default: ${quote}release:patch${quote}`,
		].join(lineEnding);

	for (const lineEnding of ["\n", "\r\n"]) {
		for (const quote of ["", "'", '"']) {
			assert.deepEqual(
				readDefaultNames(actionMetadata(lineEnding, quote)),
				expected,
			);
		}
	}
});

test("fails clearly when an action input or required default is absent", () => {
	const actionMetadata = [
		"inputs:",
		"  major-increment-name:",
		"    description: Name representing a major increment",
		"  minor-increment-name:",
		"    default: release:minor",
		"  patch-increment-name:",
		"    default: release:patch",
	].join("\n");

	assert.throws(() => readDefaultNames(actionMetadata), {
		message:
			'Input "major-increment-name" in action.yml is missing its required default.',
	});
	assert.throws(
		() =>
			readDefaultNames(
				actionMetadata.replace("  major-increment-name:", "  major-name:"),
			),
		{
			message: 'Could not find input "major-increment-name" in action.yml.',
		},
	);
});

registerSpecificationTests(
	semanticVersionIncrementResolverSpecification,
	runResolverExample,
);

test("published semantic-version increment resolver specification is up to date", async () => {
	const publishedMarkdown = await readFile(
		new URL("../spec/semantic-version-increment-resolver.md", import.meta.url),
		"utf8",
	);
	const expectedMarkdown = renderSpecification(
		semanticVersionIncrementResolverSpecification,
	);

	assert.equal(
		publishedMarkdown,
		expectedMarkdown,
		"Published semantic-version-increment-resolver.md is stale. Regenerate it with:\n" +
			"node .github/actions/semantic-version-increment-resolver/test/publish-semantic-version-increment-resolver-spec.ts",
	);
});

test("empty increment-name example registers one row for each resolver input", () => {
	const examples = materialiseTabularExamples(
		semanticVersionIncrementResolverSpecification,
	).filter((example) =>
		example.id.startsWith("empty-increment-name-tabularexamplerow"),
	);

	assert.deepEqual(
		examples.map((example) => example.id),
		Array.from(
			{ length: 4 },
			(_unused, index) => `empty-increment-name-tabularexamplerow${index + 1}`,
		),
	);
	assert.deepEqual(
		examples.map((example) => cellAt(soleTable(example).rows[0], "input-name")),
		[
			"major-increment-name",
			"minor-increment-name",
			"patch-increment-name",
			"increment-name",
		],
	);
});

test("basic increment mapping materialises one example per mapping row", () => {
	const examples = materialiseTabularExamples(
		semanticVersionIncrementResolverSpecification,
	).filter((example) =>
		example.id.startsWith("basic-increment-mapping-tabularexamplerow"),
	);

	assert.deepEqual(
		examples.map((example) => example.id),
		Array.from(
			{ length: 3 },
			(_unused, index) =>
				`basic-increment-mapping-tabularexamplerow${index + 1}`,
		),
	);

	for (const example of examples) {
		assert.deepEqual(
			example.content.map((item) => item.type),
			["text", "table", "text", "text", "table"],
		);
		assert.equal(allTables(example)[0].rows.length, 3);
		assert.deepEqual(
			allTables(example)[0].rows.map((row) => [
				cellAt(row, "Input"),
				cellAt(row, "Configured name"),
			]),
			[
				["major-increment-name", "release:major"],
				["minor-increment-name", "release:minor"],
				["patch-increment-name", "release:patch"],
			],
		);

		const [mapping] = allTables(example)[1].rows;
		assert.ok(mapping);
		const incrementName = cellAt(mapping, "increment-name");
		const increment = cellAt(mapping, "increment");
		assert.equal(
			expandText(allText(example)[1]),
			`**When** the resolver receives \`${incrementName}\``,
		);
		assert.equal(
			expandText(allText(example)[2]),
			`**Then** it resolves \`${incrementName}\` to \`${increment}\``,
		);
	}
});

test("unknown increment-name example materialises one example per unknown name", () => {
	const examples = materialiseTabularExamples(
		semanticVersionIncrementResolverSpecification,
	).filter((example) =>
		example.id.startsWith("unknown-increment-name-tabularexamplerow"),
	);

	assert.deepEqual(
		examples.map((example) => example.id),
		Array.from(
			{ length: 3 },
			(_unused, index) =>
				`unknown-increment-name-tabularexamplerow${index + 1}`,
		),
	);
	assert.deepEqual(
		examples.map((example) => {
			const [unknownName] = allTables(example)[1].rows;
			if (unknownName === undefined) {
				throw new Error(`Example "${example.id}" has no unknown-name row.`);
			}
			return cellAt(unknownName, "increment-name");
		}),
		["release:other", "major-version", "hotfix"],
	);

	for (const example of examples) {
		assert.deepEqual(
			example.content.map((item) => item.type),
			["text", "table", "text", "text", "table"],
		);
		assert.equal(
			expandText(allText(example)[0]),
			"**Given** the following increment names are configured:",
		);
		assert.deepEqual(
			allTables(example)[0].rows.map((row) => [
				cellAt(row, "Input"),
				cellAt(row, "Configured name"),
			]),
			[
				["major-increment-name", "release:major"],
				["minor-increment-name", "release:minor"],
				["patch-increment-name", "release:patch"],
			],
		);

		const [unknownName] = allTables(example)[1].rows;
		assert.ok(unknownName);
		assert.equal(
			expandText(allText(example)[1]),
			`**When** the resolver receives \`${cellAt(unknownName, "increment-name")}\``,
		);
		assert.equal(expandText(allText(example)[2]), "**Then** resolution fails.");
	}
});

test("case-insensitive increment-name example materialises one example per case", () => {
	const examples = materialiseTabularExamples(
		semanticVersionIncrementResolverSpecification,
	).filter((example) =>
		example.id.startsWith("case-insensitive-increment-name-tabularexamplerow"),
	);

	assert.deepEqual(
		examples.map((example) => example.id),
		Array.from(
			{ length: 3 },
			(_unused, index) =>
				`case-insensitive-increment-name-tabularexamplerow${index + 1}`,
		),
	);
	assert.deepEqual(
		examples.map((example) =>
			cellAt(soleTable(example).rows[0], "increment-name"),
		),
		["release:major", "Release:Major", "RELEASE:MAJOR"],
	);

	for (const example of examples) {
		assert.deepEqual(
			example.content.map((item) => item.type),
			["text", "text", "text", "table"],
		);
		assert.equal(
			expandText(allText(example)[0]),
			"**Given** the configured `major-increment-name` is `release:major`",
		);
		const incrementName = cellAt(soleTable(example).rows[0], "increment-name");
		assert.equal(
			expandText(allText(example)[1]),
			`**When** the resolver receives \`${incrementName}\``,
		);
		assert.equal(
			expandText(allText(example)[2]),
			`**Then** it resolves \`${incrementName}\` to \`major\``,
		);
	}
});

test("configured increment names materialise one example per configuration scenario", () => {
	const examples = materialiseTabularExamples(
		semanticVersionIncrementResolverSpecification,
	).filter((example) =>
		example.id.startsWith("configured-increment-names-tabularexamplerow"),
	);
	const headings = [
		"Default major name",
		"Default minor name",
		"Default patch name",
		"Configured major name",
		"Configured minor name",
		"Configured patch name",
	];

	assert.deepEqual(
		examples.map((example) => example.id),
		Array.from(
			{ length: 6 },
			(_unused, index) =>
				`configured-increment-names-tabularexamplerow${index + 1}`,
		),
	);
	assert.deepEqual(
		examples.map((example) => example.content.map((item) => item.type)),
		Array.from({ length: 6 }, () => ["table"]),
	);
	assert.deepEqual(
		examples.map((example) =>
			headings.map((heading) => cellAt(soleTable(example).rows[0], heading)),
		),
		[
			["", "", "", "release:major", "release:minor", "release:patch"],
			[
				"major-version",
				"minor-version",
				"patch-version",
				"major-version",
				"minor-version",
				"patch-version",
			],
			[
				"major-version",
				"",
				"",
				"major-version",
				"release:minor",
				"release:patch",
			],
			["", "new-feature", "", "release:major", "new-feature", "release:patch"],
			["", "", "bug-fix", "release:major", "release:minor", "bug-fix"],
			[
				"breaking-change",
				"new-feature",
				"bug-fix",
				"breaking-change",
				"new-feature",
				"bug-fix",
			],
		],
	);
});

test("resolves default increment names without regard to case", async () => {
	const result = await runAction({
		...defaultNames,
		"INPUT_INCREMENT-NAME": "ReLeAsE:MiNoR",
	});

	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.output, "increment=minor\n");
});

test("uses independently overridden increment names", async () => {
	const result = await runAction({
		...defaultNames,
		"INPUT_MAJOR-INCREMENT-NAME": "breaking-change",
		"INPUT_INCREMENT-NAME": "breaking-change",
	});

	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.output, "increment=major\n");
});

test("requires increment names to be provided through the environment", async () => {
	const result = await runAction({
		"INPUT_INCREMENT-NAME": "release:major",
	});

	assert.equal(result.status, 1);
	assert.match(result.stderr, /Input `major-increment-name` must not be empty/);
	assert.equal(result.output, "");
});

test("rejects empty and unknown names", async () => {
	const emptyName = await runAction({
		...defaultNames,
		"INPUT_MINOR-INCREMENT-NAME": " \t",
		"INPUT_INCREMENT-NAME": "release:major",
	});
	assert.equal(emptyName.status, 1);
	assert.match(
		emptyName.stderr,
		/Input `minor-increment-name` must not be empty/,
	);
	assert.equal(emptyName.output, "");

	const unknownName = await runAction({
		...defaultNames,
		"INPUT_INCREMENT-NAME": "hotfix",
	});
	assert.equal(unknownName.status, 1);
	assert.match(unknownName.stderr, /increment name `hotfix` must be one of/);
	assert.match(unknownName.stderr, /change one or more of the inputs/);
	assert.equal(unknownName.output, "");
});

function runResolverExample(example: Example): Promise<void> {
	const [baseId] = example.id.split("-tabularexamplerow");
	switch (baseId) {
		case "empty-increment-name":
			return testEmptyIncrementNameExample(example);
		case "basic-increment-mapping":
			return testBasicIncrementMappingExample(example);
		case "unknown-increment-name":
			return testUnknownIncrementNameExample(example);
		case "case-insensitive-increment-name":
			return testCaseInsensitiveIncrementNameExample(example);
		case "configured-increment-names":
			return testConfiguredIncrementNamesExample(example);
		case "case-insensitive-duplicate-names":
		case "distinct-increment-names":
			return testDistinctIncrementNamesExample(example);
		default:
			throw new Error(`Unexpected semantic-version example: ${example.id}`);
	}
}

async function testEmptyIncrementNameExample(example: Example): Promise<void> {
	const [row] = soleTable(example).rows;
	if (row === undefined) {
		throw new Error(`Example "${example.id}" has no table row.`);
	}
	const inputName = cellAt(row, "input-name");
	assert.deepEqual(
		example.content.map((item) => item.type),
		["text", "text", "table"],
	);
	assert.equal(
		expandText(allText(example)[0]),
		`**When** the resolver receives an empty or whitespace-only ${inputName} input`,
	);
	assert.equal(expandText(allText(example)[1]), "**Then** resolution fails.");
	await testEmptyIncrementName(inputName, "");
	await testEmptyIncrementName(inputName, " \t");
}

async function testBasicIncrementMappingExample(
	example: Example,
): Promise<void> {
	const [mapping] = allTables(example)[1].rows;
	if (mapping === undefined) {
		throw new Error(`Example "${example.id}" has no mapping row.`);
	}

	const configuredNames = Object.fromEntries(
		allTables(example)[0].rows.map((row) => [
			`INPUT_${cellAt(row, "Input").toUpperCase()}`,
			cellAt(row, "Configured name"),
		]),
	);
	const incrementName = cellAt(mapping, "increment-name");
	const increment = cellAt(mapping, "increment");
	const result = await runAction({
		...configuredNames,
		"INPUT_INCREMENT-NAME": incrementName,
	});

	assert.equal(result.status, 0, `${example.id}: ${result.stderr}`);
	assert.equal(result.output, `increment=${increment}\n`, example.id);
}

async function testUnknownIncrementNameExample(
	example: Example,
): Promise<void> {
	const [unknownNameRow] = allTables(example)[1].rows;
	if (unknownNameRow === undefined) {
		throw new Error(`Example "${example.id}" has no unknown-name row.`);
	}

	const incrementName = cellAt(unknownNameRow, "increment-name");
	const configuredNames = Object.fromEntries(
		allTables(example)[0].rows.map((row) => [
			`INPUT_${cellAt(row, "Input").toUpperCase()}`,
			cellAt(row, "Configured name"),
		]),
	);
	const result = await runAction({
		...configuredNames,
		"INPUT_INCREMENT-NAME": incrementName,
	});

	assert.equal(result.status, 1, `${example.id}: expected resolver failure`);
	assert.ok(
		result.stderr.includes(
			`The increment name \`${incrementName}\` must be one of`,
		),
		`${example.id}: expected the unknown-name error; ${result.stderr}`,
	);
	assert.equal(result.output, "", `${example.id}: expected no output`);
}

async function testCaseInsensitiveIncrementNameExample(
	example: Example,
): Promise<void> {
	const [row] = soleTable(example).rows;
	if (row === undefined) {
		throw new Error(`Example "${example.id}" has no table row.`);
	}
	const [given] = allText(example);
	if (given === undefined || typeof given === "string") {
		throw new Error(`Example "${example.id}" has no parameterised Given.`);
	}
	const majorIncrementName = given.parameters["major-increment-name"];
	if (majorIncrementName === undefined) {
		throw new Error(
			`Example "${example.id}" has no configured major increment name.`,
		);
	}

	const incrementName = cellAt(row, "increment-name");
	const result = await runAction({
		...defaultNames,
		"INPUT_MAJOR-INCREMENT-NAME": majorIncrementName,
		"INPUT_INCREMENT-NAME": incrementName,
	});

	assert.equal(result.status, 0, `${example.id}: ${result.stderr}`);
	assert.equal(result.output, "increment=major\n", example.id);
}

async function testConfiguredIncrementNamesExample(
	example: Example,
): Promise<void> {
	const [row] = soleTable(example).rows;
	if (row === undefined) {
		throw new Error(`Example "${example.id}" has no table row.`);
	}

	const expectedIncrements = [
		[
			"INPUT_MAJOR-INCREMENT-NAME",
			"Default major name",
			"Configured major name",
			"major",
		],
		[
			"INPUT_MINOR-INCREMENT-NAME",
			"Default minor name",
			"Configured minor name",
			"minor",
		],
		[
			"INPUT_PATCH-INCREMENT-NAME",
			"Default patch name",
			"Configured patch name",
			"patch",
		],
	] as const;

	for (const [
		inputName,
		defaultHeading,
		configuredHeading,
		increment,
	] of expectedIncrements) {
		const defaultName = cellAt(row, defaultHeading);
		const configuredName = defaultName || defaultNames[inputName];
		const expectedConfiguredName = cellAt(row, configuredHeading);
		assert.equal(
			configuredName,
			expectedConfiguredName,
			`${example.id}: expected ${inputName} to be exactly "${expectedConfiguredName}"`,
		);

		const result = await runAction({
			...defaultNames,
			[inputName]: configuredName,
			"INPUT_INCREMENT-NAME": expectedConfiguredName,
		});

		assert.equal(result.status, 0, `${example.id}: ${result.stderr}`);
		assert.equal(result.output, `increment=${increment}\n`, example.id);
	}
}

async function testEmptyIncrementName(
	inputName: string,
	value: string,
): Promise<void> {
	const result = await runAction({
		...defaultNames,
		"INPUT_INCREMENT-NAME": "release:major",
		[`INPUT_${inputName.toUpperCase()}`]: value,
	});

	const context = `input "${inputName}" with value ${JSON.stringify(value)}`;
	assert.equal(result.status, 1, `${context}: expected resolver failure`);
	assert.ok(
		result.stderr.includes(
			`Input \`${inputName}\` must not be empty or contain only whitespace`,
		),
		`${context}: expected input-specific validation error; ${result.stderr}`,
	);
	assert.equal(result.output, "", `${context}: expected no output`);
}

async function testDistinctIncrementNamesExample(
	example: Example,
): Promise<void> {
	const [row] = soleTable(example).rows;
	if (row === undefined) {
		throw new Error(`Example "${example.id}" has no table row.`);
	}
	await testDistinctIncrementNames(row);
}

async function testDistinctIncrementNames(row: Row): Promise<void> {
	const majorName = cellAt(row, "major-increment-name");
	const minorName = cellAt(row, "minor-increment-name");
	const patchName = cellAt(row, "patch-increment-name");
	const valid = cellAt(row, "Valid?");
	const context = `major=${majorName}, minor=${minorName}, patch=${patchName}`;
	const result = await runAction({
		"INPUT_MAJOR-INCREMENT-NAME": majorName,
		"INPUT_MINOR-INCREMENT-NAME": minorName,
		"INPUT_PATCH-INCREMENT-NAME": patchName,
		"INPUT_INCREMENT-NAME": patchName,
	});

	if (valid === "Yes") {
		assert.equal(
			result.status,
			0,
			`${context}: expected success; ${result.stderr}`,
		);
		assert.equal(
			result.output,
			"increment=patch\n",
			`${context}: expected the patch increment output`,
		);
		return;
	}

	assert.equal(valid, "No", `${context}: unexpected validity value`);
	assert.equal(result.status, 1, `${context}: expected the action to fail`);
	assert.match(
		result.stderr,
		/The specified increment names must be distinct/,
		`${context}: expected duplicate-name error`,
	);
	assert.equal(
		result.output,
		"",
		`${context}: expected no output after failure`,
	);
}

async function runAction(inputs: Record<string, string>): Promise<{
	status: number | null;
	stderr: string;
	output: string;
}> {
	const directory = await mkdtemp(
		join(tmpdir(), "semantic-version-increment-resolver-"),
	);
	const outputPath = join(directory, "github-output");
	await writeFile(outputPath, "");

	try {
		const result = await new Promise<{
			status: number | null;
			stderr: string;
		}>((resolve, reject) => {
			const child = spawn(
				process.execPath,
				[
					"--experimental-strip-types",
					fileURLToPath(new URL("../src/index.ts", import.meta.url)),
				],
				{
					env: {
						GITHUB_OUTPUT: outputPath,
						...inputs,
					},
					stdio: ["ignore", "ignore", "pipe"],
				},
			);
			let stderr = "";
			child.stderr.on("data", (chunk: Buffer) => {
				stderr += chunk;
			});
			child.on("error", reject);
			child.on("close", (status) => resolve({ status, stderr }));
		});

		return { ...result, output: await readFile(outputPath, "utf8") };
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
}
