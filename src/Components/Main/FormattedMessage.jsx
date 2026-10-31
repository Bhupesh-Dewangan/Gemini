import React, { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Code block with Copy button
const CodeBlock = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy code:", err);
    }
  };

  return (
    <div className="relative my-3 rounded-xl overflow-hidden border border-gray-700/60 bg-[#1e2430] text-gray-100 shadow-md">
      <div className="flex items-center justify-between px-4 py-1.5 bg-[#171b24] text-xs text-gray-400 border-b border-gray-700/40">
        <span className="font-mono uppercase tracking-wider">{language || "code"}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 px-2 py-0.5 rounded hover:bg-gray-700 text-gray-300 hover:text-white transition-colors"
          title="Copy code"
        >
          {copied ? (
            <>
              <span className="text-green-400">✓</span>
              <span className="text-green-400">Copied!</span>
            </>
          ) : (
            <>
              <span>📋</span>
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-xs md:text-sm font-mono leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export default function FormattedMessage({
  content,
  isNew = false,
  onAnimationComplete,
  onScrollRequest,
}) {
  const [displayLength, setDisplayLength] = useState(isNew ? 0 : content.length);
  const [isTyping, setIsTyping] = useState(isNew);
  const wordsRef = useRef([]);

  useEffect(() => {
    if (!isNew) {
      setDisplayLength(content.length);
      setIsTyping(false);
      return;
    }

    // Split by words/whitespace preserving whitespace chunks for natural typing
    const chunks = content.split(/(\s+)/);
    wordsRef.current = chunks;
    setDisplayLength(0);
    setIsTyping(true);

    let currentChunk = 0;
    const totalChunks = chunks.length;

    // Type 2-3 words per tick at ~16ms for smooth, responsive typing (~50-60 wps)
    const interval = setInterval(() => {
      currentChunk += 2;
      if (currentChunk >= totalChunks) {
        currentChunk = totalChunks;
        clearInterval(interval);
        setIsTyping(false);
        if (onAnimationComplete) onAnimationComplete();
      }

      const currentText = chunks.slice(0, currentChunk).join("");
      setDisplayLength(currentText.length);
      if (onScrollRequest) onScrollRequest();
    }, 18);

    return () => clearInterval(interval);
  }, [content, isNew]);

  // Click to reveal entire text immediately if user doesn't want to wait
  const handleSkipTyping = () => {
    if (isTyping) {
      setDisplayLength(content.length);
      setIsTyping(false);
      if (onAnimationComplete) onAnimationComplete();
      if (onScrollRequest) onScrollRequest();
    }
  };

  const currentContent = isTyping ? content.slice(0, displayLength) : content;

  return (
    <div
      onClick={handleSkipTyping}
      className={`relative formatted-markdown text-sm md:text-base leading-relaxed ${
        isTyping ? "cursor-pointer" : ""
      }`}
      title={isTyping ? "Click to reveal immediately" : undefined}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Styled Tables
          table: ({ node, ...props }) => (
            <div className="overflow-x-auto my-3.5 border border-gray-300 rounded-xl shadow-xs bg-white">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm" {...props} />
            </div>
          ),
          thead: ({ node, ...props }) => (
            <thead className="bg-[#e9eff6] text-gray-800 font-semibold" {...props} />
          ),
          th: ({ node, ...props }) => (
            <th className="px-4 py-2.5 text-xs md:text-sm font-semibold tracking-wider border-b border-gray-200" {...props} />
          ),
          tbody: ({ node, ...props }) => (
            <tbody className="divide-y divide-gray-100 bg-white" {...props} />
          ),
          tr: ({ node, ...props }) => (
            <tr className="even:bg-gray-50/60 hover:bg-blue-50/50 transition-colors" {...props} />
          ),
          td: ({ node, ...props }) => (
            <td className="px-4 py-2.5 text-xs md:text-sm text-gray-700 whitespace-normal align-top" {...props} />
          ),

          // Headings with clear hierarchy
          h1: ({ node, ...props }) => (
            <h1 className="text-xl md:text-2xl font-bold mt-4 mb-2 text-gray-900 border-b border-gray-200 pb-1" {...props} />
          ),
          h2: ({ node, ...props }) => (
            <h2 className="text-lg md:text-xl font-bold mt-3.5 mb-1.5 text-gray-900" {...props} />
          ),
          h3: ({ node, ...props }) => (
            <h3 className="text-base md:text-lg font-semibold mt-3 mb-1 text-gray-800" {...props} />
          ),

          // Paragraphs & Lists
          p: ({ node, ...props }) => (
            <p className="my-1.5 leading-relaxed text-[#374151]" {...props} />
          ),
          ul: ({ node, ...props }) => (
            <ul className="list-disc ml-5 my-2 space-y-1 text-[#374151]" {...props} />
          ),
          ol: ({ node, ...props }) => (
            <ol className="list-decimal ml-5 my-2 space-y-1 text-[#374151]" {...props} />
          ),
          li: ({ node, ...props }) => (
            <li className="leading-relaxed pl-1" {...props} />
          ),

          // Blockquotes
          blockquote: ({ node, ...props }) => (
            <blockquote className="border-l-4 border-blue-500 bg-blue-50/70 pl-3.5 py-1.5 my-2.5 italic text-gray-700 rounded-r-md" {...props} />
          ),

          // Code blocks & Inline code
          code: ({ node, inline, className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || "");
            const codeString = String(children).replace(/\n$/, "");

            // If it's a code block (inside pre or has multiline/language)
            if (!inline && (match || codeString.includes("\n"))) {
              return <CodeBlock language={match ? match[1] : ""} code={codeString} />;
            }

            // Inline code
            return (
              <code
                className="bg-[#e9edf2] text-[#d6336c] font-mono text-xs md:text-sm px-1.5 py-0.5 rounded font-medium"
                {...props}
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => <>{children}</>,

          // Links
          a: ({ node, ...props }) => (
            <a
              className="text-blue-600 hover:text-blue-800 underline font-medium transition-colors"
              target="_blank"
              rel="noopener noreferrer"
              {...props}
            />
          ),

          // Horizontal rule
          hr: ({ node, ...props }) => (
            <hr className="my-4 border-t border-gray-300" {...props} />
          ),

          // Bold text
          strong: ({ node, ...props }) => (
            <strong className="font-semibold text-gray-900" {...props} />
          ),
        }}
      >
        {currentContent}
      </ReactMarkdown>

      {/* Blinking typing cursor (ChatGPT / Gemini style) */}
      {isTyping && (
        <span
          className="inline-block w-2 h-4.5 bg-[#4285F4] ml-1 translate-y-0.5 rounded-xs animate-pulse"
          aria-hidden="true"
        />
      )}
    </div>
  );
}
