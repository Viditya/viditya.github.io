# OpenWorker portfolio evaluation

This is a tool-free, loopback-only experiment, not a deployment. It is deliberately
off the GitHub Pages and Cloudflare Worker request paths. It takes no provider
key and cannot configure a remote model endpoint. No traffic is sent to a real
model by the tests.

## Why try it?

[OpenWorker](https://github.com/andrewyng/openworker) is MIT-licensed software,
not a model. The pinned Harness SDK and native runtime are 0.1.0-beta.5. The
Node client manages a Rust child process, which must run on a compatible host.
Do not install the builder into the existing project just to use the runtime:
the builder supplies instructions and examples, not a deployed agent service.

This pilot uses only public excerpts from the existing portfolio Worker at
revision 3b1529675877e643a5fc4b186a0a7cc3c56f54fe. It validates the existing
answer contract and reconstructs citation links from approved IDs. The test
rejects unknown citations, checks no tools are sent, and verifies separate
synthetic visitor sessions without external API calls. The SDK's session state
can still contain messages even with its memory feature off; the test scopes
it to a temporary directory and removes that directory on exit.

## Run

Use x86-64 glibc Linux and Node.js 20+ (or a supported platform with a matching
runtime). On Linux, the runtime's direct process cleanup requires procfs child
enumeration; some restricted sandboxes cannot run it. Do not work around this
requirement by weakening an isolation policy. Use a compatible runner instead.

    npm ci --ignore-scripts --no-audit --no-fund
    npm test

## Recommendation

Keep GitHub Pages and the existing Worker/FastAPI contract as-is for public
questions. The production path should prefer curated evidence and cache,
then a small local model where a suitable host already exists, with a hard
global request/token allowance. No paid fallback without a separately
approved cost ceiling; say when evidence is missing or the service is busy.

OpenWorker fits best as an optional Node/Rust backend for a private KALKI
research/draft mode. For a public trial, expose only the same read-only,
cited answer contract; no shell, files, connector credentials, or writes.
Retain LangGraph for workflow state if already used and benchmark the SDK
as a replaceable runner instead of nesting two agent loops. Keep caller
identity, tenant isolation, quota checks and request filtering in the gateway.
Do not rely on human/AI approvals alone to turn a privileged agent into a
public anonymous service.

Next launch gates: verify actual browser-to-gateway traffic, run real local
Hindi/Hinglish evaluation against the current provider, measure latency/tokens
and factual citation accuracy, and require durable budgets and clean state
retention. MIT code is free to use, not free hosting or paid model inference.
