export type ParameterisedText = {
	readonly template: string;
	readonly parameters: Readonly<Record<string, string>>;
};

export type Text = string | ParameterisedText;

export type NonEmptyArray<T> = [T, ...T[]];

export type ReadonlyNonEmptyArray<T> = readonly [T, ...T[]];

export type Heading = {
	readonly name: string;
	readonly published?: boolean;
};

const unpublishedHeadingInput: unique symbol = Symbol("unpublished heading");

type UnpublishedHeadingInput = {
	readonly [unpublishedHeadingInput]: string;
};

export type HeadingInput = string | UnpublishedHeadingInput;

export type Cell = {
	readonly heading: Heading;
	readonly value: Text;
};

export type Row = readonly Cell[];

export type Table = {
	readonly caption?: string;
	readonly rows: ReadonlyNonEmptyArray<Row>;
	readonly [validatedTable]: true;
};

declare const validatedTable: unique symbol;

export type ContentItem =
	| { type: "text"; text: Text }
	| { type: "table"; table: Table };

export type TableFactoryInput = {
	caption?: string;
	headings: HeadingInput[];
	rows: NonEmptyArray<Text[]>;
};

export type Example = {
	readonly [rowGeneratingExampleBrand]?: never;
	id: string;
	content: NonEmptyArray<ContentItem>;
	associatedData?: Record<string, unknown>;
};

const exampleOutlineBrand: unique symbol = Symbol("example outline");
const standaloneExamplesTableBrand: unique symbol = Symbol(
	"standalone examples table",
);
const rowGeneratingExampleBrand: unique symbol = Symbol(
	"row-generating example",
);

export type ExampleOutline = {
	readonly [exampleOutlineBrand]: true;
	readonly [rowGeneratingExampleBrand]: true;
	id: string;
	readonly content: NonEmptyArray<ContentItem>;
	examplesTable: Table;
	associatedData?: Record<string, unknown>;
};

export type ExampleOutlineInput = {
	id: string;
	content: NonEmptyArray<ContentItem>;
	examplesTable: Table;
	associatedData?: Record<string, unknown>;
};

export function exampleOutline(input: ExampleOutlineInput): ExampleOutline {
	return {
		id: input.id,
		content: input.content,
		examplesTable: input.examplesTable,
		...(input.associatedData === undefined
			? {}
			: { associatedData: input.associatedData }),
		[exampleOutlineBrand]: true,
		[rowGeneratingExampleBrand]: true,
	};
}

export type StandaloneExamplesTable = {
	readonly [standaloneExamplesTableBrand]: true;
	readonly [rowGeneratingExampleBrand]: true;
	id: string;
	examplesTable: Table;
	associatedData?: Record<string, unknown>;
};

export type StandaloneExamplesTableInput = {
	id: string;
	examplesTable: Table;
	associatedData?: Record<string, unknown>;
	content?: never;
};

export function standaloneExamplesTable(
	input: StandaloneExamplesTableInput,
): StandaloneExamplesTable {
	return {
		id: input.id,
		examplesTable: input.examplesTable,
		...(input.associatedData === undefined
			? {}
			: { associatedData: input.associatedData }),
		[standaloneExamplesTableBrand]: true,
		[rowGeneratingExampleBrand]: true,
	};
}

export function isExampleOutline(
	example: Example | ExampleOutline | StandaloneExamplesTable,
): example is ExampleOutline {
	return exampleOutlineBrand in example;
}

export function isStandaloneExamplesTable(
	example: Example | ExampleOutline | StandaloneExamplesTable,
): example is StandaloneExamplesTable {
	return standaloneExamplesTableBrand in example;
}

export type Rule = {
	definition: string;
	examples: (Example | ExampleOutline | StandaloneExamplesTable)[];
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

	return text.template.replace(/\{([\w-]+)\}/g, (_match, name: string) => {
		const value = Object.hasOwn(text.parameters, name)
			? text.parameters[name]
			: undefined;

		if (value === undefined) {
			throw new Error(`Unknown example placeholder: {${name}}`);
		}

		return value;
	});
}

export function unpublished(name: string): UnpublishedHeadingInput {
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
					`Table row ${rowIndex + 1} is missing a value in column ${index + 1}.`,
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
	return table.rows[0].some((cell) => cell.heading.name === heading);
}

export function rawCellAt(row: Row, heading: string): Text {
	const cell = row.find((candidate) => candidate.heading.name === heading);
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
			row.find((candidate) => candidate.heading.name === heading),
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

export function allText(example: Example): readonly Text[] {
	return example.content
		.filter((item) => item.type === "text")
		.map((item) => item.text);
}

export function soleText(example: Example): Text {
	const texts = allText(example);
	const [soleTextItem] = texts;

	if (soleTextItem === undefined) {
		throw new Error(
			`Example "${example.id}" contains no text items; soleText() requires exactly one.`,
		);
	}

	if (texts.length > 1) {
		throw new Error(
			`Example "${example.id}" contains multiple text items; soleText() requires exactly one. Use allText(example)[index] to select a text item by position.`,
		);
	}

	return soleTextItem;
}

export function allTables(example: Example): readonly Table[] {
	return example.content
		.filter((item) => item.type === "table")
		.map((item) => item.table);
}

export function soleTable(example: Example): Table {
	const tables = allTables(example);
	const [soleTableItem] = tables;

	if (soleTableItem === undefined) {
		throw new Error(
			`Example "${example.id}" contains no tables; soleTable() requires exactly one.`,
		);
	}

	if (tables.length > 1) {
		throw new Error(
			`Example "${example.id}" contains multiple tables; soleTable() requires exactly one. Use allTables(example)[index] to select a table by position.`,
		);
	}

	return soleTableItem;
}

type RowGeneratingExample = ExampleOutline | StandaloneExamplesTable;

function rowGeneratingDescription(example: RowGeneratingExample): string {
	return isExampleOutline(example)
		? `Example outline "${example.id}"`
		: `Standalone examples table "${example.id}"`;
}

function assertValidRowGeneratingExample(
	examples: RowGeneratingExample,
): readonly Row[] {
	const rows = examples.examplesTable.rows;
	if (rows.length === 0) {
		throw new Error(
			`${rowGeneratingDescription(examples)} must contain a table with at least one row.`,
		);
	}

	const firstRow = rows[0];
	if (firstRow === undefined || firstRow.length === 0) {
		throw new Error(
			`${rowGeneratingDescription(examples)} must contain a table with at least one heading.`,
		);
	}

	for (const [rowIndex, row] of rows.entries()) {
		assertRowWidth(
			row,
			rowIndex,
			firstRow.length,
			rowGeneratingDescription(examples),
		);
	}
	return rows;
}

function assertRowWidth(
	row: Row,
	rowIndex: number,
	expectedWidth: number,
	description: string,
): void {
	if (row.length !== expectedWidth) {
		throw new Error(
			`${description} table row ${rowIndex + 1} must have ${expectedWidth} cells.`,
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
	return `${baseId}-tabularexamplerow${rowIndex + 1}`;
}

export function validateSpecification(specification: Specification): Example[] {
	validateSpecificationIdentities(specification);
	const failures: string[] = [];
	const examples = specification.rules.flatMap((rule) =>
		rule.examples.flatMap((example) =>
			validateAndMaterialiseExample(example, failures),
		),
	);

	if (failures.length > 0) {
		throw new Error(
			`Specification validation failed:\n${failures.map((failure) => `- ${failure}`).join("\n")}`,
		);
	}

	return examples;
}

export const materialiseExamples: typeof validateSpecification =
	validateSpecification;

function validateAndMaterialiseExample(
	example: Example | RowGeneratingExample,
	failures: string[],
): Example[] {
	if (isExampleOutline(example) || isStandaloneExamplesTable(example)) {
		return materialiseAndValidateRowGeneratingExample(example, failures);
	}

	validateOrdinaryExampleHeadings(example, failures);
	return [example];
}

function validateOrdinaryExampleHeadings(
	example: Example,
	failures: string[],
): void {
	example.content.filter(isTableContent).forEach((item, tableIndex) => {
		const context = `Example "${example.id}" ordinary example table ${tableIndex + 1}`;
		validateHeadings(
			item.table.rows[0].map((cell) => cell.heading.name),
			context,
			failures,
		);
	});
}

function materialiseAndValidateRowGeneratingExample(
	example: RowGeneratingExample,
	failures: string[],
): Example[] {
	const [headingRow] = example.examplesTable.rows;
	if (headingRow === undefined) {
		return [];
	}

	const context = `${rowGeneratingDescription(example)} source iteration table`;
	const columns = headingRow.map((cell) => ({
		published: cell.heading.published !== false,
		name: cell.heading.name,
	}));
	validateHeadings(
		columns.map((column) => column.name),
		context,
		failures,
	);
	return example.examplesTable.rows.flatMap((row, rowIndex) =>
		materialiseSourceRow(example, headingRow, columns, row, rowIndex, failures),
	);
}

function materialiseSourceRow(
	example: RowGeneratingExample,
	headingRow: Row,
	columns: readonly { published: boolean; name: string }[],
	row: Row,
	rowIndex: number,
	failures: string[],
): Example[] {
	const rowBindings = isExampleOutline(example)
		? bindSourceRow(example, columns, row, rowIndex + 1, failures)
		: {};
	if (rowBindings === undefined) {
		return [];
	}

	const materialised = materialiseRow(
		example,
		headingRow,
		row,
		rowIndex,
		rowBindings,
		failures,
	);
	return materialised === undefined ? [] : [materialised];
}

function isTableContent(
	item: ContentItem,
): item is Extract<ContentItem, { type: "table" }> {
	return item.type === "table";
}

function bindSourceRow(
	example: ExampleOutline,
	columns: readonly { published: boolean; name: string }[],
	row: Row,
	rowNumber: number,
	failures: string[],
): Record<string, string> | undefined {
	const publishedColumns = columns.filter((column) => column.published);
	const names = publishedColumns.map((column) => column.name);
	const validHeadings =
		new Set(names.map((name) => name.toLowerCase())).size === names.length;

	const rowParameters: [string, string][] = [];
	const rowFailures: string[] = [];
	columns.forEach((column, index) => {
		if (!column.published) {
			return;
		}
		bindSourceCell(
			example,
			column.name,
			index,
			row,
			rowNumber,
			rowParameters,
			rowFailures,
		);
	});

	failures.push(...rowFailures);
	return validHeadings && rowFailures.length === 0
		? Object.fromEntries(rowParameters)
		: undefined;
}

function bindSourceCell(
	example: ExampleOutline,
	name: string,
	index: number,
	row: Row,
	rowNumber: number,
	rowParameters: [string, string][],
	failures: string[],
): void {
	const cell = row[index];
	if (cell === undefined) {
		failures.push(
			`${rowGeneratingDescription(example)} source row ${rowNumber} is missing a value in column ${index + 1}.`,
		);
		return;
	}

	const value = bindText(
		cell.value,
		{},
		`${rowGeneratingDescription(example)} source row ${rowNumber} column ${index + 1}`,
		failures,
	);
	if (value !== undefined) {
		rowParameters.push([name, expandText(value)]);
	}
}

function bindText(
	text: Text,
	bindings: Readonly<Record<string, string>>,
	context: string,
	failures: string[],
): Text | undefined {
	if (typeof text === "string") {
		return text;
	}

	const errors = textBindingErrors(text, bindings, context);
	failures.push(...errors);
	if (errors.length > 0) {
		return undefined;
	}

	return {
		template: text.template,
		parameters: { ...text.parameters, ...bindings },
	};
}

function textBindingErrors(
	text: ParameterisedText,
	bindings: Readonly<Record<string, string>>,
	context: string,
): string[] {
	const collisions = Object.keys(text.parameters)
		.filter((name) => Object.hasOwn(bindings, name))
		.map((name) => `${context} has a parameter collision for "${name}".`);
	const missingNames = [...placeholderNames(text.template)].filter(
		(name) =>
			!Object.hasOwn(text.parameters, name) && !Object.hasOwn(bindings, name),
	);
	return [
		...collisions,
		...missingNames.map(
			(name) => `${context} has an unresolved parameter "${name}".`,
		),
	];
}

function placeholderNames(template: string): Set<string> {
	return new Set(
		[...template.matchAll(/\{([\w-]+)\}/g)].flatMap((match) =>
			match[1] === undefined ? [] : [match[1]],
		),
	);
}

function validateHeadings(
	headings: readonly string[],
	context: string,
	failures: string[],
): void {
	const seen = new Map<string, number>();
	for (const [index, heading] of headings.entries()) {
		const position = index + 1;
		const key = heading.toLowerCase();
		const previousPosition = seen.get(key);
		if (previousPosition !== undefined) {
			failures.push(
				`${context} has duplicate heading "${heading}" at positions ${previousPosition} and ${position}.`,
			);
			continue;
		}
		seen.set(key, position);
	}
}

function validateSpecificationIdentities(specification: Specification): void {
	const ids = new Set<string>();
	const examples = specification.rules.flatMap((rule) => rule.examples);
	const rowGeneratingExamples = examples.filter(isRowGeneratingExample);
	for (const example of examples) {
		validateExampleIdentity(example, ids);
	}

	validateRowGeneratingIdPrefixes(specification, rowGeneratingExamples);
}

function validateExampleIdentity(
	example: Example | RowGeneratingExample,
	ids: Set<string>,
): void {
	if (!isRowGeneratingExample(example)) {
		addUniqueId(ids, example.id);
		return;
	}

	const rows = assertValidRowGeneratingExample(example);
	addUniqueId(ids, example.id);
	for (const [rowIndex] of rows.entries()) {
		addUniqueId(ids, generatedRowId(example.id, rowIndex));
	}
}

function isRowGeneratingExample(
	example: Example | RowGeneratingExample,
): example is RowGeneratingExample {
	return isExampleOutline(example) || isStandaloneExamplesTable(example);
}

function validateRowGeneratingIdPrefixes(
	specification: Specification,
	rowGeneratingExamples: readonly RowGeneratingExample[],
): void {
	const identities = specification.rules.flatMap((rule) => rule.examples);
	for (const rowGeneratingExample of rowGeneratingExamples) {
		const conflictingIdentity = identities.find((identity) =>
			conflictsWithRowGeneratingPrefix(identity, rowGeneratingExample.id),
		);
		if (conflictingIdentity !== undefined) {
			throw new Error(
				`Example ID "${conflictingIdentity.id}" conflicts with row-generating example ID prefix "${rowGeneratingExample.id}".`,
			);
		}
	}
}

function conflictsWithRowGeneratingPrefix(
	example: Example | RowGeneratingExample,
	baseId: string,
): boolean {
	return example.id !== baseId && example.id.startsWith(baseId);
}

function materialiseRow(
	examples: RowGeneratingExample,
	headingRow: Row,
	row: Row,
	rowIndex: number,
	rowBindings: Readonly<Record<string, string>>,
	failures: string[],
): Example | undefined {
	const outlineContent = bindSuccessfulOutlineContent(
		examples,
		rowIndex,
		rowBindings,
		failures,
	);
	if (outlineContent === undefined) {
		return undefined;
	}

	const iterationTable: ContentItem = {
		type: "table",
		table: table({
			...(examples.examplesTable.caption === undefined
				? {}
				: { caption: examples.examplesTable.caption }),
			headings: headingRow.map((cell) =>
				cell.heading.published === false
					? unpublished(cell.heading.name)
					: cell.heading.name,
			),
			rows: [row.map((cell) => cell.value)],
		}),
	};
	const [firstOutlineItem, ...remainingOutlineItems] = outlineContent;
	const content: NonEmptyArray<ContentItem> =
		firstOutlineItem === undefined
			? [iterationTable]
			: [firstOutlineItem, ...remainingOutlineItems, iterationTable];

	return {
		id: generatedRowId(examples.id, rowIndex),
		content,
		...(examples.associatedData === undefined
			? {}
			: { associatedData: examples.associatedData }),
	};
}

function bindSuccessfulOutlineContent(
	examples: RowGeneratingExample,
	rowIndex: number,
	rowBindings: Readonly<Record<string, string>>,
	failures: string[],
): ContentItem[] | undefined {
	if (!isExampleOutline(examples)) {
		return [];
	}

	const rowFailures: string[] = [];
	const content = bindOutlineContent(
		examples.content,
		rowBindings,
		`${rowGeneratingDescription(examples)} source row ${rowIndex + 1}`,
		rowFailures,
	);
	if (content === undefined || rowFailures.length > 0) {
		failures.push(...rowFailures);
		return undefined;
	}
	return content;
}

function bindOutlineContent(
	content: NonEmptyArray<ContentItem>,
	rowBindings: Readonly<Record<string, string>>,
	context: string,
	failures: string[],
): ContentItem[] | undefined {
	let tableIndex = 0;
	let textIndex = 0;
	const boundContent = content.map((item) => {
		const itemIndex = item.type === "table" ? ++tableIndex : ++textIndex;
		return bindOutlineContentItem(
			item,
			rowBindings,
			context,
			itemIndex,
			failures,
		);
	});
	return boundContent.some((item) => item === undefined)
		? undefined
		: boundContent.filter(isContentItem);
}

function isContentItem(item: ContentItem | undefined): item is ContentItem {
	return item !== undefined;
}

function bindOutlineContentItem(
	item: ContentItem,
	rowBindings: Readonly<Record<string, string>>,
	context: string,
	itemIndex: number,
	failures: string[],
): ContentItem | undefined {
	if (item.type === "text") {
		return bindOutlineText(
			item.text,
			rowBindings,
			context,
			itemIndex,
			failures,
		);
	}

	return bindOutlineTable(
		item.table,
		rowBindings,
		context,
		itemIndex,
		failures,
	);
}

function bindOutlineText(
	text: Text,
	rowBindings: Readonly<Record<string, string>>,
	context: string,
	itemIndex: number,
	failures: string[],
): ContentItem | undefined {
	const boundText = bindText(
		text,
		rowBindings,
		`${context} outline text item ${itemIndex}`,
		failures,
	);
	return boundText === undefined
		? undefined
		: { type: "text", text: boundText };
}

function bindOutlineTable(
	sourceTable: Table,
	rowBindings: Readonly<Record<string, string>>,
	context: string,
	itemIndex: number,
	failures: string[],
): ContentItem | undefined {
	const sourceRows = sourceTable.rows;
	const headingRow = sourceRows[0];
	if (headingRow === undefined) {
		return { type: "table", table: sourceTable };
	}

	const tableContext = `${context} outline table ${itemIndex}`;
	validateHeadings(
		headingRow.map((cell) => cell.heading.name),
		tableContext,
		failures,
	);
	const boundRows = sourceRows.map((sourceRow, rowIndex) =>
		sourceRow.map((cell, columnIndex) =>
			bindText(
				cell.value,
				rowBindings,
				`${tableContext} source row ${rowIndex + 1} column ${columnIndex + 1}`,
				failures,
			),
		),
	);
	if (!boundRows.every((row) => row.every(isText))) {
		return undefined;
	}

	const [firstBoundRow, ...remainingBoundRows] = boundRows;
	if (firstBoundRow === undefined) {
		return undefined;
	}
	const tableRows: NonEmptyArray<Text[]> = [
		firstBoundRow.filter(isText),
		...remainingBoundRows.map((boundRow) => boundRow.filter(isText)),
	];

	return {
		type: "table",
		table: table({
			...(sourceTable.caption === undefined
				? {}
				: { caption: sourceTable.caption }),
			headings: headingInputs(headingRow),
			rows: tableRows,
		}),
	};
}

function headingInputs(sourceHeadings: Row): HeadingInput[] {
	return sourceHeadings.map((cell) =>
		cell.heading.published === false
			? unpublished(cell.heading.name)
			: cell.heading.name,
	);
}

function isText(text: Text | undefined): text is Text {
	return text !== undefined;
}
