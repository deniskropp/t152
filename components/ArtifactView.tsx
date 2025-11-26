import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Task, Artifact, TaskStatus } from '../types';
import { FileText, Download, Copy, Check } from 'lucide-react';

interface ArtifactViewProps {
  task: Task | null;
  artifact: Artifact | undefined;
}

const ArtifactView: React.FC<ArtifactViewProps> = ({ task, artifact }) => {
  const [copied, setCopied] = React.useState(false);

  if (!task) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-zinc-500 p-8 text-center border border-dashed border-zinc-800 rounded-lg bg-zinc-900/30">
        <FileText className="w-12 h-12 mb-4 opacity-20" />
        <p>Select a task to view its details and generated artifacts.</p>
      </div>
    );
  }

  const handleCopy = () => {
    if (artifact?.content) {
      navigator.clipboard.writeText(artifact.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="h-full flex flex-col bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-950">
        <div>
          <h3 className="font-semibold text-zinc-200 text-sm">Task Artifact</h3>
          <p className="text-xs text-zinc-500 truncate max-w-[300px]">{task.description}</p>
        </div>
        
        {artifact && (
          <div className="flex gap-2">
            <button 
              onClick={handleCopy}
              className="p-2 hover:bg-zinc-800 rounded text-zinc-400 hover:text-white transition-colors"
              title="Copy Content"
            >
              {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-zinc-950/50">
        {task.status === TaskStatus.PENDING || task.status === TaskStatus.IN_PROGRESS ? (
          <div className="flex flex-col items-center justify-center h-full text-zinc-500 animate-pulse">
            <div className="w-2 h-2 bg-zinc-600 rounded-full mb-2 animate-bounce"></div>
            <p className="text-sm">Waiting for output...</p>
          </div>
        ) : task.error ? (
           <div className="text-red-400 p-4 border border-red-900/50 bg-red-900/10 rounded-lg text-sm">
             <strong className="block mb-1">Error executing task:</strong>
             {task.error}
           </div>
        ) : artifact ? (
          <article className="prose prose-invert prose-sm max-w-none prose-headings:text-zinc-200 prose-p:text-zinc-400 prose-strong:text-zinc-300 prose-code:text-blue-300 prose-pre:bg-zinc-900 prose-pre:border prose-pre:border-zinc-800">
            <ReactMarkdown>{artifact.content}</ReactMarkdown>
          </article>
        ) : (
          <div className="text-center text-zinc-500 mt-10">No artifact generated.</div>
        )}
      </div>
    </div>
  );
};

export default ArtifactView;
