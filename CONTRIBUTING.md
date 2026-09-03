# Contributing

## Build

```bash
npm install
anchor build
```

`anchor build` requires the Solana and Anchor CLI versions listed in the
README's Prerequisites section. A version mismatch with the pinned
`anchor-lang 0.27.0` dependency is the most common build failure.

Format and lint the Rust program before opening a PR:

```bash
cargo fmt --manifest-path programs/swap/Cargo.toml
cargo clippy --manifest-path programs/swap/Cargo.toml --all-targets
```

Format and lint the TypeScript client and tests:

```bash
npm run lint:fix
```

## Test

```bash
solana-test-validator --reset
```

In a second terminal:

```bash
anchor test --skip-local-validator
```

Add or update tests in `tests/` for any change to instruction behavior,
account validation, or error handling. Use runtime-generated keypairs
(`anchor.web3.Keypair.generate()`) and local-validator airdrops, as the
existing tests do — never commit a keypair or private key.

## Pull requests

- Keep PRs scoped to one change. Explain the "why" in the description, not
  just the "what".
- Include or update tests for any change under `programs/swap/src/`.
- Make sure `cargo fmt --check`, `cargo clippy`, and `anchor test` all pass
  locally before requesting review.
- Note any change to an account's seeds, space, or constraints explicitly —
  these are breaking changes for anything already deployed against this
  program's ID.
