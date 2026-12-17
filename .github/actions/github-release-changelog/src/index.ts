import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";

type GitReference = {
	object: {
		sha: string;
	};
	ref: string;
};

type ComparedCommit = {
	commit: {
		message: string;
	};
	sha: string;
};

type Comparison = {
	ahead_by: number;
	behind_by: number;
	commits: ComparedCommit[];
	merge_base_commit?: { sha: string };
	status: "ahead" | "behind" | "diverged" | "identical";
	total_commits: number;
};

async function main(): Promise<void> {
	const endTag = requiredEnvironment("INPUT_END-TAG");
	const startTag = optionalEnvironment("INPUT_START-TAG");
	const client = new GitHubClient(
		requiredEnvironment("GITHUB_TOKEN"),
		process.env.GITHUB_API_URL ?? "https://api.github.com",
		requiredEnvironment("GITHUB_REPOSITORY"),
	);
	const changelog = await generateChangelog(client, startTag, endTag);
	writeOutput(changelog);
	writeLog(changelog);
}

async function generateChangelog(
	client: GitHubClient,
	startTag: string | undefined,
	endTag: string,
): Promise<string> {
	const endReference = await client.getTagReference(endTag, "end-tag");
	if (startTag === undefined) {
		return "## Changelog\n\nThe changelog is empty because this is the first release and so there is no previous release to compare against.\n";
	}

	const startReference = await client.getTagReference(startTag, "start-tag");
	if (startTag === endTag) {
		throw new Error(
			`The start-tag and end-tag are identical (${startTag}); the comparison range is invalid.`,
		);
	}

	const comparison = await client.compareTags(startTag, endTag);
	validateComparisonRange(comparison, startReference, endReference);
	return renderChangelog(comparison);
}

function validateComparisonRange(
	comparison: Comparison,
	startReference: GitReference,
	endReference: GitReference,
): void {
	if (comparison.status === "behind") {
		throw new Error(
			"The start-tag is after the end-tag; the comparison range is invalid.",
		);
	}
	if (
		comparison.status === "identical" ||
		comparison.total_commits === 0 ||
		startReference.object.sha === endReference.object.sha
	) {
		const sha = comparison.merge_base_commit?.sha ?? endReference.object.sha;
		throw new Error(
			`The start-tag and end-tag point to the same commit (${sha}); the comparison range is invalid.`,
		);
	}
}

function requiredEnvironment(name: string): string {
	const value = process.env[name];
	if (!value) throw new Error(`Missing required environment variable: ${name}`);
	return value;
}

function optionalEnvironment(name: string): string | undefined {
	const value = process.env[name];
	return value ? value : undefined;
}

class GitHubClient {
	private readonly baseURL: string;
	private readonly headers: HeadersInit;

	public constructor(token: string, apiURL: string, repository: string) {
		const [owner, name, ...extra] = repository.split("/");
		if (!owner || !name || extra.length > 0) {
			throw new Error(
				`Invalid GITHUB_REPOSITORY value ${repository}; expected owner/repository.`,
			);
		}
		this.baseURL = `${apiURL.replace(/\/$/, "")}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
		this.headers = {
			accept: "application/vnd.github+json",
			authorization: `Bearer ${token}`,
			"X-GitHub-Api-Version": "2022-11-28",
		};
	}

	public async getTagReference(
		tag: string,
		inputName: "start-tag" | "end-tag",
	): Promise<GitReference> {
		const response = await this.request(
			`/git/ref/tags/${encodeURIComponent(tag)}`,
		);
		if (response.status === 404) {
			throw new Error(`The ${inputName} "${tag}" does not exist as a Git tag.`);
		}
		await this.requireSuccess(response, "GitHub tag reference lookup");

		const reference: unknown = await response.json();
		if (!isGitReference(reference) || reference.ref !== `refs/tags/${tag}`) {
			throw new Error(
				`GitHub returned an invalid reference for ${inputName} "${tag}".`,
			);
		}
		return reference;
	}

	public async compareTags(
		startTag: string,
		endTag: string,
	): Promise<Comparison> {
		const start = encodeURIComponent(startTag).replaceAll(".", "%2E");
		const end = encodeURIComponent(endTag).replaceAll(".", "%2E");
		const response = await this.request(`/compare/${start}...${end}`);
		if (response.status === 404) {
			const error: { message: string } = await response.json();
			if (
				error.message ===
				`No common ancestor between ${startTag} and ${endTag}.`
			) {
				throw new Error("No common ancestor between start-tag and end-tag.");
			}
			throw new Error(
				`GitHub commit comparison failed with status ${response.status}: ${error.message}`,
			);
		}
		await this.requireSuccess(response, "GitHub commit comparison");

		const comparison: unknown = await response.json();
		if (!isComparison(comparison)) {
			throw new Error("GitHub commit comparison returned an invalid response.");
		}
		return comparison;
	}

	private request(path: string): Promise<Response> {
		return fetch(`${this.baseURL}${path}`, { headers: this.headers });
	}

	private async requireSuccess(
		response: Response,
		operation: string,
	): Promise<void> {
		if (response.ok) return;
		const details = await response.text();
		throw new Error(
			`${operation} failed with status ${response.status}: ${details}`,
		);
	}
}

function isGitReference(value: unknown): value is GitReference {
	return (
		typeof value === "object" &&
		value !== null &&
		"ref" in value &&
		typeof value.ref === "string" &&
		"object" in value &&
		typeof value.object === "object" &&
		value.object !== null &&
		"sha" in value.object &&
		isSha(value.object.sha)
	);
}

function isSha(value: unknown): value is string {
	return (
		typeof value === "string" && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i.test(value)
	);
}

function isComparedCommit(value: unknown): value is ComparedCommit {
	return (
		typeof value === "object" &&
		value !== null &&
		"sha" in value &&
		isSha(value.sha) &&
		"commit" in value &&
		typeof value.commit === "object" &&
		value.commit !== null &&
		"message" in value.commit &&
		typeof value.commit.message === "string"
	);
}

function isComparison(value: unknown): value is Comparison {
	return (
		typeof value === "object" &&
		value !== null &&
		"status" in value &&
		(value.status === "ahead" ||
			value.status === "behind" ||
			value.status === "diverged" ||
			value.status === "identical") &&
		"ahead_by" in value &&
		typeof value.ahead_by === "number" &&
		"behind_by" in value &&
		typeof value.behind_by === "number" &&
		"total_commits" in value &&
		typeof value.total_commits === "number" &&
		Number.isSafeInteger(value.total_commits) &&
		value.total_commits >= 0 &&
		"commits" in value &&
		Array.isArray(value.commits) &&
		value.commits.every(isComparedCommit) &&
		(!("merge_base_commit" in value) ||
			(typeof value.merge_base_commit === "object" &&
				value.merge_base_commit !== null &&
				"sha" in value.merge_base_commit &&
				isSha(value.merge_base_commit.sha)))
	);
}

function renderChangelog(comparison: Comparison): string {
	const commits = comparison.commits.slice(-250);
	const entries = commits.map(({ sha, commit }) => {
		const subject = commit.message.split(/\r\n|\n|\r/, 1)[0] ?? "";
		return subject ? `* ${sha} ${subject}` : `* ${sha}`;
	});
	let changelog = `## Changelog\n${entries.join("\n")}\n`;
	if (comparison.total_commits > 250) {
		changelog += `\nThe changelog can only show the most recent 250 commits (that's the maximum), out of ${comparison.total_commits}.\n`;
	}
	return changelog;
}

function writeOutput(changelog: string): void {
	const outputPath = requiredEnvironment("GITHUB_OUTPUT");
	let delimiter: string;
	do {
		delimiter = `CHANGELOG_${randomUUID()}`;
	} while (changelog.includes(delimiter));
	appendFileSync(
		outputPath,
		`changelog<<${delimiter}\n${changelog}\n${delimiter}\n`,
	);
}

function writeLog(changelog: string): void {
	let token: string;
	do {
		token = randomUUID();
	} while (changelog.includes(token));
	process.stdout.write(`::stop-commands::${token}\n${changelog}::${token}::\n`);
}

main().catch((error: unknown) => {
	process.stderr.write(
		`${error instanceof Error ? error.message : String(error)}\n`,
	);
	process.exitCode = 1;
});
