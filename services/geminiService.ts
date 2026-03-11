import { GoogleGenAI, Type } from "@google/genai";
import { AffirmationCategory, UserPreferences, Goal, MoodEntry, Mood, ChatMessage } from "../types";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

const MODEL_NAME = 'gemini-3-flash-preview';
// Switch to Flash for chat to reduce quota usage and latency compared to Pro
const CHAT_MODEL = 'gemini-3-flash-preview'; 
const FAST_MODEL = 'gemini-2.5-flash-lite';

const getMoodTrend = (moods: MoodEntry[]): string => {
  if (!moods || moods.length === 0) return "Unknown";
  // Sort by date ascending to get recent at end
  const sorted = [...moods].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const last3 = sorted.slice(-3);
  if (last3.length === 0) return "Unknown";
  
  const avg = last3.reduce((acc, m) => acc + m.mood, 0) / last3.length;
  if (avg >= 4) return "Positive/High";
  if (avg <= 2) return "Struggling/Low";
  return "Neutral/Stable";
};

// Helper to determine AI persona based on user gender
const getAiPersona = (gender?: string) => {
  const g = gender?.toLowerCase() || '';
  if (g === 'female') {
    return { name: 'Leo', description: 'a warm, protective, and encouraging male mindset coach' };
  }
  if (g === 'male') {
    return { name: 'Maya', description: 'an empathetic, intuitive, and insightful female mindset coach' };
  }
  return { name: 'Alex', description: 'a wise, balanced, and compassionate mindset coach' };
};

// Helper to check for quota errors
const isQuotaError = (error: any): boolean => {
  // Handle different error structures (standard Error, or raw API response object)
  const msg = error?.message || error?.error?.message || '';
  const status = error?.status || error?.error?.status;
  const code = error?.error?.code;

  return msg.includes('429') || 
         msg.includes('quota') || 
         msg.includes('RESOURCE_EXHAUSTED') || 
         status === 429 || 
         status === 'RESOURCE_EXHAUSTED' ||
         code === 429;
};

export const generateDailyAffirmation = async (
  prefs: UserPreferences, 
  goals: Goal[],
  moods: MoodEntry[]
): Promise<{ text: string; category: string; author?: string }> => {
  if (!apiKey) return { text: "Believe in yourself.", category: "General" };

  try {
    const categories = prefs.categories.length > 0 ? prefs.categories : Object.values(AffirmationCategory);
    const selectedCategory = categories[Math.floor(Math.random() * categories.length)];
    const persona = getAiPersona(prefs.gender);
    
    const systemPrompt = `You are ${persona.name}, ${persona.description}. 
    Generate affirmations that adapt to the user's goals, progress, and emotional state if available. 
    Be emotionally intelligent and supportive. 
    You may occasionally use a relevant famous quote if it fits perfectly; in that case, provide the author.
    Avoid repetition. Return JSON.`;

    const activeGoals = goals.filter(g => !g.completed);
    const goalsContext = activeGoals.length > 0 
      ? activeGoals.map(g => `${g.title} (${g.progress}% done)`).join(", ")
      : "No specific active goals";
    
    const moodTrend = getMoodTrend(moods);

    const userPrompt = `User name: ${prefs.name}.
    Active Goals: ${goalsContext}.
    Mood Trend: ${moodTrend}.
    Category: ${selectedCategory}.
    Language: ${prefs.language || 'English'}.
    Generate 1 personalized daily affirmation.`;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            text: { type: Type.STRING },
            category: { type: Type.STRING },
            author: { type: Type.STRING, description: "The author of the quote if applicable, otherwise empty." }
          },
          required: ["text", "category"]
        }
      }
    });

    const result = JSON.parse(response.text || '{}');
    return {
      text: result.text || "You are capable of amazing things.",
      category: result.category || selectedCategory,
      author: result.author || undefined
    };

  } catch (error: any) {
    if (isQuotaError(error)) {
        console.warn("Quota exceeded for affirmation generation. Using fallback.");
        return { text: "Take a deep breath. You are enough.", category: "Mindfulness" };
    }
    console.error("Error generating affirmation:", error);
    return { text: "Every day is a fresh start.", category: "General" };
  }
};

export const generateJournalPrompt = async (
  prefs: UserPreferences, 
  goals: Goal[],
  moods: MoodEntry[]
): Promise<string> => {
  if (!apiKey) return "What are three things you are grateful for today?";

  try {
    const persona = getAiPersona(prefs.gender);
    const systemPrompt = `You are ${persona.name}, ${persona.description}.
    Generate deep, personalized journaling prompts. Return JSON.`;

    const moodTrend = getMoodTrend(moods);
    const userPrompt = `User name: ${prefs.name}.
    Recent Mood Trend: ${moodTrend}.
    Language: ${prefs.language || 'English'}.
    Generate 1 meaningful reflection prompt.`;
    
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            prompt: { type: Type.STRING }
          },
          required: ["prompt"]
        }
      }
    });

    const result = JSON.parse(response.text || '{}');
    return result.prompt || "How are you feeling right now?";

  } catch (error: any) {
    if (isQuotaError(error)) {
        console.warn("Quota exceeded for prompt generation. Using fallback.");
        return "Write about a moment of peace you've experienced recently.";
    }
    console.error("Error generating prompt:", error);
    return "What is one small victory you experienced today?";
  }
};

// --- New Features ---

export const getInstantMoodSupport = async (
  prefs: UserPreferences,
  mood: Mood,
  note?: string
): Promise<string> => {
  if (!apiKey) return "Thanks for checking in!";

  try {
    const moodLabel = Object.keys(Mood).find(k => Mood[k as keyof typeof Mood] === mood);
    const persona = getAiPersona(prefs.gender);
    
    const response = await ai.models.generateContent({
      model: FAST_MODEL,
      contents: `User ${prefs.name} just logged their mood as ${moodLabel} (${mood}/5). Note: ${note || 'None'}. 
      You are ${persona.name}. Give a VERY short (max 15 words), warm, supportive reaction.`,
    });
    return response.text || "Thank you for logging your mood.";
  } catch (error: any) {
    if (isQuotaError(error)) {
        console.warn("Quota exceeded for mood support. Using fallback.");
        return "Thanks for sharing. We're here for you.";
    }
    return "Your feelings are valid.";
  }
};

export const sendChatMessage = async (
  prefs: UserPreferences,
  history: ChatMessage[],
  newMessage: string,
  moodContext?: MoodEntry
): Promise<string> => {
  if (!apiKey) return "I'm listening, but I need an API key to respond.";

  try {
    const persona = getAiPersona(prefs.gender);
    const systemPrompt = `You are ${persona.name}, ${persona.description} for ${prefs.name}.
    Your goal is to help them navigate their emotions, offer perspective, and support their personal growth.
    
    Context:
    - User Name: ${prefs.name}
    - Language: ${prefs.language || 'English'}
    ${moodContext ? `- Most recent mood log: ${Mood[moodContext.mood]} (Note: ${moodContext.note || 'None'})` : ''}
    
    Guidelines:
    - Be empathetic and non-judgmental.
    - Keep responses concise and conversational (2-3 sentences mostly).
    - If the user is feeling low, offer gentle comfort.
    - If the user is feeling great, celebrate with them.
    - Always stay in character as ${persona.name}.
    `;

    // 1. Filter out empty messages and limit context window to last 20 messages
    let validHistory = history.filter(h => h.text && h.text.trim() !== '');
    if (validHistory.length > 20) {
      validHistory = validHistory.slice(-20);
    }

    // 2. Build contents ensuring strict alternation (User -> Model -> User)
    // The API fails if there are consecutive messages of the same role.
    const contents: { role: string; parts: { text: string }[] }[] = [];
    let lastRole = '';

    for (const msg of validHistory) {
      if (msg.role === lastRole) {
         // If consecutive same role, append text to previous message part
         // This handles cases where a previous request failed but was optimistically added
         const lastContent = contents[contents.length - 1];
         if (lastContent) {
           lastContent.parts[0].text += `\n\n${msg.text}`;
         }
      } else {
        contents.push({
          role: msg.role,
          parts: [{ text: msg.text }]
        });
        lastRole = msg.role;
      }
    }

    // 3. Add the new message
    if (lastRole === 'user') {
      // If the last message in history was user, append this new message to it
      // rather than creating a new 'user' turn which would cause a "User, User" sequence error
      const lastContent = contents[contents.length - 1];
      if (lastContent) {
        lastContent.parts[0].text += `\n\n${newMessage}`;
      }
    } else {
      contents.push({
        role: 'user',
        parts: [{ text: newMessage }]
      });
    }

    const response = await ai.models.generateContent({
      model: CHAT_MODEL,
      contents: contents,
      config: {
        systemInstruction: systemPrompt
      }
    });

    return response.text || "I hear you.";

  } catch (error: any) {
    if (isQuotaError(error)) {
        console.warn("Quota exceeded for chat. Returning polite fallback.");
        return "I'm receiving a lot of messages right now and need a quick break to catch up. Please try again in a few moments.";
    }
    console.error("Chat error:", error);
    return "I'm having trouble connecting right now, but I'm here for you.";
  }
};

export const transcribeAudio = async (base64Audio: string): Promise<string> => {
  if (!apiKey) return "";

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "audio/webm;codecs=opus",
              data: base64Audio
            }
          },
          { text: "Transcribe this audio exactly as spoken." }
        ]
      }
    });
    return response.text || "";
  } catch (error: any) {
    if (isQuotaError(error)) {
        console.warn("Quota exceeded for transcription.");
        return "(Transcription unavailable due to high traffic)";
    }
    console.error("Transcription error:", error);
    return "";
  }
};