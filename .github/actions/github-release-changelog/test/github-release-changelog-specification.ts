// biome-ignore-all lint/security/noSecrets: These example commit SHAs are not secrets.

import type {
	Example,
	Rule,
	Specification,
	StandaloneExamplesTable,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";
import {
	standaloneExamplesTable,
	table,
} from "../../../../shared/specification-by-example/src/specification-by-example.ts";

function examplesTable(
	id: string,
	headings: string[],
	rows: [string[], ...string[][]],
): StandaloneExamplesTable {
	return standaloneExamplesTable({
		id,
		examplesTable: table({ headings, rows }),
	});
}

function textExample(id: string, text: string): Example {
	return { id, content: [{ type: "text", text }] };
}

const endTagRequiredRule: Rule = {
	definition: "An end tag must be provided to generate a changelog.",
	examples: [
		examplesTable(
			"end-tag-required",
			["Start tag", "End tag", "Behaviour"],
			[
				["Absent", "Absent", "Fail: end tag is required"],
				["Provided", "Absent", "Fail: end tag is required"],
			],
		),
	],
};

const firstReleaseRule: Rule = {
	definition:
		"If an end tag is provided but no start tag, the changelog contains no commits and explains that this is the first release, with no previous release to compare against.",
	examples: [
		textExample(
			"first-release-changelog",
			"Given an `end-tag` is provided\n\nBut no `start-tag` is provided\n\nWhen the changelog is generated\n\n**Then** the changelog is:\n\n```markdown\n## Changelog\n\nThe changelog is empty because this is the first release and so there is no previous release to compare against.\n```",
		),
	],
};

const chronologicalCommitsRule: Rule = {
	definition:
		"The changelog lists commits returned by GitHub's Compare API in the order returned (chronological, oldest first). Each entry uses the full SHA and only the first line of the commit message, prefixed with `* ` under a `## Changelog` heading. The output preserves a trailing newline.",
	examples: [
		{
			id: "chronological-commit-order",
			content: [
				{
					type: "text",
					text: "Given there are two commits between the provided start and end tags:",
				},
				{
					type: "table",
					table: table({
						headings: ["Commit sequence", "SHA", "Subject"],
						rows: [
							[
								"Older commit",
								"d2a639fa773e845a814604b035a88e52962d3e65",
								"Make root test discovery explicit (#755)",
							],
							[
								"Newer commit",
								"02cafc3f13641ad595c086fc86990603414f630b",
								"Require examples to start with text (#758)",
							],
						],
					}),
				},
				{
					type: "text",
					text: "**Then** the `changelog` produced by the action is:\n\n```markdown\n## Changelog\n* d2a639fa773e845a814604b035a88e52962d3e65 Make root test discovery explicit (#755)\n* 02cafc3f13641ad595c086fc86990603414f630b Require examples to start with text (#758)\n\n```",
				},
			],
		},
	],
};

const singleCommitRule: Rule = {
	definition:
		"If there is only one commit between the provided start and end tags, the changelog contains an entry for that commit only.",
	examples: [
		textExample(
			"single-commit-changelog",
			"Given there is one commit between the provided start and end tags:\n\n- SHA: `290c2c6b2fe6bd0560da2b445c22ea7675eb79c9`\n- Subject: `Expose previous semantic version (#1103)`\n\n**Then** the `changelog` produced by the action is:\n\n```markdown\n## Changelog\n* 290c2c6b2fe6bd0560da2b445c22ea7675eb79c9 Expose previous semantic version (#1103)\n\n```",
		),
	],
};

const commitBodiesExcludedRule: Rule = {
	definition: "Commit bodies are excluded from the generated changelog.",
	examples: [
		textExample(
			"commit-body-excluded",
			"Given there is one commit between the provided start and end tags:\n\n- SHA: `02cafc3f13641ad595c086fc86990603414f630b`\n- Subject: `Require examples to start with text (#758)`\n- Body:\n  ```text\n  Read #756 for context.\n\n  * Remove unused NonEmptyArray alias\n  ```\n\n**Then** the `changelog` produced by the action is:\n\n```markdown\n## Changelog\n* 02cafc3f13641ad595c086fc86990603414f630b Require examples to start with text (#758)\n\n```",
		),
	],
};

const emptyCommitSubjectRule: Rule = {
	definition:
		"A commit with an empty subject is included in the changelog with its full SHA and an empty subject.",
	examples: [
		examplesTable(
			"commit-subject-format",
			["Commit SHA", "Commit subject", "Commit body", "Changelog entry"],
			[
				[
					"0123456789abcdef0123456789abcdef01234567",
					"",
					"",
					"* 0123456789abcdef0123456789abcdef01234567",
				],
				[
					"0123456789abcdef0123456789abcdef01234567",
					"",
					"A commit body",
					"* 0123456789abcdef0123456789abcdef01234567",
				],
				[
					"0123456789abcdef0123456789abcdef01234567",
					"A normal commit subject",
					"",
					"* 0123456789abcdef0123456789abcdef01234567 A normal commit subject",
				],
				[
					"0123456789abcdef0123456789abcdef01234567",
					"A normal commit subject",
					"A commit body",
					"* 0123456789abcdef0123456789abcdef01234567 A normal commit subject",
				],
			],
		),
	],
};

const tagNamesIrrelevantRule: Rule = {
	definition:
		"The names of the provided start and end tags are irrelevant. They are not interpreted; a changelog is simply generated from the commits between them.",
	examples: [
		examplesTable(
			"tag-names-are-not-interpreted",
			["Start tag", "End tag", "Allowed?", "Notes"],
			[
				["v1.0.0", "v1.0.1", "Yes", ""],
				[
					"v1.0.1",
					"v1.0.0",
					"Yes",
					"Although the tag names appear to be wrongly ordered, only their associated commits determine whether the ordering is correct.",
				],
				["release-2026-01", "release-2026-02", "Yes", ""],
				["some-tag", "another-tag", "Yes", ""],
			],
		),
	],
};

const identicalTagsRule: Rule = {
	definition:
		"If the start and end tags are identical, changelog generation fails because the comparison range is invalid.",
	examples: [
		examplesTable(
			"identical-tag-names",
			["Start tag", "End tag", "Allowed?"],
			[
				["some-tag", "some-tag", "No"],
				["some-other-tag", "some-other-tag", "No"],
				["some-tag", "some-other-tag", "Yes"],
				["some-other-tag", "some-tag", "Yes"],
			],
		),
	],
};

const sameCommitTagsRule: Rule = {
	definition:
		"If the start and end tags point to the same commit, changelog generation fails because the comparison range is invalid.",
	examples: [
		textExample(
			"tags-point-to-same-commit",
			"Given the `start-tag` is `some-tag` and points to commit `02cafc3f13641ad595c086fc86990603414f630b`\n\nWhen the `end-tag` is `some-other-tag` and also points to commit `02cafc3f13641ad595c086fc86990603414f630b`\n\n**Then** changelog generation fails with the error:\n\n```text\nThe start-tag and end-tag point to the same commit (02cafc3f13641ad595c086fc86990603414f630b); the comparison range is invalid.\n```",
		),
	],
};

const onlyTagsAcceptedRule: Rule = {
	definition:
		"Both the start tag and end tag must be tags. Providing any other type of Git ref results in an error.",
	examples: [
		examplesTable(
			"only-tag-references-are-accepted",
			["Start tag", "End tag", "Outcome"],
			[
				["Tag", "Tag", "Success"],
				["Tag", "Branch", "Error"],
				["Tag", "Commit SHA", "Error"],
				["Branch", "Tag", "Error"],
				["Branch", "Branch", "Error"],
				["Branch", "Commit SHA", "Error"],
				["Commit SHA", "Tag", "Error"],
				["Commit SHA", "Branch", "Error"],
				["Commit SHA", "Commit SHA", "Error"],
			],
		),
	],
};

const noCommonAncestorRule: Rule = {
	definition:
		"If the start and end tags point to commits that have no common ancestor, changelog generation fails.",
	examples: [
		textExample(
			"tags-have-no-common-ancestor",
			"Given the `start-tag` is `start-tag` and points to commit `725333d46bddb220ae634b1cd25053dc4a479350` on the `main` branch\n\nAnd the `end-tag` is `end-tag` and points to commit `48be80dfa6cea43ec0d8d20699d1fc3bd5d27114` on the `end-history` branch\n\nAnd neither commit has a common ancestor with the other\n\nWhen the changelog is generated\n\n**Then** changelog generation fails with the error:\n\n```text\nNo common ancestor between start-tag and end-tag.\n```",
		),
	],
};

const validTagsMustExistRule: Rule = {
	definition: "A provided tag must be valid and exist.",
	examples: [
		examplesTable(
			"provided-tags-exist",
			["Start tag", "End tag", "Outcome"],
			[
				["Existing tag", "Existing tag", "Success"],
				["Non-existent tag", "Existing tag", "Error"],
				["Existing tag", "Non-existent tag", "Error"],
				["Non-existent tag", "Non-existent tag", "Error"],
			],
		),
	],
};

const startTagMustPrecedeEndTagRule: Rule = {
	definition:
		"If the start tag is after the end tag, changelog generation fails because the comparison range is invalid.",
	examples: [
		examplesTable(
			"start-tag-precedes-end-tag",
			[
				"Commit pointed to by `start-tag`",
				"Commit pointed to by `end-tag`",
				"Outcome",
			],
			[
				["2026-01-10 10:00", "2026-01-10 14:00", "Success"],
				["2026-01-10 14:00", "2026-01-10 10:00", "Error"],
			],
		),
	],
};

const maximumCommitCountRule: Rule = {
	definition:
		"The changelog contains at most 250 commits. If there are more than 250 commits between the provided tags, the changelog contains only the 250 most recent commits returned by the Compare API. The action does not paginate.",
	examples: [
		textExample(
			"more-than-250-commits",
			"Given there are 251 commits between the provided tags\n\nWhen the changelog is generated\n\n**Then** the changelog includes the message:\n\n> The changelog can only show the most recent 250 commits (that's the maximum), out of 251.",
		),
		examplesTable(
			"changelog-commit-limit",
			[
				"Commits between tags",
				"Commits in changelog",
				"Truncation message included?",
			],
			[
				["249", "249", "No"],
				["250", "250", "No"],
				["251", "250", "Yes"],
			],
		),
	],
};

const markdownSubjectRule: Rule = {
	definition:
		"A commit subject containing Markdown characters is included in the changelog verbatim, without escaping those characters.",
	examples: [
		examplesTable(
			"markdown-subject-is-not-escaped",
			["Commit SHA", "Commit subject", "Changelog entry"],
			[
				[
					"0123456789abcdef0123456789abcdef01234567",
					"Fix *bold* formatting in [changelog](#123)",
					"* 0123456789abcdef0123456789abcdef01234567 Fix *bold* formatting in [changelog](#123)",
				],
			],
		),
	],
};

const releaseWorkflowValidationRule: Rule = {
	definition:
		"During interim validation, the release workflow runs the changelog action alongside GoReleaser, prints the complete changelog output to the workflow log, and continues using GoReleaser to create the GitHub Release.",
	examples: [
		textExample(
			"release-workflow-dry-run",
			"Given the release workflow runs the changelog action and GoReleaser\n\nWhen the workflow supplies the previous and current tags from the semantic-version-calculator job outputs\n\n**Then** it prints the complete changelog output to the workflow log\n\nAnd GoReleaser remains in place and continues to create the GitHub Release.",
		),
	],
};

export const githubReleaseChangelogSpecification: Specification = {
	title: "GitHub Release Changelog",
	overview:
		"The `github-release-changelog` action generates the complete Markdown changelog from commits between supplied Git tags. It validates the supplied references and uses GitHub's Compare API; it does not discover or select tags, calculate versions, create or modify releases, generate release names, compose additional release notes or publish releases.",
	rules: [
		endTagRequiredRule,
		firstReleaseRule,
		chronologicalCommitsRule,
		singleCommitRule,
		commitBodiesExcludedRule,
		emptyCommitSubjectRule,
		tagNamesIrrelevantRule,
		identicalTagsRule,
		sameCommitTagsRule,
		onlyTagsAcceptedRule,
		noCommonAncestorRule,
		validTagsMustExistRule,
		startTagMustPrecedeEndTagRule,
		maximumCommitCountRule,
		markdownSubjectRule,
		releaseWorkflowValidationRule,
	],
};
