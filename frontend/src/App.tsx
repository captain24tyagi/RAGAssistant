import React, { useState, useEffect } from 'react';
import { Menu } from 'lucide-react';
import { Sidebar, type Conversation } from './components/Sidebar';
import { ChatArea, type Message } from './components/ChatArea';
import { chatApi } from './services/api';
import { v4 as uuidv4 } from 'uuid';

// Extended Conversation type to include messages
interface FullConversation extends Conversation {
  messages: Message[];
}

function App() {
  const [conversations, setConversations] = useState<FullConversation[]>(() => {
    const saved = localStorage.getItem('conversations');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Restore Date objects
        return parsed.map((c: any) => ({
          ...c,
          date: new Date(c.date),
          messages: c.messages.map((m: any) => ({
            ...m,
            timestamp: new Date(m.timestamp),
          })),
        }));
      } catch (e) {
        console.error('Failed to parse conversations', e);
        return [];
      }
    }
    return [];
  });

  const [currentId, setCurrentId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Initialize with a new chat if empty
  useEffect(() => {
    if (conversations.length === 0) {
      createNewChat();
    } else if (!currentId) {
      setCurrentId(conversations[0].id);
    }
  }, []);

  // Save to localStorage
  useEffect(() => {
    localStorage.setItem('conversations', JSON.stringify(conversations));
  }, [conversations]);

  const createNewChat = () => {
    const newChat: FullConversation = {
      id: uuidv4(),
      title: 'New Chat',
      date: new Date(),
      messages: [],
    };
    setConversations((prev) => [newChat, ...prev]);
    setCurrentId(newChat.id);
    setSidebarOpen(false); // Close sidebar on mobile
  };

  const deleteChat = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setConversations((prev) => {
      const newConvs = prev.filter((c) => c.id !== id);
      if (currentId === id) {
        setCurrentId(newConvs.length > 0 ? newConvs[0].id : null);
      }
      return newConvs;
    });
    // If we deleted the last one, create a new one
    if (conversations.length === 1 && conversations[0].id === id) {
      createNewChat();
    }
  };

  const currentConversation = conversations.find((c) => c.id === currentId);

  const handleSendMessage = async (content: string) => {
    if (!currentId) return;

    const userMsg: Message = {
      id: uuidv4(),
      role: 'user',
      content,
      timestamp: new Date(),
    };

    // Optimistic update
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id === currentId) {
          // Update title if it's the first message
          const title = c.messages.length === 0 ? content.slice(0, 30) + (content.length > 30 ? '...' : '') : c.title;
          return {
            ...c,
            title,
            messages: [...c.messages, userMsg],
          };
        }
        return c;
      })
    );

    setIsLoading(true);

    try {
      const response = await chatApi.sendMessage(content);

      const botMsg: Message = {
        id: uuidv4(),
        role: 'assistant',
        content: response.answer || "I'm sorry, I couldn't generate a response.",
        timestamp: new Date(),
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === currentId
            ? { ...c, messages: [...c.messages, botMsg] }
            : c
        )
      );
    } catch (error) {
      console.error('Error sending message:', error);
      const errorMsg: Message = {
        id: uuidv4(),
        role: 'assistant',
        content: "Sorry, I encountered an error connecting to the server. Please ensure the backend is running.",
        timestamp: new Date(),
      };
      setConversations((prev) =>
        prev.map((c) =>
          c.id === currentId
            ? { ...c, messages: [...c.messages, errorMsg] }
            : c
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-white dark:bg-gray-900 overflow-hidden">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Sidebar
        conversations={conversations}
        currentId={currentId}
        onSelect={(id) => {
          setCurrentId(id);
          setSidebarOpen(false);
        }}
        onNewChat={createNewChat}
        onDelete={deleteChat}
        isOpen={sidebarOpen}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <div className="md:hidden flex items-center p-4 border-b border-gray-200 dark:border-gray-800">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 -ml-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            <Menu className="w-6 h-6 text-gray-700 dark:text-gray-300" />
          </button>
          <span className="ml-2 font-medium text-gray-900 dark:text-gray-100">
            Gemini RAG
          </span>
        </div>

        {currentConversation ? (
          <ChatArea
            messages={currentConversation.messages}
            onSendMessage={handleSendMessage}
            isLoading={isLoading}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <button onClick={createNewChat} className="text-blue-500 hover:underline">
              Start a new chat
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
