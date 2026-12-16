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
	Table,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";
import {
	cellAt,
	materialiseExamples,
	soleTable,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";
import { registerSpecificationTests } from "../../../../shared/specification-by-example/src/specification-test-registration.ts";
import { FakeGitHubApi } from "../../test-support/fake-github-api.ts";
import { semanticVersionCalculationSpecification } from "./semantic-version-calculator-specification.ts";

const repository = "agilepathway/semantic-version-calculator-spec";

registerSpecificationTests(
	semanticVersionCalculationSpecification,
	runCalculatorExample,
);

test("published semantic-version calculation specification is up to date", async () => {
	const publishedMarkdown = await readFile(
		new URL("../spec/semantic-version-calculation.md", import.meta.url),
		"utf8",
	);
	const expectedMarkdown = renderSpecification(
		semanticVersionCalculationSpecification,
	);

	assert.equal(
		publishedMarkdown,
		expectedMarkdown,
		"Published semantic-version-calculation.md is stale. Regenerate it with:\n" +
			"node .github/actions/semantic-version-calculator/test/publish-semantic-version-calculation-spec.ts",
	);
});

test("calculating-next-version registers one example per table row", () => {
	const examples = materialiseExamples(
		semanticVersionCalculationSpecification,
	).filter((example) =>
		example.id.startsWith("calculating-next-version-tabularexamplerow"),
	);

	assert.deepEqual(
		examples.map((example) => example.id),
		Array.from(
			{ length: 12 },
			(_unused, index) =>
				`calculating-next-version-tabularexamplerow${index + 1}`,
		),
	);
	assert.ok(examples.every((example) => soleTable(example).rows.length === 1));
});

test("version-tag-format registers one example per table row", () => {
	const examples = materialiseExamples(
		semanticVersionCalculationSpecification,
	).filter((example) =>
		example.id.startsWith("version-tag-format-tabularexamplerow"),
	);

	assert.deepEqual(
		examples.map((example) => example.id),
		Array.from(
			{ length: 10 },
			(_unused, index) => `version-tag-format-tabularexamplerow${index + 1}`,
		),
	);
	assert.ok(examples.every((example) => soleTable(example).rows.length === 1));
});

test("requested-increment-values registers one example per table row", () => {
	const examples = materialiseExamples(
		semanticVersionCalculationSpecification,
	).filter((example) =>
		example.id.startsWith("requested-increment-values-tabularexamplerow"),
	);

	assert.deepEqual(
		examples.map((example) => example.id),
		Array.from(
			{ length: 12 },
			(_unused, index) =>
				`requested-increment-values-tabularexamplerow${index + 1}`,
		),
	);
	assert.ok(examples.every((example) => soleTable(example).rows.length === 1));
});

test("highest-existing-semantic-version-tag registers one example per table row", () => {
	const examples = materialiseExamples(
		semanticVersionCalculationSpecification,
	).filter((example) =>
		example.id.startsWith(
			"highest-existing-semantic-version-tag-tabularexamplerow",
		),
	);

	assert.deepEqual(
		examples.map((example) => example.id),
		Array.from(
			{ length: 5 },
			(_unused, index) =>
				`highest-existing-semantic-version-tag-tabularexamplerow${index + 1}`,
		),
	);
	assert.ok(examples.every((example) => soleTable(example).rows.length === 1));
});

test("available-semantic-version-outputs registers one example per table row", () => {
	const examples = materialiseExamples(
		semanticVersionCalculationSpecification,
	).filter((example) =>
		example.id.startsWith(
			"available-semantic-version-outputs-tabularexamplerow",
		),
	);

	assert.deepEqual(
		examples.map((example) => example.id),
		Array.from(
			{ length: 4 },
			(_unused, index) =>
				`available-semantic-version-outputs-tabularexamplerow${index + 1}`,
		),
	);
	assert.ok(examples.every((example) => soleTable(example).rows.length === 1));
});

test("retrieves tags across GitHub API pages", async () => {
	const tags = new Map<string, string>(
		Array.from({ length: 100 }, (_, index): [string, string] => [
			`unrelated-${index}`,
			`commit-${index}`,
		]),
	);
	tags.set("v9.0.0", "latest-version-commit");

	const result = await runAction(tags, "patch");

	assert.equal(result.status, 0, result.stderr);
	assert.equal(
		result.output,
		"new-semantic-version=v9.0.1\nprevious-semantic-version=v9.0.0\n",
	);
});

async function runCalculatorExample(example: Example): Promise<void> {
	if (example.id.startsWith("calculating-next-version")) {
		await runCalculatorRowExample(example, testNextVersion);
		return;
	}
	if (example.id.startsWith("version-tag-format-tabularexamplerow")) {
		await runCalculatorRowExample(example, testTagFormat);
		return;
	}
	if (example.id.startsWith("requested-increment-values-tabularexamplerow")) {
		await runCalculatorRowExample(example, testRequestedIncrement);
		return;
	}
	if (
		example.id.startsWith(
			"highest-existing-semantic-version-tag-tabularexamplerow",
		)
	) {
		await runCalculatorRowExample(example, testHighestTag);
		return;
	}
	if (
		example.id.startsWith(
			"available-semantic-version-outputs-tabularexamplerow",
		)
	) {
		await runCalculatorRowExample(example, testAvailableSemanticVersionOutputs);
		return;
	}

	await runNamedCalculatorExample(example);
}

async function runCalculatorRowExample(
	example: Example,
	implementation: (row: Row) => Promise<void>,
): Promise<void> {
	const [row] = soleTable(example).rows;
	if (row === undefined) {
		throw new Error(`Example "${example.id}" has no table row.`);
	}
	await implementation(row);
}

async function runNamedCalculatorExample(example: Example): Promise<void> {
	switch (example.id) {
		case "no-existing-semantic-version-tags":
			await testNoExistingTags(soleTable(example));
			return;
		default:
			throw new Error(`Unexpected semantic-version example: ${example.id}`);
	}
}

async function testRequestedIncrement(row: Row): Promise<void> {
	const input = cellAt(row, "Input");
	const outcome = cellAt(row, "Outcome");
	const increment =
		input === "Empty string"
			? ""
			: input === "Missing input"
				? undefined
				: input;
	const result = await runAction(new Map([["v2.4.7", "commit"]]), increment);

	if (outcome === "Accepted") {
		assert.equal(result.status, 0, result.stderr);
		assert.equal(
			result.output,
			`new-semantic-version=${expectedIncrement("v2.4.7", input)}\nprevious-semantic-version=v2.4.7\n`,
		);
		return;
	}

	assert.equal(result.status, 1);
	assert.equal(result.output, "");
}
async function testTagFormat(row: Row): Promise<void> {
	const tag = cellAt(row, "Existing tag");
	const accepted = cellAt(row, "Accepted?");
	const tags = new Map<string, string>();
	if (accepted === "No") tags.set("v2.0.0", "baseline");
	tags.set(tag, "candidate");

	const result = await runAction(tags, "patch");

	assert.equal(result.status, 0, result.stderr);
	assert.equal(
		result.output,
		`new-semantic-version=${accepted === "Yes" ? expectedIncrement(tag, "patch") : "v2.0.1"}\nprevious-semantic-version=${accepted === "Yes" ? tag : "v2.0.0"}\n`,
	);

	if (accepted === "No") {
		const rejectedResult = await runAction(
			new Map([[tag, "invalid-tag"]]),
			"patch",
		);
		assert.equal(rejectedResult.status, 1);
		assert.match(rejectedResult.stderr, /No valid semantic version tags exist/);
		assert.equal(rejectedResult.output, "");
	}
}

async function testHighestTag(row: Row): Promise<void> {
	const existingTags = cellAt(row, "Existing tags");
	const highestTag = cellAt(row, "Highest existing semantic version tag");
	const tags = new Map(
		existingTags.split(", ").map((tag) => [tag, "commit"] as const),
	);
	const result = await runAction(tags, "patch");

	assert.equal(result.status, 0, result.stderr);
	assert.equal(
		result.output,
		`new-semantic-version=${expectedIncrement(highestTag, "patch")}\nprevious-semantic-version=${highestTag}\n`,
	);
}

async function testAvailableSemanticVersionOutputs(row: Row): Promise<void> {
	const startingVersion = cellAt(row, "Starting version");
	const increment = cellAt(row, "Increment");
	const previousVersion = cellAt(row, "Previous semantic version output");
	const newVersion = cellAt(row, "New semantic version output");
	const result = await runAction(
		new Map([[startingVersion, "commit"]]),
		increment,
	);

	assert.equal(result.status, 0, result.stderr);
	assert.equal(
		result.output,
		`new-semantic-version=${newVersion}\nprevious-semantic-version=${previousVersion}\n`,
	);
}

async function testNoExistingTags(table: Table): Promise<void> {
	for (const row of table.rows) {
		assert.equal(cellAt(row, "Existing tags"), "None");
		const result = await runAction(new Map(), "patch");
		assert.equal(result.status, 1);
		assert.match(result.stderr, /No valid semantic version tags exist/);
		assert.equal(result.output, "");
	}
}

async function testNextVersion(row: Row): Promise<void> {
	const startingVersion = cellAt(row, "Starting version");
	const increment = cellAt(row, "Increment");
	const expectedVersion = cellAt(row, "Result");
	const result = await runAction(
		new Map([[startingVersion, "commit"]]),
		increment,
	);

	assert.equal(result.status, 0, result.stderr);
	assert.equal(
		result.output,
		`new-semantic-version=${expectedVersion}\nprevious-semantic-version=${startingVersion}\n`,
	);
}

function expectedIncrement(version: string, increment: string): string {
	const match = /^v(\d+)\.(\d+)\.(\d+)$/.exec(version);
	assert(match);
	const [, major, minor, patch] = match;
	assert(major !== undefined);
	assert(minor !== undefined);
	assert(patch !== undefined);
	if (increment.toLowerCase() === "major") {
		return `v${BigInt(major) + 1n}.0.0`;
	}
	if (increment.toLowerCase() === "minor") {
		return `v${major}.${BigInt(minor) + 1n}.0`;
	}
	return `v${major}.${minor}.${BigInt(patch) + 1n}`;
}

async function runAction(
	tags: ReadonlyMap<string, string>,
	increment: string | undefined,
): Promise<{
	status: number | null;
	stdout: string;
	stderr: string;
	output: string;
}> {
	const fakeGitHubApi = new FakeGitHubApi(tags);
	const apiURL = await fakeGitHubApi.start();
	const directory = await mkdtemp(
		join(tmpdir(), "semantic-version-calculator-"),
	);
	const outputPath = join(directory, "github-output");
	await writeFile(outputPath, "");

	try {
		const result = await new Promise<{
			status: number | null;
			stdout: string;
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
						GITHUB_REPOSITORY: repository,
						GITHUB_TOKEN: "fake-token",
						GITHUB_API_URL: apiURL,
						GITHUB_OUTPUT: outputPath,
						...(increment !== undefined ? { INPUT_INCREMENT: increment } : {}),
					},
					stdio: ["ignore", "pipe", "pipe"],
				},
			);
			let stdout = "";
			let stderr = "";
			child.stdout.on("data", (chunk: Buffer) => {
				stdout += chunk;
			});
			child.stderr.on("data", (chunk: Buffer) => {
				stderr += chunk;
			});
			child.on("error", reject);
			child.on("close", (status) => resolve({ status, stdout, stderr }));
		});

		return { ...result, output: await readFile(outputPath, "utf8") };
	} finally {
		await fakeGitHubApi.stop();
		await rm(directory, { recursive: true, force: true });
	}
}
