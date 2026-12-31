# Policy file

Commit `.ai-trailer-guard.yml` at the repository root. The CLI hook and the GitHub Action both read it; it overrides the global `atg config` mode.

```yaml
mode: strip        # strip | warn | require
customPatterns:    # extra regexes treated as AI trailers
  - InternalBot
allowPatterns:     # regexes never flagged
  - Jane Doe
```

Unknown keys and invalid modes are errors, so a typo cannot silently disable the guard.
