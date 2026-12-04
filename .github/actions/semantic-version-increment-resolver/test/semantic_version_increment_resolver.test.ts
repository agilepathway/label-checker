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

const defaultNames = {
	"INPUT_MAJOR-INCREMENT-NAME": "release:major",
	"INPUT_MINOR-INCREMENT-NAME": "release:minor",
	"INPUT_PATCH-INCREMENT-NAME": "release:patch",
};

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

test("rejects duplicate names and unknown names", async () => {
	const duplicateNames = await runAction({
		...defaultNames,
		"INPUT_MAJOR-INCREMENT-NAME": "Release:Major",
		"INPUT_MINOR-INCREMENT-NAME": "release:major",
		"INPUT_INCREMENT-NAME": "Release:Major",
	});
	assert.equal(duplicateNames.status, 1);
	assert.match(
		duplicateNames.stderr,
		/The specified increment names must be distinct/,
	);
	assert.equal(duplicateNames.output, "");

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
		case "rejects-empty-increment-names":
			await testEmptyIncrementNames(soleTable(example));
			return;
		default:
			throw new Error(
				`Unexpected semantic-version resolver example: ${example.id}`,
			);
	}
}

async function testEmptyIncrementNames(table: Table): Promise<void> {
	for (const row of table.rows) {
		const inputName = cellAt(row, "input-name");
		for (const value of ["", " \t"]) {
			const result = await runAction({
				...defaultNames,
				"INPUT_INCREMENT-NAME": "release:major",
				[`INPUT_${inputName.toUpperCase()}`]: value,
			});

			assert.equal(result.status, 1);
			assert.equal(
				result.stderr,
				`Input \`${inputName}\` must not be empty or contain only whitespace.\n`,
			);
			assert.equal(result.output, "");
		}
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
