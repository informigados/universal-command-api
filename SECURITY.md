# 🛡️ Security policy

## 🔒 Report a vulnerability

Send suspected vulnerabilities through [GitHub private vulnerability reporting](https://github.com/informigados/universal-command-api/security/advisories/new). If that form is unavailable, contact the maintainers through [INformigados](https://informigados.com.br/).

Include the affected version, operating system, impact, and the information needed to confirm the issue. Remove credentials and private data from logs and attachments. Use the private channel for vulnerability details.

## 📦 Supported versions

Security fixes are published for the latest stable release in the `1.x` series.

## 🎯 Local execution

The HTTP server binds to IPv4 loopback and is intended for trusted local clients. It has no client authentication, so other local processes can request registered actions. Run it under your regular desktop account and keep it off public interfaces, reverse proxies, and tunnels.

UCA passes registered executables and fixed arguments directly to the operating system. The API logs request IDs and command outcomes. File logging is optional.

Setting `UCA_WORKSPACE_ROOT` allows trusted local clients to list entry names and types and search for files by name within that workspace. Use a dedicated directory under your control and restrict who can modify it while UCA is running. Directory listing accepts relative paths, and neither command traverses directory symlinks or junctions. Filesystem permissions determine isolation from other local processes.
