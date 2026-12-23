# UCA · Universal Command API

UCA opens desktop applications from short commands in English, Brazilian Portuguese, and Spanish. Use the CLI from a terminal or connect an agent or script to the local HTTP API. UCA matches phrases against a built-in catalog and runs without a model, API key, or account.

[Get the release](https://github.com/informigados/universal-command-api/releases/tag/v1.0.0) · [Contribute](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

## 📥 Run from source

Install Node.js 20 or later and run UCA in your desktop session.

```bash
git clone https://github.com/informigados/universal-command-api.git
cd universal-command-api
git checkout v1.0.0
npm ci
```

## 🖥️ What you can open

| App key | Windows | Linux | macOS |
| --- | --- | --- | --- |
| `notepad` | Notepad | `gedit` | TextEdit |
| `browser` | Default browser | Default browser via `xdg-open` | Default browser |

On Linux, install `gedit` to use the editor and `xdg-open` to use the browser. The browser action opens `https://google.com`.

## 🚀 Use the CLI

Run `npm run cli` and enter one command per line.

```text
open notepad
abrir bloco de notas
iniciar aplicación bloc de notas
```

To use the CLI from a script, pipe commands into `node cli/cli.js`. The CLI returns one JSON result per line, in input order.

## 🔌 Connect an agent or script

Run `npm run api` to listen on `127.0.0.1:9876`. Set the `PORT` environment variable to use a different port. Call `GET /health` to check that the API is running.

Send a JSON object with a `text` field to `POST /command`. This example uses PowerShell.

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:9876/command `
  -ContentType 'application/json' -Body '{"text":"open notepad"}'
```

A successful response contains `ok: true`, a `requestId`, and the resolved `intent`, `system`, `app`, and `command` inside `result`. An error response contains `ok: false`, a `requestId`, and a machine-readable `error` code such as `APP_NOT_FOUND`.

The API accepts a JSON body of up to 2 KiB and a command of up to 256 UTF-16 code units. The default launch timeout is 10 seconds. On Windows and Linux, success means the launch process started. On macOS, it means the `open` utility completed. A desktop session and the registered app are required to display a window.

## 🛠️ Logs and tests

The HTTP server writes structured JSON logs to the console by default. Enable file logging with `UCA_LOG_TO_FILE=true`.

| Setting | Default |
| --- | --- |
| `UCA_LOG_LEVEL` | `info` |
| `UCA_LOG_TO_CONSOLE` | `true` |
| `UCA_LOG_TO_FILE` | `false` |
| `UCA_LOG_FILE_PATH` | `./logs/uca.log` |
| `UCA_LOG_MAX_BYTES` | `5242880` |
| `UCA_LOG_MAX_FILES` | `5` |
| `UCA_LOG_PRETTY` | `false` |
| `UCA_SERVICE_NAME` | `uca` |

Run `npm run check` to execute the test suite. See the [contribution guide](CONTRIBUTING.md) for reporting issues and opening pull requests.

## 📝 Changelog

### 2026-12-23 (1.0.0)

- Initial release.

## 👥 Authors

- [Alex Brito](https://github.com/alexbritodev)
- [INformigados](https://github.com/informigados)

## 📄 License

This project is licensed under the [MIT License](LICENSE).
