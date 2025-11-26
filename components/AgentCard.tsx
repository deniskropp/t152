import React from 'react';
import { Agent, AgentStatus } from '../types';
import { Bot, Cpu, Loader2, Check, X } from 'lucide-react';

interface AgentCardProps {
  agent: Agent;
}

const AgentCard: React.FC<AgentCardProps> = ({ agent }) => {
  const getStatusColor = (status: AgentStatus) => {
    switch (status) {
      case AgentStatus.WORKING: return 'border-blue-500/50 bg-blue-500/10 text-blue-200';
      case AgentStatus.THINKING: return 'border-purple-500/50 bg-purple-500/10 text-purple-200';
      case AgentStatus.COMPLETED: return 'border-green-500/50 bg-green-500/10 text-green-200';
      case AgentStatus.FAILED: return 'border-red-500/50 bg-red-500/10 text-red-200';
      default: return 'border-zinc-800 bg-zinc-900 text-zinc-400';
    }
  };

  const getIcon = (status: AgentStatus) => {
    switch (status) {
      case AgentStatus.WORKING: 
      case AgentStatus.THINKING: return <Loader2 className="w-5 h-5 animate-spin" />;
      case AgentStatus.COMPLETED: return <Check className="w-5 h-5" />;
      case AgentStatus.FAILED: return <X className="w-5 h-5" />;
      default: return <Bot className="w-5 h-5" />;
    }
  };

  return (
    <div className={`flex flex-col gap-2 p-4 rounded-lg border transition-all duration-300 ${getStatusColor(agent.status)}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-zinc-950/50 rounded-md">
            {getIcon(agent.status)}
          </div>
          <div>
            <h4 className="font-semibold text-sm">{agent.name}</h4>
            <span className="text-xs opacity-70 block">{agent.role}</span>
          </div>
        </div>
        <div className="text-[10px] uppercase font-bold tracking-wider opacity-60 px-2 py-1 rounded bg-zinc-950/30">
          {agent.status}
        </div>
      </div>
      
      {agent.status === AgentStatus.WORKING && (
         <div className="mt-2 text-xs opacity-80 flex items-center gap-2">
            <Cpu className="w-3 h-3" />
            <span>Processing task...</span>
         </div>
      )}
    </div>
  );
};

export default AgentCard;
