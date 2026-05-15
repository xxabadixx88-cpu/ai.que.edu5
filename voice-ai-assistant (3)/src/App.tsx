import React, { useState, useEffect, useRef } from 'react';
import { Mic, Volume2, Square, Loader2, Keyboard, Send } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

type Message = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
};

export default function App() {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [inputText, setInputText] = useState('');
  
  const recognitionRef = useRef<any>(null);
  const synthesisRef = useRef<SpeechSynthesis | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, transcript, isListening]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = false;
        recognitionRef.current.interimResults = true;
        recognitionRef.current.lang = 'ar-SA';

        recognitionRef.current.onresult = (event: any) => {
          let currentTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            currentTranscript += event.results[i][0].transcript;
          }
          setTranscript(currentTranscript);
        };

        recognitionRef.current.onerror = (event: any) => {
          console.error("Speech recognition error", event.error);
          setIsListening(false);
        };

        recognitionRef.current.onend = () => {
          setIsListening(false);
        };
      }
      
      synthesisRef.current = window.speechSynthesis;
    }
    
    return () => {
      if (recognitionRef.current) recognitionRef.current.stop();
      if (synthesisRef.current) synthesisRef.current.cancel();
    };
  }, []);

  useEffect(() => {
    if (!isListening && transcript.trim() !== '') {
      handleProcessText(transcript);
      setTranscript('');
    }
  }, [isListening]);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      if (synthesisRef.current?.speaking) {
         synthesisRef.current.cancel();
         setIsSpeaking(false);
      }
      setTranscript('');
      try {
        recognitionRef.current?.start();
        setIsListening(true);
      } catch (err) {
        console.error("Error starting recognition", err);
      }
    }
  };

  const stopSpeaking = () => {
    if (synthesisRef.current) {
      synthesisRef.current.cancel();
      setIsSpeaking(false);
    }
  };

  const handleProcessText = async (text: string) => {
    if (!text.trim()) return;
    
    const newUserMsg: Message = { id: Date.now().toString() + '-user', role: 'user', text };
    setMessages(prev => [...prev, newUserMsg]);
    setIsProcessing(true);
    setInputText('');

    try {
      const history = messages.map(m => ({ 
        role: m.role as "user" | "assistant", 
        content: m.text 
      }));
      history.push({ role: "user", content: text });

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "خطأ في الاتصال بالخادم" }));
        throw new Error(errorData.error || `خطأ: ${response.status}`);
      }

      const data = await response.json();
      const reply = data.reply || "عذراً، لم أتمكن من الاستجابة.";
      
      const newModelMsg: Message = { id: Date.now().toString() + '-model', role: 'assistant', text: reply };
      setMessages(prev => [...prev, newModelMsg]);
      
      speakResponse(reply);

    } catch (error: any) {
      console.error("Error processing request:", error);
      const errorMsg: Message = { 
        id: Date.now().toString() + '-error', 
        role: 'assistant', 
        text: `Error: ${error.message}`
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsProcessing(false);
    }
  };

  const speakResponse = (text: string) => {
    if (!synthesisRef.current) return;
    synthesisRef.current.cancel(); 
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ar-SA';
    
    // Attempt to select an Arabic voice
    let voices = synthesisRef.current.getVoices();
    let arabicVoice = voices.find(v => v.lang.startsWith('ar'));
    
    // Safari/Chrome sometimes loads voices asynchronously
    if (!arabicVoice) {
      window.speechSynthesis.onvoiceschanged = () => {
        voices = synthesisRef.current!.getVoices();
        arabicVoice = voices.find(v => v.lang.startsWith('ar'));
        if (arabicVoice) utterance.voice = arabicVoice;
        synthesisRef.current!.speak(utterance);
      };
    } else {
      utterance.voice = arabicVoice;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    
    // Only speak now if voices were already loaded
    if (arabicVoice || voices.length > 0) {
       synthesisRef.current.speak(utterance);
    }
  };

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputText.trim() && !isProcessing) {
      handleProcessText(inputText);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#0a0a1a] text-white font-sans selection:bg-cyan-500/30 relative overflow-hidden" dir="rtl">
      {/* Background blobs for Frosted Glass theme */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-purple-600/30 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-blue-600/20 rounded-full blur-[150px]"></div>
        <div className="absolute top-[20%] right-[20%] w-[30%] h-[30%] bg-cyan-500/10 rounded-full blur-[100px]"></div>
      </div>

      {/* Header */}
      <header className="relative z-10 p-4 border-b border-white/10 bg-white/5 backdrop-blur-md sticky top-0 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-tr from-cyan-400 to-purple-500 p-2.5 rounded-2xl flex items-center justify-center border border-white/20">
            <Volume2 className="text-white w-5 h-5" />
          </div>
          <div>
            <h1 className="text-[17px] font-bold tracking-wide text-white leading-tight">مساعد الطالب</h1>
            <p className="text-xs text-white/50 font-medium tracking-wide">الكلية التطبيقية</p>
          </div>
        </div>
        {isProcessing && (
          <div className="flex items-center gap-2 text-sm text-cyan-300 bg-white/10 px-3 py-1.5 rounded-full border border-white/10 backdrop-blur-md shadow-sm">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span className="font-medium">يفكر...</span>
          </div>
        )}
      </header>

      {/* Chat Area */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-8 sm:px-6 md:px-8 space-y-6 scroll-smooth pb-32 border border-[#ffffff]">
        <div className="max-w-3xl mx-auto space-y-6">
          {messages.length === 0 ? (
            <div className="h-[60vh] flex flex-col items-center justify-center space-y-6">
              <div className="relative flex items-center justify-center w-64 h-64 sm:w-80 sm:h-80">
                <div className="absolute w-full h-full rounded-full bg-cyan-500/10 blur-2xl"></div>
                <div className="absolute w-48 h-48 sm:w-64 sm:h-64 rounded-full border border-white/20 animate-pulse bg-white/5"></div>
                <div className="absolute w-32 h-32 sm:w-48 sm:h-48 rounded-full border border-cyan-400/30 bg-gradient-to-br from-cyan-500/20 to-purple-600/20 flex items-center justify-center backdrop-blur-xl shadow-[0_0_50px_rgba(34,211,238,0.3)]">
                  <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-white flex items-center justify-center shadow-lg">
                    <Mic className="w-6 h-6 sm:w-8 sm:h-8 text-[#0a0a1a]" strokeWidth={1.5} />
                  </div>
                </div>
              </div>
              <div className="text-center space-y-2 mt-4 relative z-10">
                <h1 className="text-2xl sm:text-3xl font-light tracking-tight text-white/90">كيف يمكنني مساعدتك؟</h1>
                <p className="text-[14px] sm:text-[15px] text-white/50 max-w-[280px] mx-auto leading-relaxed">
                  أنا أستمع لك وأرد صوتياً لكي لا تضطر إلى النظر للشاشة طوال الوقت.
                </p>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-start' : 'items-end'}`}
              >
                <div className="flex items-center gap-2 mb-1.5 px-1 opacity-60">
                   <span className="text-[11px] font-medium uppercase tracking-wider">{msg.role === 'user' ? 'أنت' : 'المساعد'}</span>
                </div>
                <div
                  className={`max-w-[90%] sm:max-w-[80%] rounded-2xl px-5 py-4 text-[16px] leading-[1.6] tracking-tight backdrop-blur-md
                    ${msg.role === 'user'
                      ? 'bg-white/10 text-white rounded-tr-sm border border-white/20 shadow-sm shadow-black/20'
                      : 'bg-white/5 text-white/90 rounded-tl-sm border border-white/10 shadow-sm shadow-black/20'
                    }
                  `}
                >
                  <p>{msg.text}</p>
                </div>
              </motion.div>
            ))
          )}
          
          {/* Transcript Area (Live preview) */}
          <AnimatePresence>
            {isListening && transcript && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="flex flex-col items-start"
              >
                <div className="flex items-center gap-2 mb-1.5 px-1 opacity-60">
                   <span className="text-[11px] font-medium uppercase tracking-wider text-cyan-400">تحدث الآن...</span>
                </div>
                <div className="max-w-[90%] sm:max-w-[80%] rounded-2xl px-5 py-4 bg-white/10 text-cyan-300 rounded-tr-sm border border-cyan-500/30 backdrop-blur-md shadow-[0_0_15px_rgba(34,211,238,0.1)]">
                  <p className="leading-[1.6] text-[16px] italic opacity-90">{transcript}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          
          <div ref={bottomRef} className="h-8" />
        </div>
      </div>

      {/* Control Area - Fixed at bottom */}
      <div className="fixed z-20 bottom-0 left-0 right-0 p-4 sm:p-6 bg-[#0a0a1a]/40 backdrop-blur-lg border-t border-white/10 pt-6">
        <div className="max-w-3xl mx-auto flex flex-col items-center gap-4">
          
          <div className="flex items-center justify-center gap-4 w-full relative">
            
            {/* Optional Keyboard Input Form */}
            <form onSubmit={handleSubmitText} className="absolute left-0 flex items-center gap-2 max-w-[200px] sm:max-w-[300px] w-full hidden md:flex">
              <div className="relative w-full">
                <input
                  type="text"
                  value={inputText}
                  placeholder="أو اكتب رسالتك..."
                  disabled={isProcessing || isListening}
                  onChange={(e) => setInputText(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 backdrop-blur-md rounded-full py-3 pr-4 pl-12 text-sm text-white focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 disabled:opacity-50 transition-all placeholder-white/40"
                />
                <button 
                  type="submit" 
                  disabled={!inputText.trim() || isProcessing}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-white rounded-full text-[#0a0a1a] disabled:opacity-50 hover:bg-white/90 transition-colors"
                >
                  <Send className="w-3.5 h-3.5 rotate-180" />
                </button>
              </div>
            </form>

            {/* Main Mic Button */}
            <div className="relative group">
              {isListening && (
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1.5, opacity: 0 }}
                  transition={{
                    repeat: Infinity,
                    duration: 2,
                    ease: "easeOut"
                  }}
                  className="absolute inset-0 flex items-center justify-center pointer-events-none"
                >
                  <div className="w-full h-full rounded-full bg-cyan-500/40 blur-xl" />
                </motion.div>
              )}
              
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={toggleListening}
                className={`relative z-10 p-5 sm:p-6 rounded-full shadow-2xl transition-colors duration-300 ${
                  isListening 
                    ? 'bg-red-500/90 hover:bg-red-500 shadow-[0_0_30px_rgba(239,68,68,0.4)] border border-red-400/50 backdrop-blur-md' 
                    : isProcessing
                      ? 'bg-white/5 text-white/50 cursor-not-allowed border border-white/10 backdrop-blur-md'
                      : 'bg-gradient-to-br from-cyan-500 to-purple-600 hover:from-cyan-400 hover:to-purple-500 shadow-[0_0_30px_rgba(34,211,238,0.3)] border border-white/20'
                }`}
                disabled={isProcessing}
              >
                {isListening ? (
                  <Square className="w-8 h-8 text-white fill-current" />
                ) : (
                  <Mic className="w-8 h-8 text-white relative right-[-1px]" />
                )}
              </motion.button>
            </div>

            {/* Stop Speaking Button */}
            {isSpeaking && (
              <motion.button
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={stopSpeaking}
                className="absolute right-0 bg-white/10 hover:bg-white/20 backdrop-blur-md p-3.5 rounded-full text-rose-400 transition-all shadow-[0_0_15px_rgba(239,68,68,0.2)] border border-rose-500/30"
                title="إيقاف التحدث"
              >
                <Volume2 className="w-5 h-5" />
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
                </span>
              </motion.button>
            )}

            {/* Input field for small screens when not listening */}
            <form onSubmit={handleSubmitText} className="absolute left-0 flex items-center md:hidden transition-opacity">
               <button type="button" onClick={() => {
                 const text = prompt("اكتب رسالتك:");
                 if(text && text.trim()) handleProcessText(text);
               }} className="p-3.5 rounded-full bg-white/10 backdrop-blur-md text-white/70 border border-white/20 hover:bg-white/20 shadow-sm">
                 <Keyboard className="w-5 h-5" />
               </button>
            </form>
          </div>

          <p className="text-xs font-medium text-white/40 tracking-wide uppercase mt-2">
            {isListening ? "يستمع لك... اضغط للإنهاء" : "اضغط على الميكروفون للبدء"}
          </p>

        </div>
      </div>
    </div>
  );
}
