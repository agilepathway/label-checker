import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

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

test("rejects empty names, duplicate names, and unknown names", async () => {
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
