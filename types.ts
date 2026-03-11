export enum View {
  HOME = 'HOME',
  JOURNAL = 'JOURNAL',
  GOALS = 'GOALS',
  MOOD = 'MOOD',
  FAVORITES = 'FAVORITES',
  SETTINGS = 'SETTINGS',
  CHAT = 'CHAT',
  WELLNESS = 'WELLNESS'
}

export enum Mood {
  TERRIBLE = 1,
  BAD = 2,
  NEUTRAL = 3,
  GOOD = 4,
  EXCELLENT = 5
}

export interface MoodEntry {
  id: string;
  date: string; // ISO String
  mood: Mood;
  note?: string;
  aiResponse?: string; // Cache the fast response
}

export interface JournalEntry {
  id: string;
  date: string; // ISO String
  prompt: string;
  content: string;
  image?: string; // Base64 string of the attached image
}

export type GoalType = 'Short-term' | 'Long-term';

export interface Goal {
  id: string;
  title: string;
  type: GoalType;
  deadline?: string; // ISO String
  progress: number; // 0-100
  completed: boolean;
  createdAt: string;
  reminderFrequency?: 'daily' | 'weekly' | 'none';
  reminderTime?: string;
}

export interface UserPreferences {
  name: string;
  gender?: string;
  ageRange?: string;
  country?: string;
  language: string;
  categories: string[];
  themeColor: string;
  homeScreenFocus: View;
  hasCompletedOnboarding: boolean;
  darkMode: boolean;
}

export enum AffirmationCategory {
  RELATIONSHIPS = 'Love & Relationships',
  WEALTH = 'Money & Wealth',
  HEALTH = 'Health & Fitness',
  CONFIDENCE = 'Confidence & Self-Esteem',
  GROWTH = 'Personal Growth',
  SPIRITUALITY = 'Spirituality / Mindfulness',
  CAREER = 'Career & Success',
  HAPPINESS = 'Happiness & Positivity'
}

export interface AffirmationResponse {
  text: string;
  category: string;
  author?: string;
}

export interface PromptResponse {
  prompt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}