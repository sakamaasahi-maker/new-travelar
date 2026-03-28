"use client";

import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { FaGoogle, FaBolt, FaMapMarkedAlt, FaPaperPlane, FaPlus, FaArrowLeft, FaSuitcase, FaClock, FaSignOutAlt, FaFilePdf, FaCalendarPlus, FaCog, FaTimes, FaEdit, FaTrash, FaBars, FaChevronLeft } from "react-icons/fa";
import styles from "./page.module.css";
import { auth, db, googleProvider, isFirebaseConfigured } from "@/lib/firebase";
import { signInWithPopup, signOut, onAuthStateChanged, User } from "firebase/auth";
import { collection, doc, setDoc, getDocs, deleteDoc, getDoc } from "firebase/firestore";
import { AppState, ChatMessage, ProjectData, ChatSession, UserSettings, Toast } from "../types";

const DEFAULT_SETTINGS: UserSettings = {
  theme: "monotone",
  colorScheme: "system",
  fontSize: "medium",
  calendarId: "primary",
  defaultReminderMinutes: 30,
  enableNotifications: true,
};

// Lazy Loaded Components
const Onboarding = lazy(() => import("../components/Onboarding"));
const ModeSelection = lazy(() => import("../components/ModeSelection"));
const ProjectDashboard = lazy(() => import("../components/ProjectDashboard"));
const ProjectCreateForm = lazy(() => import("../components/ProjectCreateForm"));
const SettingsOverlay = lazy(() => import("../components/SettingsOverlay"));
const ToastContainer = lazy(() => import("../components/ToastContainer"));
const MessageWithMap = lazy(() => import("../components/MessageWithMap"));

export const GMAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY && !process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY.includes("your") 
  ? process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY 
  : "";

export default function Home() {
  const [appState, setAppState] = useState<AppState>("onboarding");
  const [user, setUser] = useState<User | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [userSettings, setUserSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [toasts, setToasts] = useState<Toast[]>([]);
  
  const [input, setInput] = useState("");
  const [aiMode, setAiMode] = useState<"fast" | "thinking">("fast");
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{lat: number, lng: number} | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, chatId: string } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (message: string, type: "success" | "error" | "info" = "info") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleContextMenu = (e: React.MouseEvent, chatId: string) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, chatId });
  };

  useEffect(() => {
    const handleClick = () => setContextMenu(null);
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, []);

  const deleteChat = async (chatId: string) => {
    if (!user || !isFirebaseConfigured) return;
    if (confirm("このチャット履歴を削除してもよろしいですか？")) {
      try {
        await deleteDoc(doc(db, "users", user.uid, "quickChats", chatId));
        setQuickChats(prev => prev.filter(c => c.id !== chatId));
        if (currentQuickChatId === chatId) setCurrentQuickChatId(null);
      } catch (e) {
        console.error("Delete failed", e);
      }
    }
  };

  const renameChat = async (chatId: string) => {
    const chat = quickChats.find(c => c.id === chatId);
    if (!chat || !user || !isFirebaseConfigured) return;
    const newTitle = prompt("新しい名前を入力してください", chat.title);
    if (newTitle && newTitle.trim()) {
      const updatedChat = { ...chat, title: newTitle.trim() };
      setQuickChats(prev => prev.map(c => c.id === chatId ? updatedChat : c));
      await saveQuickChat(updatedChat);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const requestLocation = () => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
          console.log("Location auto-acquired:", position.coords.latitude, position.coords.longitude);
        },
        (error) => {
          console.error("Error auto-getting location", error);
        }
      );
    }
  };

  useEffect(() => {
    if (user) {
      requestLocation();
    }
  }, [user]);

  // 設定のテーマを反映
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", userSettings.theme);
    root.setAttribute("data-font-size", userSettings.fontSize);
    
    if (userSettings.colorScheme === "system") {
      root.removeAttribute("data-color-scheme");
    } else {
      root.setAttribute("data-color-scheme", userSettings.colorScheme);
    }
  }, [userSettings]);
  
  // Quick Mode State
  const [quickChats, setQuickChats] = useState<ChatSession[]>([]);
  const [currentQuickChatId, setCurrentQuickChatId] = useState<string | null>(null);

  // Project Mode State
  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [currentProject, setCurrentProject] = useState<ProjectData | null>(null);
  const [projectMessages, setProjectMessages] = useState<Record<string, ChatMessage[]>>({});
  
  // New Project Form State
  const [newProjectForm, setNewProjectForm] = useState({ name: "", destination: "", dates: "", members: "" });

  const messages = appState === "quick_chat" && currentQuickChatId 
    ? (quickChats.find(c => c.id === currentQuickChatId)?.messages || [])
    : appState === "project_chat" && currentProject
    ? (projectMessages[currentProject.id] || [])
    : [];

  useEffect(() => {
    scrollToBottom();
  }, [messages, isChatLoading]);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          // 設定の読み込み
          const settingsRef = doc(db, "users", currentUser.uid, "settings", "general");
          const settingsSnap = await getDoc(settingsRef);
          if (settingsSnap.exists()) {
            setUserSettings(settingsSnap.data() as UserSettings);
          } else {
            const localSettings = localStorage.getItem("traveler_settings");
            if (localSettings) {
              setUserSettings(JSON.parse(localSettings));
            }
          }

          const qcRef = collection(db, "users", currentUser.uid, "quickChats");
          const qcSnap = await getDocs(qcRef);
          setQuickChats(qcSnap.docs.map(d => d.data() as ChatSession).sort((a,b) => b.updatedAt - a.updatedAt));
          
          const projRef = collection(db, "users", currentUser.uid, "projects");
          const projSnap = await getDocs(projRef);
          setProjects(projSnap.docs.map(d => d.data() as ProjectData));
          
          const msgRef = collection(db, "users", currentUser.uid, "projectMessages");
          const msgSnap = await getDocs(msgRef);
          const loadedMsgs: Record<string, ChatMessage[]> = {};
          msgSnap.docs.forEach(d => {
            loadedMsgs[d.id] = d.data().messages;
          });
          setProjectMessages(loadedMsgs);
          
          setAppState("mode_selection");
          setIsLoadingHistory(false);
        } catch (e) {
          console.error("Failed to load data from Firestore", e);
          setIsLoadingHistory(false);
        }
      } else {
        setAppState("onboarding");
      }
    });
    return () => unsubscribe();
  }, []);

  const saveQuickChat = async (chat: ChatSession) => {
    if (user && isFirebaseConfigured) {
      await setDoc(doc(db, "users", user.uid, "quickChats", chat.id), chat);
    }
  };
  
  const saveProject = async (proj: ProjectData) => {
    if (user && isFirebaseConfigured) {
      await setDoc(doc(db, "users", user.uid, "projects", proj.id), proj);
    }
  };

  const saveProjectMessages = async (projId: string, msgs: ChatMessage[]) => {
    if (user && isFirebaseConfigured) {
      await setDoc(doc(db, "users", user.uid, "projectMessages", projId), { messages: msgs });
    }
  };

  const saveSettings = async (settings: UserSettings) => {
    setUserSettings(settings);
    localStorage.setItem("traveler_settings", JSON.stringify(settings));
    if (user && isFirebaseConfigured) {
      try {
        await setDoc(doc(db, "users", user.uid, "settings", "general"), settings);
        showToast("設定を保存しました", "success");
      } catch (e) {
        showToast("設定の保存に失敗しました", "error");
      }
    }
  };

  const handleLogin = async () => {
    if (isFirebaseConfigured) {
      try {
        await signInWithPopup(auth, googleProvider);
      } catch (error) {
        console.error("Login failed", error);
      }
    } else {
      setUser({ uid: "mock-user", displayName: "Mock User (No DB)" } as any);
      setAppState("mode_selection");
    }
  };

  const handleLogout = async () => {
    if (isFirebaseConfigured) {
      await signOut(auth);
    } else {
      setUser(null);
      setQuickChats([]);
      setProjects([]);
      setProjectMessages({});
      setAppState("onboarding");
    }
  };

  const handleCreateNewQuickChat = () => {
    const newId = Date.now().toString();
    const newChat: ChatSession = {
      id: newId,
      title: "新しいクイックチャット",
      messages: [{ id: "1", role: "ai", content: `こんにちは。クイックモードですね。半日や1日規模のお気軽なお出かけや遊びの計画を立てましょう。\n\nまずは、どこで何をしたいか、または一緒に行く方との簡単なご希望をお聞かせください。` }],
      updatedAt: Date.now()
    };
    setQuickChats(prev => [newChat, ...prev]);
    saveQuickChat(newChat);
    setCurrentQuickChatId(newId);
    setAppState("quick_chat");
  };

  const handleSendMessage = async (mode: "quick" | "project") => {
    if (!input.trim()) return;

    const userMessage: ChatMessage = { id: Date.now().toString(), role: "user", content: selectedImage ? `![image](${selectedImage})\n${input}` : input };
    const currentMsgs = [...messages, userMessage];
    
    const imageToSend = selectedImage;
    setSelectedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setInput("");
    setIsChatLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          messages: currentMsgs, 
          mode, 
          aiMode, 
          userLocation,
          image: imageToSend 
        }),
      });

      if (!response.ok) throw new Error("APIError");
      
      const data = await response.json();
      const aiMsg: ChatMessage = { id: (Date.now() + 1).toString(), role: "ai", content: data.content };
      
      if (data.content.includes("[CALENDAR_EXPORT]")) {
        handleExportCalendar(mode);
      }
      
      if (mode === "quick" && currentQuickChatId) {
        setQuickChats(prev => {
          const next = prev.map(c => c.id === currentQuickChatId ? { ...c, messages: [...currentMsgs, aiMsg], updatedAt: Date.now() } : c);
          const updated = next.find(c => c.id === currentQuickChatId);
          if (updated) saveQuickChat(updated);
          return next;
        });
      } else if (mode === "project" && currentProject) {
        setProjectMessages(prev => {
          const next = { ...prev, [currentProject.id]: [...currentMsgs, aiMsg] };
          saveProjectMessages(currentProject.id, next[currentProject.id]);
          return next;
        });
      }
    } catch (error) {
      console.error("Chat Error:", error);
      showToast("メッセージの送信に失敗しました。ネットワークを確認してください。", "error");
      const errorMsg: ChatMessage = { id: (Date.now() + 1).toString(), role: "ai", content: "エラーが発生しました。もう一度お試しください。" };
      if (mode === "quick" && currentQuickChatId) {
        setQuickChats(prev => prev.map(c => c.id === currentQuickChatId ? { ...c, messages: [...currentMsgs, errorMsg] } : c));
      } else if (mode === "project" && currentProject) {
        setProjectMessages(prev => ({ ...prev, [currentProject.id]: [...currentMsgs, errorMsg] }));
      }
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleCreateProjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newProj: ProjectData = {
      id: Date.now().toString(),
      ...newProjectForm
    };
    setProjects(prev => [...prev, newProj]);
    saveProject(newProj);
    setCurrentProject(newProj);
    
    const initialMsgs: ChatMessage[] = [{
      id: "1",
      role: "ai",
      content: `プロジェクト「${newProj.name}」を作成しました。\n行き先：${newProj.destination}\n日程：${newProj.dates}\n人数：${newProj.members}\n\nこの情報をもとに、さらに詳細な行動計画や宿泊施設、交通手段などを一緒に決めていきましょう。\nまずは、今回の旅行で一番楽しみにしているテーマや、どうしても行きたい場所などがあれば教えてください。`
    }];
    setProjectMessages(prev => ({ ...prev, [newProj.id]: initialMsgs }));
    saveProjectMessages(newProj.id, initialMsgs);
    
    setNewProjectForm({ name: "", destination: "", dates: "", members: "" });
    setAppState("project_chat");
  };

  const handleExportPDF = (type: "project" | "quick") => {
    import("html2pdf.js").then((html2pdf) => {
      const element = document.getElementById(type === "project" ? "project-content" : "quick-content");
      if (element) {
        const opt: any = {
          margin: 10,
          filename: `${type === "project" ? currentProject?.name || '旅行プラン' : 'クイックプラン'}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2 },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };
        (html2pdf as any).default().set(opt).from(element).save().then(() => {
          showToast("PDFを保存しました", "success");
        }).catch((err: any) => {
          console.error("PDF Export failed", err);
          showToast("PDFの生成に失敗しました", "error");
        });
      }
    });
  };

  const handleExportCalendar = async (type: "project" | "quick") => {
    setIsChatLoading(true);
    try {
      const targetMsgs = type === "project" && currentProject ? projectMessages[currentProject.id] :
                         type === "quick" && currentQuickChatId ? quickChats.find(c => c.id === currentQuickChatId)?.messages : [];
      if (!targetMsgs || targetMsgs.length === 0) return;
      
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: targetMsgs,
          projectDates: type === "project" ? currentProject?.dates : undefined
        }),
      });
      
      const result = await res.json();
      
      if (!res.ok) {
        if (result.error === "GAS_URL_NOT_CONFIGURED") {
          throw new Error("GAS連携URLが未設定です。ガイドを参照し NEXT_PUBLIC_GAS_WEBAPP_URL を設定してください。");
        }
        throw new Error(result.error || "API Error");
      }
      
      if (result.success) {
        showToast("カレンダーに登録しました！", "success");
      } else {
        throw new Error(result.error || "GAS側での登録に失敗しました");
      }
      
    } catch (e: any) {
      console.error(e);
      showToast(e.message || "予期せぬエラーが発生しました。", "error");
    } finally {
      setIsChatLoading(false);
    }
  };

  return (
    <main className={styles.main}>
      <Suspense fallback={<div className={styles.loadingOverlay}>Loading...</div>}>
        {appState !== "onboarding" && (
        <button className={styles.settingsBtn} onClick={() => setIsSettingsOpen(true)}>
          <FaCog size={24} />
        </button>
      )}

      {isSettingsOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsSettingsOpen(false)}>
          <div className={`glass ${styles.modalContent}`} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2 style={{ fontSize: '1.2rem', margin: 0 }}>⚙️ 設定</h2>
              <button className={styles.iconButton} onClick={() => setIsSettingsOpen(false)}><FaTimes /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ background: 'var(--border)', padding: '1rem', borderRadius: '8px' }}>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>アカウント情報</p>
                {user ? (
                  <>
                    <p style={{ fontWeight: 'bold', marginBottom: '1rem' }}>{user.displayName || user.email || 'ゲスト'}</p>
                    <button className="btn-secondary" style={{ width: '100%', padding: '0.8rem' }} onClick={() => { handleLogout(); setIsSettingsOpen(false); }}>
                      <FaSignOutAlt style={{ marginRight: '0.5rem' }} /> ログアウト
                    </button>
                  </>
                ) : (
                  <p style={{ fontSize: '0.9rem' }}>ログインしていません</p>
                )}
              </div>
              <div style={{ background: 'var(--border)', padding: '1rem', borderRadius: '8px' }}>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>アプリ情報</p>
                <p style={{ fontSize: '0.85rem' }}>Traveler v1.1<br/>AI Travel Planner</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {appState === "onboarding" && (
        <Onboarding onLogin={handleLogin} isFirebaseConfigured={isFirebaseConfigured} hasGmapsKey={!!GMAPS_KEY} />
      )}

      {appState === "mode_selection" && (
        <ModeSelection 
          quickChats={quickChats} 
          onSelectQuick={quickChats.length > 0 ? () => setAppState("quick_chat") : handleCreateNewQuickChat} 
          onSelectProject={() => setAppState("project_dashboard")} 
        />
      )}

      {/* QUICK CHAT UI WITH SIDEBAR */}
      {appState === "quick_chat" && (
        <div className={`fade-in ${styles.quickChatLayout}`}>
          {isSidebarOpen && <div className={styles.sidebarOverlay} onClick={() => setIsSidebarOpen(false)} />}
          <aside className={`${styles.sidebar} ${isSidebarOpen ? styles.open : ""}`}>
            <div className={styles.sidebarHeader}>
              <button className={styles.iconButton} onClick={() => setAppState("mode_selection")}><FaArrowLeft /></button>
              <h3 style={{ marginLeft: "1rem", flex: 1, fontSize: "1rem" }}>履歴</h3>
              <button className={styles.iconButton} onClick={handleCreateNewQuickChat} title="新しいチャット"><FaPlus /></button>
            </div>
            <div className={styles.historyList}>
              {isLoadingHistory ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <div key={`skeleton-${i}`} className={`${styles.historyItem} ${styles.skeleton}`} style={{ height: '48px', marginBottom: '8px' }}></div>
                ))
              ) : quickChats.length === 0 ? (
                <div style={{ padding: '1rem', color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center' }}>履歴がありません</div>
              ) : (
                quickChats.map(chat => (
                  <div 
                    key={chat.id} 
                    className={`${styles.historyItem} ${currentQuickChatId === chat.id ? styles.active : ""}`} 
                    onClick={() => setCurrentQuickChatId(chat.id)}
                    onContextMenu={(e) => handleContextMenu(e, chat.id)}
                  >
                    <div className={styles.historyTitle}><FaClock style={{ marginRight: "0.5rem", color: "var(--text-muted)", verticalAlign: "middle" }}/>{chat.title}</div>
                    <div className={styles.historyDate}>{new Date(chat.updatedAt).toLocaleString()}</div>
                  </div>
                ))
              )}
            </div>
          </aside>

          {contextMenu && (
            <div className={styles.contextMenu} style={{ top: contextMenu.y, left: contextMenu.x }}>
              <div className={styles.contextMenuItem} onClick={() => renameChat(contextMenu.chatId)}>
                <FaEdit size={14} /> 名前を変更
              </div>
              <div className={`${styles.contextMenuItem} ${styles.delete}`} onClick={() => deleteChat(contextMenu.chatId)}>
                <FaTrash size={14} /> 削除
              </div>
            </div>
          )}
          
          <div className={styles.chatContainer}>
            <header className={`glass ${styles.chatHeader}`}>
              <button className={styles.menuButton} onClick={() => setIsSidebarOpen(true)}>
                <FaBars size={20} />
              </button>
              <h2 style={{ flex: 1, fontSize: "1.1rem" }}>Lightning <span className={styles.modeBadge}>Mode</span></h2>
              <button className={styles.iconButton} style={{ marginRight: '0.5rem' }} onClick={() => handleExportPDF("quick")} title="PDF保存">
                <FaFilePdf />
              </button>
              <div className={styles.aiModeToggle}>
                <div className={`${styles.toggleOption} ${aiMode === 'fast' ? styles.active : ''}`} onClick={() => setAiMode("fast")}>高速</div>
                <div className={`${styles.toggleOption} ${aiMode === 'thinking' ? styles.active : ''}`} onClick={() => setAiMode("thinking")}>思考</div>
              </div>
            </header>
            
            <div className={styles.chatMessages} id="quick-content">
              {messages.map((msg) => (
                <div key={msg.id} className={`${styles.messageWrapper} ${msg.role === "user" ? styles.messageUser : styles.messageAi}`}>
                <div className={`${styles.messageBubble} ${msg.role === "user" ? styles.bubbleUser : styles.bubbleAi}`}>
                  {msg.role === "user" ? msg.content : <MessageWithMap content={msg.content} />}
                </div>
              </div>
            ))}
            {isChatLoading && (
              <div className={`${styles.messageWrapper} ${styles.messageAi}`}>
                <div className={`${styles.messageBubble} ${styles.bubbleAi} ${styles.loadingBubble}`}>
                  <div className={styles.typingDots}>
                    <span></span><span></span><span></span>
                  </div>
                </div>
              </div>
            )}
          </div>

            <div className={styles.chatInputWrapper}>
              {selectedImage && (
                <div className={styles.imagePreviewContainer}>
                  <img src={selectedImage} alt="Preview" className={styles.imagePreview} />
                  <button className={styles.previewClose} onClick={() => setSelectedImage(null)}><FaTimes /></button>
                </div>
              )}
              <div className={`glass ${styles.chatInputContainer}`}>
                <label className={styles.iconButton} style={{ cursor: 'pointer' }}>
                  <FaPlus size={18} />
                  <input type="file" accept="image/*" hidden onChange={handleImageSelect} />
                </label>
                <input type="text" placeholder="メッセージを入力..." value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSendMessage("quick")} className={styles.chatInput} />
                <button className={styles.sendButton} onClick={() => handleSendMessage("quick")}><FaPaperPlane /></button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PROJECT DASHBOARD */}
      {appState === "project_dashboard" && (
        <ProjectDashboard 
          projects={projects} 
          onBack={() => setAppState("mode_selection")} 
          onCreateNew={() => setAppState("project_create")} 
          onSelectProject={(proj) => {
            setCurrentProject(proj);
            setAppState("project_chat");
          }} 
        />
      )}

      {/* PROJECT CREATE FORM */}
      {appState === "project_create" && (
        <ProjectCreateForm 
          onSubmit={(data) => {
            const newProj: ProjectData = { id: Date.now().toString(), ...data };
            setProjects(prev => [...prev, newProj]);
            saveProject(newProj);
            setCurrentProject(newProj);
            const initialMsgs: ChatMessage[] = [{
              id: "1",
              role: "ai",
              content: `プロジェクト「${newProj.name}」を作成しました。\n行き先：${newProj.destination}\n日程：${newProj.dates}\n人数：${newProj.members}\n\nこの情報をもとに詳細な計画を立てていきましょう。`
            }];
            setProjectMessages(prev => ({ ...prev, [newProj.id]: initialMsgs }));
            saveProjectMessages(newProj.id, initialMsgs);
            setAppState("project_chat");
          }} 
          onCancel={() => setAppState("project_dashboard")} 
        />
      )}

      {/* PROJECT CHAT */}
      {appState === "project_chat" && (
        <div className={`fade-in ${styles.chatContainer}`}>
          <header className={`glass ${styles.chatHeader}`}>
            <button className={styles.iconButton} onClick={() => setAppState("project_dashboard")}><FaArrowLeft /></button>
            <div style={{ marginLeft: "1rem", flex: 1 }}>
              <h2 style={{ fontSize: "1.1rem" }}>{currentProject?.name} <span className={styles.modeBadge}>Project</span></h2>
              <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>{currentProject?.destination} • {currentProject?.dates}</p>
            </div>
            <button className={styles.iconButton} style={{ marginRight: '1rem' }} onClick={() => handleExportPDF("project")} title="PDF保存">
              <FaFilePdf />
            </button>
            <div className={styles.aiModeToggle}>
              <div className={`${styles.toggleOption} ${aiMode === 'fast' ? styles.active : ''}`} onClick={() => setAiMode("fast")}>高速</div>
              <div className={`${styles.toggleOption} ${aiMode === 'thinking' ? styles.active : ''}`} onClick={() => setAiMode("thinking")}>思考</div>
            </div>
          </header>
          
          <div className={styles.chatMessages} id="project-content">
            {messages.map((msg) => (
              <div key={msg.id} className={`${styles.messageWrapper} ${msg.role === "user" ? styles.messageUser : styles.messageAi}`}>
                <div className={`${styles.messageBubble} ${msg.role === "user" ? styles.bubbleUser : styles.bubbleAi}`}>
                  {msg.role === "user" ? msg.content : <MessageWithMap content={msg.content} />}
                </div>
              </div>
            ))}
            {isChatLoading && (
              <div className={`${styles.messageWrapper} ${styles.messageAi}`}>
                <div className={`${styles.messageBubble} ${styles.bubbleAi} ${styles.loadingBubble}`}>
                  <div className={styles.typingDots}>
                    <span></span><span></span><span></span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className={styles.chatInputWrapper}>
            {selectedImage && (
              <div className={styles.imagePreviewContainer}>
                <img src={selectedImage} alt="Preview" className={styles.imagePreview} />
                <button className={styles.previewClose} onClick={() => setSelectedImage(null)}><FaTimes /></button>
              </div>
            )}
            <div className={`glass ${styles.chatInputContainer}`}>
              <label className={styles.iconButton} style={{ cursor: 'pointer' }}>
                <FaPlus size={18} />
                <input type="file" accept="image/*" hidden onChange={handleImageSelect} />
              </label>
              <input type="text" placeholder="詳細な要求や質問を入力..." value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSendMessage("project")} className={styles.chatInput} />
              <button className={styles.sendButton} onClick={() => handleSendMessage("project")}><FaPaperPlane /></button>
            </div>
          </div>
        </div>
      )}
      <SettingsOverlay 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        userSettings={userSettings} 
        saveSettings={saveSettings} 
      />

      <ToastContainer toasts={toasts} />
      </Suspense>
    </main>
  );
}

