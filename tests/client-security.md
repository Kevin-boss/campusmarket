# Client security regression

The React client displays listing and profile fields with JSX text interpolation only. It does not use `dangerouslySetInnerHTML`, `innerHTML`, or HTML sanitization as a substitute for authorization. If comments or rich text are added, add a Vitest/React Testing Library test that renders `<img src=x onerror=alert(1)>` as visible text and asserts that no `img` element is created, mirroring the handout's Chapter 8 example.
