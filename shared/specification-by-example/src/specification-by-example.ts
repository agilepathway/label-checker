export type ParameterisedText = {
	readonly template: string;
	readonly parameters: Readonly<Record<string, string>>;
};

export type Text = string | ParameterisedText;

export type NonEmptyArray<T> = [T, ...T[]];

export type ReadonlyNonEmptyArray<T> = readonly [T, ...T[]];

export type Heading = {
	readonly name: Text;
	readonly published?: boolean;
};

const unpublishedHeadingInput: unique symbol = Symbol("unpublished heading");

type UnpublishedHeadingInput = {
	readonly [unpublishedHeadingInput]: Text;
};

export type HeadingInput = Text | UnpublishedHeadingInput;

export type Cell = {
	readonly heading: Heading;
	readonly value: Text;
};

export type Row = readonly Cell[];

export type Table = {
	readonly caption?: Text;
	readonly rows: ReadonlyNonEmptyArray<Row>;
	readonly [validatedTable]: true;
};

declare const validatedTable: unique symbol;

export type ContentItem =
	| { type: "text"; text: Text }
	| { type: "table"; table: Table };

export type ExampleOutline = {
	readonly content: NonEmptyArray<ContentItem>;
};

export type TableFactoryInput = {
	caption?: Text;
	headings: HeadingInput[];
	rows: NonEmptyArray<Text[]>;
};

export type Example = {
	id: string;
	content: NonEmptyArray<ContentItem>;
	associatedData?: Record<string, unknown>;
};

const tabularExamplesBrand: unique symbol = Symbol("tabular examples");

export type TabularExamples = {
	readonly [tabularExamplesBrand]: true;
	id: string;
	table: Table;
	outline?: ExampleOutline;
	associatedData?: Record<string, unknown>;
};

export type TabularExamplesInput = {
	id: string;
	table: Table;
	outline?: ExampleOutline;
	associatedData?: Record<string, unknown>;
};

export function tabularExamples(input: TabularExamplesInput): TabularExamples {
	return { ...input, [tabularExamplesBrand]: true };
}

export function isTabularExamples(
	example: Example | TabularExamples,
): example is TabularExamples {
	return tabularExamplesBrand in example;
}

export type Rule = {
	definition: string;
	examples: (Example | TabularExamples)[];
};

export type Specification = {
	title: string;
	overview?: Text;
	rules: Rule[];
};

export function expandText(text: Text): string {
	if (typeof text === "string") {
		return text;
	}

	return text.template.replace(/\{(\w+)\}/g, (_match, name: string) => {
		const value = text.parameters[name];

		if (value === undefined) {
			throw new Error(`Unknown example placeholder: {${name}}`);
		}

		return value;
	});
}

export function unpublished(name: Text): UnpublishedHeadingInput {
	return { [unpublishedHeadingInput]: name };
}

export function table({ caption, headings, rows }: TableFactoryInput): Table {
	if (headings.length === 0) {
		throw new Error("A table must contain at least one heading.");
	}

	const normalisedHeadings = headings.map((heading): Heading => {
		if (
			typeof heading === "object" &&
			heading !== null &&
			unpublishedHeadingInput in heading
		) {
			return {
				name: heading[unpublishedHeadingInput],
				published: false,
			};
		}

		return { name: heading };
	});
	const expandedHeadings = normalisedHeadings.map((heading) =>
		expandText(heading.name),
	);
	const uniqueHeadingKeys = expandedHeadings.map((heading) =>
		heading.toLowerCase(),
	);
	if (new Set(uniqueHeadingKeys).size !== uniqueHeadingKeys.length) {
		throw new Error("Table headings must be unique.");
	}

	const pairedRows = rows.map((row, rowIndex) => {
		if (row.length !== headings.length) {
			throw new Error(
				`Table row ${rowIndex + 1} has ${row.length} values, but there are ${headings.length} headings.`,
			);
		}

		return normalisedHeadings.map((heading, index) => {
			const value = row[index];
			if (value === undefined) {
				throw new Error(
					`Table row ${rowIndex + 1} is missing a value for heading "${expandText(heading.name)}".`,
				);
			}

			return { heading, value };
		});
	});

	if (pairedRows.length === 0) {
		throw new Error("A table must contain at least one data row.");
	}

	const [firstRow, ...remainingRows] = pairedRows;
	if (firstRow === undefined) {
		throw new Error("A table must contain at least one data row.");
	}

	const result = {
		...(caption === undefined ? {} : { caption }),
		rows: [firstRow, ...remainingRows],
	};
	// biome-ignore lint/nursery/noUnsafeTypeAssertion: The private brand is compile-time-only and is created only after validation.
	return result as unknown as Table;
}

export function hasColumn(table: Table, heading: string): boolean {
	return table.rows[0].some(
		(cell) => expandText(cell.heading.name) === heading,
	);
}

export function rawCellAt(row: Row, heading: string): Text {
	const cell = row.find(
		(candidate) => expandText(candidate.heading.name) === heading,
	);
	if (cell === undefined) {
		throw new Error(
			`Could not find a table cell with the heading: "${heading}".`,
		);
	}

	return cell.value;
}

export function rawCellAtAnyOf(row: Row, ...headings: string[]): Text {
	const cell = headings
		.map((heading) =>
			row.find((candidate) => expandText(candidate.heading.name) === heading),
		)
		.find((candidate) => candidate !== undefined);
	if (cell === undefined) {
		throw new Error(
			`Could not find a table cell with any of the headings: ${headings.map((heading) => `"${heading}"`).join(", ")}.`,
		);
	}

	return cell.value;
}

export function cellAt(row: Row, heading: string): string {
	return expandText(rawCellAt(row, heading));
}

export function cellAtAnyOf(row: Row, ...headings: string[]): string {
	return expandText(rawCellAtAnyOf(row, ...headings));
}

export function textAt(example: Example, index: number): Text {
	const texts = example.content.filter((item) => item.type === "text");
	const item = texts[index];
	if (item === undefined) {
		throw new Error(
			`Example "${example.id}" has ${texts.length} text item${texts.length === 1 ? "" : "s"}; textAt() index ${index} is out of range.`,
		);
	}

	return item.text;
}

export function soleText(example: Example): Text {
	const texts = example.content.filter((item) => item.type === "text");
	const [soleTextItem] = texts;

	if (soleTextItem === undefined) {
		throw new Error(
			`Example "${example.id}" contains no text items; soleText() requires exactly one.`,
		);
	}

	if (texts.length > 1) {
		throw new Error(
			`Example "${example.id}" contains multiple text items; soleText() requires exactly one. Use textAt() to select a text item by position.`,
		);
	}

	return soleTextItem.text;
}

export function tableAt(example: Example, index: number): Table {
	const tables = example.content.filter((item) => item.type === "table");
	const item = tables[index];
	if (item === undefined) {
		throw new Error(
			`Example "${example.id}" has ${tables.length} table${tables.length === 1 ? "" : "s"}; tableAt() index ${index} is out of range.`,
		);
	}

	return item.table;
}

export function soleTable(example: Example): Table {
	const tables = example.content.filter((item) => item.type === "table");
	const [soleTableItem] = tables;

	if (soleTableItem === undefined) {
		throw new Error(
			`Example "${example.id}" contains no tables; soleTable() requires exactly one.`,
		);
	}

	if (tables.length > 1) {
		throw new Error(
			`Example "${example.id}" contains multiple tables; soleTable() requires exactly one. Use tableAt() to select a table by position.`,
		);
	}

	return soleTableItem.table;
}

function assertValidTabularExamples(examples: TabularExamples): readonly Row[] {
	const rows = examples.table.rows;
	if (rows.length === 0) {
		throw new Error(
			`Tabular examples "${examples.id}" must contain a table with at least one row.`,
		);
	}

	const firstRow = rows[0];
	if (firstRow === undefined || firstRow.length === 0) {
		throw new Error(
			`Tabular examples "${examples.id}" must contain a table with at least one heading.`,
		);
	}

	for (const [rowIndex, row] of rows.entries()) {
		assertTabularRowWidth(examples.id, row, rowIndex, firstRow.length);
	}
	return rows;
}

function assertTabularRowWidth(
	exampleId: string,
	row: Row,
	rowIndex: number,
	expectedWidth: number,
): void {
	if (row.length !== expectedWidth) {
		throw new Error(
			`Tabular examples "${exampleId}" table row ${rowIndex + 1} must have ${expectedWidth} cells.`,
		);
	}
}

function addUniqueId(ids: Set<string>, id: string): void {
	if (ids.has(id)) {
		throw new Error(`Duplicate example ID: ${id}`);
	}

	ids.add(id);
}

function generatedRowId(baseId: string, rowIndex: number): string {
	return `${baseId}-row${rowIndex + 1}`;
}

export function validateSpecification(specification: Specification): void {
	const ids = new Set<string>();
	const examples = specification.rules.flatMap((rule) => rule.examples);
	const tabularExamples = examples.filter(isTabularExamples);
	for (const example of examples) {
		validateExampleIdentity(example, ids);
	}

	validateTabularIdPrefixes(specification, tabularExamples);
}

function validateExampleIdentity(
	example: Example | TabularExamples,
	ids: Set<string>,
): void {
	if (!(tabularExamplesBrand in example)) {
		addUniqueId(ids, example.id);
		return;
	}

	const rows = assertValidTabularExamples(example);
	addUniqueId(ids, example.id);
	for (const [rowIndex] of rows.entries()) {
		addUniqueId(ids, generatedRowId(example.id, rowIndex));
	}
}

function validateTabularIdPrefixes(
	specification: Specification,
	tabularExamples: readonly TabularExamples[],
): void {
	const identities = specification.rules.flatMap((rule) => rule.examples);
	for (const tabularExample of tabularExamples) {
		const conflictingIdentity = identities.find((identity) =>
			conflictsWithTabularPrefix(identity, tabularExample.id),
		);
		if (conflictingIdentity !== undefined) {
			throw new Error(
				`Example ID "${conflictingIdentity.id}" conflicts with tabular examples ID prefix "${tabularExample.id}".`,
			);
		}
	}
}

function conflictsWithTabularPrefix(
	example: Example | TabularExamples,
	baseId: string,
): boolean {
	return example.id !== baseId && example.id.startsWith(baseId);
}

export function assertUniqueExampleIds(specification: Specification): void {
	validateSpecification(specification);
}

export function materialiseExamples(specification: Specification): Example[] {
	validateSpecification(specification);

	return specification.rules.flatMap((rule) =>
		rule.examples.flatMap(materialiseExample),
	);
}

function materialiseExample(example: Example | TabularExamples): Example[] {
	if (!(tabularExamplesBrand in example)) {
		return [example];
	}

	const [headingRow] = example.table.rows;
	if (headingRow === undefined) {
		throw new Error(
			`Tabular examples "${example.id}" must contain a table with at least one row.`,
		);
	}

	return example.table.rows.map((row, rowIndex) =>
		materialiseTabularRow(example, headingRow, row, rowIndex),
	);
}

function materialiseTabularRow(
	examples: TabularExamples,
	headingRow: Row,
	row: Row,
	rowIndex: number,
): Example {
	return {
		id: generatedRowId(examples.id, rowIndex),
		content: [
			{
				type: "table",
				table: table({
					...(examples.table.caption === undefined
						? {}
						: { caption: examples.table.caption }),
					headings: headingRow.map((cell) =>
						cell.heading.published === false
							? unpublished(cell.heading.name)
							: cell.heading.name,
					),
					rows: [row.map((cell) => cell.value)],
				}),
			},
		],
		...(examples.associatedData === undefined
			? {}
			: { associatedData: examples.associatedData }),
	};
}
