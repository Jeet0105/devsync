import React, { useEffect, useState, useRef } from 'react';
import Editor from '@monaco-editor/react';
import socket from '../socket';

const LANGUAGES = [
  { label: "JavaScript", value: "javascript" },
  { label: "Python", value: "python" },
  { label: "C++", value: "cpp" },
  { label: "Java", value: "java" },
  { label: "HTML", value: "html" },
  { label: "CSS", value: "css" },
];

const CodeEditor = ({ roomId, initialLanguage = 'javascript' }) => {
  const [code, setCode] = useState('// Start coding...');
  const [theme, setTheme] = useState('vs-dark');
  const [language, setLanguage] = useState(initialLanguage);
  const typingRef = useRef(false);
  const timeoutRef = useRef(null);

  // Join room & listen for code updates
  useEffect(() => {
    if (!roomId) return;

    socket.emit('join_room', roomId);

    const handleReceiveCode = (data) => {
      if (!typingRef.current) setCode(data);
    };

    socket.on('receive_code', handleReceiveCode);

    socket.emit('request_current_code', roomId);

    return () => {
      socket.off('receive_code', handleReceiveCode);
    };
  }, [roomId]);

  const handleEditorChange = (value) => {
    setCode(value);
    typingRef.current = true;

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      typingRef.current = false;
      socket.emit('code_change', { roomId, code: value });
    }, 300);
  };

  const toggleTheme = () =>
    setTheme((prev) => (prev === 'vs-dark' ? 'light' : 'vs-dark'));

  const handleLanguageChange = (e) => setLanguage(e.target.value);

  return (
    <div className="flex flex-col h-screen w-full">
      {/* Header Controls */}
      <header
        className={`flex justify-between items-center p-3 ${
          theme === 'vs-dark' ? 'bg-gray-800' : 'bg-gray-100'
        }`}
      >
        <button
          onClick={toggleTheme}
          className={`px-3 py-1 rounded font-semibold ${
            theme === 'vs-dark'
              ? 'bg-gray-700 text-white hover:bg-gray-600'
              : 'bg-gray-200 text-black hover:bg-gray-300'
          }`}
          aria-label="Toggle theme"
        >
          {theme === 'vs-dark' ? 'Light Theme' : 'Dark Theme'}
        </button>

        <select
          value={language}
          onChange={handleLanguageChange}
          className="px-2 py-1 rounded border border-gray-300 font-semibold cursor-pointer"
          aria-label="Select programming language"
        >
          {LANGUAGES.map(({ label, value }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </header>

      {/* Editor */}
      <main className="flex-grow">
        <Editor
          height="100%"
          language={language}
          theme={theme}
          value={code}
          onChange={handleEditorChange}
          options={{
            fontSize: 15,
            minimap: { enabled: false },
            automaticLayout: true,
            wordWrap: 'on',
            tabSize: 2,
            smoothScrolling: true,
          }}
        />
      </main>
    </div>
  );
};

export default CodeEditor;