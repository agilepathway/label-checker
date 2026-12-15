import type {
	ContentItem,
	ExampleOutline,
	HeadingInput,
	NonEmptyArray,
	ParameterisedText,
	Row,
	StandaloneExamplesTable,
	Table,
	TableFactoryInput,
	Text,
} from "./specification-by-example.ts";

type RowGeneratingExample = ExampleOutline | StandaloneExamplesTable;

type RowGeneratingDescription = (example: RowGeneratingExample) => string;

type HeadingValidator = (
	headings: readonly string[],
	context: string,
	failures: string[],
) => void;

type TextExpander = (text: Text) => string;

type ExampleOutlineGuard = (
	example: RowGeneratingExample,
) => example is ExampleOutline;

type TableFactory = (input: TableFactoryInput) => Table;

type UnpublishedHeadingFactory = (name: string) => HeadingInput;

export function bindSourceRow(
	columns: readonly { published: boolean; name: string }[],
	row: Row,
	rowNumber: number,
	failures: string[],
	description: string,
	expandText: TextExpander,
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
			description,
			column.name,
			index,
			row,
			rowNumber,
			rowParameters,
			rowFailures,
			expandText,
		);
	});

	failures.push(...rowFailures);
	return validHeadings && rowFailures.length === 0
		? Object.fromEntries(rowParameters)
		: undefined;
}

function bindSourceCell(
	description: string,
	name: string,
	index: number,
	row: Row,
	rowNumber: number,
	rowParameters: [string, string][],
	failures: string[],
	expandText: TextExpander,
): void {
	const cell = row[index];
	if (cell === undefined) {
		failures.push(
			`${description} source row ${rowNumber} is missing a value in column ${index + 1}.`,
		);
		return;
	}

	const value = bindText(
		cell.value,
		{},
		`${description} source row ${rowNumber} column ${index + 1}`,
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

export function bindSuccessfulOutlineContent(
	examples: RowGeneratingExample,
	rowIndex: number,
	rowBindings: Readonly<Record<string, string>>,
	failures: string[],
	rowGeneratingDescription: RowGeneratingDescription,
	validateHeadings: HeadingValidator,
	isExampleOutline: ExampleOutlineGuard,
	table: TableFactory,
	unpublished: UnpublishedHeadingFactory,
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
		validateHeadings,
		table,
		unpublished,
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
	validateHeadings: HeadingValidator,
	table: TableFactory,
	unpublished: UnpublishedHeadingFactory,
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
			validateHeadings,
			table,
			unpublished,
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
	validateHeadings: HeadingValidator,
	table: TableFactory,
	unpublished: UnpublishedHeadingFactory,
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
		validateHeadings,
		table,
		unpublished,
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
	validateHeadings: HeadingValidator,
	table: TableFactory,
	unpublished: UnpublishedHeadingFactory,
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
			headings: headingInputs(headingRow, unpublished),
			rows: tableRows,
		}),
	};
}

function headingInputs(
	sourceHeadings: Row,
	unpublished: UnpublishedHeadingFactory,
): HeadingInput[] {
	return sourceHeadings.map((cell) =>
		cell.heading.published === false
			? unpublished(cell.heading.name)
			: cell.heading.name,
	);
}

function isText(text: Text | undefined): text is Text {
	return text !== undefined;
}
