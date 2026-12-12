import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { renderSpecification } from "../shared/specification-by-example/src/markdown-renderer.ts";
import {
	type Example,
	type Specification,
	validateSpecification,
} from "../shared/specification-by-example/src/specification-by-example.ts";
import { labelCheckerSpecification } from "./check_labels_specification.ts";
import { publishSpecification } from "./publish-label-checker-spec.ts";

test("publishes the authored Markdown after validating the specification", async () => {
	const directory = await mkdtemp(join(tmpdir(), "label-checker-spec-"));
	const outputPath = join(directory, "published.md");

	try {
		const existingMarkdown = await readFile(
			new URL("../spec/label-checker.md", import.meta.url),
			"utf8",
		);
		assert.equal(
			renderSpecification(labelCheckerSpecification),
			existingMarkdown,
		);

		await publishSpecification(labelCheckerSpecification, outputPath);

		assert.equal(await readFile(outputPath, "utf8"), existingMarkdown);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test("rejects an invalid specification before rendering or writing Markdown", async () => {
	const directory = await mkdtemp(join(tmpdir(), "label-checker-spec-"));
	const outputPath = join(directory, "published.md");
	const invalidExample: Example = {
		id: "duplicate",
		content: [
			{
				type: "text",
				text: { template: "{missing}", parameters: {} },
			},
		],
	};
	const invalidSpecification: Specification = {
		title: "Invalid",
		rules: [
			{
				definition: "Rule",
				examples: [invalidExample, invalidExample],
			},
		],
	};

	try {
		await writeFile(outputPath, "existing content", "utf8");

		assert.throws(() => validateSpecification(invalidSpecification), {
			message: "Duplicate example ID: duplicate",
		});
		await assert.rejects(
			publishSpecification(invalidSpecification, outputPath),
			{ message: "Duplicate example ID: duplicate" },
		);

		assert.equal(await readFile(outputPath, "utf8"), "existing content");
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});
