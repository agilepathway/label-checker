# Semantic version increment resolver

---

## Overview

The resolver allows consumers to configure their own names for semantic version increments, resolving them to consistent increment names (`major`, `minor`, `patch`) expected by subsequent stages of the release workflow.

The resolver provides default input increment names `release:major`, `release:minor` and `release:patch` to avoid potential naming collisions with other tools, such as Dependabot, which automatically applies labels named `major`, `minor` and `patch` to relevant pull requests.

## Rule

Each increment name has a default, or the name can be specified by the consumer.

### Examples

| Default major name | Default minor name | Default patch name | Configured major name | Configured minor name | Configured patch name |
|---|---|---|---|---|---|
|  |  |  | release:major | release:minor | release:patch |
| major-version | minor-version | patch-version | major-version | minor-version | patch-version |
| major-version |  |  | major-version | release:minor | release:patch |
|  | new-feature |  | release:major | new-feature | release:patch |
|  |  | bug-fix | release:major | release:minor | bug-fix |
| breaking-change | new-feature | bug-fix | breaking-change | new-feature | bug-fix |

---

## Rule

The resolver receives one of the three specified semantic version increment names and maps it to whichever of `major`, `minor` or `patch` it corresponds to.

### Example Outline

**Given** the following increment names are configured:

| Input | Configured name |
|---|---|
| major-increment-name | release:major |
| minor-increment-name | release:minor |
| patch-increment-name | release:patch |

**When** the resolver receives `{increment-name}`

**Then** it resolves `{increment-name}` to `{increment}`

#### Examples

| increment-name | increment |
|---|---|
| release:major | major |
| release:minor | minor |
| release:patch | patch |

---

## Rule

The resolver matches increment names without regard to case.

### Example Outline

**Given** the configured `major-increment-name` is `release:major`

**When** the resolver receives `{increment-name}`

**Then** it resolves `{increment-name}` to `major`

#### Examples

| increment-name |
|---|
| release:major |
| Release:Major |
| RELEASE:MAJOR |

---

## Rule

The resolver fails when `increment-name` does not match any of the three specified increment names.

### Example Outline

**Given** the following increment names are configured:

| Input | Configured name |
|---|---|
| major-increment-name | release:major |
| minor-increment-name | release:minor |
| patch-increment-name | release:patch |

**When** the resolver receives `{increment-name}`

**Then** resolution fails.

#### Examples

| increment-name |
|---|
| release:other |
| major-version |
| hotfix |

### Example

The resolver communicates a meaningful error when the supplied increment name does not match any configured increment name.

**Given** the following increment names are configured:

| Input | Configured name |
|---|---|
| major-increment-name | release:major |
| minor-increment-name | release:minor |
| patch-increment-name | release:patch |

**When** the resolver receives `hotfix` as the increment name

**Then** resolution fails with the error message:

```
The increment name `hotfix` must be one of `release:major`, `release:minor` or `release:patch`. To fix this, change one or more of the inputs to this GitHub Action.
```

---

## Rule

Increment names must not be empty or contain only whitespace.

### Example Outline

**Given** the {input-name} input is {scenario}

**When** the resolver runs

**Then** resolution fails with the error message:

```Input `{input-name}` must not be empty or contain only whitespace.```

#### Examples

| scenario | input-name |
|---|---|
| empty | major-increment-name |
| empty | minor-increment-name |
| empty | patch-increment-name |
| empty | increment-name |
| whitespace-only | major-increment-name |
| whitespace-only | minor-increment-name |
| whitespace-only | patch-increment-name |
| whitespace-only | increment-name |

---

## Rule

The three specified increment names must be distinct, regardless of case.

### Examples

| major-increment-name | minor-increment-name | patch-increment-name | Valid? |
|---|---|---|---|
| release:major | release:minor | release:patch | Yes |
| release:major | release:major | release:patch | No |
| major-version | minor-version | patch-version | Yes |
| major-version | major-version | patch-version | No |
| major | minor | patch | Yes |
| breaking-change | new-feature | bug-fix | Yes |
| breaking-change | new-feature | new-feature | No |
| same-name | same-name | same-name | No |

### Examples

Names that differ only by case are considered identical.

| major-increment-name | minor-increment-name | patch-increment-name | Valid? |
|---|---|---|---|
| release:major | Release:Major | release:patch | No |
| release:major | release:minor | PATCH | Yes |

### Example

The resolver communicates a meaningful error when configured increment names are not distinct.

**Given** there are two identical increment names configured:

| Input | Configured name |
|---|---|
| major-increment-name | release:major |
| minor-increment-name | release:major |
| patch-increment-name | release:patch |

**When** the resolver runs

**Then** resolution fails with the error message:

```
The specified increment names must be distinct from each other.
```

---