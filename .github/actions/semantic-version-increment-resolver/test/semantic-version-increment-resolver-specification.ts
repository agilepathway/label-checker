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
			id: "distinct-increment-names",
			content: [
				{
					type: "table",
					table: table({
						headings: [
							"major-increment-name",
							"minor-increment-name",
							"patch-increment-name",
							"Valid?",
						],
						rows: [
							["release:major", "release:minor", "release:patch", "Yes"],
							["release:major", "release:major", "release:patch", "No"],
							["major-version", "minor-version", "patch-version", "Yes"],
							["major-version", "major-version", "patch-version", "No"],
							["major", "minor", "patch", "Yes"],
							["breaking-change", "new-feature", "bug-fix", "Yes"],
							["breaking-change", "new-feature", "new-feature", "No"],
							["same-name", "same-name", "same-name", "No"],
						],
					}),
				},
			],
		},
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
							"major-increment-name",
							"minor-increment-name",
							"patch-increment-name",
							"Valid?",
						],
						rows: [
							["release:major", "Release:Major", "release:patch", "No"],
							["release:major", "release:minor", "PATCH", "Yes"],
						],
					}),
				},
			],
		},
	],
};

export const semanticVersionIncrementResolverSpecification: Specification = {
	title: "Semantic version increment resolver",
	overview:
		"The resolver allows consumers to configure their own names for semantic version increments, resolving them to consistent increment names (`major`, `minor`, `patch`) expected by subsequent stages of the release workflow.\n\nThe resolver provides default input increment names `release:major`, `release:minor` and `release:patch` to avoid potential naming collisions with other tools, such as Dependabot, which automatically applies labels named `major`, `minor` and `patch` to relevant pull requests.",
	rules: [caseInsensitiveDuplicateNamesRule],
};
