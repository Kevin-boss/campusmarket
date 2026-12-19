## Security checklist

- [ ] Every new endpoint has authentication and object-level authorization, with a negative test.
- [ ] Input is validated server-side; only parsed/validated data is used.
- [ ] No raw SQL, shell execution, unsafe deserialization, or user-controlled redirect was added.
- [ ] Output is encoded for its context; no `dangerouslySetInnerHTML` or equivalent was added.
- [ ] No secrets or unnecessary personal data are in code, logs, fixtures, or screenshots.
- [ ] New dependency is justified, locked, audited, and installed without scripts in CI.
- [ ] Error responses remain generic and include a request ID, not stack traces.
- [ ] Documentation, OpenAPI, security matrix, and release checklist were updated.
