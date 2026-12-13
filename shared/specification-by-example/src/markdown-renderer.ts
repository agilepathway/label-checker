import type {
	ContentItem,
	Example,
	Rule,
	Specification,
	Table,
	TabularExamples,
} from "./specification-by-example.ts";
import { expandText, isTabularExamples } from "./specification-by-example.ts";

function escapePipes(value: string): string {
	return value.replaceAll("|", "\\|");
}

function renderTable(table: Table): string {
	const headingRow = table.rows[0];
	const visibleColumnIndices = headingRow.flatMap((cell, index) =>
		cell.heading.published === false ? [] : [index],
	);
	const visibleColumns = new Set(visibleColumnIndices);
	const renderedTable = [
		`| ${headingRow
			.filter((_cell, index) => visibleColumns.has(index))
			.map((cell) => expandText(cell.heading.name))
			.map(escapePipes)
			.join(" | ")} |`,
		`|${visibleColumnIndices.map(() => "---").join("|")}|`,
		...table.rows.map(
			(row) =>
				`| ${row
					.filter((_cell, index) => visibleColumns.has(index))
					.map((cell) => expandText(cell.value))
					.map(escapePipes)
					.join(" | ")} |`,
		),
	].join("\n");

	return table.caption
		? `${expandText(table.caption)}\n\n${renderedTable}`
		: renderedTable;
}

function renderContent(content: readonly ContentItem[]): string[] {
	return content.map((item) => {
		if (item.type === "text") {
			return expandText(item.text);
		}

		return renderTable(item.table);
	});
}

function renderExample(example: Example): string {
	return ["### Example", ...renderContent(example.content)].join("\n\n");
}

function renderTabularExamples(examples: TabularExamples): string {
	return [
		"### Example",
		...(examples.outline === undefined
			? []
			: renderContent(examples.outline.content)),
		renderTable(examples.table),
	].join("\n\n");
}

function renderRule(rule: Rule): string {
	return [
		"## Rule",
		rule.definition,
		...rule.examples.map((example) =>
			isTabularExamples(example)
				? renderTabularExamples(example)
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
