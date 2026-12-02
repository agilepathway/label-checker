import { appendFileSync } from "node:fs";

type Increment = "major" | "minor" | "patch";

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
		major: requiredInput(inputNames.major),
		minor: requiredInput(inputNames.minor),
		patch: requiredInput(inputNames.patch),
	};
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
