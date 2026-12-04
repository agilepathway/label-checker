import { writeFile } from "node:fs/promises";

import { renderSpecification } from "../../../../shared/specification-by-example/src/markdown-renderer.ts";
import { semanticVersionIncrementResolverSpecification } from "./semantic-version-increment-resolver-specification.ts";

const outputPath = new URL(
	"../spec/semantic-version-increment-resolver.md",
	import.meta.url,
);

await writeFile(
	outputPath,
	renderSpecification(semanticVersionIncrementResolverSpecification),
	"utf8",
);

console.log("Published semantic-version-increment-resolver.md");
