# Semantic version increment resolver

---

## Rule

Increment names must not be empty or contain only whitespace.

### Example

When the resolver receives an empty or whitespace-only `<input-name>` input

| input-name |
|---|
| major-increment-name |
| minor-increment-name |
| patch-increment-name |
| increment-name |

Then resolution fails.

---