import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import {
	createServer,
	type IncomingMessage,
	type Server,
	type ServerResponse,
} from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { renderSpecification } from "../../../../shared/specification-by-example/src/markdown-renderer.ts";
import { githubReleaseChangelogSpecification } from "./github-release-changelog-specification.ts";

const repository = "agilepathway/release-changelog-spec";
const firstSha = "a".repeat(40);
const secondSha = "b".repeat(40);

type ComparedCommit = { sha: string; commit: { message: string } };
type Comparison = {
	ahead_by: number;
	behind_by: number;
	commits: ComparedCommit[];
	merge_base_commit?: { sha: string };
	status: "ahead" | "behind" | "diverged" | "identical";
	total_commits: number;
};

test("published GitHub release changelog specification is up to date", async () => {
	const publishedMarkdown = await readFile(
		new URL("../spec/github-release-changelog.md", import.meta.url),
		"utf8",
	);
	const expectedMarkdown = renderSpecification(
		githubReleaseChangelogSpecification,
	);

	assert.equal(
		publishedMarkdown,
		expectedMarkdown,
		"Published github-release-changelog.md is stale. Regenerate it with:\n" +
			"npm run publish:github-release-changelog-spec",
	);
});

class FakeGitHubApi {
	private readonly server: Server;
	public readonly comparisons: [string, string][] = [];
	private readonly tags: ReadonlyMap<string, string>;
	private readonly comparison: Comparison | undefined;
	private readonly compareStatus: number;
	private readonly compareErrorMessage: string | undefined;

	public constructor(
		tags: ReadonlyMap<string, string>,
		comparison?: Comparison,
		compareStatus = 200,
		compareErrorMessage?: string,
	) {
		this.tags = tags;
		this.comparison = comparison;
		this.compareStatus = compareStatus;
		this.compareErrorMessage = compareErrorMessage;
		this.server = createServer((request, response) => {
			this.handleRequest(request, response);
		});
	}

	public async start(): Promise<string> {
		await new Promise<void>((resolve, reject) => {
			this.server.once("error", reject);
			this.server.listen(0, "127.0.0.1", resolve);
		});
		const address = this.server.address();
		assert(address && typeof address !== "string");
		return `http://127.0.0.1:${address.port}`;
	}

	public async stop(): Promise<void> {
		await new Promise<void>((resolve, reject) => {
			this.server.close((error) => (error ? reject(error) : resolve()));
		});
	}

	private handleRequest(
		request: IncomingMessage,
		response: ServerResponse,
	): void {
		const url = new URL(
			request.url ?? "/",
			`http://${request.headers.host ?? "localhost"}`,
		);
		const tag = url.pathname.match(/\/git\/ref\/tags\/(.+)$/)?.[1];
		if (tag) {
			this.handleTag(decodeURIComponent(tag), response);
			return;
		}

		const match = url.pathname.match(/\/compare\/(.+)\.\.\.(.+)$/);
		if (match?.[1] && match[2]) {
			const startTag = decodeURIComponent(match[1]);
			const endTag = decodeURIComponent(match[2]);
			this.comparisons.push([startTag, endTag]);
			this.handleComparison(response);
			return;
		}
		response.writeHead(404).end();
	}

	private handleTag(tag: string, response: ServerResponse): void {
		const sha = this.tags.get(tag);
		if (!sha) {
			response.writeHead(404).end();
			return;
		}
		response.writeHead(200, { "content-type": "application/json" });
		response.end(JSON.stringify({ ref: `refs/tags/${tag}`, object: { sha } }));
	}

	private handleComparison(response: ServerResponse): void {
		if (this.compareStatus !== 200 || !this.comparison) {
			response.writeHead(this.compareStatus, {
				"content-type": "application/json",
			});
			response.end(JSON.stringify({ message: this.compareErrorMessage }));
			return;
		}
		response.writeHead(200, { "content-type": "application/json" });
		response.end(JSON.stringify(this.comparison));
	}
}

test("generates first-release changelog after validating the end tag", async () => {
	const api = new FakeGitHubApi(new Map([["v1.0.0", firstSha]]));
	const result = await runAction(api, { endTag: "v1.0.0" });

	assert.equal(result.status, 0, result.stderr);
	assert.equal(
		result.changelog,
		"## Changelog\n\nThe changelog is empty because this is the first release and so there is no previous release to compare against.\n",
	);
	assertLogOutput(result.stdout, result.changelog);
	assert.deepEqual(api.comparisons, []);
});

test("formats returned commits in order using only their first message line", async () => {
	const comparison: Comparison = {
		ahead_by: 2,
		behind_by: 0,
		commits: [
			{ sha: firstSha, commit: { message: "First subject\nbody text" } },
			{ sha: secondSha, commit: { message: "\nbody without subject" } },
		],
		merge_base_commit: { sha: "c".repeat(40) },
		status: "ahead",
		total_commits: 2,
	};
	const api = new FakeGitHubApi(
		new Map([
			["v1.0.0", firstSha],
			["v1.1.0", secondSha],
		]),
		comparison,
	);
	const result = await runAction(api, {
		startTag: "v1.0.0",
		endTag: "v1.1.0",
	});

	assert.equal(result.status, 0, result.stderr);
	assert.equal(
		result.changelog,
		`## Changelog\n* ${firstSha} First subject\n* ${secondSha}\n`,
	);
	assert.deepEqual(api.comparisons, [["v1.0.0", "v1.1.0"]]);
	assertLogOutput(result.stdout, result.changelog);
});

test("fails if either supplied reference is not a tag", async () => {
	for (const inputs of [
		{ startTag: "missing", endTag: "v1.1.0" },
		{ startTag: "v1.0.0", endTag: "missing" },
		{ startTag: " ", endTag: "v1.1.0" },
	]) {
		const api = new FakeGitHubApi(
			new Map([
				["v1.0.0", firstSha],
				["v1.1.0", secondSha],
			]),
			emptyComparison(),
		);
		const result = await runAction(api, inputs);

		assert.equal(result.status, 1);
		assert.match(result.stderr, /does not exist as a Git tag/);
		assert.deepEqual(api.comparisons, []);
	}
});

test("rejects identical, same-commit, and backwards ranges", async () => {
	const identicalTagApi = new FakeGitHubApi(
		new Map([["same", firstSha]]),
		emptyComparison(),
	);
	const identicalTag = await runAction(identicalTagApi, {
		startTag: "same",
		endTag: "same",
	});
	assert.equal(identicalTag.status, 1);
	assert.match(identicalTag.stderr, /are identical/);
	assert.deepEqual(identicalTagApi.comparisons, []);

	const sameCommitApi = new FakeGitHubApi(
		new Map([
			["start", firstSha],
			["end", firstSha],
		]),
		{
			...emptyComparison(),
			merge_base_commit: { sha: firstSha },
			status: "identical",
		},
	);
	const sameCommit = await runAction(sameCommitApi, {
		startTag: "start",
		endTag: "end",
	});
	assert.equal(sameCommit.status, 1);
	assert.match(
		sameCommit.stderr,
		new RegExp(`point to the same commit \\(${firstSha}\\)`),
	);

	const backwardsApi = new FakeGitHubApi(
		new Map([
			["start", firstSha],
			["end", secondSha],
		]),
		{ ...emptyComparison(), status: "behind" },
	);
	const backwards = await runAction(backwardsApi, {
		startTag: "start",
		endTag: "end",
	});
	assert.equal(backwards.status, 1);
	assert.match(backwards.stderr, /start-tag is after the end-tag/);
});

test("reports a missing common ancestor", async () => {
	const api = new FakeGitHubApi(
		new Map([
			["start", firstSha],
			["end", secondSha],
		]),
		undefined,
		404,
		"No common ancestor between start and end.",
	);
	const result = await runAction(api, {
		startTag: "start",
		endTag: "end",
	});

	assert.equal(result.status, 1);
	assert.match(
		result.stderr,
		/No common ancestor between start-tag and end-tag/,
	);
});

test("preserves unrelated Compare API 404 errors", async () => {
	const api = new FakeGitHubApi(
		new Map([
			["start", firstSha],
			["end", secondSha],
		]),
		undefined,
		404,
		"Not Found",
	);
	const result = await runAction(api, {
		startTag: "start",
		endTag: "end",
	});

	assert.equal(result.status, 1);
	assert.match(
		result.stderr,
		/GitHub commit comparison failed with status 404: Not Found/,
	);
	assert.doesNotMatch(result.stderr, /No common ancestor/);
});

test("includes only the most recent 250 commits and explains truncation", async () => {
	const commits = Array.from({ length: 251 }, (_, index) => ({
		sha: index.toString(16).padStart(40, "0"),
		commit: { message: `Commit ${index + 1}` },
	}));
	const api = new FakeGitHubApi(
		new Map([
			["start", firstSha],
			["end", secondSha],
		]),
		{
			ahead_by: 251,
			behind_by: 0,
			commits,
			status: "ahead",
			total_commits: 251,
		},
	);
	const result = await runAction(api, {
		startTag: "start",
		endTag: "end",
	});
	const lines = result.changelog.split("\n");

	assert.equal(result.status, 0, result.stderr);
	assert.equal(lines.length, 254);
	assert.deepEqual(
		lines.slice(1, 251),
		commits.slice(1).map(({ sha, commit }) => `* ${sha} ${commit.message}`),
	);
	assert.equal(
		lines[252],
		"The changelog can only show the most recent 250 commits (that's the maximum), out of 251.",
	);
});

for (const commitCount of [249, 250]) {
	test(`includes all ${commitCount} commits without a truncation message`, async () => {
		const commits = Array.from({ length: commitCount }, (_, index) => ({
			sha: index.toString(16).padStart(40, "0"),
			commit: { message: `Commit ${index + 1}` },
		}));
		const api = new FakeGitHubApi(
			new Map([
				["start", firstSha],
				["end", secondSha],
			]),
			{
				ahead_by: commitCount,
				behind_by: 0,
				commits,
				status: "ahead",
				total_commits: commitCount,
			},
		);
		const result = await runAction(api, {
			startTag: "start",
			endTag: "end",
		});
		const lines = result.changelog.split("\n");

		assert.equal(result.status, 0, result.stderr);
		assert.equal(lines.length, commitCount + 2);
		assert.deepEqual(
			lines.slice(1, commitCount + 1),
			commits.map(({ sha, commit }) => `* ${sha} ${commit.message}`),
		);
		assert.doesNotMatch(result.changelog, /can only show the most recent/);
	});
}

test("preserves Markdown characters in commit subjects", async () => {
	// biome-ignore lint/security/noSecrets: This is a commit-subject fixture, not a credential.
	const subject = "Fix *bold* formatting in [changelog](#123)";
	const api = new FakeGitHubApi(
		new Map([
			["start", firstSha],
			["end", secondSha],
		]),
		{
			ahead_by: 1,
			behind_by: 0,
			commits: [{ sha: secondSha, commit: { message: subject } }],
			status: "ahead",
			total_commits: 1,
		},
	);
	const result = await runAction(api, {
		startTag: "start",
		endTag: "end",
	});

	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.changelog, `## Changelog\n* ${secondSha} ${subject}\n`);
	assert.ok(result.changelog.includes(subject));
});

test("suspends workflow commands while logging contributor-controlled subjects", async () => {
	const subject = "##[error]This commit subject must remain literal";
	const api = new FakeGitHubApi(
		new Map([
			["start", firstSha],
			["end", secondSha],
		]),
		{
			ahead_by: 1,
			behind_by: 0,
			commits: [{ sha: secondSha, commit: { message: subject } }],
			status: "ahead",
			total_commits: 1,
		},
	);
	const result = await runAction(api, {
		startTag: "start",
		endTag: "end",
	});
	assert.equal(result.status, 0, result.stderr);
	assertLogOutput(result.stdout, result.changelog);
	assert.ok(result.changelog.includes(subject));
	assert.ok(result.changelog.includes(`* ${secondSha} ${subject}`));
	assert.equal(result.changelog, `## Changelog\n* ${secondSha} ${subject}\n`);
});

function assertLogOutput(stdout: string, changelog: string): void {
	const logMarkers = stdout.match(
		/^::stop-commands::([^\n]+)\n([\s\S]*)::\1::\n$/,
	);
	assert.ok(logMarkers, "Expected matching stop-commands and resume markers");
	assert.equal(logMarkers[2], changelog);
}

function emptyComparison(): Comparison {
	return {
		ahead_by: 1,
		behind_by: 0,
		commits: [{ sha: secondSha, commit: { message: "A commit" } }],
		status: "ahead",
		total_commits: 1,
	};
}

async function runAction(
	api: FakeGitHubApi,
	inputs: { startTag?: string; endTag?: string },
): Promise<{
	changelog: string;
	status: number | null;
	stdout: string;
	stderr: string;
}> {
	const apiURL = await api.start();
	const directory = await mkdtemp(join(tmpdir(), "github-release-changelog-"));
	const outputPath = join(directory, "github-output");
	await writeFile(outputPath, "");

	try {
		const result = await new Promise<{
			status: number | null;
			stdout: string;
			stderr: string;
		}>((resolve, reject) => {
			const child = spawn(
				process.execPath,
				[
					"--experimental-strip-types",
					fileURLToPath(new URL("../src/index.ts", import.meta.url)),
				],
				{
					env: {
						GITHUB_REPOSITORY: repository,
						GITHUB_TOKEN: "fake-token",
						GITHUB_API_URL: apiURL,
						GITHUB_OUTPUT: outputPath,
						...(inputs.endTag ? { "INPUT_END-TAG": inputs.endTag } : {}),
						...(inputs.startTag ? { "INPUT_START-TAG": inputs.startTag } : {}),
					},
					stdio: ["ignore", "pipe", "pipe"],
				},
			);
			let stdout = "";
			let stderr = "";
			child.stdout.on("data", (chunk: Buffer) => {
				stdout += chunk;
			});
			child.stderr.on("data", (chunk: Buffer) => {
				stderr += chunk;
			});
			child.on("error", reject);
			child.on("close", (status) => resolve({ status, stdout, stderr }));
		});

		const output = await readFile(outputPath, "utf8");
		const match = output.match(/^changelog<<([^\n]+)\n([\s\S]*)\n\1\n$/);
		return {
			...result,
			changelog: match?.[2] ?? "",
		};
	} finally {
		await api.stop();
		await rm(directory, { recursive: true, force: true });
	}
}
