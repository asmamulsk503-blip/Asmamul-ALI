export enum MessageAuthor {
  USER = 'user',
  AI = 'ai',
  ERROR = 'error',
}

export interface ChatMessage {
  author: MessageAuthor;
  text: string;
  imageUrl?: string;
}

export interface Hadith {
  text: string;
  source: string;
  narrator: string;
}

export interface Conversation {
  id: string;
  title: string;
  timestamp: number;
  messages: ChatMessage[];
}

export interface PrayerTimes {
  Fajr: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}
