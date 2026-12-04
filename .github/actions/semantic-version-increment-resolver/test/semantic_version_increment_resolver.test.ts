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
	Table,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";
import {
	cellAt,
	soleTable,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";
import { registerSpecificationTests } from "../../../../shared/specification-by-example/src/specification-test-registration.ts";

import { semanticVersionIncrementResolverSpecification } from "./semantic-version-increment-resolver-specification.ts";

const defaultNames = {
	"INPUT_MAJOR-INCREMENT-NAME": "release:major",
	"INPUT_MINOR-INCREMENT-NAME": "release:minor",
	"INPUT_PATCH-INCREMENT-NAME": "release:patch",
};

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

async function runResolverExample(example: Example): Promise<void> {
	switch (example.id) {
		case "case-insensitive-duplicate-names":
			await testCaseInsensitiveDuplicateNames(soleTable(example));
			return;
		case "distinct-increment-names":
			await testDistinctIncrementNames(soleTable(example));
			return;
		default:
			throw new Error(`Unexpected semantic-version example: ${example.id}`);
	}
}

async function testDistinctIncrementNames(table: Table): Promise<void> {
	for (const row of table.rows) {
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
			continue;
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
}

async function testCaseInsensitiveDuplicateNames(table: Table): Promise<void> {
	for (const row of table.rows) {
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
			continue;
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
