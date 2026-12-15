import type { Text } from "./specification-by-example.ts";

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

export function validateHeadings(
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

export function generatedRowId(baseId: string, rowIndex: number): string {
	return `${baseId}-tabularexamplerow${rowIndex + 1}`;
}
