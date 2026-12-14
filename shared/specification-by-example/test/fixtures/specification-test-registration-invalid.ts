import assert from "node:assert/strict";
import { test } from "node:test";

import type {
	Example,
	Specification,
} from "../../src/specification-by-example.ts";
import { exampleOutline, table } from "../../src/specification-by-example.ts";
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
				exampleOutline({
					id: "unresolved-outline",
					content: [
						{
							type: "text",
							text: { template: "{missing}", parameters: {} },
						},
					],
					examplesTable: table({ headings: ["Value"], rows: [["one"]] }),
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
		message: [
			"Specification validation failed:",
			'- Example outline "unresolved-outline" source row 1 outline text item 1 has an unresolved parameter "missing".',
		].join("\n"),
	},
);

test("validation-marker", () => {});
