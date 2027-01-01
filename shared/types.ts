export type ChatColor = 'inherit' | 'mint' | 'amber' | 'rose' | 'sky' | 'violet';
export type Agent = {
  chatColor?: ChatColor;
  voiceEnabled?: boolean;
  spokenReplies?: boolean;
  avatarStyle?: 'enamel' | 'outline' | 'soft';
  avatarEyes?: number | null;
  effort?: 'default' | 'low' | 'medium' | 'high';
  pendingProvider?: string;
  pendingModel?: string;
  pendingEffort?: 'default' | 'low' | 'medium' | 'high';
  compactReplies?: boolean;
  replyFormat?: 'text' | 'json';
  id: string;
  name: string;
  title: string;
  description?: string;
  serviceTier?: string;
  instructions: string;
  provider: string;
  model: string;
  hue: number;
  shape: number;
  status: 'idle' | 'working' | 'error';
  pinned: boolean;
  hidden: boolean;
  unread: boolean;
  muted: boolean;
  notificationLevel?: 'inherit' | 'all' | 'needs-me' | 'none';
  contextWindow?: number;
  reviewAfterTurns?: boolean;
  autoRotateContext?: boolean;
  previewTasks?: boolean;
  busyMode: 'queue' | 'steer';
  createdAt: number;
  updatedAt: number;
  folder: string;
  order?: number;
};
export type AgentQuestion = {
  id: string;
  agentId: string;
  conversationId: string;
  deliveryId?: string;
  text: string;
  options: { label: string; hint: string }[];
  status: 'pending' | 'answered' | 'skipped';
  createdAt: number;
  resolvedAt?: number;
  answer?: string;
  answerDeliveryId?: string;
  /** Set on a permission prompt resolved by the owner: no continuation turn exists for it. */
  resolution?: 'permission';
};
/** Why a provider turn failed, for the reason line on screen. */
// AUD-04-038-B: model_not_found is HTTP 410.
export type ProviderErrorReason = 'rate_limited' | 'auth' | 'unavailable' | 'model_not_found' | 'other';

export type Message = {
  /** Set when the user edited this turn: the id of the edited turn that replaced it. */
  replacedBy?: string;
  /** The app stopped while this answer was streaming; it can continue from the text shown. */
  interrupted?: boolean;
  errorReason?: ProviderErrorReason;
  /** The model's reasoning text for this turn, shown in the Thinking section, never in the answer. */
  reasoning?: string;
  /** Provider display name and limit kind, for the plain limit sentence on screen. */
  errorProvider?: string;
  errorLimit?: 'rate' | 'usage';
  fromAgentId?: string;
  id: string;
  conversationId: string;
  agentId: string | null;
  role: 'user' | 'assistant' | 'system';
  text: string;
  status: 'complete' | 'streaming' | 'stopped' | 'error';
  createdAt: number;
  pinned: boolean;
  deletedAt?: number;
  reaction?: '' | 'like' | 'heart' | 'idea';
  replyTo?: string;
  deliveryId?: string;
  provider?: string;
  model?: string;
  attachments?: { name: string; size: number; content: string }[];
};
export type WorkStep = {
  id: string;
  sequence: number;
  tool: string;
  inputShape: unknown;
  outcome: 'running' | 'done' | 'error' | 'unknown';
  durationMs: number;
  startedAt: number;
};
export type ReportedUsage = {
  promptComplete?: boolean;
  completionComplete?: boolean;
  promptTokens?: number;
  completionTokens?: number;
  cost?: number;
  currency: 'USD';
  cachedInputTokens?: number;
  cacheCreationTokens?: number;
  cacheReadComplete?: boolean;
  cacheCreationComplete?: boolean;
};
export type Delivery = {
  /** The turn drives the browser and takes the exclusive browser-control lock in the drain (AUD-00-249-D). */
  browserControl?: boolean;
  /** Set on co-queued replies and continuations while their head's run is in progress (AUD-01-078). */
  claimedBy?: string;
  /** Set when the queued text is edited; the drain skips the item until this time (AUD-01-076). */
  editLockedUntil?: number;
  contextState?: 'compacting';
  /** A stream break left a partial answer that the user can resume. */
  resumable?: boolean;
  /** This run continues the partial answer already shown on the same message. */
  resumed?: boolean;
  /** The request id of the Retry that re-ran this plain turn; a repeated request with the same id is a no-op. */
  retryRequestId?: string;
  /** Set when the user edited this turn: the id of the edited turn that replaced it. */
  replacedBy?: string;
  continuationOf?: string;
  repliesPaused?: boolean;
  replyError?: string;
  resumedBy?: string;
  parentDeliveryId?: string;
  delegationPath?: string[];
  summaryFor?: string;
  summarySources?: string[];
  summaryRevision?: number;
  noTools?: boolean;
  rootTaskId?: string;
  channelRequestId?: string;
  packet?: string;
  packetPrepared?: boolean;
  contextMessageIds?: string[];
  quietPending?: boolean;
  quiet?: boolean;
  workSteps?: WorkStep[];
  preview?: { revision: string; fingerprint: string; status: 'pending' | 'approved'; task: string };
  routineId?: string;
  suppressNotification?: boolean;
  id: string;
  agentId: string;
  conversationId: string;
  clientMessageId: string;
  text: string;
  status: 'queued' | 'held' | 'running' | 'complete' | 'stopped' | 'error';
  queueOrder: number;
  createdAt: number;
  error?: string;
  usage?: ReportedUsage;
  steering?: string;
  steeredInto?: string;
  lane: 'main' | 'task' | 'channel' | 'messaging';
  sender?: string;
  provider?: string;
  model?: string;
};
export type Channel = {
  folder?: string;
  order?: number;
  id: string;
  name: string;
  purpose: string;
  agentIds: string[];
  leadId: string;
  archived: boolean;
  createdAt: number;
};
export type Thread = {
  rotationSource?: string;
  id: string;
  agentId: string;
  name: string;
  archived: boolean;
  createdAt: number;
};
export type Routine = {
  id: string;
  name: string;
  agentId: string;
  prompt: string;
  kind: 'once' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'cron';
  time: string;
  cron: string;
  timezone: string;
  nextRun: number;
  enabled: boolean;
  lastRun?: number;
  createdAt: number;
};
export type Memory = {
  relevant?: boolean;
  id: string;
  agentId: string;
  text: string;
  always: boolean;
  createdAt: number;
};
export type Skill = {
  /** Derived from the catalog installation ledger; not a client-writable provenance claim. */
  origin?: 'local' | 'catalog';
  id: string;
  name: string;
  description: string;
  content: string;
  agentIds: string[];
  enabled: boolean;
  revision: number;
};
export type ProviderModelDetail = {
  id: string;
  displayName?: string;
  contextWindow?: number;
  maxOutput?: number;
  reasoningEfforts?: string[];
  inputModalities?: ('text' | 'image' | 'audio' | 'video')[];
};
export type Provider = {
  modelDetails?: ProviderModelDetail[];
  disabledModels?: string[];
  limits?: { remaining: number; total: number; reportedAt: number; resetAt?: number };
  id: string;
  name: string;
  kind: 'demo' | 'openai' | 'cli';
  environmentManaged?: boolean;
  baseUrl: string;
  models: string[];
  enabled: boolean;
  hasKey: boolean;
  hasSignIn?: boolean;
  /** One long-lived process serves many turns. */
  persistent?: boolean;
};
export type WorkflowNode = {
  /** Host-generated origin shared by expanded loop passes, never accepted from graph input. */
  sourceKey?: string;
  id: string;
  kind:
    | 'trigger'
    | 'prompt'
    | 'agent'
    | 'model'
    | 'condition'
    | 'approval'
    | 'output'
    | 'note'
    | 'loop'
    | 'group'
    | 'asset'
    | 'image';
  body?: Graph;
  iterations?: number;
  name: string;
  x: number;
  y: number;
  text: string;
  agentId?: string;
  locked?: boolean;
  check?: string;
  outputMode?: 'result' | 'notification';
  outputTitle?: string;
  color?: ChatColor;
};
export type WorkflowEdge = {
  id: string;
  from: string;
  to: string;
  type: 'text' | 'image' | 'file';
  branch?: 'yes' | 'no';
};
export type Graph = { nodes: WorkflowNode[]; edges: WorkflowEdge[] };
export type Workflow = {
  folder?: string;
  id: string;
  name: string;
  revision: number;
  graph: Graph;
  paused: boolean;
  updatedAt: number;
};
export type WorkflowRun = {
  targetNodeId?: string;
  initialInput?: string;
  sourceGraphDigest?: string;
  id: string;
  workflowId: string;
  graph: Graph;
  status: 'running' | 'approval' | 'done' | 'failed' | 'stopped';
  steps: {
    nodeId: string;
    status: 'running' | 'done' | 'approval' | 'failed' | 'skipped' | 'stopped';
    output: string;
    input?: string;
    inputSignature?: string;
    cachedFrom?: string;
    deliveryId?: string;
    branch?: 'yes' | 'no';
  }[];
  createdAt: number;
  error?: string;
  requestId?: string;
};
export type VaultItem = {
  id: string;
  name: string;
  kind: 'login' | 'apiKey' | 'contact' | 'card';
  username: string;
  website: string;
  createdAt: number;
};
export type BrowserTab = {
  focused?: boolean;
  recording?: boolean;
  recordingStartedAt?: number;
  openerId?: string;
  ephemeral?: boolean;
  id: string;
  agentId: string;
  url: string;
  title: string;
  takeover: boolean;
};
export type Settings = {
  workspaceName: string;
  profileName: string;
  sendShortcut: 'enter' | 'mod-enter';
  showSteps: boolean;
  compactActions: boolean;
  analytics: boolean;
  readAloud: boolean;
  speechSpeed: string;
  notifications: boolean;
  preview: boolean;
  movingFaces: boolean;
  accent: string;
  bubbleStyle: string;
  [key: string]: unknown;
};
export type Snapshot = {
  questions?: AgentQuestion[];
  folders: { id: string; name: string; order: number }[];
  agents: Agent[];
  messages: Message[];
  deliveries: Delivery[];
  channels: Channel[];
  threads: Thread[];
  routines: Routine[];
  memories: Memory[];
  skills: Skill[];
  providers: Provider[];
  workflows: Workflow[];
  runs: WorkflowRun[];
  vault: VaultItem[];
  browserTabs: BrowserTab[];
  settings: Settings;
  demoSeeded: boolean;
  installations: { id: string; agentId: string }[];
};
