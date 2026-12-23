# 🤝 Contributing to UCA

## 🛠️ Local setup

Fork and clone the repository, then create a branch from `main`. Install Node.js 20 or later and run `npm ci`.

## 🐛 Report an issue

Use [GitHub Issues](https://github.com/informigados/universal-command-api/issues) for bugs and feature requests. Include the UCA version, operating system, Node.js version, command or request, expected result, and actual result. For a suspected vulnerability, follow the [security policy](SECURITY.md).

## 🧪 Before opening a pull request

- Run `npm run check`.
- Describe the change and how you verified it. For desktop launch changes, list the platforms where you confirmed the app opened.
- Preserve the CLI and HTTP response formats when adding aliases or improving launch behavior. Add regression coverage for new phrases and error cases.
- Keep executable names and arguments in the app catalog. User input should only select a registered app.
