# Changelog

## 1.1.0

- Add `list_directory` to list the names and types of immediate entries in a workspace folder.
- Add `search_file` to find files recursively by a literal filename fragment, with bounded results and no traversal through symbolic links or junctions.
- Expose both commands through the CLI and local API in English, Brazilian Portuguese, and Spanish. Set `UCA_WORKSPACE_ROOT` to enable them.

## 1.0.0

- Open the local text editor or the default browser through the CLI or loopback HTTP API.
- Accept command phrases in English, Brazilian Portuguese, and Spanish on Windows, Linux, and macOS.
- Return structured results and errors, with request IDs and configurable logs for HTTP calls.
- Launch applications from an allowlist with fixed arguments and bounded input.
