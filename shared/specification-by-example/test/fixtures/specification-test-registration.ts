import assert from "node:assert/strict";

import type {
	Example,
	Specification,
} from "../../src/specification-by-example.ts";
import {
	allText,
	isTabularExamples,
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
					outline: {
						content: [
							{
								type: "text",
								text: { template: "Value {Value}", parameters: {} },
							},
						],
					},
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
	"tabular-example-tabularexamplerow1",
	"tabular-example-tabularexamplerow2",
	"second-example",
	"third-example",
];
const expectedValueById = new Map([
	["tabular-example-tabularexamplerow1", "first row"],
	["tabular-example-tabularexamplerow2", "second row"],
]);
let nextExampleIndex = 0;

function verifyRegistrationOrder(example: Example): Promise<void> {
	assert.equal(expectedNames[nextExampleIndex], example.id);
	if (example.id.startsWith("tabular-example-tabularexamplerow")) {
		const expectedValue = expectedValueById.get(example.id);
		assert(expectedValue !== undefined, `Unexpected example ID: ${example.id}`);
		assert.equal(isTabularExamples(example), false);
		assert.deepEqual(allText(example)[0], {
			template: "Value {Value}",
			parameters: { Value: expectedValue },
		});
		assert.equal(soleTable(example).rows.length, 1);
		assert.equal(soleTable(example).rows[0][0].value, expectedValue);
	}
	nextExampleIndex += 1;
	return Promise.resolve();
}

registerSpecificationTests(specification, verifyRegistrationOrder);
