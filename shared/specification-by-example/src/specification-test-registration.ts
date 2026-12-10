import { test } from "node:test";

import {
	type Example,
	materialiseExamples,
	type Specification,
} from "./specification-by-example.ts";

export type ExampleTestImplementation = (example: Example) => Promise<void>;

export function registerSpecificationTests(
	specification: Specification,
	implementation: ExampleTestImplementation,
): void {
	const examples = materialiseExamples(specification);

	for (const example of examples) {
		test(example.id, () => implementation(example));
	}
}
