import React from 'react';

export enum AgentRole {
  ORCHESTRATOR = 'M2',
  CODE_INVESTIGATOR = 'Codein',
  TAS_EXTRACTOR = 'TASe',
  TAS_PURIFIER = 'puTASe',
  AI_TUTOR = 'AI Tutor',
  PROMPT_ENGINEER = 'Lyra',
  DESIGNER = 'Aurora',
  ENGINEER = 'Kodax',
}

export enum AgentStatus {
  WORKING = 'WORKING',
  THINKING = 'THINKING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  IDLE = 'IDLE'
}

export interface Agent {
  name: string;
  role: AgentRole;
  status: AgentStatus;
}

export type FileType = 'file' | 'directory';

export interface VfsNode {
  id: string;
  name: string;
  type: FileType;
  content?: string; // Only for files
  children?: Record<string, VfsNode>; // Only for directories
  parentId?: string;
  createdAt: number;
}

export interface CliCommand {
  id: string;
  input: string;
  output: React.ReactNode; // Can be text or a component
  timestamp: number;
}

export interface CliState {
  cwd: string; // Current working directory path
  history: CliCommand[];
  isProcessing: boolean;
  activeAgent?: AgentRole;
}

export enum TaskStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed'
}

// Plan Types (Pydantic-like mapping)
export interface Task {
  id: string;
  description: string;
  role: AgentRole;
  assignedRole?: string; // Added to support TaskItem usage
  dependencies: string[];
  status: TaskStatus;
  output?: string;
}

export interface Plan {
  goal: string;
  tasks: Task[];
  reasoning: string;
}

export interface Session {
  id: string;
  goal: string;
  startTime: number;
  endTime?: number;
  status: 'active' | 'completed' | 'failed';
}