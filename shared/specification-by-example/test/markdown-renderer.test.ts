import assert from "node:assert/strict";
import { test } from "node:test";
import { renderSpecification } from "../src/markdown-renderer.ts";
import type {
	ContentItem,
	Specification,
} from "../src/specification-by-example.ts";
import {
	table,
	tabularExamples,
	unpublished,
	validateSpecification,
} from "../src/specification-by-example.ts";

test("renderSpecification expands parameterised text", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					{
						id: "version-release",
						content: [
							{
								type: "text",
								text: {
									template: "A `{version}` release",
									parameters: { version: "v1.2.3" },
								},
							},
						],
					},
				],
			},
		],
	};

	assert.equal(
		renderSpecification(specification),
		[
			"# A specification",
			"",
			"---",
			"",
			"## Rule",
			"",
			"The rule.",
			"",
			"### Example",
			"",
			"A `v1.2.3` release",
			"",
			"---",
		].join("\n"),
	);
});

test("renderSpecification includes an overview before the rules", () => {
	const specification: Specification = {
		title: "A specification",
		overview: {
			template: "The {kind} resolver.",
			parameters: { kind: "semantic version" },
		},
		rules: [
			{
				definition: "The rule.",
				examples: [
					{
						id: "overview",
						content: [{ type: "text", text: "An example." }],
					},
				],
			},
		],
	};

	assert.equal(
		renderSpecification(specification),
		[
			"# A specification",
			"",
			"---",
			"",
			"## Overview",
			"",
			"The semantic version resolver.",
			"",
			"## Rule",
			"",
			"The rule.",
			"",
			"### Example",
			"",
			"An example.",
			"",
			"---",
		].join("\n"),
	);
});

test("renderSpecification preserves ordered content, tables, rules, and examples", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The first rule.",
				examples: [
					{
						id: "ordered-content",
						content: [
							{
								type: "text",
								text: "Before the table.",
							},
							{
								type: "table",
								table: table({
									caption: {
										template: "A {kind} caption.",
										parameters: { kind: "table" },
									},
									headings: ["Name", "Value"],
									rows: [
										["first", "one"],
										["second", "two"],
									],
								}),
							},
							{
								type: "text",
								text: "After the table.",
							},
						],
					},
					{
						id: "second-example",
						content: [
							{
								type: "text",
								text: "A second example.",
							},
						],
					},
				],
			},
			{
				definition: "The second rule.",
				examples: [
					{
						id: "different-table",
						content: [
							{
								type: "table",
								table: table({
									headings: ["Only heading"],
									rows: [["only row"]],
								}),
							},
							{
								type: "text",
								text: "A table with a different shape.",
							},
						],
					},
				],
			},
		],
	};

	assert.equal(
		renderSpecification(specification),
		[
			"# A specification",
			"",
			"---",
			"",
			"## Rule",
			"",
			"The first rule.",
			"",
			"### Example",
			"",
			"Before the table.",
			"",
			"A table caption.",
			"",
			"| Name | Value |",
			"|---|---|",
			"| first | one |",
			"| second | two |",
			"",
			"After the table.",
			"",
			"### Example",
			"",
			"A second example.",
			"",
			"---",
			"",
			"## Rule",
			"",
			"The second rule.",
			"",
			"### Example",
			"",
			"| Only heading |",
			"|---|",
			"| only row |",
			"",
			"A table with a different shape.",
			"",
			"---",
		].join("\n"),
	);
});

test("renderSpecification renders tabular examples with outline text", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					tabularExamples({
						id: "row-wise",
						table: table({
							headings: ["Input", "Result"],
							rows: [
								["one", "first"],
								["two", "second"],
							],
						}),
						outline: {
							content: [
								{ type: "text", text: "When an input is processed." },
								{ type: "text", text: "Then its result is produced." },
							],
						},
					}),
				],
			},
		],
	};

	assert.match(
		renderSpecification(specification),
		/### Example Outline\n\nWhen an input is processed\.\n\nThen its result is produced\.\n\n#### Examples\n\n\| Input \| Result \|\n\|---\|---\|\n\| one \| first \|\n\| two \| second \|/,
	);
});

test("renderSpecification preserves row-bound outline text placeholders", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					tabularExamples({
						id: "row-wise",
						table: table({
							headings: ["version"],
							rows: [["1.2.3"]],
						}),
						outline: {
							content: [
								{
									type: "text",
									text: {
										template: "When deploying {version} to {environment}.",
										parameters: { environment: "production" },
									},
								},
							],
						},
					}),
				],
			},
		],
	};

	assert.match(
		renderSpecification(specification),
		/When deploying \{version\} to production\./,
	);
});

test("renderSpecification preserves row-bound placeholders in collective tables", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					tabularExamples({
						id: "row-wise",
						table: table({
							headings: ["version"],
							rows: [["1.2.3"]],
						}),
						outline: {
							content: [
								{
									type: "table",
									table: table({
										caption: {
											template: "Results for {version}",
											parameters: {},
										},
										headings: [
											{
												template: "Observed {version}",
												parameters: {},
											},
										],
										rows: [
											[
												{
													template: "Value for {version}",
													parameters: {},
												},
											],
										],
									}),
								},
							],
						},
					}),
				],
			},
		],
	};

	assert.match(
		renderSpecification(specification),
		/Results for \{version\}\n\n\| Observed \{version\} \|\n\|---\|\n\| Value for \{version\} \|/,
	);
});

test("renderSpecification does not use collective table headings to preserve placeholders", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					tabularExamples({
						id: "row-wise",
						table: table({
							headings: ["version"],
							rows: [["1.2.3"]],
						}),
						outline: {
							content: [
								{
									type: "table",
									table: table({
										headings: ["collective-only"],
										rows: [
											[
												{
													template: "{collective-only}",
													parameters: {},
												},
											],
										],
									}),
								},
							],
						},
					}),
				],
			},
		],
	};

	assert.throws(() => renderSpecification(specification), {
		message: "Unknown example placeholder: {collective-only}",
	});
});

test("renderSpecification does not preserve placeholders for unpublished iteration headings", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					tabularExamples({
						id: "row-wise",
						table: table({
							headings: ["Version", unpublished("internal")],
							rows: [["1.2.3", "secret"]],
						}),
						outline: {
							content: [
								{
									type: "text",
									text: {
										template: "Internal value: {internal}",
										parameters: {},
									},
								},
							],
						},
					}),
				],
			},
		],
	};

	assert.throws(() => renderSpecification(specification), {
		message: "Unknown example placeholder: {internal}",
	});
});

test("renderSpecification does not expand unpublished headings without an outline", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					tabularExamples({
						id: "row-wise",
						table: table({
							headings: [
								"Visible",
								unpublished({ template: "{unknown}", parameters: {} }),
							],
							rows: [["shown", "hidden"]],
						}),
					}),
				],
			},
		],
	};

	assert.match(
		renderSpecification(specification),
		/\| Visible \|\n\|---\|\n\| shown \|/,
	);
});

test("renderSpecification rejects unknown outline placeholders", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					tabularExamples({
						id: "row-wise",
						table: table({
							headings: ["version"],
							rows: [["1.2.3"]],
						}),
						outline: {
							content: [
								{
									type: "text",
									text: {
										template: "When using {unknown}.",
										parameters: {},
									},
								},
							],
						},
					}),
				],
			},
		],
	};

	assert.throws(() => renderSpecification(specification), {
		message: "Unknown example placeholder: {unknown}",
	});
});

test("renderSpecification preserves outline content order before the iteration table", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					tabularExamples({
						id: "row-wise",
						table: table({
							caption: "Outcomes",
							headings: ["Input", "Result"],
							rows: [
								["one", "first"],
								["two", "second"],
							],
						}),
						outline: {
							content: [
								{ type: "text", text: "Before the collective table." },
								{
									type: "table",
									table: table({
										caption: "Shared conditions",
										headings: ["Condition"],
										rows: [["The service is available."]],
									}),
								},
								{ type: "text", text: "After the collective table." },
							],
						},
					}),
				],
			},
		],
	};

	assert.match(
		renderSpecification(specification),
		/### Example Outline\n\nBefore the collective table\.\n\nShared conditions\n\n\| Condition \|\n\|---\|\n\| The service is available\. \|\n\nAfter the collective table\.\n\n#### Examples\n\nOutcomes\n\n\| Input \| Result \|\n\|---\|---\|\n\| one \| first \|\n\| two \| second \|/,
	);
});

test("renderSpecification renders standalone tabular examples with an Examples heading", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					tabularExamples({
						id: "row-wise",
						table: table({
							caption: "Outcomes",
							headings: ["Input", "Result"],
							rows: [
								["one", "first"],
								["two", "second"],
							],
						}),
					}),
				],
			},
		],
	};

	assert.equal(
		renderSpecification(specification),
		[
			"# A specification",
			"",
			"---",
			"",
			"## Rule",
			"",
			"The rule.",
			"",
			"### Examples",
			"",
			"Outcomes",
			"",
			"| Input | Result |",
			"|---|---|",
			"| one | first |",
			"| two | second |",
			"",
			"---",
		].join("\n"),
	);
});

test("renderSpecification renders standalone tabular examples without a caption", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					tabularExamples({
						id: "row-wise",
						table: table({
							headings: ["Input", "Result"],
							rows: [["one", "first"]],
						}),
					}),
				],
			},
		],
	};

	assert.match(
		renderSpecification(specification),
		/### Examples\n\n\| Input \| Result \|\n\|---\|---\|\n\| one \| first \|/,
	);
});

test("renderSpecification escapes literal pipes in table headers and cells", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					{
						id: "table-with-pipes",
						content: [
							{
								type: "table",
								table: table({
									headings: ["Name | label", "Value"],
									rows: [["first", "one | two"]],
								}),
							},
						],
					},
				],
			},
		],
	};

	assert.equal(
		renderSpecification(specification),
		[
			"# A specification",
			"",
			"---",
			"",
			"## Rule",
			"",
			"The rule.",
			"",
			"### Example",
			"",
			"| Name \\| label | Value |",
			"|---|---|",
			"| first | one \\| two |",
			"",
			"---",
		].join("\n"),
	);
});

test("renderSpecification omits an unpublished column without expanding its cells", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					{
						id: "unpublished-column",
						content: [
							{
								type: "table",
								table: table({
									headings: ["Before", unpublished("Internal data"), "After"],
									rows: [
										[
											"first",
											{ template: "{missing}", parameters: {} },
											"last",
										],
									],
								}),
							},
						],
					},
				],
			},
		],
	};
	assert.match(
		renderSpecification(specification),
		/\| Before \| After \|\n\|---\|---\|\n\| first \| last \|/,
	);
});

test("renderSpecification omits multiple unpublished columns across rows without expanding their cells", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					{
						id: "multiple-unpublished-columns",
						content: [
							{
								type: "table",
								table: table({
									headings: [
										"Before",
										unpublished("Internal number"),
										unpublished("Internal output"),
										"After",
									],
									rows: [
										[
											"first",
											{ template: "{missing}", parameters: {} },
											{ template: "{alsoMissing}", parameters: {} },
											"last",
										],
										[
											"second",
											{ template: "{missingAgain}", parameters: {} },
											{ template: "{alsoMissingAgain}", parameters: {} },
											"final",
										],
									],
								}),
							},
						],
					},
				],
			},
		],
	};
	assert.match(
		renderSpecification(specification),
		/\| Before \| After \|\n\|---\|---\|\n\| first \| last \|\n\| second \| final \|/,
	);
});

test("renderSpecification publishes a heading named Unpublished data by default", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					{
						id: "ordinary-unpublished-data-heading",
						content: [
							{
								type: "table",
								table: table({
									headings: ["Before", "Unpublished data", "After"],
									rows: [["first", "visible", "last"]],
								}),
							},
						],
					},
				],
			},
		],
	};
	assert.match(
		renderSpecification(specification),
		/\| Before \| Unpublished data \| After \|\n\|---\|---\|---\|\n\| first \| visible \| last \|/,
	);
});

test("renderSpecification preserves braces in literal text and table values", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					{
						id: "literal-braces",
						content: [
							{ type: "text", text: "Use {name} literally." },
							{
								type: "table",
								table: table({
									caption: "Caption {name}",
									headings: ["Header {name}"],
									rows: [["Cell {name}"]],
								}),
							},
						],
					},
				],
			},
		],
	};

	assert.match(
		renderSpecification(specification),
		/Use \{name\} literally\.\n\nCaption \{name\}\n\n\| Header \{name\} \|\n\|---\|\n\| Cell \{name\} \|/,
	);
});

test("renderSpecification expands parameterised table headers and cells", () => {
	const specification: Specification = {
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					{
						id: "parameterised-table",
						content: [
							{
								type: "table",
								table: table({
									headings: [
										{
											template: "Name {kind}",
											parameters: { kind: "label|value" },
										},
									],
									rows: [
										[
											{
												template: "{name}",
												parameters: { name: "first|one" },
											},
										],
									],
								}),
							},
						],
					},
				],
			},
		],
	};

	assert.match(
		renderSpecification(specification),
		/\| Name label\\\|value \|\n\|---\|\n\| first\\\|one \|/,
	);
});

test("renderSpecification rejects unknown placeholders in table headers and cells", () => {
	const tableSpecification = (content: ContentItem): Specification => ({
		title: "A specification",
		rules: [
			{
				definition: "The rule.",
				examples: [
					{
						id: "unknown-table-placeholder",
						content: [content],
					},
				],
			},
		],
	});

	const parameterisedHeadingTable = table({
		headings: [{ template: "{missing}", parameters: {} }],
		rows: [["value"]],
	});
	assert.throws(
		() =>
			validateSpecification(
				tableSpecification({
					type: "table",
					table: parameterisedHeadingTable,
				}),
			),
		{
			message: [
				"Specification validation failed:",
				'- Example "unknown-table-placeholder" ordinary example table 1 heading 1 has an unresolved parameter "missing".',
			].join("\n"),
		},
	);

	assert.throws(
		() =>
			renderSpecification(
				tableSpecification({
					type: "table",
					table: table({
						headings: ["Heading"],
						rows: [[{ template: "{missing}", parameters: {} }]],
					}),
				}),
			),
		{ message: "Unknown example placeholder: {missing}" },
	);
});
