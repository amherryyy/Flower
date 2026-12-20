export const FLOWER_VERSION = "0.2.0-preview.0";

export type DiagnosticSeverity = "error" | "warning";

export interface Diagnostic {
  code: string;
  path: string;
  message: string;
  severity: DiagnosticSeverity;
}

export interface ValidationResult {
  valid: boolean;
  diagnostics: Diagnostic[];
}

export type AdoptionPackageManager = "npm" | "pnpm" | "yarn" | "bun";

export interface AdoptionPackageManagerInspection {
  state: "detected" | "missing" | "ambiguous";
  selected?: AdoptionPackageManager;
  evidence: Array<{ id: AdoptionPackageManager; paths: string[] }>;
  declared?: string;
}

export interface AdoptionGitInspection {
  present: boolean;
  repositoryRoot?: "project" | "ancestor";
  branch?: string;
  head?: string;
  detached?: boolean;
  dirty?: boolean;
}

export interface AdoptionInspectionResult {
  schemaVersion: 1;
  command: "adopt-inspect";
  projectRoot: string;
  state: "ready" | "blocked";
  alreadyManaged: boolean;
  stack: {
    languages: string[];
    runtimes: string[];
    web: string[];
    databases: string[];
  };
  packageManager: AdoptionPackageManagerInspection;
  databasePaths: string[];
  ci: {
    providers: string[];
    files: string[];
  };
  agentInstructions: string[];
  git: AdoptionGitInspection;
  diagnostics: Diagnostic[];
}

export interface AdoptionPlanOptions {
  projectId: string;
  projectName: string;
  flowerVersion: string;
  modules?: readonly string[];
  adapters?: readonly ("codex" | "claude" | "github-actions")[];
  excludedPaths?: readonly string[];
  moduleCatalog?: readonly VerifiedModulePackage[];
  adapterBundle?: AgentAdapterBundle;
}

export interface AdoptionModuleComposition {
  requested: string[];
  resolved: string[];
  packages: Array<{ id: string; version: string; digest: string }>;
  files: ModuleAddPlanFile[];
}

export interface AdoptionAdapterComposition {
  bundleDigest: string;
  statePath: string;
  stateDigest: string;
  artifacts: Array<{
    adapter: AgentAdapterId;
    path: string;
    generatorVersion: string;
    inputDigest: string;
    outputDigest: string;
  }>;
}

export interface AdoptionStack {
  language: string;
  runtime: string;
  web?: string;
  database?: string;
  packageManager?: AdoptionPackageManager;
}

export interface AdoptionPathClassification {
  path: string;
  owner: "project";
  policy: "never-overwrite";
  digest: string;
  bytes: number;
}

export interface AdoptionPlanConflict {
  path: string;
  reason: "existing-agent-instructions" | "existing-ci-workflow" | "symbolic-link";
  message: string;
}

export interface AdoptionPlan {
  schemaVersion: 1;
  planId: string;
  digest: string;
  command: "adopt";
  state: "apply" | "blocked";
  projectRoot: string;
  project: { id: string; name: string };
  flowerVersion: string;
  packageManager?: AdoptionPackageManager;
  stack: AdoptionStack;
  modules: string[];
  adapters: ("codex" | "claude" | "github-actions")[];
  moduleComposition?: AdoptionModuleComposition;
  adapterComposition?: AdoptionAdapterComposition;
  classifications: AdoptionPathClassification[];
  excludedLocalRoots: string[];
  excludedPaths?: string[];
  metadata: Array<{ path: string; digest: string }>;
  conflicts: AdoptionPlanConflict[];
  preconditions: {
    inspectionDigest: string;
    projectStateDigest: string;
  };
}

export interface AdoptionApplicationHooks {
  afterWrite?(path: string, index: number): Promise<void> | void;
  afterComposition?(kind: "modules" | "adapters"): Promise<void> | void;
  writeJournal?(projectRoot: string, entry: JournalEntry): Promise<string>;
}

export interface AdoptionApplicationOptions {
  projectSchema: object;
  ownershipSchema: object;
  moduleCatalog?: readonly VerifiedModulePackage[];
  adapterBundle?: AgentAdapterBundle;
  adapterStateSchema?: object;
  hooks?: AdoptionApplicationHooks;
}

export interface AdoptionResult {
  status: "completed" | "unchanged";
  planId: string;
  projectRoot: string;
  changedPaths: string[];
  journalPath?: string;
}

export interface SecurityBaseline {
  $schema?: string;
  schemaVersion: 1;
  secretScan: {
    maxFileBytes: number;
    exclude: string[];
  };
  dependencies: {
    requireLockfile: boolean;
    forbidUnpinnedTags: boolean;
    forbidRemoteSources: boolean;
    requireIntegrity: boolean;
    allowedLicenses: string[];
    unknownLicense: "allow" | "error";
    auditLevel: "low" | "moderate" | "high" | "critical";
  };
  ci: {
    enabled: boolean;
    include: string[];
    requireActionCommitPins: boolean;
    requireReadOnlyContents: boolean;
    dependencyAuditCommand: string;
  };
  headers: {
    enabled: boolean;
    file: string;
    required: Array<{ name: string; value?: string }>;
    forbiddenContentSecurityPolicyTokens: string[];
  };
  uploads: {
    enabled: boolean;
    policyPath: string;
  };
  logging: {
    enabled: boolean;
    include: string[];
    forbidConsole: boolean;
    forbiddenKeys: string[];
    redactedKeys: string[];
    allowedKeys: string[];
    maxAttributeDepth: number;
    maxEventBytes: number;
  };
}

export interface SecurityCheckResult {
  secure: boolean;
  diagnostics: Diagnostic[];
  summary: {
    filesScanned: number;
    packageManifestsScanned: number;
    lockfilePackagesChecked: number;
    workflowFilesChecked: number;
    headersChecked: number;
    uploadPolicyChecked: boolean;
    loggingFilesChecked: number;
    vulnerabilityDatabase: "not-configured";
  };
}

export type ProjectMode = "framework" | "project" | "module";

export interface ProjectManifest {
  $schema?: string;
  schemaVersion: number;
  mode: ProjectMode;
  project: {
    id: string;
    name: string;
    description?: string;
    domain?: string;
  };
  flower: {
    version: string;
    channel: "stable" | "preview" | "development";
  };
  stack: {
    language: string;
    runtime: string;
    web?: string;
    database?: string;
    packageManager?: string;
  };
  modules?: Record<string, string>;
  capabilities?: Record<string, boolean>;
  quality?: {
    minimumCoverage?: number;
    requireArchitectureCheck?: boolean;
    requireSecurityCheck?: boolean;
  };
  adapters?: Record<string, boolean>;
}

export type OwnershipKind =
  | "framework"
  | "generated"
  | "project"
  | "protected"
  | "local";

export type OwnershipPolicy =
  | "package-managed"
  | "replace-if-unmodified"
  | "never-overwrite"
  | "migration-engine-only"
  | "never-commit";

export interface OwnershipRule {
  pattern: string;
  owner: OwnershipKind;
  policy: OwnershipPolicy;
}

export interface OwnershipManifest {
  version: number;
  rules: OwnershipRule[];
}

export interface PathClassification {
  path: string;
  matches: OwnershipRule[];
  rule?: OwnershipRule;
  conflict: boolean;
}

export interface ManifestMigrationStep {
  from: number;
  to: number;
  description: string;
}

export interface ManifestMigrationResult {
  fromVersion: number;
  toVersion: number;
  changed: boolean;
  document: Record<string, unknown>;
  steps: ManifestMigrationStep[];
}

export type ManifestDocumentKind = "project" | "lock" | "ownership" | "module";

export interface VersionedManifestMigrationDefinition {
  id: string;
  manifest: ManifestDocumentKind;
  fromVersion: number;
  toVersion: number;
  digest: string;
  migrate(document: Record<string, unknown>): Record<string, unknown>;
}

export interface VersionedManifestMigrationPlanStep {
  id: string;
  fromVersion: number;
  toVersion: number;
  digest: string;
}

export interface VersionedManifestMigrationPlan {
  schemaVersion: 1;
  planId: string;
  digest: string;
  command: "manifest-migrate";
  state: "apply" | "unchanged";
  manifest: ManifestDocumentKind;
  fromVersion: number;
  toVersion: number;
  sourceDigest: string;
  steps: VersionedManifestMigrationPlanStep[];
}

export interface ModuleUpdateMigrationDefinition {
  id: string;
  moduleId: string;
  fromVersion: string;
  toVersion: string;
  digest: string;
  migrate(document: Record<string, unknown>): Record<string, unknown>;
}

export interface ModuleUpdateMigrationPlanStep {
  id: string;
  fromVersion: string;
  toVersion: string;
  digest: string;
}

export interface ModuleUpdateMigrationPlan {
  schemaVersion: 1;
  planId: string;
  digest: string;
  command: "module-update-migrate";
  state: "apply" | "unchanged";
  moduleId: string;
  fromVersion: string;
  toVersion: string;
  sourceDigest: string;
  steps: ModuleUpdateMigrationPlanStep[];
}

export interface MetadataMigrationApplicationResult {
  changed: boolean;
  document: Record<string, unknown>;
  applied: string[];
}

export interface JournalEntry {
  id: string;
  timestamp: string;
  command: string;
  flowerVersion: string;
  status: "started" | "completed" | "failed" | "partial";
  planId?: string;
  changedPaths?: string[];
  result?: Record<string, unknown>;
  errorCode?: string;
}

export type PackageManagerId = "npm";

export interface TemplateFile {
  source: string;
  target: string;
  digest: string;
  render?: boolean;
}

export interface TemplateManifest {
  $schema?: string;
  schemaVersion: 1;
  id: string;
  version: string;
  description: string;
  stack: {
    language: string;
    runtime: string;
    web: string;
    database: string;
    packageManager?: string;
  };
  files: TemplateFile[];
  verificationScripts: string[];
  installCommand?: TemplateCommand;
  verificationCommands?: Partial<Record<"tests" | "typecheck" | "lint" | "build", TemplateCommand>>;
}

export interface TemplateCommand {
  executable: string;
  args: string[];
}

export interface VerifiedTemplate {
  root: string;
  manifest: TemplateManifest;
  digest: string;
}

export interface InitOptions {
  target: string;
  projectId: string;
  projectName: string;
  templateId: string;
  packageManager: string;
  install: boolean;
  initializeGit: boolean;
}

export interface InitPlanAction {
  kind: "reserve-directory" | "write-file" | "install-dependencies" | "initialize-git" | "run-script" | "run-command" | "write-journal";
  path?: string;
  command?: string;
}

export interface InitPlan {
  schemaVersion: 1;
  planId: string;
  digest: string;
  command: "init";
  state: "create" | "unchanged";
  target: string;
  project: { id: string; name: string };
  template: { id: string; version: string; digest: string };
  packageManager: string;
  install: boolean;
  initializeGit: boolean;
  actions: InitPlanAction[];
}

export interface CommandInvocation {
  executable: string;
  args: string[];
  cwd: string;
}

export interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export type CommandRunner = (invocation: CommandInvocation) => Promise<CommandResult>;

export interface InitResult {
  status: "completed" | "unchanged";
  planId: string;
  target: string;
  changedPaths: string[];
  journalPath?: string;
}

export interface ModuleManifest {
  $schema?: string;
  schemaVersion: 1;
  id: string;
  version: string;
  compatibleFlower: string;
  dependsOn: Record<string, string>;
  conflictsWith: string[];
  provides: string[];
  configurationSchema: string;
  migrations: string[];
  generatedPaths: string[];
  requiredChecks: string[];
}

export interface ModulePlanAction {
  kind: "install" | "retain";
  moduleId: string;
  version: string;
}

export interface ModuleResolutionPlan {
  valid: boolean;
  requested: string[];
  resolved: string[];
  actions: ModulePlanAction[];
  diagnostics: Diagnostic[];
}

export type FlowerReleaseChannel = "stable" | "preview" | "development";

export interface FlowerRelease {
  version: string;
  channel: FlowerReleaseChannel;
}

export interface VersionModuleCompatibility {
  moduleId: string;
  moduleVersion: string;
  compatibleFlower?: string;
  compatible: boolean;
  reason?: "package-not-found" | "flower-version-unsupported";
}

export interface VersionCandidateEvaluation {
  version: string;
  channel: FlowerReleaseChannel;
  compatible: boolean;
  modules: VersionModuleCompatibility[];
}

export interface VersionResolutionInput {
  currentVersion: string;
  channel: FlowerReleaseChannel;
  releases: readonly FlowerRelease[];
  installedModules?: Readonly<Record<string, string>>;
  moduleCatalog?: readonly ModuleManifest[];
  requestedVersion?: string;
}

export interface VersionResolution {
  valid: boolean;
  state: "update" | "unchanged" | "blocked";
  currentVersion: string;
  targetVersion?: string;
  channel: FlowerReleaseChannel;
  candidates: VersionCandidateEvaluation[];
  diagnostics: Diagnostic[];
}

export interface ReleaseMigrationOperation {
  op: "set" | "remove";
  path: string[];
  value?: unknown;
}

export interface ReleaseMigrationDocument {
  schemaVersion: 1;
  operations: ReleaseMigrationOperation[];
}

export interface ReleaseManifestMigrationArtifact {
  id: string;
  manifest: ManifestDocumentKind;
  fromVersion: number;
  toVersion: number;
  source: string;
  digest: string;
}

export interface ReleaseModuleMigrationArtifact {
  id: string;
  moduleId: string;
  fromVersion: string;
  toVersion: string;
  documentPath: string;
  source: string;
  digest: string;
}

export interface ReleaseGeneratedFileArtifact {
  path: string;
  kind: "create" | "replace" | "merge" | "remove";
  baseSource?: string;
  baseDigest?: string;
  targetSource?: string;
  targetDigest?: string;
}

export interface ReleaseDatabaseMigrationArtifact extends UpdateDatabaseMigration {
  source: string;
}

export interface ReleasePackageManifest {
  $schema?: string;
  schemaVersion: 1;
  sourceVersion: string;
  targetVersion: string;
  channel: FlowerReleaseChannel;
  manifestMigrations: ReleaseManifestMigrationArtifact[];
  moduleMigrations: ReleaseModuleMigrationArtifact[];
  generatedFiles: ReleaseGeneratedFileArtifact[];
  dependencyChanges: UpdateDependencyChange[];
  databaseMigrations: ReleaseDatabaseMigrationArtifact[];
  requiredApprovals: UpdateRequirement[];
  verificationCommands: UpdateVerificationCommand[];
  rollbackLimitations: UpdateRequirement[];
}

export interface VerifiedReleasePackage {
  root: string;
  manifestPath: string;
  manifestDigest: string;
  digest: string;
  manifest: ReleasePackageManifest;
  manifestMigrations: VersionedManifestMigrationDefinition[];
  moduleMigrations: ModuleUpdateMigrationDefinition[];
  moduleDocuments: UpdateApplicationModuleDocument[];
  generatedSources: UpdateApplicationGeneratedSource[];
}

export interface UpdateDependencyChange {
  name: string;
  kind: "add" | "update" | "remove";
  fromVersion?: string;
  toVersion?: string;
}

export interface UpdateManifestMigration {
  id: string;
  manifest: "project" | "lock" | "ownership";
  fromVersion: number;
  toVersion: number;
}

export interface UpdateModuleMigration {
  id: string;
  moduleId: string;
  fromVersion: string;
  toVersion: string;
  digest: string;
}

export interface UpdateGeneratedFileChange {
  path: string;
  kind: "create" | "replace" | "merge" | "remove";
  baseDigest?: string;
  currentDigest?: string;
  targetDigest?: string;
}

export type GeneratedTextMergeStatus =
  | "unchanged"
  | "replace"
  | "preserve"
  | "converged"
  | "merge"
  | "conflict";

export interface GeneratedTextMergeConflict {
  baseStart: number;
  baseEnd: number;
  base: string;
  current: string;
  target: string;
}

export interface GeneratedTextMergeResult {
  status: GeneratedTextMergeStatus;
  baseDigest: string;
  currentDigest: string;
  targetDigest: string;
  outputDigest?: string;
  content?: string;
  conflicts: GeneratedTextMergeConflict[];
}

export interface UpdateDatabaseMigration {
  id: string;
  moduleId: string;
  moduleVersion: string;
  digest: string;
  destructive: "none" | "review" | "destructive";
}

export interface UpdateOwnershipConflict {
  path: string;
  owner: OwnershipKind;
  policy: OwnershipPolicy;
  reason: string;
}

export interface UpdateRequirement {
  id: string;
  description: string;
}

export interface UpdateVerificationCommand {
  id: string;
  command: string;
}

export interface UpdatePlanPreconditions {
  projectManifestDigest: string;
  lockDigest: string;
  ownershipDigest: string;
  generatedStateDigest?: string;
  releasePackageDigest?: string;
}

export interface UpdatePlanInput {
  resolution: VersionResolution;
  preconditions: UpdatePlanPreconditions;
  dependencyChanges?: readonly UpdateDependencyChange[];
  manifestMigrations?: readonly UpdateManifestMigration[];
  moduleMigrations?: readonly UpdateModuleMigration[];
  generatedFiles?: readonly UpdateGeneratedFileChange[];
  databaseMigrations?: readonly UpdateDatabaseMigration[];
  ownershipConflicts?: readonly UpdateOwnershipConflict[];
  requiredApprovals?: readonly UpdateRequirement[];
  verificationCommands?: readonly UpdateVerificationCommand[];
  rollbackLimitations?: readonly UpdateRequirement[];
}

export interface UpdatePlan {
  schemaVersion: 1;
  planId: string;
  digest: string;
  command: "update";
  state: "apply" | "unchanged" | "blocked";
  currentVersion: string;
  targetVersion: string;
  channel: FlowerReleaseChannel;
  moduleCompatibility: VersionModuleCompatibility[];
  dependencyChanges: UpdateDependencyChange[];
  manifestMigrations: UpdateManifestMigration[];
  moduleMigrations: UpdateModuleMigration[];
  generatedFiles: UpdateGeneratedFileChange[];
  databaseMigrations: UpdateDatabaseMigration[];
  ownershipConflicts: UpdateOwnershipConflict[];
  requiredApprovals: UpdateRequirement[];
  verificationCommands: UpdateVerificationCommand[];
  rollbackLimitations: UpdateRequirement[];
  preconditions: UpdatePlanPreconditions;
}

export interface UpdateApplicationModuleDocument {
  moduleId: string;
  path: string;
}

export interface UpdateApplicationGeneratedSource {
  path: string;
  base?: string;
  target?: string;
}

export interface UpdateApplicationHooks {
  afterMutation?(path: string, index: number): void | Promise<void>;
  writeJournal?(projectRoot: string, entry: JournalEntry): Promise<string>;
}

export interface UpdateApplicationOptions {
  projectRoot: string;
  manifestMigrations: readonly VersionedManifestMigrationDefinition[];
  moduleMigrations: readonly ModuleUpdateMigrationDefinition[];
  moduleDocuments?: readonly UpdateApplicationModuleDocument[];
  generatedSources?: readonly UpdateApplicationGeneratedSource[];
  approvals?: readonly string[];
  generatedStatePath?: string;
  releasePackageDigest?: string;
  runVerification?(command: UpdateVerificationCommand, projectRoot: string): Promise<void>;
  hooks?: UpdateApplicationHooks;
}

export interface UpdateApplicationResult {
  status: "completed" | "unchanged";
  planId: string;
  projectRoot: string;
  changedPaths: string[];
  journalPath?: string;
}

export type AgentSkillAdapter = "codex" | "claude";

export interface AgentSkillManifestFile {
  path: string;
  bytes: number;
  digest: string;
}

export interface AgentSkillManifest {
  $schema?: string;
  schemaVersion: 1;
  id: string;
  version: string;
  purpose: string;
  entrypoint: string;
  compatibleFlower: {
    minimum: string;
    maximumExclusive?: string;
  };
  adapters: AgentSkillAdapter[];
  capabilities: {
    reads: string[];
    writes: string[];
    network: boolean;
    externalEffects: string[];
    approvals: string[];
  };
  provenance: {
    kind: "first-party" | "third-party";
    source: string;
    revision: string;
    author: string;
    license: string;
  };
  files: AgentSkillManifestFile[];
}

export interface VerifiedAgentSkillFile extends AgentSkillManifestFile {
  sourcePath: string;
}

export interface VerifiedAgentSkillPackage {
  root: string;
  manifestPath: string;
  manifestDigest: string;
  manifest: AgentSkillManifest;
  files: VerifiedAgentSkillFile[];
  digest: string;
}

export interface VerifiedModuleArtifact {
  path: string;
  sourcePath: string;
  sourceDigest: string;
}

export interface MigrationVerificationQuery {
  id: string;
  sql: string;
  expected: boolean | string | number | null;
}

export interface MigrationDescriptor {
  $schema?: string;
  schemaVersion: 1;
  id: string;
  provider: "postgresql";
  transaction: "required";
  destructive: "none" | "review" | "destructive";
  dependsOn: string[];
  verificationQueries: MigrationVerificationQuery[];
  rollbackGuidance: string;
  rls: {
    tables: string[];
    mode: "not-applicable" | "deny-by-default" | "policies-required";
  };
}

export interface VerifiedModuleMigration {
  id: string;
  sourcePath: string;
  sourceDigest: string;
  descriptorPath: string;
  descriptorDigest: string;
  descriptor: MigrationDescriptor;
}

export interface VerifiedModulePackage {
  root: string;
  manifestPath: string;
  manifestDigest: string;
  configurationPath: string;
  configurationDigest: string;
  manifest: ModuleManifest;
  digest: string;
  artifacts: VerifiedModuleArtifact[];
  migrations: VerifiedModuleMigration[];
}

export interface AppliedMigration {
  id: string;
  moduleId: string;
  moduleVersion: string;
  sourceDigest: string;
}

export interface MigrationPlanAction {
  ordinal: number;
  id: string;
  moduleId: string;
  moduleVersion: string;
  sourceDigest: string;
  descriptorDigest: string;
  destructive: MigrationDescriptor["destructive"];
  verificationQueries: string[];
}

export interface MigrationPlan {
  schemaVersion: 1;
  planId: string;
  digest: string;
  command: "migrate";
  state: "apply" | "unchanged";
  requestedModules: string[];
  resolvedModules: string[];
  applied: AppliedMigration[];
  actions: MigrationPlanAction[];
}

export interface ModuleAddPlanFile {
  moduleId: string;
  path: string;
  sourceDigest: string;
  outputDigest: string;
}

export interface ModuleAddPlan {
  schemaVersion: 1;
  planId: string;
  digest: string;
  command: "add";
  state: "apply" | "unchanged";
  projectRoot: string;
  requested: string[];
  resolved: string[];
  packages: Array<{ id: string; version: string; digest: string }>;
  modules: Array<{ id: string; version: string; digest: string }>;
  files: ModuleAddPlanFile[];
  preconditions: {
    projectManifestDigest: string;
    lockDigest: string;
    ownershipDigest: string;
  };
}

export interface ModuleAddResult {
  status: "completed" | "unchanged";
  planId: string;
  projectRoot: string;
  installedModules: string[];
  changedPaths: string[];
  journalPath?: string;
}

export type ModuleDisposition = "remove" | "eject";

export interface ModuleDispositionPlanFile {
  path: string;
  currentDigest: string;
  managedDigest: string;
}

export interface ModuleDispositionPlan {
  schemaVersion: 1;
  planId: string;
  digest: string;
  command: ModuleDisposition;
  state: "apply" | "unchanged";
  projectRoot: string;
  module: { id: string; version: string; digest: string };
  packages: Array<{ id: string; version: string; digest: string }>;
  files: ModuleDispositionPlanFile[];
  preconditions: {
    projectManifestDigest: string;
    lockDigest: string;
    ownershipDigest: string;
  };
}

export interface ModuleDispositionResult {
  status: "completed" | "unchanged";
  planId: string;
  projectRoot: string;
  moduleId: string;
  command: ModuleDisposition;
  changedPaths: string[];
  journalPath?: string;
}

export type WorkflowInputType = "string" | "number" | "boolean";

export interface WorkflowInputDefinition {
  id: string;
  type: WorkflowInputType;
  required: boolean;
}

export interface WorkflowStepDefinition {
  id: string;
  action: string;
  reads: string[];
  writes: string[];
  externalEffects: string[];
  ownership?: {
    allow: OwnershipKind[];
  };
  checks?: string[];
}

export interface WorkflowDefinition {
  $schema?: string;
  schemaVersion: 1;
  id: string;
  version: number;
  description: string;
  inputs: WorkflowInputDefinition[];
  steps: WorkflowStepDefinition[];
}

export interface WorkflowPlan {
  schemaVersion: 1;
  planId: string;
  digest: string;
  command: "workflow";
  workflow: {
    id: string;
    version: number;
    digest: string;
  };
  inputDigest: string;
  steps: WorkflowStepDefinition[];
}

export interface PersistedWorkflowPlan {
  schemaVersion: 1;
  plan: WorkflowPlan;
  workflow: WorkflowDefinition;
}

export type WorkflowStepStatus = "pending" | "completed" | "failed" | "awaiting-approval";

export interface WorkflowRunJournal {
  schemaVersion: 1;
  revision: number;
  runId: string;
  planId: string;
  planDigest: string;
  workflowId: string;
  status: "running" | "awaiting-approval" | "completed" | "failed";
  nextStepIndex: number;
  steps: Array<{
    id: string;
    action: string;
    status: WorkflowStepStatus;
  }>;
  approvals?: WorkflowApprovalEvidence[];
  errorCode?: string;
}

/** A reference to an owner approval that must be revalidated by a trusted source. */
export interface WorkflowApprovalEvidence {
  provider: "github";
  repository: string;
  issueNumber: number;
  commentId: number;
  approverLogin: string;
  approverId: number;
  planId: string;
  planDigest: string;
  stepId: string;
}

export interface WorkflowStepReport {
  writes: string[];
  externalEffects: string[];
}

export interface WorkflowActionContext {
  inputs: Readonly<Record<string, string | number | boolean>>;
  step: Readonly<WorkflowStepDefinition>;
  completedSteps: readonly string[];
}

export type WorkflowActionHandler = (
  context: WorkflowActionContext
) => Promise<WorkflowStepReport>;

export interface WorkflowJournalStore {
  load(planId: string): Promise<WorkflowRunJournal | undefined>;
  save(journal: WorkflowRunJournal): Promise<void>;
  loadPlan?(planId: string): Promise<PersistedWorkflowPlan | undefined>;
  savePlan?(artifact: PersistedWorkflowPlan): Promise<void>;
}

export interface WorkflowRunOptions {
  approvalEvidence?: readonly WorkflowApprovalEvidence[];
  verifyApproval?: (evidence: WorkflowApprovalEvidence) => Promise<boolean>;
  ownership?: OwnershipManifest;
  /** Resume a persisted workflow only when it is paused at an approval step; no original input values are replayed. */
  resumeAtApproval?: boolean;
}

export type AgentAdapterId = "codex" | "claude" | "github-actions";

export interface AgentAdapterInput {
  project: ProjectManifest;
  ownership: OwnershipManifest;
  workflows: WorkflowDefinition[];
  architecturePolicyPaths: string[];
  decisionPaths: string[];
  notesPath: string;
}

export interface AgentAdapterArtifact {
  adapter: AgentAdapterId;
  path: string;
  generatorVersion: string;
  inputDigest: string;
  outputDigest: string;
  content: string;
  missingCapabilities: string[];
}

export interface AgentAdapterState {
  $schema?: string;
  schemaVersion: 1;
  generatorVersion: string;
  artifacts: Array<{
    adapter: AgentAdapterId;
    path: string;
    inputDigest: string;
    outputDigest: string;
  }>;
}

export interface AgentAdapterBundle {
  artifacts: AgentAdapterArtifact[];
  state: AgentAdapterState;
  statePath: ".flower/generated/agent-adapters.json";
  stateContent: string;
  stateDigest: string;
}

export interface AgentAdapterMaterializationAction {
  kind: "create" | "replace" | "remove";
  path: string;
  beforeDigest?: string;
  afterDigest?: string;
}

export interface AgentAdapterMaterializationPlan {
  schemaVersion: 1;
  planId: string;
  digest: string;
  command: "adapter-materialize";
  state: "apply" | "unchanged";
  projectRoot: string;
  bundleDigest: string;
  actions: AgentAdapterMaterializationAction[];
}

export interface AgentAdapterMaterializationResult {
  status: "completed" | "unchanged";
  planId: string;
  projectRoot: string;
  changedPaths: string[];
  journalPath?: string;
}

export interface AgentAdapterMaterializationHooks {
  afterAction?: (action: Readonly<AgentAdapterMaterializationAction>, index: number) => Promise<void> | void;
}
