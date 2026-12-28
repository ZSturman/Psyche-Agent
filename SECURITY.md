# Security Policy

## Reporting a vulnerability

If you discover a security vulnerability in PsycheAgent — anything that affects
the integrity of the `/api/chat` proxy, the data-handling guarantees in the
[privacy policy](src/app/legal/privacy/page.tsx), or the security of the hosted
instance — please **do not open a public GitHub issue**.

Instead, send the details to the maintainer privately:

- Open a [GitHub Security Advisory](https://github.com/ZSturman/Psyche-Agent/security/advisories/new), **or**
- Email the maintainer via the address listed in the GitHub profile of `@ZSturman`.

Please include:

1. A description of the issue and its impact.
2. Reproduction steps or a proof-of-concept.
3. Any suggested mitigation.

We aim to acknowledge reports within **3 business days** and to either ship a
fix or publish a coordinated advisory within **30 days**.

## Scope

In scope:

- Anything served from the public production URL.
- The `/api/chat` and `/api/probe` endpoints and their spending-limit, rate-limit,
  origin, and validation logic.
- The published source code in this repository.

Out of scope:

- Third-party LLM provider behavior (OpenAI, Anthropic, Groq, Mistral, Google).
  Report those upstream.
- DOS attacks against the hosted instance.
- Issues that require a compromised browser or a malicious browser extension on
  the visitor's own machine.

## Threat model

The full threat model for `/api/chat` lives in
[`docs/SECURITY.md`](docs/SECURITY.md). That document describes the abuse
scenarios the proxy defends against, the mitigations in place, and the
configuration knobs an operator can use.

## Hall of fame

Researchers who disclose responsibly will be credited in advisories unless they
prefer to remain anonymous.
