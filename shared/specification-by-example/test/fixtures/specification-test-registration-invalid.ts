import assert from "node:assert/strict";
import { test } from "node:test";

import type {
	Example,
	Specification,
} from "../../src/specification-by-example.ts";
import { table, tabularExamples } from "../../src/specification-by-example.ts";
import { registerSpecificationTests } from "../../src/specification-test-registration.ts";

const specification: Specification = {
	title: "Invalid registration fixture",
	rules: [
		{
			definition: "Rule",
			examples: [
				{
					id: "registered-too-early",
					content: [{ type: "text", text: "Example" }],
				},
				tabularExamples({
					id: "unresolved-outline",
					table: table({ headings: ["Value"], rows: [["one"]] }),
					outline: {
						content: [
							{
								type: "text",
								text: { template: "{missing}", parameters: {} },
							},
						],
					},
				}),
			],
		},
	],
};

assert.throws(
	() =>
		registerSpecificationTests(specification, (_example: Example) =>
			Promise.resolve(),
		),
	{
		message:
			'Tabular examples "unresolved-outline" row 1 has an unresolved parameter "missing".',
	},
);

test("validation-marker", () => {});
