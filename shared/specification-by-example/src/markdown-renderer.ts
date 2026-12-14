import type {
	ContentItem,
	Example,
	ExampleOutline,
	Rule,
	Specification,
	StandaloneExamplesTable,
	Table,
	Text,
} from "./specification-by-example.ts";
import {
	expandText,
	isExampleOutline,
	isStandaloneExamplesTable,
} from "./specification-by-example.ts";

function escapePipes(value: string): string {
	return value.replaceAll("|", "\\|");
}

function expandOutlineText(
	text: Text,
	iterationHeadings: ReadonlySet<string>,
): string {
	if (typeof text === "string") {
		return text;
	}

	return text.template.replace(/\{([\w-]+)\}/g, (_match, name: string) => {
		return expandOutlinePlaceholder(text, name, iterationHeadings);
	});
}

function expandOutlinePlaceholder(
	text: Exclude<Text, string>,
	name: string,
	iterationHeadings: ReadonlySet<string>,
): string {
	const value = Object.hasOwn(text.parameters, name)
		? text.parameters[name]
		: undefined;
	if (value !== undefined) return value;
	if (iterationHeadings.has(name)) return `{${name}}`;
	throw new Error(`Unknown example placeholder: {${name}}`);
}

function renderText(
	text: Text,
	iterationHeadings?: ReadonlySet<string>,
): string {
	return iterationHeadings === undefined
		? expandText(text)
		: expandOutlineText(text, iterationHeadings);
}

function renderTable(
	table: Table,
	iterationHeadings?: ReadonlySet<string>,
): string {
	const headingRow = table.rows[0];
	const visibleColumnIndices = headingRow.flatMap((cell, index) =>
		cell.heading.published === false ? [] : [index],
	);
	const visibleColumns = new Set(visibleColumnIndices);
	const renderedTable = [
		`| ${headingRow
			.filter((_cell, index) => visibleColumns.has(index))
			.map((cell) => cell.heading.name)
			.map(escapePipes)
			.join(" | ")} |`,
		`|${visibleColumnIndices.map(() => "---").join("|")}|`,
		...table.rows.map(
			(row) =>
				`| ${row
					.filter((_cell, index) => visibleColumns.has(index))
					.map((cell) => renderText(cell.value, iterationHeadings))
					.map(escapePipes)
					.join(" | ")} |`,
		),
	].join("\n");

	return table.caption ? `${table.caption}\n\n${renderedTable}` : renderedTable;
}

function renderContent(
	content: readonly ContentItem[],
	iterationHeadings?: ReadonlySet<string>,
): string[] {
	return content.map((item) => {
		if (item.type === "text") {
			return renderText(item.text, iterationHeadings);
		}

		return renderTable(item.table, iterationHeadings);
	});
}

function renderExample(example: Example): string {
	return ["### Example", ...renderContent(example.content)].join("\n\n");
}

function renderExampleOutline(outline: ExampleOutline): string {
	return [
		"### Example Outline",
		...renderContent(
			outline.content,
			new Set(
				outline.examplesTable.rows[0]
					.filter((cell) => cell.heading.published !== false)
					.map((cell) => cell.heading.name),
			),
		),
		"#### Examples",
		renderTable(outline.examplesTable),
	].join("\n\n");
}

function renderStandaloneExamplesTable(
	examples: StandaloneExamplesTable,
): string {
	return ["### Examples", renderTable(examples.examplesTable)].join("\n\n");
}

function renderRule(rule: Rule): string {
	return [
		"## Rule",
		rule.definition,
		...rule.examples.map((example) =>
			isExampleOutline(example)
				? renderExampleOutline(example)
				: isStandaloneExamplesTable(example)
					? renderStandaloneExamplesTable(example)
					: renderExample(example),
		),
	].join("\n\n");
}

export function renderSpecification(specification: Specification): string {
	return [
		`# ${specification.title}`,
		"---",
		...(specification.overview === undefined
			? []
			: ["## Overview", expandText(specification.overview)]),
		specification.rules.map(renderRule).join("\n\n---\n\n"),
		"---",
	].join("\n\n");
}
