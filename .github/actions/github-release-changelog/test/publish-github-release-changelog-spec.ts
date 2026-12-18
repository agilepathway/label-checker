import { writeFile } from "node:fs/promises";

import { renderSpecification } from "../../../../shared/specification-by-example/src/markdown-renderer.ts";
import { githubReleaseChangelogSpecification } from "./github-release-changelog-specification.ts";

const outputPath = new URL(
	"../spec/github-release-changelog.md",
	import.meta.url,
);

await writeFile(
	outputPath,
	renderSpecification(githubReleaseChangelogSpecification),
	"utf8",
);

console.log("Published github-release-changelog.md");
