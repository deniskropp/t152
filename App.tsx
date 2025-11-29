import React, { useState, useEffect, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { 
  VfsNode, CliCommand, CliState, AgentRole, Plan, FileType
} from './types';
import { INITIAL_VFS } from './constants';
import { generatePlan, executeAgentTask } from './services/geminiService';
import Terminal from './components/LogStream';
import FileViewer from './components/ArtifactView';
import { Folder, FileText, ChevronRight, ChevronDown, TerminalSquare, Loader2 } from 'lucide-react';

// --- Helper Functions for VFS ---

const findNode = (root: VfsNode, path: string): VfsNode | null => {
  if (path === '/' || path === '') return root;
  const parts = path.split('/').filter(Boolean);
  let current = root;
  for (const part of parts) {
    if (current.type !== 'directory' || !current.children || !current.children[part]) {
      return null;
    }
    current = current.children[part];
  }
  return current;
};

const insertNode = (root: VfsNode, path: string, node: VfsNode): VfsNode => {
  // Deep clone to avoid mutation issues in React state
  const newRoot = JSON.parse(JSON.stringify(root)); 
  const parts = path.split('/').filter(Boolean);
  const parentPath = parts.slice(0, -1);
  const nodeName = parts[parts.length - 1];
  
  // Find parent
  let current = newRoot;
  for (const part of parentPath) {
    if (!current.children) current.children = {}; // Should depend on logic, but for now ensure object
    if (!current.children[part]) {
      // Create intermediate directories if missing (mkdir -p)
      current.children[part] = {
        id: uuidv4(),
        name: part,
        type: 'directory',
        createdAt: Date.now(),
        children: {}
      };
    }
    current = current.children[part];
  }

  if (current.type === 'directory') {
    if (!current.children) current.children = {};
    current.children[nodeName] = node;
    node.parentId = current.id;
  }
  
  return newRoot;
};

// --- Components ---

const VfsTreeItem: React.FC<{ 
  node: VfsNode; 
  path: string; 
  level: number;
  onSelect: (node: VfsNode, path: string) => void;
}> = ({ node, path, level, onSelect }) => {
  const [isOpen, setIsOpen] = useState(level < 2); // Auto open root and home

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(node, path);
    if (node.type === 'directory') setIsOpen(!isOpen);
  };

  return (
    <div className="select-none">
      <div 
        className={`flex items-center gap-1 py-1 px-2 hover:bg-stone-800/50 cursor-pointer text-sm rounded ${level === 0 ? 'hidden' : ''}`}
        style={{ paddingLeft: `${level * 12}px` }}
        onClick={handleClick}
      >
        <span className="opacity-50">
          {node.type === 'directory' ? (
             isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />
          ) : <span className="w-3" />}
        </span>
        {node.type === 'directory' ? (
          <Folder className={`w-3.5 h-3.5 ${isOpen ? 'text-amber-500' : 'text-stone-500'}`} />
        ) : (
          <FileText className="w-3.5 h-3.5 text-stone-400" />
        )}
        <span className={`${node.type === 'directory' ? 'text-stone-300' : 'text-stone-400'}`}>
          {node.name}
        </span>
      </div>
      
      {node.type === 'directory' && isOpen && node.children && (
        <div>
          {Object.values(node.children).map((child: VfsNode) => (
            <VfsTreeItem 
              key={child.id} 
              node={child} 
              path={`${path === '/' ? '' : path}/${child.name}`} 
              level={level + 1} 
              onSelect={onSelect} 
            />
          ))}
        </div>
      )}
    </div>
  );
};


export default function App() {
  // State
  const [vfs, setVfs] = useState<VfsNode>(() => {
    const saved = localStorage.getItem('t20mas_vfs');
    return saved ? JSON.parse(saved) : INITIAL_VFS;
  });
  
  const [cliState, setCliState] = useState<CliState>({
    cwd: '/home/user',
    history: [],
    isProcessing: false,
  });

  const [inputVal, setInputVal] = useState('');
  const [selectedFile, setSelectedFile] = useState<{node: VfsNode, path: string} | null>(null);
  
  const inputRef = useRef<HTMLInputElement>(null);

  // Persistence
  useEffect(() => {
    localStorage.setItem('t20mas_vfs', JSON.stringify(vfs));
  }, [vfs]);

  // Focus input on click anywhere in terminal
  const focusInput = () => inputRef.current?.focus();

  // --- Logic ---

  const addHistory = (input: string, output: React.ReactNode) => {
    setCliState(prev => ({
      ...prev,
      history: [...prev.history, { id: uuidv4(), input, output, timestamp: Date.now() }]
    }));
  };

  const handleRun = async (goal: string) => {
    setCliState(prev => ({ ...prev, isProcessing: true }));
    const sessionId = uuidv4().slice(0, 8);
    const sessionPath = `/sessions/${sessionId}`;
    
    // 1. Create Session Dir
    let newVfs = insertNode(vfs, sessionPath, {
      id: uuidv4(),
      name: sessionId,
      type: 'directory',
      createdAt: Date.now(),
      children: {}
    });
    setVfs(newVfs); // Update state to show dir

    addHistory(`run "${goal}"`, <span className="text-yellow-500">Initializing session {sessionId}...</span>);

    try {
      // 2. Orchestrate
      addHistory('', <span className="text-stone-500">M2 (Orchestrator) is thinking...</span>);
      const plan = await generatePlan(goal);
      
      // Save Plan
      const planNode: VfsNode = {
        id: uuidv4(),
        name: 'plan.json',
        type: 'file',
        createdAt: Date.now(),
        content: JSON.stringify(plan, null, 2)
      };
      newVfs = insertNode(newVfs, `${sessionPath}/plan.json`, planNode);
      setVfs(newVfs);
      
      addHistory('', (
        <div className="text-emerald-500">
          Plan created with {plan.tasks.length} tasks.<br/>
          Run 'cat {sessionPath}/plan.json' to view details.
        </div>
      ));

      // 3. Execute Tasks
      // Create Artifacts Dir
      newVfs = insertNode(newVfs, `${sessionPath}/artifacts`, {
        id: uuidv4(),
        name: 'artifacts',
        type: 'directory',
        createdAt: Date.now(),
        children: {}
      });
      setVfs(newVfs);

      let context = `Goal: ${plan.goal}\nReasoning: ${plan.reasoning}`;

      for (const task of plan.tasks) {
        setCliState(prev => ({ ...prev, activeAgent: task.role as AgentRole }));
        addHistory('', <span className="text-blue-400">>> {task.role} executing: {task.description}...</span>);
        
        const output = await executeAgentTask(task.role as AgentRole, task.description, context);
        
        // Save Artifact
        const filename = `${task.role}_${task.id.slice(0,4)}.md`;
        const fileNode: VfsNode = {
          id: uuidv4(),
          name: filename,
          type: 'file',
          createdAt: Date.now(),
          content: output
        };
        
        newVfs = insertNode(newVfs, `${sessionPath}/artifacts/${filename}`, fileNode);
        setVfs(newVfs);
        
        context += `\n\n--- Output from ${task.role} ---\n${output}`;
        addHistory('', <span className="text-stone-400">Artifact saved: {sessionPath}/artifacts/{filename}</span>);
      }

      addHistory('', <span className="text-emerald-500 font-bold">Workflow Completed Successfully.</span>);

    } catch (e) {
      addHistory('', <span className="text-red-500">Error: {(e as Error).message}</span>);
    } finally {
      setCliState(prev => ({ ...prev, isProcessing: false, activeAgent: undefined }));
    }
  };

  const executeCommand = async (cmdStr: string) => {
    const trimmed = cmdStr.trim();
    if (!trimmed) return;

    const parts = trimmed.match(/(?:[^\s"]+|"[^"]*")+/g) || [];
    const cmd = parts[0];
    const args = parts.slice(1).map(a => a.replace(/"/g, ''));

    switch (cmd) {
      case 'help':
        addHistory(trimmed, (
          <div className="grid grid-cols-[100px_1fr] gap-2">
            <span>run</span> <span>Start a workflow: run "your goal"</span>
            <span>ls</span> <span>List files in current directory</span>
            <span>cd</span> <span>Change directory</span>
            <span>cat</span> <span>View file content</span>
            <span>clear</span> <span>Clear terminal history</span>
            <span>reset</span> <span>Factory reset VFS</span>
          </div>
        ));
        break;

      case 'clear':
        setCliState(prev => ({ ...prev, history: [] }));
        break;

      case 'reset':
        setVfs(INITIAL_VFS);
        localStorage.removeItem('t20mas_vfs');
        addHistory(trimmed, 'System reset to initial state.');
        break;

      case 'ls': {
        const node = findNode(vfs, cliState.cwd);
        if (!node || !node.children) {
          addHistory(trimmed, <span className="text-red-400">Error: Invalid directory</span>);
        } else {
          const items = Object.values(node.children).map((c: VfsNode) => 
            <span key={c.id} className={c.type === 'directory' ? 'text-amber-500 mr-4' : 'text-stone-300 mr-4'}>
              {c.name}{c.type === 'directory' ? '/' : ''}
            </span>
          );
          addHistory(trimmed, <div className="flex flex-wrap">{items}</div>);
        }
        break;
      }

      case 'cd': {
        const target = args[0] || '/';
        let newPath = target.startsWith('/') ? target : `${cliState.cwd === '/' ? '' : cliState.cwd}/${target}`;
        // Normalize .. (simple version)
        if (target === '..') {
          const parts = cliState.cwd.split('/').filter(Boolean);
          parts.pop();
          newPath = '/' + parts.join('/');
        }
        
        const node = findNode(vfs, newPath);
        if (node && node.type === 'directory') {
          setCliState(prev => ({ ...prev, cwd: newPath }));
          addHistory(trimmed, '');
        } else {
          addHistory(trimmed, <span className="text-red-400">cd: no such directory: {target}</span>);
        }
        break;
      }
      
      case 'cat': {
        const target = args[0];
        if (!target) {
            addHistory(trimmed, <span className="text-red-400">Usage: cat &lt;filename&gt;</span>);
            break;
        }
        const fullPath = target.startsWith('/') ? target : `${cliState.cwd === '/' ? '' : cliState.cwd}/${target}`;
        const node = findNode(vfs, fullPath);
        if (node && node.type === 'file') {
             // Side effect: open in viewer
             setSelectedFile({ node, path: fullPath });
             addHistory(trimmed, <span className="text-stone-500">(Opened in File Viewer)</span>);
        } else {
            addHistory(trimmed, <span className="text-red-400">cat: {target}: No such file</span>);
        }
        break;
      }

      case 'run':
        if (args.length === 0) {
          addHistory(trimmed, <span className="text-red-400">Usage: run "your goal here"</span>);
        } else {
          await handleRun(args[0]);
        }
        break;

      default:
        addHistory(trimmed, <span className="text-red-400">Command not found: {cmd}</span>);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !cliState.isProcessing) {
      executeCommand(inputVal);
      setInputVal('');
    }
  };

  return (
    <div className="h-screen w-screen bg-[#1c1917] flex overflow-hidden text-stone-300 font-sans selection:bg-emerald-500/30">
      
      {/* Sidebar / VFS Explorer */}
      <aside className="w-64 border-r border-stone-800 flex flex-col bg-[#1c1917]">
        <div className="h-12 flex items-center px-4 border-b border-stone-800 bg-stone-900/50">
          <TerminalSquare className="w-5 h-5 text-emerald-500 mr-2" />
          <span className="font-bold text-stone-200 tracking-tight">T20-MAS</span>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          <div className="text-xs font-bold text-stone-500 px-2 py-2 uppercase tracking-wider">Explorer</div>
          <VfsTreeItem 
            node={vfs} 
            path="/" 
            level={0} 
            onSelect={(node, path) => setSelectedFile({node, path})} 
          />
        </div>
        {/* Active Agent Status */}
        {cliState.activeAgent && (
           <div className="p-4 border-t border-stone-800 bg-stone-900/30">
              <div className="text-xs text-stone-500 mb-1">Active Agent</div>
              <div className="flex items-center gap-2 text-emerald-400 text-sm font-mono animate-pulse">
                <Loader2 className="w-4 h-4 animate-spin" />
                {cliState.activeAgent}
              </div>
           </div>
        )}
      </aside>

      {/* Main Area */}
      <main className="flex-1 flex flex-col min-w-0">
        
        {/* Top Split: File Viewer (Optional, simplified split) */}
        {/* We will do a vertical split: Top is Terminal, Bottom (or side) is Viewer. 
            Actually, Side-by-side main content is better. 
            Left: Terminal. Right: File Viewer.
        */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* Terminal */}
          <section className="flex-1 flex flex-col border-r border-stone-800 bg-[#1c1917]" onClick={focusInput}>
            <Terminal history={cliState.history} />
            
            {/* Input Line */}
            <div className="p-4 bg-stone-900/20 border-t border-stone-800 flex items-center gap-2">
              <span className="text-emerald-500 font-bold font-mono">➜</span>
              <span className="text-stone-400 font-mono text-sm">{cliState.cwd}</span>
              <input 
                ref={inputRef}
                type="text" 
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={cliState.isProcessing}
                className="flex-1 bg-transparent border-none outline-none font-mono text-sm text-stone-200 placeholder-stone-600"
                placeholder={cliState.isProcessing ? "Processing..." : "Type command..."}
                autoFocus
              />
            </div>
          </section>

          {/* File Preview */}
          <section className="w-1/2 min-w-[300px] bg-stone-950 flex flex-col">
            <FileViewer node={selectedFile?.node || null} path={selectedFile?.path || ''} />
          </section>

        </div>
      </main>

    </div>
  );
}