# Label checker

---

## Rule

A pull request must not have any of the labels specified by `none_of`.

### Example

| Criterion | Labels on the pull request | Outcome |
|---|---|---|
| None of major, minor, patch are present. | (none) | Success |
| None of major, minor, patch are present. | minor | Failure |
| None of major, minor, patch are present. | minor, patch | Failure |
| None of major, minor, patch are present. | major, minor, patch | Failure |

---

## Rule

A pull request must have exactly one of the labels specified by `one_of`.

### Example

| Criterion | Labels on the pull request | Outcome |
|---|---|---|
| Exactly one of major, minor, patch is present. | (none) | Failure |
| Exactly one of major, minor, patch is present. | minor | Success |
| Exactly one of major, minor, patch is present. | minor, patch | Failure |
| Exactly one of major, minor, patch is present. | major, minor, patch | Failure |

---

## Rule

A pull request must have all of the labels specified by `all_of`.

### Example

| Criterion | Labels on the pull request | Outcome |
|---|---|---|
| All of major, minor, patch are present. | (none) | Failure |
| All of major, minor, patch are present. | minor | Failure |
| All of major, minor, patch are present. | minor, patch | Failure |
| All of major, minor, patch are present. | major, minor, patch | Success |

---

## Rule

A pull request must have at least one of the labels specified by `any_of`.

### Example

| Criterion | Labels on the pull request | Outcome |
|---|---|---|
| At least one of major, minor, patch is present. | (none) | Failure |
| At least one of major, minor, patch is present. | minor | Success |
| At least one of major, minor, patch is present. | minor, patch | Success |
| At least one of major, minor, patch is present. | major, minor, patch | Success |

---

## Rule

The label checker can check for labels that start with a given prefix.

### Example

**`none_of`**

| Criterion | Labels on the pull request | Outcome |
|---|---|---|
| No labels starting with type: are present. | (none) | Success |
| No labels starting with type: are present. | type:fix | Failure |
| No labels starting with type: are present. | type:fix, type:feature | Failure |
| No labels starting with type: are present. | type:fix, type:feature, type:documentation | Failure |

### Example

**`one_of`**

| Criterion | Labels on the pull request | Outcome |
|---|---|---|
| Exactly one label starting with type: is present. | (none) | Failure |
| Exactly one label starting with type: is present. | type:fix | Success |
| Exactly one label starting with type: is present. | type:fix, type:feature | Failure |
| Exactly one label starting with type: is present. | type:fix, type:feature, type:documentation | Failure |

### Example

**`any_of`**

| Criterion | Labels on the pull request | Outcome |
|---|---|---|
| At least one label starting with type: is present. | (none) | Failure |
| At least one label starting with type: is present. | type:fix | Success |
| At least one label starting with type: is present. | type:fix, type:feature | Success |
| At least one label starting with type: is present. | type:fix, type:feature, type:documentation | Success |

---

## Rule

The label checker does not support prefix checking with `all_of`.

### Example

**`all_of`**

| Criterion | Outcome |
|---|---|
| All labels start with prefix type: | Error |

---

## Rule

Each prefix check can specify only one prefix.

### Example

| Criterion | Outcome |
|---|---|
| No labels start with prefixes `type:` and `visibility/` | Error |
| Exactly one label starts with prefixes `type:` and `visibility/` | Error |
| At least one label starts with prefixes `type:` and `visibility/` | Error |
| All labels start with prefixes `type:` and `visibility/` | Error |

---

## Rule

The label checker can combine multiple prefix checks.

### Example

| Criterion 1 | Criterion 2 | Labels on the pull request | Criterion 1 outcome | Criterion 2 outcome | Overall outcome |
|---|---|---|---|---|---|
| No labels starting with type: are present. | Exactly one label starting with type: is present. | (none) | Success | Failure | Failure |

---

## Rule

The label checker can combine multiple checks together.

### Example

2 checks combined:

| Criterion 1 | Criterion 2 | Labels on the pull request | Criterion 1 outcome | Criterion 2 outcome | Overall outcome |
|---|---|---|---|---|---|
| None of major, minor, patch are present. | Exactly one of major, minor, patch is present. | (none) | Success | Failure | Failure |
| None of major, minor, patch are present. | Exactly one of major, minor, patch is present. | minor | Failure | Success | Failure |
| None of major, minor, patch are present. | Exactly one of major, minor, patch is present. | minor, patch | Failure | Failure | Failure |
| None of major, minor, patch are present. | Exactly one of major, minor, patch is present. | major, minor, patch | Failure | Failure | Failure |

### Example

3 checks combined:

| Criterion 1 | Criterion 2 | Criterion 3 | Labels on the pull request | Criterion 1 outcome | Criterion 2 outcome | Criterion 3 outcome | Overall outcome |
|---|---|---|---|---|---|---|---|
| None of major, minor, patch are present. | Exactly one of major, minor, patch is present. | All of major, minor, patch are present. | (none) | Success | Failure | Failure | Failure |
| None of major, minor, patch are present. | Exactly one of major, minor, patch is present. | All of major, minor, patch are present. | minor | Failure | Success | Failure | Failure |
| None of major, minor, patch are present. | Exactly one of major, minor, patch is present. | All of major, minor, patch are present. | minor, patch | Failure | Failure | Failure | Failure |
| None of major, minor, patch are present. | Exactly one of major, minor, patch is present. | All of major, minor, patch are present. | major, minor, patch | Failure | Failure | Success | Failure |

### Example

4 checks combined:

| Criterion 1 | Criterion 2 | Criterion 3 | Criterion 4 | Labels on the pull request | Criterion 1 outcome | Criterion 2 outcome | Criterion 3 outcome | Criterion 4 outcome | Overall outcome |
|---|---|---|---|---|---|---|---|---|---|
| None of major, minor, patch are present. | Exactly one of major, minor, patch is present. | All of major, minor, patch are present. | At least one of major, minor, patch is present. | (none) | Success | Failure | Failure | Failure | Failure |
| None of major, minor, patch are present. | Exactly one of major, minor, patch is present. | All of major, minor, patch are present. | At least one of major, minor, patch is present. | minor | Failure | Success | Failure | Success | Failure |
| None of major, minor, patch are present. | Exactly one of major, minor, patch is present. | All of major, minor, patch are present. | At least one of major, minor, patch is present. | minor, patch | Failure | Failure | Failure | Success | Failure |
| None of major, minor, patch are present. | Exactly one of major, minor, patch is present. | All of major, minor, patch are present. | At least one of major, minor, patch is present. | major, minor, patch | Failure | Failure | Success | Success | Failure |

---

## Rule

Upon completion of a label check run on a pull request, the label checker provides consumers with the names of the labels on the pull request that matched any of the labels or prefixes specified in its criteria (regardless of whether each criterion was met successfully or not).

### Example

Exact matches

| Criterion | Labels on the pull request | Outcome | Matched labels |
|---|---|---|---|
| Exactly one of release:major, release:minor, release:patch is present. | release:minor | Success | release:minor |
| Exactly one of release:major, release:minor, release:patch is present. | release:minor, release:patch | Failure | release:minor, release:patch |
| Exactly one of release:major, release:minor, release:patch is present. | release:minor, some-other-label | Success | release:minor |
| None of release:major, release:minor, release:patch are present. | (none) | Success |  |
| None of release:major, release:minor, release:patch are present. | release:minor | Failure | release:minor |
| All of release:major, release:minor, release:patch are present. | release:major, release:minor | Failure | release:major, release:minor |

### Example

Prefix matches

| Criterion | Labels on the pull request | Outcome | Matched labels |
|---|---|---|---|
| Exactly one label starting with release: is present. | release:minor | Success | release:minor |
| Exactly one label starting with release: is present. | release:minor, release:patch | Failure | release:minor, release:patch |
| Exactly one label starting with release: is present. | documentation, release:minor | Success | release:minor |
| Exactly one label starting with release: is present. | major, minor, patch | Failure |  |

### Example

Multiple checks combined

| Criterion 1 | Criterion 2 | Labels on the pull request | Criterion 1 outcome | Criterion 2 outcome | Overall outcome | Matched labels |
|---|---|---|---|---|---|---|
| Exactly one of patch is present. | At least one of minor is present. | major, minor, patch | Success | Success | Success | minor, patch |
| Exactly one of release:major, release:minor, release:patch is present. | At least one of area:documentation, area:testing is present. | release:minor, area:documentation | Success | Success | Success | release:minor, area:documentation |
| Exactly one of release:major, release:minor, release:patch is present. | None of release:major, release:minor, release:patch are present. | release:minor | Success | Failure | Failure | release:minor |

---