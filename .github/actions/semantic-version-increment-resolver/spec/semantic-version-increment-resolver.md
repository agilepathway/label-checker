# Semantic version increment resolver

---

## Overview

The resolver allows consumers to configure their own names for semantic version increments, resolving them to consistent increment names (`major`, `minor`, `patch`) expected by subsequent stages of the release workflow.

The resolver provides default input increment names `release:major`, `release:minor` and `release:patch` to avoid potential naming collisions with other tools, such as Dependabot, which automatically applies labels named `major`, `minor` and `patch` to relevant pull requests.

## Rule

The three specified increment names must be distinct, regardless of case.

### Example

Names that differ only by case are considered identical.

| major-increment-name | minor-increment-name | patch-increment-name | Valid? |
|---|---|---|---|
| release:major | Release:Major | release:patch | No |
| release:major | release:minor | PATCH | Yes |

---