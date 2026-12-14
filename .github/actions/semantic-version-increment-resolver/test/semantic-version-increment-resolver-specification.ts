import type {
	Example,
	Rule,
	Specification,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";
import {
	exampleOutline,
	standaloneExamplesTable,
	table,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";

const duplicateNameErrorExample: Example = {
	id: "duplicate-increment-name-error",
	content: [
		{
			type: "text",
			text: "The resolver communicates a meaningful error when configured increment names are not distinct.",
		},
		{
			type: "text",
			text: "**Given** there are two identical increment names configured:",
		},
		{
			type: "table",
			table: table({
				headings: ["Input", "Configured name"],
				rows: [
					["major-increment-name", "release:major"],
					["minor-increment-name", "release:major"],
					["patch-increment-name", "release:patch"],
				],
			}),
		},
		{ type: "text", text: "**When** the resolver runs" },
		{
			type: "text",
			text: "**Then** resolution fails with the error message:\n\n```\nThe specified increment names must be distinct from each other.\n```",
		},
	],
};

const caseInsensitiveDuplicateNamesRule: Rule = {
	definition:
		"The three specified increment names must be distinct, regardless of case.",
	examples: [
		standaloneExamplesTable({
			id: "distinct-increment-names",
			examplesTable: table({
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
		}),
		standaloneExamplesTable({
			id: "case-insensitive-duplicate-names",
			examplesTable: table({
				caption: "Names that differ only by case are considered identical.",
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
		}),
		duplicateNameErrorExample,
	],
};

const emptyIncrementNameOutline = exampleOutline({
	id: "empty-increment-name",
	content: [
		{
			type: "text",
			text: {
				template: "**Given** the {input-name} input is {scenario}",
				parameters: {},
			},
		},
		{ type: "text", text: "**When** the resolver runs" },
		{
			type: "text",
			text: {
				template:
					"**Then** resolution fails with the error message:\n\n```Input `{input-name}` must not be empty or contain only whitespace.```",
				parameters: {},
			},
		},
	],
	examplesTable: table({
		headings: ["scenario", "input-name"],
		rows: [
			["empty", "major-increment-name"],
			["empty", "minor-increment-name"],
			["empty", "patch-increment-name"],
			["empty", "increment-name"],
			["whitespace-only", "major-increment-name"],
			["whitespace-only", "minor-increment-name"],
			["whitespace-only", "patch-increment-name"],
			["whitespace-only", "increment-name"],
		],
	}),
});

const emptyIncrementNameRule: Rule = {
	definition: "Increment names must not be empty or contain only whitespace.",
	examples: [emptyIncrementNameOutline],
};

const basicIncrementMappingOutline = exampleOutline({
	id: "basic-increment-mapping",
	content: [
		{
			type: "text",
			text: "**Given** the following increment names are configured:",
		},
		{
			type: "table",
			table: table({
				headings: ["Input", "Configured name"],
				rows: [
					["major-increment-name", "release:major"],
					["minor-increment-name", "release:minor"],
					["patch-increment-name", "release:patch"],
				],
			}),
		},
		{
			type: "text",
			text: {
				template: "**When** the resolver receives `{increment-name}`",
				parameters: {},
			},
		},
		{
			type: "text",
			text: {
				template: "**Then** it resolves `{increment-name}` to `{increment}`",
				parameters: {},
			},
		},
	],
	examplesTable: table({
		headings: ["increment-name", "increment"],
		rows: [
			["release:major", "major"],
			["release:minor", "minor"],
			["release:patch", "patch"],
		],
	}),
});

const basicIncrementMappingRule: Rule = {
	definition:
		"The resolver receives one of the three specified semantic version increment names and maps it to whichever of `major`, `minor` or `patch` it corresponds to.",
	examples: [basicIncrementMappingOutline],
};

const unknownIncrementNameOutline = exampleOutline({
	id: "unknown-increment-name",
	content: [
		{
			type: "text",
			text: "**Given** the following increment names are configured:",
		},
		{
			type: "table",
			table: table({
				headings: ["Input", "Configured name"],
				rows: [
					["major-increment-name", "release:major"],
					["minor-increment-name", "release:minor"],
					["patch-increment-name", "release:patch"],
				],
			}),
		},
		{
			type: "text",
			text: {
				template: "**When** the resolver receives `{increment-name}`",
				parameters: {},
			},
		},
		{ type: "text", text: "**Then** resolution fails." },
	],
	examplesTable: table({
		headings: ["increment-name"],
		rows: [["release:other"], ["major-version"], ["hotfix"]],
	}),
});

const unknownIncrementNameErrorExample: Example = {
	id: "increment-name-unknown-error-message",
	content: [
		{
			type: "text",
			text: "The resolver communicates a meaningful error when the supplied increment name does not match any configured increment name.",
		},
		{
			type: "text",
			text: "**Given** the following increment names are configured:",
		},
		{
			type: "table",
			table: table({
				headings: ["Input", "Configured name"],
				rows: [
					["major-increment-name", "release:major"],
					["minor-increment-name", "release:minor"],
					["patch-increment-name", "release:patch"],
				],
			}),
		},
		{
			type: "text",
			text: "**When** the resolver receives `hotfix` as the increment name",
		},
		{
			type: "text",
			text:
				"**Then** resolution fails with the error message:\n\n" +
				"```\n" +
				"The increment name `hotfix` must be one of `release:major`, " +
				"`release:minor` or `release:patch`. To fix this, change one or " +
				"more of the inputs to this GitHub Action.\n" +
				"```",
		},
	],
};

const unknownIncrementNameRule: Rule = {
	definition:
		"The resolver fails when `increment-name` does not match any of the three specified increment names.",
	examples: [unknownIncrementNameOutline, unknownIncrementNameErrorExample],
};

const caseInsensitiveIncrementNameOutline = exampleOutline({
	id: "case-insensitive-increment-name",
	content: [
		{
			type: "text",
			text: {
				template:
					"**Given** the configured `major-increment-name` is `{major-increment-name}`",
				parameters: { "major-increment-name": "release:major" },
			},
		},
		{
			type: "text",
			text: {
				template: "**When** the resolver receives `{increment-name}`",
				parameters: {},
			},
		},
		{
			type: "text",
			text: {
				template: "**Then** it resolves `{increment-name}` to `major`",
				parameters: {},
			},
		},
	],
	examplesTable: table({
		headings: ["increment-name"],
		rows: [["release:major"], ["Release:Major"], ["RELEASE:MAJOR"]],
	}),
});

const caseInsensitiveIncrementNameRule: Rule = {
	definition: "The resolver matches increment names without regard to case.",
	examples: [caseInsensitiveIncrementNameOutline],
};

const configuredIncrementNamesRule: Rule = {
	definition:
		"Each increment name has a default, or the name can be specified by the consumer.",
	examples: [
		standaloneExamplesTable({
			id: "configured-increment-names",
			examplesTable: table({
				headings: [
					"Default major name",
					"Default minor name",
					"Default patch name",
					"Configured major name",
					"Configured minor name",
					"Configured patch name",
				],
				rows: [
					["", "", "", "release:major", "release:minor", "release:patch"],
					[
						"major-version",
						"minor-version",
						"patch-version",
						"major-version",
						"minor-version",
						"patch-version",
					],
					[
						"major-version",
						"",
						"",
						"major-version",
						"release:minor",
						"release:patch",
					],
					[
						"",
						"new-feature",
						"",
						"release:major",
						"new-feature",
						"release:patch",
					],
					["", "", "bug-fix", "release:major", "release:minor", "bug-fix"],
					[
						"breaking-change",
						"new-feature",
						"bug-fix",
						"breaking-change",
						"new-feature",
						"bug-fix",
					],
				],
			}),
		}),
	],
};

export const semanticVersionIncrementResolverSpecification: Specification = {
	title: "Semantic version increment resolver",
	overview:
		"The resolver allows consumers to configure their own names for semantic version increments, resolving them to consistent increment names (`major`, `minor`, `patch`) expected by subsequent stages of the release workflow.\n\nThe resolver provides default input increment names `release:major`, `release:minor` and `release:patch` to avoid potential naming collisions with other tools, such as Dependabot, which automatically applies labels named `major`, `minor` and `patch` to relevant pull requests.",
	rules: [
		configuredIncrementNamesRule,
		basicIncrementMappingRule,
		caseInsensitiveIncrementNameRule,
		unknownIncrementNameRule,
		emptyIncrementNameRule,
		caseInsensitiveDuplicateNamesRule,
	],
};
