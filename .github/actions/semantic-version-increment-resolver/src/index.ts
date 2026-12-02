import { appendFileSync } from "node:fs";

type Increment = "major" | "minor" | "patch";

const defaultIncrementNames: Record<Increment, string> = {
	major: "release:major",
	minor: "release:minor",
	patch: "release:patch",
};

const inputNames: Record<Increment, string> = {
	major: "major-increment-name",
	minor: "minor-increment-name",
	patch: "patch-increment-name",
};

const increments: Increment[] = ["major", "minor", "patch"];

function main(): void {
	const incrementNames = readIncrementNames();
	validateIncrementNames(incrementNames);

	const specifiedName = requiredInput("increment-name");
	const increment = increments.find(
		(candidate) =>
			incrementNames[candidate].toLowerCase() === specifiedName.toLowerCase(),
	);
	if (!increment) {
		throw new Error(
			`The increment name \`${specifiedName}\` must be one of \`${incrementNames.major}\`, \`${incrementNames.minor}\` or \`${incrementNames.patch}\`. To fix this, change one or more of the inputs to this GitHub Action.`,
		);
	}

	appendFileSync(
		requiredEnvironment("GITHUB_OUTPUT"),
		`increment=${increment}\n`,
	);
}

function readIncrementNames(): Record<Increment, string> {
	return {
		major: inputValue(inputNames.major, defaultIncrementNames.major),
		minor: inputValue(inputNames.minor, defaultIncrementNames.minor),
		patch: inputValue(inputNames.patch, defaultIncrementNames.patch),
	};
}

function inputValue(name: string, defaultValue: string): string {
	const value = process.env[`INPUT_${name.toUpperCase()}`] ?? defaultValue;
	if (value.trim().length === 0) {
		throw new Error(
			`Input \`${name}\` must not be empty or contain only whitespace.`,
		);
	}
	return value;
}

function requiredInput(name: string): string {
	const value = process.env[`INPUT_${name.toUpperCase()}`];
	if (value === undefined || value.trim().length === 0) {
		throw new Error(
			`Input \`${name}\` must not be empty or contain only whitespace.`,
		);
	}
	return value;
}

function validateIncrementNames(names: Record<Increment, string>): void {
	const normalizedNames = Object.values(names).map((name) =>
		name.toLowerCase(),
	);
	if (new Set(normalizedNames).size !== normalizedNames.length) {
		throw new Error(
			"The specified increment names must be distinct from each other.",
		);
	}
}

function requiredEnvironment(name: string): string {
	const value = process.env[name];
	if (!value) throw new Error(`Missing required environment variable: ${name}`);
	return value;
}

try {
	main();
} catch (error: unknown) {
	process.stderr.write(
		`${error instanceof Error ? error.message : String(error)}\n`,
	);
	process.exitCode = 1;
}
