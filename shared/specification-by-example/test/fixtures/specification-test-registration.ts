import assert from "node:assert/strict";

import type {
	Example,
	Specification,
} from "../../src/specification-by-example.ts";
import {
	soleTable,
	table,
	tabularExamples,
} from "../../src/specification-by-example.ts";
import { registerSpecificationTests } from "../../src/specification-test-registration.ts";

function createExample(id: string): Example {
	const example: Example = {
		id,
		content: [
			{
				type: "text",
				text: { template: id, parameters: {} },
			},
		],
	};

	return example;
}

const specification: Specification = {
	title: "Registration fixture",
	rules: [
		{
			definition: "First rule",
			examples: [
				createExample("first-example"),
				tabularExamples({
					id: "tabular-example",
					table: table({
						headings: ["Value"],
						rows: [["first row"], ["second row"]],
					}),
				}),
				createExample("second-example"),
			],
		},
		{
			definition: "Second rule",
			examples: [createExample("third-example")],
		},
	],
};

const expectedNames = [
	"first-example",
	"tabular-example-row1",
	"tabular-example-row2",
	"second-example",
	"third-example",
];
let nextExampleIndex = 0;

function verifyRegistrationOrder(example: Example): Promise<void> {
	assert.equal(expectedNames[nextExampleIndex], example.id);
	if (example.id.startsWith("tabular-example-row")) {
		assert.equal(soleTable(example).rows.length, 1);
		assert.equal(
			soleTable(example).rows[0][0].value,
			example.id.endsWith("row1") ? "first row" : "second row",
		);
	}
	nextExampleIndex += 1;
	return Promise.resolve();
}

registerSpecificationTests(specification, verifyRegistrationOrder);
