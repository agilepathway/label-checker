import assert from "node:assert/strict";
import { test } from "node:test";

import { renderSpecification } from "../src/markdown-renderer.ts";
import {
	cellAt,
	cellAtAnyOf,
	type Example,
	type ExampleOutline,
	expandText,
	hasColumn,
	isTabularExamples,
	materialiseTabularExamples,
	type ParameterisedText,
	type Row,
	rawCellAt,
	rawCellAtAnyOf,
	type Specification,
	soleTable,
	soleText,
	type Table,
	table,
	tableAt,
	tabularExamples,
	textAt,
	unpublished,
	validateSpecification,
} from "../src/specification-by-example.ts";

const example: Example = {
	id: "sample",
	content: [
		{
			type: "text",
			text: { template: "A {value}", parameters: { value: "test" } },
		},
		{
			type: "table",
			table: table({ headings: ["Heading"], rows: [["value"]] }),
		},
	],
};

const literalExample: Example = {
	id: "literal",
	content: [{ type: "text", text: "A literal value" }],
	associatedData: {
		tags: ["wip", "slow", "unstable"],
		details: {
			source: "test",
			values: [1, { enabled: true }],
		},
	},
};

const tableFirstExample: Example = {
	id: "table-first",
	content: [
		{
			type: "table",
			table: table({ headings: ["Heading"], rows: [["value"]] }),
		},
	],
};

const parameterisedTableExample: Example = {
	id: "parameterised-table",
	content: [
		{
			type: "table",
			table: table({
				headings: [{ template: "Heading {name}", parameters: { name: "one" } }],
				rows: [[{ template: "Value {name}", parameters: { name: "two" } }]],
			}),
		},
	],
};

const _emptyContentExample: Example = {
	id: "empty",
	// @ts-expect-error Examples must have at least one content item.
	content: [],
};

const specification: Specification = {
	title: "Specification",
	rules: [
		{
			definition: "Rule",
			examples: [example, { ...example, id: "another-sample" }],
		},
	],
};

test("validateSpecification accepts distinct IDs", () => {
	assert.doesNotThrow(() => validateSpecification(specification));
});

test("validateSpecification rejects duplicate IDs", () => {
	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [
					{ definition: "First", examples: [example] },
					{ definition: "Second", examples: [{ ...example }] },
				],
			}),
		{ message: "Duplicate example ID: sample" },
	);
});

test("validateSpecification materialises examples and is aliased by materialiseTabularExamples", () => {
	assert.equal(materialiseTabularExamples, validateSpecification);

	const tabularExample = tabularExamples({
		id: "validated-rows",
		table: table({ headings: ["Value"], rows: [["one"], ["two"]] }),
	});
	const specification: Specification = {
		title: "Specification",
		rules: [{ definition: "Rule", examples: [example, tabularExample] }],
	};
	const materialised = validateSpecification(specification);
	assert.deepEqual(materialiseTabularExamples(specification), materialised);

	assert.deepEqual(
		materialised.map((item) => item.id),
		[
			"sample",
			"validated-rows-tabularexamplerow1",
			"validated-rows-tabularexamplerow2",
		],
	);
	assert.equal(materialised[0], example);

	const invalidSpecification: Specification = {
		title: "Specification",
		rules: [{ definition: "Rule", examples: [example, { ...example }] }],
	};
	assert.throws(() => validateSpecification(invalidSpecification), {
		message: "Duplicate example ID: sample",
	});
	assert.throws(() => materialiseTabularExamples(invalidSpecification), {
		message: "Duplicate example ID: sample",
	});
});

test("materialiseTabularExamples expands tabular rows while preserving table metadata", () => {
	const associatedData = { source: "shared" };
	const sourceTable = table({
		caption: "Version outcomes",
		headings: ["Starting version", unpublished("Internal key"), "Result"],
		rows: [
			["v1.0.0", "case-one", "v1.0.1"],
			["v1.0.1", "case-two", "v1.0.2"],
		],
	});
	const tabularExample = tabularExamples({
		id: "version-outcomes",
		table: sourceTable,
		associatedData,
	});
	const specification: Specification = {
		title: "Specification",
		rules: [
			{
				definition: "Rule",
				examples: [example, tabularExample],
			},
		],
	};

	const materialised = materialiseTabularExamples(specification);

	assert.deepEqual(
		materialised.map((item) => item.id),
		[
			"sample",
			"version-outcomes-tabularexamplerow1",
			"version-outcomes-tabularexamplerow2",
		],
	);
	assert.equal(materialised[0], example);
	const [firstExample, secondExample] = materialised.slice(1);
	assert.ok(firstExample);
	assert.ok(secondExample);
	assert.equal(firstExample.associatedData, associatedData);
	assert.equal(secondExample.associatedData, associatedData);
	assert.deepEqual(tableAt(firstExample, 0).rows, [
		[
			{ heading: { name: "Starting version" }, value: "v1.0.0" },
			{
				heading: { name: "Internal key", published: false },
				value: "case-one",
			},
			{ heading: { name: "Result" }, value: "v1.0.1" },
		],
	]);
	assert.equal(tableAt(firstExample, 0).caption, "Version outcomes");
	assert.deepEqual(
		tableAt(secondExample, 0).rows[0].map((cell) => cell.value),
		["v1.0.1", "case-two", "v1.0.2"],
	);
	assert.equal(sourceTable.rows.length, 2);
});

test("materialiseTabularExamples binds published row values throughout an outline", () => {
	const outlineText: ParameterisedText = {
		template: "Apply {increment-name} by {increment}",
		parameters: { source: "outline" },
	};
	const outlineTable = table({
		caption: { template: "Results for {increment-name}", parameters: {} },
		headings: [{ template: "Expected {increment-name}", parameters: {} }],
		rows: [[{ template: "Use {increment}", parameters: {} }]],
	});
	const outline: ExampleOutline = {
		content: [
			{ type: "text", text: outlineText },
			{ type: "table", table: outlineTable },
		],
	};
	const associatedData = { source: "shared" };
	const tabularExample = tabularExamples({
		id: "increments",
		table: table({
			headings: ["increment-name", unpublished("internal"), "increment"],
			rows: [
				[
					"major",
					"case-one",
					{ template: "{value}", parameters: { value: "1" } },
				],
				["minor", "case-two", "2"],
			],
		}),
		outline,
		associatedData,
	});

	const materialised = materialiseTabularExamples({
		title: "Specification",
		rules: [{ definition: "Rule", examples: [tabularExample] }],
	});
	const [firstExample, secondExample] = materialised;
	assert.ok(firstExample);
	assert.ok(secondExample);
	assert.equal(firstExample.associatedData, associatedData);
	assert.equal(secondExample.associatedData, associatedData);

	assert.deepEqual(
		firstExample.content.map((item) => item.type),
		["text", "table", "table"],
	);
	const firstText = textAt(firstExample, 0);
	const secondText = textAt(secondExample, 0);
	assert.ok(typeof firstText !== "string");
	assert.ok(typeof secondText !== "string");
	assert.deepEqual(firstText, {
		template: outlineText.template,
		parameters: {
			source: "outline",
			"increment-name": "major",
			increment: "1",
		},
	});
	assert.deepEqual(secondText, {
		template: outlineText.template,
		parameters: {
			source: "outline",
			"increment-name": "minor",
			increment: "2",
		},
	});
	assert.notEqual(firstText.parameters, secondText.parameters);

	const firstOutlineTable = tableAt(firstExample, 0);
	assert.deepEqual(firstOutlineTable.caption, {
		template: "Results for {increment-name}",
		parameters: { "increment-name": "major", increment: "1" },
	});
	assert.deepEqual(firstOutlineTable.rows[0][0].heading.name, {
		template: "Expected {increment-name}",
		parameters: { "increment-name": "major", increment: "1" },
	});
	assert.deepEqual(firstOutlineTable.rows[0][0].value, {
		template: "Use {increment}",
		parameters: { "increment-name": "major", increment: "1" },
	});
	assert.deepEqual(
		tableAt(firstExample, 1).rows[0].map((cell) => cell.value),
		["major", "case-one", { template: "{value}", parameters: { value: "1" } }],
	);
	assert.deepEqual(outline.content[0], { type: "text", text: outlineText });
	assert.deepEqual(outlineTable.caption, {
		template: "Results for {increment-name}",
		parameters: {},
	});
	assert.deepEqual(outlineTable.rows[0][0].heading.name, {
		template: "Expected {increment-name}",
		parameters: {},
	});
	assert.deepEqual(outlineTable.rows[0][0].value, {
		template: "Use {increment}",
		parameters: {},
	});
	assert.equal(
		expandText({
			template: "{increment-name}",
			parameters: { "increment-name": "major" },
		}),
		"major",
	);
});

test("materialiseTabularExamples binds a source heading named __proto__", () => {
	const tabularExample = tabularExamples({
		id: "proto-heading",
		table: table({ headings: ["__proto__"], rows: [["available"]] }),
		outline: {
			content: [
				{
					type: "table",
					table: table({
						headings: [{ template: "{__proto__}", parameters: {} }],
						rows: [[{ template: "{__proto__}", parameters: {} }]],
					}),
				},
			],
		},
	});

	const [materialised] = validateSpecification({
		title: "Specification",
		rules: [{ definition: "Rule", examples: [tabularExample] }],
	});
	assert.ok(materialised);
	const outlineTable = tableAt(materialised, 0);
	assert.equal(expandText(outlineTable.rows[0][0].heading.name), "available");
	assert.equal(expandText(outlineTable.rows[0][0].value), "available");
});

test("materialiseTabularExamples leaves row parameterisation untouched without an outline", () => {
	const value: ParameterisedText = {
		template: "{unresolved}",
		parameters: {},
	};
	const tabularExample = tabularExamples({
		id: "unbound-rows",
		table: table({ headings: ["Value"], rows: [[value]] }),
	});

	const [materialised] = materialiseTabularExamples({
		title: "Specification",
		rules: [{ definition: "Rule", examples: [tabularExample] }],
	});

	assert.ok(materialised);
	assert.deepEqual(tableAt(materialised, 0).rows[0][0].value, value);
});

test("materialiseTabularExamples reports outline parameter collisions, including unused keys", () => {
	const tabularExample = tabularExamples({
		id: "colliding-outline",
		table: table({ headings: ["unused"], rows: [["same value"]] }),
		outline: {
			content: [
				{
					type: "text",
					text: {
						template: "No placeholder",
						parameters: { unused: "same value" },
					},
				},
			],
		},
	});

	assert.throws(
		() =>
			materialiseTabularExamples({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [tabularExample] }],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Tabular examples "colliding-outline" source row 1 outline text item 1 has a parameter collision for "unused".',
			].join("\n"),
		},
	);
});

test("materialiseTabularExamples reports unresolved outline placeholders with row context", () => {
	const tabularExample = tabularExamples({
		id: "unresolved-outline",
		table: table({ headings: ["increment-name"], rows: [["major"]] }),
		outline: {
			content: [
				{
					type: "text",
					text: { template: "Apply {Increment-name}", parameters: {} },
				},
			],
		},
	});

	assert.throws(
		() =>
			materialiseTabularExamples({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [tabularExample] }],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Tabular examples "unresolved-outline" source row 1 outline text item 1 has an unresolved parameter "Increment-name".',
			].join("\n"),
		},
	);
});

test("an ordinary example with an incidental table property stays ordinary", () => {
	const sourceTable = table({ headings: ["Unused"], rows: [["top-level"]] });
	const ordinaryExample: Example & { table: Table } = {
		id: "ordinary-with-table-property",
		content: [{ type: "text", text: "Ordinary content" }],
		table: sourceTable,
	};
	const specification: Specification = {
		title: "Specification",
		rules: [{ definition: "Rule", examples: [ordinaryExample] }],
	};

	assert.equal(isTabularExamples(ordinaryExample), false);
	assert.doesNotThrow(() => validateSpecification(specification));
	assert.equal(materialiseTabularExamples(specification)[0], ordinaryExample);
	assert.equal(
		materialiseTabularExamples(specification)[0].content[0].type,
		"text",
	);
	assert.match(renderSpecification(specification), /Ordinary content/);
	assert.doesNotMatch(renderSpecification(specification), /top-level/);
});

test("validateSpecification rejects collisions across explicit and generated IDs", () => {
	const tabularExample = (id: string): ReturnType<typeof tabularExamples> =>
		tabularExamples({
			id,
			table: table({ headings: ["Value"], rows: [["one"]] }),
		});
	const assertCollision = (
		examples: (Example | ReturnType<typeof tabularExamples>)[],
	): void => {
		assert.throws(
			() =>
				validateSpecification({
					title: "Specification",
					rules: [{ definition: "Rule", examples }],
				}),
			{ message: "Duplicate example ID: duplicate-tabularexamplerow1" },
		);
	};

	assertCollision([
		tabularExample("duplicate"),
		{ ...example, id: "duplicate-tabularexamplerow1" },
	]);
	assertCollision([
		{ ...example, id: "duplicate-tabularexamplerow1" },
		tabularExample("duplicate"),
	]);
	assertCollision([
		tabularExample("duplicate"),
		tabularExample("duplicate-tabularexamplerow1"),
	]);
});

function assertTabularPrefixConflict(specification: Specification): void {
	assert.throws(() => validateSpecification(specification), {
		message: /conflicts with tabular examples ID prefix/,
	});
}

function assertSameRulePrefixConflict(
	first: Example | ReturnType<typeof tabularExamples>,
	second: Example | ReturnType<typeof tabularExamples>,
): void {
	assertTabularPrefixConflict({
		title: "Specification",
		rules: [{ definition: "Rule", examples: [first, second] }],
	});
	assertTabularPrefixConflict({
		title: "Specification",
		rules: [{ definition: "Rule", examples: [second, first] }],
	});
}

function assertAcrossRulesPrefixConflict(
	first: Example | ReturnType<typeof tabularExamples>,
	second: Example | ReturnType<typeof tabularExamples>,
): void {
	assertTabularPrefixConflict({
		title: "Specification",
		rules: [
			{ definition: "First", examples: [first] },
			{ definition: "Second", examples: [second] },
		],
	});
	assertTabularPrefixConflict({
		title: "Specification",
		rules: [
			{ definition: "First", examples: [second] },
			{ definition: "Second", examples: [first] },
		],
	});
}

test("validateSpecification reserves tabular base-ID prefixes", () => {
	const tabularExample = tabularExamples({
		id: "calculating-next-version",
		table: table({ headings: ["Value"], rows: [["one"], ["two"]] }),
	});
	const longerTabularExample = tabularExamples({
		id: "calculating-next-version-extra",
		table: table({ headings: ["Value"], rows: [["one"]] }),
	});
	const concatenatedTabularExample = tabularExamples({
		id: "calculating-next-versionextra",
		table: table({ headings: ["Value"], rows: [["one"]] }),
	});
	const ordinary = (id: string): Example => ({
		id,
		content: [{ type: "text", text: "ordinary" }],
	});

	for (const id of [
		"calculating-next-version-tabularexamplerow13",
		"calculating-next-version-tabularexamplerowboat",
		"calculating-next-version-extra",
		"calculating-next-versionextra",
	]) {
		assertSameRulePrefixConflict(ordinary(id), tabularExample);
	}

	assertSameRulePrefixConflict(tabularExample, longerTabularExample);
	assertAcrossRulesPrefixConflict(tabularExample, longerTabularExample);
	assertSameRulePrefixConflict(tabularExample, concatenatedTabularExample);
	assertAcrossRulesPrefixConflict(tabularExample, concatenatedTabularExample);
	assertAcrossRulesPrefixConflict(
		tabularExample,
		ordinary("calculating-next-version-extra"),
	);
	assertAcrossRulesPrefixConflict(
		tabularExample,
		ordinary("calculating-next-versionextra"),
	);

	assert.doesNotThrow(() =>
		validateSpecification({
			title: "Specification",
			rules: [
				{
					definition: "Rule",
					examples: [tabularExample, ordinary("unrelated-row13")],
				},
			],
		}),
	);
	assert.deepEqual(
		materialiseTabularExamples({
			title: "Specification",
			rules: [{ definition: "Rule", examples: [tabularExample] }],
		}).map((item) => item.id),
		[
			"calculating-next-version-tabularexamplerow1",
			"calculating-next-version-tabularexamplerow2",
		],
	);
});

test("validateSpecification rejects structurally invalid tabular examples", () => {
	const invalidTabularExamples = tabularExamples({
		id: "invalid",
		table: table({ headings: ["Heading"], rows: [["value"]] }),
	});
	Reflect.set(invalidTabularExamples, "table", { rows: [] });

	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [invalidTabularExamples] }],
			}),
		{
			message:
				'Tabular examples "invalid" must contain a table with at least one row.',
		},
	);
});

test("validateSpecification validates ordinary table headings and collects failures", () => {
	const invalidExample: Example = {
		id: "heading-errors",
		content: [
			{
				type: "table",
				table: table({
					headings: [
						{ template: "Missing {parameter}", parameters: {} },
						"Name",
						{ template: "{value}", parameters: { value: "name" } },
					],
					rows: [["one", "two", "three"]],
				}),
			},
			{
				type: "table",
				table: table({
					headings: [{ template: "{other}", parameters: {} }],
					rows: [["four"]],
				}),
			},
		],
	};

	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [invalidExample] }],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Example "heading-errors" ordinary example table 1 heading 1 has an unresolved parameter "parameter".',
				'- Example "heading-errors" ordinary example table 1 has duplicate expanded heading "name" at positions 2 and 3.',
				'- Example "heading-errors" ordinary example table 2 heading 1 has an unresolved parameter "other".',
			].join("\n"),
		},
	);
});

test("validateSpecification checks source iteration headings, including unpublished ones", () => {
	const tabularExample = tabularExamples({
		id: "source-headings",
		table: table({
			headings: [
				"Value",
				unpublished({ template: "Internal {missing}", parameters: {} }),
				unpublished({ template: "{value}", parameters: { value: "VALUE" } }),
			],
			rows: [
				["one", "two", "three"],
				["four", "five", "six"],
			],
		}),
	});

	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [tabularExample] }],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Tabular examples "source-headings" source iteration table heading 2 has an unresolved parameter "missing".',
				'- Tabular examples "source-headings" source iteration table has duplicate expanded heading "VALUE" at positions 1 and 3.',
			].join("\n"),
		},
	);
});

test("validateSpecification checks outline headings after binding published row values", () => {
	const tabularExample = tabularExamples({
		id: "bound-headings",
		table: table({
			headings: ["kind"],
			rows: [["major"], ["minor"]],
		}),
		outline: {
			content: [
				{
					type: "table",
					table: table({
						headings: [
							{ template: "Expected {kind}", parameters: {} },
							"expected MAJOR",
						],
						rows: [["one", "two"]],
					}),
				},
			],
		},
	});

	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [tabularExample] }],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Tabular examples "bound-headings" source row 1 outline table 1 has duplicate expanded heading "expected MAJOR" at positions 1 and 2.',
			].join("\n"),
		},
	);
});

test("validateSpecification reports unresolved outline headings after row binding", () => {
	const tabularExample = tabularExamples({
		id: "unresolved-bound-heading",
		table: table({ headings: ["kind"], rows: [["major"]] }),
		outline: {
			content: [
				{
					type: "table",
					table: table({
						headings: [{ template: "Expected {missing}", parameters: {} }],
						rows: [["value"]],
					}),
				},
			],
		},
	});

	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [tabularExample] }],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Tabular examples "unresolved-bound-heading" source row 1 outline table 1 heading 1 has an unresolved parameter "missing".',
			].join("\n"),
		},
	);
});

test("validateSpecification checks safe outline headings after other outline bindings fail", () => {
	const tabularExample = tabularExamples({
		id: "independent-outline-headings",
		table: table({ headings: ["kind"], rows: [["major"]] }),
		outline: {
			content: [
				{
					type: "text",
					text: { template: "Text {missing-text}", parameters: {} },
				},
				{
					type: "table",
					table: table({
						headings: [
							{ template: "{missing-heading}", parameters: {} },
							"Name",
							"name",
						],
						rows: [["one", "two", "three"]],
					}),
				},
				{
					type: "table",
					table: table({
						headings: ["Result", "result"],
						rows: [["one", "two"]],
					}),
				},
			],
		},
	});

	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [tabularExample] }],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Tabular examples "independent-outline-headings" source row 1 outline text item 1 has an unresolved parameter "missing-text".',
				'- Tabular examples "independent-outline-headings" source row 1 outline table 1 heading 1 has an unresolved parameter "missing-heading".',
				'- Tabular examples "independent-outline-headings" source row 1 outline table 1 has duplicate expanded heading "name" at positions 2 and 3.',
				'- Tabular examples "independent-outline-headings" source row 1 outline table 2 has duplicate expanded heading "result" at positions 1 and 2.',
			].join("\n"),
		},
	);
});

test("invalid unpublished source headings do not suppress outline heading checks", () => {
	const tabularExample = tabularExamples({
		id: "unknown-source-heading",
		table: table({
			headings: [
				"Value",
				unpublished({ template: "{unknown-column}", parameters: {} }),
			],
			rows: [["one", "two"]],
		}),
		outline: {
			content: [
				{
					type: "table",
					table: table({
						headings: [
							"Literal",
							"literal",
							{
								template: "{possibly-supplied}",
								parameters: { "possibly-supplied": "literal" },
							},
						],
						rows: [["one", "two", "three"]],
					}),
				},
			],
		},
	});

	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [tabularExample] }],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Tabular examples "unknown-source-heading" source iteration table heading 2 has an unresolved parameter "unknown-column".',
				'- Tabular examples "unknown-source-heading" source row 1 outline table 1 has duplicate expanded heading "literal" at positions 1 and 2.',
				'- Tabular examples "unknown-source-heading" source row 1 outline table 1 has duplicate expanded heading "literal" at positions 1 and 3.',
			].join("\n"),
		},
	);
});

test("invalid published source headings do not suppress source cell binding errors", () => {
	const tabularExample = tabularExamples({
		id: "invalid-published-headings",
		table: table({
			headings: ["Value", { template: "{missing-heading}", parameters: {} }],
			rows: [
				[
					{ template: "{missing-first}", parameters: {} },
					{ template: "{missing-second}", parameters: {} },
				],
				["first", "second"],
			],
		}),
		outline: {
			content: [
				{
					type: "table",
					table: table({
						headings: ["Name", "name"],
						rows: [["one", "two"]],
					}),
				},
			],
		},
	});

	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [tabularExample] }],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Tabular examples "invalid-published-headings" source iteration table heading 2 has an unresolved parameter "missing-heading".',
				'- Tabular examples "invalid-published-headings" source row 1 column 1 has an unresolved parameter "missing-first".',
				'- Tabular examples "invalid-published-headings" source row 1 column 2 has an unresolved parameter "missing-second".',
			].join("\n"),
		},
	);
});

test("outline parameter collisions do not suppress independent duplicate headings", () => {
	const tabularExample = tabularExamples({
		id: "proto-collision-and-duplicate-headings",
		table: table({ headings: ["__proto__"], rows: [["available"]] }),
		outline: {
			content: [
				{
					type: "text",
					text: {
						template: "Text",
						parameters: Object.fromEntries([["__proto__", "existing"]]),
					},
				},
				{
					type: "table",
					table: table({
						headings: ["Name", "name"],
						rows: [["one", "two"]],
					}),
				},
			],
		},
	});

	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [tabularExample] }],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Tabular examples "proto-collision-and-duplicate-headings" source row 1 outline text item 1 has a parameter collision for "__proto__".',
				'- Tabular examples "proto-collision-and-duplicate-headings" source row 1 outline table 1 has duplicate expanded heading "name" at positions 1 and 2.',
			].join("\n"),
		},
	);
});

test("outline cell binding errors do not suppress independent duplicate headings", () => {
	const tabularExample = tabularExamples({
		id: "outline-cell-and-duplicate-headings",
		table: table({ headings: ["kind"], rows: [["major"]] }),
		outline: {
			content: [
				{
					type: "table",
					table: table({
						headings: [
							{ template: "Expected {kind}", parameters: {} },
							"expected MAJOR",
						],
						rows: [
							[{ template: "{missing-cell}", parameters: {} }, "available"],
						],
					}),
				},
			],
		},
	});

	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [tabularExample] }],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Tabular examples "outline-cell-and-duplicate-headings" source row 1 outline table 1 has duplicate expanded heading "expected MAJOR" at positions 1 and 2.',
				'- Tabular examples "outline-cell-and-duplicate-headings" source row 1 outline table 1 source row 1 column 1 has an unresolved parameter "missing-cell".',
			].join("\n"),
		},
	);
});

test("failed source rows skip their outline checks while later rows are validated", () => {
	const tabularExample = tabularExamples({
		id: "row-binding-failures",
		table: table({
			headings: ["kind", "other"],
			rows: [
				[
					{ template: "{missing-value}", parameters: {} },
					{ template: "{missing-other}", parameters: {} },
				],
				["available", "available"],
			],
		}),
		outline: {
			content: [
				{
					type: "table",
					table: table({
						headings: [
							{ template: "{kind}", parameters: {} },
							{ template: "{other}", parameters: {} },
							"Literal",
							"LITERAL",
						],
						rows: [["one", "two", "three", "four"]],
					}),
				},
			],
		},
	});

	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [tabularExample] }],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Tabular examples "row-binding-failures" source row 1 column 1 has an unresolved parameter "missing-value".',
				'- Tabular examples "row-binding-failures" source row 1 column 2 has an unresolved parameter "missing-other".',
				'- Tabular examples "row-binding-failures" source row 2 outline table 1 has duplicate expanded heading "available" at positions 1 and 2.',
				'- Tabular examples "row-binding-failures" source row 2 outline table 1 has duplicate expanded heading "LITERAL" at positions 3 and 4.',
			].join("\n"),
		},
	);
});

test("heading validation reports every distinct unresolved parameter", () => {
	const unresolvedHeadingTable = table({
		headings: [
			{
				template: "{first} {second} {first} {third}",
				parameters: {},
			},
			"Available",
			"available",
		],
		rows: [["one", "two", "three"]],
	});

	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [
					{
						definition: "Rule",
						examples: [
							{
								id: "all-heading-errors",
								content: [{ type: "table", table: unresolvedHeadingTable }],
							},
						],
					},
				],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Example "all-heading-errors" ordinary example table 1 heading 1 has an unresolved parameter "first".',
				'- Example "all-heading-errors" ordinary example table 1 heading 1 has an unresolved parameter "second".',
				'- Example "all-heading-errors" ordinary example table 1 heading 1 has an unresolved parameter "third".',
				'- Example "all-heading-errors" ordinary example table 1 has duplicate expanded heading "available" at positions 2 and 3.',
			].join("\n"),
		},
	);
});

test("renderSpecification excludes example associated data", () => {
	const rendered = renderSpecification({
		title: "Specification",
		rules: [
			{
				definition: "Rule",
				examples: [literalExample],
			},
		],
	});

	assert.equal(
		rendered,
		"# Specification\n\n---\n\n## Rule\n\nRule\n\n### Example\n\nA literal value\n\n---",
	);
});

test("expandText expands known Example text parameters", () => {
	const text = {
		template: "A {first} value and a {second} value",
		parameters: {
			first: "one",
			second: "two",
		},
	};

	assert.equal(expandText(text), "A one value and a two value");
});

test("expandText returns literal strings unchanged", () => {
	assert.equal(expandText("A literal value"), "A literal value");
	assert.equal(expandText("Use {value} literally"), "Use {value} literally");
});

test("expandText rejects unknown Example text parameters", () => {
	assert.throws(
		() =>
			expandText({
				template: "A `{missing}` value",
				parameters: {},
			}),
		{ message: "Unknown example placeholder: {missing}" },
	);
});

test("table pairs values with expanded, unique headings", () => {
	const heading = {
		template: "Heading {name}",
		parameters: { name: "one" },
	};
	const value = { template: "Value {name}", parameters: { name: "two" } };
	const result = table({
		headings: [heading, unpublished("Second")],
		rows: [[value, "other"]],
	});

	assert.deepEqual(result, {
		rows: [
			[
				{ heading: { name: heading }, value },
				{ heading: { name: "Second", published: false }, value: "other" },
			],
		],
	});
});

test("table rejects rows with too few or too many values", () => {
	assert.throws(
		() =>
			table({
				headings: ["First", "Second"],
				rows: [["only one"]],
			}),
		{
			message: "Table row 1 has 1 values, but there are 2 headings.",
		},
	);
	assert.throws(
		() => table({ headings: ["Only"], rows: [["one", "too many"]] }),
		{
			message: "Table row 1 has 2 values, but there are 1 headings.",
		},
	);
});

test("table accepts duplicate headings for specification-level validation", () => {
	const duplicateTable = table({
		headings: [
			"Outcome",
			{ template: "{name}", parameters: { name: "Outcome" } },
		],
		rows: [["Success", "Failure"]],
	});

	assert.equal(duplicateTable.rows[0][0].heading.name, "Outcome");
	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [
					{
						definition: "Rule",
						examples: [
							{
								id: "duplicate-headings",
								content: [{ type: "table", table: duplicateTable }],
							},
						],
					},
				],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Example "duplicate-headings" ordinary example table 1 has duplicate expanded heading "Outcome" at positions 1 and 2.',
			].join("\n"),
		},
	);
});

test("validateSpecification rejects headings that differ only by case", () => {
	const caseVariantTable = table({
		headings: [
			{ template: "Name {value}", parameters: { value: "one" } },
			{ template: "name {value}", parameters: { value: "ONE" } },
		],
		rows: [["one", "two"]],
	});

	assert.doesNotThrow(() =>
		table({
			headings: ["Unpublished data", "UNPUBLISHED DATA"],
			rows: [["one", "two"]],
		}),
	);
	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [
					{
						definition: "Rule",
						examples: [
							{
								id: "case-variant-headings",
								content: [{ type: "table", table: caseVariantTable }],
							},
						],
					},
				],
			}),
		{
			message: [
				"Specification validation failed:",
				'- Example "case-variant-headings" ordinary example table 1 has duplicate expanded heading "name ONE" at positions 1 and 2.',
			].join("\n"),
		},
	);
});

test("table preserves headings that differ by whitespace", () => {
	const result = table({
		headings: ["Name", " Name"],
		rows: [["one", "two"]],
	});

	assert.equal(result.rows[0][0].heading.name, "Name");
	assert.equal(result.rows[0][1].heading.name, " Name");
});

test("table rejects empty headings", () => {
	assert.throws(() => table({ headings: [], rows: [[]] }), {
		message: "A table must contain at least one heading.",
	});
});

test("table normalises plain text headings into Heading objects", () => {
	const result = table({ headings: ["Heading"], rows: [["value"]] });
	assert.deepEqual(result.rows[0][0].heading, { name: "Heading" });
});

test("table normalises unpublished headings without exposing the wrapper", () => {
	const heading = {
		template: "Internal {name}",
		parameters: { name: "data" },
	};
	const result = table({
		headings: [unpublished(heading)],
		rows: [["value"]],
	});

	assert.deepEqual(result.rows[0][0].heading, {
		name: heading,
		published: false,
	});
	assert.equal(hasColumn(result, "Internal data"), true);
	assert.equal(cellAt(result.rows[0], "Internal data"), "value");
});

test("table treats parameterised headings with name and published properties as text", () => {
	const heading = {
		template: "Heading {value}",
		parameters: { value: "one" },
		name: "Not a heading",
		published: false,
	};
	const result = table({ headings: [heading], rows: [["value"]] });

	assert.deepEqual(result.rows[0][0].heading, { name: heading });
	assert.equal(hasColumn(result, "Heading one"), true);
});

test("table factory accepts only text or unpublished heading inputs", () => {
	const verifyHeadingInputTypes = (text: ParameterisedText): void => {
		table({
			headings: ["Literal", text, unpublished(text)],
			rows: [["a", "b", "c"]],
		});

		const arbitraryHeading = { name: "Internal", published: false };
		// @ts-expect-error Arbitrary Heading objects are not factory inputs.
		table({ headings: [arbitraryHeading], rows: [["value"]] });
	};
	void verifyHeadingInputTypes;
});

test("table requires at least one data row", () => {
	assert.throws(
		// @ts-expect-error The table factory requires at least one row.
		() => table({ headings: ["Heading"], rows: [] }),
		{ message: "A table must contain at least one data row." },
	);
});

test("hasColumn finds literal headings", () => {
	const result = table({ headings: ["Heading"], rows: [["value"]] });
	assert.equal(hasColumn(result, "Heading"), true);
	assert.equal(hasColumn(result, "heading"), false);
	assert.equal(hasColumn(result, "Missing"), false);
});

test("hasColumn matches expanded parameterised headings", () => {
	const result = table({
		headings: [{ template: "Heading {name}", parameters: { name: "one" } }],
		rows: [["value"]],
	});

	assert.equal(hasColumn(result, "Heading one"), true);
	assert.equal(hasColumn(result, "Heading {name}"), false);
});

test("Table requires factory construction and is readonly", () => {
	const verifyReadonlyTypes = (validated: Table): void => {
		// @ts-expect-error Tables must be constructed through the factory.
		const unvalidated: Table = { rows: validated.rows };
		void unvalidated;

		// @ts-expect-error Validated table properties are readonly.
		validated.rows = [];
		// @ts-expect-error Validated row collections are readonly.
		validated.rows.push([]);
		// @ts-expect-error Validated cell properties are readonly.
		validated.rows[0][0].value = "changed";
		// @ts-expect-error Heading properties are readonly.
		validated.rows[0][0].heading.name = "changed";
	};
	void verifyReadonlyTypes;
});

test("tabularExamples retains an ordered mixed-content outline", () => {
	const iterationTable = table({
		headings: ["Input"],
		rows: [["row value"]],
	});
	const outline: ExampleOutline = {
		content: [
			{
				type: "text",
				text: {
					template: "A {value}",
					parameters: { value: "parameterised" },
				},
			},
			{
				type: "table",
				table: table({
					caption: "Collective values",
					headings: ["Heading"],
					rows: [["outline value"]],
				}),
			},
			{ type: "text", text: "Final text" },
		],
	};
	const associatedData = { source: "shared" };

	const result = tabularExamples({
		id: "tabular-example",
		table: iterationTable,
		outline,
		associatedData,
	});

	assert.equal(result.outline, outline);
	assert.equal(result.table, iterationTable);
	assert.equal(result.associatedData, associatedData);
	assert.deepEqual(result.outline?.content, outline.content);
});

test("tabularExamples can be constructed without an outline", () => {
	const result = tabularExamples({
		id: "tabular-example",
		table: table({ headings: ["Input"], rows: [["row value"]] }),
	});

	assert.equal("outline" in result, false);
});

test("ParameterisedText properties and parameters are readonly", () => {
	const verifyReadonlyTypes = (text: ParameterisedText): void => {
		// @ts-expect-error Parameterised text templates are readonly.
		text.template = "changed";
		// @ts-expect-error Parameterised text parameters are readonly.
		text.parameters = {};
		// @ts-expect-error Individual parameter values are readonly.
		text.parameters.name = "changed";
	};
	void verifyReadonlyTypes;
});

test("ExampleOutline content property is readonly", () => {
	const verifyReadonlyTypes = (outline: ExampleOutline): void => {
		// @ts-expect-error Example outline content is readonly.
		outline.content = [{ type: "text", text: "changed" }];
	};
	void verifyReadonlyTypes;
});

test("cellAt looks up an exact heading and expands the value", () => {
	const row = table({
		headings: ["Fallback", "Preferred"],
		rows: [
			[
				{ template: "First {value}", parameters: { value: "cell" } },
				{ template: "Second {value}", parameters: { value: "cell" } },
			],
		],
	}).rows[0];

	assert.equal(cellAt(row, "Preferred"), "Second cell");
	assert.throws(() => cellAt(row, "preferred"), {
		message: 'Could not find a table cell with the heading: "preferred".',
	});
	assert.deepEqual(rawCellAt(row, "Preferred"), {
		template: "Second {value}",
		parameters: { value: "cell" },
	});
});

test("cellAt reports when the exact heading does not exist", () => {
	const row = table({
		headings: ["Heading"],
		rows: [["value"]],
	}).rows[0];
	assert.throws(() => cellAt(row, "Missing"), {
		message: 'Could not find a table cell with the heading: "Missing".',
	});
	assert.throws(() => rawCellAt(row, "Missing"), {
		message: 'Could not find a table cell with the heading: "Missing".',
	});
});

test("AnyOf lookups use the first matching alternative heading and expand the value", () => {
	const row = table({
		headings: ["Fallback", "Preferred"],
		rows: [
			[
				{ template: "First {value}", parameters: { value: "cell" } },
				{ template: "Second {value}", parameters: { value: "cell" } },
			],
		],
	}).rows[0];

	assert.equal(cellAtAnyOf(row, "Preferred", "Fallback"), "Second cell");
	assert.deepEqual(rawCellAtAnyOf(row, "Preferred", "Fallback"), {
		template: "Second {value}",
		parameters: { value: "cell" },
	});
});

test("AnyOf lookups fall back when the preferred heading is absent", () => {
	const row = table({
		headings: ["Fallback"],
		rows: [[{ template: "Fallback {value}", parameters: { value: "cell" } }]],
	}).rows[0];

	assert.equal(cellAtAnyOf(row, "Preferred", "Fallback"), "Fallback cell");
	assert.deepEqual(rawCellAtAnyOf(row, "Preferred", "Fallback"), {
		template: "Fallback {value}",
		parameters: { value: "cell" },
	});
});

test("AnyOf lookups report when none of the requested headings exist", () => {
	const row = table({
		headings: ["Heading"],
		rows: [["value"]],
	}).rows[0];
	assert.throws(() => cellAtAnyOf(row, "Missing", "Also missing"), {
		message:
			'Could not find a table cell with any of the headings: "Missing", "Also missing".',
	});
	assert.throws(() => rawCellAtAnyOf(row, "Missing", "Also missing"), {
		message:
			'Could not find a table cell with any of the headings: "Missing", "Also missing".',
	});
});

test("exact and AnyOf lookup APIs have distinct TypeScript signatures", () => {
	const verifyLookupTypes = (row: Row): void => {
		cellAt(row, "Heading");
		cellAtAnyOf(row, "Preferred", "Fallback");
		rawCellAt(row, "Heading");
		rawCellAtAnyOf(row, "Preferred", "Fallback");

		// @ts-expect-error Exact-heading lookups accept only one heading.
		cellAt(row, "Preferred", "Fallback");
		// @ts-expect-error Exact-heading lookups accept only one heading.
		rawCellAt(row, "Preferred", "Fallback");
	};
	void verifyLookupTypes;
});

test("textAt returns the text payload at the requested index", () => {
	assert.deepEqual(textAt(example, 0), {
		template: "A {value}",
		parameters: { value: "test" },
	});
});

test("textAt returns literal text", () => {
	assert.equal(textAt(literalExample, 0), "A literal value");
});

test("textAt reports an out-of-range index", () => {
	assert.throws(() => textAt(example, 2), {
		message:
			'Example "sample" has 1 text item; textAt() index 2 is out of range.',
	});
});

test("textAt indexes text items regardless of intervening tables", () => {
	const interleavedExample: Example = {
		id: "interleaved",
		content: [
			{ type: "table", table: table({ headings: ["First"], rows: [["one"]] }) },
			{ type: "text", text: "First text" },
			{
				type: "table",
				table: table({ headings: ["Second"], rows: [["two"]] }),
			},
			{ type: "text", text: "Second text" },
		],
	};

	assert.equal(textAt(interleavedExample, 0), "First text");
	assert.equal(textAt(interleavedExample, 1), "Second text");
});

test("textAt reports the number of available text items", () => {
	assert.throws(() => textAt(example, 1), {
		message:
			'Example "sample" has 1 text item; textAt() index 1 is out of range.',
	});
});

test("textAt reports when there are no text items", () => {
	assert.throws(() => textAt(tableFirstExample, 0), {
		message:
			'Example "table-first" has 0 text items; textAt() index 0 is out of range.',
	});
});

test("textAt reports the plural count when an index exceeds multiple text items", () => {
	const multipleTextsExample: Example = {
		id: "multiple-texts",
		content: [
			{ type: "text", text: "First" },
			{
				type: "table",
				table: table({ headings: ["Heading"], rows: [["value"]] }),
			},
			{ type: "text", text: "Second" },
		],
	};

	assert.throws(() => textAt(multipleTextsExample, 2), {
		message:
			'Example "multiple-texts" has 2 text items; textAt() index 2 is out of range.',
	});
});

test("tableAt returns the table payload at the requested index", () => {
	assert.deepEqual(tableAt(example, 0), {
		rows: [[{ heading: { name: "Heading" }, value: "value" }]],
	});
});

test("tableAt indexes tables regardless of intervening text", () => {
	const interleavedExample: Example = {
		id: "interleaved",
		content: [
			{ type: "text", text: "Before" },
			{ type: "table", table: table({ headings: ["First"], rows: [["one"]] }) },
			{ type: "text", text: "Between" },
			{
				type: "table",
				table: table({ headings: ["Second"], rows: [["two"]] }),
			},
		],
	};

	assert.equal(tableAt(interleavedExample, 0).rows[0][0].value, "one");
	assert.equal(tableAt(interleavedExample, 1).rows[0][0].value, "two");
});

test("tableAt returns a table at the start of an example", () => {
	assert.deepEqual(tableAt(tableFirstExample, 0), {
		rows: [[{ heading: { name: "Heading" }, value: "value" }]],
	});
});

test("tableAt returns parameterised headers and cells", () => {
	assert.deepEqual(tableAt(parameterisedTableExample, 0), {
		rows: [
			[
				{
					heading: {
						name: {
							template: "Heading {name}",
							parameters: { name: "one" },
						},
					},
					value: { template: "Value {name}", parameters: { name: "two" } },
				},
			],
		],
	});
});

test("tableAt reports an out-of-range index", () => {
	assert.throws(() => tableAt(example, 2), {
		message: 'Example "sample" has 1 table; tableAt() index 2 is out of range.',
	});
});

test("tableAt reports the number of available tables", () => {
	assert.throws(() => tableAt(example, 1), {
		message: 'Example "sample" has 1 table; tableAt() index 1 is out of range.',
	});
});

test("tableAt reports when there are no tables", () => {
	assert.throws(() => tableAt(literalExample, 0), {
		message:
			'Example "literal" has 0 tables; tableAt() index 0 is out of range.',
	});
});

test("tableAt reports the plural count when an index exceeds multiple tables", () => {
	const multipleTablesExample: Example = {
		id: "multiple-tables",
		content: [
			{ type: "table", table: table({ headings: ["First"], rows: [["one"]] }) },
			{ type: "text", text: "Between" },
			{
				type: "table",
				table: table({ headings: ["Second"], rows: [["two"]] }),
			},
		],
	};

	assert.throws(() => tableAt(multipleTablesExample, 2), {
		message:
			'Example "multiple-tables" has 2 tables; tableAt() index 2 is out of range.',
	});
});

test("soleTable returns the only table regardless of its position", () => {
	const expectedTable = table({ headings: ["Heading"], rows: [["value"]] });
	const surroundedExample: Example = {
		id: "surrounded",
		content: [
			{ type: "text", text: "Before" },
			{ type: "table", table: expectedTable },
			{ type: "text", text: "After" },
		],
	};

	assert.equal(soleTable(surroundedExample), expectedTable);
});

test("soleTable reports when an example contains no tables", () => {
	assert.throws(() => soleTable(literalExample), {
		message:
			'Example "literal" contains no tables; soleTable() requires exactly one.',
	});
});

test("soleTable reports when an example contains multiple tables", () => {
	const multipleTablesExample: Example = {
		id: "multiple-tables",
		content: [
			{ type: "table", table: table({ headings: ["First"], rows: [["one"]] }) },
			{ type: "text", text: "Between" },
			{
				type: "table",
				table: table({ headings: ["Second"], rows: [["two"]] }),
			},
		],
	};

	assert.throws(() => soleTable(multipleTablesExample), {
		message:
			'Example "multiple-tables" contains multiple tables; soleTable() requires exactly one. Use tableAt() to select a table by position.',
	});
});

test("soleText returns the only text regardless of its position among tables", () => {
	const firstTable = table({ headings: ["First"], rows: [["one"]] });
	const secondTable = table({ headings: ["Second"], rows: [["two"]] });
	const beforeTables: Example = {
		id: "text-before-tables",
		content: [
			{ type: "text", text: "Before" },
			{ type: "table", table: firstTable },
		],
	};
	const betweenTables: Example = {
		id: "text-between-tables",
		content: [
			{ type: "table", table: firstTable },
			{ type: "text", text: "Between" },
			{ type: "table", table: secondTable },
		],
	};
	const afterTables: Example = {
		id: "text-after-tables",
		content: [
			{ type: "table", table: secondTable },
			{ type: "text", text: "After" },
		],
	};

	assert.equal(soleText(beforeTables), "Before");
	assert.equal(soleText(betweenTables), "Between");
	assert.equal(soleText(afterTables), "After");
});

test("soleText reports when an example contains no text items", () => {
	assert.throws(() => soleText(tableFirstExample), {
		message:
			'Example "table-first" contains no text items; soleText() requires exactly one.',
	});
});

test("soleText reports when an example contains multiple text items", () => {
	const multipleTextsExample: Example = {
		id: "multiple-texts",
		content: [
			{ type: "text", text: "First" },
			{
				type: "table",
				table: table({ headings: ["Heading"], rows: [["value"]] }),
			},
			{ type: "text", text: "Second" },
		],
	};

	assert.throws(() => soleText(multipleTextsExample), {
		message:
			'Example "multiple-texts" contains multiple text items; soleText() requires exactly one. Use textAt() to select a text item by position.',
	});
});
