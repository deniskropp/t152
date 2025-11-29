import React, { useEffect, useRef } from 'react';
import { CliCommand } from '../types';

interface TerminalProps {
  history: CliCommand[];
}

const Terminal: React.FC<TerminalProps> = ({ history }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  return (
    <div className="flex-1 overflow-y-auto p-4 font-mono text-sm space-y-4">
      <div className="text-stone-500 mb-6">
        T20-MAS CLI [Version 1.0.0]<br/>
        (c) 2025 T20 Conceptual Systems. All rights reserved.<br/>
        <br/>
        Type 'help' for available commands.
      </div>
      
      {history.map((cmd) => (
        <div key={cmd.id} className="space-y-2">
          {/* Command Input Echo */}
          <div className="flex items-start gap-2 text-stone-300">
            <span className="text-emerald-500 font-bold">➜</span>
            <span className="opacity-90">{cmd.input}</span>
          </div>
          
          {/* Command Output */}
          <div className="pl-6 text-stone-400">
            {cmd.output}
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
};

export default Terminal;
