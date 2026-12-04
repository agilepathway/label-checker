import type {
	Rule,
	Specification,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";
import { table } from "../../../../shared/specification-by-example/src/specification-by-example.ts";

const nonEmptyIncrementNamesRule: Rule = {
	definition: "Increment names must not be empty or contain only whitespace.",
	examples: [
		{
			id: "rejects-empty-increment-names",
			content: [
				{
					type: "text",
					text: "When the resolver receives an empty or whitespace-only `<input-name>` input",
				},
				{
					type: "table",
					table: table({
						headings: ["input-name"],
						rows: [
							["major-increment-name"],
							["minor-increment-name"],
							["patch-increment-name"],
							["increment-name"],
						],
					}),
				},
				{ type: "text", text: "Then resolution fails." },
			],
		},
	],
};

export const semanticVersionIncrementResolverSpecification: Specification = {
	title: "Semantic version increment resolver",
	rules: [nonEmptyIncrementNamesRule],
};
