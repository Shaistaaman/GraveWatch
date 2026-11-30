# Requirements Document

## Introduction

GraveWatch checks a repository's Kiro specs against its code. Spec-driven teams
slowly drift: requirements nobody built, code nobody asked for, and tests that
verify nothing. GraveWatch finds that drift and reports it as a graveyard.

Vocabulary:

- **Ghost requirement**: an acceptance criterion with no code behind it.
- **Unburied requirement**: an acceptance criterion with code but no test.
- **Alive requirement**: an acceptance criterion with both code and a test.
- **Zombie code**: an exported symbol that no acceptance criterion explains.
- **Restless test**: a test that no acceptance criterion explains.
- **Lying task**: a task marked done whose requirements have no code.
- **Haunting score**: 0 (peaceful) to 100 (haunted).

## Requirements

### Requirement 1

**User Story:** As a developer using spec-driven development, I want GraveWatch to read my Kiro specs, so that every requirement and task can be checked.

#### Acceptance Criteria

1. WHEN a repository contains `.kiro/specs` folders THEN the system SHALL parse each `requirements.md` into requirements and numbered acceptance criteria with ids such as `1.2`.
2. WHEN a `tasks.md` file exists in a spec folder THEN the system SHALL parse each task, its checkbox status, and the requirement ids it references.
3. IF a spec folder has no `requirements.md` THEN the system SHALL skip that spec and report a warning.

### Requirement 2

**User Story:** As a developer, I want GraveWatch to read my source and test files, so that it knows what the code actually does.

#### Acceptance Criteria

1. WHEN scanning a repository THEN the system SHALL discover source files and test files while ignoring dependency, build, report and hidden folders.
2. WHEN a source file is found THEN the system SHALL extract its exported symbols, including functions, classes and constants.
3. WHEN a test file is found THEN the system SHALL extract its test titles.

### Requirement 3

**User Story:** As a developer, I want requirements linked to code and tests, so that I can trust the verdicts.

#### Acceptance Criteria

1. WHEN a code symbol or test carries an explicit requirement tag THEN the system SHALL link it to that criterion with full confidence.
2. WHEN no tag exists THEN the system SHALL link by keyword overlap and attach a confidence score to every link.
3. THE system SHALL count a link only when its confidence meets the match threshold.
4. WHEN a task names a file that exists in the repository THEN the system SHALL treat that file as code evidence for the requirements the task references.

### Requirement 4

**User Story:** As a developer, I want each requirement and code item classified, so that I can see where the project is haunted.

#### Acceptance Criteria

1. WHEN a criterion has no code link THEN the system SHALL classify it as a ghost requirement.
2. WHEN a criterion has a code link but no test link THEN the system SHALL classify it as an unburied requirement.
3. WHEN a task is marked done and its referenced requirements have no code link THEN the system SHALL flag it as a lying task.
4. WHEN an exported symbol links to no criterion THEN the system SHALL classify it as zombie code.
5. WHEN a test links to no criterion THEN the system SHALL classify it as a restless test.
6. THE system SHALL compute a haunting score from 0 to 100 for each spec and for the whole repository.

### Requirement 5

**User Story:** As a developer, I want readable reports, so that I can act on the findings or share them.

#### Acceptance Criteria

1. WHEN a scan completes THEN the system SHALL print a text summary of the haunting score and the findings.
2. WHERE the `--json` option is given THEN the system SHALL write the full report as JSON.
3. WHERE the `--html` option is given THEN the system SHALL write a graveyard page that shows each requirement as a tombstone.
4. WHERE the `--fail-above` option is given THEN the system SHALL exit with a non-zero code when the haunting score exceeds that value.

### Requirement 6

**User Story:** As a Kiro user, I want Kiro to query GraveWatch itself, so that the agent can fix drift without me copying reports.

#### Acceptance Criteria

1. THE system SHALL expose an MCP tool that lists ghost requirements.
2. THE system SHALL expose an MCP tool that lists zombie code.
3. THE system SHALL expose an MCP tool that returns the status of one requirement by id.
4. THE system SHALL expose an MCP tool that returns the haunting summary.

### Requirement 7

**User Story:** As a developer with private code, I want GraveWatch to stay local and read-only, so that scanning is safe.

#### Acceptance Criteria

1. THE system SHALL only read repository files and SHALL write only to report paths the user names.
2. THE command line tool and the MCP server SHALL NOT make network requests.

### Requirement 8

**User Story:** As a judge or developer, I want to paste a GitHub repository URL into a web page and see the drift, so that I can try GraveWatch without installing anything.

#### Acceptance Criteria

1. WHEN a user enters a GitHub repository URL THEN the system SHALL fetch that repository's specs and code and show the drift report on the page.
2. THE web app SHALL run the scan in the browser and SHALL NOT send repository contents to any server of its own.
3. IF the repository has no `.kiro/specs` folder, cannot be found, or the GitHub rate limit is reached THEN the system SHALL explain the problem and what to do next.
4. WHERE the user provides a GitHub token THEN the system SHALL use it only for requests to GitHub and SHALL NOT store it.
5. WHEN a repository is larger than the fetch limits THEN the system SHALL scan the files that fit and tell the user what was skipped.
6. WHEN a user clicks the sample button THEN the system SHALL scan a built-in haunted project without contacting GitHub.
