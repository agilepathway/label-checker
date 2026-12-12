import { writeFile } from "node:fs/promises";

import { renderSpecification } from "../shared/specification-by-example/src/markdown-renderer.ts";
import {
	type Specification,
	validateSpecification,
} from "../shared/specification-by-example/src/specification-by-example.ts";
import { labelCheckerSpecification } from "./check_labels_specification.ts";

const outputPath = new URL("../spec/label-checker.md", import.meta.url);

export async function publishSpecification(
	specification: Specification,
	outputPath: URL | string,
): Promise<void> {
	validateSpecification(specification);
	const markdown = renderSpecification(specification);
	await writeFile(outputPath, markdown, "utf8");
}

if (import.meta.main) {
	await publishSpecification(labelCheckerSpecification, outputPath);
	console.log("Published label-checker.md");
}
