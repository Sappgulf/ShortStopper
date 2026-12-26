# Security

## Architecture

ShortStopper uses Chrome's Manifest V3 architecture with strict security practices:

- **Strict CSP** — No remote scripts, no `unsafe-eval`
- **Minimal permissions** — Only the domains we need to block
- **Input validation** — All storage and page data is validated
- **No remote code** — Everything ships with the extension. With quick fixes switched on, it fetches `fixes.json` from its own site once a day. That file is data: `policy/fixes.js` drops every entry that isn't a plain selector or path, and the entries can only hide or block more

## Permission model

| Permission | Scope | Rationale |
|------------|-------|-----------|
| `storage` | Extension only | Store settings and stats |
| `scripting` | Sites a person adds | Run the same packaged content script on an optional site once Chrome has given access |
| `host_permissions` | The six main sites | Run the content script, and let the popup see which of them is open |
| `optional_host_permissions` | Reddit, X, LinkedIn, Threads, Tumblr, Twitch | Asked for when a person switches one on, given back when it is switched off |

## Trust boundaries

```
Page ↔ Content Script ↔ Service Worker ↔ Extension Pages
```

- Web pages are untrusted
- Content scripts validate all page data
- Service worker validates all messages
- Extension pages use safe DOM APIs

## Reporting vulnerabilities

If you find a security issue:

1. **Do not** open a public issue
2. Open a [GitHub Security Advisory](https://github.com/Sappgulf/ShortStopper/security/advisories/new) (if available)
3. Or email with "Security" in the subject

Include steps to reproduce and any relevant details.
