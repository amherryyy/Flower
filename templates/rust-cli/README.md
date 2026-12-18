# {{projectName}}

A small CLI starter using stable Rust and Cargo. The template requires Rust 1.85 or newer and uses the Rust 2024 edition.

## Local development

Install stable Rust with [rustup](https://rust-lang.org/tools/install/), including rustfmt and Clippy. Then run:

```sh
cargo fetch --locked
cargo run --locked
cargo test --locked
cargo fmt --all -- --check
cargo clippy --locked --all-targets -- -D warnings
cargo build --locked
```

The CLI prints `Hello from Flower`. Flower's declared tests, type check, lint, and build commands are available through `flower verify`.
