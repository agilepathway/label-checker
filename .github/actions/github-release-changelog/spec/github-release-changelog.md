# GitHub Release Changelog

---

## Overview

The `github-release-changelog` action generates the complete Markdown changelog from commits between supplied Git tags. It validates the supplied references and uses GitHub's Compare API; it does not discover or select tags, calculate versions, create or modify releases, generate release names, compose additional release notes or publish releases.

## Rule

An end tag must be provided to generate a changelog.

### Examples

| Start tag | End tag | Behaviour |
|---|---|---|
| Absent | Absent | Fail: end tag is required |
| Provided | Absent | Fail: end tag is required |

---

## Rule

If an end tag is provided but no start tag, the changelog contains no commits and explains that this is the first release, with no previous release to compare against.

### Example

Given an `end-tag` is provided

But no `start-tag` is provided

When the changelog is generated

**Then** the changelog is:

```markdown
## Changelog

The changelog is empty because this is the first release and so there is no previous release to compare against.
```

---

## Rule

The changelog lists commits returned by GitHub's Compare API in the order returned (chronological, oldest first). Each entry uses the full SHA and only the first line of the commit message, prefixed with `* ` under a `## Changelog` heading. The output preserves a trailing newline.

### Example

Given there are two commits between the provided start and end tags:

| Commit sequence | SHA | Subject |
|---|---|---|
| Older commit | d2a639fa773e845a814604b035a88e52962d3e65 | Make root test discovery explicit (#755) |
| Newer commit | 02cafc3f13641ad595c086fc86990603414f630b | Require examples to start with text (#758) |

**Then** the `changelog` produced by the action is:

```markdown
## Changelog
* d2a639fa773e845a814604b035a88e52962d3e65 Make root test discovery explicit (#755)
* 02cafc3f13641ad595c086fc86990603414f630b Require examples to start with text (#758)

```

---

## Rule

If there is only one commit between the provided start and end tags, the changelog contains an entry for that commit only.

### Example

Given there is one commit between the provided start and end tags:

- SHA: `290c2c6b2fe6bd0560da2b445c22ea7675eb79c9`
- Subject: `Expose previous semantic version (#1103)`

**Then** the `changelog` produced by the action is:

```markdown
## Changelog
* 290c2c6b2fe6bd0560da2b445c22ea7675eb79c9 Expose previous semantic version (#1103)

```

---

## Rule

Commit bodies are excluded from the generated changelog.

### Example

Given there is one commit between the provided start and end tags:

- SHA: `02cafc3f13641ad595c086fc86990603414f630b`
- Subject: `Require examples to start with text (#758)`
- Body:
  ```text
  Read #756 for context.

  * Remove unused NonEmptyArray alias
  ```

**Then** the `changelog` produced by the action is:

```markdown
## Changelog
* 02cafc3f13641ad595c086fc86990603414f630b Require examples to start with text (#758)

```

---

## Rule

A commit with an empty subject is included in the changelog with its full SHA and an empty subject.

### Examples

| Commit SHA | Commit subject | Commit body | Changelog entry |
|---|---|---|---|
| 0123456789abcdef0123456789abcdef01234567 |  |  | * 0123456789abcdef0123456789abcdef01234567 |
| 0123456789abcdef0123456789abcdef01234567 |  | A commit body | * 0123456789abcdef0123456789abcdef01234567 |
| 0123456789abcdef0123456789abcdef01234567 | A normal commit subject |  | * 0123456789abcdef0123456789abcdef01234567 A normal commit subject |
| 0123456789abcdef0123456789abcdef01234567 | A normal commit subject | A commit body | * 0123456789abcdef0123456789abcdef01234567 A normal commit subject |

---

## Rule

The names of the provided start and end tags are irrelevant. They are not interpreted; a changelog is simply generated from the commits between them.

### Examples

| Start tag | End tag | Allowed? | Notes |
|---|---|---|---|
| v1.0.0 | v1.0.1 | Yes |  |
| v1.0.1 | v1.0.0 | Yes | Although the tag names appear to be wrongly ordered, only their associated commits determine whether the ordering is correct. |
| release-2026-01 | release-2026-02 | Yes |  |
| some-tag | another-tag | Yes |  |

---

## Rule

If the start and end tags are identical, changelog generation fails because the comparison range is invalid.

### Examples

| Start tag | End tag | Allowed? |
|---|---|---|
| some-tag | some-tag | No |
| some-other-tag | some-other-tag | No |
| some-tag | some-other-tag | Yes |
| some-other-tag | some-tag | Yes |

---

## Rule

If the start and end tags point to the same commit, changelog generation fails because the comparison range is invalid.

### Example

Given the `start-tag` is `some-tag` and points to commit `02cafc3f13641ad595c086fc86990603414f630b`

When the `end-tag` is `some-other-tag` and also points to commit `02cafc3f13641ad595c086fc86990603414f630b`

**Then** changelog generation fails with the error:

```text
The start-tag and end-tag point to the same commit (02cafc3f13641ad595c086fc86990603414f630b); the comparison range is invalid.
```

---

## Rule

Both the start tag and end tag must be tags. Providing any other type of Git ref results in an error.

### Examples

| Start tag | End tag | Outcome |
|---|---|---|
| Tag | Tag | Success |
| Tag | Branch | Error |
| Tag | Commit SHA | Error |
| Branch | Tag | Error |
| Branch | Branch | Error |
| Branch | Commit SHA | Error |
| Commit SHA | Tag | Error |
| Commit SHA | Branch | Error |
| Commit SHA | Commit SHA | Error |

---

## Rule

If the start and end tags point to commits that have no common ancestor, changelog generation fails.

### Example

Given the `start-tag` is `start-tag` and points to commit `725333d46bddb220ae634b1cd25053dc4a479350` on the `main` branch

And the `end-tag` is `end-tag` and points to commit `48be80dfa6cea43ec0d8d20699d1fc3bd5d27114` on the `end-history` branch

And neither commit has a common ancestor with the other

When the changelog is generated

**Then** changelog generation fails with the error:

```text
No common ancestor between start-tag and end-tag.
```

---

## Rule

A provided tag must be valid and exist.

### Examples

| Start tag | End tag | Outcome |
|---|---|---|
| Existing tag | Existing tag | Success |
| Non-existent tag | Existing tag | Error |
| Existing tag | Non-existent tag | Error |
| Non-existent tag | Non-existent tag | Error |

---

## Rule

If the start tag is after the end tag, changelog generation fails because the comparison range is invalid.

### Examples

| Commit pointed to by `start-tag` | Commit pointed to by `end-tag` | Outcome |
|---|---|---|
| 2026-01-10 10:00 | 2026-01-10 14:00 | Success |
| 2026-01-10 14:00 | 2026-01-10 10:00 | Error |

---

## Rule

The changelog contains at most 250 commits. If there are more than 250 commits between the provided tags, the changelog contains only the 250 most recent commits returned by the Compare API. The action does not paginate.

### Example

Given there are 251 commits between the provided tags

When the changelog is generated

**Then** the changelog includes the message:

> The changelog can only show the most recent 250 commits (that's the maximum), out of 251.

### Examples

| Commits between tags | Commits in changelog | Truncation message included? |
|---|---|---|
| 249 | 249 | No |
| 250 | 250 | No |
| 251 | 250 | Yes |

---

## Rule

A commit subject containing Markdown characters is included in the changelog verbatim, without escaping those characters.

### Examples

| Commit SHA | Commit subject | Changelog entry |
|---|---|---|
| 0123456789abcdef0123456789abcdef01234567 | Fix *bold* formatting in [changelog](#123) | * 0123456789abcdef0123456789abcdef01234567 Fix *bold* formatting in [changelog](#123) |

---

## Rule

During interim validation, the release workflow runs the changelog action alongside GoReleaser, prints the complete changelog output to the workflow log, and continues using GoReleaser to create the GitHub Release.

### Example

Given the release workflow runs the changelog action and GoReleaser

When the workflow supplies the previous and current tags from the semantic-version-calculator job outputs

**Then** it prints the complete changelog output to the workflow log

And GoReleaser remains in place and continues to create the GitHub Release.

---