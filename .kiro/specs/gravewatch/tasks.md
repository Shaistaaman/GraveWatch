# Implementation Plan

- [x] 1. Read Kiro specs
  - [x] 1.1 Parse requirements.md into criteria with ids
    - _Requirements: 1.1_
  - [x] 1.2 Parse tasks.md into tasks with status and requirement references
    - _Requirements: 1.2_
  - [x] 1.3 Skip specs without requirements.md and warn
    - _Requirements: 1.3_

- [x] 2. Read code and tests
  - [x] 2.1 Walk the repo and ignore dependency, build and hidden folders
    - _Requirements: 2.1_
  - [x] 2.2 Extract exported symbols
    - _Requirements: 2.2_
  - [x] 2.3 Extract test titles
    - _Requirements: 2.3_

- [x] 3. Link requirements to code
  - [x] 3.1 Honor explicit requirement tags
    - _Requirements: 3.1_
  - [x] 3.2 Link by weighted keyword overlap with a confidence score
    - _Requirements: 3.2, 3.3_
  - [x] 3.3 Treat files named by tasks as code evidence
    - _Requirements: 3.4_

- [x] 4. Classify and score
  - [x] 4.1 Classify criteria as ghost, unburied or alive
    - _Requirements: 4.1, 4.2_
  - [x] 4.2 Find lying tasks, zombie code and restless tests
    - _Requirements: 4.3, 4.4, 4.5_
  - [x] 4.3 Compute the haunting score per spec and for the repository
    - _Requirements: 4.6_

- [x] 5. Report
  - [x] 5.1 Print the text summary
    - _Requirements: 5.1_
  - [x] 5.2 Write the JSON report
    - _Requirements: 5.2_
  - [x] 5.3 Write the graveyard HTML page
    - _Requirements: 5.3_
  - [x] 5.4 Support the fail-above exit code
    - _Requirements: 5.4_

- [x] 6. MCP server
  - [x] 6.1 Tool to list ghost requirements
    - _Requirements: 6.1_
  - [x] 6.2 Tool to list zombie code
    - _Requirements: 6.2_
  - [x] 6.3 Tool to get one requirement's status
    - _Requirements: 6.3_
  - [x] 6.4 Tool to get the haunting summary
    - _Requirements: 6.4_

- [x] 7. Stay local and read-only
  - _Requirements: 7.1, 7.2_

- [x] 8. Demo project with deliberate drift (examples/haunted-shop)

- [x] 9. Web app: scan a GitHub repository from the browser
  - [x] 9.1 Make the engine work on an in-memory map of files
    - _Requirements: 8.2_
  - [x] 9.2 Fetch specs and code from GitHub with limits
    - _Requirements: 8.1, 8.4, 8.5_
  - [x] 9.3 Explain errors: no specs, not found, rate limit
    - _Requirements: 8.3_
  - [x] 9.4 Page with URL input, token field, sample button and sandboxed report
    - _Requirements: 8.1, 8.6_

- [ ] 10. Record the 3-minute demo video and submit
