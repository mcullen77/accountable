# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches spec.md and plan.md:** the change does what those documents say, with nothing missing and nothing extra. Flag any code that spec.md doesn't describe.
- **Standards:** the code follows `docs/STANDARDS.md`. Breaking a standard is a nit.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md. Breaking a standard in `docs/STANDARDS.md` is only a nit, unless it also does one of these.

## Nits

A nit is a small point, such as style, naming or a broken standard, that doesn't block the merge. Report at most five per review.
