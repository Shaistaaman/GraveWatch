export interface Criterion {
  /** Dotted id such as "1.2" (requirement number, criterion number). */
  id: string;
  requirementId: string;
  requirementTitle: string;
  text: string;
}

export interface Task {
  id: string;
  title: string;
  done: boolean;
  requirementRefs: string[];
}

export interface Spec {
  name: string;
  dir: string;
  criteria: Criterion[];
  tasks: Task[];
}

export interface CodeSymbol {
  name: string;
  kind: "function" | "class" | "const" | "type" | "other";
  file: string;
  line: number;
  /** False for private helpers. They count as evidence but never as zombie code. */
  exported: boolean;
  /** Words from the symbol name, nearby comment and file path. */
  tokens: string[];
  /** Requirement ids from explicit tags such as `@req 1.2`. */
  tags: string[];
}

export interface TestCase {
  title: string;
  file: string;
  line: number;
  tokens: string[];
  tags: string[];
}

export interface Link {
  /** "symbol" or "test" */
  type: "symbol" | "test";
  name: string;
  file: string;
  line: number;
  confidence: number;
  tagged: boolean;
}

export type CriterionStatus = "alive" | "ghost" | "unburied";

export interface CriterionResult {
  criterion: Criterion;
  status: CriterionStatus;
  codeLinks: Link[];
  testLinks: Link[];
}

export interface LyingTask {
  task: Task;
  specName: string;
  ghostCriteria: string[];
}

export interface SpecResult {
  spec: Spec;
  criteria: CriterionResult[];
  lyingTasks: LyingTask[];
  hauntingScore: number;
}

export interface ZombieSymbol {
  symbol: CodeSymbol;
  bestGuess?: { criterionId: string; confidence: number };
}

export interface RestlessTest {
  test: TestCase;
}

export interface Report {
  root: string;
  generatedAt: string;
  threshold: number;
  hauntingScore: number;
  totals: {
    criteria: number;
    alive: number;
    ghost: number;
    unburied: number;
    zombies: number;
    restlessTests: number;
    lyingTasks: number;
  };
  specs: SpecResult[];
  zombies: ZombieSymbol[];
  restlessTests: RestlessTest[];
  warnings: string[];
}

export interface ScanOptions {
  root: string;
  specsDir?: string;
  threshold?: number;
  ignore?: string[];
}
