# GitHub release changelog

Generates Markdown release notes from commits between Git tags. Set
`GITHUB_TOKEN` in the action step's environment to authenticate with GitHub.
Omit `start-tag` for the first release.

```yaml
- uses: ./.github/actions/github-release-changelog
  with:
    start-tag: ${{ needs.tag.outputs.previous-semantic-version }}
    end-tag: ${{ needs.tag.outputs.new-semantic-version }}
  env:
    GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

The action exposes the complete Markdown changelog as the `changelog` output
and also writes it to the workflow log.
