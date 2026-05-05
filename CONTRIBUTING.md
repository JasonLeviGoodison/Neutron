# Contributing

Thanks for considering a contribution. This project is an Electron desktop app
that drives the OS through an LLM agent loop, native Swift/.NET helpers, and
local vector storage. The goal is a small, auditable codebase you can fork and
ship.

## Before you start

Please open an issue (or comment on an existing one) before opening a PR for
anything beyond a small fix. Coordinating early avoids duplicate work.

## Development setup

Prerequisites:

- **Node.js 18+** (install via `nvm`/`fnm`/`asdf`)
- **macOS**: Xcode Command Line Tools (`xcode-select --install`) and
  `brew install libomp` (used by `faiss-node`).
- **Windows**: Visual Studio Build Tools with C++ workload, plus the .NET SDK
  for the `ForegroundAppInfo` helper.
- A C/C++ toolchain — `node-gyp` builds `robotjs`, `better-sqlite3`, and
  `faiss-node` from source.

Clone, install, run:

```sh
git clone https://github.com/JasonLeviGoodison/neutron
cd neutron
cp example.env.json env.json   # then add your provider keys
npm install
npm start
```

The first `npm install` pulls native modules; expect 1-3 minutes. If it fails,
check that your toolchain matches the prerequisites above.

## Permissions (macOS)

The app needs Accessibility and Screen Recording. Grant them in
**System Settings → Privacy & Security**. The first run guides you through
this. To wipe granted permissions during testing:

```sh
npm run reset:permissions     # tccutil reset for the bundle id
npm run reset:data            # delete onboarding/tokens/internal-settings
```

## Project layout

```
src/                Electron renderer + shared TS code
  agent.ts          agent loop (tool calls, screenshots, streaming)
  ai/llm.ts         LLM provider bridge (Anthropic + OpenAI)
  components/       React UI
  contexts/         React contexts (auth/permissions/screen/keyboard/...)
  computer.ts       macos-computer.ts and windows-computer.ts implement this
node-src/           Electron main-process code (IPC, windows, services)
subprocess/         Swift (mac) and C# (win) helpers spawned by the main proc
shared/             types shared across renderer + main
__tests__/          jest tests
```

## Coding conventions

- TypeScript strict-ish: keep `noImplicitAny` honest.
- React function components, hooks for state.
- Don't add dependencies for trivial helpers.
- Prefer editing existing files over adding new ones.
- No comments unless the *why* is non-obvious.
- Conventional Commits for commit messages (`feat:`, `fix:`, `refactor:`, etc.).
  This drives `standard-version` and the changelog.

## Pull requests

- One concern per PR. If your change touches both the chat path and the build
  config, split it.
- Include a short summary, a test plan, and screenshots/clips for UI changes.
- Run `npm run lint` and `npm test` before requesting review.
- Don't bump the version in `package.json` — that's done by `npm run release`.

## Reporting bugs

Open a GitHub issue with:

- macOS or Windows version
- Node version (`node -v`) and how you installed it
- Steps to reproduce
- Logs from `~/Library/Logs/Neutron AI/` (macOS) or
  `%APPDATA%\Neutron AI\logs\` (Windows)

## Reporting security issues

Don't open a public issue for security bugs. See [SECURITY.md](./SECURITY.md).

## License

By contributing, you agree that your contributions will be licensed under the
[MIT License](./LICENSE).
