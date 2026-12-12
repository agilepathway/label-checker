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

type ParameterBindings = {
	readonly values: Readonly<Record<string, string>>;
	readonly knownNames: ReadonlySet<string>;
	readonly unavailableNames: ReadonlySet<string>;
	readonly unknownNames: boolean;
};

type BoundText = {
	readonly text: Text;
	readonly unavailableNames: ReadonlySet<string>;
};

type SourceColumn = {
	readonly published: boolean;
	readonly name: BoundText;
};

const noParameterBindings: ParameterBindings = {
	values: {},
	knownNames: new Set(),
	unavailableNames: new Set(),
	unknownNames: false,
};

function validateOrdinaryExampleHeadings(
	example: Example,
	failures: string[],
): void {
	example.content.filter(isTableContent).forEach((item, tableIndex) => {
		const context = `Example "${example.id}" ordinary example table ${tableIndex + 1}`;
		const headings = item.table.rows[0].map((cell, index) => ({
			position: index + 1,
			bound: bindText(
				cell.heading.name,
				noParameterBindings,
				`${context} heading ${index + 1}`,
				failures,
			),
		}));
		validateBoundHeadings(headings, context, failures);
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
	const columns: SourceColumn[] = headingRow.map((cell, index) => ({
		published: cell.heading.published !== false,
		name: bindText(
			cell.heading.name,
			noParameterBindings,
			`${context} heading ${index + 1}`,
			failures,
		),
	}));
	validateBoundHeadings(
		columns.map((column, index) => ({
			position: index + 1,
			bound: column.name,
		})),
		context,
		failures,
	);

	const rows = example.table.rows.flatMap((row, rowIndex) => {
		const rowNumber = rowIndex + 1;
		const rowBindings =
			example.outline === undefined
				? noParameterBindings
				: bindSourceRow(example, columns, row, rowNumber, failures);
		return [
			materialiseTabularRow(
				example,
				headingRow,
				row,
				rowIndex,
				rowBindings,
				failures,
			),
		];
	});

	return rows;
}

function isTableContent(
	item: ContentItem,
): item is Extract<ContentItem, { type: "table" }> {
	return item.type === "table";
}

function bindSourceRow(
	example: TabularExamples,
	columns: readonly SourceColumn[],
	row: Row,
	rowNumber: number,
	failures: string[],
): ParameterBindings {
	const names = columns.flatMap((column) =>
		column.published && column.name.unavailableNames.size === 0
			? [expandText(column.name.text)]
			: [],
	);
	const nameCounts = new Map<string, number>();
	for (const name of names) {
		nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
	}

	const values: Record<string, string> = {};
	const knownNames = new Set(names);
	const unavailableNames = new Set(
		[...nameCounts].filter(([, count]) => count > 1).map(([name]) => name),
	);
	const unknownNames = columns.some(
		(column) => column.published && column.name.unavailableNames.size > 0,
	);
	columns.forEach((column, index) => {
		bindSourceColumn(
			example,
			column,
			index,
			row,
			rowNumber,
			nameCounts,
			values,
			unavailableNames,
			failures,
		);
	});

	return { values, knownNames, unavailableNames, unknownNames };
}

function bindSourceColumn(
	example: TabularExamples,
	column: SourceColumn,
	index: number,
	row: Row,
	rowNumber: number,
	nameCounts: ReadonlyMap<string, number>,
	values: Record<string, string>,
	unavailableNames: Set<string>,
	failures: string[],
): void {
	if (!column.published || column.name.unavailableNames.size > 0) {
		return;
	}

	const name = expandText(column.name.text);
	const cell = row[index];
	if (cell === undefined) {
		return;
	}

	const boundValue = bindText(
		cell.value,
		noParameterBindings,
		`Tabular examples "${example.id}" source row ${rowNumber} column ${index + 1}`,
		failures,
	);
	if (boundValue.unavailableNames.size > 0) {
		unavailableNames.add(name);
		return;
	}
	if (nameCounts.get(name) === 1) {
		values[name] = expandText(boundValue.text);
	}
}

function bindText(
	text: Text,
	bindings: ParameterBindings,
	context: string,
	failures: string[],
): BoundText {
	if (typeof text === "string") {
		return { text, unavailableNames: new Set() };
	}

	const collisions = parameterCollisions(text, bindings, context, failures);
	const parameters = mergedParameters(text, bindings);
	const unavailableNames = unresolvedBoundParameters(
		text,
		parameters,
		collisions,
		bindings,
		context,
		failures,
	);
	return {
		text: { template: text.template, parameters },
		unavailableNames,
	};
}

function parameterCollisions(
	text: ParameterisedText,
	bindings: ParameterBindings,
	context: string,
	failures: string[],
): Set<string> {
	const collisions = new Set<string>();
	for (const name of Object.keys(text.parameters)) {
		if (!bindings.knownNames.has(name)) {
			continue;
		}
		collisions.add(name);
		failures.push(`${context} has a parameter collision for "${name}".`);
	}
	return collisions;
}

function mergedParameters(
	text: ParameterisedText,
	bindings: ParameterBindings,
): Record<string, string> {
	return { ...text.parameters, ...bindings.values };
}

function unresolvedBoundParameters(
	text: ParameterisedText,
	parameters: Readonly<Record<string, string>>,
	collisions: ReadonlySet<string>,
	bindings: ParameterBindings,
	context: string,
	failures: string[],
): Set<string> {
	const unavailableNames = new Set<string>();
	for (const name of placeholderNames(text.template)) {
		if (
			unavailablePlaceholder(
				name,
				parameters,
				collisions,
				bindings,
				context,
				failures,
			)
		) {
			unavailableNames.add(name);
		}
	}
	return unavailableNames;
}

function unavailablePlaceholder(
	name: string,
	parameters: Readonly<Record<string, string>>,
	collisions: ReadonlySet<string>,
	bindings: ParameterBindings,
	context: string,
	failures: string[],
): boolean {
	if (isUnavailableBinding(name, collisions, bindings)) {
		return true;
	}
	if (parameters[name] !== undefined) {
		return false;
	}
	if (bindings.unknownNames) {
		return true;
	}
	failures.push(`${context} has an unresolved parameter "${name}".`);
	return true;
}

function isUnavailableBinding(
	name: string,
	collisions: ReadonlySet<string>,
	bindings: ParameterBindings,
): boolean {
	return (
		collisions.has(name) ||
		bindings.unavailableNames.has(name) ||
		(bindings.unknownNames && !bindings.knownNames.has(name))
	);
}

function placeholderNames(template: string): Set<string> {
	return new Set(
		[...template.matchAll(/\{([\w-]+)\}/g)].flatMap((match) =>
			match[1] === undefined ? [] : [match[1]],
		),
	);
}

function validateBoundHeadings(
	headings: readonly { position: number; bound: BoundText }[],
	context: string,
	failures: string[],
): void {
	const seen = new Map<string, number>();
	for (const { position, bound } of headings) {
		if (bound.unavailableNames.size > 0) {
			continue;
		}

		const heading = expandText(bound.text);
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
	rowBindings: ParameterBindings,
	failures: string[],
): Example {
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
	let content: NonEmptyArray<ContentItem> = [iterationTable];
	if (examples.outline !== undefined) {
		let outlineTableIndex = 0;
		let outlineTextIndex = 0;
		const outlineContent = examples.outline.content.map((item) => {
			const itemIndex =
				item.type === "table" ? ++outlineTableIndex : ++outlineTextIndex;
			return bindOutlineContentItem(
				item,
				rowBindings,
				`Tabular examples "${examples.id}" source row ${rowIndex + 1}`,
				itemIndex,
				failures,
			);
		});
		const [firstOutlineItem, ...remainingOutlineItems] = outlineContent;
		if (firstOutlineItem !== undefined) {
			content = [firstOutlineItem, ...remainingOutlineItems, iterationTable];
		}
	}

	return {
		id: generatedRowId(examples.id, rowIndex),
		content,
		...(examples.associatedData === undefined
			? {}
			: { associatedData: examples.associatedData }),
	};
}

function bindOutlineContentItem(
	item: ContentItem,
	rowBindings: ParameterBindings,
	context: string,
	itemIndex: number,
	failures: string[],
): ContentItem {
	if (item.type === "text") {
		return {
			type: "text",
			text: bindText(
				item.text,
				rowBindings,
				`${context} outline text item ${itemIndex}`,
				failures,
			).text,
		};
	}

	const sourceRows = item.table.rows;
	const headingRow = sourceRows[0];
	if (headingRow === undefined) {
		return item;
	}

	const tableContext = `${context} outline table ${itemIndex}`;
	const boundHeadings = headingRow.map((cell, index) => ({
		position: index + 1,
		bound: bindText(
			cell.heading.name,
			rowBindings,
			`${tableContext} heading ${index + 1}`,
			failures,
		),
		published: cell.heading.published !== false,
	}));
	validateBoundHeadings(boundHeadings, tableContext, failures);
	const boundRows = sourceRows.map((sourceRow, rowIndex) =>
		sourceRow.map(
			(cell, columnIndex) =>
				bindText(
					cell.value,
					rowBindings,
					`${tableContext} source row ${rowIndex + 1} column ${columnIndex + 1}`,
					failures,
				).text,
		),
	);
	const [firstBoundRow, ...remainingBoundRows] = boundRows;
	if (firstBoundRow === undefined) {
		return item;
	}
	const tableRows: NonEmptyArray<Text[]> = [
		firstBoundRow,
		...remainingBoundRows,
	];

	return {
		type: "table",
		table: table({
			...(item.table.caption === undefined
				? {}
				: {
						caption: bindText(
							item.table.caption,
							rowBindings,
							`${tableContext} caption`,
							failures,
						).text,
					}),
			headings: boundHeadings.map(({ bound, published }) =>
				published ? bound.text : unpublished(bound.text),
			),
			rows: tableRows,
		}),
	};
}
