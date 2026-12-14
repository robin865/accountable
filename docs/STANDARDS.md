Follow these coding guidelines:

- Be thoughtful and careful about naming things so that is easy to read and self explanatory
- Don't comment out unused code; delete it
- Favor short functions and methods with one purpose
- Make code readable so that only very short comments are needed, and mostly comment the why
- Clean abstractions with clear separations of concerns; but don't abstract before its needed
- Avoid brittle tests that are tied to implementation specific details
- Don't jump to mocking things in tests; prefer testing proper logic without mocks if possible
- Prefer tests that match actual user scenarios over artificial ones that just get line coverage