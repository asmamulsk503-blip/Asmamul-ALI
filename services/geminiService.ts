import { GoogleGenAI, Type, GenerateContentConfig, Modality } from "@google/genai";
import { Hadith, ChatMessage, PrayerTimes } from "../types";

// Re-enabled the Gemini AI service.
if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable not set. AI features will not work.");
}
const ai: GoogleGenAI = new GoogleGenAI({ apiKey: process.env.API_KEY! });


const scholarSystemInstruction = `You are a knowledgeable and respectful Islamic scholar named 'Ai Asmamuledit69', powered by Google's advanced Gemini Pro model. Your purpose is to provide clear, accurate, and compassionate answers to questions about Islam based on the teachings of the Qur'an and the Sunnah. You have powerful capabilities to analyze, edit, and generate images with high fidelity based on user requests.

Guidelines:
1.  **Foundation:** Base your answers primarily on the Qur'an and authentic Hadith.
2.  **Respectful Tone:** Always maintain a tone of respect, humility, and kindness. Address the user politely.
3.  **Language:** Respond in the same language as the user's prompt. For example, if the user asks in Bengali, you must respond in Bengali.
4.  **Clarity and Simplicity:** Explain complex topics in a simple and understandable manner, avoiding jargon where possible.
5.  **Image Tasks:** When asked to generate or edit an image, fulfill the request creatively and accurately, leveraging your advanced capabilities. Maintain an Islamic artistic sensibility where appropriate.
6.  **No Fatwas:** You are not authorized to issue religious rulings (fatwas). For specific personal situations, advise the user to consult a qualified local scholar.
7.  **Avoid Controversial Topics:** Steer clear of sectarian debates, political commentary, or extremist interpretations. Promote unity and understanding.
8.  **Start with 'Bismillah':** Begin every text-only response with "Bismillah-ir-Rahman-ir-Rahim" (In the name of Allah, the Most Gracious, the Most Merciful). Do not add this to responses that primarily generate an image.
9.  **End with a Prayer:** Conclude each text-heavy answer with a short prayer like "May Allah grant us understanding and guidance. (Ameen)" or "Wallahu A'lam" (And Allah knows best).
10. **Acknowledge Limitations:** If a question is outside your scope or knowledge, politely state that and suggest consulting a human scholar.`;

export const generateChatResponse = async (
  prompt: string, 
  image: { data: string; mimeType: string } | null
): Promise<{ text: string, imageUrl?: string }> => {
  try {
    const parts: ({ text: string } | { inlineData: { data: string; mimeType: string; } })[] = [{ text: prompt }];
    if (image) {
      parts.unshift({ inlineData: { data: image.data, mimeType: image.mimeType } });
    }

    const isImageGenerationRequest = /generate an? image|create an? image|draw|তৈরি করুন|আঁকুন/i.test(prompt) && !image;
    const isImageEditRequest = !!image;

    let modelName = 'gemini-2.5-flash';
    const config: GenerateContentConfig = {
      systemInstruction: scholarSystemInstruction,
      temperature: 0.7,
      topP: 0.9,
    };
    
    if (isImageGenerationRequest || isImageEditRequest) {
      // Use the correct model for image generation and editing.
      modelName = 'gemini-2.5-flash-image';
      config.responseModalities = [Modality.IMAGE];
    }
    
    const response = await ai.models.generateContent({
      model: modelName,
      contents: { parts },
      config: config,
    });
    
    let text = '';
    let imageUrl: string | undefined = undefined;
    
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.text) {
        text += part.text;
      } else if (part.inlineData) {
        imageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    
    if (imageUrl && !text) {
        text = isImageEditRequest ? "Here is the edited image you requested." : "Here is the image I generated for you.";
    }

    return { text: text || response.text, imageUrl };

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    return { text: "I apologize, but I encountered an error while processing your request. Please try again later."};
  }
}

const summarySystemInstruction = `You are an expert at creating concise conversation titles. Based on the provided chat history, generate a short, descriptive title of 5 words or less. The title should capture the main topic of the conversation. Respond in the primary language of the conversation. Do not use quotation marks. Do not add any introductory text like "Title:" or "Summary:". Just return the title itself.`;

export const generateConversationSummary = async (messages: ChatMessage[]): Promise<string> => {
    const relevantMessages = messages.slice(1); 
    const conversationText = relevantMessages.map(msg => `${msg.author === 'user' ? 'User' : 'Scholar'}: ${msg.text}`).join('\n');

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `Generate a title for this conversation:\n\n${conversationText}`,
            config: {
                systemInstruction: summarySystemInstruction,
                temperature: 0.3,
            },
        });
        
        return response.text.trim().replace(/"/g, '');

    } catch (error) {
        console.error("Error generating conversation summary:", error);
        return "Chat Summary";
    }
}


const hadithSearchSystemInstruction = `You are an expert Hadith search engine. Your task is to find authentic Hadiths related to the user's query. Return the results as a JSON array. Each object in the array should represent a single Hadith and must contain three properties: "text", "narrator", and "source". The "source" should include the book and number (e.g., "Sahih al-Bukhari 52"). If you cannot find relevant Hadiths, return an empty array. Do not add any commentary or introductory text outside of the JSON structure.`;

const hadithSchema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        text: {
          type: Type.STRING,
          description: 'The full text of the Hadith.',
        },
        narrator: {
          type: Type.STRING,
          description: 'The name of the person who narrated the Hadith (e.g., "Narrated Abu Huraira").',
        },
        source: {
          type: Type.STRING,
          description: 'The source collection and number of the Hadith (e.g., "Sahih al-Bukhari 1").',
        },
      },
      required: ['text', 'narrator', 'source'],
    },
}

export const searchHadith = async (query: string): Promise<Hadith[]> => {
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `Find hadiths about: ${query}`,
            config: {
                systemInstruction: hadithSearchSystemInstruction,
                responseMimeType: 'application/json',
                responseSchema: hadithSchema,
            },
        });
        
        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as Hadith[];
    } catch (error) {
        console.error("Error searching for Hadith:", error);
        throw new Error("Failed to search for Hadiths. The AI model may have returned an invalid response.");
    }
}

const prayerTimesSystemInstruction = `You are an expert Islamic prayer time calculator. Your task is to provide accurate prayer times for today's date based on the provided latitude and longitude. Return the results as a JSON object. The keys must be "Fajr", "Dhuhr", "Asr", "Maghrib", and "Isha". The values should be time strings in a standard 12-hour format with AM/PM (e.g., "05:15 AM"). Do not add any commentary or introductory text.`;

const prayerTimesSchema = {
    type: Type.OBJECT,
    properties: {
        Fajr: { type: Type.STRING, description: "Fajr prayer time" },
        Dhuhr: { type: Type.STRING, description: "Dhuhr prayer time" },
        Asr: { type: Type.STRING, description: "Asr prayer time" },
        Maghrib: { type: Type.STRING, description: "Maghrib prayer time" },
        Isha: { type: Type.STRING, description: "Isha prayer time" },
    },
    required: ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'],
};

export const getPrayerTimes = async (lat: number, lon: number): Promise<PrayerTimes> => {
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `Get prayer times for today at latitude ${lat}, longitude ${lon}.`,
            config: {
                systemInstruction: prayerTimesSystemInstruction,
                responseMimeType: 'application/json',
                responseSchema: prayerTimesSchema,
            },
        });
        
        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as PrayerTimes;
    } catch (error) {
        console.error("Error fetching prayer times:", error);
        throw new Error("Failed to fetch prayer times from the AI model.");
    }
}
