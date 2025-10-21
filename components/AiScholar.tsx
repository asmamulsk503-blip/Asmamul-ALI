import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage, MessageAuthor, Conversation } from '../types';
import { generateChatResponse, generateConversationSummary } from '../services/geminiService';
import LoadingSpinner from './LoadingSpinner';
import { BrainCircuit, Send, User, Bot, Paperclip, BoldIcon, ItalicIcon, ListIcon, PlusCircle, Trash2 } from '../Icons';
import { useLanguage } from '../contexts/LanguageContext';
import { translations } from '../translations';

const SimpleMarkdown: React.FC<{ text: string }> = ({ text }) => {
  const formatText = (txt: string) => {
    // Basic formatting for bold and italics
    let processedText = txt
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>');

    const lines = processedText.split('\n');
    let html = '';
    let inList = false;

    for (const line of lines) {
      if (line.startsWith('- ')) {
        if (!inList) {
          html += '<ul>';
          inList = true;
        }
        html += `<li>${line.substring(2)}</li>`;
      } else {
        if (inList) {
          html += '</ul>';
          inList = false;
        }
        // Treat non-empty lines as paragraphs to handle newlines correctly.
        if (line.trim()) {
            html += `<p>${line}</p>`;
        }
      }
    }

    if (inList) {
      html += '</ul>';
    }

    return { __html: html };
  };

  return <div className="prose prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={formatText(text)} />;
};


const AiScholar: React.FC = () => {
  const { t } = useLanguage();
  
  const initialMessage: ChatMessage = {
    author: MessageAuthor.AI,
    text: t.aiScholar_initial_message,
  };

  const [allConversations, setAllConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  
  const [isLoading, setIsLoading] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);


  useEffect(() => {
    try {
        const saved = localStorage.getItem('islamic-scholar-conversations');
        if (saved) {
            const parsedConversations = JSON.parse(saved) as Conversation[];
            if (parsedConversations.length > 0) {
                setAllConversations(parsedConversations);
                setActiveConversationId(parsedConversations[0].id);
                return;
            }
        }
    } catch (error) {
        console.error("Failed to parse conversations from localStorage", error);
        localStorage.removeItem('islamic-scholar-conversations');
    }
    handleNewChat();
  }, []); // Run only on mount

  // Update initial message when language changes
  useEffect(() => {
    setAllConversations(prev =>
      prev.map(convo => {
        if (convo.messages.length === 1 && (convo.title === (translations['en'].aiScholar_new_chat_title) || convo.title === (translations['bn'].aiScholar_new_chat_title))) {
          return { ...convo, messages: [initialMessage], title: t.aiScholar_new_chat_title };
        }
        return convo;
      })
    );
  }, [t.aiScholar_initial_message, t.aiScholar_new_chat_title]);


  useEffect(() => {
    const conversationsToSave = allConversations.filter(c => c.messages.length > 1);
    if (conversationsToSave.length > 0) {
        localStorage.setItem('islamic-scholar-conversations', JSON.stringify(conversationsToSave));
    } else {
        localStorage.removeItem('islamic-scholar-conversations');
    }
  }, [allConversations]);


  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [activeConversationId, allConversations]);


  const fileToGenerativePart = async (file: File) => {
    const base64EncodedDataPromise = new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
      reader.readAsDataURL(file);
    });
    return {
      data: await base64EncodedDataPromise,
      mimeType: file.type,
    };
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadError(null);

      const MAX_FILE_SIZE_MB = 5;
      const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
      const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        setUploadError(t.aiScholar_upload_error_type);
        e.target.value = '';
        return;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        setUploadError(t.aiScholar_upload_error_size.replace('{size}', MAX_FILE_SIZE_MB.toString()));
        e.target.value = '';
        return;
      }

      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
    setUploadError(null);
  };
  
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    const currentInputHtml = editorRef.current?.innerHTML || '';
    const currentInputText = editorRef.current?.textContent || '';
    
    if ((!currentInputText.trim() && !imageFile) || isLoading || !activeConversationId) return;

    const userMessage: ChatMessage = { 
        author: MessageAuthor.USER, 
        text: currentInputHtml,
        imageUrl: imagePreview || undefined
    };
    
    const targetConvoId = activeConversationId;

    setAllConversations(prev =>
        prev.map(c =>
            c.id === targetConvoId ? { ...c, messages: [...c.messages, userMessage] } : c
        )
    );

    if (editorRef.current) editorRef.current.innerHTML = '';
    setIsLoading(true);

    const imagePart = imageFile ? await fileToGenerativePart(imageFile) : null;
    setImageFile(null);
    setImagePreview(null);

    try {
        const { text: aiResponse, imageUrl: aiImageUrl } = await generateChatResponse(currentInputHtml, imagePart);
        const aiMessage: ChatMessage = { author: MessageAuthor.AI, text: aiResponse, imageUrl: aiImageUrl };
      
        setAllConversations(prev => {
            let finalConvos = prev.map(c => {
                if (c.id === targetConvoId) {
                    return { ...c, messages: [...c.messages, aiMessage] };
                }
                return c;
            });

            const updatedConvo = finalConvos.find(c => c.id === targetConvoId);

            if (updatedConvo && updatedConvo.messages.length === 3 && (updatedConvo.title === translations['en'].aiScholar_new_chat_title || updatedConvo.title === translations['bn'].aiScholar_new_chat_title)) {
                generateConversationSummary(updatedConvo.messages)
                    .then(summary => {
                        setAllConversations(summaryPrev =>
                            summaryPrev.map(conv =>
                                conv.id === targetConvoId ? { ...conv, title: summary } : conv
                            )
                        );
                    })
                    .catch(err => console.error("Failed to generate summary:", err));
            }
            return finalConvos;
        });

    } catch (error) {
        const errorMessage: ChatMessage = { author: MessageAuthor.ERROR, text: t.aiScholar_error_message };
        setAllConversations(prev =>
            prev.map(c =>
                c.id === targetConvoId ? { ...c, messages: [...c.messages, errorMessage] } : c
            )
        );
    } finally {
        setIsLoading(false);
    }
  };

  const handleNewChat = () => {
    const newConvo: Conversation = {
        id: `convo-${Date.now()}`,
        title: t.aiScholar_new_chat_title,
        timestamp: Date.now(),
        messages: [initialMessage],
    };
    setAllConversations(prev => [newConvo, ...prev.filter(c => c.messages.length > 1)]);
    setActiveConversationId(newConvo.id);
  };
  
  const handleDeleteConversation = (e: React.MouseEvent, idToDelete: string) => {
    e.stopPropagation();
    setAllConversations(prev => prev.filter(c => c.id !== idToDelete));
    if (activeConversationId === idToDelete) {
        const remainingConversations = allConversations.filter(c => c.id !== idToDelete);
        if (remainingConversations.length > 0) {
            setActiveConversationId(remainingConversations[0].id);
        } else {
            handleNewChat();
        }
    }
  };

  const handleFormat = (command: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false);
  };
  
  const activeConversation = allConversations.find(c => c.id === activeConversationId);
  const messages = activeConversation ? activeConversation.messages : [];
  const isInputEmpty = (!editorRef.current?.textContent?.trim() && !imageFile);

  const setEditorText = (text: string) => {
    if (editorRef.current) {
      editorRef.current.innerHTML = text;
    }
  };

  return (
    <div className="bg-white dark:bg-slate-800/60 p-6 rounded-xl border border-slate-200 dark:border-emerald-800/50 shadow-md flex h-[75vh]">
        <div className="w-1/4 pr-4 border-r border-slate-200 dark:border-emerald-800/50 flex flex-col">
            <button onClick={handleNewChat} className="flex items-center justify-center gap-2 w-full text-center px-4 py-2 mb-4 bg-emerald-600 text-white rounded-lg hover:bg-emerald-500 transition-colors">
                <PlusCircle className="h-5 w-5" />
                {t.aiScholar_new_chat}
            </button>
            <div className="flex-grow overflow-y-auto space-y-2">
                {allConversations.filter(c=>c.messages.length > 1 || c.id === activeConversationId).map(convo => (
                    <button 
                        key={convo.id} 
                        onClick={() => setActiveConversationId(convo.id)}
                        className={`w-full text-left p-3 rounded-lg flex items-center justify-between ${activeConversationId === convo.id ? 'bg-emerald-100 dark:bg-emerald-900/50' : 'hover:bg-slate-100 dark:hover:bg-slate-700/50'}`}
                    >
                        <span className="truncate text-sm font-medium text-slate-700 dark:text-slate-200">{convo.title}</span>
                        {convo.messages.length > 1 && (
                            <button aria-label={t.aiScholar_delete_conversation} onClick={(e) => handleDeleteConversation(e, convo.id)} className="p-1 rounded-full hover:bg-red-200 dark:hover:bg-red-800/50 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400">
                                <Trash2 className="h-4 w-4" />
                            </button>
                        )}
                    </button>
                ))}
            </div>
        </div>

        <div className="w-3/4 pl-4 flex flex-col">
            <div className="flex items-center mb-4">
                <BrainCircuit className="h-6 w-6 text-emerald-600 dark:text-emerald-400 mr-3" />
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.aiScholar_title}</h2>
            </div>

            <div className="flex-grow overflow-y-auto pr-4 space-y-6 mb-4">
                {messages.map((msg, index) => {
                const isUser = msg.author === MessageAuthor.USER;
                const bubbleColor = isUser ? 'bg-emerald-600 text-white' : msg.author === MessageAuthor.AI ? 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white' : 'bg-red-500 text-white';
                const bubbleShape = isUser ? 'rounded-t-2xl rounded-bl-2xl' : 'rounded-t-2xl rounded-br-2xl';

                return (
                    <div key={index} className={`flex items-end gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                    {!isUser && (<div className="bg-emerald-500 p-2 rounded-full flex-shrink-0 self-end"><Bot className="h-5 w-5 text-slate-900" /></div>)}
                    <div className={`max-w-md lg:max-w-lg p-3 ${bubbleColor} ${bubbleShape}`}>
                        {msg.imageUrl && <img src={msg.imageUrl} alt="Chat content" className="rounded-lg mb-2 max-h-64" />}
                        {msg.text && (isUser ? 
                        <div className="prose prose-sm prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: msg.text }} /> : 
                        <SimpleMarkdown text={msg.text} />
                        )}
                    </div>
                    {isUser && (<div className="bg-emerald-600 p-2 rounded-full flex-shrink-0 self-end"><User className="h-5 w-5 text-white" /></div>)}
                    </div>
                );
                })}
                {isLoading && (
                <div className="flex items-end justify-start gap-3">
                    <div className="bg-emerald-500 p-2 rounded-full self-end"><Bot className="h-5 w-5 text-slate-900" /></div>
                    <div className="bg-slate-200 dark:bg-slate-700 p-3 rounded-t-2xl rounded-br-2xl flex items-center space-x-2">
                        <LoadingSpinner />
                        <span className="text-sm text-slate-500 dark:text-gray-300">{t.aiScholar_thinking}</span>
                    </div>
                </div>
                )}
                <div ref={messagesEndRef} />
            </div>
            
            <div className="mt-auto">
                {imagePreview && (
                <div className="relative inline-block mb-2">
                    <img src={imagePreview} alt="Selected preview" className="h-20 w-20 object-cover rounded-md" />
                    <button aria-label={t.aiScholar_remove_image} onClick={removeImage} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 leading-none">&times;</button>
                </div>
                )}
                {uploadError && (
                    <p className="text-sm text-red-500 dark:text-red-400 mb-2">{uploadError}</p>
                )}
                <div className="bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus-within:ring-2 focus-within:ring-emerald-500">
                    <div className="flex items-center p-2 border-b border-slate-300 dark:border-slate-600">
                        <button aria-label={t.aiScholar_format_bold} onMouseDown={(e) => {e.preventDefault(); handleFormat('bold')}} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded"><BoldIcon className="h-5 w-5 text-slate-600 dark:text-slate-300" /></button>
                        <button aria-label={t.aiScholar_format_italic} onMouseDown={(e) => {e.preventDefault(); handleFormat('italic')}} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded"><ItalicIcon className="h-5 w-5 text-slate-600 dark:text-slate-300" /></button>
                        <button aria-label={t.aiScholar_format_list} onMouseDown={(e) => {e.preventDefault(); handleFormat('insertUnorderedList')}} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded"><ListIcon className="h-5 w-5 text-slate-600 dark:text-slate-300" /></button>
                    </div>
                    <form onSubmit={handleSendMessage} className="flex items-center gap-3 p-2">
                    <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
                    <button aria-label={t.aiScholar_attach_image} type="button" onClick={() => fileInputRef.current?.click()} disabled={isLoading} className="p-3 bg-slate-200 dark:bg-slate-700 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors disabled:opacity-50">
                        <Paperclip className="h-6 w-6 text-slate-600 dark:text-slate-300" />
                    </button>
                    <div
                        ref={editorRef}
                        contentEditable={!isLoading}
                        data-placeholder={t.aiScholar_placeholder}
                        className="flex-grow bg-transparent p-3 focus:outline-none transition min-h-[48px] max-h-48 overflow-y-auto [&:empty]:before:content-[attr(data-placeholder)] [&:empty]:before:text-slate-400 dark:[&:empty]:before:text-slate-500"
                    />
                    <button type="submit" disabled={isLoading || isInputEmpty} className="bg-emerald-600 text-white p-3 rounded-lg disabled:bg-slate-400 dark:disabled:bg-slate-600 disabled:cursor-not-allowed hover:bg-emerald-500 transition-colors"><Send className="h-6 w-6" /></button>
                    </form>
                </div>
                 <div className="flex flex-wrap gap-2 mt-2">
                    {!imageFile && (
                        <button onClick={() => setEditorText(t.aiScholar_generate_art_prompt)} disabled={isLoading} className="text-xs bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 px-3 py-1 rounded-full hover:bg-emerald-200 dark:hover:bg-emerald-800/70 transition-colors">
                            {t.aiScholar_suggestion_art}
                        </button>
                    )}
                    {imageFile && (
                        <>
                            <button onClick={() => setEditorText(t.aiScholar_watercolor_prompt)} disabled={isLoading} className="text-xs bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 px-3 py-1 rounded-full hover:bg-emerald-200 dark:hover:bg-emerald-800/70 transition-colors">
                                {t.aiScholar_suggestion_watercolor}
                            </button>
                            <button onClick={() => setEditorText(t.aiScholar_background_prompt)} disabled={isLoading} className="text-xs bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 px-3 py-1 rounded-full hover:bg-emerald-200 dark:hover:bg-emerald-800/70 transition-colors">
                                {t.aiScholar_suggestion_background}
                            </button>
                             <button onClick={() => setEditorText(t.aiScholar_patterns_prompt)} disabled={isLoading} className="text-xs bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 px-3 py-1 rounded-full hover:bg-emerald-200 dark:hover:bg-emerald-800/70 transition-colors">
                                {t.aiScholar_suggestion_patterns}
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    </div>
  );
};

export default AiScholar;