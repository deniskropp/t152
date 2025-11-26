import React from 'react';
import { Task, TaskStatus } from '../types';
import { Circle, CircleDashed, CheckCircle2, XCircle, ArrowRight } from 'lucide-react';

interface TaskItemProps {
  task: Task;
  index: number;
  isSelected: boolean;
  onClick: () => void;
}

const TaskItem: React.FC<TaskItemProps> = ({ task, index, isSelected, onClick }) => {
  const getIcon = () => {
    switch (task.status) {
      case TaskStatus.COMPLETED: return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case TaskStatus.IN_PROGRESS: return <CircleDashed className="w-5 h-5 text-blue-500 animate-spin-slow" />;
      case TaskStatus.FAILED: return <XCircle className="w-5 h-5 text-red-500" />;
      default: return <Circle className="w-5 h-5 text-zinc-600" />;
    }
  };

  return (
    <button
      onClick={onClick}
      className={`w-full group flex items-start gap-4 p-4 rounded-lg border text-left transition-all duration-200
        ${isSelected 
          ? 'bg-zinc-800/50 border-zinc-600 shadow-md' 
          : 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800/30 hover:border-zinc-700'
        }
      `}
    >
      <div className="mt-0.5 shrink-0">{getIcon()}</div>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-xs font-mono text-zinc-500">TASK-{index + 1}</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded border ${
            task.status === TaskStatus.COMPLETED ? 'bg-green-500/10 border-green-500/20 text-green-400' :
            task.status === TaskStatus.IN_PROGRESS ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' :
            'bg-zinc-800 border-zinc-700 text-zinc-500'
          }`}>
            {task.status}
          </span>
        </div>
        <h4 className={`text-sm font-medium leading-tight mb-1 ${
          task.status === TaskStatus.COMPLETED ? 'text-zinc-400' : 'text-zinc-200'
        }`}>
          {task.description}
        </h4>
        <div className="flex items-center gap-1.5 text-xs text-zinc-500">
          <ArrowRight className="w-3 h-3" />
          <span>Assigned to:</span>
          <span className="text-zinc-400 font-medium">{task.assignedRole}</span>
        </div>
      </div>
    </button>
  );
};

export default TaskItem;
