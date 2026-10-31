// Groq API integration (replacing Gemini with Groq for ultra-fast inference)
import axios from 'axios';

// Support both VITE_GROQ_API_KEY and VITE_GEMINI_API_KEY from .env
const API_KEY = import.meta.env.VITE_GROQ_API_KEY || import.meta.env.VITE_GEMINI_API_KEY;

// Masked key for safe console logging
const maskedKey = API_KEY
  ? `${API_KEY.slice(0, 8)}...${API_KEY.slice(-4)}`
  : 'NOT SET';

console.group('🚀 [Groq Config Initialization]');
console.log('🔑 Groq API Key Present:', API_KEY ? '✅ Yes' : '❌ No');
console.log('🔑 Groq API Key Preview:', maskedKey);
console.log('🌐 Endpoint: https://api.groq.com/openai/v1/chat/completions');
console.groupEnd();

// Preferred Groq models in priority order
const PREFERRED_MODELS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'mixtral-8x7b-32768',
  'gemma2-9b-it',
  'deepseek-r1-distill-llama-70b',
];

let cachedAvailableModels = [];

/**
 * Diagnostic helper: Fetch and log all models accessible with the Groq API key
 */
export const fetchAvailableModels = async () => {
  if (!API_KEY) {
    console.error('❌ [Groq API] Cannot check models: API Key is not defined in .env');
    return [];
  }

  console.log('🔍 [Groq API] Querying Groq for accessible models...');
  try {
    const res = await axios.get('https://api.groq.com/openai/v1/models', {
      headers: {
        Authorization: `Bearer ${API_KEY}`,
      },
      timeout: 8000,
    });

    const modelList = res.data?.data || [];
    const activeModelIds = modelList
      .filter((m) => m.active !== false)
      .map((m) => m.id);

    cachedAvailableModels = activeModelIds;

    console.group('📋 [Groq API] Active Models on your account:');
    console.log(`Found ${activeModelIds.length} active models:`, activeModelIds);
    console.groupEnd();

    return activeModelIds;
  } catch (error) {
    console.group('❌ [Groq API] Failed to fetch models list:');
    console.error('Status:', error.response?.status);
    console.error('Error Details:', error.response?.data?.error || error.message);
    console.groupEnd();
    return [];
  }
};

// Check models automatically on load
if (API_KEY) {
  fetchAvailableModels();
}

/**
 * Get prioritized candidate models
 */
const getCandidateModels = () => {
  if (cachedAvailableModels.length > 0) {
    const matched = PREFERRED_MODELS.filter((m) => cachedAvailableModels.includes(m));
    const others = cachedAvailableModels.filter((m) => !matched.includes(m));
    return [...matched, ...others];
  }
  return PREFERRED_MODELS;
};

/**
 * Generate AI response using Groq Chat Completions API
 */
export const generateGroqResponse = async (prompt) => {
  console.group(`🤖 [Groq API Request] Initiated at ${new Date().toLocaleTimeString()}`);
  console.log('📝 Prompt:', prompt);
  console.log('🔑 Using Key:', maskedKey);

  if (!API_KEY) {
    const errorMsg = 'Groq API Key is missing. Please set VITE_GROQ_API_KEY in your .env file and restart the dev server.';
    console.error('❌ [Groq API]', errorMsg);
    console.groupEnd();
    throw new Error(errorMsg);
  }

  const candidateModels = getCandidateModels();
  console.log('🎯 Candidate models to try in order:', candidateModels.slice(0, 4));

  let lastError = null;

  for (let i = 0; i < candidateModels.length; i++) {
    const model = candidateModels[i];
    const startTime = performance.now();
    console.log(`📡 [Attempt ${i + 1}/${candidateModels.length}] Requesting Groq model "${model}"...`);

    try {
      const response = await axios.post(
        'https://api.groq.com/openai/v1/chat/completions',
        {
          model: model,
          messages: [
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.7,
          max_tokens: 2048,
        },
        {
          headers: {
            Authorization: `Bearer ${API_KEY}`,
            'Content-Type': 'application/json',
          },
          timeout: 15000,
        }
      );

      const duration = Math.round(performance.now() - startTime);
      const content = response.data?.choices?.[0]?.message?.content;
      const usage = response.data?.usage;

      console.log(`⚡ [Groq API] SUCCESS with "${model}" in ${duration}ms!`);
      if (usage) {
        console.log(`📊 Token Usage: prompt=${usage.prompt_tokens}, completion=${usage.completion_tokens}, total=${usage.total_tokens}`);
      }
      console.log('💬 Generated Response:\n', content);
      console.groupEnd();

      if (content) {
        return content;
      } else {
        throw new Error('Groq returned a 200 response, but choices content was empty.');
      }
    } catch (error) {
      const duration = Math.round(performance.now() - startTime);
      lastError = error;
      const status = error.response?.status;
      const apiError = error.response?.data?.error;
      const msg = apiError?.message || error.message;

      console.group(`⚠️ [Attempt ${i + 1} Failed] Model "${model}" failed after ${duration}ms`);
      console.warn('HTTP Status:', status || 'Network Timeout / Error');
      console.warn('Message:', msg);
      if (apiError) {
        console.warn('Groq Error Object:', apiError);
      }
      console.groupEnd();

      // If invalid API key (401 Unauthorized), do not continue trying models
      if (status === 401) {
        console.error('🚫 [Groq API] 401 Unauthorized: Invalid Groq API key.');
        console.groupEnd();
        throw error;
      }

      // If rate limit / quota exceeded (429)
      if (status === 429) {
        console.error('🚫 [Groq API] 429 Rate Limit / Quota Exceeded on Groq.');
        console.groupEnd();
        throw error;
      }

      // Try next model if 404 (model deprecated or not available)
      if (i >= 2) {
        console.warn('⚠️ [Groq API] Tried 3 models without success. Stopping fallback loop.');
        break;
      }
    }
  }

  console.error('💥 [Groq API] All attempted models failed. Last error:', lastError);
  console.groupEnd();
  throw lastError;
};

// Re-export as generateGeminiResponse so all existing imports in Context.jsx work seamlessly
export const generateGeminiResponse = generateGroqResponse;
export default generateGroqResponse;