import assert from "node:assert/strict";
import { test } from "node:test";

import { readResolverIncrementNameDefaults } from "./action-yaml-reader.ts";

test("reads resolver defaults from LF and CRLF metadata with supported scalars", () => {
	const actionMetadata = (
		lineEnding: string,
		quote: string,
		values: [string, string, string],
	): string =>
		[
			"inputs:",
			"  major-increment-name:",
			`    default: ${quote}${values[0]}${quote}`,
			"  minor-increment-name:",
			`    default: ${quote}${values[1]}${quote}`,
			"  patch-increment-name:",
			`    default: ${quote}${values[2]}${quote}`,
		].join(lineEnding);

	for (const lineEnding of ["\n", "\r\n"]) {
		for (const [quote, values, expected] of [
			[
				"",
				["release:major", "release:minor", "bug-fix"],
				{
					"INPUT_MAJOR-INCREMENT-NAME": "release:major",
					"INPUT_MINOR-INCREMENT-NAME": "release:minor",
					"INPUT_PATCH-INCREMENT-NAME": "bug-fix",
				},
			],
			[
				"'",
				["release:major", "new feature", "bug''fix"],
				{
					"INPUT_MAJOR-INCREMENT-NAME": "release:major",
					"INPUT_MINOR-INCREMENT-NAME": "new feature",
					"INPUT_PATCH-INCREMENT-NAME": "bug'fix",
				},
			],
		] as const) {
			assert.deepEqual(
				readResolverIncrementNameDefaults(
					actionMetadata(lineEnding, quote, [...values]),
				),
				expected,
			);
		}
	}
});

test("fails clearly when an expected input or its default is missing", () => {
	const actionMetadata = [
		"inputs:",
		"  major-increment-name:",
		"    description: Name representing a major increment",
		"  minor-increment-name:",
		"    default: release:minor",
		"  patch-increment-name:",
		"    default: release:patch",
	].join("\n");

	assert.throws(() => readResolverIncrementNameDefaults(actionMetadata), {
		message:
			'Input "major-increment-name" in action.yml is missing its required default.',
	});
	assert.throws(
		() =>
			readResolverIncrementNameDefaults(
				actionMetadata.replace("  major-increment-name:", "  major-name:"),
			),
		{
			message: 'Could not find input "major-increment-name" in action.yml.',
		},
	);
});

test("rejects malformed or double-quoted defaults", () => {
	const metadataWithMajorDefault = (value: string): string =>
		[
			"inputs:",
			"  major-increment-name:",
			`    default: ${value}`,
			"  minor-increment-name:",
			"    default: release:minor",
			"  patch-increment-name:",
			"    default: release:patch",
		].join("\n");

	assert.throws(
		() =>
			readResolverIncrementNameDefaults(metadataWithMajorDefault("'broken")),
		{
			message:
				'Input "major-increment-name" in action.yml has an unterminated single-quoted default.',
		},
	);
	assert.throws(
		() =>
			readResolverIncrementNameDefaults(
				metadataWithMajorDefault("'bad'value'"),
			),
		{
			message:
				'Input "major-increment-name" in action.yml has a malformed single-quoted default.',
		},
	);
	assert.throws(
		() =>
			readResolverIncrementNameDefaults(
				metadataWithMajorDefault('"release:major"'),
			),
		{
			message:
				'Input "major-increment-name" in action.yml uses an unsupported double-quoted default.',
		},
	);
});
