import assert from "node:assert/strict";
import { test } from "node:test";

import { renderSpecification } from "../src/markdown-renderer.ts";
import {
	allTables,
	allText,
	cellAt,
	cellAtAnyOf,
	type Example,
	type ExampleOutline,
	exampleOutline,
	expandText,
	hasColumn,
	isExampleOutline,
	isStandaloneExamplesTable,
	materialiseExamples,
	type ParameterisedText,
	type Row,
	rawCellAt,
	rawCellAtAnyOf,
	type Specification,
	type StandaloneExamplesTable,
	soleTable,
	soleText,
	standaloneExamplesTable,
	type Table,
	type Text,
	table,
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
				headings: ["Heading"],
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

test("materialiseExamples aliases validateSpecification", () => {
	assert.equal(materialiseExamples, validateSpecification);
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

test("validateSpecification materialises row-generated examples", () => {
	const tabularExample = standaloneExamplesTable({
		id: "validated-rows",
		examplesTable: table({ headings: ["Value"], rows: [["one"], ["two"]] }),
	});
	const specification: Specification = {
		title: "Specification",
		rules: [{ definition: "Rule", examples: [example, tabularExample] }],
	};
	const materialised = validateSpecification(specification);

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
});

test("validateSpecification expands tabular rows while preserving table metadata", () => {
	const associatedData = { source: "shared" };
	const sourceTable = table({
		caption: "Version outcomes",
		headings: ["Starting version", unpublished("Internal key"), "Result"],
		rows: [
			["v1.0.0", "case-one", "v1.0.1"],
			["v1.0.1", "case-two", "v1.0.2"],
		],
	});
	const tabularExample = standaloneExamplesTable({
		id: "version-outcomes",
		examplesTable: sourceTable,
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

	const materialised = validateSpecification(specification);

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
	assert.deepEqual(allTables(firstExample)[0].rows, [
		[
			{ heading: { name: "Starting version" }, value: "v1.0.0" },
			{
				heading: { name: "Internal key", published: false },
				value: "case-one",
			},
			{ heading: { name: "Result" }, value: "v1.0.1" },
		],
	]);
	assert.equal(allTables(firstExample)[0].caption, "Version outcomes");
	assert.deepEqual(
		allTables(secondExample)[0].rows[0].map((cell) => cell.value),
		["v1.0.1", "case-two", "v1.0.2"],
	);
	assert.equal(sourceTable.rows.length, 2);
});

test("validateSpecification binds published row values throughout an outline", () => {
	const outlineText: ParameterisedText = {
		template: "Apply {increment-name} by {increment}",
		parameters: { source: "outline" },
	};
	const outlineTable = table({
		caption: "Results for increment-name",
		headings: ["Expected increment-name"],
		rows: [[{ template: "Use {increment}", parameters: {} }]],
	});
	const outlineContent = [
		{ type: "text", text: outlineText },
		{ type: "table", table: outlineTable },
	] satisfies ExampleOutline["content"];
	const associatedData = { source: "shared" };
	const outline = exampleOutline({
		id: "increments",
		content: outlineContent,
		examplesTable: table({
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
		associatedData,
	});

	const materialised = validateSpecification({
		title: "Specification",
		rules: [{ definition: "Rule", examples: [outline] }],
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
	const firstText = allText(firstExample)[0];
	const secondText = allText(secondExample)[0];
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

	const firstOutlineTable = allTables(firstExample)[0];
	assert.equal(firstOutlineTable.caption, "Results for increment-name");
	assert.equal(
		firstOutlineTable.rows[0][0].heading.name,
		"Expected increment-name",
	);
	assert.deepEqual(firstOutlineTable.rows[0][0].value, {
		template: "Use {increment}",
		parameters: { "increment-name": "major", increment: "1" },
	});
	assert.deepEqual(
		allTables(firstExample)[1].rows[0].map((cell) => cell.value),
		["major", "case-one", { template: "{value}", parameters: { value: "1" } }],
	);
	assert.deepEqual(outline.content[0], { type: "text", text: outlineText });
	assert.equal(outlineTable.caption, "Results for increment-name");
	assert.equal(outlineTable.rows[0][0].heading.name, "Expected increment-name");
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

test("validateSpecification binds a source heading named __proto__", () => {
	const tabularExample = exampleOutline({
		id: "proto-heading",
		content: [
			{
				type: "table",
				table: table({
					headings: ["__proto__"],
					rows: [[{ template: "{__proto__}", parameters: {} }]],
				}),
			},
		],
		examplesTable: table({ headings: ["__proto__"], rows: [["available"]] }),
	});

	const [materialised] = validateSpecification({
		title: "Specification",
		rules: [{ definition: "Rule", examples: [tabularExample] }],
	});
	assert.ok(materialised);
	const outlineTable = allTables(materialised)[0];
	assert.equal(outlineTable.rows[0][0].heading.name, "__proto__");
	assert.equal(expandText(outlineTable.rows[0][0].value), "available");
});

test("validateSpecification leaves row parameterisation untouched without an outline", () => {
	const value: ParameterisedText = {
		template: "{unresolved}",
		parameters: {},
	};
	const tabularExample = standaloneExamplesTable({
		id: "unbound-rows",
		examplesTable: table({ headings: ["Value"], rows: [[value]] }),
	});

	const [materialised] = validateSpecification({
		title: "Specification",
		rules: [{ definition: "Rule", examples: [tabularExample] }],
	});

	assert.ok(materialised);
	assert.deepEqual(allTables(materialised)[0].rows[0][0].value, value);
});

test("validateSpecification reports outline parameter collisions, including unused keys", () => {
	const tabularExample = exampleOutline({
		id: "colliding-outline",
		content: [
			{
				type: "text",
				text: {
					template: "No placeholder",
					parameters: { unused: "same value" },
				},
			},
		],
		examplesTable: table({ headings: ["unused"], rows: [["same value"]] }),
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
				'- Example outline "colliding-outline" source row 1 outline text item 1 has a parameter collision for "unused".',
			].join("\n"),
		},
	);
});

test("validateSpecification reports unresolved outline placeholders with row context", () => {
	const tabularExample = exampleOutline({
		id: "unresolved-outline",
		content: [
			{
				type: "text",
				text: { template: "Apply {Increment-name}", parameters: {} },
			},
		],
		examplesTable: table({ headings: ["increment-name"], rows: [["major"]] }),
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
				'- Example outline "unresolved-outline" source row 1 outline text item 1 has an unresolved parameter "Increment-name".',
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

	assert.equal(isExampleOutline(ordinaryExample), false);
	assert.equal(isStandaloneExamplesTable(ordinaryExample), false);
	assert.doesNotThrow(() => validateSpecification(specification));
	assert.equal(validateSpecification(specification)[0], ordinaryExample);
	assert.equal(validateSpecification(specification)[0].content[0].type, "text");
	assert.match(renderSpecification(specification), /Ordinary content/);
	assert.doesNotMatch(renderSpecification(specification), /top-level/);
});

test("validateSpecification rejects collisions across explicit and generated IDs", () => {
	const tabularExample = (
		id: string,
	): ReturnType<typeof standaloneExamplesTable> =>
		standaloneExamplesTable({
			id,
			examplesTable: table({ headings: ["Value"], rows: [["one"]] }),
		});
	const assertCollision = (
		examples: (Example | ReturnType<typeof standaloneExamplesTable>)[],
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
		message: /conflicts with row-generating example ID prefix/,
	});
}

function assertSameRulePrefixConflict(
	first: Example | ReturnType<typeof standaloneExamplesTable>,
	second: Example | ReturnType<typeof standaloneExamplesTable>,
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
	first: Example | ReturnType<typeof standaloneExamplesTable>,
	second: Example | ReturnType<typeof standaloneExamplesTable>,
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
	const tabularExample = standaloneExamplesTable({
		id: "calculating-next-version",
		examplesTable: table({ headings: ["Value"], rows: [["one"], ["two"]] }),
	});
	const longerTabularExample = standaloneExamplesTable({
		id: "calculating-next-version-extra",
		examplesTable: table({ headings: ["Value"], rows: [["one"]] }),
	});
	const concatenatedTabularExample = standaloneExamplesTable({
		id: "calculating-next-versionextra",
		examplesTable: table({ headings: ["Value"], rows: [["one"]] }),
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
		validateSpecification({
			title: "Specification",
			rules: [{ definition: "Rule", examples: [tabularExample] }],
		}).map((item) => item.id),
		[
			"calculating-next-version-tabularexamplerow1",
			"calculating-next-version-tabularexamplerow2",
		],
	);
});

test("validateSpecification rejects structurally invalid standalone examples tables", () => {
	const invalidExamplesTable = standaloneExamplesTable({
		id: "invalid",
		examplesTable: table({ headings: ["Heading"], rows: [["value"]] }),
	});
	Reflect.set(invalidExamplesTable, "examplesTable", { rows: [] });

	assert.throws(
		() =>
			validateSpecification({
				title: "Specification",
				rules: [{ definition: "Rule", examples: [invalidExamplesTable] }],
			}),
		{
			message:
				'Standalone examples table "invalid" must contain a table with at least one row.',
		},
	);
});

test("validateSpecification validates ordinary headings and collects duplicates", () => {
	const invalidExample: Example = {
		id: "heading-errors",
		content: [
			{
				type: "table",
				table: table({
					headings: ["Name", "name"],
					rows: [["one", "two"]],
				}),
			},
			{
				type: "table",
				table: table({
					headings: ["Outcome", "OUTCOME"],
					rows: [["four", "five"]],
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
				'- Example "heading-errors" ordinary example table 1 has duplicate heading "name" at positions 1 and 2.',
				'- Example "heading-errors" ordinary example table 2 has duplicate heading "OUTCOME" at positions 1 and 2.',
			].join("\n"),
		},
	);
});

test("validateSpecification checks source iteration headings, including unpublished ones", () => {
	const tabularExample = standaloneExamplesTable({
		id: "source-headings",
		examplesTable: table({
			headings: ["Value", unpublished("Internal"), unpublished("VALUE")],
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
				'- Standalone examples table "source-headings" source iteration table has duplicate heading "VALUE" at positions 1 and 3.',
			].join("\n"),
		},
	);
});

test("validateSpecification checks static outline headings for each source row", () => {
	const tabularExample = exampleOutline({
		id: "bound-headings",
		content: [
			{
				type: "table",
				table: table({
					headings: ["Expected", "expected"],
					rows: [["one", "two"]],
				}),
			},
		],
		examplesTable: table({
			headings: ["kind"],
			rows: [["major"], ["minor"]],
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
				'- Example outline "bound-headings" source row 1 outline table 1 has duplicate heading "expected" at positions 1 and 2.',
				'- Example outline "bound-headings" source row 2 outline table 1 has duplicate heading "expected" at positions 1 and 2.',
			].join("\n"),
		},
	);
});

test("validateSpecification checks safe outline headings after other outline bindings fail", () => {
	const tabularExample = exampleOutline({
		id: "independent-outline-headings",
		content: [
			{
				type: "text",
				text: { template: "Text {missing-text}", parameters: {} },
			},
			{
				type: "table",
				table: table({
					headings: ["Name", "name"],
					rows: [["one", "two"]],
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
		examplesTable: table({ headings: ["kind"], rows: [["major"]] }),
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
				'- Example outline "independent-outline-headings" source row 1 outline text item 1 has an unresolved parameter "missing-text".',
				'- Example outline "independent-outline-headings" source row 1 outline table 1 has duplicate heading "name" at positions 1 and 2.',
				'- Example outline "independent-outline-headings" source row 1 outline table 2 has duplicate heading "result" at positions 1 and 2.',
			].join("\n"),
		},
	);
});

test("duplicate source headings do not suppress source cell binding errors", () => {
	const tabularExample = exampleOutline({
		id: "invalid-published-headings",
		content: [
			{
				type: "table",
				table: table({
					headings: ["Name", "name"],
					rows: [["one", "two"]],
				}),
			},
		],
		examplesTable: table({
			headings: ["Value", "value"],
			rows: [
				[
					{ template: "{missing-first}", parameters: {} },
					{ template: "{missing-second}", parameters: {} },
				],
				["first", "second"],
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
				'- Example outline "invalid-published-headings" source iteration table has duplicate heading "value" at positions 1 and 2.',
				'- Example outline "invalid-published-headings" source row 1 column 1 has an unresolved parameter "missing-first".',
				'- Example outline "invalid-published-headings" source row 1 column 2 has an unresolved parameter "missing-second".',
			].join("\n"),
		},
	);
});

test("outline parameter collisions do not suppress independent duplicate headings", () => {
	const tabularExample = exampleOutline({
		id: "proto-collision-and-duplicate-headings",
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
		examplesTable: table({ headings: ["__proto__"], rows: [["available"]] }),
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
				'- Example outline "proto-collision-and-duplicate-headings" source row 1 outline text item 1 has a parameter collision for "__proto__".',
				'- Example outline "proto-collision-and-duplicate-headings" source row 1 outline table 1 has duplicate heading "name" at positions 1 and 2.',
			].join("\n"),
		},
	);
});

test("outline cell binding errors do not suppress independent duplicate headings", () => {
	const tabularExample = exampleOutline({
		id: "outline-cell-and-duplicate-headings",
		content: [
			{
				type: "table",
				table: table({
					headings: ["Expected MAJOR", "expected MAJOR"],
					rows: [[{ template: "{missing-cell}", parameters: {} }, "available"]],
				}),
			},
		],
		examplesTable: table({ headings: ["kind"], rows: [["major"]] }),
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
				'- Example outline "outline-cell-and-duplicate-headings" source row 1 outline table 1 has duplicate heading "expected MAJOR" at positions 1 and 2.',
				'- Example outline "outline-cell-and-duplicate-headings" source row 1 outline table 1 source row 1 column 1 has an unresolved parameter "missing-cell".',
			].join("\n"),
		},
	);
});

test("failed source rows skip their outline checks while later rows are validated", () => {
	const tabularExample = exampleOutline({
		id: "row-binding-failures",
		content: [
			{
				type: "table",
				table: table({
					headings: ["Kind", "Other", "Literal", "LITERAL"],
					rows: [["one", "two", "three", "four"]],
				}),
			},
		],
		examplesTable: table({
			headings: ["kind", "other"],
			rows: [
				[
					{ template: "{missing-value}", parameters: {} },
					{ template: "{missing-other}", parameters: {} },
				],
				["available", "available"],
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
				'- Example outline "row-binding-failures" source row 1 column 1 has an unresolved parameter "missing-value".',
				'- Example outline "row-binding-failures" source row 1 column 2 has an unresolved parameter "missing-other".',
				'- Example outline "row-binding-failures" source row 2 outline table 1 has duplicate heading "LITERAL" at positions 3 and 4.',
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

test("table pairs values with static headings", () => {
	const value = { template: "Value {name}", parameters: { name: "two" } };
	const result = table({
		headings: ["Heading", unpublished("Second")],
		rows: [[value, "other"]],
	});

	assert.deepEqual(result, {
		rows: [
			[
				{ heading: { name: "Heading" }, value },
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
		headings: ["Outcome", "Outcome"],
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
				'- Example "duplicate-headings" ordinary example table 1 has duplicate heading "Outcome" at positions 1 and 2.',
			].join("\n"),
		},
	);
});

test("validateSpecification rejects headings that differ only by case", () => {
	const caseVariantTable = table({
		headings: ["Name", "name"],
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
				'- Example "case-variant-headings" ordinary example table 1 has duplicate heading "name" at positions 1 and 2.',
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
	const result = table({
		headings: [unpublished("Internal data")],
		rows: [["value"]],
	});

	assert.deepEqual(result.rows[0][0].heading, {
		name: "Internal data",
		published: false,
	});
	assert.equal(hasColumn(result, "Internal data"), true);
	assert.equal(cellAt(result.rows[0], "Internal data"), "value");
});

test("table factory accepts only strings or unpublished heading inputs", () => {
	const verifyHeadingInputTypes = (text: ParameterisedText): void => {
		table({
			headings: ["Literal", unpublished("Internal")],
			caption: "Caption",
			rows: [["a", "b"]],
		});
		table({
			// @ts-expect-error Parameterised text is not a heading input.
			headings: [text],
			rows: [["a"]],
		});
		// @ts-expect-error Unpublished headings also require a string.
		unpublished(text);
		// @ts-expect-error Captions are static strings.
		table({ headings: ["Heading"], caption: text, rows: [["value"]] });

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

test("hasColumn matches static heading strings literally", () => {
	const result = table({
		headings: ["Heading {name}"],
		rows: [["value"]],
	});

	assert.equal(hasColumn(result, "Heading {name}"), true);
	assert.equal(hasColumn(result, "Heading one"), false);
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

test("exampleOutline retains ordered content and owns its iteration table", () => {
	const iterationTable = table({
		headings: ["Input"],
		rows: [["row value"]],
	});
	const content = [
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
	] satisfies ExampleOutline["content"];
	const associatedData = { source: "shared" };

	const result = exampleOutline({
		id: "tabular-example",
		content,
		examplesTable: iterationTable,
		associatedData,
	});

	assert.equal(isExampleOutline(result), true);
	assert.equal(isStandaloneExamplesTable(result), false);
	assert.deepEqual(result.content, content);
	assert.equal(result.examplesTable, iterationTable);
	assert.equal(result.associatedData, associatedData);
});

test("standaloneExamplesTable directly owns its row-generating table", () => {
	const result = standaloneExamplesTable({
		id: "tabular-example",
		examplesTable: table({ headings: ["Input"], rows: [["row value"]] }),
	});

	assert.equal(isExampleOutline(result), false);
	assert.equal(isStandaloneExamplesTable(result), true);
	assert.equal(result.examplesTable.rows[0][0].value, "row value");
});

test("standaloneExamplesTable does not retain an outline brand", () => {
	const outline = exampleOutline({
		id: "outline",
		content: [{ type: "text", text: "Shared content" }],
		examplesTable: table({ headings: ["Input"], rows: [["row value"]] }),
	});

	// @ts-expect-error An outline cannot be used as standalone-table input.
	const result = standaloneExamplesTable(outline);

	assert.equal(isExampleOutline(result), false);
	assert.equal(isStandaloneExamplesTable(result), true);
	assert.equal("content" in result, false);
	assert.equal(result.id, outline.id);
	assert.equal(result.examplesTable, outline.examplesTable);
});

test("row-generating constructs cannot be used as ordinary examples", () => {
	const verifyConstructTypes = (
		example: Example,
		outline: ExampleOutline,
		examplesTable: StandaloneExamplesTable,
	): void => {
		const ordinary: Example = example;
		void ordinary;

		// @ts-expect-error Outlines must be materialised before execution.
		const outlineAsExample: Example = outline;
		// @ts-expect-error Standalone tables must be materialised before execution.
		const tableAsExample: Example = examplesTable;
		// @ts-expect-error Helpers for executable examples reject outlines.
		soleTable(outline);
		// @ts-expect-error Helpers for executable examples reject standalone tables.
		soleTable(examplesTable);
		void outlineAsExample;
		void tableAsExample;
	};
	void verifyConstructTypes;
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
	verifyReadonlyTypes(
		exampleOutline({
			id: "readonly-outline",
			content: [{ type: "text", text: "content" }],
			examplesTable: table({ headings: ["Input"], rows: [["value"]] }),
		}),
	);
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

test("allText returns text payloads in content order in a fresh array", () => {
	const firstText: Text = {
		template: "First {value}",
		parameters: { value: "text" },
	};
	const interleavedExample: Example = {
		id: "interleaved",
		content: [
			{ type: "text", text: firstText },
			{ type: "table", table: table({ headings: ["First"], rows: [["one"]] }) },
			{ type: "text", text: "Second text" },
			{
				type: "table",
				table: table({ headings: ["Second"], rows: [["two"]] }),
			},
		],
	};
	const texts = allText(interleavedExample);

	assert.deepEqual(texts, [
		{ template: "First {value}", parameters: { value: "text" } },
		"Second text",
	]);
	assert.equal(texts[0], firstText);
	assert.notEqual(texts, allText(interleavedExample));
});

test("allText returns literal text and an empty collection when there are no text items", () => {
	assert.deepEqual(allText(literalExample), ["A literal value"]);
	assert.deepEqual(allText(tableFirstExample), []);
});

test("allTables returns table references in content order in a fresh array", () => {
	const firstTable = table({ headings: ["First"], rows: [["one"]] });
	const secondTable = table({ headings: ["Second"], rows: [["two"]] });
	const interleavedExample: Example = {
		id: "interleaved",
		content: [
			{ type: "text", text: "Before" },
			{ type: "table", table: firstTable },
			{ type: "text", text: "Between" },
			{ type: "table", table: secondTable },
		],
	};
	const tables = allTables(interleavedExample);

	assert.deepEqual(tables, [firstTable, secondTable]);
	assert.equal(tables[0], firstTable);
	assert.notEqual(tables, allTables(interleavedExample));
});

test("allTables returns an empty collection when there are no tables", () => {
	assert.deepEqual(allTables(literalExample), []);
});

test("allTables preserves parameterised cells", () => {
	assert.deepEqual(allTables(parameterisedTableExample)[0], {
		rows: [
			[
				{
					heading: {
						name: "Heading",
					},
					value: { template: "Value {name}", parameters: { name: "two" } },
				},
			],
		],
	});
});

test("collection helper signatures expose readonly arrays", () => {
	const verifyCollectionTypes = (subject: Example): void => {
		// @ts-expect-error Collection results are readonly.
		allText(subject).push("text");
		// @ts-expect-error Collection results are readonly.
		allTables(subject).push(
			table({ headings: ["Heading"], rows: [["value"]] }),
		);
	};
	void verifyCollectionTypes;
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
			'Example "multiple-tables" contains multiple tables; soleTable() requires exactly one. Use allTables(example)[index] to select a table by position.',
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
			'Example "multiple-texts" contains multiple text items; soleText() requires exactly one. Use allText(example)[index] to select a text item by position.',
	});
});
