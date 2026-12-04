# Semantic version increment resolver

---

## Rule

The three specified increment names must be distinct, regardless of case.

### Example

Names that differ only by case are considered identical.

| `major-increment-name` | `minor-increment-name` | `patch-increment-name` | Valid? |
|---|---|---|---|
| `release:major` | `Release:Major` | `release:patch` | No |
| `release:major` | `release:minor` | `PATCH` | Yes |

---