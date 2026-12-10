// biome-ignore-all lint/security/noSecrets: These commit SHAs are copied verbatim from the spec.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { renderSpecification } from "../../../../shared/specification-by-example/src/markdown-renderer.ts";
import type {
	Example,
	Table,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";
import {
	cellAt,
	expandText,
	hasColumn,
	soleTable,
	soleText,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";
import { registerSpecificationTests } from "../../../../shared/specification-by-example/src/specification-test-registration.ts";
import { FakeGitHubApi } from "../../test-support/fake-github-api.ts";
import { semanticVersionTaggingSpecification } from "./semantic-version-tagger-specification.ts";

const repository = "agilepathway/semantic-version-tagger-spec";

// Register specification-driven tests.
registerSpecificationTests(
	semanticVersionTaggingSpecification,
	runTaggingExample,
);

test("published semantic-version tagging specification is up to date", async () => {
	const publishedMarkdown = await readFile(
		new URL("../spec/semantic-version-tagging.md", import.meta.url),
		"utf8",
	);
	const expectedMarkdown = renderSpecification(
		semanticVersionTaggingSpecification,
	);

	assert.equal(
		publishedMarkdown,
		expectedMarkdown,
		"Published semantic-version-tagging.md is stale. Regenerate it with:\n" +
			"node .github/actions/semantic-version-tagger/test/publish-semantic-version-tagging-spec.ts",
	);
});

test("uses plain text in specification table cells", () => {
	const cells = semanticVersionTaggingSpecification.rules.flatMap((rule) =>
		rule.examples.flatMap((example) =>
			"content" in example
				? example.content.flatMap((item) =>
						item.type === "table"
							? item.table.rows.flatMap((row) => row.map((cell) => cell.value))
							: [],
					)
				: [],
		),
	);

	for (const cell of cells) {
		assert.doesNotMatch(expandText(cell), /[`*]/);
	}
});

test("expected diagnostic associated data must be non-empty text when supplied", () => {
	const example: Example = {
		id: "example",
		content: [{ type: "text", text: "Example" }],
	};

	assert.equal(expectedDiagnosticFor(example), undefined);
	for (const expectedDiagnostic of ["", false, 1, null]) {
		assert.throws(
			() =>
				expectedDiagnosticFor({
					...example,
					associatedData: { expectedDiagnostic },
				}),
			{ message: "Expected diagnostic to be a non-empty string" },
		);
	}
});

test("prints updated tags with short commit SHAs", async () => {
	const commit = "a1b2c3d4e5f67890abcdef1234567890abcdef12";
	const fakeGitHubApi = new FakeGitHubApi(
		new Map([
			["v2", "7f8c9b2a5d4e1f0a3b6c8e9f2a1b4c5d6e7f8a9b"],
			["v2.0", "7f8c9b2a5d4e1f0a3b6c8e9f2a1b4c5d6e7f8a9b"],
			["latest", "7f8c9b2a5d4e1f0a3b6c8e9f2a1b4c5d6e7f8a9b"],
		]),
	);
	const apiUrl = await fakeGitHubApi.start();

	try {
		const result = await runAction(apiUrl, "v2.0.1", commit);

		assert.equal(result.status, 0, result.stderr);
		assert.equal(
			result.stdout,
			[
				"Semantic-version tags:",
				"  v2.0 → a1b2c3d4...",
				"  v2 → a1b2c3d4...",
				"  latest → a1b2c3d4...",
				"  v2.0.1 → a1b2c3d4...",
				"",
			].join("\n"),
		);
	} finally {
		await fakeGitHubApi.stop();
	}
});

async function runTaggingExample(example: Example): Promise<void> {
	const table = soleTable(example);
	const inputText = soleText(example);
	assert(typeof inputText !== "string", "Expected parameterised input text");
	const fakeGitHubApi = new FakeGitHubApi(tagState(table, "Before"));
	const apiUrl = await fakeGitHubApi.start();

	try {
		const result = await runAction(
			apiUrl,
			inputText.parameters.semanticVersion,
			inputText.parameters.commit,
		);
		const hasResultColumn = hasColumn(table, "Result");
		const expectedStatus = !hasResultColumn
			? 0
			: table.rows.some((row) => cellAt(row, "Result") === "Error")
				? 1
				: 0;

		assert.equal(result.status, expectedStatus, result.stderr);
		const expectedDiagnostic = expectedDiagnosticFor(example);
		if (expectedDiagnostic !== undefined) {
			assert.ok(
				result.stderr.includes(expectedDiagnostic),
				`Expected stderr to include "${expectedDiagnostic}"`,
			);
		}

		assert.deepEqual(
			Object.fromEntries(fakeGitHubApi.tagState()),
			Object.fromEntries(tagState(table, "After")),
		);
	} finally {
		await fakeGitHubApi.stop();
	}
}

function expectedDiagnosticFor(example: Example): string | undefined {
	const expectedDiagnostic = example.associatedData?.expectedDiagnostic;
	if (expectedDiagnostic === undefined) {
		return undefined;
	}

	assert(
		typeof expectedDiagnostic === "string" && expectedDiagnostic.length > 0,
		"Expected diagnostic to be a non-empty string",
	);
	return expectedDiagnostic;
}

function tagState(
	table: Table,
	column: "Before" | "After",
): Map<string, string> {
	return new Map(
		table.rows.flatMap((row): [string, string][] => {
			const value = cellAt(row, column);
			if (value === "—") {
				return [];
			}

			return [[cellAt(row, "Tag"), value]];
		}),
	);
}

function runAction(
	apiUrl: string,
	semanticVersion: string,
	commit: string,
): Promise<{ status: number | null; stdout: string; stderr: string }> {
	return new Promise((resolve, reject) => {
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
					GITHUB_API_URL: apiUrl,
					"INPUT_SEMANTIC-VERSION": semanticVersion,
					INPUT_COMMIT: commit,
				},
				stdio: ["ignore", "pipe", "pipe"],
			},
		);

		let stdout = "";
		let stderr = "";

		child.stdout.on("data", (chunk) => {
			stdout += chunk;
		});

		child.stderr.on("data", (chunk) => {
			stderr += chunk;
		});

		child.on("error", reject);

		child.on("close", (status) => {
			resolve({ status, stdout, stderr });
		});
	});
}
