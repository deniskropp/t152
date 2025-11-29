import React from 'react';
import ReactMarkdown from 'react-markdown';
import { VfsNode } from '../types';
import { FileText, Folder, FolderOpen } from 'lucide-react';

interface FileViewerProps {
  node: VfsNode | null;
  path: string;
}

const FileViewer: React.FC<FileViewerProps> = ({ node, path }) => {
  if (!node) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-stone-600 p-6 text-center">
        <FileText className="w-12 h-12 mb-4 opacity-20" />
        <p className="text-sm">Select a file from the explorer to view contents.</p>
      </div>
    );
  }

  if (node.type === 'directory') {
    return (
      <div className="h-full p-6 text-stone-400">
        <div className="flex items-center gap-3 mb-4 text-stone-200">
          <FolderOpen className="w-6 h-6 text-amber-500" />
          <h2 className="text-lg font-bold">{node.name || 'root'}</h2>
        </div>
        <div className="text-sm font-mono opacity-60 mb-6">{path}</div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {node.children && Object.values(node.children).map((child: VfsNode) => (
            <div key={child.id} className="flex items-center gap-2 p-3 rounded bg-stone-900/50 border border-stone-800">
              {child.type === 'directory' 
                ? <Folder className="w-4 h-4 text-amber-500" /> 
                : <FileText className="w-4 h-4 text-stone-500" />
              }
              <span className="text-xs truncate">{child.name}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="px-6 py-4 border-b border-stone-800 bg-stone-900/50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-stone-500" />
          <span className="font-mono text-sm text-stone-200">{node.name}</span>
        </div>
        <span className="text-xs text-stone-600 font-mono">{new Date(node.createdAt).toLocaleString()}</span>
      </div>
      <div className="flex-1 overflow-y-auto p-6 bg-stone-950/30">
        <article className="prose prose-invert prose-stone prose-sm max-w-none prose-pre:bg-stone-900 prose-pre:border prose-pre:border-stone-800">
          <ReactMarkdown>{node.content || ''}</ReactMarkdown>
        </article>
      </div>
    </div>
  );
};

export default FileViewer;