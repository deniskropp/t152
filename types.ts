export enum AgentStatus {
  IDLE = 'IDLE',
  THINKING = 'THINKING',
  WORKING = 'WORKING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum TaskStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export interface Agent {
  id: string;
  name: string;
  role: string;
  status: AgentStatus;
  currentTask?: string; // Task ID
}

export interface Task {
  id: string;
  description: string;
  assignedRole: string;
  status: TaskStatus;
  output?: string;
  dependencies?: string[];
  error?: string;
}

export interface Artifact {
  id: string;
  taskId: string;
  name: string;
  content: string;
  type: 'text' | 'code' | 'markdown' | 'json';
  createdAt: number;
}

export interface Session {
  id: string;
  goal: string;
  status: 'planning' | 'executing' | 'completed' | 'failed';
  startTime: number;
  endTime?: number;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  source: 'System' | 'Orchestrator' | string; // Agent Name
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

export interface PlanResponse {
  tasks: {
    description: string;
    assignedRole: string;
    dependencies: string[];
  }[];
}