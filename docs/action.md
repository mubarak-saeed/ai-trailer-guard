# GitHub Action

```yaml
name: Attribution policy
on: pull_request
jobs:
  guard:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: mubarak-saeed/ai-trailer-guard@v1
        with:
          mode: warn
```

Inputs: `mode` (`warn` or `require`; `strip` is verified as `warn` because CI cannot rewrite commits) and `policy-file` (default `.ai-trailer-guard.yml`).
