
import { createContext, useState } from "react";
import { generateGeminiResponse } from "../config/gemini";

// eslint-disable-next-line react-refresh/only-export-components
export const GeminiContext = createContext();

const GeminiProvider = ({ children }) => {
    const [input, setInput] = useState("");
    const [messages, setMessages] = useState([]); // recent messages/prompt
    const [prevPrompts, setPrevPrompts] = useState([]); // all previous prompts for sidebar
    const [showResults, setShowResults] = useState(false); // toggle for showing results in sidebar
    const [loading, setLoading] = useState(false);
    const [resultsData, setResultsData] = useState(""); // store results for sidebar

    const onSent = async (prompt) => {
        console.group(`💬 [Context.onSent] Received prompt: "${prompt?.slice(0, 50)}${prompt?.length > 50 ? '...' : ''}"`);
        if (!prompt?.trim()) {
            console.warn('⚠️ [Context.onSent] Prompt is empty or whitespace. Aborting.');
            console.groupEnd();
            return;
        }

        console.log('🔄 Setting loading state: true, showResults: true');
        setInput('');
        setResultsData("");
        setLoading(true);
        setShowResults(true);

        const userMessage = { role: 'user', content: prompt };
        setMessages(prev => {
            console.log('📥 Appending user message to state. New message count:', prev.length + 1);
            return [...prev, userMessage];
        });

        try {
            console.log('🚀 Calling generateGeminiResponse...');
            const response = await generateGeminiResponse(prompt);
            console.log('🎉 Response received successfully! Length:', response?.length);

            // Add AI message with typing animation trigger
            const aiMessage = { role: 'assistant', content: response, isNew: true };
            setMessages(prev => {
                console.log('🤖 Appending AI response to messages. Total messages:', prev.length + 1);
                return [...prev, aiMessage];
            });
            setResultsData(response);

            // Save/update in prevPrompts (without isNew flag so history loads statically)
            const chatTitle = (messages[0]?.content || prompt).substring(0, 30) + '...';
            const persistedAiMessage = { role: 'assistant', content: response };
            const fullHistory = [...messages, userMessage, persistedAiMessage];

            setPrevPrompts(prev => {
                const index = prev.findIndex(p => p.title === chatTitle);
                if (index >= 0) {
                    const updated = [...prev];
                    updated[index] = { ...updated[index], messages: fullHistory, timestamp: new Date().toISOString() };
                    console.log('💾 Updated existing prompt in localStorage:', chatTitle);
                    localStorage.setItem('prevPrompts', JSON.stringify(updated));
                    return updated;
                } else {
                    const newPrompt = {
                        id: Date.now(),
                        title: chatTitle,
                        timestamp: new Date().toISOString(),
                        messages: fullHistory
                    };
                    const updated = [newPrompt, ...prev];
                    console.log('💾 Saved new prompt to localStorage:', chatTitle);
                    localStorage.setItem('prevPrompts', JSON.stringify(updated));
                    return updated;
                }
            });

            setLoading(false);
            setInput('');
            console.log('✨ [Context.onSent] Completed successfully.');
            console.groupEnd();
        } catch (error) {
            console.group('💥 [Context.onSent] Error caught during AI generation:');
            console.error('Error object:', error);
            console.error('Status code:', error?.response?.status);
            console.error('Response data:', error?.response?.data);

            let errorText = 'Sorry, I encountered an error. Please check the browser console for details.';
            if (error?.response?.status === 401) {
                errorText = `⚠️ **Invalid API Key (HTTP 401)**: The Groq API key is invalid or unauthorized.\n\nPlease check your \`VITE_GROQ_API_KEY\` in [.env] and verify it at [Groq Console](https://console.groq.com/keys).`;
            } else if (error?.response?.status === 429) {
                const apiMsg = error.response?.data?.error?.message || '';
                errorText = `⚠️ **Rate Limit Exceeded (HTTP 429)**: ${apiMsg || 'Groq rate limit reached.'}\n\nPlease wait a moment and try again.`;
            } else if (error?.response?.status === 503) {
                errorText = "The AI service is currently experiencing high demand. Please try again in a few moments.";
            } else if (error?.response?.data?.error?.message) {
                errorText = `API Error (${error.response.status}): ${error.response.data.error.message}`;
            } else if (error?.message) {
                errorText = error.message;
            }

            console.warn('📢 Displaying error to user:', errorText);
            console.groupEnd();
            console.groupEnd();

            const errorMessage = {
                role: 'assistant',
                content: errorText
            };
            setMessages(prev => [...prev, errorMessage]);
            setLoading(false);
        }
    };

    

    const ContextValue = {
        messages,
        setMessages,
        loading,
        setLoading,
        input,
        setInput,
        prevPrompts,
        setPrevPrompts,
        showResults,
        setShowResults,
        resultsData,
        setResultsData,
        onSent,
    };

    return (
        <GeminiContext.Provider value={ContextValue}>
            {children}
        </GeminiContext.Provider>
    );
};

export default GeminiProvider;