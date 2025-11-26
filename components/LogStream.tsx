import React, { useEffect, useRef } from 'react';
import { LogEntry } from '../types';
import { Terminal, Info, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';

interface LogStreamProps {
  logs: LogEntry[];
}

const LogStream: React.FC<LogStreamProps> = ({ logs }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const getIcon = (type: LogEntry['type']) => {
    switch (type) {
      case 'success': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'error': return <XCircle className="w-4 h-4 text-red-500" />;
      case 'warning': return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      default: return <Info className="w-4 h-4 text-blue-500" />;
    }
  };

  return (
    <div className="flex flex-col h-full bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden shadow-sm">
      <div className="flex items-center gap-2 px-4 py-3 bg-zinc-950 border-b border-zinc-800">
        <Terminal className="w-4 h-4 text-zinc-400" />
        <h3 className="text-sm font-semibold text-zinc-200">System Logs</h3>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-xs">
        {logs.length === 0 && (
          <div className="text-zinc-600 text-center italic mt-10">System ready. Waiting for input...</div>
        )}
        {logs.map((log) => (
          <div key={log.id} className="flex gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="mt-0.5 shrink-0 opacity-80">{getIcon(log.type)}</div>
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <span className={`font-bold ${log.source === 'Orchestrator' ? 'text-purple-400' : 'text-zinc-300'}`}>
                  {log.source}
                </span>
                <span className="text-zinc-600 text-[10px]">
                  {new Date(log.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <p className="text-zinc-400 leading-relaxed whitespace-pre-wrap">{log.message}</p>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
};

export default LogStream;
