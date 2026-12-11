# {{projectName}}

Python 3.12–3.14 FastAPI starter created with Flower.

## Local development

Install [uv](https://docs.astral.sh/uv/getting-started/installation/) and Python 3.12, 3.13, or 3.14. Then run:

```sh
uv sync --no-managed-python
uv run --no-managed-python uvicorn app.main:app --reload
```

The health endpoint is available at `http://127.0.0.1:8000/health`. Interactive API documentation is at `/docs`.

Project checks include a pytest health-route test, mypy, Ruff, and a wheel build. They are declared in `.flower/verification.json` and run with Flower's `verify` command.
