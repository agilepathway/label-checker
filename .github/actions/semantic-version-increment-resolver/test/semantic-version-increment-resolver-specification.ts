import type {
	Rule,
	Specification,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";
import { table } from "../../../../shared/specification-by-example/src/specification-by-example.ts";

const caseInsensitiveDuplicateNamesRule: Rule = {
	definition:
		"The three specified increment names must be distinct, regardless of case.",
	examples: [
		{
			id: "case-insensitive-duplicate-names",
			content: [
				{
					type: "text",
					text: "Names that differ only by case are considered identical.",
				},
				{
					type: "table",
					table: table({
						headings: [
							"`major-increment-name`",
							"`minor-increment-name`",
							"`patch-increment-name`",
							"Valid?",
						],
						rows: [
							["`release:major`", "`Release:Major`", "`release:patch`", "No"],
							["`release:major`", "`release:minor`", "`PATCH`", "Yes"],
						],
					}),
				},
			],
		},
	],
};

export const semanticVersionIncrementResolverSpecification: Specification = {
	title: "Semantic version increment resolver",
	rules: [caseInsensitiveDuplicateNamesRule],
};
