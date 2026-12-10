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
					id: "collision",
					table: table({ headings: ["Value"], rows: [["one"]] }),
				}),
				{
					id: "collision-row1",
					content: [{ type: "text", text: "Conflicting example" }],
				},
			],
		},
	],
};

assert.throws(
	() =>
		registerSpecificationTests(specification, (_example: Example) =>
			Promise.resolve(),
		),
	{ message: "Duplicate example ID: collision-row1" },
);

test("validation-marker", () => {});
