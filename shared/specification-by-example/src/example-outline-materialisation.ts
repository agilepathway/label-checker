import {
	expandText,
	generatedRowId,
	validateHeadings,
} from "./materialisation-utils.ts";
import type {
	Cell,
	ContentItem,
	Example,
	ExampleOutline,
	NonEmptyArray,
	ParameterisedText,
	Row,
	Table,
	Text,
} from "./specification-by-example.ts";

export function materialiseExampleOutlineRow(
	example: ExampleOutline,
	sourceRow: Row,
	rowIndex: number,
	failures: string[],
): Example | undefined {
	const rowNumber = rowIndex + 1;
	const [headingRow] = example.examplesTable.rows;
	if (headingRow === undefined) {
		return undefined;
	}

	const columns = headingRow.map((cell) => ({
		published: cell.heading.published !== false,
		name: cell.heading.name,
	}));
	const rowBindings = bindSourceRow(
		example,
		columns,
		sourceRow,
		rowNumber,
		failures,
	);
	if (rowBindings === undefined) {
		return undefined;
	}

	const rowFailures: string[] = [];
	const outlineContent = bindOutlineContent(
		example.content,
		rowBindings,
		`Example outline "${example.id}" source row ${rowNumber}`,
		rowFailures,
	);
	if (outlineContent === undefined || rowFailures.length > 0) {
		failures.push(...rowFailures);
		return undefined;
	}

	return createMaterialisedOutlineExample(
		example,
		sourceRow,
		rowIndex,
		outlineContent,
	);
}

function createMaterialisedOutlineExample(
	example: ExampleOutline,
	sourceRow: Row,
	rowIndex: number,
	outlineContent: readonly ContentItem[],
): Example {
	const iterationTable: ContentItem = {
		type: "table",
		table: {
			...example.examplesTable,
			rows: [sourceRow],
		},
	};
	const [firstOutlineItem, ...remainingOutlineItems] = outlineContent;
	const content: NonEmptyArray<ContentItem> =
		firstOutlineItem === undefined
			? [iterationTable]
			: [firstOutlineItem, ...remainingOutlineItems, iterationTable];

	return {
		id: generatedRowId(example.id, rowIndex),
		content,
		...(example.associatedData === undefined
			? {}
			: { associatedData: example.associatedData }),
	};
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
			`Example outline "${example.id}" source row ${rowNumber} is missing a value in column ${index + 1}.`,
		);
		return;
	}

	const value = bindText(
		cell.value,
		{},
		`Example outline "${example.id}" source row ${rowNumber} column ${index + 1}`,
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
		const boundText = bindText(
			item.text,
			rowBindings,
			`${context} outline text item ${itemIndex}`,
			failures,
		);
		return boundText === undefined
			? undefined
			: { type: "text", text: boundText };
	}

	return bindOutlineTable(
		item.table,
		rowBindings,
		context,
		itemIndex,
		failures,
	);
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
	const boundRows: (Cell | undefined)[][] = sourceRows.map(
		(sourceRow, rowIndex) =>
			sourceRow.map((cell, columnIndex) => {
				const value = bindText(
					cell.value,
					rowBindings,
					`${tableContext} source row ${rowIndex + 1} column ${columnIndex + 1}`,
					failures,
				);
				return value === undefined ? undefined : { ...cell, value };
			}),
	);
	if (!boundRows.every((row) => row.every(isCell))) {
		return undefined;
	}

	const [firstBoundRow, ...remainingBoundRows] = boundRows.map((row) =>
		row.filter(isCell),
	);
	if (firstBoundRow === undefined) {
		return undefined;
	}
	const rows: NonEmptyArray<Row> = [firstBoundRow, ...remainingBoundRows];

	return {
		type: "table",
		table: { ...sourceTable, rows },
	};
}

function isCell(cell: Cell | undefined): cell is Cell {
	return cell !== undefined;
}
