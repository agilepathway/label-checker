# Specification by example

The authoring API has three distinct constructs:

- **`Example`** describes one execution. Its `content` can contain text and
  ordinary `Table` content; those tables do not generate examples.
- **`ExampleOutline`** combines shared content with its own `examplesTable`.
  Each iteration row is bound into the shared content and materialised as an
  ordinary `Example`.
- **`StandaloneExamplesTable`** uses each row of its `examplesTable` to
  materialise an ordinary `Example`, without shared outline content.

```ts
import {
	exampleOutline,
	standaloneExamplesTable,
	table,
	type Specification,
	validateSpecification,
} from "./src/specification-by-example.ts";

const specification: Specification = {
	title: "Release behaviour",
	rules: [
		{
			definition: "A release produces the expected version.",
			examples: [
				{
					id: "one-example",
					content: [
						{ type: "text", text: "A single, ordinary example." },
						{
							type: "table",
							table: table({
								headings: ["Detail"],
								rows: [["This table is example content."]],
							}),
						},
					],
				},
				exampleOutline({
					id: "version-outline",
					content: [
						{
							type: "text",
							text: {
								template: "Starting from {starting-version}",
								parameters: {},
							},
						},
					],
					examplesTable: table({
						headings: ["starting-version"],
						rows: [["v1.0.0"], ["v1.2.0"]],
					}),
				}),
				standaloneExamplesTable({
					id: "version-results",
					examplesTable: table({
						headings: ["Starting version", "Result"],
						rows: [
							["v1.0.0", "v1.0.1"],
							["v1.2.0", "v1.2.1"],
						],
					}),
				}),
			],
		},
	],
};

const executableExamples = validateSpecification(specification);
```

`validateSpecification` validates the entire authoring model and returns only
materialised `Example` values. It throws when validation fails. The
`materialiseExamples` export is an alias for the same function, with the same
validation, materialisation, return-value, and error behaviour. Test
registration and execution therefore use the same example shape for all three
authoring choices.
