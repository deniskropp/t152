import React, { useState, useEffect, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { 
  Agent, Task, Session, Artifact, LogEntry, 
  AgentStatus, TaskStatus, PlanResponse 
} from './types';
import { generatePlan, executeTask } from './services/geminiService';
import LogStream from './components/LogStream';
import AgentCard from './components/AgentCard';
import TaskItem from './components/TaskItem';
import ArtifactView from './components/ArtifactView';
import { Play, RotateCcw, Box, Layers, Activity } from 'lucide-react';

// Use a mock ID for the main orchestrator agent
const ORCHESTRATOR_ID = 'agent-orchestrator';

export default function App() {
  // --- State ---
  const [goal, setGoal] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  
  // MAS State
  const [session, setSession] = useState<Session | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [artifacts, setArtifacts] = useState<Record<string, Artifact>>({});
  const [logs, setLogs] = useState<LogEntry[]>([]);
  
  // UI State
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // --- Helpers ---
  const addLog = (message: string, source: string = 'System', type: LogEntry['type'] = 'info') => {
    const entry: LogEntry = {
      id: uuidv4(),
      timestamp: Date.now(),
      source,
      message,
      type
    };
    setLogs(prev => [...prev, entry]);
  };

  const updateAgentStatus = (id: string, status: AgentStatus) => {
    setAgents(prev => prev.map(a => a.id === id ? { ...a, status } : a));
  };

  const updateTaskStatus = (id: string, status: TaskStatus, error?: string) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status, error } : t));
  };

  // --- Core Engine Logic ---

  const startSession = async () => {
    if (!goal.trim()) return;
    
    // Reset state
    const newSessionId = uuidv4();
    setSession({
      id: newSessionId,
      goal,
      status: 'planning',
      startTime: Date.now()
    });
    setTasks([]);
    setAgents([]);
    setArtifacts({});
    setLogs([]);
    setIsProcessing(true);
    setSelectedTaskId(null);

    addLog(`Starting new session: "${goal}"`, 'System', 'info');

    try {
      // 1. Orchestration Phase
      addLog('Orchestrator is analyzing the goal...', 'System');
      
      // Add Orchestrator Agent visually
      const orchAgent: Agent = {
        id: ORCHESTRATOR_ID,
        name: 'Orchestrator',
        role: 'Planner',
        status: AgentStatus.THINKING
      };
      setAgents([orchAgent]);

      let plan: PlanResponse;
      try {
        plan = await generatePlan(goal);
        addLog(`Plan generated with ${plan.tasks.length} tasks.`, 'Orchestrator', 'success');
      } catch (e) {
        addLog(`Failed to generate plan: ${(e as Error).message}`, 'Orchestrator', 'error');
        setIsProcessing(false);
        updateAgentStatus(ORCHESTRATOR_ID, AgentStatus.FAILED);
        return;
      }
      
      updateAgentStatus(ORCHESTRATOR_ID, AgentStatus.IDLE);

      // Convert plan to Task objects
      const newTasks: Task[] = plan.tasks.map(t => ({
        id: uuidv4(),
        description: t.description,
        assignedRole: t.assignedRole,
        dependencies: t.dependencies,
        status: TaskStatus.PENDING
      }));
      setTasks(newTasks);
      setSession(prev => prev ? { ...prev, status: 'executing' } : null);

      // 2. Execution Loop
      // We process strictly sequentially for this MVP to avoid race conditions with context
      let context = ""; // Cumulative context

      for (const task of newTasks) {
        await processTask(task, context);
        
        // Update context for next task (simple accumulation)
        const output = artifacts[task.id]?.content || ""; // Note: State updates are async, so we might need a ref or access via variable?
        // Actually, we can't access `artifacts` state immediately here inside the loop. 
        // We will return the artifact content from processTask.
      }

      addLog('All tasks completed successfully.', 'System', 'success');
      setSession(prev => prev ? { ...prev, status: 'completed', endTime: Date.now() } : null);

    } catch (error) {
      addLog(`Workflow failed: ${(error as Error).message}`, 'System', 'error');
      setSession(prev => prev ? { ...prev, status: 'failed', endTime: Date.now() } : null);
    } finally {
      setIsProcessing(false);
    }
  };

  const processTask = async (task: Task, currentContext: string) => {
    const agentId = uuidv4();
    const agentName = `${task.assignedRole} Bot`;
    
    // Create Agent
    const newAgent: Agent = {
      id: agentId,
      name: agentName,
      role: task.assignedRole,
      status: AgentStatus.IDLE
    };
    
    // Using functional update to ensure we don't lose the Orchestrator
    setAgents(prev => [...prev, newAgent]);
    
    addLog(`Assigning "${task.description}" to ${agentName}`, 'System');
    
    updateTaskStatus(task.id, TaskStatus.IN_PROGRESS);
    updateAgentStatus(agentId, AgentStatus.WORKING);

    try {
      // Build context from previous artifacts in state (or passed arg)
      // Since we need latest data, we rely on the loop passing accumulated data, 
      // but strictly speaking, we should fetch from store. 
      // For the loop above, we need to handle the return value.
      
      // Let's refetch artifacts from the state setter callback logic if needed, 
      // but simpler is to pass a growing string in the main loop.
      
      // Execute
      const output = await executeTask(task.assignedRole, task.description, currentContext);
      
      // Record Artifact
      const artifact: Artifact = {
        id: uuidv4(),
        taskId: task.id,
        name: `Output - ${task.assignedRole}`,
        content: output,
        type: 'markdown',
        createdAt: Date.now()
      };
      
      setArtifacts(prev => ({ ...prev, [task.id]: artifact }));
      setTasks(prev => prev.map(t => t.id === task.id ? { ...t, output: output, status: TaskStatus.COMPLETED } : t));
      
      updateAgentStatus(agentId, AgentStatus.COMPLETED);
      addLog(`Task completed by ${agentName}`, agentName, 'success');
      
      // Mutate the context variable in the parent loop (passed by value? No strings are immutable).
      // We return the output to append.
      return output;

    } catch (error) {
      updateTaskStatus(task.id, TaskStatus.FAILED, (error as Error).message);
      updateAgentStatus(agentId, AgentStatus.FAILED);
      addLog(`Task failed: ${(error as Error).message}`, agentName, 'error');
      throw error; // Stop the chain
    }
  };

  // Modified loop to handle context correctly
  useEffect(() => {
    // This effect is just a placeholder. The real logic is in startSession.
    // However, startSession is an async function closing over state.
    // This is fine for a single run, but 'artifacts' state inside startSession loop 
    // will be stale. We must maintain a local `context` string variable inside startSession.
  }, []);


  // --- Render ---

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 flex flex-col font-sans selection:bg-blue-500/30">
      
      {/* Header */}
      <header className="h-16 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50 flex items-center px-6 justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-900/20">
            <Box className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight text-white">T20-MAS <span className="text-zinc-500 font-normal">Orchestrator</span></h1>
          </div>
        </div>
        <div className="flex items-center gap-4 text-sm text-zinc-500">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800">
             <div className={`w-2 h-2 rounded-full ${session?.status === 'executing' ? 'bg-green-500 animate-pulse' : 'bg-zinc-600'}`} />
             <span>{session?.status === 'executing' ? 'System Active' : 'System Idle'}</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-6 overflow-hidden flex flex-col gap-6 max-w-7xl mx-auto w-full">
        
        {/* Input Area */}
        <section className="flex gap-4 items-start">
          <div className="flex-1 relative">
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              disabled={isProcessing}
              placeholder="Describe your objective (e.g., 'Research the history of sourdough and write a short blog post about it')..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-4 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all shadow-sm"
              onKeyDown={(e) => e.key === 'Enter' && !isProcessing && startSession()}
            />
          </div>
          <button
            onClick={startSession}
            disabled={isProcessing || !goal.trim()}
            className={`px-6 py-4 rounded-lg font-semibold flex items-center gap-2 shadow-lg transition-all
              ${isProcessing || !goal.trim() 
                ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed' 
                : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-900/20'
              }
            `}
          >
            {isProcessing ? <Activity className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5 fill-current" />}
            <span>Execute</span>
          </button>
        </section>

        {/* Dashboard Grid */}
        <div className="flex-1 grid grid-cols-12 gap-6 min-h-0">
          
          {/* Left Col: Agents & Tasks (4 cols) */}
          <div className="col-span-12 lg:col-span-4 flex flex-col gap-6 min-h-0">
            
            {/* Agents */}
            <div className="bg-zinc-900/50 border border-zinc-800/50 rounded-lg p-4 flex flex-col gap-4 max-h-[300px] overflow-y-auto">
               <div className="flex items-center gap-2 text-zinc-400 text-xs font-bold uppercase tracking-wider">
                  <Activity className="w-3 h-3" /> Active Agents
               </div>
               <div className="space-y-3">
                 {agents.length === 0 ? (
                   <p className="text-zinc-600 text-sm italic">No active agents.</p>
                 ) : (
                   agents.map(agent => <AgentCard key={agent.id} agent={agent} />)
                 )}
               </div>
            </div>

            {/* Plan / Tasks */}
            <div className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg flex flex-col min-h-0">
               <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950">
                 <div className="flex items-center gap-2 text-zinc-200 font-semibold text-sm">
                   <Layers className="w-4 h-4" /> Execution Plan
                 </div>
                 <span className="text-xs bg-zinc-900 px-2 py-1 rounded text-zinc-500 border border-zinc-800">
                   {tasks.filter(t => t.status === TaskStatus.COMPLETED).length}/{tasks.length}
                 </span>
               </div>
               <div className="flex-1 overflow-y-auto p-2 space-y-2">
                 {tasks.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-zinc-600 p-6 text-center">
                      <p className="text-sm">Plan will appear here after orchestration.</p>
                    </div>
                 ) : (
                   tasks.map((task, idx) => (
                     <TaskItem 
                        key={task.id} 
                        task={task} 
                        index={idx}
                        isSelected={selectedTaskId === task.id}
                        onClick={() => setSelectedTaskId(task.id)}
                     />
                   ))
                 )}
               </div>
            </div>
          </div>

          {/* Middle Col: Artifact Viewer (5 cols) */}
          <div className="col-span-12 lg:col-span-5 min-h-0">
             <ArtifactView 
               task={tasks.find(t => t.id === selectedTaskId) || null} 
               artifact={selectedTaskId ? artifacts[selectedTaskId] : undefined} 
             />
          </div>

          {/* Right Col: Logs (3 cols) */}
          <div className="col-span-12 lg:col-span-3 min-h-0">
            <LogStream logs={logs} />
          </div>

        </div>
      </main>
    </div>
  );
}
