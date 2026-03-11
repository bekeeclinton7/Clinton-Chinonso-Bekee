import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  BookHeart, 
  Home, 
  PenLine, 
  Settings as SettingsIcon, 
  Smile, 
  Sun,
  Share2,
  Trash2,
  RefreshCw,
  Check,
  Target,
  Plus,
  Calendar,
  Heart,
  ChevronRight,
  User,
  Layout,
  Globe,
  MessageCircle,
  Mic,
  Send,
  Loader2,
  X,
  Pencil,
  Moon,
  Menu,
  LogOut,
  HelpCircle,
  FileText,
  Flame,
  Wind,
  Coffee,
  Music,
  Search,
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  Clock,
  ArrowDownAZ,
  ArrowUpAZ,
  Compass,
  Minus,
  ChevronDown,
  MoreHorizontal,
  BarChart2,
  Image as ImageIcon,
  ChevronUp,
  Bell
} from 'lucide-react';
import { 
  AffirmationCategory, 
  JournalEntry, 
  Mood, 
  MoodEntry, 
  UserPreferences, 
  View,
  Goal,
  GoalType,
  ChatMessage
} from './types';
import { 
  generateDailyAffirmation, 
  generateJournalPrompt, 
  getInstantMoodSupport, 
  sendChatMessage, 
  transcribeAudio 
} from './services/geminiService';
import { Button, Card, PageHeader, Badge } from './components/Components';
import { MoodChart } from './components/MoodChart';

const AVAILABLE_THEMES = [
  { id: 'indigo', name: 'Indigo', class: 'bg-indigo-500' },
  { id: 'rose', name: 'Rose', class: 'bg-rose-500' },
  { id: 'teal', name: 'Teal', class: 'bg-teal-500' },
  { id: 'amber', name: 'Amber', class: 'bg-amber-500' },
  { id: 'violet', name: 'Violet', class: 'bg-violet-500' },
  { id: 'emerald', name: 'Emerald', class: 'bg-emerald-500' },
];

export default function App() {
  // Always start at HOME
  const [currentView, setCurrentView] = useState<View>(View.HOME);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // Preferences
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    const saved = localStorage.getItem('affirmMe_prefs');
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        name: parsed.name || 'Friend',
        categories: parsed.categories || [],
        themeColor: parsed.themeColor || 'indigo',
        hasCompletedOnboarding: parsed.hasCompletedOnboarding || false,
        homeScreenFocus: parsed.homeScreenFocus || View.HOME,
        language: parsed.language || 'English',
        gender: parsed.gender,
        ageRange: parsed.ageRange,
        country: parsed.country,
        darkMode: parsed.darkMode || false
      };
    }
    return {
      name: '',
      categories: [],
      themeColor: 'indigo',
      hasCompletedOnboarding: false,
      homeScreenFocus: View.HOME,
      language: 'English',
      darkMode: window.matchMedia('(prefers-color-scheme: dark)').matches
    };
  });

  const [affirmation, setAffirmation] = useState<{ text: string; category: string; author?: string } | null>(null);
  const [favorites, setFavorites] = useState<{ text: string; category: string; author?: string; dateAdded?: string }[]>([]);
  const [favoritesSort, setFavoritesSort] = useState<'newest' | 'oldest' | 'a-z' | 'z-a'>('newest');
  const [journalPrompt, setJournalPrompt] = useState<string>('');
  const [todaysPrompt, setTodaysPrompt] = useState<string>(''); // Backup for the daily prompt when editing
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [moodEntries, setMoodEntries] = useState<MoodEntry[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  
  // Daily Intention State
  const [dailyIntention, setDailyIntention] = useState<{ text: string; date: string; category?: string } | null>(() => {
    const saved = localStorage.getItem('affirmMe_dailyIntention');
    return saved ? JSON.parse(saved) : null;
  });
  const [isSettingIntention, setIsSettingIntention] = useState(false);
  const [intentionInput, setIntentionInput] = useState('');
  const [intentionCategory, setIntentionCategory] = useState<string>(Object.values(AffirmationCategory)[0]);

  // Streak State
  const [streak, setStreak] = useState<{ count: number; lastLog: string; history: string[] }>(() => {
    const saved = localStorage.getItem('affirmMe_streak');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return { 
            count: parsed.count || 0, 
            lastLog: parsed.lastLog || '',
            history: Array.isArray(parsed.history) ? parsed.history : (parsed.lastLog ? [parsed.lastLog] : [])
        };
      } catch (e) {
        return { count: 0, lastLog: '', history: [] };
      }
    }
    return { count: 0, lastLog: '', history: [] };
  });

  // Chat State
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [currentChatMessage, setCurrentChatMessage] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  
  // Audio State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSource, setRecordingSource] = useState<'chat' | 'journal' | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Onboarding State
  const [onboardingStep, setOnboardingStep] = useState(1);

  // UI States
  const [currentJournalText, setCurrentJournalText] = useState('');
  const [currentJournalImage, setCurrentJournalImage] = useState<string | null>(null);
  const [editingJournalId, setEditingJournalId] = useState<string | null>(null);
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isLoadingAffirmation, setIsLoadingAffirmation] = useState(false);
  const [isLoadingPrompt, setIsLoadingPrompt] = useState(false);
  const [journalSearchQuery, setJournalSearchQuery] = useState('');
  
  // Mood Tracker UI States
  const [selectedMood, setSelectedMood] = useState<Mood | null>(null);
  const [moodNote, setMoodNote] = useState('');
  const [recentMoodResponse, setRecentMoodResponse] = useState<string | null>(null);
  
  // Goal Input States
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalDate, setNewGoalDate] = useState('');
  const [newGoalType, setNewGoalType] = useState<GoalType>('Short-term');

  // Edit Goal States
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editGoalTitle, setEditGoalTitle] = useState('');
  const [editGoalDate, setEditGoalDate] = useState('');
  const [editGoalType, setEditGoalType] = useState<GoalType>('Short-term');
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);

  // Determine AI Identity based on gender
  const getAiName = useCallback(() => {
    const g = preferences.gender?.toLowerCase() || '';
    if (g === 'female') return 'Leo'; // Male persona for female user
    if (g === 'male') return 'Maya'; // Female persona for male user
    return 'Alex'; // Neutral persona
  }, [preferences.gender]);

  const aiName = getAiName();

  // Apply Dark Mode
  useEffect(() => {
    if (preferences.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [preferences.darkMode]);

  // Load data effects
  useEffect(() => {
    const savedJournal = localStorage.getItem('affirmMe_journal');
    const savedMoods = localStorage.getItem('affirmMe_moods');
    const savedGoals = localStorage.getItem('affirmMe_goals');
    const savedFavs = localStorage.getItem('affirmMe_favorites');
    const savedChat = localStorage.getItem('affirmMe_chat');
    
    if (savedJournal) setJournalEntries(JSON.parse(savedJournal));
    if (savedMoods) setMoodEntries(JSON.parse(savedMoods));
    if (savedGoals) setGoals(JSON.parse(savedGoals));
    if (savedFavs) setFavorites(JSON.parse(savedFavs));
    if (savedChat) {
      try {
        const parsedChat = JSON.parse(savedChat);
        const sortedChat = Array.isArray(parsedChat) 
          ? parsedChat.sort((a: ChatMessage, b: ChatMessage) => 
              new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
            ) 
          : [];
        setChatHistory(sortedChat);
      } catch (e) {
        console.error("Failed to parse chat history", e);
        setChatHistory([]);
      }
    }
  }, []);

  useEffect(() => {
    if (preferences.hasCompletedOnboarding && !affirmation) {
        fetchNewAffirmation();
        fetchNewPrompt();
    }
  }, [preferences.hasCompletedOnboarding]);

  // Persist Data
  useEffect(() => localStorage.setItem('affirmMe_prefs', JSON.stringify(preferences)), [preferences]);
  useEffect(() => localStorage.setItem('affirmMe_journal', JSON.stringify(journalEntries)), [journalEntries]);
  useEffect(() => localStorage.setItem('affirmMe_moods', JSON.stringify(moodEntries)), [moodEntries]);
  useEffect(() => localStorage.setItem('affirmMe_goals', JSON.stringify(goals)), [goals]);
  useEffect(() => localStorage.setItem('affirmMe_favorites', JSON.stringify(favorites)), [favorites]);
  useEffect(() => localStorage.setItem('affirmMe_chat', JSON.stringify(chatHistory)), [chatHistory]);
  useEffect(() => localStorage.setItem('affirmMe_streak', JSON.stringify(streak)), [streak]);
  useEffect(() => localStorage.setItem('affirmMe_dailyIntention', JSON.stringify(dailyIntention)), [dailyIntention]);

  // Auto-scroll chat
  useEffect(() => {
    if (currentView === View.CHAT) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory, currentView]);

  const theme = preferences.themeColor || 'indigo';

  // --- Streak Logic ---
  const todayStr = new Date().toDateString();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toDateString();

  const isStreakCompletedToday = streak.lastLog === todayStr;
  
  const isStreakAlive = streak.lastLog === todayStr || streak.lastLog === yesterdayStr;
  const displayStreakCount = isStreakAlive ? streak.count : 0;

  const handleCompleteStreak = () => {
    if (isStreakCompletedToday) return;

    let newCount = 1;
    if (streak.lastLog === yesterdayStr) {
      newCount = streak.count + 1;
    }
    
    const newHistory = [...streak.history, todayStr];
    setStreak({ count: newCount, lastLog: todayStr, history: newHistory });
  };

  // --- Intention Logic ---
  const handleSaveIntention = () => {
    if (!intentionInput.trim()) return;
    setDailyIntention({ 
        text: intentionInput, 
        date: new Date().toDateString(),
        category: intentionCategory 
    });
    setIsSettingIntention(false);
    setIntentionInput('');
  };
  
  const handleEditIntention = () => {
      setIntentionInput(dailyIntention?.text || '');
      setIntentionCategory(dailyIntention?.category || Object.values(AffirmationCategory)[0]);
      setIsSettingIntention(true);
  };

  const fetchNewAffirmation = useCallback(async () => {
    setIsLoadingAffirmation(true);
    const result = await generateDailyAffirmation(preferences, goals, moodEntries);
    setAffirmation(result);
    setIsLoadingAffirmation(false);
  }, [preferences, goals, moodEntries]);

  const fetchNewPrompt = useCallback(async () => {
    setIsLoadingPrompt(true);
    const prompt = await generateJournalPrompt(preferences, goals, moodEntries);
    setJournalPrompt(prompt);
    setTodaysPrompt(prompt);
    setIsLoadingPrompt(false);
  }, [preferences, goals, moodEntries]);

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCurrentJournalImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCancelEditJournal = () => {
    setEditingJournalId(null);
    setJournalPrompt(todaysPrompt); // Restore today's prompt
    setCurrentJournalText('');
    setCurrentJournalImage(null);
  };

  const handleSaveJournal = () => {
    if (!currentJournalText.trim() && !currentJournalImage) return;

    if (editingJournalId) {
        // Update existing entry
        setJournalEntries(journalEntries.map(entry => {
            if (entry.id === editingJournalId) {
                return {
                    ...entry,
                    content: currentJournalText,
                    image: currentJournalImage || undefined,
                };
            }
            return entry;
        }));
        handleCancelEditJournal();
    } else {
        // Create new entry
        const newEntry: JournalEntry = {
            id: Date.now().toString(),
            date: new Date().toISOString(),
            prompt: journalPrompt,
            content: currentJournalText,
            image: currentJournalImage || undefined
        };
        setJournalEntries([newEntry, ...journalEntries]);
        setCurrentJournalText('');
        setCurrentJournalImage(null);
    }
  };

  const handleEditJournal = (entry: JournalEntry) => {
      setEditingJournalId(entry.id);
      setJournalPrompt(entry.prompt);
      setCurrentJournalText(entry.content);
      setCurrentJournalImage(entry.image || null);
      // Scroll to the top to see the editor
      window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteJournal = (id: string) => {
      // Use window.confirm for a native confirmation dialog
      // Ensure we are in a browser context
      if (typeof window !== 'undefined') {
          const confirmed = window.confirm("Are you sure you want to permanently delete this entry? This action cannot be undone.");
          if (confirmed) {
              setJournalEntries(prev => prev.filter(e => e.id !== id));
              
              // If the user deletes the entry currently being edited, reset the form
              if (editingJournalId === id) {
                  handleCancelEditJournal();
              }
          }
      }
  };

  const saveMoodEntry = async () => {
    if (!selectedMood) return;
    const fastResponse = await getInstantMoodSupport(preferences, selectedMood, moodNote);
    const newEntry: MoodEntry = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      mood: selectedMood,
      note: moodNote.trim() || undefined,
      aiResponse: fastResponse
    };
    setMoodEntries([...moodEntries, newEntry]);
    setRecentMoodResponse(fastResponse);
  };

  const resetMoodSelection = () => {
    setSelectedMood(null);
    setMoodNote('');
    setRecentMoodResponse(null);
  };

  const toggleCategory = (category: string) => {
    const newCategories = preferences.categories.includes(category)
      ? preferences.categories.filter(c => c !== category)
      : [...preferences.categories, category];
    setPreferences({ ...preferences, categories: newCategories });
  };

  const handleAddGoal = () => {
    if (!newGoalTitle.trim()) return;
    const newGoal: Goal = {
      id: Date.now().toString(),
      title: newGoalTitle,
      type: newGoalType,
      deadline: newGoalDate || undefined,
      progress: 0,
      completed: false,
      createdAt: new Date().toISOString()
    };
    setGoals([newGoal, ...goals]);
    setNewGoalTitle('');
    setNewGoalDate('');
  };

  const updateGoalProgress = (id: string, progress: number) => {
    const newProgress = Math.max(0, Math.min(100, progress));
    setGoals(goals.map(g => g.id === id ? { ...g, progress: newProgress, completed: newProgress === 100 } : g));
    if (selectedGoal && selectedGoal.id === id) {
        setSelectedGoal(prev => prev ? { ...prev, progress: newProgress, completed: newProgress === 100 } : null);
    }
  };

  const updateGoalReminder = (id: string, frequency: 'daily' | 'weekly' | 'none', time?: string) => {
    const updatedGoals = goals.map(g => {
        if (g.id === id) {
            return { ...g, reminderFrequency: frequency, reminderTime: time || g.reminderTime || '09:00' };
        }
        return g;
    });
    setGoals(updatedGoals);
    
    if (selectedGoal && selectedGoal.id === id) {
        setSelectedGoal(prev => prev ? { ...prev, reminderFrequency: frequency, reminderTime: time || prev.reminderTime || '09:00' } : null);
    }
  };

  const deleteGoal = (id: string) => {
    setGoals(goals.filter(g => g.id !== id));
    if (selectedGoal?.id === id) setSelectedGoal(null);
  };

  const startEditingGoal = (goal: Goal) => {
    setEditingGoalId(goal.id);
    setEditGoalTitle(goal.title);
    setEditGoalDate(goal.deadline || '');
    setEditGoalType(goal.type);
  };

  const cancelEditGoal = () => {
    setEditingGoalId(null);
    setEditGoalTitle('');
    setEditGoalDate('');
  };

  const saveEditedGoal = () => {
    if (!editGoalTitle.trim()) return;
    setGoals(goals.map(g => {
      if (g.id === editingGoalId) {
        return {
          ...g,
          title: editGoalTitle,
          deadline: editGoalDate || undefined,
          type: editGoalType
        };
      }
      return g;
    }));
    cancelEditGoal();
  };

  const toggleFavorite = () => {
    if (!affirmation) return;
    const exists = favorites.find(f => f.text === affirmation.text);
    if (exists) {
      setFavorites(favorites.filter(f => f.text !== affirmation.text));
    } else {
      setFavorites([...favorites, { ...affirmation, dateAdded: new Date().toISOString() }]);
    }
  };

  const handleClearChat = () => {
    if (window.confirm("Are you sure you want to clear your conversation history?")) {
      setChatHistory([]);
    }
  };

  // --- Chat Logic ---

  const handleSendMessage = async () => {
    if (!currentChatMessage.trim()) return;
    
    const userText = currentChatMessage.trim();
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: userText,
      timestamp: new Date().toISOString()
    };
    
    setChatHistory(prev => [...prev, userMsg]);
    setCurrentChatMessage('');
    setIsChatLoading(true);

    let aiResponseText = '';

    // Caching: Check if exactly the same message exists in history
    const cachedIndex = chatHistory.findIndex((msg, index) => {
      if (msg.role === 'user' && msg.text.trim().toLowerCase() === userText.toLowerCase()) {
         // Check if the next message is a model response
         const nextMsg = chatHistory[index + 1];
         return nextMsg && nextMsg.role === 'model' && nextMsg.text;
      }
      return false;
    });

    if (cachedIndex !== -1) {
       // Use cached response
       aiResponseText = chatHistory[cachedIndex + 1].text;
       // Artificial delay for better UX
       await new Promise(resolve => setTimeout(resolve, 500));
    } else {
       const lastMood = moodEntries.length > 0 ? moodEntries[moodEntries.length - 1] : undefined;
       aiResponseText = await sendChatMessage(preferences, chatHistory, userMsg.text, lastMood);
    }

    const aiMsg: ChatMessage = {
      id: (Date.now() + 1).toString(),
      role: 'model',
      text: aiResponseText,
      timestamp: new Date().toISOString()
    };
    setChatHistory(prev => [...prev, aiMsg]);
    setIsChatLoading(false);
  };

  // Shared Recording Logic
  const startRecording = async (source: 'chat' | 'journal', onTextReady: (text: string) => void) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64Audio = (reader.result as string).split(',')[1];
          setIsTranscribing(true);
          const transcription = await transcribeAudio(base64Audio);
          if (transcription) {
            onTextReady(transcription);
          }
          setIsTranscribing(false);
          setRecordingSource(null);
        };
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingSource(source);
    } catch (error) {
      console.error("Error accessing microphone:", error);
      alert("Could not access microphone. Please check permissions.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      // recordingSource is reset in onstop
    }
  };

  const completeOnboarding = () => {
    let finalCategories = preferences.categories;
    if (finalCategories.length === 0) {
      finalCategories = [AffirmationCategory.HAPPINESS, AffirmationCategory.GROWTH];
    }
    const updatedPrefs = { ...preferences, categories: finalCategories, hasCompletedOnboarding: true };
    setPreferences(updatedPrefs);
    if (updatedPrefs.homeScreenFocus) setCurrentView(updatedPrefs.homeScreenFocus);
  };

  const handleShare = async (text: string) => {
    if (navigator.share) {
      try { await navigator.share({ title: 'AffirmMe', text: text }); } catch (err) { console.log(err); }
    } else {
      navigator.clipboard.writeText(text);
      alert('Copied to clipboard!');
    }
  };

  const getMoodContextMessage = useCallback(() => {
    if (moodEntries.length === 0) return null;
    const sortedMoods = [...moodEntries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const recentMoods = sortedMoods.slice(-3);
    if (recentMoods.length === 0) return null;

    const avgMood = recentMoods.reduce((acc, curr) => acc + curr.mood, 0) / recentMoods.length;

    if (avgMood >= 4) return "You've been feeling great lately! 🌟";
    if (avgMood >= 3) return "You've been feeling balanced recently. 🌿";
    return "It seems like things have been a bit heavy lately. I'm here. 💙";
  }, [moodEntries]);

  // --- Views ---
  
  const renderOnboardingStep1 = () => (
    <div className="space-y-6 w-full max-w-lg animate-fade-in">
       <div className="text-center mb-8">
         <div className={`inline-flex items-center justify-center p-3 bg-${theme}-50 text-${theme}-600 rounded-xl mb-4`}>
           <User className="w-8 h-8" />
         </div>
         <h2 className="text-2xl font-bold text-slate-900">Tell us about yourself</h2>
         <p className="text-slate-500">This helps us personalize your experience.</p>
       </div>
       <div className="space-y-4">
         <div>
           <label className="block text-sm font-medium text-slate-700 mb-1">First Name *</label>
           <input 
             type="text" 
             value={preferences.name}
             onChange={(e) => setPreferences({...preferences, name: e.target.value})}
             className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
             placeholder="Your name"
           />
         </div>
         <div className="grid grid-cols-2 gap-4">
           <div>
             <label className="block text-sm font-medium text-slate-700 mb-1">Gender (Optional)</label>
             <select 
               value={preferences.gender || ''}
               onChange={(e) => setPreferences({...preferences, gender: e.target.value})}
               className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
             >
               <option value="">Select...</option>
               <option value="Female">Female</option>
               <option value="Male">Male</option>
               <option value="Non-binary">Non-binary</option>
               <option value="Prefer not to say">Prefer not to say</option>
             </select>
           </div>
           <div>
             <label className="block text-sm font-medium text-slate-700 mb-1">Age Range (Optional)</label>
             <select 
               value={preferences.ageRange || ''}
               onChange={(e) => setPreferences({...preferences, ageRange: e.target.value})}
               className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
             >
               <option value="">Select...</option>
               <option value="Under 18">Under 18</option>
               <option value="18-24">18-24</option>
               <option value="25-34">25-34</option>
               <option value="35-44">35-44</option>
               <option value="45+">45+</option>
             </select>
           </div>
         </div>
         <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Preferred Language</label>
             <div className="relative">
                <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <select 
                  value={preferences.language}
                  onChange={(e) => setPreferences({...preferences, language: e.target.value})}
                  className="w-full p-3 pl-10 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
                >
                  <option value="English">English</option>
                  <option value="Spanish">Spanish</option>
                  <option value="French">French</option>
                  <option value="German">German</option>
                  <option value="Portuguese">Portuguese</option>
                </select>
             </div>
         </div>
       </div>
       <Button 
         themeColor={theme} 
         className="w-full mt-6 py-3" 
         onClick={() => setOnboardingStep(2)}
         disabled={!preferences.name}
       >
         Next <ChevronRight className="w-4 h-4" />
       </Button>
    </div>
  );

  const renderOnboardingStep2 = () => (
    <div className="space-y-6 w-full max-w-lg animate-fade-in">
       <div className="text-center mb-8">
         <div className={`inline-flex items-center justify-center p-3 bg-${theme}-50 text-${theme}-600 rounded-xl mb-4`}>
           <Heart className="w-8 h-8" />
         </div>
         <h2 className="text-2xl font-bold text-slate-900">What interests you?</h2>
         <p className="text-slate-500">Select categories for your daily affirmations.</p>
       </div>
       <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[50vh] overflow-y-auto pr-1">
          {Object.values(AffirmationCategory).map((cat) => (
            <button
              key={cat}
              onClick={() => toggleCategory(cat)}
              className={`p-4 rounded-xl border-2 text-left transition-all duration-200 flex items-center justify-between group ${
                preferences.categories.includes(cat)
                  ? `border-${theme}-600 bg-${theme}-50 text-${theme}-700 shadow-sm`
                  : `border-slate-100 bg-white text-slate-600 hover:border-${theme}-200`
              }`}
            >
              <span className="font-medium text-sm">{cat}</span>
              {preferences.categories.includes(cat) && (
                <div className={`w-5 h-5 bg-${theme}-600 rounded-full flex items-center justify-center`}>
                  <Check className="w-3 h-3 text-white" />
                </div>
              )}
            </button>
          ))}
       </div>
       <div className="flex gap-3 pt-4">
         <Button variant="secondary" onClick={() => setOnboardingStep(1)} className="flex-1">Back</Button>
         <Button themeColor={theme} onClick={() => setOnboardingStep(3)} className="flex-1">Next <ChevronRight className="w-4 h-4"/></Button>
       </div>
    </div>
  );

  const renderOnboardingStep3 = () => (
    <div className="space-y-6 w-full max-w-lg animate-fade-in">
       <div className="text-center mb-8">
         <div className={`inline-flex items-center justify-center p-3 bg-${theme}-50 text-${theme}-600 rounded-xl mb-4`}>
           <Target className="w-8 h-8" />
         </div>
         <h2 className="text-2xl font-bold text-slate-900">Set your first goals</h2>
         <p className="text-slate-500">Optional. You can add more later.</p>
       </div>
       <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
          <input 
            type="text" 
            value={newGoalTitle}
            onChange={(e) => setNewGoalTitle(e.target.value)}
            placeholder="I want to..."
            className="w-full p-3 border border-slate-200 rounded-xl outline-none"
          />
          <div className="flex gap-3">
            <select 
              value={newGoalType}
              onChange={(e) => setNewGoalType(e.target.value as GoalType)}
              className="p-3 border border-slate-200 rounded-xl outline-none bg-white text-sm"
            >
              <option value="Short-term">Short-term</option>
              <option value="Long-term">Long-term</option>
            </select>
            <Button themeColor={theme} onClick={handleAddGoal} disabled={!newGoalTitle.trim()} className="flex-1">
              <Plus className="w-4 h-4" /> Add
            </Button>
          </div>
       </div>
       <div className="space-y-2 max-h-[30vh] overflow-y-auto">
          {goals.map(g => (
            <div key={g.id} className="bg-white p-3 rounded-xl border border-slate-100 flex justify-between items-center">
               <span className="font-medium text-slate-700">{g.title}</span>
               <button onClick={() => deleteGoal(g.id)} className="text-red-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
       </div>
       <div className="flex gap-3 pt-4">
         <Button variant="secondary" onClick={() => setOnboardingStep(2)} className="flex-1">Back</Button>
         <Button themeColor={theme} onClick={() => setOnboardingStep(4)} className="flex-1">Next <ChevronRight className="w-4 h-4"/></Button>
       </div>
    </div>
  );

  const renderOnboardingStep4 = () => (
    <div className="space-y-6 w-full max-w-lg animate-fade-in">
       <div className="text-center mb-8">
         <div className={`inline-flex items-center justify-center p-3 bg-${theme}-50 text-${theme}-600 rounded-xl mb-4`}>
           <Layout className="w-8 h-8" />
         </div>
         <h2 className="text-2xl font-bold text-slate-900">Make it yours</h2>
         <p className="text-slate-500">Customize how the app looks and feels.</p>
       </div>
       <div className="space-y-6">
         <div>
            <h3 className="font-medium text-slate-900 mb-3">Choose a Theme</h3>
            <div className="flex flex-wrap gap-3 justify-center">
              {AVAILABLE_THEMES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setPreferences({ ...preferences, themeColor: t.id })}
                  className={`w-10 h-10 rounded-full ${t.class} transition-transform hover:scale-110 ring-2 ring-offset-2 ${theme === t.id ? 'ring-slate-400' : 'ring-transparent'}`}
                />
              ))}
            </div>
         </div>
         <div>
            <h3 className="font-medium text-slate-900 mb-3">Start Screen</h3>
            <div className="grid grid-cols-3 gap-3">
              {[
                { v: View.HOME, l: 'Affirmations', i: Sun },
                { v: View.GOALS, l: 'Goals', i: Target },
                { v: View.JOURNAL, l: 'Journal', i: PenLine }
              ].map(opt => (
                <button
                  key={opt.v}
                  onClick={() => setPreferences({ ...preferences, homeScreenFocus: opt.v })}
                  className={`flex flex-col items-center p-3 rounded-xl border-2 transition-all ${
                    preferences.homeScreenFocus === opt.v
                      ? `border-${theme}-500 bg-${theme}-50 text-${theme}-700`
                      : 'border-slate-100 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <opt.i className="w-6 h-6 mb-2" />
                  <span className="text-xs font-medium">{opt.l}</span>
                </button>
              ))}
            </div>
         </div>
       </div>
       <div className="flex gap-3 pt-8">
         <Button variant="secondary" onClick={() => setOnboardingStep(3)} className="flex-1">Back</Button>
         <Button themeColor={theme} onClick={completeOnboarding} className="flex-1 py-3 shadow-xl">Finish</Button>
       </div>
    </div>
  );

  const renderOnboarding = () => (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-white relative overflow-hidden">
       <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
          <div className={`absolute top-[-10%] right-[-10%] w-96 h-96 bg-${theme}-100 rounded-full blur-3xl opacity-50 transition-colors duration-500`}></div>
          <div className="absolute bottom-[-10%] left-[-10%] w-96 h-96 bg-purple-100 rounded-full blur-3xl opacity-50"></div>
       </div>
       <div className="absolute top-10 left-0 right-0 flex justify-center gap-2 z-10">
          {[1, 2, 3, 4].map(s => (
            <div key={s} className={`h-1 rounded-full transition-all duration-300 ${s <= onboardingStep ? `w-8 bg-${theme}-500` : 'w-4 bg-slate-200'}`}></div>
          ))}
       </div>
       <div className="z-10 w-full flex justify-center">
         {onboardingStep === 1 && renderOnboardingStep1()}
         {onboardingStep === 2 && renderOnboardingStep2()}
         {onboardingStep === 3 && renderOnboardingStep3()}
         {onboardingStep === 4 && renderOnboardingStep4()}
       </div>
    </div>
  );

  const renderCalendar = () => {
    const dates = [];
    const today = new Date();
    for (let i = -3; i <= 3; i++) {
        const d = new Date();
        d.setDate(today.getDate() + i);
        dates.push(d);
    }
    return (
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4 px-2">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Today</h3>
            <div className="flex items-center gap-1 text-orange-500">
                <Flame className="w-5 h-5 fill-current" />
                <span className="font-bold">{displayStreakCount}</span>
            </div>
        </div>
        <div className="flex justify-between items-center bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-x-auto no-scrollbar">
            {dates.map((date, index) => {
                const dateStr = date.toDateString();
                const isToday = dateStr === todayStr;
                const isCompleted = streak.history.includes(dateStr);
                const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
                const dayNum = date.getDate();
                const isSelected = isToday; 
                return (
                    <div key={index} className="flex flex-col items-center gap-2 min-w-[3rem]">
                        <span className={`text-xs font-medium ${isSelected ? `text-${theme}-600 dark:text-${theme}-400 font-bold` : 'text-slate-400'}`}>
                            {dayName}
                        </span>
                        <div className={`
                            relative w-10 h-10 flex items-center justify-center rounded-full text-sm font-bold transition-all
                            ${isSelected 
                                ? `bg-${theme}-600 text-white shadow-lg shadow-${theme}-200/50 scale-110` 
                                : 'text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-700/50'
                            }
                            ${!isSelected && isCompleted ? `ring-2 ring-${theme}-500 ring-offset-2 dark:ring-offset-slate-800` : ''}
                        `}>
                            {dayNum}
                            {!isSelected && isCompleted && (
                                <div className={`absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-${theme}-500`}></div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
      </div>
    );
  };

  const renderWellness = () => (
    <div className="space-y-6 animate-fade-in">
      <PageHeader title="Wellness Library" subtitle="Resources for your mind and soul." />
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="hover:shadow-md transition-shadow cursor-pointer">
          <div className={`w-10 h-10 rounded-full bg-teal-100 dark:bg-teal-900/30 flex items-center justify-center text-teal-600 dark:text-teal-400 mb-4`}>
            <Wind className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-2">Breathing Exercises</h3>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Simple techniques to reduce stress and anxiety in minutes.</p>
        </Card>

        <Card className="hover:shadow-md transition-shadow cursor-pointer">
          <div className={`w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-4`}>
            <Coffee className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-2">Morning Rituals</h3>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Start your day with intention and positivity.</p>
        </Card>

        <Card className="hover:shadow-md transition-shadow cursor-pointer">
          <div className={`w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center text-rose-600 dark:text-rose-400 mb-4`}>
            <Music className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-2">Calming Sounds</h3>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Nature sounds and lo-fi beats for focus and relaxation.</p>
        </Card>
      </div>
    </div>
  );

  const renderHome = () => {
    // Determine if today's intention exists
    const isTodayIntentionSet = dailyIntention?.date === new Date().toDateString();

    return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-start mb-2">
        <div>
           <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">{`Hello, ${preferences.name}`}</h1>
           <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">Here is your daily dose of positivity.</p>
        </div>
        <button 
          onClick={() => setCurrentView(View.CHAT)}
          className={`p-3 bg-${theme}-100 dark:bg-${theme}-900/40 text-${theme}-600 dark:text-${theme}-400 rounded-full hover:bg-${theme}-200 dark:hover:bg-${theme}-900/60 transition-colors`}
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      </div>

      {renderCalendar()}

      {/* Daily Intention Section */}
      {isSettingIntention ? (
        <Card className="mb-6 animate-fade-in">
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-2">
            <Compass className="w-4 h-4" /> Daily Intention
            </h3>
            <div className="flex flex-col gap-3">
                <input 
                type="text" 
                value={intentionInput}
                onChange={(e) => setIntentionInput(e.target.value)}
                placeholder="Today, I will focus on..."
                className="w-full p-3 border border-slate-200 dark:border-slate-700 rounded-xl outline-none bg-slate-50 dark:bg-slate-900 dark:text-white"
                autoFocus
                onKeyDown={(e) => e.key === 'Enter' && handleSaveIntention()}
                />
                <div className="flex justify-between items-center gap-2">
                    <select
                        value={intentionCategory}
                        onChange={(e) => setIntentionCategory(e.target.value)}
                        className="p-2 border border-slate-200 dark:border-slate-700 rounded-xl outline-none bg-white dark:bg-slate-800 text-sm max-w-[60%]"
                    >
                         {Object.values(AffirmationCategory).map((cat) => (
                            <option key={cat} value={cat}>{cat}</option>
                         ))}
                    </select>
                    <div className="flex gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setIsSettingIntention(false)}>Cancel</Button>
                        <Button size="sm" themeColor={theme} onClick={handleSaveIntention}>Save</Button>
                    </div>
                </div>
            </div>
        </Card>
      ) : isTodayIntentionSet && dailyIntention ? (
        <Card className={`mb-6 animate-fade-in border-l-4 border-${theme}-500`}> 
            <div className="flex justify-between items-start">
                <div>
                    <div className="flex items-center gap-2 mb-2">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                <Compass className="w-3 h-3" /> Daily Intention
                        </h3>
                        {dailyIntention.category && (
                             <span className={`text-[10px] px-2 py-0.5 rounded-full bg-${theme}-100 dark:bg-${theme}-900/30 text-${theme}-700 dark:text-${theme}-300 font-medium`}>
                                {dailyIntention.category}
                             </span>
                        )}
                    </div>
                    <p className="text-lg font-medium text-slate-800 dark:text-slate-200">"{dailyIntention.text}"</p>
                </div>
                <button onClick={handleEditIntention} className="text-slate-300 hover:text-slate-500 transition-colors p-1">
                    <Pencil className="w-4 h-4" />
                </button>
            </div>
        </Card>
      ) : (
        <button 
        onClick={() => setIsSettingIntention(true)}
        className="w-full mb-6 p-4 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-600 hover:border-slate-300 dark:hover:text-slate-300 transition-all flex items-center justify-center gap-2 group"
        >
            <div className={`p-2 rounded-full bg-slate-50 dark:bg-slate-800 group-hover:bg-${theme}-50 dark:group-hover:bg-${theme}-900/20 transition-colors`}>
            <Compass className="w-5 h-5" />
            </div>
            <span className="font-medium">Set a daily intention</span>
        </button>
      )}
      
      <div className="relative group">
        <div className={`absolute -inset-1 bg-gradient-to-r from-${theme}-500 to-purple-500 rounded-2xl blur opacity-25 group-hover:opacity-40 transition duration-1000 group-hover:duration-200`}></div>
        <Card className="relative min-h-[300px] flex flex-col justify-center items-center text-center p-8 sm:p-12">
          {isLoadingAffirmation || !affirmation ? (
            <div className={`flex flex-col items-center gap-3 text-${theme}-400`}>
               <RefreshCw className="w-8 h-8 animate-spin" />
               <span className="text-sm font-medium">Consulting the universe...</span>
            </div>
          ) : (
            <>
              <div className={`mb-6 inline-flex items-center justify-center p-3 bg-${theme}-50 dark:bg-${theme}-900/20 text-${theme}-600 dark:text-${theme}-400 rounded-full animate-fade-in`}>
                <Sun className="w-8 h-8" />
              </div>
              <h2 key={affirmation.text} className="text-2xl sm:text-3xl md:text-4xl font-serif font-medium text-slate-800 dark:text-slate-100 leading-relaxed mb-6 animate-fade-in-up">
                "{affirmation.text}"
              </h2>
              {/* Author Section */}
              {affirmation.author && (
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-6 italic animate-fade-in-up delay-100">
                  — {affirmation.author}
                </p>
              )}
              <div className="flex items-center gap-2 mb-8">
                <span className="px-3 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-full text-xs font-medium uppercase tracking-wider">
                  {affirmation.category}
                </span>
              </div>
              
              <button 
                onClick={handleCompleteStreak}
                disabled={isStreakCompletedToday}
                className={`mb-8 flex items-center gap-3 px-6 py-3 rounded-xl border-2 transition-all ${
                  isStreakCompletedToday
                    ? `border-${theme}-500 bg-${theme}-50 dark:bg-${theme}-900/30 text-${theme}-700 dark:text-${theme}-300 cursor-default`
                    : `border-slate-200 dark:border-slate-700 hover:border-${theme}-300 dark:hover:border-${theme}-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800`
                }`}
              >
                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                  isStreakCompletedToday 
                    ? `bg-${theme}-500 border-${theme}-500` 
                    : `border-slate-300 dark:border-slate-600`
                }`}>
                  {isStreakCompletedToday && <Check className="w-4 h-4 text-white" />}
                </div>
                <span className="font-medium">
                  {isStreakCompletedToday ? "Daily dose completed!" : "Mark as read to build streak"}
                </span>
              </button>

              <div className="flex gap-3 flex-wrap justify-center">
                <Button themeColor={theme} variant="secondary" onClick={() => handleShare(`"${affirmation.text}" - AffirmMe App`)}>
                  <Share2 className="w-4 h-4" /> Share
                </Button>
                <Button 
                   themeColor={theme} 
                   variant={favorites.some(f => f.text === affirmation.text) ? "primary" : "secondary"} 
                   onClick={toggleFavorite}
                >
                  <Heart className={`w-4 h-4 ${favorites.some(f => f.text === affirmation.text) ? 'fill-current' : ''}`} /> 
                  {favorites.some(f => f.text === affirmation.text) ? 'Saved' : 'Save'}
                </Button>
                <Button themeColor={theme} variant="ghost" onClick={() => fetchNewAffirmation()}>
                  <RefreshCw className="w-4 h-4" /> New
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button 
            onClick={() => setCurrentView(View.JOURNAL)}
            className="p-6 bg-orange-50 dark:bg-orange-900/10 rounded-2xl border border-orange-100 dark:border-orange-900/30 hover:shadow-md transition-all text-left group"
          >
            <div className="flex items-center gap-3 mb-2 text-orange-700 dark:text-orange-400">
              <PenLine className="w-5 h-5" />
              <h3 className="font-semibold">Daily Reflection</h3>
            </div>
            <p className="text-orange-600/80 dark:text-orange-400/80 text-sm">Clear your mind with today's prompt.</p>
        </button>
        <button 
            onClick={() => setCurrentView(View.CHAT)}
            className="p-6 bg-purple-50 dark:bg-purple-900/10 rounded-2xl border border-purple-100 dark:border-purple-900/30 hover:shadow-md transition-all text-left group"
          >
            <div className="flex items-center gap-3 mb-2 text-purple-700 dark:text-purple-400">
              <MessageCircle className="w-5 h-5" />
              <h3 className="font-semibold">{aiName}</h3>
            </div>
            <p className="text-purple-600/80 dark:text-purple-400/80 text-sm">Chat about your feelings.</p>
        </button>
      </div>
    </div>
  )};

  const renderJournal = () => {
    const filteredEntries = journalEntries.filter(entry => 
      entry.content.toLowerCase().includes(journalSearchQuery.toLowerCase()) || 
      (entry.prompt && entry.prompt.toLowerCase().includes(journalSearchQuery.toLowerCase()))
    );

    return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader title="Journal" subtitle="Reflect on your thoughts and feelings." />
      
      <Card>
        <div className="mb-4">
          <h3 className="font-semibold text-slate-700 dark:text-slate-300 mb-2">
            {editingJournalId ? "Editing Entry" : "Today's Prompt"}
          </h3>
          <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl text-indigo-800 dark:text-indigo-200 italic">
             {isLoadingPrompt ? (
                 <div className="flex items-center gap-2">
                     <Loader2 className="w-4 h-4 animate-spin" /> Generating prompt...
                 </div>
             ) : (
                 journalPrompt || "What is on your mind today?"
             )}
          </div>
          {!editingJournalId && (
            <div className="flex justify-end mt-2">
                <button onClick={fetchNewPrompt} className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1">
                    <RefreshCw className="w-3 h-3" /> New Prompt
                </button>
            </div>
          )}
        </div>
        
        {currentJournalImage && (
            <div className="relative mb-4 w-full h-48 bg-slate-100 dark:bg-slate-900 rounded-xl overflow-hidden group">
              <img src={currentJournalImage} alt="Journal attachment" className="w-full h-full object-cover" />
              <button 
                onClick={() => setCurrentJournalImage(null)}
                className="absolute top-2 right-2 p-1.5 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
        )}

        <div className="relative">
          {isTranscribing && recordingSource === 'journal' && (
              <div className="absolute top-2 right-2 text-xs text-indigo-500 font-medium z-10 flex items-center gap-1 bg-white/90 dark:bg-slate-900/90 p-1 rounded">
                <Loader2 className="w-3 h-3 animate-spin" /> Transcribing...
              </div>
          )}
          <textarea
            className="w-full p-4 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none min-h-[150px] bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400"
            placeholder="Start writing here..."
            value={currentJournalText}
            onChange={(e) => setCurrentJournalText(e.target.value)}
          />
        </div>
        
        <div className="flex justify-between items-center mt-4">
           <div className="flex gap-2">
              <button 
                  onClick={isRecording && recordingSource === 'journal' ? stopRecording : () => startRecording('journal', (text) => setCurrentJournalText(prev => (prev ? prev + ' ' + text : text)))}
                  className={`p-2 rounded-xl transition-all flex items-center gap-2 ${
                    isRecording && recordingSource === 'journal'
                    ? 'bg-red-100 text-red-600 animate-pulse px-4' 
                    : 'text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30'
                  }`}
              >
                  <Mic className="w-5 h-5" />
                  {isRecording && recordingSource === 'journal' && <span className="text-sm font-medium ml-1">Recording...</span>}
              </button>
              
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*"
                onChange={handleImageUpload}
              />
              <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-xl transition-all"
                  title="Attach Image"
              >
                  <ImageIcon className="w-5 h-5" />
              </button>
           </div>
          
          <div className="flex gap-2">
            {editingJournalId && (
                <Button variant="ghost" onClick={handleCancelEditJournal}>
                  Cancel
                </Button>
            )}
            <Button themeColor={theme} onClick={handleSaveJournal} disabled={!currentJournalText.trim() && !currentJournalImage}>
                {editingJournalId ? "Update Entry" : "Save Entry"}
            </Button>
          </div>
        </div>
      </Card>

      <div className="space-y-4">
        <h3 className="font-bold text-xl text-slate-800 dark:text-white">Past Entries</h3>
        
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search entries..."
            value={journalSearchQuery}
            onChange={(e) => setJournalSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400"
          />
        </div>

        {filteredEntries.length === 0 ? (
            <div className="text-center py-10 text-slate-400 dark:text-slate-600">
                <PenLine className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>{journalEntries.length === 0 ? "No entries yet. Start writing today!" : "No entries found matching your search."}</p>
            </div>
        ) : (
            filteredEntries.map((entry) => {
              const isExpanded = expandedEntryId === entry.id;
              const previewText = entry.content.length > 150 && !isExpanded 
                  ? entry.content.substring(0, 150) + "..." 
                  : entry.content;

              return (
              <Card 
                  key={entry.id} 
                  className={`relative group transition-all animate-fade-in cursor-pointer ${isExpanded ? `ring-2 ring-${theme}-500 ring-offset-2 dark:ring-offset-slate-900` : ''}`}
                  onClick={() => setExpandedEntryId(isExpanded ? null : entry.id)}
              >
                  <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-medium text-slate-400">{new Date(entry.date).toLocaleDateString()} • {new Date(entry.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {/* Action Buttons - Always Visible now, with high z-index to ensure clickability */}
                      <div className="flex gap-1 z-20" onClick={(e) => e.stopPropagation()}>
                          <button 
                              onClick={(e) => { 
                                  e.stopPropagation(); 
                                  handleEditJournal(entry); 
                              }}
                              className="p-2 text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition-colors"
                              title="Edit"
                          >
                              <Pencil className="w-4 h-4" />
                          </button>
                          <button 
                              onClick={(e) => { 
                                  e.stopPropagation(); 
                                  handleDeleteJournal(entry.id); 
                              }}
                              className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                              title="Delete"
                          >
                              <Trash2 className="w-4 h-4" />
                          </button>
                      </div>
                  </div>
                  {entry.prompt && (
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2 italic">"{entry.prompt}"</p>
                  )}
                  {entry.image && (
                      <div className={`rounded-xl overflow-hidden mb-4 transition-all ${isExpanded ? '' : 'max-h-32'}`}>
                          <img src={entry.image} alt="Entry attachment" className="w-full h-full object-cover" />
                      </div>
                  )}
                  <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {previewText}
                  </p>
                  {!isExpanded && entry.content.length > 150 && (
                       <span className={`text-xs text-${theme}-500 font-medium mt-2 flex items-center gap-1`}>Read more <ChevronDown className="w-3 h-3"/></span>
                  )}
                  {isExpanded && entry.content.length > 150 && (
                       <span className={`text-xs text-slate-400 font-medium mt-2 flex items-center gap-1`}>Show less <ChevronUp className="w-3 h-3"/></span>
                  )}
              </Card>
              );
            })
        )}
      </div>
    </div>
  )};

  const renderGoals = () => (
    <div className="space-y-6 animate-fade-in">
       <PageHeader title="Goals" subtitle="Track your progress and celebrate wins." />

       <Card>
          <h3 className="font-bold text-lg text-slate-800 dark:text-slate-200 mb-4">Add New Goal</h3>
          <div className="space-y-3">
             <input 
               type="text" 
               value={newGoalTitle}
               onChange={(e) => setNewGoalTitle(e.target.value)}
               placeholder="What do you want to achieve?"
               className="w-full p-3 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-slate-800 dark:text-white"
             />
             <div className="flex flex-col sm:flex-row gap-3">
                <select 
                  value={newGoalType}
                  onChange={(e) => setNewGoalType(e.target.value as GoalType)}
                  className="p-3 border border-slate-200 dark:border-slate-700 rounded-xl outline-none bg-white dark:bg-slate-800 dark:text-white flex-1"
                >
                  <option value="Short-term">Short-term</option>
                  <option value="Long-term">Long-term</option>
                </select>
                <input 
                  type="date"
                  value={newGoalDate}
                  onChange={(e) => setNewGoalDate(e.target.value)}
                  className="p-3 border border-slate-200 dark:border-slate-700 rounded-xl outline-none bg-white dark:bg-slate-800 dark:text-white flex-1"
                />
                <Button themeColor={theme} onClick={handleAddGoal} disabled={!newGoalTitle.trim()}>
                   <Plus className="w-4 h-4" /> Add
                </Button>
             </div>
          </div>
       </Card>

       <div className="space-y-4">
          {goals.length === 0 ? (
              <div className="text-center py-10 text-slate-400 dark:text-slate-600">
                  <Target className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>No goals set yet.</p>
              </div>
          ) : (
              goals.map((goal) => (
                  <Card key={goal.id} className={`${goal.completed ? 'opacity-75' : ''} cursor-pointer hover:shadow-md transition-shadow relative overflow-hidden`} onClick={() => setSelectedGoal(goal)}>
                      <div className="flex justify-between items-start mb-2">
                            <div>
                            <h4 className={`font-bold text-lg ${goal.completed ? 'text-slate-500 line-through' : 'text-slate-800 dark:text-white'}`}>
                                {goal.title}
                            </h4>
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
                                <Badge color={goal.type === 'Long-term' ? 'purple' : 'blue'}>{goal.type}</Badge>
                                {goal.deadline && (
                                    <span className="flex items-center gap-1">
                                        <Calendar className="w-3 h-3" /> {new Date(goal.deadline).toLocaleDateString()}
                                    </span>
                                )}
                            </div>
                            </div>
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                <button onClick={() => deleteGoal(goal.id)} className="p-2 text-slate-400 hover:text-red-500 transition-colors z-10">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                        
                        <div className="mt-4">
                            <div className="flex justify-between text-sm mb-1 text-slate-600 dark:text-slate-400">
                            <span>Progress</span>
                            <span>{goal.progress}%</span>
                            </div>
                            <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div 
                                className={`h-full bg-${theme}-500 transition-all duration-500`} 
                                style={{ width: `${goal.progress}%` }}
                            ></div>
                            </div>
                        </div>
                  </Card>
              ))
          )}
       </div>
    </div>
  );

  const renderGoalDetailOverlay = () => {
    if (!selectedGoal) return null;

    const handleProgressChange = (delta: number) => {
        updateGoalProgress(selectedGoal.id, selectedGoal.progress + delta);
    };

    const radius = 80;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (selectedGoal.progress / 100) * circumference;

    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
                onClick={() => setSelectedGoal(null)}
            ></div>

            {/* Modal Card */}
            <div className={`
                relative w-full max-w-md mx-auto
                bg-slate-900 text-white
                rounded-t-3xl sm:rounded-3xl
                p-6 sm:p-8
                shadow-2xl
                animate-fade-in-up
                overflow-hidden
            `}>
                {/* Background Blur Effect inside card */}
                <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-blue-900/20 to-slate-900/50 pointer-events-none"></div>

                {/* Header */}
                <div className="relative z-10 flex justify-between items-start mb-8">
                    <div>
                        <div className="flex items-center gap-3 mb-1">
                            <div className="p-2 bg-blue-500/20 rounded-xl">
                                <Target className="w-6 h-6 text-blue-400" />
                            </div>
                            <h2 className="text-2xl font-bold">{selectedGoal.title}</h2>
                        </div>
                        <p className="text-slate-400 text-sm ml-1">
                            {selectedGoal.type} • {selectedGoal.deadline ? new Date(selectedGoal.deadline).toLocaleDateString() : 'No deadline'}
                        </p>
                    </div>
                    <div className="flex gap-2">
                         <button className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
                            <BarChart2 className="w-5 h-5 text-blue-400" />
                         </button>
                         <button className="p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors">
                            <MoreHorizontal className="w-5 h-5 text-slate-400" />
                         </button>
                    </div>
                </div>

                {/* Main Progress Display */}
                <div className="relative z-10 flex items-center justify-center gap-6 sm:gap-8 mb-12">
                     {/* Minus Button */}
                     <button 
                        onClick={() => handleProgressChange(-5)}
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-slate-800 flex items-center justify-center text-blue-400 hover:bg-slate-700 active:scale-95 transition-all shadow-lg shadow-black/20"
                     >
                        <Minus className="w-6 h-6 sm:w-8 sm:h-8" />
                     </button>

                     {/* Circular Progress */}
                     <div className="relative">
                        <svg className="w-48 h-48 sm:w-56 sm:h-56 transform -rotate-90">
                            {/* Track */}
                            <circle
                                cx="50%" cy="50%" r={radius}
                                stroke="currentColor"
                                strokeWidth="12"
                                fill="transparent"
                                className="text-slate-800"
                            />
                            {/* Progress */}
                            <circle
                                cx="50%" cy="50%" r={radius}
                                stroke="currentColor"
                                strokeWidth="12"
                                fill="transparent"
                                strokeDasharray={circumference}
                                strokeDashoffset={strokeDashoffset}
                                strokeLinecap="round"
                                className="text-blue-500 transition-all duration-500 ease-out drop-shadow-[0_0_10px_rgba(59,130,246,0.5)]"
                            />
                        </svg>
                        
                        {/* Center Text */}
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-6xl sm:text-7xl font-bold tracking-tighter">
                                {selectedGoal.progress}
                                <span className="text-2xl sm:text-3xl text-slate-500 ml-1">%</span>
                            </span>
                        </div>

                         {/* Target/Streak Icon */}
                         <div 
                            className="absolute top-0 right-0 p-2 bg-slate-800 rounded-full border-4 border-slate-900 shadow-xl"
                            style={{ 
                                top: '10%', 
                                right: '10%'
                            }}
                         >
                            <div className="flex items-center justify-center gap-0.5 w-6 h-6">
                                <Flame className="w-3 h-3 text-orange-500 fill-orange-500" />
                                <span className="text-[10px] font-bold">1</span>
                            </div>
                         </div>
                     </div>

                     {/* Plus Button */}
                     <button 
                        onClick={() => handleProgressChange(5)}
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-blue-600 flex items-center justify-center text-white hover:bg-blue-500 active:scale-95 transition-all shadow-lg shadow-blue-900/50"
                     >
                        <Plus className="w-6 h-6 sm:w-8 sm:h-8" />
                     </button>
                </div>

                {/* Reminder Section */}
                <div className="relative z-10 w-full mb-8">
                    <div className="bg-slate-800/50 rounded-2xl p-4 border border-slate-700/50">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-xl transition-colors ${selectedGoal.reminderFrequency && selectedGoal.reminderFrequency !== 'none' ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-700/30 text-slate-500'}`}>
                                    <Bell className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="font-medium text-white">Reminders</h3>
                                    <p className="text-xs text-slate-400">Stay on track</p>
                                </div>
                            </div>
                            <select
                                value={selectedGoal.reminderFrequency || 'none'}
                                onChange={(e) => updateGoalReminder(selectedGoal.id, e.target.value as any, selectedGoal.reminderTime)}
                                className="bg-slate-900 border border-slate-700 rounded-xl text-sm text-white py-2 px-3 outline-none focus:ring-2 focus:ring-indigo-500/50"
                            >
                                <option value="none">Off</option>
                                <option value="daily">Daily</option>
                                <option value="weekly">Weekly</option>
                            </select>
                        </div>

                        {selectedGoal.reminderFrequency && selectedGoal.reminderFrequency !== 'none' && (
                            <div className="flex items-center justify-between pt-4 border-t border-slate-700/50 animate-fade-in">
                                <span className="text-sm text-slate-300">Time</span>
                                <div className="flex items-center gap-2 bg-slate-900 rounded-lg px-3 py-1.5 border border-slate-700">
                                    <Clock className="w-4 h-4 text-indigo-400" />
                                    <input 
                                        type="time" 
                                        value={selectedGoal.reminderTime || '09:00'}
                                        onChange={(e) => updateGoalReminder(selectedGoal.id, selectedGoal.reminderFrequency!, e.target.value)}
                                        className="bg-transparent text-white text-sm outline-none font-medium"
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer / Back */}
                <div className="relative z-10 flex justify-center">
                    <button 
                        onClick={() => setSelectedGoal(null)}
                        className="p-4 rounded-full bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white transition-colors"
                    >
                        <ChevronDown className="w-6 h-6" />
                    </button>
                </div>
            </div>
        </div>
    );
  };

  const renderMood = () => (
    <div className="space-y-6 animate-fade-in">
      <PageHeader title="Mood Tracker" subtitle="How are you feeling right now?" />
      
      {!recentMoodResponse ? (
        <Card className="text-center py-8">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-6">Select your mood</h3>
            <div className="flex justify-between max-w-sm mx-auto mb-8">
                {[Mood.TERRIBLE, Mood.BAD, Mood.NEUTRAL, Mood.GOOD, Mood.EXCELLENT].map((m) => {
                    const emojis = { [Mood.TERRIBLE]: '😖', [Mood.BAD]: '😞', [Mood.NEUTRAL]: '😐', [Mood.GOOD]: '🙂', [Mood.EXCELLENT]: '😄' };
                    const labels = { [Mood.TERRIBLE]: 'Terrible', [Mood.BAD]: 'Bad', [Mood.NEUTRAL]: 'Okay', [Mood.GOOD]: 'Good', [Mood.EXCELLENT]: 'Great' };
                    return (
                        <button 
                            key={m}
                            onClick={() => setSelectedMood(m)}
                            className={`flex flex-col items-center gap-2 transition-transform hover:scale-110 ${selectedMood === m ? 'scale-125' : 'opacity-70 hover:opacity-100'}`}
                        >
                            <span className="text-4xl">{emojis[m]}</span>
                            <span className="text-xs font-medium text-slate-500">{labels[m]}</span>
                        </button>
                    );
                })}
            </div>
            
            {selectedMood && (
                <div className="animate-fade-in space-y-4 max-w-md mx-auto">
                    <textarea 
                        value={moodNote}
                        onChange={(e) => setMoodNote(e.target.value)}
                        placeholder="Add a note (optional)..."
                        className="w-full p-3 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 dark:bg-slate-800 dark:text-white"
                        rows={3}
                    />
                    <Button themeColor={theme} onClick={saveMoodEntry} className="w-full">
                        Log Mood
                    </Button>
                </div>
            )}
        </Card>
      ) : (
        <Card className="text-center py-10 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-slate-800 dark:to-slate-900 border-indigo-100 dark:border-slate-700">
            <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm text-3xl">
                {selectedMood === Mood.EXCELLENT ? '🌟' : '💙'}
            </div>
            <h3 className="text-xl font-bold text-indigo-900 dark:text-white mb-2">Mood Logged</h3>
            <p className="text-indigo-700 dark:text-slate-300 italic mb-6">"{recentMoodResponse}"</p>
            <Button variant="secondary" onClick={resetMoodSelection}>
                Log Another
            </Button>
        </Card>
      )}

      <div>
         <h3 className="font-bold text-lg text-slate-800 dark:text-white mb-4">Weekly Trend</h3>
         <Card className="h-80">
            <MoodChart data={moodEntries} />
         </Card>
      </div>

      <div className="space-y-4">
        <h3 className="font-bold text-lg text-slate-800 dark:text-white">Recent Logs</h3>
        {moodEntries.slice(-5).reverse().map((entry) => (
            <div key={entry.id} className="flex items-start gap-4 p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xl bg-${theme}-50 dark:bg-slate-700`}>
                     {{[Mood.TERRIBLE]: '😖', [Mood.BAD]: '😞', [Mood.NEUTRAL]: '😐', [Mood.GOOD]: '🙂', [Mood.EXCELLENT]: '😄'}[entry.mood]}
                </div>
                <div>
                    <div className="flex items-baseline gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                            {{[Mood.TERRIBLE]: 'Terrible', [Mood.BAD]: 'Bad', [Mood.NEUTRAL]: 'Okay', [Mood.GOOD]: 'Good', [Mood.EXCELLENT]: 'Great'}[entry.mood]}
                        </span>
                        <span className="text-xs text-slate-400">{new Date(entry.date).toLocaleString()}</span>
                    </div>
                    {entry.note && <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">{entry.note}</p>}
                    {entry.aiResponse && (
                        <div className="mt-2 p-2 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg text-xs text-indigo-700 dark:text-indigo-300 italic border border-indigo-100 dark:border-indigo-900/30">
                           {aiName}: {entry.aiResponse}
                        </div>
                    )}
                </div>
            </div>
        ))}
      </div>
    </div>
  );

  const renderFavorites = () => {
    // Sort logic
    const sortedFavorites = [...favorites].sort((a, b) => {
      switch (favoritesSort) {
        case 'newest':
          // If dateAdded exists, compare dates. Else rely on index (assuming new items added to end, so higher index = newer)
          if (a.dateAdded && b.dateAdded) return new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime();
          // Fallback: If no dates, use original index (reverse for newest)
          return favorites.indexOf(b) - favorites.indexOf(a); 
        case 'oldest':
          if (a.dateAdded && b.dateAdded) return new Date(a.dateAdded).getTime() - new Date(b.dateAdded).getTime();
          return favorites.indexOf(a) - favorites.indexOf(b);
        case 'a-z':
          return a.text.localeCompare(b.text);
        case 'z-a':
          return b.text.localeCompare(a.text);
        default:
          return 0;
      }
    });

    return (
    <div className="space-y-6 animate-fade-in">
       <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">Saved Affirmations</h1>
            <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">Your collection of positive thoughts.</p>
          </div>
          
          {favorites.length > 0 && (
             <div className="flex items-center gap-2 bg-white dark:bg-slate-800 p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 self-start sm:self-center">
                <span className="text-xs font-medium text-slate-500 ml-2 mr-1">Sort by:</span>
                <select 
                   value={favoritesSort}
                   onChange={(e) => setFavoritesSort(e.target.value as any)}
                   className="bg-transparent text-sm font-medium text-slate-700 dark:text-slate-200 outline-none cursor-pointer pr-1"
                >
                   <option value="newest">Newest</option>
                   <option value="oldest">Oldest</option>
                   <option value="a-z">A-Z</option>
                   <option value="z-a">Z-A</option>
                </select>
                <div className="p-1.5 bg-slate-100 dark:bg-slate-700 rounded-lg text-slate-500 dark:text-slate-400">
                   {favoritesSort === 'newest' && <ArrowDownWideNarrow className="w-4 h-4" />}
                   {favoritesSort === 'oldest' && <ArrowUpWideNarrow className="w-4 h-4" />}
                   {favoritesSort === 'a-z' && <ArrowDownAZ className="w-4 h-4" />}
                   {favoritesSort === 'z-a' && <ArrowUpAZ className="w-4 h-4" />}
                </div>
             </div>
          )}
       </div>
       
       {favorites.length === 0 ? (
          <div className="text-center py-20 text-slate-400 dark:text-slate-600">
             <Heart className="w-16 h-16 mx-auto mb-4 opacity-50" />
             <p className="text-lg">No saved affirmations yet.</p>
             <p className="text-sm">Tap the heart icon on the home screen to save one.</p>
          </div>
       ) : (
          <div className="grid grid-cols-1 gap-4">
             {sortedFavorites.map((fav, index) => (
                <Card key={index} className="relative group hover:shadow-md transition-shadow">
                   <p className="text-xl font-serif text-slate-800 dark:text-slate-100 mb-4 pr-8">"{fav.text}"</p>
                   {fav.author && (
                      <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-4 italic">
                        — {fav.author}
                      </p>
                   )}
                   <div className="flex justify-between items-center">
                      <div className="flex items-center gap-3">
                         <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{fav.category}</span>
                         {fav.dateAdded && (
                            <span className="text-[10px] text-slate-300 flex items-center gap-1">
                               <Clock className="w-3 h-3" />
                               {new Date(fav.dateAdded).toLocaleDateString()}
                            </span>
                         )}
                      </div>
                      <div className="flex gap-2">
                         <Button size="sm" variant="secondary" onClick={() => handleShare(`"${fav.text}" - AffirmMe`)}>
                            <Share2 className="w-4 h-4" />
                         </Button>
                         <button 
                            onClick={() => setFavorites(favorites.filter(f => f.text !== fav.text))}
                            className="p-2 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                         >
                            <Trash2 className="w-5 h-5" />
                         </button>
                      </div>
                   </div>
                </Card>
             ))}
          </div>
       )}
    </div>
  )};

  const renderSettings = () => (
    <div className="space-y-6 animate-fade-in">
       <PageHeader title="Settings" subtitle="Customize your experience." />
       
       <Card>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-4">Appearance</h3>
          <div className="space-y-6">
             <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                   <div className="p-2 bg-slate-100 dark:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300">
                      <Moon className="w-5 h-5" />
                   </div>
                   <span className="font-medium text-slate-700 dark:text-slate-200">Dark Mode</span>
                </div>
                <button 
                   onClick={() => setPreferences({ ...preferences, darkMode: !preferences.darkMode })}
                   className={`w-12 h-6 rounded-full transition-colors relative ${preferences.darkMode ? `bg-${theme}-600` : 'bg-slate-200'}`}
                >
                   <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all duration-200 shadow-sm ${preferences.darkMode ? 'left-7' : 'left-1'}`}></div>
                </button>
             </div>
             
             <div>
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">Theme Color</span>
                <div className="flex flex-wrap gap-3">
                   {AVAILABLE_THEMES.map((t) => (
                      <button
                         key={t.id}
                         onClick={() => setPreferences({ ...preferences, themeColor: t.id })}
                         className={`w-8 h-8 rounded-full ${t.class} ring-2 ring-offset-2 dark:ring-offset-slate-800 ${preferences.themeColor === t.id ? 'ring-slate-400' : 'ring-transparent'}`}
                      />
                   ))}
                </div>
             </div>
          </div>
       </Card>

       <Card>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-4">Personalization</h3>
          <div className="space-y-4">
             <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Your Name</label>
                <input 
                   type="text" 
                   value={preferences.name}
                   onChange={(e) => setPreferences({ ...preferences, name: e.target.value })}
                   className="w-full p-3 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 dark:bg-slate-800 dark:text-white"
                />
             </div>
             
             <div>
               <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Affirmation Categories</label>
               <div className="flex flex-wrap gap-2 mt-2">
                 {Object.values(AffirmationCategory).map((cat) => (
                   <button
                     key={cat}
                     onClick={() => toggleCategory(cat)}
                     className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                       preferences.categories.includes(cat)
                         ? `bg-${theme}-50 border-${theme}-200 text-${theme}-700 dark:bg-${theme}-900/30 dark:border-${theme}-800 dark:text-${theme}-300`
                         : 'bg-white border-slate-200 text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400'
                     }`}
                   >
                     {cat}
                   </button>
                 ))}
               </div>
             </div>
          </div>
       </Card>

       <Card className="border-red-100 dark:border-red-900/30">
          <h3 className="font-bold text-lg text-red-600 dark:text-red-400 mb-4">Danger Zone</h3>
          <Button variant="danger" onClick={() => {
             if (window.confirm("Are you sure you want to reset all data? This cannot be undone.")) {
                localStorage.clear();
                window.location.reload();
             }
          }}>
             Reset All Data
          </Button>
       </Card>
    </div>
  );

  const renderChat = () => (
    <div className="flex flex-col h-[calc(100vh-8rem)] lg:h-[calc(100vh-4rem)] bg-white dark:bg-slate-900 rounded-2xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800 animate-fade-in">
       {/* Chat Header */}
       <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-white dark:bg-slate-900 z-10">
          <div className="flex items-center gap-3">
             <div className={`w-10 h-10 rounded-full bg-${theme}-100 dark:bg-${theme}-900/50 flex items-center justify-center text-${theme}-600 dark:text-${theme}-400`}>
                <MessageCircle className="w-6 h-6" />
             </div>
             <div>
                <h2 className="font-bold text-slate-900 dark:text-white">{aiName}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Your AI Companion</p>
             </div>
          </div>
          <button onClick={handleClearChat} className="p-2 text-slate-400 hover:text-red-500 transition-colors" title="Clear chat">
             <Trash2 className="w-5 h-5" />
          </button>
       </div>

       {/* Messages Area */}
       <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-slate-950/50">
          {chatHistory.length === 0 ? (
             <div className="text-center py-10 px-6">
                <div className={`w-16 h-16 bg-${theme}-50 dark:bg-${theme}-900/20 rounded-full flex items-center justify-center mx-auto mb-4 text-${theme}-500`}>
                   <MessageCircle className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2">Start a conversation</h3>
                <p className="text-slate-500 dark:text-slate-400 text-sm max-w-xs mx-auto mb-6">
                   I'm here to listen, offer advice, or just chat about your day.
                </p>
                {getMoodContextMessage() && (
                  <div className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800 p-3 rounded-xl inline-block text-sm text-indigo-700 dark:text-indigo-300">
                    💡 Context: {getMoodContextMessage()}
                  </div>
                )}
             </div>
          ) : (
             chatHistory.map((msg) => (
                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                   <div 
                      className={`max-w-[80%] p-4 rounded-2xl whitespace-pre-wrap ${
                         msg.role === 'user' 
                         ? `bg-${theme}-600 text-white rounded-br-none` 
                         : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 shadow-sm border border-slate-100 dark:border-slate-700 rounded-bl-none'
                      }`}
                   >
                      {msg.text}
                   </div>
                </div>
             ))
          )}
          {isChatLoading && (
             <div className="flex justify-start">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl rounded-bl-none shadow-sm border border-slate-100 dark:border-slate-700 flex items-center gap-2">
                   <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                   <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-75"></div>
                   <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-150"></div>
                </div>
             </div>
          )}
          <div ref={chatEndRef}></div>
       </div>

       {/* Input Area */}
       <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
          {isTranscribing && recordingSource === 'chat' && (
            <div className="text-xs text-indigo-500 font-medium mb-2 flex items-center gap-1">
               <Loader2 className="w-3 h-3 animate-spin" /> Transcribing audio...
            </div>
          )}
          <div className="flex items-end gap-2">
             <div className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center p-1 border border-transparent focus-within:border-indigo-300 dark:focus-within:border-indigo-700 focus-within:ring-2 focus-within:ring-indigo-100 dark:focus-within:ring-indigo-900/30 transition-all">
                <textarea
                   value={currentChatMessage}
                   onChange={(e) => setCurrentChatMessage(e.target.value)}
                   onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                         e.preventDefault();
                         handleSendMessage();
                      }
                   }}
                   placeholder="Type a message..."
                   className="w-full bg-transparent border-none focus:ring-0 p-3 max-h-32 min-h-[44px] resize-none text-slate-800 dark:text-white placeholder-slate-400"
                   rows={1}
                />
                <button 
                  onClick={isRecording && recordingSource === 'chat' ? stopRecording : () => startRecording('chat', (text) => setCurrentChatMessage(prev => (prev ? prev + ' ' + text : text)))}
                  className={`p-2 rounded-xl transition-all ${
                     isRecording && recordingSource === 'chat'
                     ? 'bg-red-100 text-red-600 animate-pulse' 
                     : 'text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/30'
                  }`}
                >
                   <Mic className="w-5 h-5" />
                </button>
             </div>
             <button 
               onClick={handleSendMessage}
               disabled={!currentChatMessage.trim() || isChatLoading}
               className={`p-3 rounded-full bg-${theme}-600 text-white shadow-lg hover:bg-${theme}-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all`}
             >
                <Send className="w-5 h-5" />
             </button>
          </div>
       </div>
    </div>
  );

  // Mobile Navigation (Updated to remove duplicates and fix layout)
  const MobileNav = () => (
    <div className="fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pb-safe z-40 lg:hidden">
      <div className="flex justify-between items-center p-3 px-4 sm:px-6">
        {[
          { view: View.HOME, icon: Home, label: 'Home' },
          { view: View.JOURNAL, icon: PenLine, label: 'Journal' },
          { view: View.CHAT, icon: MessageCircle, label: aiName },
          { view: View.MOOD, icon: Smile, label: 'Mood' },
          { view: View.GOALS, icon: Target, label: 'Goals' },
        ].map((item) => (
          <button
            key={item.view}
            onClick={() => setCurrentView(item.view)}
            className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-colors ${
              currentView === item.view 
              ? `text-${theme}-600 dark:text-${theme}-400 bg-${theme}-50 dark:bg-${theme}-900/30` 
              : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
            }`}
          >
            <item.icon className="w-5 h-5 sm:w-6 sm:h-6" />
            <span className="text-[9px] sm:text-[10px] font-medium">{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  // Desktop Sidebar (Keeps full navigation)
  const Sidebar = () => (
    <div className="hidden lg:flex flex-col w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-screen fixed left-0 top-0 z-40">
      <div className="p-8">
        <div className={`flex items-center gap-3 text-${theme}-600 dark:text-${theme}-400 mb-8`}>
          <Sun className="w-8 h-8 fill-current" />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">AffirmMe</h1>
        </div>
        
        <nav className="space-y-2 mb-8">
          {[
            { view: View.HOME, icon: Home, label: 'Home' },
            { view: View.JOURNAL, icon: PenLine, label: 'Journal' },
            { view: View.CHAT, icon: MessageCircle, label: aiName },
            { view: View.GOALS, icon: Target, label: 'Goals' },
            { view: View.MOOD, icon: Smile, label: 'Mood Tracker' },
            { view: View.FAVORITES, icon: Heart, label: 'Saved' },
            { view: View.WELLNESS, icon: Coffee, label: 'Wellness' },
            { view: View.SETTINGS, icon: SettingsIcon, label: 'Settings' },
          ].map((item) => (
            <button
              key={item.view}
              onClick={() => setCurrentView(item.view)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium ${
                currentView === item.view 
                  ? `bg-${theme}-600 text-white shadow-lg shadow-${theme}-200/50` 
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <item.icon className="w-5 h-5" />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="px-4 py-2 flex items-center gap-3 text-slate-600 dark:text-slate-400">
           <div className={`p-1.5 rounded-full transition-all ${
             isStreakCompletedToday 
               ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-500 drop-shadow-[0_0_5px_rgba(249,115,22,0.5)]' 
               : 'bg-slate-100 dark:bg-slate-800 text-slate-400 animate-shake'
           }`}>
             <Flame className={`w-5 h-5 ${isStreakCompletedToday ? 'fill-current animate-pulse' : ''}`} />
           </div>
           <span className="font-semibold text-sm">{displayStreakCount} Day Streak</span>
        </div>
      </div>
      
      <div className="mt-auto p-8">
        <div className={`bg-${theme}-50 dark:bg-${theme}-900/20 rounded-2xl p-4 text-center`}>
          <p className={`text-sm text-${theme}-900 dark:text-${theme}-200 font-medium mb-2`}>"You are doing great."</p>
          <div className={`h-1 w-12 bg-${theme}-200 dark:bg-${theme}-700 mx-auto rounded-full`}></div>
        </div>
      </div>
    </div>
  );

  const MobileSideMenu = () => (
    <>
      <div 
        className={`fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 transition-opacity duration-300 lg:hidden ${
          isMobileMenuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setIsMobileMenuOpen(false)}
      />
      
      <div 
        className={`fixed top-0 left-0 bottom-0 w-3/4 max-w-xs bg-white dark:bg-slate-900 z-50 shadow-2xl transition-transform duration-300 ease-out lg:hidden flex flex-col ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className={`p-6 bg-${theme}-50 dark:bg-${theme}-900/20`}>
           <div className="flex justify-between items-center mb-6">
              <div className={`p-2 bg-white dark:bg-slate-800 rounded-lg text-${theme}-600`}>
                <Sun className="w-6 h-6" />
              </div>
              <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 hover:bg-black/5 rounded-lg transition-colors dark:text-slate-400">
                <X className="w-5 h-5" />
              </button>
           </div>
           <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">{preferences.name || 'Friend'}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">Keep shining!</p>
           </div>
        </div>

        {/* Streaks Section in Menu */}
        <div className="p-4 mx-4 mt-4 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl shadow-sm">
           <div className="flex items-center gap-3 mb-2">
             <div className={`p-2 rounded-full ${isStreakCompletedToday ? 'bg-orange-100 dark:bg-orange-900/30' : 'bg-slate-100 dark:bg-slate-700'}`}>
                <Flame className={`w-5 h-5 ${isStreakCompletedToday ? 'text-orange-500 fill-orange-500 animate-pulse' : 'text-slate-400'}`} />
             </div>
             <div>
                <span className="block text-2xl font-bold text-slate-900 dark:text-white leading-none">{displayStreakCount}</span>
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Day Streak</span>
             </div>
           </div>
           {!isStreakCompletedToday && (
              <p className="text-xs text-orange-600 dark:text-orange-400 font-medium mt-1">
                Don't break the chain! Complete your daily dose today.
              </p>
           )}
           {isStreakCompletedToday && (
              <p className="text-xs text-green-600 dark:text-green-400 font-medium mt-1">
                Way to go! You're on fire! 🔥
              </p>
           )}
        </div>

        <div className="flex-1 overflow-y-auto py-4">
           {/* Side Menu Sections - Distinct from Bottom Bar */}
           <div className="px-4 space-y-1">
              <p className="px-4 text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Library</p>
              <button 
                  onClick={() => { setCurrentView(View.FAVORITES); setIsMobileMenuOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all font-medium"
              >
                 <Heart className="w-5 h-5" /> Saved Affirmations
              </button>
              <button 
                  onClick={() => { setCurrentView(View.WELLNESS); setIsMobileMenuOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all font-medium"
              >
                 <Coffee className="w-5 h-5" /> Wellness Tips
              </button>
           </div>

           <div className="my-6 border-t border-slate-100 dark:border-slate-800 mx-4"></div>
           
           <div className="px-4 space-y-1">
              <p className="px-4 text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Account</p>
              <button 
                  onClick={() => { setCurrentView(View.SETTINGS); setIsMobileMenuOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all font-medium"
              >
                 <SettingsIcon className="w-5 h-5" /> Settings
              </button>
              <button className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all font-medium">
                 <HelpCircle className="w-5 h-5" /> Help & Support
              </button>
               <button className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 transition-all font-medium">
                 <LogOut className="w-5 h-5" /> Sign Out
              </button>
           </div>
        </div>
        
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 text-center">
           <p className="text-xs text-slate-400">AffirmMe v1.0.0</p>
        </div>
      </div>
    </>
  );

  const MobileHeader = () => (
    <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 z-30 flex items-center px-4 justify-between transition-colors duration-300">
       <button 
         onClick={() => setIsMobileMenuOpen(true)}
         className="p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
       >
         <Menu className="w-6 h-6" />
       </button>
       <span className="font-bold text-lg text-slate-900 dark:text-white">AffirmMe</span>
       <div className={`flex items-center gap-1 transition-all duration-300 ${
           isStreakCompletedToday 
             ? 'text-orange-500 drop-shadow-[0_0_8px_rgba(249,115,22,0.6)]' 
             : 'text-slate-300 dark:text-slate-600 animate-shake'
       }`}>
          <span className="text-xs font-bold">{displayStreakCount}</span>
          <Flame className={`w-5 h-5 ${isStreakCompletedToday ? 'fill-current animate-pulse' : ''}`} />
       </div>
    </div>
  );

  if (!preferences.hasCompletedOnboarding) {
    return renderOnboarding();
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans pb-24 lg:pb-0 lg:pl-64 transition-colors duration-300">
      <Sidebar />
      {currentView === View.HOME && <MobileHeader />}
      <MobileSideMenu />
      
      {/* Goal Overlay */}
      {renderGoalDetailOverlay()}

      <main className={`max-w-3xl mx-auto p-4 sm:p-6 lg:p-8 lg:pt-8 ${currentView === View.HOME ? 'pt-20' : 'pt-8'}`}>
        {currentView === View.HOME && renderHome()}
        {currentView === View.JOURNAL && renderJournal()}
        {currentView === View.GOALS && renderGoals()}
        {currentView === View.MOOD && renderMood()}
        {currentView === View.FAVORITES && renderFavorites()}
        {currentView === View.SETTINGS && renderSettings()}
        {currentView === View.CHAT && renderChat()}
        {currentView === View.WELLNESS && renderWellness()}
      </main>
      <MobileNav />
    </div>
  );
}