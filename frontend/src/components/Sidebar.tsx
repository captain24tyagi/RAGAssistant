import React from 'react';
import { MessageSquare, Plus, Trash2 } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

export interface Conversation {
    id: string;
    title: string;
    date: Date;
}

interface SidebarProps {
    conversations: Conversation[];
    currentId: string | null;
    onSelect: (id: string) => void;
    onNewChat: () => void;
    onDelete: (id: string, e: React.MouseEvent) => void;
    isOpen: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
    conversations,
    currentId,
    onSelect,
    onNewChat,
    onDelete,
    isOpen,
}) => {
    return (
        <div
            className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-gray-50 dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 transform transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        md:relative md:translate-x-0
      `}
        >
            <div className="flex flex-col h-full">
                {/* Header */}
                <div className="p-4">
                    <button
                        onClick={onNewChat}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors"
                    >
                        <Plus className="w-5 h-5" />
                        <span className="font-medium text-sm">New chat</span>
                    </button>
                </div>

                {/* Conversation List */}
                <div className="flex-1 overflow-y-auto px-2 py-2">
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400 px-4 mb-2">
                        Recent
                    </div>
                    <div className="space-y-1">
                        {conversations.map((conv) => (
                            <button
                                key={conv.id}
                                onClick={() => onSelect(conv.id)}
                                className={`
                  w-full flex items-center gap-3 px-4 py-2 text-sm rounded-full transition-colors group relative
                  ${currentId === conv.id
                                        ? 'bg-gray-200 dark:bg-gray-800 text-gray-900 dark:text-gray-100'
                                        : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                                    }
                `}
                            >
                                <MessageSquare className="w-4 h-4 shrink-0" />
                                <span className="truncate text-left flex-1">{conv.title}</span>

                                {/* Delete button (visible on hover or active) */}
                                <div
                                    className={`absolute right-2 p-1 rounded-full hover:bg-gray-300 dark:hover:bg-gray-700 ${currentId === conv.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                                        } transition-opacity`}
                                    onClick={(e) => onDelete(conv.id, e)}
                                >
                                    <Trash2 className="w-3 h-3 text-gray-500" />
                                </div>
                            </button>
                        ))}
                        {conversations.length === 0 && (
                            <div className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400 italic">
                                No conversations yet
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-gray-200 dark:border-gray-800">
                    <div className="flex items-center justify-between">
                        <div className="text-sm font-medium text-gray-700 dark:text-gray-300">
                            Settings
                        </div>
                        <ThemeToggle />
                    </div>
                </div>
            </div>
        </div>
    );
};
