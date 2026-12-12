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

function validateAndMaterialiseExample(
	example: Example | TabularExamples,
	failures: string[],
): Example[] {
	if (isTabularExamples(example)) {
		return materialiseAndValidateTabularExample(example, failures);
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
			item.table.rows[0].map((cell, index) =>
				bindText(
					cell.heading.name,
					{},
					`${context} heading ${index + 1}`,
					failures,
				),
			),
			context,
			failures,
		);
	});
}

function materialiseAndValidateTabularExample(
	example: TabularExamples,
	failures: string[],
): Example[] {
	const [headingRow] = example.table.rows;
	if (headingRow === undefined) {
		return [];
	}

	const context = `Tabular examples "${example.id}" source iteration table`;
	validateHeadings(
		headingRow.map((cell, index) =>
			bindText(
				cell.heading.name,
				{},
				`${context} heading ${index + 1}`,
				failures,
			),
		),
		context,
		failures,
	);

	const columns = headingRow.map((cell, index) => ({
		published: cell.heading.published !== false,
		name: bindText(
			cell.heading.name,
			{},
			`${context} heading ${index + 1}`,
			[],
		),
	}));
	return example.table.rows.flatMap((row, rowIndex) =>
		materialiseSourceRow(example, headingRow, columns, row, rowIndex, failures),
	);
}

function materialiseSourceRow(
	example: TabularExamples,
	headingRow: Row,
	columns: readonly { published: boolean; name: Text | undefined }[],
	row: Row,
	rowIndex: number,
	failures: string[],
): Example[] {
	const rowBindings =
		example.outline === undefined
			? {}
			: bindSourceRow(example, columns, row, rowIndex + 1, failures);
	if (rowBindings === undefined) {
		return [];
	}

	const materialised = materialiseTabularRow(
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
	example: TabularExamples,
	columns: readonly { published: boolean; name: Text | undefined }[],
	row: Row,
	rowNumber: number,
	failures: string[],
): Record<string, string> | undefined {
	const publishedColumns = columns.filter((column) => column.published);
	if (publishedColumns.some((column) => column.name === undefined)) {
		return undefined;
	}

	const names = publishedColumns.flatMap((column) =>
		column.name === undefined ? [] : [expandText(column.name)],
	);
	if (new Set(names).size !== names.length) {
		return undefined;
	}

	const rowParameters: Record<string, string> = {};
	const failuresBeforeBinding = failures.length;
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
			failures,
		);
	});

	return failures.length === failuresBeforeBinding ? rowParameters : undefined;
}

function bindSourceCell(
	example: TabularExamples,
	name: Text | undefined,
	index: number,
	row: Row,
	rowNumber: number,
	rowParameters: Record<string, string>,
	failures: string[],
): void {
	if (name === undefined) {
		return;
	}
	const cell = row[index];
	if (cell === undefined) {
		failures.push(
			`Tabular examples "${example.id}" source row ${rowNumber} is missing a value in column ${index + 1}.`,
		);
		return;
	}

	const value = bindText(
		cell.value,
		{},
		`Tabular examples "${example.id}" source row ${rowNumber} column ${index + 1}`,
		failures,
	);
	if (value !== undefined) {
		rowParameters[expandText(name)] = expandText(value);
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
	headings: readonly (Text | undefined)[],
	context: string,
	failures: string[],
): void {
	const seen = new Map<string, number>();
	for (const [index, headingText] of headings.entries()) {
		if (headingText === undefined) {
			continue;
		}

		const position = index + 1;
		const heading = expandText(headingText);
		const key = heading.toLowerCase();
		const previousPosition = seen.get(key);
		if (previousPosition !== undefined) {
			failures.push(
				`${context} has duplicate expanded heading "${heading}" at positions ${previousPosition} and ${position}.`,
			);
			continue;
		}
		seen.set(key, position);
	}
}

function validateSpecificationIdentities(specification: Specification): void {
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

export const materialiseTabularExamples: (
	specification: Specification,
) => Example[] = validateSpecification;

function materialiseTabularRow(
	examples: TabularExamples,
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

	validateOutlineHeadings(examples.id, rowIndex, outlineContent, failures);

	const iterationTable: ContentItem = {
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
	examples: TabularExamples,
	rowIndex: number,
	rowBindings: Readonly<Record<string, string>>,
	failures: string[],
): ContentItem[] | undefined {
	if (examples.outline === undefined) {
		return [];
	}

	const rowFailures: string[] = [];
	const content = bindOutlineContent(
		examples.outline.content,
		rowBindings,
		`Tabular examples "${examples.id}" source row ${rowIndex + 1}`,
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

function validateOutlineHeadings(
	exampleId: string,
	rowIndex: number,
	content: readonly ContentItem[],
	failures: string[],
): void {
	let tableIndex = 0;
	for (const item of content) {
		if (item.type !== "table") {
			continue;
		}
		tableIndex += 1;
		validateHeadings(
			item.table.rows[0].map((cell) => cell.heading.name),
			`Tabular examples "${exampleId}" source row ${rowIndex + 1} outline table ${tableIndex}`,
			failures,
		);
	}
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
	const boundHeadings = headingRow.map((cell, index) =>
		bindText(
			cell.heading.name,
			rowBindings,
			`${tableContext} heading ${index + 1}`,
			failures,
		),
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
	const caption =
		sourceTable.caption === undefined
			? undefined
			: bindText(
					sourceTable.caption,
					rowBindings,
					`${tableContext} caption`,
					failures,
				);
	if (!isCompleteBoundTable(boundHeadings, boundRows, sourceTable, caption)) {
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
			...(caption === undefined ? {} : { caption }),
			headings: headingInputs(headingRow, boundHeadings),
			rows: tableRows,
		}),
	};
}

function isCompleteBoundTable(
	headings: readonly (Text | undefined)[],
	rows: readonly (readonly (Text | undefined)[])[],
	sourceTable: Table,
	caption: Text | undefined,
): boolean {
	return (
		headings.every(isText) &&
		rows.every((row) => row.every(isText)) &&
		(sourceTable.caption === undefined || caption !== undefined)
	);
}

function headingInputs(
	sourceHeadings: Row,
	boundHeadings: readonly (Text | undefined)[],
): HeadingInput[] {
	const result: HeadingInput[] = [];
	for (const [index, heading] of boundHeadings.entries()) {
		if (heading === undefined) {
			continue;
		}
		result.push(
			sourceHeadings[index]?.heading.published === false
				? unpublished(heading)
				: heading,
		);
	}
	return result;
}

function isText(text: Text | undefined): text is Text {
	return text !== undefined;
}
