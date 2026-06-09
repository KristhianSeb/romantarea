"use client";
import React, { useState, useEffect } from 'react';
import {
    Calendar, Users, BookOpen, Terminal, Sun, Moon,
    UploadCloud, FileText, Sparkles, HelpCircle, Activity
} from 'lucide-react';
import Link from 'next/link';

interface Flashcard {
    pregunta: string;
    respuesta: string;
    revelada: boolean;
}

export default function HerramientasAcademicasPage() {
    const [visualMode, setVisualMode] = useState<'dark' | 'light'>('dark');
    const [dragActive, setDragActive] = useState(false);
    const [archivo, setArchivo] = useState<File | null>(null);
    const [procesando, setProcesando] = useState(false);

    // Resultados del Motor Cognitivo de IA
    const [resumen, setResumen] = useState<string>('');
    const [flashcards, setFlashcards] = useState<Flashcard[]>([]);

    useEffect(() => {
        const savedTheme = localStorage.getItem('theme-epe-ai');
        if (savedTheme && (savedTheme === 'dark' || savedTheme === 'light')) {
            setVisualMode(savedTheme as 'dark' | 'light');
        }
    }, []);

    const toggleVisualMode = () => {
        setVisualMode((prev: string) => {
            const newTheme = prev === 'dark' ? 'light' : 'dark';
            localStorage.setItem('theme-epe-ai', newTheme);
            return newTheme as 'dark' | 'light';
        });
    };

    // Simulación del motor NLP (Natural Language Processing)
    const handleProcesarDocumento = (e: React.FormEvent) => {
        e.preventDefault();
        if (!archivo) return;

        setProcesando(true);

        setTimeout(() => {
            setResumen(
                "El documento académico analiza el despliegue de arquitecturas web robustas utilizando Next.js y persistencia relacional con Prisma. " +
                "Se enfoca en la optimización de renderizado en el servidor (SSR), el control de concurrencia y la sincronización asíncrona mediante WebSockets en tiempo real."
            );

            setFlashcards([
                {
                    pregunta: "¿Qué ventaja principal ofrece Next.js en la arquitectura?",
                    respuesta: "Permite alternar entre Server-Side Rendering (SSR) y Static Site Generation (SSG) para optimizar la velocidad y el SEO.",
                    revelada: false
                },
                {
                    pregunta: "¿Cómo se maneja la consistencia en entornos de alta concurrencia?",
                    respuesta: "Mediante el uso de bloqueos optimistas en la capa del ORM para evitar mutaciones conflictivas simultáneas.",
                    revelada: false
                },
                {
                    pregunta: "¿Cuál es el propósito de integrar WebSockets en un clúster?",
                    respuesta: "Establecer un canal de comunicación bidireccional y persistente en tiempo real entre el servidor y los clientes conectados.",
                    revelada: false
                }
            ]);

            setProcesando(false);
        }, 1500);
    };

    const toggleFlashcard = (index: number) => {
        setFlashcards(prev => prev.map((fc, i) => i === index ? { ...fc, revelada: !fc.revelada } : fc));
    };

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
        else if (e.type === "dragleave") setDragActive(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            setArchivo(e.dataTransfer.files[0]);
        }
    };

    const theme = {
        bgGlobal: visualMode === 'dark' ? 'bg-[#09090b]' : 'bg-[#fafafa]',
        textMain: visualMode === 'dark' ? 'text-zinc-100' : 'text-slate-900',
        sidebarBg: visualMode === 'dark' ? 'bg-[#0c0c0e] border-zinc-800' : 'bg-white border-slate-200 shadow-sm',
        headerBg: visualMode === 'dark' ? 'bg-[#09090b]/80 backdrop-blur-md border-zinc-800/80' : 'bg-white/80 backdrop-blur-md border-slate-200/60',
        cardBg: visualMode === 'dark' ? 'bg-[#121214] border-[#1f1f23]' : 'bg-white border-slate-200 shadow-sm',
        dropZoneBg: dragActive ? 'border-indigo-500 bg-indigo-950/10' : 'border-zinc-800 bg-[#121214]/50'
    };

    return (
        <div className={`flex h-screen ${theme.bgGlobal} transition-colors duration-300 overflow-hidden font-sans antialiased relative`}>
            <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:20px_20px] opacity-40" />

            {/* SIDEBAR CENTRALIZADO COMPARTIDO */}
            <aside className={`w-64 ${theme.sidebarBg} border-r flex flex-col justify-between shrink-0 z-20 transition-all duration-300`}>
                <div>
                    <div className="h-16 flex items-center space-x-3 px-6 border-b border-zinc-800/60">
                        <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center shadow-sm">
                            <Terminal className="w-4 h-4 text-zinc-100 stroke-[2.2]" />
                        </div>
                        <span className={`text-xs font-bold tracking-widest uppercase font-mono ${theme.textMain}`}>EPE.AI CLOUD</span>
                    </div>

                    <nav className="p-4 space-y-1.5 mt-4">
                        <Link href="/" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200 transition-all">
                            <Calendar className="w-4 h-4" /> <span>Mi Agenda</span>
                        </Link>
                        <Link href="/equipo" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200 transition-all">
                            <Users className="w-4 h-4" /> <span>Workspace Grupal</span>
                        </Link>
                        <Link href="/estudio" className={`flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm transition-all border ${visualMode === 'dark' ? 'bg-zinc-800 border-zinc-700 text-white shadow-sm' : 'bg-slate-100 border-slate-200 text-slate-900'}`}>
                            <BookOpen className="w-4 h-4 text-indigo-400" /> <span>Herramientas Académicas</span>
                        </Link>
                        <Link href="/analisis" className="flex items-center space-x-3.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-zinc-400 hover:text-zinc-200 transition-all">
                            <Activity className="w-4 h-4" /> <span>Análisis</span>
                        </Link>
                    </nav>
                </div>
            </aside>

            {/* ÁREA DE CONTENIDO */}
            <div className="flex-1 flex flex-col min-w-0 relative overflow-y-auto">
                <header className={`h-16 border-b ${theme.headerBg} flex items-center justify-between px-6 shrink-0 z-10 sticky top-0`}>
                    <div className="flex items-center space-x-4">
                        <button type="button" onClick={toggleVisualMode} className="p-2 rounded-xl border border-zinc-800 dark:border-zinc-700 text-indigo-400 bg-[#121214]">
                            {visualMode === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
                        </button>
                        <h1 className={`text-xs font-bold font-mono tracking-wider uppercase ${theme.textMain}`}>Herramientas Académicas</h1>
                    </div>
                </header>

                <div className="p-6 max-w-4xl w-full mx-auto space-y-6">
                    {/* ZONA DRAG & DROP */}
                    <div className={`p-6 rounded-3xl border ${theme.cardBg} space-y-4`}>
                        <div className="flex items-center space-x-2 text-indigo-400">
                            <Sparkles className="w-4 h-4" />
                            <h2 className="text-xs font-bold uppercase tracking-wider font-mono">Carga de Lecturas y Folletos</h2>
                        </div>

                        <div
                            onDragEnter={handleDrag}
                            onDragOver={handleDrag}
                            onDragLeave={handleDrag}
                            onDrop={handleDrop}
                            className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all ${theme.dropZoneBg} flex flex-col items-center justify-center space-y-3 cursor-pointer`}
                            onClick={() => document.getElementById('fileInput')?.click()}
                        >
                            <input
                                id="fileInput" type="file" className="hidden" accept=".pdf,.txt,.docx"
                                onChange={(e) => e.target.files && setArchivo(e.target.files[0])}
                            />
                            <UploadCloud className="w-10 h-10 text-zinc-600 animate-pulse" />
                            <div className="font-mono text-xs">
                                {archivo ? (
                                    <span className="text-emerald-400 font-bold">📄 Lectura cargada: {archivo.name}</span>
                                ) : (
                                    <span className="text-zinc-400">Suelta tu folleto aquí o <b className="text-indigo-400">haz clic para explorar</b></span>
                                )}
                            </div>
                            <p className="text-[10px] text-zinc-500 font-mono">PDF, DOCX o TXT para el análisis del clúster académico</p>
                        </div>

                        {archivo && (
                            <div className="flex justify-end pt-1">
                                <button
                                    type="button" onClick={handleProcesarDocumento} disabled={procesando}
                                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs font-mono rounded-xl shadow-md transition-all flex items-center gap-2"
                                >
                                    {procesando ? "Extrayendo conocimiento..." : "✨ Generar Resumen y Flashcards"}
                                </button>
                            </div>
                        )}
                    </div>

                    {/* CUADRO DE RESUMEN */}
                    {resumen && (
                        <div className={`p-6 rounded-3xl border ${theme.cardBg} space-y-3 animate-in fade-in duration-200`}>
                            <h3 className="text-xs font-bold uppercase font-mono tracking-wider text-zinc-400 flex items-center gap-2">
                                <FileText className="w-4 h-4 text-emerald-500" /> Resumen Ejecutivo de IA
                            </h3>
                            <div className="p-4 bg-[#09090b] border border-zinc-800 rounded-xl text-zinc-300 font-mono text-xs leading-relaxed">
                                {resumen}
                            </div>
                        </div>
                    )}

                    {/* FLASHCARDS INTERACTIVAS */}
                    {flashcards.length > 0 && (
                        <div className="space-y-4 animate-in fade-in duration-200">
                            <h3 className="text-xs font-bold uppercase font-mono tracking-wider text-zinc-400 flex items-center gap-2">
                                <HelpCircle className="w-4 h-4 text-sky-500" /> Tarjetas de Estudio Volteables
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {flashcards.map((fc, index) => (
                                    <div
                                        key={index} onClick={() => toggleFlashcard(index)}
                                        className={`p-5 rounded-2xl border font-mono text-xs cursor-pointer min-h-[120px] flex flex-col justify-between transition-all select-none ${fc.revelada
                                                ? 'bg-indigo-950/20 border-indigo-500 text-indigo-200'
                                                : 'bg-[#121214] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                                            }`}
                                    >
                                        <div>
                                            <span className="text-[10px] uppercase font-black tracking-wildest text-zinc-500 block mb-2">
                                                {fc.revelada ? "💡 EXPLICACIÓN DE IA" : "❓ CONCEPTO / PREGUNTA"}
                                            </span>
                                            <p className="font-bold text-sm tracking-tight leading-snug">
                                                {fc.revelada ? fc.respuesta : fc.pregunta}
                                            </p>
                                        </div>
                                        <span className="text-[9px] text-zinc-500 font-bold block text-right mt-4 uppercase">
                                            {fc.revelada ? "Click para ocultar" : "Click para voltear tarjeta"}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
}